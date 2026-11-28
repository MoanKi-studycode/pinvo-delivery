import 'dart:convert';
import 'dart:io';

import 'package:drift/drift.dart';
import 'package:drift/native.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import '../models/domain_models.dart';

part 'app_database.g.dart';

@DataClassName('LocalSessionRow')
class LocalSessions extends Table {
  @override
  String get tableName => 'local_sessions';

  TextColumn get id => text()();
  TextColumn get userId => text()();
  TextColumn get role => text()();
  TextColumn get shopId => text().nullable()();
  TextColumn get fullName => text()();
  TextColumn get accessToken => text()();
  TextColumn get refreshToken => text()();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('LocalRouteRow')
class LocalRoutes extends Table {
  @override
  String get tableName => 'local_routes';

  TextColumn get id => text()();
  TextColumn get shipperId => text()();
  TextColumn get tripDate => text()();
  IntColumn get tripSequence => integer()();
  TextColumn get status => text()();
  BoolColumn get hasHazardFallback =>
      boolean().withDefault(const Constant(false))();
  TextColumn get warning => text().nullable()();
  TextColumn get routeGeometry => text().nullable()();
  IntColumn get totalDistanceMeters =>
      integer().withDefault(const Constant(0))();
  DateTimeColumn get cachedAt => dateTime().withDefault(currentDateAndTime)();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('LocalOrderRow')
class LocalOrders extends Table {
  @override
  String get tableName => 'local_orders';

  TextColumn get id => text()();
  TextColumn get routeId => text().nullable()();
  IntColumn get stopOrder => integer().nullable()();
  TextColumn get status => text()();
  TextColumn get customerPhone => text()();
  TextColumn get customerName => text().nullable()();
  TextColumn get deliveryAddressText => text()();
  RealColumn get lat => real().nullable()();
  RealColumn get lng => real().nullable()();
  IntColumn get codAmount => integer().withDefault(const Constant(0))();
  IntColumn get shippingFee => integer().withDefault(const Constant(0))();
  TextColumn get shippingPayer =>
      text().withDefault(const Constant('RECEIVER'))();
  TextColumn get deliveryNote => text().nullable()();
  TextColumn get eta => text().nullable()();
  TextColumn get podPhotoKey => text().nullable()();
  BoolColumn get syncConflictFlag =>
      boolean().withDefault(const Constant(false))();
  DateTimeColumn get updatedAt => dateTime().withDefault(currentDateAndTime)();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('LocalHazardRow')
class LocalHazards extends Table {
  @override
  String get tableName => 'local_hazards';

  TextColumn get id => text()();
  TextColumn get hazardType => text()();
  RealColumn get centerLat => real()();
  RealColumn get centerLng => real()();
  TextColumn get areaGeoJson => text()();
  BoolColumn get isActive => boolean().withDefault(const Constant(true))();
  TextColumn get expiresAt => text()();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('SyncQueueRow')
class SyncQueue extends Table {
  @override
  String get tableName => 'sync_queue';

  IntColumn get id => integer().autoIncrement()();
  TextColumn get idempotencyKey => text().unique()();
  TextColumn get orderId => text()();
  TextColumn get action => text()(); // PICKED_UP | DELIVERED | FAILED
  TextColumn get localPhotoPath => text().nullable()();
  TextColumn get uploadedPhotoKey => text().nullable()();
  TextColumn get failReason => text().nullable()();
  RealColumn get verifiedLat => real().nullable()();
  RealColumn get verifiedLng => real().nullable()();
  BoolColumn get updateCustomerCoord =>
      boolean().withDefault(const Constant(false))();
  TextColumn get clientTimestamp => text()();
  IntColumn get retryCount => integer().withDefault(const Constant(0))();
  TextColumn get status => text().withDefault(const Constant('PENDING'))();
  DateTimeColumn get createdAt => dateTime().withDefault(currentDateAndTime)();
}

@DriftDatabase(
  tables: [
    LocalSessions,
    LocalRoutes,
    LocalOrders,
    LocalHazards,
    SyncQueue,
  ],
)
class AppDatabase extends _$AppDatabase {
  AppDatabase([QueryExecutor? executor]) : super(executor ?? _openConnection());

  @override
  int get schemaVersion => 1;

  // --- Session Storage ---
  Future<LocalSessionRow?> getCurrentSession() {
    return (select(localSessions)..where((t) => t.id.equals('current')))
        .getSingleOrNull();
  }

  Future<void> saveSession({
    required AuthUser user,
    required String accessToken,
    required String refreshToken,
  }) async {
    await into(localSessions).insertOnConflictUpdate(
      LocalSessionsCompanion.insert(
        id: 'current',
        userId: user.id,
        role: user.role,
        shopId: Value(user.shopId),
        fullName: user.fullName,
        accessToken: accessToken,
        refreshToken: refreshToken,
      ),
    );
  }

  Future<void> updateTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    await (update(localSessions)..where((t) => t.id.equals('current'))).write(
      LocalSessionsCompanion(
        accessToken: Value(accessToken),
        refreshToken: Value(refreshToken),
      ),
    );
  }

