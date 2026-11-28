import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../models/domain_models.dart';

class SyncBatchResponseModel {
  const SyncBatchResponseModel({
    required this.processedCount,
    required this.conflictCount,
  });

  final int processedCount;
  final int conflictCount;
}

class ApiClient {
  ApiClient({
    required this.dio,
    Dio? uploadDio,
  }) : _uploadDio = uploadDio ??
            Dio(
              BaseOptions(
                connectTimeout: const Duration(seconds: 15),
                receiveTimeout: const Duration(seconds: 30),
                sendTimeout: const Duration(seconds: 30),
              ),
            );

  final Dio dio;
  final Dio _uploadDio;

  static String extractErrorMessage(
    Object error, [
    String fallback = 'Đã có lỗi kết nối máy chủ',
  ]) {
    if (error is DioException) {
      final data = error.response?.data;
      if (data is Map<String, dynamic>) {
        final err = data['error'];
        if (err is Map<String, dynamic>) {
          final code = err['code'] as String?;
          switch (code) {
            case 'INVALID_CREDENTIALS':
              return 'Số điện thoại hoặc mật khẩu không đúng.';
            case 'TOKEN_REVOKED':
              return 'Tài khoản đã bị thu hồi phiên truy cập.';
            case 'SHOP_SUSPENDED':
              return 'Hộ kinh doanh đang bị tạm khóa.';
            case 'SSRF_BLOCKED_URL':
              return 'Link bản đồ không hợp lệ hoặc bị chặn bảo mật (SSRF Guard).';
            case 'ORDER_ALREADY_DELIVERED':
              return 'Đơn hàng đã giao xong, không thể chuyển shipper.';
            default:
              if (err['message'] is String) {
                return err['message'] as String;
              }
          }
        }
      }
      if (error.type == DioExceptionType.connectionError ||
          error.type == DioExceptionType.connectionTimeout) {
        return 'Không có kết nối mạng tới máy chủ API.';
      }
    }
    return fallback;
  }

