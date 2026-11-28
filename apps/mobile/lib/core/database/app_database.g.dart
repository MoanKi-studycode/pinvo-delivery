// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'app_database.dart';

// ignore_for_file: type=lint
class $LocalSessionsTable extends LocalSessions
    with TableInfo<$LocalSessionsTable, LocalSessionRow> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $LocalSessionsTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<String> id = GeneratedColumn<String>(
    'id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _userIdMeta = const VerificationMeta('userId');
  @override
  late final GeneratedColumn<String> userId = GeneratedColumn<String>(
    'user_id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _roleMeta = const VerificationMeta('role');
  @override
  late final GeneratedColumn<String> role = GeneratedColumn<String>(
    'role',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _shopIdMeta = const VerificationMeta('shopId');
  @override
  late final GeneratedColumn<String> shopId = GeneratedColumn<String>(
    'shop_id',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _fullNameMeta = const VerificationMeta(
    'fullName',
  );
  @override
  late final GeneratedColumn<String> fullName = GeneratedColumn<String>(
    'full_name',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _accessTokenMeta = const VerificationMeta(
    'accessToken',
  );
  @override
  late final GeneratedColumn<String> accessToken = GeneratedColumn<String>(
    'access_token',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _refreshTokenMeta = const VerificationMeta(
    'refreshToken',
  );
  @override
  late final GeneratedColumn<String> refreshToken = GeneratedColumn<String>(
    'refresh_token',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  @override
  List<GeneratedColumn> get $columns => [
    id,
    userId,
    role,
    shopId,
    fullName,
    accessToken,
    refreshToken,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'local_sessions';
  @override
  VerificationContext validateIntegrity(
    Insertable<LocalSessionRow> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    } else if (isInserting) {
      context.missing(_idMeta);
    }
    if (data.containsKey('user_id')) {
      context.handle(
        _userIdMeta,
        userId.isAcceptableOrUnknown(data['user_id']!, _userIdMeta),
      );
    } else if (isInserting) {
      context.missing(_userIdMeta);
    }
    if (data.containsKey('role')) {
      context.handle(
        _roleMeta,
        role.isAcceptableOrUnknown(data['role']!, _roleMeta),
      );
    } else if (isInserting) {
      context.missing(_roleMeta);
    }
    if (data.containsKey('shop_id')) {
      context.handle(
        _shopIdMeta,
        shopId.isAcceptableOrUnknown(data['shop_id']!, _shopIdMeta),
      );
    }
    if (data.containsKey('full_name')) {
      context.handle(
        _fullNameMeta,
        fullName.isAcceptableOrUnknown(data['full_name']!, _fullNameMeta),
      );
    } else if (isInserting) {
      context.missing(_fullNameMeta);
    }
    if (data.containsKey('access_token')) {
      context.handle(
        _accessTokenMeta,
        accessToken.isAcceptableOrUnknown(
          data['access_token']!,
          _accessTokenMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_accessTokenMeta);
    }
    if (data.containsKey('refresh_token')) {
      context.handle(
        _refreshTokenMeta,
        refreshToken.isAcceptableOrUnknown(
          data['refresh_token']!,
          _refreshTokenMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_refreshTokenMeta);
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  LocalSessionRow map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return LocalSessionRow(
      id: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}id'],
      )!,
      userId: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}user_id'],
      )!,
      role: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}role'],
      )!,
      shopId: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}shop_id'],
      ),
      fullName: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}full_name'],
      )!,
      accessToken: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}access_token'],
      )!,
      refreshToken: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}refresh_token'],
      )!,
    );
  }

  @override
  $LocalSessionsTable createAlias(String alias) {
    return $LocalSessionsTable(attachedDatabase, alias);
  }
}

class LocalSessionRow extends DataClass implements Insertable<LocalSessionRow> {
  final String id;
  final String userId;
  final String role;
  final String? shopId;
  final String fullName;
  final String accessToken;
  final String refreshToken;
  const LocalSessionRow({
    required this.id,
    required this.userId,
    required this.role,
    this.shopId,
    required this.fullName,
    required this.accessToken,
    required this.refreshToken,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<String>(id);
    map['user_id'] = Variable<String>(userId);
    map['role'] = Variable<String>(role);
    if (!nullToAbsent || shopId != null) {
      map['shop_id'] = Variable<String>(shopId);
    }
    map['full_name'] = Variable<String>(fullName);
    map['access_token'] = Variable<String>(accessToken);
    map['refresh_token'] = Variable<String>(refreshToken);
    return map;
  }

  LocalSessionsCompanion toCompanion(bool nullToAbsent) {
    return LocalSessionsCompanion(
      id: Value(id),
      userId: Value(userId),
      role: Value(role),
      shopId: shopId == null && nullToAbsent
          ? const Value.absent()
          : Value(shopId),
      fullName: Value(fullName),
      accessToken: Value(accessToken),
      refreshToken: Value(refreshToken),
    );
  }

  factory LocalSessionRow.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return LocalSessionRow(
      id: serializer.fromJson<String>(json['id']),
      userId: serializer.fromJson<String>(json['userId']),
      role: serializer.fromJson<String>(json['role']),
      shopId: serializer.fromJson<String?>(json['shopId']),
      fullName: serializer.fromJson<String>(json['fullName']),
      accessToken: serializer.fromJson<String>(json['accessToken']),
      refreshToken: serializer.fromJson<String>(json['refreshToken']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<String>(id),
      'userId': serializer.toJson<String>(userId),
      'role': serializer.toJson<String>(role),
      'shopId': serializer.toJson<String?>(shopId),
      'fullName': serializer.toJson<String>(fullName),
      'accessToken': serializer.toJson<String>(accessToken),
      'refreshToken': serializer.toJson<String>(refreshToken),
    };
  }

  LocalSessionRow copyWith({
    String? id,
    String? userId,
    String? role,
    Value<String?> shopId = const Value.absent(),
    String? fullName,
    String? accessToken,
    String? refreshToken,
  }) => LocalSessionRow(
    id: id ?? this.id,
    userId: userId ?? this.userId,
    role: role ?? this.role,
    shopId: shopId.present ? shopId.value : this.shopId,
    fullName: fullName ?? this.fullName,
    accessToken: accessToken ?? this.accessToken,
    refreshToken: refreshToken ?? this.refreshToken,
  );
  LocalSessionRow copyWithCompanion(LocalSessionsCompanion data) {
    return LocalSessionRow(
      id: data.id.present ? data.id.value : this.id,
      userId: data.userId.present ? data.userId.value : this.userId,
      role: data.role.present ? data.role.value : this.role,
      shopId: data.shopId.present ? data.shopId.value : this.shopId,
      fullName: data.fullName.present ? data.fullName.value : this.fullName,
      accessToken: data.accessToken.present
          ? data.accessToken.value
          : this.accessToken,
      refreshToken: data.refreshToken.present
          ? data.refreshToken.value
          : this.refreshToken,
    );
  }

  @override
  String toString() {
    return (StringBuffer('LocalSessionRow(')
          ..write('id: $id, ')
          ..write('userId: $userId, ')
          ..write('role: $role, ')
          ..write('shopId: $shopId, ')
          ..write('fullName: $fullName, ')
          ..write('accessToken: $accessToken, ')
          ..write('refreshToken: $refreshToken')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
    id,
    userId,
    role,
    shopId,
    fullName,
    accessToken,
    refreshToken,
  );
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is LocalSessionRow &&
          other.id == this.id &&
          other.userId == this.userId &&
          other.role == this.role &&
          other.shopId == this.shopId &&
          other.fullName == this.fullName &&
          other.accessToken == this.accessToken &&
          other.refreshToken == this.refreshToken);
}

class LocalSessionsCompanion extends UpdateCompanion<LocalSessionRow> {
  final Value<String> id;
  final Value<String> userId;
  final Value<String> role;
  final Value<String?> shopId;
  final Value<String> fullName;
  final Value<String> accessToken;
  final Value<String> refreshToken;
  final Value<int> rowid;
  const LocalSessionsCompanion({
    this.id = const Value.absent(),
    this.userId = const Value.absent(),
    this.role = const Value.absent(),
    this.shopId = const Value.absent(),
    this.fullName = const Value.absent(),
    this.accessToken = const Value.absent(),
    this.refreshToken = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  LocalSessionsCompanion.insert({
    required String id,
    required String userId,
    required String role,
    this.shopId = const Value.absent(),
    required String fullName,
    required String accessToken,
    required String refreshToken,
    this.rowid = const Value.absent(),
  }) : id = Value(id),
       userId = Value(userId),
       role = Value(role),
       fullName = Value(fullName),
       accessToken = Value(accessToken),
       refreshToken = Value(refreshToken);
  static Insertable<LocalSessionRow> custom({
    Expression<String>? id,
    Expression<String>? userId,
    Expression<String>? role,
    Expression<String>? shopId,
    Expression<String>? fullName,
    Expression<String>? accessToken,
    Expression<String>? refreshToken,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (userId != null) 'user_id': userId,
      if (role != null) 'role': role,
      if (shopId != null) 'shop_id': shopId,
      if (fullName != null) 'full_name': fullName,
      if (accessToken != null) 'access_token': accessToken,
      if (refreshToken != null) 'refresh_token': refreshToken,
      if (rowid != null) 'rowid': rowid,
    });
  }

  LocalSessionsCompanion copyWith({
    Value<String>? id,
    Value<String>? userId,
    Value<String>? role,
    Value<String?>? shopId,
    Value<String>? fullName,
    Value<String>? accessToken,
    Value<String>? refreshToken,
    Value<int>? rowid,
  }) {
    return LocalSessionsCompanion(
      id: id ?? this.id,
      userId: userId ?? this.userId,
      role: role ?? this.role,
      shopId: shopId ?? this.shopId,
      fullName: fullName ?? this.fullName,
      accessToken: accessToken ?? this.accessToken,
      refreshToken: refreshToken ?? this.refreshToken,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<String>(id.value);
    }
    if (userId.present) {
      map['user_id'] = Variable<String>(userId.value);
    }
    if (role.present) {
      map['role'] = Variable<String>(role.value);
    }
    if (shopId.present) {
      map['shop_id'] = Variable<String>(shopId.value);
    }
    if (fullName.present) {
      map['full_name'] = Variable<String>(fullName.value);
    }
    if (accessToken.present) {
      map['access_token'] = Variable<String>(accessToken.value);
    }
    if (refreshToken.present) {
      map['refresh_token'] = Variable<String>(refreshToken.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('LocalSessionsCompanion(')
          ..write('id: $id, ')
          ..write('userId: $userId, ')
          ..write('role: $role, ')
          ..write('shopId: $shopId, ')
          ..write('fullName: $fullName, ')
          ..write('accessToken: $accessToken, ')
          ..write('refreshToken: $refreshToken, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $LocalRoutesTable extends LocalRoutes
    with TableInfo<$LocalRoutesTable, LocalRouteRow> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $LocalRoutesTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<String> id = GeneratedColumn<String>(
    'id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _shipperIdMeta = const VerificationMeta(
    'shipperId',
  );
  @override
  late final GeneratedColumn<String> shipperId = GeneratedColumn<String>(
    'shipper_id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _tripDateMeta = const VerificationMeta(
    'tripDate',
  );
  @override
  late final GeneratedColumn<String> tripDate = GeneratedColumn<String>(
    'trip_date',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _tripSequenceMeta = const VerificationMeta(
    'tripSequence',
  );
  @override
  late final GeneratedColumn<int> tripSequence = GeneratedColumn<int>(
    'trip_sequence',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _statusMeta = const VerificationMeta('status');
  @override
  late final GeneratedColumn<String> status = GeneratedColumn<String>(
    'status',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _hasHazardFallbackMeta = const VerificationMeta(
    'hasHazardFallback',
  );
  @override
  late final GeneratedColumn<bool> hasHazardFallback = GeneratedColumn<bool>(
    'has_hazard_fallback',
    aliasedName,
    false,
    type: DriftSqlType.bool,
    requiredDuringInsert: false,
    defaultConstraints: GeneratedColumn.constraintIsAlways(
      'CHECK ("has_hazard_fallback" IN (0, 1))',
    ),
    defaultValue: const Constant(false),
  );
  static const VerificationMeta _warningMeta = const VerificationMeta(
    'warning',
  );
  @override
  late final GeneratedColumn<String> warning = GeneratedColumn<String>(
    'warning',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _routeGeometryMeta = const VerificationMeta(
    'routeGeometry',
  );
  @override
  late final GeneratedColumn<String> routeGeometry = GeneratedColumn<String>(
    'route_geometry',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _totalDistanceMetersMeta =
      const VerificationMeta('totalDistanceMeters');
  @override
  late final GeneratedColumn<int> totalDistanceMeters = GeneratedColumn<int>(
    'total_distance_meters',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
    defaultValue: const Constant(0),
  );
  static const VerificationMeta _cachedAtMeta = const VerificationMeta(
    'cachedAt',
  );
  @override
  late final GeneratedColumn<DateTime> cachedAt = GeneratedColumn<DateTime>(
    'cached_at',
    aliasedName,
    false,
    type: DriftSqlType.dateTime,
    requiredDuringInsert: false,
    defaultValue: currentDateAndTime,
  );
  @override
  List<GeneratedColumn> get $columns => [
    id,
    shipperId,
    tripDate,
    tripSequence,
    status,
    hasHazardFallback,
    warning,
    routeGeometry,
    totalDistanceMeters,
    cachedAt,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'local_routes';
  @override
  VerificationContext validateIntegrity(
    Insertable<LocalRouteRow> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    } else if (isInserting) {
      context.missing(_idMeta);
    }
    if (data.containsKey('shipper_id')) {
      context.handle(
        _shipperIdMeta,
        shipperId.isAcceptableOrUnknown(data['shipper_id']!, _shipperIdMeta),
      );
    } else if (isInserting) {
      context.missing(_shipperIdMeta);
    }
    if (data.containsKey('trip_date')) {
      context.handle(
        _tripDateMeta,
        tripDate.isAcceptableOrUnknown(data['trip_date']!, _tripDateMeta),
      );
    } else if (isInserting) {
      context.missing(_tripDateMeta);
    }
    if (data.containsKey('trip_sequence')) {
      context.handle(
        _tripSequenceMeta,
        tripSequence.isAcceptableOrUnknown(
          data['trip_sequence']!,
          _tripSequenceMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_tripSequenceMeta);
    }
    if (data.containsKey('status')) {
      context.handle(
        _statusMeta,
        status.isAcceptableOrUnknown(data['status']!, _statusMeta),
      );
    } else if (isInserting) {
      context.missing(_statusMeta);
    }
    if (data.containsKey('has_hazard_fallback')) {
      context.handle(
        _hasHazardFallbackMeta,
        hasHazardFallback.isAcceptableOrUnknown(
          data['has_hazard_fallback']!,
          _hasHazardFallbackMeta,
        ),
      );
    }
    if (data.containsKey('warning')) {
      context.handle(
        _warningMeta,
        warning.isAcceptableOrUnknown(data['warning']!, _warningMeta),
      );
    }
    if (data.containsKey('route_geometry')) {
      context.handle(
        _routeGeometryMeta,
        routeGeometry.isAcceptableOrUnknown(
          data['route_geometry']!,
          _routeGeometryMeta,
        ),
      );
    }
    if (data.containsKey('total_distance_meters')) {
      context.handle(
        _totalDistanceMetersMeta,
        totalDistanceMeters.isAcceptableOrUnknown(
          data['total_distance_meters']!,
          _totalDistanceMetersMeta,
        ),
      );
    }
    if (data.containsKey('cached_at')) {
      context.handle(
        _cachedAtMeta,
        cachedAt.isAcceptableOrUnknown(data['cached_at']!, _cachedAtMeta),
      );
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  LocalRouteRow map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return LocalRouteRow(
      id: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}id'],
      )!,
      shipperId: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}shipper_id'],
      )!,
      tripDate: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}trip_date'],
      )!,
      tripSequence: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}trip_sequence'],
      )!,
      status: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}status'],
      )!,
      hasHazardFallback: attachedDatabase.typeMapping.read(
        DriftSqlType.bool,
        data['${effectivePrefix}has_hazard_fallback'],
      )!,
      warning: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}warning'],
      ),
      routeGeometry: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}route_geometry'],
      ),
      totalDistanceMeters: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}total_distance_meters'],
      )!,
      cachedAt: attachedDatabase.typeMapping.read(
        DriftSqlType.dateTime,
        data['${effectivePrefix}cached_at'],
      )!,
    );
  }

  @override
  $LocalRoutesTable createAlias(String alias) {
    return $LocalRoutesTable(attachedDatabase, alias);
  }
}

