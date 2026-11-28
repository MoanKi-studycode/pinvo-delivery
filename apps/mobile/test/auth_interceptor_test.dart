import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:sme_delivery_mobile/core/database/app_database.dart';
import 'package:sme_delivery_mobile/core/network/auth_interceptor.dart';

class MockAppDatabase extends Mock implements AppDatabase {}

class MockDio extends Mock implements Dio {}

class MockErrorInterceptorHandler extends Mock
    implements ErrorInterceptorHandler {}

class MockRequestInterceptorHandler extends Mock
    implements RequestInterceptorHandler {}

void main() {
  setUpAll(() {
    registerFallbackValue(RequestOptions(path: '/orders'));
    registerFallbackValue(
      DioException(requestOptions: RequestOptions(path: '/orders')),
    );
    registerFallbackValue(
      Response<dynamic>(requestOptions: RequestOptions(path: '/orders')),
    );
  });

  late MockAppDatabase mockDb;
  late MockDio mockRefreshDio;
  late MockDio mockRetryDio;
  late bool foregroundStopped;
  late String? revokedReason;
  late AuthInterceptor interceptor;

  setUp(() {
    mockDb = MockAppDatabase();
    mockRefreshDio = MockDio();
    mockRetryDio = MockDio();
    foregroundStopped = false;
    revokedReason = null;

    when(() => mockDb.wipeAllData()).thenAnswer((_) async {});

    interceptor = AuthInterceptor(
      db: mockDb,
      refreshDio: mockRefreshDio,
      retryDio: mockRetryDio,
      onStopForegroundService: () async {
        foregroundStopped = true;
      },
      onSessionRevoked: (reason) {
        revokedReason = reason;
      },
    );
  });

  test(
    'wipes Drift SQLite, stops Foreground Service, and redirects on 401 TOKEN_REVOKED',
    () async {
      final handler = MockErrorInterceptorHandler();
      when(() => handler.next(any())).thenReturn(null);

      final reqOptions = RequestOptions(path: '/routes/my-active');
      final err = DioException(
        requestOptions: reqOptions,
        response: Response<Map<String, dynamic>>(
          requestOptions: reqOptions,
          statusCode: 401,
          data: {
            'success': false,
            'error': {
              'code': 'TOKEN_REVOKED',
              'message': 'User session has been revoked',
            },
          },
        ),
        type: DioExceptionType.badResponse,
      );

      await interceptor.onError(err, handler);

      verify(() => mockDb.wipeAllData()).called(1);
      verifyNever(() => mockRefreshDio.post<Map<String, dynamic>>(any()));
      expect(foregroundStopped, isTrue);
      expect(revokedReason, 'TOKEN_REVOKED');
      verify(() => handler.next(err)).called(1);
    },
  );

  test(
    'wipes Drift SQLite and stops Foreground Service on 403 SHOP_SUSPENDED',
    () async {
      final handler = MockErrorInterceptorHandler();
      when(() => handler.next(any())).thenReturn(null);

      final reqOptions = RequestOptions(path: '/orders');
      final err = DioException(
        requestOptions: reqOptions,
        response: Response<Map<String, dynamic>>(
          requestOptions: reqOptions,
          statusCode: 403,
          data: {
            'success': false,
            'error': {
              'code': 'SHOP_SUSPENDED',
              'message': 'Shop account is suspended',
            },
          },
        ),
        type: DioExceptionType.badResponse,
      );

      await interceptor.onError(err, handler);

      verify(() => mockDb.wipeAllData()).called(1);
      expect(foregroundStopped, isTrue);
      expect(revokedReason, 'SHOP_SUSPENDED');
      verify(() => handler.next(err)).called(1);
    },
  );

  test(
    'refreshes expired token and retries original request on 401 TOKEN_EXPIRED',
    () async {
      final handler = MockErrorInterceptorHandler();
      when(() => handler.resolve(any())).thenReturn(null);

      when(() => mockDb.getCurrentSession()).thenAnswer(
        (_) async => const LocalSessionRow(
          id: 'current',
          userId: 'shipper-1',
          role: 'SHIPPER',
          shopId: 'shop-1',
          fullName: 'Shipper Test',
          accessToken: 'old_access',
          refreshToken: 'old_refresh',
        ),
      );
      when(
        () => mockDb.updateTokens(
          accessToken: any(named: 'accessToken'),
          refreshToken: any(named: 'refreshToken'),
        ),
      ).thenAnswer((_) async {});

      when(
        () => mockRefreshDio.post<Map<String, dynamic>>(
          '/auth/refresh',
          data: {'refreshToken': 'old_refresh'},
        ),
      ).thenAnswer(
        (_) async => Response<Map<String, dynamic>>(
          requestOptions: RequestOptions(path: '/auth/refresh'),
          statusCode: 200,
          data: {
            'success': true,
            'data': {
              'accessToken': 'new_access',
              'refreshToken': 'new_refresh',
            },
          },
        ),
      );

      final reqOptions = RequestOptions(path: '/routes/my-active');
      final retriedResponse = Response<Map<String, dynamic>>(
        requestOptions: reqOptions,
        statusCode: 200,
        data: {'success': true, 'data': null},
      );
      when(() => mockRetryDio.fetch<dynamic>(any()))
          .thenAnswer((_) async => retriedResponse);

      final err = DioException(
        requestOptions: reqOptions,
        response: Response<Map<String, dynamic>>(
          requestOptions: reqOptions,
          statusCode: 401,
          data: {
            'success': false,
            'error': {
              'code': 'TOKEN_EXPIRED',
              'message': 'Token expired',
            },
          },
        ),
        type: DioExceptionType.badResponse,
      );

      await interceptor.onError(err, handler);

      verify(
        () => mockDb.updateTokens(
          accessToken: 'new_access',
          refreshToken: 'new_refresh',
        ),
      ).called(1);
      verify(() => handler.resolve(retriedResponse)).called(1);
      verifyNever(() => mockDb.wipeAllData());
      expect(revokedReason, isNull);
    },
  );
}
