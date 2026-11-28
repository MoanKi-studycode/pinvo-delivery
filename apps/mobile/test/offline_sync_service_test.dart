import 'dart:async';
import 'dart:typed_data';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:sme_delivery_mobile/core/database/app_database.dart';
import 'package:sme_delivery_mobile/core/models/domain_models.dart';
import 'package:sme_delivery_mobile/core/network/api_client.dart';
import 'package:sme_delivery_mobile/core/sync/image_compressor.dart';
import 'package:sme_delivery_mobile/core/sync/offline_sync_service.dart';

class MockAppDatabase extends Mock implements AppDatabase {}

class MockApiClient extends Mock implements ApiClient {}

class MockImageCompressor extends Mock implements ImageCompressor {}

class MockConnectivity extends Mock implements Connectivity {}

void main() {
  setUpAll(() {
    registerFallbackValue(Uint8List(0));
  });

  late MockAppDatabase mockDb;
  late MockApiClient mockApi;
  late MockImageCompressor mockCompressor;
  late MockConnectivity mockConnectivity;
  late OfflineSyncService syncService;

  final sampleRow = SyncQueueRow(
    id: 1,
    idempotencyKey: 'idem-offline-001',
    orderId: 'order-uuid-001',
    action: 'DELIVERED',
    localPhotoPath: '/storage/pod/photo_001.jpg',
    uploadedPhotoKey: null,
    failReason: null,
    verifiedLat: 12.2389,
    verifiedLng: 109.1968,
    updateCustomerCoord: true,
    clientTimestamp: '2026-11-28T08:15:00.000Z',
    retryCount: 0,
    status: 'PENDING',
    createdAt: DateTime.utc(2026, 11, 28, 8, 15),
  );

  setUp(() {
    mockDb = MockAppDatabase();
    mockApi = MockApiClient();
    mockCompressor = MockImageCompressor();
    mockConnectivity = MockConnectivity();

    syncService = OfflineSyncService(
      db: mockDb,
      apiClient: mockApi,
      imageCompressor: mockCompressor,
      connectivity: mockConnectivity,
    );
  });

  test(
    'compresses POD <= 250KB, gets presigned URL, uploads directly to S3/R2, then calls sync-batch',
    () async {
      final compressedBytes = Uint8List.fromList(List<int>.filled(120 * 1024, 7));

      var pendingCall = 0;
      when(() => mockDb.getPendingSyncEvents()).thenAnswer((_) async {
        pendingCall += 1;
        return pendingCall == 1 ? [sampleRow] : [];
      });

      when(() => mockCompressor.compressPodPhoto('/storage/pod/photo_001.jpg'))
          .thenAnswer(
        (_) async => CompressedImageResult(
          bytes: compressedBytes,
          contentType: 'image/webp',
        ),
      );

      when(
        () => mockApi.createPresignedUpload(
          purpose: 'POD',
          contentType: 'image/webp',
          sizeBytes: compressedBytes.length,
        ),
      ).thenAnswer(
        (_) async => const PresignedUploadModel(
          uploadUrl: 'https://r2.example.com/presigned-put',
          objectKey: 'pod/shopA/20261128/abc.webp',
          expiresInSeconds: 300,
        ),
      );

      when(
        () => mockApi.uploadBytesToPresignedUrl(
          uploadUrl: 'https://r2.example.com/presigned-put',
          bytes: compressedBytes,
          contentType: 'image/webp',
        ),
      ).thenAnswer((_) async {});

      when(
        () => mockDb.markSyncPhotoUploaded(1, 'pod/shopA/20261128/abc.webp'),
      ).thenAnswer((_) async {});

      when(
        () => mockDb.updateLocalOrderStatus(
          orderId: 'order-uuid-001',
          status: 'DELIVERED',
          podPhotoKey: 'pod/shopA/20261128/abc.webp',
        ),
      ).thenAnswer((_) async {});

      when(() => mockApi.syncOrderBatch(any())).thenAnswer(
        (_) async => const SyncBatchResponseModel(
          processedCount: 1,
          conflictCount: 0,
        ),
      );

      when(() => mockDb.removeSyncEvent(1)).thenAnswer((_) async {});

      final summary = await syncService.processPendingQueue();

      expect(summary.syncedCount, 1);
      expect(summary.conflictCount, 0);
      expect(summary.remainingCount, 0);

      verifyInOrder([
        () => mockCompressor.compressPodPhoto('/storage/pod/photo_001.jpg'),
        () => mockApi.createPresignedUpload(
              purpose: 'POD',
              contentType: 'image/webp',
              sizeBytes: 120 * 1024,
            ),
        () => mockApi.uploadBytesToPresignedUrl(
              uploadUrl: 'https://r2.example.com/presigned-put',
              bytes: compressedBytes,
              contentType: 'image/webp',
            ),
        () => mockDb.markSyncPhotoUploaded(1, 'pod/shopA/20261128/abc.webp'),
        () => mockApi.syncOrderBatch([
              {
                'idempotencyKey': 'idem-offline-001',
                'orderId': 'order-uuid-001',
                'action': 'DELIVERED',
                'podPhotoKey': 'pod/shopA/20261128/abc.webp',
                'verifiedLocation': {'lat': 12.2389, 'lng': 109.1968},
                'updateCustomerCoord': true,
                'clientTimestamp': '2026-11-28T08:15:00.000Z',
              },
            ]),
        () => mockDb.removeSyncEvent(1),
      ]);
    },
  );

  test(
    'retains queue row and increments retry count when sync-batch fails offline',
    () async {
      final compressedBytes = Uint8List.fromList([1, 2, 3, 4]);
      when(() => mockDb.getPendingSyncEvents())
          .thenAnswer((_) async => [sampleRow]);
      when(() => mockCompressor.compressPodPhoto(any())).thenAnswer(
        (_) async => CompressedImageResult(
          bytes: compressedBytes,
          contentType: 'image/webp',
        ),
      );
      when(
        () => mockApi.createPresignedUpload(
          purpose: 'POD',
          contentType: 'image/webp',
          sizeBytes: 4,
        ),
      ).thenAnswer(
        (_) async => const PresignedUploadModel(
          uploadUrl: 'https://r2.example.com/put',
          objectKey: 'pod/shopA/retry.webp',
          expiresInSeconds: 300,
        ),
      );
      when(
        () => mockApi.uploadBytesToPresignedUrl(
          uploadUrl: any(named: 'uploadUrl'),
          bytes: any(named: 'bytes'),
          contentType: any(named: 'contentType'),
        ),
      ).thenAnswer((_) async {});
      when(() => mockDb.markSyncPhotoUploaded(1, 'pod/shopA/retry.webp'))
          .thenAnswer((_) async {});
      when(
        () => mockDb.updateLocalOrderStatus(
          orderId: any(named: 'orderId'),
          status: any(named: 'status'),
          podPhotoKey: any(named: 'podPhotoKey'),
        ),
      ).thenAnswer((_) async {});
      when(() => mockApi.syncOrderBatch(any()))
          .thenThrow(Exception('No 4G signal'));
      when(() => mockDb.incrementSyncRetry(1)).thenAnswer((_) async {});

      final summary = await syncService.processPendingQueue();

      expect(summary.syncedCount, 0);
      expect(summary.remainingCount, 1);
      verify(() => mockDb.markSyncPhotoUploaded(1, 'pod/shopA/retry.webp'))
          .called(1);
      verify(() => mockDb.incrementSyncRetry(1)).called(1);
      verifyNever(() => mockDb.removeSyncEvent(any()));
    },
  );

  test(
    'automatically triggers queue flush when connectivity reconnects',
    () async {
      final controller = StreamController<List<ConnectivityResult>>();
      when(() => mockConnectivity.onConnectivityChanged)
          .thenAnswer((_) => controller.stream);
      when(() => mockDb.getPendingSyncEvents()).thenAnswer((_) async => []);

      syncService.startListening();
      controller.add([ConnectivityResult.none]);
      await Future<void>.delayed(const Duration(milliseconds: 20));
      verifyNever(() => mockDb.getPendingSyncEvents());

      controller.add([ConnectivityResult.mobile]);
      await Future<void>.delayed(const Duration(milliseconds: 20));
      verify(() => mockDb.getPendingSyncEvents()).called(1);

      await syncService.dispose();
      await controller.close();
    },
  );
}