class LocalRouteRow extends DataClass implements Insertable<LocalRouteRow> {
  final String id;
  final String shipperId;
  final String tripDate;
  final int tripSequence;
  final String status;
  final bool hasHazardFallback;
  final String? warning;
  final String? routeGeometry;
  final int totalDistanceMeters;
  final DateTime cachedAt;
  const LocalRouteRow({
    required this.id,
    required this.shipperId,
    required this.tripDate,
    required this.tripSequence,
    required this.status,
    required this.hasHazardFallback,
    this.warning,
    this.routeGeometry,
    required this.totalDistanceMeters,
    required this.cachedAt,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<String>(id);
    map['shipper_id'] = Variable<String>(shipperId);
    map['trip_date'] = Variable<String>(tripDate);
    map['trip_sequence'] = Variable<int>(tripSequence);
    map['status'] = Variable<String>(status);
    map['has_hazard_fallback'] = Variable<bool>(hasHazardFallback);
    if (!nullToAbsent || warning != null) {
      map['warning'] = Variable<String>(warning);
    }
    if (!nullToAbsent || routeGeometry != null) {
      map['route_geometry'] = Variable<String>(routeGeometry);
    }
    map['total_distance_meters'] = Variable<int>(totalDistanceMeters);
    map['cached_at'] = Variable<DateTime>(cachedAt);
    return map;
  }

  LocalRoutesCompanion toCompanion(bool nullToAbsent) {
    return LocalRoutesCompanion(
      id: Value(id),
      shipperId: Value(shipperId),
      tripDate: Value(tripDate),
      tripSequence: Value(tripSequence),
      status: Value(status),
      hasHazardFallback: Value(hasHazardFallback),
      warning: warning == null && nullToAbsent
          ? const Value.absent()
          : Value(warning),
      routeGeometry: routeGeometry == null && nullToAbsent
          ? const Value.absent()
          : Value(routeGeometry),
      totalDistanceMeters: Value(totalDistanceMeters),
      cachedAt: Value(cachedAt),
    );
  }

  factory LocalRouteRow.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return LocalRouteRow(
      id: serializer.fromJson<String>(json['id']),
      shipperId: serializer.fromJson<String>(json['shipperId']),
      tripDate: serializer.fromJson<String>(json['tripDate']),
      tripSequence: serializer.fromJson<int>(json['tripSequence']),
      status: serializer.fromJson<String>(json['status']),
      hasHazardFallback: serializer.fromJson<bool>(json['hasHazardFallback']),
      warning: serializer.fromJson<String?>(json['warning']),
      routeGeometry: serializer.fromJson<String?>(json['routeGeometry']),
      totalDistanceMeters: serializer.fromJson<int>(
        json['totalDistanceMeters'],
      ),
      cachedAt: serializer.fromJson<DateTime>(json['cachedAt']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<String>(id),
      'shipperId': serializer.toJson<String>(shipperId),
      'tripDate': serializer.toJson<String>(tripDate),
      'tripSequence': serializer.toJson<int>(tripSequence),
      'status': serializer.toJson<String>(status),
      'hasHazardFallback': serializer.toJson<bool>(hasHazardFallback),
      'warning': serializer.toJson<String?>(warning),
      'routeGeometry': serializer.toJson<String?>(routeGeometry),
      'totalDistanceMeters': serializer.toJson<int>(totalDistanceMeters),
      'cachedAt': serializer.toJson<DateTime>(cachedAt),
    };
  }

  LocalRouteRow copyWith({
    String? id,
    String? shipperId,
    String? tripDate,
    int? tripSequence,
    String? status,
    bool? hasHazardFallback,
    Value<String?> warning = const Value.absent(),
    Value<String?> routeGeometry = const Value.absent(),
    int? totalDistanceMeters,
    DateTime? cachedAt,
  }) => LocalRouteRow(
    id: id ?? this.id,
    shipperId: shipperId ?? this.shipperId,
    tripDate: tripDate ?? this.tripDate,
    tripSequence: tripSequence ?? this.tripSequence,
    status: status ?? this.status,
    hasHazardFallback: hasHazardFallback ?? this.hasHazardFallback,
    warning: warning.present ? warning.value : this.warning,
    routeGeometry: routeGeometry.present
        ? routeGeometry.value
        : this.routeGeometry,
    totalDistanceMeters: totalDistanceMeters ?? this.totalDistanceMeters,
    cachedAt: cachedAt ?? this.cachedAt,
  );
  LocalRouteRow copyWithCompanion(LocalRoutesCompanion data) {
    return LocalRouteRow(
      id: data.id.present ? data.id.value : this.id,
      shipperId: data.shipperId.present ? data.shipperId.value : this.shipperId,
      tripDate: data.tripDate.present ? data.tripDate.value : this.tripDate,
      tripSequence: data.tripSequence.present
          ? data.tripSequence.value
          : this.tripSequence,
      status: data.status.present ? data.status.value : this.status,
      hasHazardFallback: data.hasHazardFallback.present
          ? data.hasHazardFallback.value
          : this.hasHazardFallback,
      warning: data.warning.present ? data.warning.value : this.warning,
      routeGeometry: data.routeGeometry.present
          ? data.routeGeometry.value
          : this.routeGeometry,
      totalDistanceMeters: data.totalDistanceMeters.present
          ? data.totalDistanceMeters.value
          : this.totalDistanceMeters,
      cachedAt: data.cachedAt.present ? data.cachedAt.value : this.cachedAt,
    );
  }

  @override
  String toString() {
    return (StringBuffer('LocalRouteRow(')
          ..write('id: $id, ')
          ..write('shipperId: $shipperId, ')
          ..write('tripDate: $tripDate, ')
          ..write('tripSequence: $tripSequence, ')
          ..write('status: $status, ')
          ..write('hasHazardFallback: $hasHazardFallback, ')
          ..write('warning: $warning, ')
          ..write('routeGeometry: $routeGeometry, ')
          ..write('totalDistanceMeters: $totalDistanceMeters, ')
          ..write('cachedAt: $cachedAt')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
    id,
    shipperId,
    tripDate,
    tripSequence,
    status,
    hasHazardFallback,
    warning,
    routeGeometry,
    totalDistanceMeters,
    cachedAt,
  );
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is LocalRouteRow &&
          other.id == this.id &&
          other.shipperId == this.shipperId &&
          other.tripDate == this.tripDate &&
          other.tripSequence == this.tripSequence &&
          other.status == this.status &&
          other.hasHazardFallback == this.hasHazardFallback &&
          other.warning == this.warning &&
          other.routeGeometry == this.routeGeometry &&
          other.totalDistanceMeters == this.totalDistanceMeters &&
          other.cachedAt == this.cachedAt);
}

class LocalRoutesCompanion extends UpdateCompanion<LocalRouteRow> {
  final Value<String> id;
  final Value<String> shipperId;
  final Value<String> tripDate;
  final Value<int> tripSequence;
  final Value<String> status;
  final Value<bool> hasHazardFallback;
  final Value<String?> warning;
  final Value<String?> routeGeometry;
  final Value<int> totalDistanceMeters;
  final Value<DateTime> cachedAt;
  final Value<int> rowid;
  const LocalRoutesCompanion({
    this.id = const Value.absent(),
    this.shipperId = const Value.absent(),
    this.tripDate = const Value.absent(),
    this.tripSequence = const Value.absent(),
    this.status = const Value.absent(),
    this.hasHazardFallback = const Value.absent(),
    this.warning = const Value.absent(),
    this.routeGeometry = const Value.absent(),
    this.totalDistanceMeters = const Value.absent(),
    this.cachedAt = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  LocalRoutesCompanion.insert({
    required String id,
    required String shipperId,
    required String tripDate,
    required int tripSequence,
    required String status,
    this.hasHazardFallback = const Value.absent(),
    this.warning = const Value.absent(),
    this.routeGeometry = const Value.absent(),
    this.totalDistanceMeters = const Value.absent(),
    this.cachedAt = const Value.absent(),
    this.rowid = const Value.absent(),
  }) : id = Value(id),
       shipperId = Value(shipperId),
       tripDate = Value(tripDate),
       tripSequence = Value(tripSequence),
       status = Value(status);
  static Insertable<LocalRouteRow> custom({
    Expression<String>? id,
    Expression<String>? shipperId,
    Expression<String>? tripDate,
    Expression<int>? tripSequence,
    Expression<String>? status,
    Expression<bool>? hasHazardFallback,
    Expression<String>? warning,
    Expression<String>? routeGeometry,
    Expression<int>? totalDistanceMeters,
    Expression<DateTime>? cachedAt,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (shipperId != null) 'shipper_id': shipperId,
      if (tripDate != null) 'trip_date': tripDate,
      if (tripSequence != null) 'trip_sequence': tripSequence,
      if (status != null) 'status': status,
      if (hasHazardFallback != null) 'has_hazard_fallback': hasHazardFallback,
      if (warning != null) 'warning': warning,
      if (routeGeometry != null) 'route_geometry': routeGeometry,
      if (totalDistanceMeters != null)
        'total_distance_meters': totalDistanceMeters,
      if (cachedAt != null) 'cached_at': cachedAt,
      if (rowid != null) 'rowid': rowid,
    });
  }

  LocalRoutesCompanion copyWith({
    Value<String>? id,
    Value<String>? shipperId,
    Value<String>? tripDate,
    Value<int>? tripSequence,
    Value<String>? status,
    Value<bool>? hasHazardFallback,
    Value<String?>? warning,
    Value<String?>? routeGeometry,
    Value<int>? totalDistanceMeters,
    Value<DateTime>? cachedAt,
    Value<int>? rowid,
  }) {
    return LocalRoutesCompanion(
      id: id ?? this.id,
      shipperId: shipperId ?? this.shipperId,
      tripDate: tripDate ?? this.tripDate,
      tripSequence: tripSequence ?? this.tripSequence,
      status: status ?? this.status,
      hasHazardFallback: hasHazardFallback ?? this.hasHazardFallback,
      warning: warning ?? this.warning,
      routeGeometry: routeGeometry ?? this.routeGeometry,
      totalDistanceMeters: totalDistanceMeters ?? this.totalDistanceMeters,
      cachedAt: cachedAt ?? this.cachedAt,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<String>(id.value);
    }
    if (shipperId.present) {
      map['shipper_id'] = Variable<String>(shipperId.value);
    }
    if (tripDate.present) {
      map['trip_date'] = Variable<String>(tripDate.value);
    }
    if (tripSequence.present) {
      map['trip_sequence'] = Variable<int>(tripSequence.value);
    }
    if (status.present) {
      map['status'] = Variable<String>(status.value);
    }
    if (hasHazardFallback.present) {
      map['has_hazard_fallback'] = Variable<bool>(hasHazardFallback.value);
    }
    if (warning.present) {
      map['warning'] = Variable<String>(warning.value);
    }
    if (routeGeometry.present) {
      map['route_geometry'] = Variable<String>(routeGeometry.value);
    }
    if (totalDistanceMeters.present) {
      map['total_distance_meters'] = Variable<int>(totalDistanceMeters.value);
    }
    if (cachedAt.present) {
      map['cached_at'] = Variable<DateTime>(cachedAt.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('LocalRoutesCompanion(')
          ..write('id: $id, ')
          ..write('shipperId: $shipperId, ')
          ..write('tripDate: $tripDate, ')
          ..write('tripSequence: $tripSequence, ')
          ..write('status: $status, ')
          ..write('hasHazardFallback: $hasHazardFallback, ')
          ..write('warning: $warning, ')
          ..write('routeGeometry: $routeGeometry, ')
          ..write('totalDistanceMeters: $totalDistanceMeters, ')
          ..write('cachedAt: $cachedAt, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $LocalOrdersTable extends LocalOrders
    with TableInfo<$LocalOrdersTable, LocalOrderRow> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $LocalOrdersTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<String> id = GeneratedColumn<String>(
    'id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _routeIdMeta = const VerificationMeta(
    'routeId',
  );
  @override
  late final GeneratedColumn<String> routeId = GeneratedColumn<String>(
    'route_id',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _stopOrderMeta = const VerificationMeta(
    'stopOrder',
  );
  @override
  late final GeneratedColumn<int> stopOrder = GeneratedColumn<int>(
    'stop_order',
    aliasedName,
    true,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _statusMeta = const VerificationMeta('status');
  @override
  late final GeneratedColumn<String> status = GeneratedColumn<String>(
    'status',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _customerPhoneMeta = const VerificationMeta(
    'customerPhone',
  );
  @override
  late final GeneratedColumn<String> customerPhone = GeneratedColumn<String>(
    'customer_phone',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _customerNameMeta = const VerificationMeta(
    'customerName',
  );
  @override
  late final GeneratedColumn<String> customerName = GeneratedColumn<String>(
    'customer_name',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _deliveryAddressTextMeta =
      const VerificationMeta('deliveryAddressText');
  @override
  late final GeneratedColumn<String> deliveryAddressText =
      GeneratedColumn<String>(
        'delivery_address_text',
        aliasedName,
        false,
        type: DriftSqlType.string,
        requiredDuringInsert: true,
      );
  static const VerificationMeta _latMeta = const VerificationMeta('lat');
  @override
  late final GeneratedColumn<double> lat = GeneratedColumn<double>(
    'lat',
    aliasedName,
    true,
    type: DriftSqlType.double,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _lngMeta = const VerificationMeta('lng');
  @override
  late final GeneratedColumn<double> lng = GeneratedColumn<double>(
    'lng',
    aliasedName,
    true,
    type: DriftSqlType.double,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _codAmountMeta = const VerificationMeta(
    'codAmount',
  );
  @override
  late final GeneratedColumn<int> codAmount = GeneratedColumn<int>(
    'cod_amount',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
    defaultValue: const Constant(0),
  );
  static const VerificationMeta _shippingFeeMeta = const VerificationMeta(
    'shippingFee',
  );
  @override
  late final GeneratedColumn<int> shippingFee = GeneratedColumn<int>(
    'shipping_fee',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
    defaultValue: const Constant(0),
  );
  static const VerificationMeta _shippingPayerMeta = const VerificationMeta(
    'shippingPayer',
  );
  @override
  late final GeneratedColumn<String> shippingPayer = GeneratedColumn<String>(
    'shipping_payer',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
    defaultValue: const Constant('RECEIVER'),
  );
  static const VerificationMeta _deliveryNoteMeta = const VerificationMeta(
    'deliveryNote',
  );
  @override
  late final GeneratedColumn<String> deliveryNote = GeneratedColumn<String>(
    'delivery_note',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _etaMeta = const VerificationMeta('eta');
  @override
  late final GeneratedColumn<String> eta = GeneratedColumn<String>(
    'eta',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _podPhotoKeyMeta = const VerificationMeta(
    'podPhotoKey',
  );
  @override
  late final GeneratedColumn<String> podPhotoKey = GeneratedColumn<String>(
    'pod_photo_key',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _syncConflictFlagMeta = const VerificationMeta(
    'syncConflictFlag',
  );
  @override
  late final GeneratedColumn<bool> syncConflictFlag = GeneratedColumn<bool>(
    'sync_conflict_flag',
    aliasedName,
    false,
    type: DriftSqlType.bool,
    requiredDuringInsert: false,
    defaultConstraints: GeneratedColumn.constraintIsAlways(
      'CHECK ("sync_conflict_flag" IN (0, 1))',
    ),
    defaultValue: const Constant(false),
  );
  static const VerificationMeta _updatedAtMeta = const VerificationMeta(
    'updatedAt',
  );
  @override
  late final GeneratedColumn<DateTime> updatedAt = GeneratedColumn<DateTime>(
    'updated_at',
    aliasedName,
    false,
    type: DriftSqlType.dateTime,
    requiredDuringInsert: false,
    defaultValue: currentDateAndTime,
  );
  @override
  List<GeneratedColumn> get $columns => [
    id,
    routeId,
    stopOrder,
    status,
    customerPhone,
    customerName,
    deliveryAddressText,
    lat,
    lng,
    codAmount,
    shippingFee,
    shippingPayer,
    deliveryNote,
    eta,
    podPhotoKey,
    syncConflictFlag,
    updatedAt,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'local_orders';
  @override
  VerificationContext validateIntegrity(
    Insertable<LocalOrderRow> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    } else if (isInserting) {
      context.missing(_idMeta);
    }
    if (data.containsKey('route_id')) {
      context.handle(
        _routeIdMeta,
        routeId.isAcceptableOrUnknown(data['route_id']!, _routeIdMeta),
      );
    }
    if (data.containsKey('stop_order')) {
      context.handle(
        _stopOrderMeta,
        stopOrder.isAcceptableOrUnknown(data['stop_order']!, _stopOrderMeta),
      );
    }
    if (data.containsKey('status')) {
      context.handle(
        _statusMeta,
        status.isAcceptableOrUnknown(data['status']!, _statusMeta),
      );
    } else if (isInserting) {
      context.missing(_statusMeta);
    }
    if (data.containsKey('customer_phone')) {
      context.handle(
        _customerPhoneMeta,
        customerPhone.isAcceptableOrUnknown(
          data['customer_phone']!,
          _customerPhoneMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_customerPhoneMeta);
    }
    if (data.containsKey('customer_name')) {
      context.handle(
        _customerNameMeta,
        customerName.isAcceptableOrUnknown(
          data['customer_name']!,
          _customerNameMeta,
        ),
      );
    }
    if (data.containsKey('delivery_address_text')) {
      context.handle(
        _deliveryAddressTextMeta,
        deliveryAddressText.isAcceptableOrUnknown(
          data['delivery_address_text']!,
          _deliveryAddressTextMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_deliveryAddressTextMeta);
    }
    if (data.containsKey('lat')) {
      context.handle(
        _latMeta,
        lat.isAcceptableOrUnknown(data['lat']!, _latMeta),
      );
    }
    if (data.containsKey('lng')) {
      context.handle(
        _lngMeta,
        lng.isAcceptableOrUnknown(data['lng']!, _lngMeta),
      );
    }
    if (data.containsKey('cod_amount')) {
      context.handle(
        _codAmountMeta,
        codAmount.isAcceptableOrUnknown(data['cod_amount']!, _codAmountMeta),
      );
    }
    if (data.containsKey('shipping_fee')) {
      context.handle(
        _shippingFeeMeta,
        shippingFee.isAcceptableOrUnknown(
          data['shipping_fee']!,
          _shippingFeeMeta,
        ),
      );
    }
    if (data.containsKey('shipping_payer')) {
      context.handle(
        _shippingPayerMeta,
        shippingPayer.isAcceptableOrUnknown(
          data['shipping_payer']!,
          _shippingPayerMeta,
        ),
      );
    }
    if (data.containsKey('delivery_note')) {
      context.handle(
        _deliveryNoteMeta,
        deliveryNote.isAcceptableOrUnknown(
          data['delivery_note']!,
          _deliveryNoteMeta,
        ),
      );
    }
    if (data.containsKey('eta')) {
      context.handle(
        _etaMeta,
        eta.isAcceptableOrUnknown(data['eta']!, _etaMeta),
      );
    }
    if (data.containsKey('pod_photo_key')) {
      context.handle(
        _podPhotoKeyMeta,
        podPhotoKey.isAcceptableOrUnknown(
          data['pod_photo_key']!,
          _podPhotoKeyMeta,
        ),
      );
    }
    if (data.containsKey('sync_conflict_flag')) {
      context.handle(
        _syncConflictFlagMeta,
        syncConflictFlag.isAcceptableOrUnknown(
          data['sync_conflict_flag']!,
          _syncConflictFlagMeta,
        ),
      );
    }
    if (data.containsKey('updated_at')) {
      context.handle(
        _updatedAtMeta,
        updatedAt.isAcceptableOrUnknown(data['updated_at']!, _updatedAtMeta),
      );
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  LocalOrderRow map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return LocalOrderRow(
      id: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}id'],
      )!,
      routeId: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}route_id'],
      ),
      stopOrder: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}stop_order'],
      ),
      status: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}status'],
      )!,
      customerPhone: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}customer_phone'],
      )!,
      customerName: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}customer_name'],
      ),
      deliveryAddressText: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}delivery_address_text'],
      )!,
      lat: attachedDatabase.typeMapping.read(
        DriftSqlType.double,
        data['${effectivePrefix}lat'],
      ),
      lng: attachedDatabase.typeMapping.read(
        DriftSqlType.double,
        data['${effectivePrefix}lng'],
      ),
      codAmount: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}cod_amount'],
      )!,
      shippingFee: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}shipping_fee'],
      )!,
      shippingPayer: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}shipping_payer'],
      )!,
      deliveryNote: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}delivery_note'],
      ),
      eta: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}eta'],
      ),
      podPhotoKey: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}pod_photo_key'],
      ),
      syncConflictFlag: attachedDatabase.typeMapping.read(
        DriftSqlType.bool,
        data['${effectivePrefix}sync_conflict_flag'],
      )!,
      updatedAt: attachedDatabase.typeMapping.read(
        DriftSqlType.dateTime,
        data['${effectivePrefix}updated_at'],
      )!,
    );
  }

  @override
  $LocalOrdersTable createAlias(String alias) {
    return $LocalOrdersTable(attachedDatabase, alias);
  }
}

