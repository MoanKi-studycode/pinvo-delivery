import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:drift/drift.dart';
import 'package:uuid/uuid.dart';

import '../database/app_database.dart';
import '../models/domain_models.dart';
import '../network/api_client.dart';
import 'image_compressor.dart';

class SyncRunSummary {
  const SyncRunSummary({
    required this.syncedCount,
    required this.conflictCount,
    required this.remainingCount,
  });

  final int syncedCount;
  final int conflictCount;
  final int remainingCount;
}

/// Offline-first sync engine:
/// 1. Listens to `connectivity_plus` changes.
/// 2. Compresses queued POD photos (`<= 250KB`), requests Presigned URL, uploads directly to S3/R2.
/// 3. Flushes ready queue items via `POST /orders/sync-batch` and removes synced rows from Drift.
class OfflineSyncService {
  OfflineSyncService({
    required this.db,
    required this.apiClient,
    required this.imageCompressor,
    Connectivity? connectivity,
  }) : _connectivity = connectivity ?? Connectivity();

  final AppDatabase db;
  final ApiClient apiClient;
  final ImageCompressor imageCompressor;
  final Connectivity _connectivity;

  static const _uuid = Uuid();
  StreamSubscription<List<ConnectivityResult>>? _connectivitySub;
  bool _isSyncing = false;

  void startListening() {
    _connectivitySub?.cancel();
    _connectivitySub = _connectivity.onConnectivityChanged.listen((results) {
      final hasNetwork =
          results.any((result) => result != ConnectivityResult.none);
      if (hasNetwork) {
        unawaited(processPendingQueue());
      }
    });
  }

  Future<void> dispose() async {
    await _connectivitySub?.cancel();
    _connectivitySub = null;
  }

  /// Persists an offline-safe delivery event into Drift `sync_queue` & updates `local_orders`,
  /// then immediately attempts synchronization if connectivity is available.
  Future<SyncRunSummary> enqueueOrderAction({
    required String orderId,
    required String action,
    String? localPhotoPath,
    String? failReason,
    LatLngPoint? verifiedLocation,
    bool updateCustomerCoord = false,
  }) async {
    final nowIso = DateTime.now().toUtc().toIso8601String();
    final idempotencyKey = _uuid.v4();

    await db.updateLocalOrderStatus(orderId: orderId, status: action);
    await db.enqueueSyncEvent(
      SyncQueueCompanion.insert(
        idempotencyKey: idempotencyKey,
        orderId: orderId,
        action: action,
        localPhotoPath: Value(localPhotoPath),
        failReason: Value(failReason),
        verifiedLat: Value(verifiedLocation?.lat),
        verifiedLng: Value(verifiedLocation?.lng),
        updateCustomerCoord: Value(updateCustomerCoord),
        clientTimestamp: nowIso,
      ),
    );

    return processPendingQueue();
  }

  Future<SyncRunSummary> processPendingQueue() async {
    if (_isSyncing) {
      final remaining = (await db.getPendingSyncEvents()).length;
      return SyncRunSummary(
        syncedCount: 0,
        conflictCount: 0,
        remainingCount: remaining,
      );
    }

    _isSyncing = true;
    try {
      final pending = await db.getPendingSyncEvents();
      if (pending.isEmpty) {
        return const SyncRunSummary(
          syncedCount: 0,
          conflictCount: 0,
          remainingCount: 0,
        );
      }

      final readyItems = <SyncQueueRow>[];
      final readyPayloads = <Map<String, dynamic>>[];

      for (final item in pending) {
        try {
          var objectKey = item.uploadedPhotoKey;

          // Step 1: Compress & upload POD directly to S3/R2 if not uploaded yet
          if (item.localPhotoPath != null &&
              item.localPhotoPath!.isNotEmpty &&
              objectKey == null) {
            final compressed =
                await imageCompressor.compressPodPhoto(item.localPhotoPath!);
            final presigned = await apiClient.createPresignedUpload(
              purpose: 'POD',
              contentType: compressed.contentType,
              sizeBytes: compressed.bytes.length,
            );
            await apiClient.uploadBytesToPresignedUrl(
              uploadUrl: presigned.uploadUrl,
              bytes: compressed.bytes,
              contentType: compressed.contentType,
            );
            objectKey = presigned.objectKey;
            await db.markSyncPhotoUploaded(item.id, objectKey);
            await db.updateLocalOrderStatus(
              orderId: item.orderId,
              status: item.action,
              podPhotoKey: objectKey,
            );
          }

          readyItems.add(item);
          readyPayloads.add({
            'idempotencyKey': item.idempotencyKey,
            'orderId': item.orderId,
            'action': item.action,
            'podPhotoKey': ?objectKey,
            'failReason': ?item.failReason,
            if (item.verifiedLat != null && item.verifiedLng != null)
              'verifiedLocation': {
                'lat': item.verifiedLat,
                'lng': item.verifiedLng,
              },
            'updateCustomerCoord': item.updateCustomerCoord,
            'clientTimestamp': item.clientTimestamp,
          });
        } catch (_) {
          await db.incrementSyncRetry(item.id);
        }
      }

      if (readyPayloads.isEmpty) {
        final remaining = (await db.getPendingSyncEvents()).length;
        return SyncRunSummary(
          syncedCount: 0,
          conflictCount: 0,
          remainingCount: remaining,
        );
      }

      // Step 2: Flush ready events to backend `/orders/sync-batch`
      try {
        final batchResult = await apiClient.syncOrderBatch(readyPayloads);
        for (final item in readyItems) {
          await db.removeSyncEvent(item.id);
        }
        final remaining = (await db.getPendingSyncEvents()).length;
        return SyncRunSummary(
          syncedCount: batchResult.processedCount,
          conflictCount: batchResult.conflictCount,
          remainingCount: remaining,
        );
      } catch (_) {
        for (final item in readyItems) {
          await db.incrementSyncRetry(item.id);
        }
        final remaining = (await db.getPendingSyncEvents()).length;
        return SyncRunSummary(
          syncedCount: 0,
          conflictCount: 0,
          remainingCount: remaining,
        );
      }
    } finally {
      _isSyncing = false;
    }
  }
}
