import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../features/auth/auth_controller.dart';
import 'config/app_config.dart';
import 'database/app_database.dart';
import 'location/foreground_location_service.dart';
import 'network/api_client.dart';
import 'network/auth_interceptor.dart';
import 'sync/image_compressor.dart';
import 'sync/offline_sync_service.dart';

final appDatabaseProvider = Provider<AppDatabase>((ref) {
  final db = AppDatabase();
  ref.onDispose(() {
    db.close();
  });
  return db;
});

final locationServiceProvider = Provider<LocationServiceController>((ref) {
  return FlutterForegroundLocationService();
});

final imageCompressorProvider = Provider<ImageCompressor>((ref) {
  return const FlutterPodImageCompressor();
});

final dioProvider = Provider<Dio>((ref) {
  final db = ref.watch(appDatabaseProvider);
  final locationService = ref.watch(locationServiceProvider);

  final baseOptions = BaseOptions(
    baseUrl: AppConfig.apiBaseUrl,
    connectTimeout: const Duration(seconds: 12),
    receiveTimeout: const Duration(seconds: 20),
    headers: const {'Content-Type': 'application/json'},
  );

  final mainDio = Dio(baseOptions);
  final refreshDio = Dio(baseOptions);

  mainDio.interceptors.add(
    AuthInterceptor(
      db: db,
      refreshDio: refreshDio,
      retryDio: mainDio,
      onStopForegroundService: locationService.stopShift,
      onSessionRevoked: (reason) {
        ref.read(authControllerProvider.notifier).handleForcedRevocation(reason);
      },
    ),
  );

  return mainDio;
});

final apiClientProvider = Provider<ApiClient>((ref) {
  return ApiClient(dio: ref.watch(dioProvider));
});

final offlineSyncServiceProvider = Provider<OfflineSyncService>((ref) {
  final service = OfflineSyncService(
    db: ref.watch(appDatabaseProvider),
    apiClient: ref.watch(apiClientProvider),
    imageCompressor: ref.watch(imageCompressorProvider),
  );
  ref.onDispose(() {
    service.dispose();
  });
  return service;
});