class LocalOrderRow extends DataClass implements Insertable<LocalOrderRow> {
  final String id;
  final String? routeId;
  final int? stopOrder;
  final String status;
  final String customerPhone;
  final String? customerName;
  final String deliveryAddressText;
  final double? lat;
  final double? lng;
  final int codAmount;
  final int shippingFee;
  final String shippingPayer;
  final String? deliveryNote;
  final String? eta;
  final String? podPhotoKey;
  final bool syncConflictFlag;
  final DateTime updatedAt;
  const LocalOrderRow({
    required this.id,
    this.routeId,
    this.stopOrder,
    required this.status,
    required this.customerPhone,
    this.customerName,
    required this.deliveryAddressText,
    this.lat,
    this.lng,
    required this.codAmount,
    required this.shippingFee,
    required this.shippingPayer,
    this.deliveryNote,
    this.eta,
    this.podPhotoKey,
    required this.syncConflictFlag,
    required this.updatedAt,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<String>(id);
    if (!nullToAbsent || routeId != null) {
      map['route_id'] = Variable<String>(routeId);
    }
    if (!nullToAbsent || stopOrder != null) {
      map['stop_order'] = Variable<int>(stopOrder);
    }
    map['status'] = Variable<String>(status);
    map['customer_phone'] = Variable<String>(customerPhone);
    if (!nullToAbsent || customerName != null) {
      map['customer_name'] = Variable<String>(customerName);
    }
    map['delivery_address_text'] = Variable<String>(deliveryAddressText);
    if (!nullToAbsent || lat != null) {
      map['lat'] = Variable<double>(lat);
    }
    if (!nullToAbsent || lng != null) {
      map['lng'] = Variable<double>(lng);
    }
    map['cod_amount'] = Variable<int>(codAmount);
    map['shipping_fee'] = Variable<int>(shippingFee);
    map['shipping_payer'] = Variable<String>(shippingPayer);
    if (!nullToAbsent || deliveryNote != null) {
      map['delivery_note'] = Variable<String>(deliveryNote);
    }
    if (!nullToAbsent || eta != null) {
      map['eta'] = Variable<String>(eta);
    }
    if (!nullToAbsent || podPhotoKey != null) {
      map['pod_photo_key'] = Variable<String>(podPhotoKey);
    }
    map['sync_conflict_flag'] = Variable<bool>(syncConflictFlag);
    map['updated_at'] = Variable<DateTime>(updatedAt);
    return map;
  }

  LocalOrdersCompanion toCompanion(bool nullToAbsent) {
    return LocalOrdersCompanion(
      id: Value(id),
      routeId: routeId == null && nullToAbsent
          ? const Value.absent()
          : Value(routeId),
      stopOrder: stopOrder == null && nullToAbsent
          ? const Value.absent()
          : Value(stopOrder),
      status: Value(status),
      customerPhone: Value(customerPhone),
      customerName: customerName == null && nullToAbsent
          ? const Value.absent()
          : Value(customerName),
      deliveryAddressText: Value(deliveryAddressText),
      lat: lat == null && nullToAbsent ? const Value.absent() : Value(lat),
      lng: lng == null && nullToAbsent ? const Value.absent() : Value(lng),
      codAmount: Value(codAmount),
      shippingFee: Value(shippingFee),
      shippingPayer: Value(shippingPayer),
      deliveryNote: deliveryNote == null && nullToAbsent
          ? const Value.absent()
          : Value(deliveryNote),
      eta: eta == null && nullToAbsent ? const Value.absent() : Value(eta),
      podPhotoKey: podPhotoKey == null && nullToAbsent
          ? const Value.absent()
          : Value(podPhotoKey),
      syncConflictFlag: Value(syncConflictFlag),
      updatedAt: Value(updatedAt),
    );
  }

  factory LocalOrderRow.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return LocalOrderRow(
      id: serializer.fromJson<String>(json['id']),
      routeId: serializer.fromJson<String?>(json['routeId']),
      stopOrder: serializer.fromJson<int?>(json['stopOrder']),
      status: serializer.fromJson<String>(json['status']),
      customerPhone: serializer.fromJson<String>(json['customerPhone']),
      customerName: serializer.fromJson<String?>(json['customerName']),
      deliveryAddressText: serializer.fromJson<String>(
        json['deliveryAddressText'],
      ),
      lat: serializer.fromJson<double?>(json['lat']),
      lng: serializer.fromJson<double?>(json['lng']),
      codAmount: serializer.fromJson<int>(json['codAmount']),
      shippingFee: serializer.fromJson<int>(json['shippingFee']),
      shippingPayer: serializer.fromJson<String>(json['shippingPayer']),
      deliveryNote: serializer.fromJson<String?>(json['deliveryNote']),
      eta: serializer.fromJson<String?>(json['eta']),
      podPhotoKey: serializer.fromJson<String?>(json['podPhotoKey']),
      syncConflictFlag: serializer.fromJson<bool>(json['syncConflictFlag']),
      updatedAt: serializer.fromJson<DateTime>(json['updatedAt']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<String>(id),
      'routeId': serializer.toJson<String?>(routeId),
      'stopOrder': serializer.toJson<int?>(stopOrder),
      'status': serializer.toJson<String>(status),
      'customerPhone': serializer.toJson<String>(customerPhone),
      'customerName': serializer.toJson<String?>(customerName),
      'deliveryAddressText': serializer.toJson<String>(deliveryAddressText),
      'lat': serializer.toJson<double?>(lat),
      'lng': serializer.toJson<double?>(lng),
      'codAmount': serializer.toJson<int>(codAmount),
      'shippingFee': serializer.toJson<int>(shippingFee),
      'shippingPayer': serializer.toJson<String>(shippingPayer),
      'deliveryNote': serializer.toJson<String?>(deliveryNote),
      'eta': serializer.toJson<String?>(eta),
      'podPhotoKey': serializer.toJson<String?>(podPhotoKey),
      'syncConflictFlag': serializer.toJson<bool>(syncConflictFlag),
      'updatedAt': serializer.toJson<DateTime>(updatedAt),
    };
  }

  LocalOrderRow copyWith({
    String? id,
    Value<String?> routeId = const Value.absent(),
    Value<int?> stopOrder = const Value.absent(),
    String? status,
    String? customerPhone,
    Value<String?> customerName = const Value.absent(),
    String? deliveryAddressText,
    Value<double?> lat = const Value.absent(),
    Value<double?> lng = const Value.absent(),
    int? codAmount,
    int? shippingFee,
    String? shippingPayer,
    Value<String?> deliveryNote = const Value.absent(),
    Value<String?> eta = const Value.absent(),
    Value<String?> podPhotoKey = const Value.absent(),
    bool? syncConflictFlag,
    DateTime? updatedAt,
  }) => LocalOrderRow(
    id: id ?? this.id,
    routeId: routeId.present ? routeId.value : this.routeId,
    stopOrder: stopOrder.present ? stopOrder.value : this.stopOrder,
    status: status ?? this.status,
    customerPhone: customerPhone ?? this.customerPhone,
    customerName: customerName.present ? customerName.value : this.customerName,
    deliveryAddressText: deliveryAddressText ?? this.deliveryAddressText,
    lat: lat.present ? lat.value : this.lat,
    lng: lng.present ? lng.value : this.lng,
    codAmount: codAmount ?? this.codAmount,
    shippingFee: shippingFee ?? this.shippingFee,
    shippingPayer: shippingPayer ?? this.shippingPayer,
    deliveryNote: deliveryNote.present ? deliveryNote.value : this.deliveryNote,
    eta: eta.present ? eta.value : this.eta,
    podPhotoKey: podPhotoKey.present ? podPhotoKey.value : this.podPhotoKey,
    syncConflictFlag: syncConflictFlag ?? this.syncConflictFlag,
    updatedAt: updatedAt ?? this.updatedAt,
  );
  LocalOrderRow copyWithCompanion(LocalOrdersCompanion data) {
    return LocalOrderRow(
      id: data.id.present ? data.id.value : this.id,
      routeId: data.routeId.present ? data.routeId.value : this.routeId,
      stopOrder: data.stopOrder.present ? data.stopOrder.value : this.stopOrder,
      status: data.status.present ? data.status.value : this.status,
      customerPhone: data.customerPhone.present
          ? data.customerPhone.value
          : this.customerPhone,
      customerName: data.customerName.present
          ? data.customerName.value
          : this.customerName,
      deliveryAddressText: data.deliveryAddressText.present
          ? data.deliveryAddressText.value
          : this.deliveryAddressText,
      lat: data.lat.present ? data.lat.value : this.lat,
      lng: data.lng.present ? data.lng.value : this.lng,
      codAmount: data.codAmount.present ? data.codAmount.value : this.codAmount,
      shippingFee: data.shippingFee.present
          ? data.shippingFee.value
          : this.shippingFee,
      shippingPayer: data.shippingPayer.present
          ? data.shippingPayer.value
          : this.shippingPayer,
      deliveryNote: data.deliveryNote.present
          ? data.deliveryNote.value
          : this.deliveryNote,
      eta: data.eta.present ? data.eta.value : this.eta,
      podPhotoKey: data.podPhotoKey.present
          ? data.podPhotoKey.value
          : this.podPhotoKey,
      syncConflictFlag: data.syncConflictFlag.present
          ? data.syncConflictFlag.value
          : this.syncConflictFlag,
      updatedAt: data.updatedAt.present ? data.updatedAt.value : this.updatedAt,
    );
  }

  @override
  String toString() {
    return (StringBuffer('LocalOrderRow(')
          ..write('id: $id, ')
          ..write('routeId: $routeId, ')
          ..write('stopOrder: $stopOrder, ')
          ..write('status: $status, ')
          ..write('customerPhone: $customerPhone, ')
          ..write('customerName: $customerName, ')
          ..write('deliveryAddressText: $deliveryAddressText, ')
          ..write('lat: $lat, ')
          ..write('lng: $lng, ')
          ..write('codAmount: $codAmount, ')
          ..write('shippingFee: $shippingFee, ')
          ..write('shippingPayer: $shippingPayer, ')
          ..write('deliveryNote: $deliveryNote, ')
          ..write('eta: $eta, ')
          ..write('podPhotoKey: $podPhotoKey, ')
          ..write('syncConflictFlag: $syncConflictFlag, ')
          ..write('updatedAt: $updatedAt')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
    id,
    routeId,
    stopOrder,
    status,
    customerPhone,
    customerName,
    deliveryAddressText,
    lat,
    lng,
    codAmount,
    shippingFee,
    shippingPayer,
    deliveryNote,
    eta,
    podPhotoKey,
    syncConflictFlag,
    updatedAt,
  );
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is LocalOrderRow &&
          other.id == this.id &&
          other.routeId == this.routeId &&
          other.stopOrder == this.stopOrder &&
          other.status == this.status &&
          other.customerPhone == this.customerPhone &&
          other.customerName == this.customerName &&
          other.deliveryAddressText == this.deliveryAddressText &&
          other.lat == this.lat &&
          other.lng == this.lng &&
          other.codAmount == this.codAmount &&
          other.shippingFee == this.shippingFee &&
          other.shippingPayer == this.shippingPayer &&
          other.deliveryNote == this.deliveryNote &&
          other.eta == this.eta &&
          other.podPhotoKey == this.podPhotoKey &&
          other.syncConflictFlag == this.syncConflictFlag &&
          other.updatedAt == this.updatedAt);
}

class LocalOrdersCompanion extends UpdateCompanion<LocalOrderRow> {
  final Value<String> id;
  final Value<String?> routeId;
  final Value<int?> stopOrder;
  final Value<String> status;
  final Value<String> customerPhone;
  final Value<String?> customerName;
  final Value<String> deliveryAddressText;
  final Value<double?> lat;
  final Value<double?> lng;
  final Value<int> codAmount;
  final Value<int> shippingFee;
  final Value<String> shippingPayer;
  final Value<String?> deliveryNote;
  final Value<String?> eta;
  final Value<String?> podPhotoKey;
  final Value<bool> syncConflictFlag;
  final Value<DateTime> updatedAt;
  final Value<int> rowid;
  const LocalOrdersCompanion({
    this.id = const Value.absent(),
    this.routeId = const Value.absent(),
    this.stopOrder = const Value.absent(),
    this.status = const Value.absent(),
    this.customerPhone = const Value.absent(),
    this.customerName = const Value.absent(),
    this.deliveryAddressText = const Value.absent(),
    this.lat = const Value.absent(),
    this.lng = const Value.absent(),
    this.codAmount = const Value.absent(),
    this.shippingFee = const Value.absent(),
    this.shippingPayer = const Value.absent(),
    this.deliveryNote = const Value.absent(),
    this.eta = const Value.absent(),
    this.podPhotoKey = const Value.absent(),
    this.syncConflictFlag = const Value.absent(),
    this.updatedAt = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  LocalOrdersCompanion.insert({
    required String id,
    this.routeId = const Value.absent(),
    this.stopOrder = const Value.absent(),
    required String status,
    required String customerPhone,
    this.customerName = const Value.absent(),
    required String deliveryAddressText,
    this.lat = const Value.absent(),
    this.lng = const Value.absent(),
    this.codAmount = const Value.absent(),
    this.shippingFee = const Value.absent(),
    this.shippingPayer = const Value.absent(),
    this.deliveryNote = const Value.absent(),
    this.eta = const Value.absent(),
    this.podPhotoKey = const Value.absent(),
    this.syncConflictFlag = const Value.absent(),
    this.updatedAt = const Value.absent(),
    this.rowid = const Value.absent(),
  }) : id = Value(id),
       status = Value(status),
       customerPhone = Value(customerPhone),
       deliveryAddressText = Value(deliveryAddressText);
  static Insertable<LocalOrderRow> custom({
    Expression<String>? id,
    Expression<String>? routeId,
    Expression<int>? stopOrder,
    Expression<String>? status,
    Expression<String>? customerPhone,
    Expression<String>? customerName,
    Expression<String>? deliveryAddressText,
    Expression<double>? lat,
    Expression<double>? lng,
    Expression<int>? codAmount,
    Expression<int>? shippingFee,
    Expression<String>? shippingPayer,
    Expression<String>? deliveryNote,
    Expression<String>? eta,
    Expression<String>? podPhotoKey,
    Expression<bool>? syncConflictFlag,
    Expression<DateTime>? updatedAt,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (routeId != null) 'route_id': routeId,
      if (stopOrder != null) 'stop_order': stopOrder,
      if (status != null) 'status': status,
      if (customerPhone != null) 'customer_phone': customerPhone,
      if (customerName != null) 'customer_name': customerName,
      if (deliveryAddressText != null)
        'delivery_address_text': deliveryAddressText,
      if (lat != null) 'lat': lat,
      if (lng != null) 'lng': lng,
      if (codAmount != null) 'cod_amount': codAmount,
      if (shippingFee != null) 'shipping_fee': shippingFee,
      if (shippingPayer != null) 'shipping_payer': shippingPayer,
      if (deliveryNote != null) 'delivery_note': deliveryNote,
      if (eta != null) 'eta': eta,
      if (podPhotoKey != null) 'pod_photo_key': podPhotoKey,
      if (syncConflictFlag != null) 'sync_conflict_flag': syncConflictFlag,
      if (updatedAt != null) 'updated_at': updatedAt,
      if (rowid != null) 'rowid': rowid,
    });
  }

  LocalOrdersCompanion copyWith({
    Value<String>? id,
    Value<String?>? routeId,
    Value<int?>? stopOrder,
    Value<String>? status,
    Value<String>? customerPhone,
    Value<String?>? customerName,
    Value<String>? deliveryAddressText,
    Value<double?>? lat,
    Value<double?>? lng,
    Value<int>? codAmount,
    Value<int>? shippingFee,
    Value<String>? shippingPayer,
    Value<String?>? deliveryNote,
    Value<String?>? eta,
    Value<String?>? podPhotoKey,
    Value<bool>? syncConflictFlag,
    Value<DateTime>? updatedAt,
    Value<int>? rowid,
  }) {
    return LocalOrdersCompanion(
      id: id ?? this.id,
      routeId: routeId ?? this.routeId,
      stopOrder: stopOrder ?? this.stopOrder,
      status: status ?? this.status,
      customerPhone: customerPhone ?? this.customerPhone,
      customerName: customerName ?? this.customerName,
      deliveryAddressText: deliveryAddressText ?? this.deliveryAddressText,
      lat: lat ?? this.lat,
      lng: lng ?? this.lng,
      codAmount: codAmount ?? this.codAmount,
      shippingFee: shippingFee ?? this.shippingFee,
      shippingPayer: shippingPayer ?? this.shippingPayer,
      deliveryNote: deliveryNote ?? this.deliveryNote,
      eta: eta ?? this.eta,
      podPhotoKey: podPhotoKey ?? this.podPhotoKey,
      syncConflictFlag: syncConflictFlag ?? this.syncConflictFlag,
      updatedAt: updatedAt ?? this.updatedAt,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<String>(id.value);
    }
    if (routeId.present) {
      map['route_id'] = Variable<String>(routeId.value);
    }
    if (stopOrder.present) {
      map['stop_order'] = Variable<int>(stopOrder.value);
    }
    if (status.present) {
      map['status'] = Variable<String>(status.value);
    }
    if (customerPhone.present) {
      map['customer_phone'] = Variable<String>(customerPhone.value);
    }
    if (customerName.present) {
      map['customer_name'] = Variable<String>(customerName.value);
    }
    if (deliveryAddressText.present) {
      map['delivery_address_text'] = Variable<String>(
        deliveryAddressText.value,
      );
    }
    if (lat.present) {
      map['lat'] = Variable<double>(lat.value);
    }
    if (lng.present) {
      map['lng'] = Variable<double>(lng.value);
    }
    if (codAmount.present) {
      map['cod_amount'] = Variable<int>(codAmount.value);
    }
    if (shippingFee.present) {
      map['shipping_fee'] = Variable<int>(shippingFee.value);
    }
    if (shippingPayer.present) {
      map['shipping_payer'] = Variable<String>(shippingPayer.value);
    }
    if (deliveryNote.present) {
      map['delivery_note'] = Variable<String>(deliveryNote.value);
    }
    if (eta.present) {
      map['eta'] = Variable<String>(eta.value);
    }
    if (podPhotoKey.present) {
      map['pod_photo_key'] = Variable<String>(podPhotoKey.value);
    }
    if (syncConflictFlag.present) {
      map['sync_conflict_flag'] = Variable<bool>(syncConflictFlag.value);
    }
    if (updatedAt.present) {
      map['updated_at'] = Variable<DateTime>(updatedAt.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('LocalOrdersCompanion(')
          ..write('id: $id, ')
          ..write('routeId: $routeId, ')
          ..write('stopOrder: $stopOrder, ')
          ..write('status: $status, ')
          ..write('customerPhone: $customerPhone, ')
          ..write('customerName: $customerName, ')
          ..write('deliveryAddressText: $deliveryAddressText, ')
          ..write('lat: $lat, ')
          ..write('lng: $lng, ')
          ..write('codAmount: $codAmount, ')
          ..write('shippingFee: $shippingFee, ')
          ..write('shippingPayer: $shippingPayer, ')
          ..write('deliveryNote: $deliveryNote, ')
          ..write('eta: $eta, ')
          ..write('podPhotoKey: $podPhotoKey, ')
          ..write('syncConflictFlag: $syncConflictFlag, ')
          ..write('updatedAt: $updatedAt, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $LocalHazardsTable extends LocalHazards
    with TableInfo<$LocalHazardsTable, LocalHazardRow> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $LocalHazardsTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<String> id = GeneratedColumn<String>(
    'id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _hazardTypeMeta = const VerificationMeta(
    'hazardType',
  );
  @override
  late final GeneratedColumn<String> hazardType = GeneratedColumn<String>(
    'hazard_type',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _centerLatMeta = const VerificationMeta(
    'centerLat',
  );
  @override
  late final GeneratedColumn<double> centerLat = GeneratedColumn<double>(
    'center_lat',
    aliasedName,
    false,
    type: DriftSqlType.double,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _centerLngMeta = const VerificationMeta(
    'centerLng',
  );
  @override
  late final GeneratedColumn<double> centerLng = GeneratedColumn<double>(
    'center_lng',
    aliasedName,
    false,
    type: DriftSqlType.double,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _areaGeoJsonMeta = const VerificationMeta(
    'areaGeoJson',
  );
  @override
  late final GeneratedColumn<String> areaGeoJson = GeneratedColumn<String>(
    'area_geo_json',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _isActiveMeta = const VerificationMeta(
    'isActive',
  );
  @override
  late final GeneratedColumn<bool> isActive = GeneratedColumn<bool>(
    'is_active',
    aliasedName,
    false,
    type: DriftSqlType.bool,
    requiredDuringInsert: false,
    defaultConstraints: GeneratedColumn.constraintIsAlways(
      'CHECK ("is_active" IN (0, 1))',
    ),
    defaultValue: const Constant(true),
  );
  static const VerificationMeta _expiresAtMeta = const VerificationMeta(
    'expiresAt',
  );
  @override
  late final GeneratedColumn<String> expiresAt = GeneratedColumn<String>(
    'expires_at',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  @override
  List<GeneratedColumn> get $columns => [
    id,
    hazardType,
    centerLat,
    centerLng,
    areaGeoJson,
    isActive,
    expiresAt,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'local_hazards';
  @override
  VerificationContext validateIntegrity(
    Insertable<LocalHazardRow> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    } else if (isInserting) {
      context.missing(_idMeta);
    }
    if (data.containsKey('hazard_type')) {
      context.handle(
        _hazardTypeMeta,
        hazardType.isAcceptableOrUnknown(data['hazard_type']!, _hazardTypeMeta),
      );
    } else if (isInserting) {
      context.missing(_hazardTypeMeta);
    }
    if (data.containsKey('center_lat')) {
      context.handle(
        _centerLatMeta,
        centerLat.isAcceptableOrUnknown(data['center_lat']!, _centerLatMeta),
      );
    } else if (isInserting) {
      context.missing(_centerLatMeta);
    }
    if (data.containsKey('center_lng')) {
      context.handle(
        _centerLngMeta,
        centerLng.isAcceptableOrUnknown(data['center_lng']!, _centerLngMeta),
      );
    } else if (isInserting) {
      context.missing(_centerLngMeta);
    }
    if (data.containsKey('area_geo_json')) {
      context.handle(
        _areaGeoJsonMeta,
        areaGeoJson.isAcceptableOrUnknown(
          data['area_geo_json']!,
          _areaGeoJsonMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_areaGeoJsonMeta);
    }
    if (data.containsKey('is_active')) {
      context.handle(
        _isActiveMeta,
        isActive.isAcceptableOrUnknown(data['is_active']!, _isActiveMeta),
      );
    }
    if (data.containsKey('expires_at')) {
      context.handle(
        _expiresAtMeta,
        expiresAt.isAcceptableOrUnknown(data['expires_at']!, _expiresAtMeta),
      );
    } else if (isInserting) {
      context.missing(_expiresAtMeta);
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  LocalHazardRow map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return LocalHazardRow(
      id: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}id'],
      )!,
      hazardType: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}hazard_type'],
      )!,
      centerLat: attachedDatabase.typeMapping.read(
        DriftSqlType.double,
        data['${effectivePrefix}center_lat'],
      )!,
      centerLng: attachedDatabase.typeMapping.read(
        DriftSqlType.double,
        data['${effectivePrefix}center_lng'],
      )!,
      areaGeoJson: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}area_geo_json'],
      )!,
      isActive: attachedDatabase.typeMapping.read(
        DriftSqlType.bool,
        data['${effectivePrefix}is_active'],
      )!,
      expiresAt: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}expires_at'],
      )!,
    );
  }

  @override
  $LocalHazardsTable createAlias(String alias) {
    return $LocalHazardsTable(attachedDatabase, alias);
  }
}

class LocalHazardRow extends DataClass implements Insertable<LocalHazardRow> {
  final String id;
  final String hazardType;
  final double centerLat;
  final double centerLng;
  final String areaGeoJson;
  final bool isActive;
  final String expiresAt;
  const LocalHazardRow({
    required this.id,
    required this.hazardType,
    required this.centerLat,
    required this.centerLng,
    required this.areaGeoJson,
    required this.isActive,
    required this.expiresAt,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<String>(id);
    map['hazard_type'] = Variable<String>(hazardType);
    map['center_lat'] = Variable<double>(centerLat);
    map['center_lng'] = Variable<double>(centerLng);
    map['area_geo_json'] = Variable<String>(areaGeoJson);
    map['is_active'] = Variable<bool>(isActive);
    map['expires_at'] = Variable<String>(expiresAt);
    return map;
  }

  LocalHazardsCompanion toCompanion(bool nullToAbsent) {
    return LocalHazardsCompanion(
      id: Value(id),
      hazardType: Value(hazardType),
      centerLat: Value(centerLat),
      centerLng: Value(centerLng),
      areaGeoJson: Value(areaGeoJson),
      isActive: Value(isActive),
      expiresAt: Value(expiresAt),
    );
  }

  factory LocalHazardRow.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return LocalHazardRow(
      id: serializer.fromJson<String>(json['id']),
      hazardType: serializer.fromJson<String>(json['hazardType']),
      centerLat: serializer.fromJson<double>(json['centerLat']),
      centerLng: serializer.fromJson<double>(json['centerLng']),
      areaGeoJson: serializer.fromJson<String>(json['areaGeoJson']),
      isActive: serializer.fromJson<bool>(json['isActive']),
      expiresAt: serializer.fromJson<String>(json['expiresAt']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<String>(id),
      'hazardType': serializer.toJson<String>(hazardType),
      'centerLat': serializer.toJson<double>(centerLat),
      'centerLng': serializer.toJson<double>(centerLng),
      'areaGeoJson': serializer.toJson<String>(areaGeoJson),
      'isActive': serializer.toJson<bool>(isActive),
      'expiresAt': serializer.toJson<String>(expiresAt),
    };
  }

  LocalHazardRow copyWith({
    String? id,
    String? hazardType,
    double? centerLat,
    double? centerLng,
    String? areaGeoJson,
    bool? isActive,
    String? expiresAt,
  }) => LocalHazardRow(
    id: id ?? this.id,
    hazardType: hazardType ?? this.hazardType,
    centerLat: centerLat ?? this.centerLat,
    centerLng: centerLng ?? this.centerLng,
    areaGeoJson: areaGeoJson ?? this.areaGeoJson,
    isActive: isActive ?? this.isActive,
    expiresAt: expiresAt ?? this.expiresAt,
  );
  LocalHazardRow copyWithCompanion(LocalHazardsCompanion data) {
    return LocalHazardRow(
      id: data.id.present ? data.id.value : this.id,
      hazardType: data.hazardType.present
          ? data.hazardType.value
          : this.hazardType,
      centerLat: data.centerLat.present ? data.centerLat.value : this.centerLat,
      centerLng: data.centerLng.present ? data.centerLng.value : this.centerLng,
      areaGeoJson: data.areaGeoJson.present
          ? data.areaGeoJson.value
          : this.areaGeoJson,
      isActive: data.isActive.present ? data.isActive.value : this.isActive,
      expiresAt: data.expiresAt.present ? data.expiresAt.value : this.expiresAt,
    );
  }

  @override
  String toString() {
    return (StringBuffer('LocalHazardRow(')
          ..write('id: $id, ')
          ..write('hazardType: $hazardType, ')
          ..write('centerLat: $centerLat, ')
          ..write('centerLng: $centerLng, ')
          ..write('areaGeoJson: $areaGeoJson, ')
          ..write('isActive: $isActive, ')
          ..write('expiresAt: $expiresAt')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
    id,
    hazardType,
    centerLat,
    centerLng,
    areaGeoJson,
    isActive,
    expiresAt,
  );
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is LocalHazardRow &&
          other.id == this.id &&
          other.hazardType == this.hazardType &&
          other.centerLat == this.centerLat &&
          other.centerLng == this.centerLng &&
          other.areaGeoJson == this.areaGeoJson &&
          other.isActive == this.isActive &&
          other.expiresAt == this.expiresAt);
}

class LocalHazardsCompanion extends UpdateCompanion<LocalHazardRow> {
  final Value<String> id;
  final Value<String> hazardType;
  final Value<double> centerLat;
  final Value<double> centerLng;
  final Value<String> areaGeoJson;
  final Value<bool> isActive;
  final Value<String> expiresAt;
  final Value<int> rowid;
  const LocalHazardsCompanion({
    this.id = const Value.absent(),
    this.hazardType = const Value.absent(),
    this.centerLat = const Value.absent(),
    this.centerLng = const Value.absent(),
    this.areaGeoJson = const Value.absent(),
    this.isActive = const Value.absent(),
    this.expiresAt = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  LocalHazardsCompanion.insert({
    required String id,
    required String hazardType,
    required double centerLat,
    required double centerLng,
    required String areaGeoJson,
    this.isActive = const Value.absent(),
    required String expiresAt,
    this.rowid = const Value.absent(),
  }) : id = Value(id),
       hazardType = Value(hazardType),
       centerLat = Value(centerLat),
       centerLng = Value(centerLng),
       areaGeoJson = Value(areaGeoJson),
       expiresAt = Value(expiresAt);
  static Insertable<LocalHazardRow> custom({
    Expression<String>? id,
    Expression<String>? hazardType,
    Expression<double>? centerLat,
    Expression<double>? centerLng,
    Expression<String>? areaGeoJson,
    Expression<bool>? isActive,
    Expression<String>? expiresAt,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (hazardType != null) 'hazard_type': hazardType,
      if (centerLat != null) 'center_lat': centerLat,
      if (centerLng != null) 'center_lng': centerLng,
      if (areaGeoJson != null) 'area_geo_json': areaGeoJson,
      if (isActive != null) 'is_active': isActive,
      if (expiresAt != null) 'expires_at': expiresAt,
      if (rowid != null) 'rowid': rowid,
    });
  }

  LocalHazardsCompanion copyWith({
    Value<String>? id,
    Value<String>? hazardType,
    Value<double>? centerLat,
    Value<double>? centerLng,
    Value<String>? areaGeoJson,
    Value<bool>? isActive,
    Value<String>? expiresAt,
    Value<int>? rowid,
  }) {
    return LocalHazardsCompanion(
      id: id ?? this.id,
      hazardType: hazardType ?? this.hazardType,
      centerLat: centerLat ?? this.centerLat,
      centerLng: centerLng ?? this.centerLng,
      areaGeoJson: areaGeoJson ?? this.areaGeoJson,
      isActive: isActive ?? this.isActive,
      expiresAt: expiresAt ?? this.expiresAt,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<String>(id.value);
    }
    if (hazardType.present) {
      map['hazard_type'] = Variable<String>(hazardType.value);
    }
    if (centerLat.present) {
      map['center_lat'] = Variable<double>(centerLat.value);
    }
    if (centerLng.present) {
      map['center_lng'] = Variable<double>(centerLng.value);
    }
    if (areaGeoJson.present) {
      map['area_geo_json'] = Variable<String>(areaGeoJson.value);
    }
    if (isActive.present) {
      map['is_active'] = Variable<bool>(isActive.value);
    }
    if (expiresAt.present) {
      map['expires_at'] = Variable<String>(expiresAt.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('LocalHazardsCompanion(')
          ..write('id: $id, ')
          ..write('hazardType: $hazardType, ')
          ..write('centerLat: $centerLat, ')
          ..write('centerLng: $centerLng, ')
          ..write('areaGeoJson: $areaGeoJson, ')
          ..write('isActive: $isActive, ')
          ..write('expiresAt: $expiresAt, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $SyncQueueTable extends SyncQueue
    with TableInfo<$SyncQueueTable, SyncQueueRow> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $SyncQueueTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<int> id = GeneratedColumn<int>(
    'id',
    aliasedName,
    false,
    hasAutoIncrement: true,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
    defaultConstraints: GeneratedColumn.constraintIsAlways(
      'PRIMARY KEY AUTOINCREMENT',
    ),
  );
  static const VerificationMeta _idempotencyKeyMeta = const VerificationMeta(
    'idempotencyKey',
  );
  @override
  late final GeneratedColumn<String> idempotencyKey = GeneratedColumn<String>(
    'idempotency_key',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
    defaultConstraints: GeneratedColumn.constraintIsAlways('UNIQUE'),
  );
  static const VerificationMeta _orderIdMeta = const VerificationMeta(
    'orderId',
  );
  @override
  late final GeneratedColumn<String> orderId = GeneratedColumn<String>(
    'order_id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _actionMeta = const VerificationMeta('action');
  @override
  late final GeneratedColumn<String> action = GeneratedColumn<String>(
    'action',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _localPhotoPathMeta = const VerificationMeta(
    'localPhotoPath',
  );
  @override
  late final GeneratedColumn<String> localPhotoPath = GeneratedColumn<String>(
    'local_photo_path',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _uploadedPhotoKeyMeta = const VerificationMeta(
    'uploadedPhotoKey',
  );
  @override
  late final GeneratedColumn<String> uploadedPhotoKey = GeneratedColumn<String>(
    'uploaded_photo_key',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _failReasonMeta = const VerificationMeta(
    'failReason',
  );
  @override
  late final GeneratedColumn<String> failReason = GeneratedColumn<String>(
    'fail_reason',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _verifiedLatMeta = const VerificationMeta(
    'verifiedLat',
  );
  @override
  late final GeneratedColumn<double> verifiedLat = GeneratedColumn<double>(
    'verified_lat',
    aliasedName,
    true,
    type: DriftSqlType.double,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _verifiedLngMeta = const VerificationMeta(
    'verifiedLng',
  );
  @override
  late final GeneratedColumn<double> verifiedLng = GeneratedColumn<double>(
    'verified_lng',
    aliasedName,
    true,
    type: DriftSqlType.double,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _updateCustomerCoordMeta =
      const VerificationMeta('updateCustomerCoord');
  @override
  late final GeneratedColumn<bool> updateCustomerCoord = GeneratedColumn<bool>(
    'update_customer_coord',
    aliasedName,
    false,
    type: DriftSqlType.bool,
    requiredDuringInsert: false,
    defaultConstraints: GeneratedColumn.constraintIsAlways(
      'CHECK ("update_customer_coord" IN (0, 1))',
    ),
    defaultValue: const Constant(false),
  );
  static const VerificationMeta _clientTimestampMeta = const VerificationMeta(
    'clientTimestamp',
  );
  @override
  late final GeneratedColumn<String> clientTimestamp = GeneratedColumn<String>(
    'client_timestamp',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _retryCountMeta = const VerificationMeta(
    'retryCount',
  );
  @override
  late final GeneratedColumn<int> retryCount = GeneratedColumn<int>(
    'retry_count',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
    defaultValue: const Constant(0),
  );
  static const VerificationMeta _statusMeta = const VerificationMeta('status');
  @override
  late final GeneratedColumn<String> status = GeneratedColumn<String>(
    'status',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
    defaultValue: const Constant('PENDING'),
  );
  static const VerificationMeta _createdAtMeta = const VerificationMeta(
    'createdAt',
  );
  @override
  late final GeneratedColumn<DateTime> createdAt = GeneratedColumn<DateTime>(
    'created_at',
    aliasedName,
    false,
    type: DriftSqlType.dateTime,
    requiredDuringInsert: false,
    defaultValue: currentDateAndTime,
  );
  @override
  List<GeneratedColumn> get $columns => [
    id,
    idempotencyKey,
    orderId,
    action,
    localPhotoPath,
    uploadedPhotoKey,
    failReason,
    verifiedLat,
    verifiedLng,
    updateCustomerCoord,
    clientTimestamp,
    retryCount,
    status,
    createdAt,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'sync_queue';
  @override
  VerificationContext validateIntegrity(
    Insertable<SyncQueueRow> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    }
    if (data.containsKey('idempotency_key')) {
      context.handle(
        _idempotencyKeyMeta,
        idempotencyKey.isAcceptableOrUnknown(
          data['idempotency_key']!,
          _idempotencyKeyMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_idempotencyKeyMeta);
    }
    if (data.containsKey('order_id')) {
      context.handle(
        _orderIdMeta,
        orderId.isAcceptableOrUnknown(data['order_id']!, _orderIdMeta),
      );
    } else if (isInserting) {
      context.missing(_orderIdMeta);
    }
    if (data.containsKey('action')) {
      context.handle(
        _actionMeta,
        action.isAcceptableOrUnknown(data['action']!, _actionMeta),
      );
    } else if (isInserting) {
      context.missing(_actionMeta);
    }
    if (data.containsKey('local_photo_path')) {
      context.handle(
        _localPhotoPathMeta,
        localPhotoPath.isAcceptableOrUnknown(
          data['local_photo_path']!,
          _localPhotoPathMeta,
        ),
      );
    }
    if (data.containsKey('uploaded_photo_key')) {
      context.handle(
        _uploadedPhotoKeyMeta,
        uploadedPhotoKey.isAcceptableOrUnknown(
          data['uploaded_photo_key']!,
          _uploadedPhotoKeyMeta,
        ),
      );
    }
    if (data.containsKey('fail_reason')) {
      context.handle(
        _failReasonMeta,
        failReason.isAcceptableOrUnknown(data['fail_reason']!, _failReasonMeta),
      );
    }
    if (data.containsKey('verified_lat')) {
      context.handle(
        _verifiedLatMeta,
        verifiedLat.isAcceptableOrUnknown(
          data['verified_lat']!,
          _verifiedLatMeta,
        ),
      );
    }
    if (data.containsKey('verified_lng')) {
      context.handle(
        _verifiedLngMeta,
        verifiedLng.isAcceptableOrUnknown(
          data['verified_lng']!,
          _verifiedLngMeta,
        ),
      );
    }
    if (data.containsKey('update_customer_coord')) {
      context.handle(
        _updateCustomerCoordMeta,
        updateCustomerCoord.isAcceptableOrUnknown(
          data['update_customer_coord']!,
          _updateCustomerCoordMeta,
        ),
      );
    }
    if (data.containsKey('client_timestamp')) {
      context.handle(
        _clientTimestampMeta,
        clientTimestamp.isAcceptableOrUnknown(
          data['client_timestamp']!,
          _clientTimestampMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_clientTimestampMeta);
    }
    if (data.containsKey('retry_count')) {
      context.handle(
        _retryCountMeta,
        retryCount.isAcceptableOrUnknown(data['retry_count']!, _retryCountMeta),
      );
    }
    if (data.containsKey('status')) {
      context.handle(
        _statusMeta,
        status.isAcceptableOrUnknown(data['status']!, _statusMeta),
      );
    }
    if (data.containsKey('created_at')) {
      context.handle(
        _createdAtMeta,
        createdAt.isAcceptableOrUnknown(data['created_at']!, _createdAtMeta),
      );
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  SyncQueueRow map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return SyncQueueRow(
      id: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}id'],
      )!,
      idempotencyKey: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}idempotency_key'],
      )!,
      orderId: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}order_id'],
      )!,
      action: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}action'],
      )!,
      localPhotoPath: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}local_photo_path'],
      ),
      uploadedPhotoKey: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}uploaded_photo_key'],
      ),
      failReason: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}fail_reason'],
      ),
      verifiedLat: attachedDatabase.typeMapping.read(
        DriftSqlType.double,
        data['${effectivePrefix}verified_lat'],
      ),
      verifiedLng: attachedDatabase.typeMapping.read(
        DriftSqlType.double,
        data['${effectivePrefix}verified_lng'],
      ),
      updateCustomerCoord: attachedDatabase.typeMapping.read(
        DriftSqlType.bool,
        data['${effectivePrefix}update_customer_coord'],
      )!,
      clientTimestamp: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}client_timestamp'],
      )!,
      retryCount: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}retry_count'],
      )!,
      status: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}status'],
      )!,
      createdAt: attachedDatabase.typeMapping.read(
        DriftSqlType.dateTime,
        data['${effectivePrefix}created_at'],
      )!,
    );
  }

  @override
  $SyncQueueTable createAlias(String alias) {
    return $SyncQueueTable(attachedDatabase, alias);
  }
}

class SyncQueueRow extends DataClass implements Insertable<SyncQueueRow> {
  final int id;
  final String idempotencyKey;
  final String orderId;
  final String action;
  final String? localPhotoPath;
  final String? uploadedPhotoKey;
  final String? failReason;
  final double? verifiedLat;
  final double? verifiedLng;
  final bool updateCustomerCoord;
  final String clientTimestamp;
  final int retryCount;
  final String status;
  final DateTime createdAt;
  const SyncQueueRow({
    required this.id,
    required this.idempotencyKey,
    required this.orderId,
    required this.action,
    this.localPhotoPath,
    this.uploadedPhotoKey,
    this.failReason,
    this.verifiedLat,
    this.verifiedLng,
    required this.updateCustomerCoord,
    required this.clientTimestamp,
    required this.retryCount,
    required this.status,
    required this.createdAt,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<int>(id);
    map['idempotency_key'] = Variable<String>(idempotencyKey);
    map['order_id'] = Variable<String>(orderId);
    map['action'] = Variable<String>(action);
    if (!nullToAbsent || localPhotoPath != null) {
      map['local_photo_path'] = Variable<String>(localPhotoPath);
    }
    if (!nullToAbsent || uploadedPhotoKey != null) {
      map['uploaded_photo_key'] = Variable<String>(uploadedPhotoKey);
    }
    if (!nullToAbsent || failReason != null) {
      map['fail_reason'] = Variable<String>(failReason);
    }
    if (!nullToAbsent || verifiedLat != null) {
      map['verified_lat'] = Variable<double>(verifiedLat);
    }
    if (!nullToAbsent || verifiedLng != null) {
      map['verified_lng'] = Variable<double>(verifiedLng);
    }
    map['update_customer_coord'] = Variable<bool>(updateCustomerCoord);
    map['client_timestamp'] = Variable<String>(clientTimestamp);
    map['retry_count'] = Variable<int>(retryCount);
    map['status'] = Variable<String>(status);
    map['created_at'] = Variable<DateTime>(createdAt);
    return map;
  }

  SyncQueueCompanion toCompanion(bool nullToAbsent) {
    return SyncQueueCompanion(
      id: Value(id),
      idempotencyKey: Value(idempotencyKey),
      orderId: Value(orderId),
      action: Value(action),
      localPhotoPath: localPhotoPath == null && nullToAbsent
          ? const Value.absent()
          : Value(localPhotoPath),
      uploadedPhotoKey: uploadedPhotoKey == null && nullToAbsent
          ? const Value.absent()
          : Value(uploadedPhotoKey),
      failReason: failReason == null && nullToAbsent
          ? const Value.absent()
          : Value(failReason),
      verifiedLat: verifiedLat == null && nullToAbsent
          ? const Value.absent()
          : Value(verifiedLat),
      verifiedLng: verifiedLng == null && nullToAbsent
          ? const Value.absent()
          : Value(verifiedLng),
      updateCustomerCoord: Value(updateCustomerCoord),
      clientTimestamp: Value(clientTimestamp),
      retryCount: Value(retryCount),
      status: Value(status),
      createdAt: Value(createdAt),
    );
  }

  factory SyncQueueRow.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return SyncQueueRow(
      id: serializer.fromJson<int>(json['id']),
      idempotencyKey: serializer.fromJson<String>(json['idempotencyKey']),
      orderId: serializer.fromJson<String>(json['orderId']),
      action: serializer.fromJson<String>(json['action']),
      localPhotoPath: serializer.fromJson<String?>(json['localPhotoPath']),
      uploadedPhotoKey: serializer.fromJson<String?>(json['uploadedPhotoKey']),
      failReason: serializer.fromJson<String?>(json['failReason']),
      verifiedLat: serializer.fromJson<double?>(json['verifiedLat']),
      verifiedLng: serializer.fromJson<double?>(json['verifiedLng']),
      updateCustomerCoord: serializer.fromJson<bool>(
        json['updateCustomerCoord'],
      ),
      clientTimestamp: serializer.fromJson<String>(json['clientTimestamp']),
      retryCount: serializer.fromJson<int>(json['retryCount']),
      status: serializer.fromJson<String>(json['status']),
      createdAt: serializer.fromJson<DateTime>(json['createdAt']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<int>(id),
      'idempotencyKey': serializer.toJson<String>(idempotencyKey),
      'orderId': serializer.toJson<String>(orderId),
      'action': serializer.toJson<String>(action),
      'localPhotoPath': serializer.toJson<String?>(localPhotoPath),
      'uploadedPhotoKey': serializer.toJson<String?>(uploadedPhotoKey),
      'failReason': serializer.toJson<String?>(failReason),
      'verifiedLat': serializer.toJson<double?>(verifiedLat),
      'verifiedLng': serializer.toJson<double?>(verifiedLng),
      'updateCustomerCoord': serializer.toJson<bool>(updateCustomerCoord),
      'clientTimestamp': serializer.toJson<String>(clientTimestamp),
      'retryCount': serializer.toJson<int>(retryCount),
      'status': serializer.toJson<String>(status),
      'createdAt': serializer.toJson<DateTime>(createdAt),
    };
  }

  SyncQueueRow copyWith({
    int? id,
    String? idempotencyKey,
    String? orderId,
    String? action,
    Value<String?> localPhotoPath = const Value.absent(),
    Value<String?> uploadedPhotoKey = const Value.absent(),
    Value<String?> failReason = const Value.absent(),
    Value<double?> verifiedLat = const Value.absent(),
    Value<double?> verifiedLng = const Value.absent(),
    bool? updateCustomerCoord,
    String? clientTimestamp,
    int? retryCount,
    String? status,
    DateTime? createdAt,
  }) => SyncQueueRow(
    id: id ?? this.id,
    idempotencyKey: idempotencyKey ?? this.idempotencyKey,
    orderId: orderId ?? this.orderId,
    action: action ?? this.action,
    localPhotoPath: localPhotoPath.present
        ? localPhotoPath.value
        : this.localPhotoPath,
    uploadedPhotoKey: uploadedPhotoKey.present
        ? uploadedPhotoKey.value
        : this.uploadedPhotoKey,
    failReason: failReason.present ? failReason.value : this.failReason,
    verifiedLat: verifiedLat.present ? verifiedLat.value : this.verifiedLat,
    verifiedLng: verifiedLng.present ? verifiedLng.value : this.verifiedLng,
    updateCustomerCoord: updateCustomerCoord ?? this.updateCustomerCoord,
    clientTimestamp: clientTimestamp ?? this.clientTimestamp,
    retryCount: retryCount ?? this.retryCount,
    status: status ?? this.status,
    createdAt: createdAt ?? this.createdAt,
  );
  SyncQueueRow copyWithCompanion(SyncQueueCompanion data) {
    return SyncQueueRow(
      id: data.id.present ? data.id.value : this.id,
      idempotencyKey: data.idempotencyKey.present
          ? data.idempotencyKey.value
          : this.idempotencyKey,
      orderId: data.orderId.present ? data.orderId.value : this.orderId,
      action: data.action.present ? data.action.value : this.action,
      localPhotoPath: data.localPhotoPath.present
          ? data.localPhotoPath.value
          : this.localPhotoPath,
      uploadedPhotoKey: data.uploadedPhotoKey.present
          ? data.uploadedPhotoKey.value
          : this.uploadedPhotoKey,
      failReason: data.failReason.present
          ? data.failReason.value
          : this.failReason,
      verifiedLat: data.verifiedLat.present
          ? data.verifiedLat.value
          : this.verifiedLat,
      verifiedLng: data.verifiedLng.present
          ? data.verifiedLng.value
          : this.verifiedLng,
      updateCustomerCoord: data.updateCustomerCoord.present
          ? data.updateCustomerCoord.value
          : this.updateCustomerCoord,
      clientTimestamp: data.clientTimestamp.present
          ? data.clientTimestamp.value
          : this.clientTimestamp,
      retryCount: data.retryCount.present
          ? data.retryCount.value
          : this.retryCount,
      status: data.status.present ? data.status.value : this.status,
      createdAt: data.createdAt.present ? data.createdAt.value : this.createdAt,
    );
  }

  @override
  String toString() {
    return (StringBuffer('SyncQueueRow(')
          ..write('id: $id, ')
          ..write('idempotencyKey: $idempotencyKey, ')
          ..write('orderId: $orderId, ')
          ..write('action: $action, ')
          ..write('localPhotoPath: $localPhotoPath, ')
          ..write('uploadedPhotoKey: $uploadedPhotoKey, ')
          ..write('failReason: $failReason, ')
          ..write('verifiedLat: $verifiedLat, ')
          ..write('verifiedLng: $verifiedLng, ')
          ..write('updateCustomerCoord: $updateCustomerCoord, ')
          ..write('clientTimestamp: $clientTimestamp, ')
          ..write('retryCount: $retryCount, ')
          ..write('status: $status, ')
          ..write('createdAt: $createdAt')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
    id,
    idempotencyKey,
    orderId,
    action,
    localPhotoPath,
    uploadedPhotoKey,
    failReason,
    verifiedLat,
    verifiedLng,
    updateCustomerCoord,
    clientTimestamp,
    retryCount,
    status,
    createdAt,
  );
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is SyncQueueRow &&
          other.id == this.id &&
          other.idempotencyKey == this.idempotencyKey &&
          other.orderId == this.orderId &&
          other.action == this.action &&
          other.localPhotoPath == this.localPhotoPath &&
          other.uploadedPhotoKey == this.uploadedPhotoKey &&
          other.failReason == this.failReason &&
          other.verifiedLat == this.verifiedLat &&
          other.verifiedLng == this.verifiedLng &&
          other.updateCustomerCoord == this.updateCustomerCoord &&
          other.clientTimestamp == this.clientTimestamp &&
          other.retryCount == this.retryCount &&
          other.status == this.status &&
          other.createdAt == this.createdAt);
}

class SyncQueueCompanion extends UpdateCompanion<SyncQueueRow> {
  final Value<int> id;
  final Value<String> idempotencyKey;
  final Value<String> orderId;
  final Value<String> action;
  final Value<String?> localPhotoPath;
  final Value<String?> uploadedPhotoKey;
  final Value<String?> failReason;
  final Value<double?> verifiedLat;
  final Value<double?> verifiedLng;
  final Value<bool> updateCustomerCoord;
  final Value<String> clientTimestamp;
  final Value<int> retryCount;
  final Value<String> status;
  final Value<DateTime> createdAt;
  const SyncQueueCompanion({
    this.id = const Value.absent(),
    this.idempotencyKey = const Value.absent(),
    this.orderId = const Value.absent(),
    this.action = const Value.absent(),
    this.localPhotoPath = const Value.absent(),
    this.uploadedPhotoKey = const Value.absent(),
    this.failReason = const Value.absent(),
    this.verifiedLat = const Value.absent(),
    this.verifiedLng = const Value.absent(),
    this.updateCustomerCoord = const Value.absent(),
    this.clientTimestamp = const Value.absent(),
    this.retryCount = const Value.absent(),
    this.status = const Value.absent(),
    this.createdAt = const Value.absent(),
  });
  SyncQueueCompanion.insert({
    this.id = const Value.absent(),
    required String idempotencyKey,
    required String orderId,
    required String action,
    this.localPhotoPath = const Value.absent(),
    this.uploadedPhotoKey = const Value.absent(),
    this.failReason = const Value.absent(),
    this.verifiedLat = const Value.absent(),
    this.verifiedLng = const Value.absent(),
    this.updateCustomerCoord = const Value.absent(),
    required String clientTimestamp,
    this.retryCount = const Value.absent(),
    this.status = const Value.absent(),
    this.createdAt = const Value.absent(),
  }) : idempotencyKey = Value(idempotencyKey),
       orderId = Value(orderId),
       action = Value(action),
       clientTimestamp = Value(clientTimestamp);
  static Insertable<SyncQueueRow> custom({
    Expression<int>? id,
    Expression<String>? idempotencyKey,
    Expression<String>? orderId,
    Expression<String>? action,
    Expression<String>? localPhotoPath,
    Expression<String>? uploadedPhotoKey,
    Expression<String>? failReason,
    Expression<double>? verifiedLat,
    Expression<double>? verifiedLng,
    Expression<bool>? updateCustomerCoord,
    Expression<String>? clientTimestamp,
    Expression<int>? retryCount,
    Expression<String>? status,
    Expression<DateTime>? createdAt,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (idempotencyKey != null) 'idempotency_key': idempotencyKey,
      if (orderId != null) 'order_id': orderId,
      if (action != null) 'action': action,
      if (localPhotoPath != null) 'local_photo_path': localPhotoPath,
      if (uploadedPhotoKey != null) 'uploaded_photo_key': uploadedPhotoKey,
      if (failReason != null) 'fail_reason': failReason,
      if (verifiedLat != null) 'verified_lat': verifiedLat,
      if (verifiedLng != null) 'verified_lng': verifiedLng,
      if (updateCustomerCoord != null)
        'update_customer_coord': updateCustomerCoord,
      if (clientTimestamp != null) 'client_timestamp': clientTimestamp,
      if (retryCount != null) 'retry_count': retryCount,
      if (status != null) 'status': status,
      if (createdAt != null) 'created_at': createdAt,
    });
  }