  // --- Auth ---
  Future<({AuthUser user, AuthTokens tokens})> login({
    required String phone,
    required String password,
  }) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/auth/login',
      data: {'phone': phone, 'password': password},
    );
    final data = res.data!['data'] as Map<String, dynamic>;
    return (
      user: AuthUser.fromJson(data['user'] as Map<String, dynamic>),
      tokens: AuthTokens(
        accessToken: data['accessToken'] as String,
        refreshToken: data['refreshToken'] as String,
      ),
    );
  }

  Future<void> logout(String refreshToken) async {
    await dio.post<Map<String, dynamic>>(
      '/auth/logout',
      data: {'refreshToken': refreshToken},
    );
  }

  // --- Zalo Parser & Orders ---
  Future<ParseZaloResult> parseZalo(String rawText) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/orders/parse-zalo',
      data: {'rawText': rawText},
    );
    return ParseZaloResult.fromJson(res.data!['data'] as Map<String, dynamic>);
  }

  Future<OrderItem> createOrder({
    required String idempotencyKey,
    required String customerPhone,
    String? customerName,
    required String addressLabel,
    required String addressText,
    required LatLngPoint location,
    required String coordSource,
    String? saveAddressMode,
    required int codAmount,
    required int shippingFee,
    required String shippingPayer,
    String? deliveryNote,
  }) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/orders',
      options: Options(headers: {'Idempotency-Key': idempotencyKey}),
      data: {
        'customerPhone': customerPhone,
        if (customerName != null && customerName.isNotEmpty)
          'customerName': customerName,
        'addressLabel': addressLabel,
        'addressText': addressText,
        'location': location.toJson(),
        'coordSource': coordSource,
        'saveAddressMode': ?saveAddressMode,
        'codAmount': codAmount,
        'shippingFee': shippingFee,
        'shippingPayer': shippingPayer,
        if (deliveryNote != null && deliveryNote.isNotEmpty)
          'deliveryNote': deliveryNote,
      },
    );
    return OrderItem.fromOrderJson(res.data!['data'] as Map<String, dynamic>);
  }

  Future<List<OrderItem>> fetchOrders({String? status}) async {
    final res = await dio.get<Map<String, dynamic>>(
      '/orders',
      queryParameters: {
        'limit': 100,
        'status': ?status,
      },
    );
    final list = res.data!['data'] as List<dynamic>;
    return list
        .map((e) => OrderItem.fromOrderJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> reassignOrder({
    required String orderId,
    required String toShipperId,
    String? reason,
  }) async {
    await dio.post<Map<String, dynamic>>(
      '/orders/$orderId/reassign',
      data: {
        'toShipperId': toShipperId,
        if (reason != null && reason.isNotEmpty) 'reason': reason,
      },
    );
  }

  Future<void> updateOrderStatus({
    required String orderId,
    required String status,
    String? podPhotoKey,
    String? failReason,
    LatLngPoint? verifiedLocation,
    bool updateCustomerCoord = false,
    String? clientTimestamp,
  }) async {
    await dio.patch<Map<String, dynamic>>(
      '/orders/$orderId/status',
      data: {
        'status': status,
        'podPhotoKey': ?podPhotoKey,
        'failReason': ?failReason,
        if (verifiedLocation != null)
          'verifiedLocation': verifiedLocation.toJson(),
        'updateCustomerCoord': updateCustomerCoord,
        'clientTimestamp': ?clientTimestamp,
      },
    );
  }

  Future<SyncBatchResponseModel> syncOrderBatch(
    List<Map<String, dynamic>> events,
  ) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/orders/sync-batch',
      data: {'events': events},
    );
    final data = res.data!['data'] as Map<String, dynamic>;
    final processed = (data['processed'] as List<dynamic>? ?? const []);
    final conflicts = (data['conflicts'] as List<dynamic>? ?? const []);
    return SyncBatchResponseModel(
      processedCount: processed.length,
      conflictCount: conflicts.length,
    );
  }

  // --- Shippers & Routes ---
  Future<List<ShipperItem>> fetchShippers() async {
    final res = await dio.get<Map<String, dynamic>>('/shops/shippers');
    final list = res.data!['data'] as List<dynamic>;
    return list
        .map((e) => ShipperItem.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> autoAssignRoutes({
    required String tripDate,
    required List<String> orderIds,
    required List<String> shipperIds,
  }) async {
    await dio.post<Map<String, dynamic>>(
      '/routes/auto-assign',
      data: {
        'tripDate': tripDate,
        'orderIds': orderIds,
        'shipperIds': shipperIds,
      },
    );
  }

  Future<ActiveRouteModel?> fetchMyActiveRoute() async {
    final res = await dio.get<Map<String, dynamic>>('/routes/my-active');
    final data = res.data?['data'];
    if (data == null) return null;
    return ActiveRouteModel.fromJson(data as Map<String, dynamic>);
  }

  // --- Hazards ---
  Future<List<HazardZoneModel>> fetchActiveHazards() async {
    final res = await dio.get<Map<String, dynamic>>('/hazards/active');
    final list = res.data!['data'] as List<dynamic>;
    return list
        .map((e) => HazardZoneModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<HazardZoneModel> reportHazard({
    required String hazardType,
    required LatLngPoint location,
    int radiusMeters = 80,
    int ttlMinutes = 150,
    String? photoKey,
  }) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/hazards',
      data: {
        'hazardType': hazardType,
        'location': location.toJson(),
        'radiusMeters': radiusMeters,
        'ttlMinutes': ttlMinutes,
        'photoKey': ?photoKey,
      },
    );
    return HazardZoneModel.fromJson(res.data!['data'] as Map<String, dynamic>);
  }

  Future<void> dismissHazard(String hazardId) async {
    await dio.patch<Map<String, dynamic>>('/hazards/$hazardId/dismiss');
  }

  // --- Media Direct Presigned Upload (S3/R2, never routed through Node RAM) ---
  Future<PresignedUploadModel> createPresignedUpload({
    required String purpose,
    required String contentType,
    required int sizeBytes,
  }) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/media/presigned-upload',
      data: {
        'purpose': purpose,
        'contentType': contentType,
        'sizeBytes': sizeBytes,
      },
    );
    return PresignedUploadModel.fromJson(
      res.data!['data'] as Map<String, dynamic>,
    );
  }

  Future<void> uploadBytesToPresignedUrl({
    required String uploadUrl,
    required Uint8List bytes,
    required String contentType,
  }) async {
    await _uploadDio.put<void>(
      uploadUrl,
      data: Stream.fromIterable([bytes]),
      options: Options(
        headers: {
          'Content-Type': contentType,
          'Content-Length': bytes.length,
        },
      ),
    );
  }

  // --- 2-Way COD Settlements ---
  Future<List<CodSettlementItem>> fetchCodSettlements() async {
    final res = await dio.get<Map<String, dynamic>>(
      '/cod/settlements',
      queryParameters: {'limit': 50},
    );
    final list = res.data!['data'] as List<dynamic>;
    return list
        .map((e) => CodSettlementItem.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<CodSettlementItem> submitCodSettlement({
    String? routeId,
    String? settlementDate,
    String? note,
  }) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/cod/settlements/submit',
      data: {
        'routeId': ?routeId,
        'settlementDate': ?settlementDate,
        if (note != null && note.isNotEmpty) 'note': note,
      },
    );
    return CodSettlementItem.fromJson(
      res.data!['data'] as Map<String, dynamic>,
    );
  }

  Future<CodSettlementItem> confirmCodSettlement(
    String settlementId, {
    String? note,
  }) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/cod/settlements/$settlementId/confirm',
      data: {
        if (note != null && note.isNotEmpty) 'note': note,
      },
    );
    return CodSettlementItem.fromJson(
      res.data!['data'] as Map<String, dynamic>,
    );
  }
}
