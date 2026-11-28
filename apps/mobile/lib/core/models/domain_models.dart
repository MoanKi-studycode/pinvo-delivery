class LatLngPoint {
  const LatLngPoint({required this.lat, required this.lng});

  final double lat;
  final double lng;

  factory LatLngPoint.fromJson(Map<String, dynamic> json) {
    return LatLngPoint(
      lat: (json['lat'] as num).toDouble(),
      lng: (json['lng'] as num).toDouble(),
    );
  }

  Map<String, dynamic> toJson() => {'lat': lat, 'lng': lng};
}

class AuthUser {
  const AuthUser({
    required this.id,
    required this.role,
    required this.shopId,
    required this.fullName,
  });

  final String id;
  final String role; // SUPER_ADMIN | SHOP_OWNER | SHIPPER
  final String? shopId;
  final String fullName;

  bool get isShopOwner => role == 'SHOP_OWNER';
  bool get isShipper => role == 'SHIPPER';

  factory AuthUser.fromJson(Map<String, dynamic> json) {
    return AuthUser(
      id: json['id'] as String,
      role: json['role'] as String,
      shopId: json['shopId'] as String?,
      fullName: json['fullName'] as String,
    );
  }
}

class AuthTokens {
  const AuthTokens({
    required this.accessToken,
    required this.refreshToken,
  });

  final String accessToken;
  final String refreshToken;
}

class MatchedCustomerAddress {
  const MatchedCustomerAddress({
    required this.id,
    required this.label,
    required this.addressText,
    required this.location,
  });

  final String id;
  final String label;
  final String addressText;
  final LatLngPoint location;

  factory MatchedCustomerAddress.fromJson(Map<String, dynamic> json) {
    return MatchedCustomerAddress(
      id: json['id'] as String,
      label: json['label'] as String,
      addressText: (json['addressText'] as String?) ?? '',
      location: LatLngPoint.fromJson(json['location'] as Map<String, dynamic>),
    );
  }
}

class MatchedCustomer {
  const MatchedCustomer({
    required this.id,
    required this.fullName,
    required this.defaultAddress,
  });

  final String id;
  final String? fullName;
  final MatchedCustomerAddress? defaultAddress;

  factory MatchedCustomer.fromJson(Map<String, dynamic> json) {
    return MatchedCustomer(
      id: json['id'] as String,
      fullName: json['fullName'] as String?,
      defaultAddress: json['defaultAddress'] != null
          ? MatchedCustomerAddress.fromJson(
              json['defaultAddress'] as Map<String, dynamic>,
            )
          : null,
    );
  }
}

class ParseZaloResult {
  const ParseZaloResult({
    required this.phone,
    required this.note,
    required this.location,
    required this.coordSource,
    required this.matchedCustomer,
    required this.distanceWarningMeters,
  });

  final String? phone;
  final String note;
  final LatLngPoint? location;
  final String? coordSource;
  final MatchedCustomer? matchedCustomer;
  final int? distanceWarningMeters;

  bool get exceedsDistanceThreshold =>
      distanceWarningMeters != null && distanceWarningMeters! > 200;

  factory ParseZaloResult.fromJson(Map<String, dynamic> json) {
    return ParseZaloResult(
      phone: json['phone'] as String?,
      note: (json['note'] as String?) ?? '',
      location: json['location'] != null
          ? LatLngPoint.fromJson(json['location'] as Map<String, dynamic>)
          : null,
      coordSource: json['coordSource'] as String?,
      matchedCustomer: json['matchedCustomer'] != null
          ? MatchedCustomer.fromJson(
              json['matchedCustomer'] as Map<String, dynamic>,
            )
          : null,
      distanceWarningMeters: (json['distanceWarningMeters'] as num?)?.toInt(),
    );
  }
}