  SyncQueueCompanion copyWith({
    Value<int>? id,
    Value<String>? idempotencyKey,
    Value<String>? orderId,
    Value<String>? action,
    Value<String?>? localPhotoPath,
    Value<String?>? uploadedPhotoKey,
    Value<String?>? failReason,
    Value<double?>? verifiedLat,
    Value<double?>? verifiedLng,
    Value<bool>? updateCustomerCoord,
    Value<String>? clientTimestamp,
    Value<int>? retryCount,
    Value<String>? status,
    Value<DateTime>? createdAt,
  }) {
    return SyncQueueCompanion(
      id: id ?? this.id,
      idempotencyKey: idempotencyKey ?? this.idempotencyKey,
      orderId: orderId ?? this.orderId,
      action: action ?? this.action,
      localPhotoPath: localPhotoPath ?? this.localPhotoPath,
      uploadedPhotoKey: uploadedPhotoKey ?? this.uploadedPhotoKey,
      failReason: failReason ?? this.failReason,
      verifiedLat: verifiedLat ?? this.verifiedLat,
      verifiedLng: verifiedLng ?? this.verifiedLng,
      updateCustomerCoord: updateCustomerCoord ?? this.updateCustomerCoord,
      clientTimestamp: clientTimestamp ?? this.clientTimestamp,
      retryCount: retryCount ?? this.retryCount,
      status: status ?? this.status,
      createdAt: createdAt ?? this.createdAt,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<int>(id.value);
    }
    if (idempotencyKey.present) {
      map['idempotency_key'] = Variable<String>(idempotencyKey.value);
    }
    if (orderId.present) {
      map['order_id'] = Variable<String>(orderId.value);
    }
    if (action.present) {
      map['action'] = Variable<String>(action.value);
    }
    if (localPhotoPath.present) {
      map['local_photo_path'] = Variable<String>(localPhotoPath.value);
    }
    if (uploadedPhotoKey.present) {
      map['uploaded_photo_key'] = Variable<String>(uploadedPhotoKey.value);
    }
    if (failReason.present) {
      map['fail_reason'] = Variable<String>(failReason.value);
    }
    if (verifiedLat.present) {
      map['verified_lat'] = Variable<double>(verifiedLat.value);
    }
    if (verifiedLng.present) {
      map['verified_lng'] = Variable<double>(verifiedLng.value);
    }
    if (updateCustomerCoord.present) {
      map['update_customer_coord'] = Variable<bool>(updateCustomerCoord.value);
    }
    if (clientTimestamp.present) {
      map['client_timestamp'] = Variable<String>(clientTimestamp.value);
    }
    if (retryCount.present) {
      map['retry_count'] = Variable<int>(retryCount.value);
    }
    if (status.present) {
      map['status'] = Variable<String>(status.value);
    }
    if (createdAt.present) {
      map['created_at'] = Variable<DateTime>(createdAt.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('SyncQueueCompanion(')
          ..write('id: $id, ')
          ..write('idempotencyKey: $idempotencyKey, ')
          ..write('orderId: $orderId, ')
          ..write('action: $action, ')
          ..write('localPhotoPath: $localPhotoPath, ')
          ..write('uploadedPhotoKey: $uploadedPhotoKey, ')
          ..write('failReason: $failReason, ')
          ..write('verifiedLat: $verifiedLat, ')
          ..write('verifiedLng: $verifiedLng, ')
          ..write('updateCustomerCoord: $updateCustomerCoord, ')
          ..write('clientTimestamp: $clientTimestamp, ')
          ..write('retryCount: $retryCount, ')
          ..write('status: $status, ')
          ..write('createdAt: $createdAt')
          ..write(')'))
        .toString();
  }
}

abstract class _$AppDatabase extends GeneratedDatabase {
  _$AppDatabase(QueryExecutor e) : super(e);
  $AppDatabaseManager get managers => $AppDatabaseManager(this);
  late final $LocalSessionsTable localSessions = $LocalSessionsTable(this);
  late final $LocalRoutesTable localRoutes = $LocalRoutesTable(this);
  late final $LocalOrdersTable localOrders = $LocalOrdersTable(this);
  late final $LocalHazardsTable localHazards = $LocalHazardsTable(this);
  late final $SyncQueueTable syncQueue = $SyncQueueTable(this);
  @override
  Iterable<TableInfo<Table, Object?>> get allTables =>
      allSchemaEntities.whereType<TableInfo<Table, Object?>>();
  @override
  List<DatabaseSchemaEntity> get allSchemaEntities => [
    localSessions,
    localRoutes,
    localOrders,
    localHazards,
    syncQueue,
  ];
}

typedef $$LocalSessionsTableCreateCompanionBuilder =
    LocalSessionsCompanion Function({
      required String id,
      required String userId,
      required String role,
      Value<String?> shopId,
      required String fullName,
      required String accessToken,
      required String refreshToken,
      Value<int> rowid,
    });
typedef $$LocalSessionsTableUpdateCompanionBuilder =
    LocalSessionsCompanion Function({
      Value<String> id,
      Value<String> userId,
      Value<String> role,
      Value<String?> shopId,
      Value<String> fullName,
      Value<String> accessToken,
      Value<String> refreshToken,
      Value<int> rowid,
    });

class $$LocalSessionsTableFilterComposer
    extends Composer<_$AppDatabase, $LocalSessionsTable> {
  $$LocalSessionsTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get userId => $composableBuilder(
    column: $table.userId,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get role => $composableBuilder(
    column: $table.role,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get shopId => $composableBuilder(
    column: $table.shopId,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get fullName => $composableBuilder(
    column: $table.fullName,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get accessToken => $composableBuilder(
    column: $table.accessToken,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get refreshToken => $composableBuilder(
    column: $table.refreshToken,
    builder: (column) => ColumnFilters(column),
  );
}

class $$LocalSessionsTableOrderingComposer
    extends Composer<_$AppDatabase, $LocalSessionsTable> {
  $$LocalSessionsTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get userId => $composableBuilder(
    column: $table.userId,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get role => $composableBuilder(
    column: $table.role,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get shopId => $composableBuilder(
    column: $table.shopId,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get fullName => $composableBuilder(
    column: $table.fullName,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get accessToken => $composableBuilder(
    column: $table.accessToken,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get refreshToken => $composableBuilder(
    column: $table.refreshToken,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$LocalSessionsTableAnnotationComposer
    extends Composer<_$AppDatabase, $LocalSessionsTable> {
  $$LocalSessionsTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<String> get userId =>
      $composableBuilder(column: $table.userId, builder: (column) => column);

  GeneratedColumn<String> get role =>
      $composableBuilder(column: $table.role, builder: (column) => column);

  GeneratedColumn<String> get shopId =>
      $composableBuilder(column: $table.shopId, builder: (column) => column);

  GeneratedColumn<String> get fullName =>
      $composableBuilder(column: $table.fullName, builder: (column) => column);

  GeneratedColumn<String> get accessToken => $composableBuilder(
    column: $table.accessToken,
    builder: (column) => column,
  );

  GeneratedColumn<String> get refreshToken => $composableBuilder(
    column: $table.refreshToken,
    builder: (column) => column,
  );
}

class $$LocalSessionsTableTableManager
    extends
        RootTableManager<
          _$AppDatabase,
          $LocalSessionsTable,
          LocalSessionRow,
          $$LocalSessionsTableFilterComposer,
          $$LocalSessionsTableOrderingComposer,
          $$LocalSessionsTableAnnotationComposer,
          $$LocalSessionsTableCreateCompanionBuilder,
          $$LocalSessionsTableUpdateCompanionBuilder,
          (
            LocalSessionRow,
            BaseReferences<_$AppDatabase, $LocalSessionsTable, LocalSessionRow>,
          ),
          LocalSessionRow,
          PrefetchHooks Function()
        > {
  $$LocalSessionsTableTableManager(_$AppDatabase db, $LocalSessionsTable table)
    : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$LocalSessionsTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$LocalSessionsTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$LocalSessionsTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<String> id = const Value.absent(),
                Value<String> userId = const Value.absent(),
                Value<String> role = const Value.absent(),
                Value<String?> shopId = const Value.absent(),
                Value<String> fullName = const Value.absent(),
                Value<String> accessToken = const Value.absent(),
                Value<String> refreshToken = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => LocalSessionsCompanion(
                id: id,
                userId: userId,
                role: role,
                shopId: shopId,
                fullName: fullName,
                accessToken: accessToken,
                refreshToken: refreshToken,
                rowid: rowid,
              ),
          createCompanionCallback:
              ({
                required String id,
                required String userId,
                required String role,
                Value<String?> shopId = const Value.absent(),
                required String fullName,
                required String accessToken,
                required String refreshToken,
                Value<int> rowid = const Value.absent(),
              }) => LocalSessionsCompanion.insert(
                id: id,
                userId: userId,
                role: role,
                shopId: shopId,
                fullName: fullName,
                accessToken: accessToken,
                refreshToken: refreshToken,
                rowid: rowid,
              ),
          withReferenceMapper: (p0) => p0
              .map(
                (e) => (
                  e.readTable<$LocalSessionsTable, LocalSessionRow>(table),
                  BaseReferences<
                    _$AppDatabase,
                    $LocalSessionsTable,
                    LocalSessionRow
                  >(db, table, e),
                ),
              )
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$LocalSessionsTableProcessedTableManager =
    ProcessedTableManager<
      _$AppDatabase,
      $LocalSessionsTable,
      LocalSessionRow,
      $$LocalSessionsTableFilterComposer,
      $$LocalSessionsTableOrderingComposer,
      $$LocalSessionsTableAnnotationComposer,
      $$LocalSessionsTableCreateCompanionBuilder,
      $$LocalSessionsTableUpdateCompanionBuilder,
      (
        LocalSessionRow,
        BaseReferences<_$AppDatabase, $LocalSessionsTable, LocalSessionRow>,
      ),
      LocalSessionRow,
      PrefetchHooks Function()
    >;
typedef $$LocalRoutesTableCreateCompanionBuilder =
    LocalRoutesCompanion Function({
      required String id,
      required String shipperId,
      required String tripDate,
      required int tripSequence,
      required String status,
      Value<bool> hasHazardFallback,
      Value<String?> warning,
      Value<String?> routeGeometry,
      Value<int> totalDistanceMeters,
      Value<DateTime> cachedAt,
      Value<int> rowid,
    });
typedef $$LocalRoutesTableUpdateCompanionBuilder =
    LocalRoutesCompanion Function({
      Value<String> id,
      Value<String> shipperId,
      Value<String> tripDate,
      Value<int> tripSequence,
      Value<String> status,
      Value<bool> hasHazardFallback,
      Value<String?> warning,
      Value<String?> routeGeometry,
      Value<int> totalDistanceMeters,
      Value<DateTime> cachedAt,
      Value<int> rowid,
    });

class $$LocalRoutesTableFilterComposer
    extends Composer<_$AppDatabase, $LocalRoutesTable> {
  $$LocalRoutesTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get shipperId => $composableBuilder(
    column: $table.shipperId,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get tripDate => $composableBuilder(
    column: $table.tripDate,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get tripSequence => $composableBuilder(
    column: $table.tripSequence,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get status => $composableBuilder(
    column: $table.status,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<bool> get hasHazardFallback => $composableBuilder(
    column: $table.hasHazardFallback,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get warning => $composableBuilder(
    column: $table.warning,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get routeGeometry => $composableBuilder(
    column: $table.routeGeometry,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get totalDistanceMeters => $composableBuilder(
    column: $table.totalDistanceMeters,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<DateTime> get cachedAt => $composableBuilder(
    column: $table.cachedAt,
    builder: (column) => ColumnFilters(column),
  );
}

class $$LocalRoutesTableOrderingComposer
    extends Composer<_$AppDatabase, $LocalRoutesTable> {
  $$LocalRoutesTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get shipperId => $composableBuilder(
    column: $table.shipperId,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get tripDate => $composableBuilder(
    column: $table.tripDate,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get tripSequence => $composableBuilder(
    column: $table.tripSequence,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get status => $composableBuilder(
    column: $table.status,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<bool> get hasHazardFallback => $composableBuilder(
    column: $table.hasHazardFallback,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get warning => $composableBuilder(
    column: $table.warning,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get routeGeometry => $composableBuilder(
    column: $table.routeGeometry,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get totalDistanceMeters => $composableBuilder(
    column: $table.totalDistanceMeters,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<DateTime> get cachedAt => $composableBuilder(
    column: $table.cachedAt,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$LocalRoutesTableAnnotationComposer
    extends Composer<_$AppDatabase, $LocalRoutesTable> {
  $$LocalRoutesTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<String> get shipperId =>
      $composableBuilder(column: $table.shipperId, builder: (column) => column);

  GeneratedColumn<String> get tripDate =>
      $composableBuilder(column: $table.tripDate, builder: (column) => column);

  GeneratedColumn<int> get tripSequence => $composableBuilder(
    column: $table.tripSequence,
    builder: (column) => column,
  );

  GeneratedColumn<String> get status =>
      $composableBuilder(column: $table.status, builder: (column) => column);

  GeneratedColumn<bool> get hasHazardFallback => $composableBuilder(
    column: $table.hasHazardFallback,
    builder: (column) => column,
  );

  GeneratedColumn<String> get warning =>
      $composableBuilder(column: $table.warning, builder: (column) => column);

  GeneratedColumn<String> get routeGeometry => $composableBuilder(
    column: $table.routeGeometry,
    builder: (column) => column,
  );

  GeneratedColumn<int> get totalDistanceMeters => $composableBuilder(
    column: $table.totalDistanceMeters,
    builder: (column) => column,
  );

  GeneratedColumn<DateTime> get cachedAt =>
      $composableBuilder(column: $table.cachedAt, builder: (column) => column);
}

class $$LocalRoutesTableTableManager
    extends
        RootTableManager<
          _$AppDatabase,
          $LocalRoutesTable,
          LocalRouteRow,
          $$LocalRoutesTableFilterComposer,
          $$LocalRoutesTableOrderingComposer,
          $$LocalRoutesTableAnnotationComposer,
          $$LocalRoutesTableCreateCompanionBuilder,
          $$LocalRoutesTableUpdateCompanionBuilder,
          (
            LocalRouteRow,
            BaseReferences<_$AppDatabase, $LocalRoutesTable, LocalRouteRow>,
          ),
          LocalRouteRow,
          PrefetchHooks Function()
        > {
  $$LocalRoutesTableTableManager(_$AppDatabase db, $LocalRoutesTable table)
    : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$LocalRoutesTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$LocalRoutesTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$LocalRoutesTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<String> id = const Value.absent(),
                Value<String> shipperId = const Value.absent(),
                Value<String> tripDate = const Value.absent(),
                Value<int> tripSequence = const Value.absent(),
                Value<String> status = const Value.absent(),
                Value<bool> hasHazardFallback = const Value.absent(),
                Value<String?> warning = const Value.absent(),
                Value<String?> routeGeometry = const Value.absent(),
                Value<int> totalDistanceMeters = const Value.absent(),
                Value<DateTime> cachedAt = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => LocalRoutesCompanion(
                id: id,
                shipperId: shipperId,
                tripDate: tripDate,
                tripSequence: tripSequence,
                status: status,
                hasHazardFallback: hasHazardFallback,
                warning: warning,
                routeGeometry: routeGeometry,
                totalDistanceMeters: totalDistanceMeters,
                cachedAt: cachedAt,
                rowid: rowid,
              ),
          createCompanionCallback:
              ({
                required String id,
                required String shipperId,
                required String tripDate,
                required int tripSequence,
                required String status,
                Value<bool> hasHazardFallback = const Value.absent(),
                Value<String?> warning = const Value.absent(),
                Value<String?> routeGeometry = const Value.absent(),
                Value<int> totalDistanceMeters = const Value.absent(),
                Value<DateTime> cachedAt = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => LocalRoutesCompanion.insert(
                id: id,
                shipperId: shipperId,
                tripDate: tripDate,
                tripSequence: tripSequence,
                status: status,
                hasHazardFallback: hasHazardFallback,
                warning: warning,
                routeGeometry: routeGeometry,
                totalDistanceMeters: totalDistanceMeters,
                cachedAt: cachedAt,
                rowid: rowid,
              ),
          withReferenceMapper: (p0) => p0
              .map(
                (e) => (
                  e.readTable<$LocalRoutesTable, LocalRouteRow>(table),
                  BaseReferences<
                    _$AppDatabase,
                    $LocalRoutesTable,
                    LocalRouteRow
                  >(db, table, e),
                ),
              )
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$LocalRoutesTableProcessedTableManager =
    ProcessedTableManager<
      _$AppDatabase,
      $LocalRoutesTable,
      LocalRouteRow,
      $$LocalRoutesTableFilterComposer,
      $$LocalRoutesTableOrderingComposer,
      $$LocalRoutesTableAnnotationComposer,
      $$LocalRoutesTableCreateCompanionBuilder,
      $$LocalRoutesTableUpdateCompanionBuilder,
      (
        LocalRouteRow,
        BaseReferences<_$AppDatabase, $LocalRoutesTable, LocalRouteRow>,
      ),
      LocalRouteRow,
      PrefetchHooks Function()
    >;
typedef $$LocalOrdersTableCreateCompanionBuilder =
    LocalOrdersCompanion Function({
      required String id,
      Value<String?> routeId,
      Value<int?> stopOrder,
      required String status,
      required String customerPhone,
      Value<String?> customerName,
      required String deliveryAddressText,
      Value<double?> lat,
      Value<double?> lng,
      Value<int> codAmount,
      Value<int> shippingFee,
      Value<String> shippingPayer,
      Value<String?> deliveryNote,
      Value<String?> eta,
      Value<String?> podPhotoKey,
      Value<bool> syncConflictFlag,
      Value<DateTime> updatedAt,
      Value<int> rowid,
    });
typedef $$LocalOrdersTableUpdateCompanionBuilder =
    LocalOrdersCompanion Function({
      Value<String> id,
      Value<String?> routeId,
      Value<int?> stopOrder,
      Value<String> status,
      Value<String> customerPhone,
      Value<String?> customerName,
      Value<String> deliveryAddressText,
      Value<double?> lat,
      Value<double?> lng,
      Value<int> codAmount,
      Value<int> shippingFee,
      Value<String> shippingPayer,
      Value<String?> deliveryNote,
      Value<String?> eta,
      Value<String?> podPhotoKey,
      Value<bool> syncConflictFlag,
      Value<DateTime> updatedAt,
      Value<int> rowid,
    });

class $$LocalOrdersTableFilterComposer
    extends Composer<_$AppDatabase, $LocalOrdersTable> {
  $$LocalOrdersTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get routeId => $composableBuilder(
    column: $table.routeId,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get stopOrder => $composableBuilder(
    column: $table.stopOrder,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get status => $composableBuilder(
    column: $table.status,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get customerPhone => $composableBuilder(
    column: $table.customerPhone,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get customerName => $composableBuilder(
    column: $table.customerName,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get deliveryAddressText => $composableBuilder(
    column: $table.deliveryAddressText,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<double> get lat => $composableBuilder(
    column: $table.lat,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<double> get lng => $composableBuilder(
    column: $table.lng,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get codAmount => $composableBuilder(
    column: $table.codAmount,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get shippingFee => $composableBuilder(
    column: $table.shippingFee,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get shippingPayer => $composableBuilder(
    column: $table.shippingPayer,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get deliveryNote => $composableBuilder(
    column: $table.deliveryNote,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get eta => $composableBuilder(
    column: $table.eta,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get podPhotoKey => $composableBuilder(
    column: $table.podPhotoKey,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<bool> get syncConflictFlag => $composableBuilder(
    column: $table.syncConflictFlag,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<DateTime> get updatedAt => $composableBuilder(
    column: $table.updatedAt,
    builder: (column) => ColumnFilters(column),
  );
}

class $$LocalOrdersTableOrderingComposer
    extends Composer<_$AppDatabase, $LocalOrdersTable> {
  $$LocalOrdersTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get routeId => $composableBuilder(
    column: $table.routeId,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get stopOrder => $composableBuilder(
    column: $table.stopOrder,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get status => $composableBuilder(
    column: $table.status,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get customerPhone => $composableBuilder(
    column: $table.customerPhone,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get customerName => $composableBuilder(
    column: $table.customerName,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get deliveryAddressText => $composableBuilder(
    column: $table.deliveryAddressText,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<double> get lat => $composableBuilder(
    column: $table.lat,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<double> get lng => $composableBuilder(
    column: $table.lng,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get codAmount => $composableBuilder(
    column: $table.codAmount,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get shippingFee => $composableBuilder(
    column: $table.shippingFee,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get shippingPayer => $composableBuilder(
    column: $table.shippingPayer,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get deliveryNote => $composableBuilder(
    column: $table.deliveryNote,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get eta => $composableBuilder(
    column: $table.eta,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get podPhotoKey => $composableBuilder(
    column: $table.podPhotoKey,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<bool> get syncConflictFlag => $composableBuilder(
    column: $table.syncConflictFlag,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<DateTime> get updatedAt => $composableBuilder(
    column: $table.updatedAt,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$LocalOrdersTableAnnotationComposer
    extends Composer<_$AppDatabase, $LocalOrdersTable> {
  $$LocalOrdersTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<String> get routeId =>
      $composableBuilder(column: $table.routeId, builder: (column) => column);

  GeneratedColumn<int> get stopOrder =>
      $composableBuilder(column: $table.stopOrder, builder: (column) => column);

  GeneratedColumn<String> get status =>
      $composableBuilder(column: $table.status, builder: (column) => column);

  GeneratedColumn<String> get customerPhone => $composableBuilder(
    column: $table.customerPhone,
    builder: (column) => column,
  );

  GeneratedColumn<String> get customerName => $composableBuilder(
    column: $table.customerName,
    builder: (column) => column,
  );

  GeneratedColumn<String> get deliveryAddressText => $composableBuilder(
    column: $table.deliveryAddressText,
    builder: (column) => column,
  );

  GeneratedColumn<double> get lat =>
      $composableBuilder(column: $table.lat, builder: (column) => column);

  GeneratedColumn<double> get lng =>
      $composableBuilder(column: $table.lng, builder: (column) => column);

  GeneratedColumn<int> get codAmount =>
      $composableBuilder(column: $table.codAmount, builder: (column) => column);

  GeneratedColumn<int> get shippingFee => $composableBuilder(
    column: $table.shippingFee,
    builder: (column) => column,
  );

  GeneratedColumn<String> get shippingPayer => $composableBuilder(
    column: $table.shippingPayer,
    builder: (column) => column,
  );

  GeneratedColumn<String> get deliveryNote => $composableBuilder(
    column: $table.deliveryNote,
    builder: (column) => column,
  );

  GeneratedColumn<String> get eta =>
      $composableBuilder(column: $table.eta, builder: (column) => column);

  GeneratedColumn<String> get podPhotoKey => $composableBuilder(
    column: $table.podPhotoKey,
    builder: (column) => column,
  );

  GeneratedColumn<bool> get syncConflictFlag => $composableBuilder(
    column: $table.syncConflictFlag,
    builder: (column) => column,
  );

  GeneratedColumn<DateTime> get updatedAt =>
      $composableBuilder(column: $table.updatedAt, builder: (column) => column);
}

class $$LocalOrdersTableTableManager
    extends
        RootTableManager<
          _$AppDatabase,
          $LocalOrdersTable,
          LocalOrderRow,
          $$LocalOrdersTableFilterComposer,
          $$LocalOrdersTableOrderingComposer,
          $$LocalOrdersTableAnnotationComposer,
          $$LocalOrdersTableCreateCompanionBuilder,
          $$LocalOrdersTableUpdateCompanionBuilder,
          (
            LocalOrderRow,
            BaseReferences<_$AppDatabase, $LocalOrdersTable, LocalOrderRow>,
          ),
          LocalOrderRow,
          PrefetchHooks Function()
        > {
  $$LocalOrdersTableTableManager(_$AppDatabase db, $LocalOrdersTable table)
    : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$LocalOrdersTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$LocalOrdersTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$LocalOrdersTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<String> id = const Value.absent(),
                Value<String?> routeId = const Value.absent(),
                Value<int?> stopOrder = const Value.absent(),
                Value<String> status = const Value.absent(),
                Value<String> customerPhone = const Value.absent(),
                Value<String?> customerName = const Value.absent(),
                Value<String> deliveryAddressText = const Value.absent(),
                Value<double?> lat = const Value.absent(),
                Value<double?> lng = const Value.absent(),
                Value<int> codAmount = const Value.absent(),
                Value<int> shippingFee = const Value.absent(),
                Value<String> shippingPayer = const Value.absent(),
                Value<String?> deliveryNote = const Value.absent(),
                Value<String?> eta = const Value.absent(),
                Value<String?> podPhotoKey = const Value.absent(),
                Value<bool> syncConflictFlag = const Value.absent(),
                Value<DateTime> updatedAt = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => LocalOrdersCompanion(
                id: id,
                routeId: routeId,
                stopOrder: stopOrder,
                status: status,
                customerPhone: customerPhone,
                customerName: customerName,
                deliveryAddressText: deliveryAddressText,
                lat: lat,
                lng: lng,
                codAmount: codAmount,
                shippingFee: shippingFee,
                shippingPayer: shippingPayer,
                deliveryNote: deliveryNote,
                eta: eta,
                podPhotoKey: podPhotoKey,
                syncConflictFlag: syncConflictFlag,
                updatedAt: updatedAt,
                rowid: rowid,
              ),
          createCompanionCallback:
              ({
                required String id,
                Value<String?> routeId = const Value.absent(),
                Value<int?> stopOrder = const Value.absent(),
                required String status,
                required String customerPhone,
                Value<String?> customerName = const Value.absent(),
                required String deliveryAddressText,
                Value<double?> lat = const Value.absent(),
                Value<double?> lng = const Value.absent(),
                Value<int> codAmount = const Value.absent(),
                Value<int> shippingFee = const Value.absent(),
                Value<String> shippingPayer = const Value.absent(),
                Value<String?> deliveryNote = const Value.absent(),
                Value<String?> eta = const Value.absent(),
                Value<String?> podPhotoKey = const Value.absent(),
                Value<bool> syncConflictFlag = const Value.absent(),
                Value<DateTime> updatedAt = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => LocalOrdersCompanion.insert(
                id: id,
                routeId: routeId,
                stopOrder: stopOrder,
                status: status,
                customerPhone: customerPhone,
                customerName: customerName,
                deliveryAddressText: deliveryAddressText,
                lat: lat,
                lng: lng,
                codAmount: codAmount,
                shippingFee: shippingFee,
                shippingPayer: shippingPayer,
                deliveryNote: deliveryNote,
                eta: eta,
                podPhotoKey: podPhotoKey,
                syncConflictFlag: syncConflictFlag,
                updatedAt: updatedAt,
                rowid: rowid,
              ),
          withReferenceMapper: (p0) => p0
              .map(
                (e) => (
                  e.readTable<$LocalOrdersTable, LocalOrderRow>(table),
                  BaseReferences<
                    _$AppDatabase,
                    $LocalOrdersTable,
                    LocalOrderRow
                  >(db, table, e),
                ),
              )
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$LocalOrdersTableProcessedTableManager =
    ProcessedTableManager<
      _$AppDatabase,
      $LocalOrdersTable,
      LocalOrderRow,
      $$LocalOrdersTableFilterComposer,
      $$LocalOrdersTableOrderingComposer,
      $$LocalOrdersTableAnnotationComposer,
      $$LocalOrdersTableCreateCompanionBuilder,
      $$LocalOrdersTableUpdateCompanionBuilder,
      (
        LocalOrderRow,
        BaseReferences<_$AppDatabase, $LocalOrdersTable, LocalOrderRow>,
      ),
      LocalOrderRow,
      PrefetchHooks Function()
    >;
typedef $$LocalHazardsTableCreateCompanionBuilder =
    LocalHazardsCompanion Function({
      required String id,
      required String hazardType,
      required double centerLat,
      required double centerLng,
      required String areaGeoJson,
      Value<bool> isActive,
      required String expiresAt,
      Value<int> rowid,
    });
typedef $$LocalHazardsTableUpdateCompanionBuilder =
    LocalHazardsCompanion Function({
      Value<String> id,
      Value<String> hazardType,
      Value<double> centerLat,
      Value<double> centerLng,
      Value<String> areaGeoJson,
      Value<bool> isActive,
      Value<String> expiresAt,
      Value<int> rowid,
    });

class $$LocalHazardsTableFilterComposer
    extends Composer<_$AppDatabase, $LocalHazardsTable> {
  $$LocalHazardsTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get hazardType => $composableBuilder(
    column: $table.hazardType,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<double> get centerLat => $composableBuilder(
    column: $table.centerLat,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<double> get centerLng => $composableBuilder(
    column: $table.centerLng,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get areaGeoJson => $composableBuilder(
    column: $table.areaGeoJson,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<bool> get isActive => $composableBuilder(
    column: $table.isActive,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get expiresAt => $composableBuilder(
    column: $table.expiresAt,
    builder: (column) => ColumnFilters(column),
  );
}

class $$LocalHazardsTableOrderingComposer
    extends Composer<_$AppDatabase, $LocalHazardsTable> {
  $$LocalHazardsTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get hazardType => $composableBuilder(
    column: $table.hazardType,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<double> get centerLat => $composableBuilder(
    column: $table.centerLat,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<double> get centerLng => $composableBuilder(
    column: $table.centerLng,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get areaGeoJson => $composableBuilder(
    column: $table.areaGeoJson,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<bool> get isActive => $composableBuilder(
    column: $table.isActive,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get expiresAt => $composableBuilder(
    column: $table.expiresAt,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$LocalHazardsTableAnnotationComposer
    extends Composer<_$AppDatabase, $LocalHazardsTable> {
  $$LocalHazardsTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<String> get hazardType => $composableBuilder(
    column: $table.hazardType,
    builder: (column) => column,
  );

  GeneratedColumn<double> get centerLat =>
      $composableBuilder(column: $table.centerLat, builder: (column) => column);

  GeneratedColumn<double> get centerLng =>
      $composableBuilder(column: $table.centerLng, builder: (column) => column);

  GeneratedColumn<String> get areaGeoJson => $composableBuilder(
    column: $table.areaGeoJson,
    builder: (column) => column,
  );

  GeneratedColumn<bool> get isActive =>
      $composableBuilder(column: $table.isActive, builder: (column) => column);

  GeneratedColumn<String> get expiresAt =>
      $composableBuilder(column: $table.expiresAt, builder: (column) => column);
}

class $$LocalHazardsTableTableManager
    extends
        RootTableManager<
          _$AppDatabase,
          $LocalHazardsTable,
          LocalHazardRow,
          $$LocalHazardsTableFilterComposer,
          $$LocalHazardsTableOrderingComposer,
          $$LocalHazardsTableAnnotationComposer,
          $$LocalHazardsTableCreateCompanionBuilder,
          $$LocalHazardsTableUpdateCompanionBuilder,
          (
            LocalHazardRow,
            BaseReferences<_$AppDatabase, $LocalHazardsTable, LocalHazardRow>,
          ),
          LocalHazardRow,
          PrefetchHooks Function()
        > {
  $$LocalHazardsTableTableManager(_$AppDatabase db, $LocalHazardsTable table)
    : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$LocalHazardsTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$LocalHazardsTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$LocalHazardsTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<String> id = const Value.absent(),
                Value<String> hazardType = const Value.absent(),
                Value<double> centerLat = const Value.absent(),
                Value<double> centerLng = const Value.absent(),
                Value<String> areaGeoJson = const Value.absent(),
                Value<bool> isActive = const Value.absent(),
                Value<String> expiresAt = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => LocalHazardsCompanion(
                id: id,
                hazardType: hazardType,
                centerLat: centerLat,
                centerLng: centerLng,
                areaGeoJson: areaGeoJson,
                isActive: isActive,
                expiresAt: expiresAt,
                rowid: rowid,
              ),
          createCompanionCallback:
              ({
                required String id,
                required String hazardType,
                required double centerLat,
                required double centerLng,
                required String areaGeoJson,
                Value<bool> isActive = const Value.absent(),
                required String expiresAt,
                Value<int> rowid = const Value.absent(),
              }) => LocalHazardsCompanion.insert(
                id: id,
                hazardType: hazardType,
                centerLat: centerLat,
                centerLng: centerLng,
                areaGeoJson: areaGeoJson,
                isActive: isActive,
                expiresAt: expiresAt,
                rowid: rowid,
              ),
          withReferenceMapper: (p0) => p0
              .map(
                (e) => (
                  e.readTable<$LocalHazardsTable, LocalHazardRow>(table),
                  BaseReferences<
                    _$AppDatabase,
                    $LocalHazardsTable,
                    LocalHazardRow
                  >(db, table, e),
                ),
              )
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$LocalHazardsTableProcessedTableManager =
    ProcessedTableManager<
      _$AppDatabase,
      $LocalHazardsTable,
      LocalHazardRow,
      $$LocalHazardsTableFilterComposer,
      $$LocalHazardsTableOrderingComposer,
      $$LocalHazardsTableAnnotationComposer,
      $$LocalHazardsTableCreateCompanionBuilder,
      $$LocalHazardsTableUpdateCompanionBuilder,
      (
        LocalHazardRow,
        BaseReferences<_$AppDatabase, $LocalHazardsTable, LocalHazardRow>,
      ),
      LocalHazardRow,
      PrefetchHooks Function()
    >;
typedef $$SyncQueueTableCreateCompanionBuilder = SyncQueueCompanion Function({
  Value<int> id,
  required String idempotencyKey,
  required String orderId,
  required String action,
  Value<String?> localPhotoPath,
  Value<String?> uploadedPhotoKey,
  Value<String?> failReason,
  Value<double?> verifiedLat,
  Value<double?> verifiedLng,
  Value<bool> updateCustomerCoord,
  required String clientTimestamp,
  Value<int> retryCount,
  Value<String> status,
  Value<DateTime> createdAt,
});
typedef $$SyncQueueTableUpdateCompanionBuilder = SyncQueueCompanion Function({
  Value<int> id,
  Value<String> idempotencyKey,
  Value<String> orderId,
  Value<String> action,
  Value<String?> localPhotoPath,
  Value<String?> uploadedPhotoKey,
  Value<String?> failReason,
  Value<double?> verifiedLat,
  Value<double?> verifiedLng,
  Value<bool> updateCustomerCoord,
  Value<String> clientTimestamp,
  Value<int> retryCount,
  Value<String> status,
  Value<DateTime> createdAt,
});

class $$SyncQueueTableFilterComposer
    extends Composer<_$AppDatabase, $SyncQueueTable> {
  $$SyncQueueTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<int> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get idempotencyKey => $composableBuilder(
    column: $table.idempotencyKey,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get orderId => $composableBuilder(
    column: $table.orderId,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get action => $composableBuilder(
    column: $table.action,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get localPhotoPath => $composableBuilder(
    column: $table.localPhotoPath,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get uploadedPhotoKey => $composableBuilder(
    column: $table.uploadedPhotoKey,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get failReason => $composableBuilder(
    column: $table.failReason,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<double> get verifiedLat => $composableBuilder(
    column: $table.verifiedLat,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<double> get verifiedLng => $composableBuilder(
    column: $table.verifiedLng,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<bool> get updateCustomerCoord => $composableBuilder(
    column: $table.updateCustomerCoord,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get clientTimestamp => $composableBuilder(
    column: $table.clientTimestamp,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get retryCount => $composableBuilder(
    column: $table.retryCount,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get status => $composableBuilder(
    column: $table.status,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<DateTime> get createdAt => $composableBuilder(
    column: $table.createdAt,
    builder: (column) => ColumnFilters(column),
  );
}

class $$SyncQueueTableOrderingComposer
    extends Composer<_$AppDatabase, $SyncQueueTable> {
  $$SyncQueueTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<int> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get idempotencyKey => $composableBuilder(
    column: $table.idempotencyKey,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get orderId => $composableBuilder(
    column: $table.orderId,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get action => $composableBuilder(
    column: $table.action,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get localPhotoPath => $composableBuilder(
    column: $table.localPhotoPath,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get uploadedPhotoKey => $composableBuilder(
    column: $table.uploadedPhotoKey,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get failReason => $composableBuilder(
    column: $table.failReason,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<double> get verifiedLat => $composableBuilder(
    column: $table.verifiedLat,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<double> get verifiedLng => $composableBuilder(
    column: $table.verifiedLng,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<bool> get updateCustomerCoord => $composableBuilder(
    column: $table.updateCustomerCoord,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get clientTimestamp => $composableBuilder(
    column: $table.clientTimestamp,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get retryCount => $composableBuilder(
    column: $table.retryCount,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get status => $composableBuilder(
    column: $table.status,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<DateTime> get createdAt => $composableBuilder(
    column: $table.createdAt,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$SyncQueueTableAnnotationComposer
    extends Composer<_$AppDatabase, $SyncQueueTable> {
  $$SyncQueueTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<int> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<String> get idempotencyKey => $composableBuilder(
    column: $table.idempotencyKey,
    builder: (column) => column,
  );

  GeneratedColumn<String> get orderId =>
      $composableBuilder(column: $table.orderId, builder: (column) => column);

  GeneratedColumn<String> get action =>
      $composableBuilder(column: $table.action, builder: (column) => column);

  GeneratedColumn<String> get localPhotoPath => $composableBuilder(
    column: $table.localPhotoPath,
    builder: (column) => column,
  );

  GeneratedColumn<String> get uploadedPhotoKey => $composableBuilder(
    column: $table.uploadedPhotoKey,
    builder: (column) => column,
  );

  GeneratedColumn<String> get failReason => $composableBuilder(
    column: $table.failReason,
    builder: (column) => column,
  );

  GeneratedColumn<double> get verifiedLat => $composableBuilder(
    column: $table.verifiedLat,
    builder: (column) => column,
  );

  GeneratedColumn<double> get verifiedLng => $composableBuilder(
    column: $table.verifiedLng,
    builder: (column) => column,
  );

  GeneratedColumn<bool> get updateCustomerCoord => $composableBuilder(
    column: $table.updateCustomerCoord,
    builder: (column) => column,
  );

  GeneratedColumn<String> get clientTimestamp => $composableBuilder(
    column: $table.clientTimestamp,
    builder: (column) => column,
  );

  GeneratedColumn<int> get retryCount => $composableBuilder(
    column: $table.retryCount,
    builder: (column) => column,
  );

  GeneratedColumn<String> get status =>
      $composableBuilder(column: $table.status, builder: (column) => column);

  GeneratedColumn<DateTime> get createdAt =>
      $composableBuilder(column: $table.createdAt, builder: (column) => column);
}

class $$SyncQueueTableTableManager
    extends
        RootTableManager<
          _$AppDatabase,
          $SyncQueueTable,
          SyncQueueRow,
          $$SyncQueueTableFilterComposer,
          $$SyncQueueTableOrderingComposer,
          $$SyncQueueTableAnnotationComposer,
          $$SyncQueueTableCreateCompanionBuilder,
          $$SyncQueueTableUpdateCompanionBuilder,
          (
            SyncQueueRow,
            BaseReferences<_$AppDatabase, $SyncQueueTable, SyncQueueRow>,
          ),
          SyncQueueRow,
          PrefetchHooks Function()
        > {
  $$SyncQueueTableTableManager(_$AppDatabase db, $SyncQueueTable table)
    : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$SyncQueueTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$SyncQueueTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$SyncQueueTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<int> id = const Value.absent(),
                Value<String> idempotencyKey = const Value.absent(),
                Value<String> orderId = const Value.absent(),
                Value<String> action = const Value.absent(),
                Value<String?> localPhotoPath = const Value.absent(),
                Value<String?> uploadedPhotoKey = const Value.absent(),
                Value<String?> failReason = const Value.absent(),
                Value<double?> verifiedLat = const Value.absent(),
                Value<double?> verifiedLng = const Value.absent(),
                Value<bool> updateCustomerCoord = const Value.absent(),
                Value<String> clientTimestamp = const Value.absent(),
                Value<int> retryCount = const Value.absent(),
                Value<String> status = const Value.absent(),
                Value<DateTime> createdAt = const Value.absent(),
              }) => SyncQueueCompanion(
                id: id,
                idempotencyKey: idempotencyKey,
                orderId: orderId,
                action: action,
                localPhotoPath: localPhotoPath,
                uploadedPhotoKey: uploadedPhotoKey,
                failReason: failReason,
                verifiedLat: verifiedLat,
                verifiedLng: verifiedLng,
                updateCustomerCoord: updateCustomerCoord,
                clientTimestamp: clientTimestamp,
                retryCount: retryCount,
                status: status,
                createdAt: createdAt,
              ),
          createCompanionCallback:
              ({
                Value<int> id = const Value.absent(),
                required String idempotencyKey,
                required String orderId,
                required String action,
                Value<String?> localPhotoPath = const Value.absent(),
                Value<String?> uploadedPhotoKey = const Value.absent(),
                Value<String?> failReason = const Value.absent(),
                Value<double?> verifiedLat = const Value.absent(),
                Value<double?> verifiedLng = const Value.absent(),
                Value<bool> updateCustomerCoord = const Value.absent(),
                required String clientTimestamp,
                Value<int> retryCount = const Value.absent(),
                Value<String> status = const Value.absent(),
                Value<DateTime> createdAt = const Value.absent(),
              }) => SyncQueueCompanion.insert(
                id: id,
                idempotencyKey: idempotencyKey,
                orderId: orderId,
                action: action,
                localPhotoPath: localPhotoPath,
                uploadedPhotoKey: uploadedPhotoKey,
                failReason: failReason,
                verifiedLat: verifiedLat,
                verifiedLng: verifiedLng,
                updateCustomerCoord: updateCustomerCoord,
                clientTimestamp: clientTimestamp,
                retryCount: retryCount,
                status: status,
                createdAt: createdAt,
              ),
          withReferenceMapper: (p0) => p0
              .map(
                (e) => (
                  e.readTable<$SyncQueueTable, SyncQueueRow>(table),
                  BaseReferences<_$AppDatabase, $SyncQueueTable, SyncQueueRow>(
                    db,
                    table,
                    e,
                  ),
                ),
              )
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$SyncQueueTableProcessedTableManager =
    ProcessedTableManager<
      _$AppDatabase,
      $SyncQueueTable,
      SyncQueueRow,
      $$SyncQueueTableFilterComposer,
      $$SyncQueueTableOrderingComposer,
      $$SyncQueueTableAnnotationComposer,
      $$SyncQueueTableCreateCompanionBuilder,
      $$SyncQueueTableUpdateCompanionBuilder,
      (
        SyncQueueRow,
        BaseReferences<_$AppDatabase, $SyncQueueTable, SyncQueueRow>,
      ),
      SyncQueueRow,
      PrefetchHooks Function()
    >;

class $AppDatabaseManager {
  final _$AppDatabase _db;
  $AppDatabaseManager(this._db);
  $$LocalSessionsTableTableManager get localSessions =>
      $$LocalSessionsTableTableManager(_db, _db.localSessions);
  $$LocalRoutesTableTableManager get localRoutes =>
      $$LocalRoutesTableTableManager(_db, _db.localRoutes);
  $$LocalOrdersTableTableManager get localOrders =>
      $$LocalOrdersTableTableManager(_db, _db.localOrders);
  $$LocalHazardsTableTableManager get localHazards =>
      $$LocalHazardsTableTableManager(_db, _db.localHazards);
  $$SyncQueueTableTableManager get syncQueue =>
      $$SyncQueueTableTableManager(_db, _db.syncQueue);
}