  // --- Offline Route & Orders Cache ---
  Future<void> cacheActiveRoute(ActiveRouteModel route) async {
    await transaction(() async {
      await delete(localRoutes).go();
      await delete(localOrders).go();

      await into(localRoutes).insertOnConflictUpdate(
        LocalRoutesCompanion.insert(
          id: route.id,
          shipperId: route.shipperId,
          tripDate: route.tripDate,
          tripSequence: route.tripSequence,
          status: route.status,
          hasHazardFallback: Value(route.hasHazardFallback),
          warning: Value(route.warning),
          routeGeometry: Value(route.routeGeometry),
          totalDistanceMeters: Value(route.totalDistanceMeters),
          cachedAt: Value(DateTime.now().toUtc()),
        ),
      );

      for (final stop in route.stops) {
        await into(localOrders).insertOnConflictUpdate(
          LocalOrdersCompanion.insert(
            id: stop.id,
            routeId: Value(route.id),
            stopOrder: Value(stop.stopOrder),
            status: stop.status,
            customerPhone: stop.customerPhone,
            customerName: Value(stop.customerName),
            deliveryAddressText: stop.deliveryAddressText,
            lat: Value(stop.deliveryLocation?.lat),
            lng: Value(stop.deliveryLocation?.lng),
            codAmount: Value(stop.codAmount),
            shippingFee: Value(stop.shippingFee),
            shippingPayer: Value(stop.shippingPayer),
            deliveryNote: Value(stop.deliveryNote),
            eta: Value(stop.eta),
            syncConflictFlag: Value(stop.syncConflictFlag),
            updatedAt: Value(DateTime.now().toUtc()),
          ),
        );
      }
    });
  }

  Future<ActiveRouteModel?> getCachedActiveRoute() async {
    final routeRow = await select(localRoutes).getSingleOrNull();
    if (routeRow == null) return null;

    final orderRows = await (select(localOrders)
          ..where((t) => t.routeId.equals(routeRow.id))
          ..orderBy([(t) => OrderingTerm.asc(t.stopOrder)]))
        .get();

    return ActiveRouteModel(
      id: routeRow.id,
      shipperId: routeRow.shipperId,
      tripDate: routeRow.tripDate,
      tripSequence: routeRow.tripSequence,
      status: routeRow.status,
      hasHazardFallback: routeRow.hasHazardFallback,
      warning: routeRow.warning,
      routeGeometry: routeRow.routeGeometry,
      totalDistanceMeters: routeRow.totalDistanceMeters,
      stops: orderRows
          .map(
            (row) => OrderItem(
              id: row.id,
              customerPhone: row.customerPhone,
              customerName: row.customerName,
              status: row.status,
              codAmount: row.codAmount,
              shippingFee: row.shippingFee,
              shippingPayer: row.shippingPayer,
              deliveryAddressText: row.deliveryAddressText,
              deliveryLocation: (row.lat != null && row.lng != null)
                  ? LatLngPoint(lat: row.lat!, lng: row.lng!)
                  : null,
              deliveryNote: row.deliveryNote,
              assignedShipperId: routeRow.shipperId,
              routeId: routeRow.id,
              stopOrder: row.stopOrder,
              eta: row.eta,
              syncConflictFlag: row.syncConflictFlag,
            ),
          )
          .toList(),
    );
  }

  Future<void> updateLocalOrderStatus({
    required String orderId,
    required String status,
    String? podPhotoKey,
  }) async {
    await (update(localOrders)..where((t) => t.id.equals(orderId))).write(
      LocalOrdersCompanion(
        status: Value(status),
        podPhotoKey:
            podPhotoKey != null ? Value(podPhotoKey) : const Value.absent(),
        updatedAt: Value(DateTime.now().toUtc()),
      ),
    );
  }

  // --- Offline Hazards Cache ---
  Future<void> cacheHazards(List<HazardZoneModel> hazards) async {
    await transaction(() async {
      await delete(localHazards).go();
      for (final h in hazards) {
        await into(localHazards).insertOnConflictUpdate(
          LocalHazardsCompanion.insert(
            id: h.id,
            hazardType: h.hazardType,
            centerLat: h.centerPoint.lat,
            centerLng: h.centerPoint.lng,
            areaGeoJson: jsonEncode(h.areaGeoJson),
            isActive: Value(h.isActive),
            expiresAt: h.expiresAt,
          ),
        );
      }
    });
  }

  // --- Sync Queue ---
  Future<int> enqueueSyncEvent(SyncQueueCompanion entry) {
    return into(syncQueue).insert(entry);
  }

  Future<List<SyncQueueRow>> getPendingSyncEvents() {
    return (select(syncQueue)
          ..where((t) => t.status.isIn(['PENDING', 'FAILED']))
          ..orderBy([(t) => OrderingTerm.asc(t.id)]))
        .get();
  }

  Future<void> markSyncPhotoUploaded(int queueId, String objectKey) async {
    await (update(syncQueue)..where((t) => t.id.equals(queueId))).write(
      SyncQueueCompanion(uploadedPhotoKey: Value(objectKey)),
    );
  }

  Future<void> incrementSyncRetry(int queueId) async {
    final row = await (select(syncQueue)..where((t) => t.id.equals(queueId)))
        .getSingleOrNull();
    if (row == null) return;
    await (update(syncQueue)..where((t) => t.id.equals(queueId))).write(
      SyncQueueCompanion(
        retryCount: Value(row.retryCount + 1),
        status: const Value('FAILED'),
      ),
    );
  }

  Future<void> removeSyncEvent(int queueId) async {
    await (delete(syncQueue)..where((t) => t.id.equals(queueId))).go();
  }

  /// Security wipe executed immediately on `401 TOKEN_REVOKED`, `403 SHOP_SUSPENDED`, or logout.
  /// Atomically clears all local SQLite tables (routes, orders, hazards, sync_queue, session).
  Future<void> wipeAllData() async {
    await transaction(() async {
      await delete(syncQueue).go();
      await delete(localOrders).go();
      await delete(localRoutes).go();
      await delete(localHazards).go();
      await delete(localSessions).go();
    });
  }
}

LazyDatabase _openConnection() {
  return LazyDatabase(() async {
    final dir = await getApplicationDocumentsDirectory();
    final file = File(p.join(dir.path, 'sme_delivery_local.sqlite'));
    return NativeDatabase.createInBackground(file);
  });
}