class OrderItem {
  const OrderItem({
    required this.id,
    required this.customerPhone,
    required this.customerName,
    required this.status,
    required this.codAmount,
    required this.shippingFee,
    required this.shippingPayer,
    required this.deliveryAddressText,
    required this.deliveryLocation,
    required this.deliveryNote,
    required this.assignedShipperId,
    required this.routeId,
    required this.stopOrder,
    required this.eta,
    required this.syncConflictFlag,
  });

  final String id;
  final String customerPhone;
  final String? customerName;
  final String status;
  final int codAmount;
  final int shippingFee;
  final String shippingPayer;
  final String deliveryAddressText;
  final LatLngPoint? deliveryLocation;
  final String? deliveryNote;
  final String? assignedShipperId;
  final String? routeId;
  final int? stopOrder;
  final String? eta;
  final bool syncConflictFlag;

  factory OrderItem.fromOrderJson(Map<String, dynamic> json) {
    return OrderItem(
      id: json['id'] as String,
      customerPhone: (json['customerPhone'] as String?) ?? '',
      customerName: json['customerName'] as String?,
      status: json['status'] as String,
      codAmount: (json['codAmount'] as num?)?.toInt() ?? 0,
      shippingFee: (json['shippingFee'] as num?)?.toInt() ?? 0,
      shippingPayer: (json['shippingPayer'] as String?) ?? 'RECEIVER',
      deliveryAddressText: (json['deliveryAddressText'] as String?) ?? '',
      deliveryLocation: json['deliveryLocation'] != null
          ? LatLngPoint.fromJson(json['deliveryLocation'] as Map<String, dynamic>)
          : null,
      deliveryNote: json['deliveryNote'] as String?,
      assignedShipperId: json['assignedShipperId'] as String?,
      routeId: json['routeId'] as String?,
      stopOrder: null,
      eta: null,
      syncConflictFlag: (json['syncConflictFlag'] as bool?) ?? false,
    );
  }

  factory OrderItem.fromRouteStopJson(Map<String, dynamic> json, String routeId) {
    return OrderItem(
      id: json['orderId'] as String,
      customerPhone: (json['customerPhone'] as String?) ?? '',
      customerName: json['customerName'] as String?,
      status: json['status'] as String,
      codAmount: (json['codAmount'] as num?)?.toInt() ?? 0,
      shippingFee: (json['shippingFee'] as num?)?.toInt() ?? 0,
      shippingPayer: (json['shippingPayer'] as String?) ?? 'RECEIVER',
      deliveryAddressText: (json['deliveryAddressText'] as String?) ?? '',
      deliveryLocation: json['deliveryLocation'] != null
          ? LatLngPoint.fromJson(json['deliveryLocation'] as Map<String, dynamic>)
          : null,
      deliveryNote: json['deliveryNote'] as String?,
      assignedShipperId: null,
      routeId: routeId,
      stopOrder: (json['stopOrder'] as num?)?.toInt(),
      eta: json['eta'] as String?,
      syncConflictFlag: false,
    );
  }
}

class ActiveRouteModel {
  const ActiveRouteModel({
    required this.id,
    required this.shipperId,
    required this.tripDate,
    required this.tripSequence,
    required this.status,
    required this.hasHazardFallback,
    required this.warning,
    required this.routeGeometry,
    required this.totalDistanceMeters,
    required this.stops,
  });

  final String id;
  final String shipperId;
  final String tripDate;
  final int tripSequence;
  final String status;
  final bool hasHazardFallback;
  final String? warning;
  final String? routeGeometry;
  final int totalDistanceMeters;
  final List<OrderItem> stops;

  factory ActiveRouteModel.fromJson(Map<String, dynamic> json) {
    final routeId = json['id'] as String;
    final rawStops = (json['stops'] as List<dynamic>? ?? const []);
    return ActiveRouteModel(
      id: routeId,
      shipperId: json['shipperId'] as String,
      tripDate: json['tripDate'] as String,
      tripSequence: (json['tripSequence'] as num).toInt(),
      status: json['status'] as String,
      hasHazardFallback: (json['hasHazardFallback'] as bool?) ?? false,
      warning: json['warning'] as String?,
      routeGeometry: json['routeGeometry'] as String?,
      totalDistanceMeters: (json['totalDistanceMeters'] as num?)?.toInt() ?? 0,
      stops: rawStops
          .map(
            (e) => OrderItem.fromRouteStopJson(
              e as Map<String, dynamic>,
              routeId,
            ),
          )
          .toList(),
    );
  }
}

