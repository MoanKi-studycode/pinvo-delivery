import 'package:dio/dio.dart';

import '../database/app_database.dart';

typedef RevokedSessionCallback = void Function(String reasonCode);
typedef StopForegroundCallback = Future<void> Function();

/// Dio interceptor that:
/// 1. Injects Bearer access token from Drift `local_sessions`.
/// 2. Automatically rotates expired access tokens via `POST /auth/refresh`.
/// 3. On `401 TOKEN_REVOKED` or `403 SHOP_SUSPENDED` (or failed refresh), IMMEDIATELY wipes
///    all Drift SQLite data (`wipeAllData()`), stops the Foreground Location Service,
///    and triggers redirect back to Login (PRD UC-02 & AGENTS.md 3.3.3).
class AuthInterceptor extends QueuedInterceptor {
  AuthInterceptor({
    required this.db,
    required this.refreshDio,
    required this.retryDio,
    required this.onStopForegroundService,
    required this.onSessionRevoked,
  });

  final AppDatabase db;
  final Dio refreshDio;
  final Dio retryDio;
  final StopForegroundCallback onStopForegroundService;
  final RevokedSessionCallback onSessionRevoked;

  static const _retryExtraKey = '_auth_retried';

  bool _isAuthPublicEndpoint(String path) {
    return path.contains('/auth/login') || path.contains('/auth/refresh');
  }

  String? _extractErrorCode(Response<dynamic>? response) {
    final data = response?.data;
    if (data is Map<String, dynamic>) {
      final err = data['error'];
      if (err is Map<String, dynamic> && err['code'] is String) {
        return err['code'] as String;
      }
    }
    return null;
  }

  Future<void> _wipeAndForceLogout(String reasonCode) async {
    await db.wipeAllData();
    await onStopForegroundService();
    onSessionRevoked(reasonCode);
  }

  @override
  Future<void> onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    if (!_isAuthPublicEndpoint(options.path)) {
      final session = await db.getCurrentSession();
      if (session != null && session.accessToken.isNotEmpty) {
        options.headers['Authorization'] = 'Bearer ${session.accessToken}';
      }
    }
    handler.next(options);
  }

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    final requestOptions = err.requestOptions;
    if (_isAuthPublicEndpoint(requestOptions.path)) {
      return handler.next(err);
    }

    final statusCode = err.response?.statusCode;
    final errorCode = _extractErrorCode(err.response);

    // Immediate hard wipe on TOKEN_REVOKED (401) or SHOP_SUSPENDED (403)
    if ((statusCode == 401 && errorCode == 'TOKEN_REVOKED') ||
        (statusCode == 403 && errorCode == 'SHOP_SUSPENDED')) {
      await _wipeAndForceLogout(errorCode!);
      return handler.next(err);
    }

    // Attempt refresh once on regular 401 (e.g. TOKEN_EXPIRED / UNAUTHORIZED)
    final alreadyRetried = requestOptions.extra[_retryExtraKey] == true;
    if (statusCode == 401 && !alreadyRetried) {
      final session = await db.getCurrentSession();
      if (session == null || session.refreshToken.isEmpty) {
        await _wipeAndForceLogout('UNAUTHORIZED');
        return handler.next(err);
      }

      try {
        final refreshRes = await refreshDio.post<Map<String, dynamic>>(
          '/auth/refresh',
          data: {'refreshToken': session.refreshToken},
        );
        final payload = refreshRes.data?['data'] as Map<String, dynamic>?;
        final newAccess = payload?['accessToken'] as String?;
        final newRefresh = payload?['refreshToken'] as String?;

        if (newAccess == null || newRefresh == null) {
          await _wipeAndForceLogout('TOKEN_REVOKED');
          return handler.next(err);
        }

        await db.updateTokens(
          accessToken: newAccess,
          refreshToken: newRefresh,
        );

        final retryOptions = requestOptions.copyWith(
          headers: {
            ...requestOptions.headers,
            'Authorization': 'Bearer $newAccess',
          },
          extra: {
            ...requestOptions.extra,
            _retryExtraKey: true,
          },
        );

        final retriedResponse = await retryDio.fetch<dynamic>(retryOptions);
        return handler.resolve(retriedResponse);
      } on DioException catch (refreshErr) {
        final refreshCode = _extractErrorCode(refreshErr.response) ?? 'TOKEN_REVOKED';
        await _wipeAndForceLogout(refreshCode);
        return handler.next(err);
      } catch (_) {
        await _wipeAndForceLogout('TOKEN_REVOKED');
        return handler.next(err);
      }
    }

    return handler.next(err);
  }
}