class HazardZoneModel {
  const HazardZoneModel({
    required this.id,
    required this.hazardType,
    required this.centerPoint,
    required this.areaGeoJson,
    required this.isActive,
    required this.expiresAt,
  });

  final String id;
  final String hazardType;
  final LatLngPoint centerPoint;
  final Map<String, dynamic> areaGeoJson;
  final bool isActive;
  final String expiresAt;

  factory HazardZoneModel.fromJson(Map<String, dynamic> json) {
    return HazardZoneModel(
      id: json['id'] as String,
      hazardType: json['hazardType'] as String,
      centerPoint: LatLngPoint.fromJson(
        json['centerPoint'] as Map<String, dynamic>,
      ),
      areaGeoJson: (json['area'] as Map<String, dynamic>?) ?? const {},
      isActive: (json['isActive'] as bool?) ?? true,
      expiresAt: json['expiresAt'] as String,
    );
  }
}

class ShipperItem {
  const ShipperItem({
    required this.id,
    required this.fullName,
    required this.phone,
    required this.isActive,
  });

  final String id;
  final String fullName;
  final String phone;
  final bool isActive;

  factory ShipperItem.fromJson(Map<String, dynamic> json) {
    return ShipperItem(
      id: json['id'] as String,
      fullName: json['fullName'] as String,
      phone: json['phone'] as String,
      isActive: (json['isActive'] as bool?) ?? true,
    );
  }
}

class CodSettlementItem {
  const CodSettlementItem({
    required this.id,
    required this.shipperId,
    required this.routeId,
    required this.settlementDate,
    required this.totalCodGoods,
    required this.totalShippingCollected,
    required this.status,
    required this.submittedAt,
    required this.confirmedAt,
    required this.note,
  });

  final String id;
  final String shipperId;
  final String? routeId;
  final String settlementDate;
  final int totalCodGoods;
  final int totalShippingCollected;
  final String status;
  final String submittedAt;
  final String? confirmedAt;
  final String? note;

  factory CodSettlementItem.fromJson(Map<String, dynamic> json) {
    return CodSettlementItem(
      id: json['id'] as String,
      shipperId: json['shipperId'] as String,
      routeId: json['routeId'] as String?,
      settlementDate: json['settlementDate'] as String,
      totalCodGoods: (json['totalCodGoods'] as num?)?.toInt() ?? 0,
      totalShippingCollected:
          (json['totalShippingCollected'] as num?)?.toInt() ?? 0,
      status: json['status'] as String,
      submittedAt: json['submittedAt'] as String,
      confirmedAt: json['confirmedAt'] as String?,
      note: json['note'] as String?,
    );
  }
}

class PresignedUploadModel {
  const PresignedUploadModel({
    required this.uploadUrl,
    required this.objectKey,
    required this.expiresInSeconds,
  });

  final String uploadUrl;
  final String objectKey;
  final int expiresInSeconds;

  factory PresignedUploadModel.fromJson(Map<String, dynamic> json) {
    return PresignedUploadModel(
      uploadUrl: json['uploadUrl'] as String,
      objectKey: json['objectKey'] as String,
      expiresInSeconds: (json['expiresInSeconds'] as num).toInt(),
    );
  }
}

String formatVnd(int amount) {
  final str = amount.abs().toString();
  final buffer = StringBuffer();
  for (var i = 0; i < str.length; i++) {
    final reverseIdx = str.length - i;
    buffer.write(str[i]);
    if (reverseIdx > 1 && reverseIdx % 3 == 1) {
      buffer.write('.');
    }
  }
  final sign = amount < 0 ? '-' : '';
  return '$sign${buffer.toString()} đ';
}
