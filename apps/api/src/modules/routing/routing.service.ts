import {
  ErrorCode,
  OrderStatus,
  Role,
  RouteStatus,
  type LatLng,
  type ShippingPayer,
} from '@sme/shared-contracts';
import { AppError } from '../../common/errors.js';
import { withTenantTx, type TenantUserContext } from '../../config/db.js';
import { env } from '../../config/env.js';
import { enqueuePushJob, type PushJobEnqueuer } from '../notifications/push.queue.js';
import type { GeoJsonPolygon, IGeoAdapter } from './adapters/geo-adapter.interface.js';
import { GoongAdapter } from './adapters/goong.adapter.js';
import { OrsAdapter } from './adapters/ors.adapter.js';
import { VietmapAdapter } from './adapters/vietmap.adapter.js';
import { balancedKMeansCluster } from './optimizer/balanced-kmeans.js';
import { buildAvoidMultiPolygon } from './optimizer/geo-math.js';
import {
  HAZARD_FALLBACK_WARNING,
  planRouteWithHazardFallback,
} from './optimizer/route-planner.js';
import { optimizeStopSequence } from './optimizer/two-opt-tw.js';
import type { AutoAssignRoutesBody } from './routing.schema.js';

export interface RoutingServiceDeps {
  orsAdapter?: IGeoAdapter;
  fallbackAdapter?: IGeoAdapter;
  enqueuePush?: PushJobEnqueuer;
}

export interface AutoAssignedStopDto {
  orderId: string;
  stopOrder: number;
  eta: string;
}

export interface AutoAssignedRouteDto {
  id: string;
  shipperId: string;
  tripDate: string;
  tripSequence: number;
  status: RouteStatus;
  hasHazardFallback: boolean;
  warning: string | null;
  routeGeometry: string;
  totalDistanceMeters: number;
  stops: AutoAssignedStopDto[];
}

export interface ActiveRouteStopDto {
  id: string;
  orderId: string;
  stopOrder: number;
  eta: string | null;
  arrivedAt: string | null;
  status: OrderStatus;
  codAmount: number;
  shippingFee: number;
  shippingPayer: ShippingPayer;
  customerPhone: string;
  customerName: string | null;
  deliveryAddressText: string;
  deliveryLocation: LatLng;
  deliveryNote: string | null;
  timeWindowStart: string | null;
  timeWindowEnd: string | null;
}

export interface ActiveRouteDto {
  id: string;
  shipperId: string;
  tripDate: string;
  tripSequence: number;
  status: RouteStatus;
  hasHazardFallback: boolean;
  warning: string | null;
  routeGeometry: string | null;
  totalDistanceMeters: number;
  startedAt: string | null;
  stops: ActiveRouteStopDto[];
}

interface OrderToRouteRow {
  id: string;
  status: OrderStatus;
  lat: number;
  lng: number;
  time_window_start: Date | null;
  time_window_end: Date | null;
}

const SERVICE_SECONDS_PER_STOP = 300;

function formatDateOnly(value: Date | string): string {
  if (typeof value === 'string') return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

function getDefaultFallbackAdapter(): IGeoAdapter {
  return env.GEO_PRIMARY_PROVIDER === 'vietmap' ? new VietmapAdapter() : new GoongAdapter();
}

export async function autoAssignRoutes(
  user: TenantUserContext,
  input: AutoAssignRoutesBody,
  deps: RoutingServiceDeps = {},
): Promise<{ routes: AutoAssignedRouteDto[] }> {
  const shopId = user.shopId!;
  const uniqueOrderIds = Array.from(new Set(input.orderIds));
  const uniqueShipperIds = Array.from(new Set(input.shipperIds));

  const primaryHazardAdapter = deps.orsAdapter ?? new OrsAdapter();
  const fallbackAdapter = deps.fallbackAdapter ?? getDefaultFallbackAdapter();
  const enqueuePush = deps.enqueuePush ?? enqueuePushJob;

  // Step 1: Load shop depot, orders, shippers, and active hazard polygons inside RLS transaction
  const loaded = await withTenantTx(user, async (trx) => {
    const shop = await trx('shops')
      .where({ id: shopId })
      .select<{ lat: number | null; lng: number | null } | undefined>(
        trx.raw('ST_Y(depot_location::geometry) AS lat'),
        trx.raw('ST_X(depot_location::geometry) AS lng'),
      )
      .first();

    const orders = (await trx('orders')
      .whereIn('id', uniqueOrderIds)
      .select(
        'id',
        'status',
        trx.raw('ST_Y(delivery_location::geometry) AS lat'),
        trx.raw('ST_X(delivery_location::geometry) AS lng'),
        'time_window_start',
        'time_window_end',
      )) as OrderToRouteRow[];

    if (orders.length !== uniqueOrderIds.length) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'One or more orders were not found');
    }

    const nonAssignable = orders.find(
      (o) => o.status !== OrderStatus.CREATED && o.status !== OrderStatus.ASSIGNED,
    );
    if (nonAssignable) {
      throw new AppError(
        409,
        ErrorCode.INVALID_ORDER_TRANSITION,
        `Order ${nonAssignable.id} cannot be assigned from status ${nonAssignable.status}`,
      );
    }

    const shippers = await trx('users')
      .whereIn('id', uniqueShipperIds)
      .andWhere({ role: Role.SHIPPER, is_active: true })
      .select<{ id: string; fcm_token: string | null }[]>('id', 'fcm_token');

    if (shippers.length !== uniqueShipperIds.length) {
      throw new AppError(
        400,
        ErrorCode.BAD_REQUEST,
        'One or more selected shippers do not exist or are inactive',
      );
    }

    const hazardRows = await trx('hazard_zones')
      .where('is_active', true)
      .andWhere('expires_at', '>', trx.fn.now())
      .select<{ area_geojson: string | GeoJsonPolygon }[]>(
        trx.raw('ST_AsGeoJSON(area) AS area_geojson'),
      );

    const hazardPolygons: GeoJsonPolygon[] = hazardRows.map((row) =>
      typeof row.area_geojson === 'string'
        ? (JSON.parse(row.area_geojson) as GeoJsonPolygon)
        : row.area_geojson,
    );

    const depot: LatLng =
      shop && shop.lat !== null && shop.lng !== null
        ? { lat: Number(shop.lat), lng: Number(shop.lng) }
        : { lat: Number(orders[0]!.lat), lng: Number(orders[0]!.lng) };

    return {
      depot,
      orders: orders.map((o) => ({
        id: o.id,
        location: { lat: Number(o.lat), lng: Number(o.lng) },
        timeWindowStart: o.time_window_start,
        timeWindowEnd: o.time_window_end,
      })),
      shippers: uniqueShipperIds.map((id) => shippers.find((s) => s.id === id)!),
      avoidPolygons: buildAvoidMultiPolygon(hazardPolygons),
    };
  });

  // Step 2: Cluster orders evenly across shippers + optimize stop sequence + compute ORS routes
  // (Performed outside DB transaction so external HTTP calls never hold PostgreSQL locks!)
  const clusters = balancedKMeansCluster(loaded.orders, loaded.shippers.length);
  const departureTime = new Date();

  const plannedPerShipper = await Promise.all(
    clusters.map(async (clusterOrders, idx) => {
      const shipper = loaded.shippers[idx]!;
      const orderedStops = optimizeStopSequence(loaded.depot, clusterOrders, departureTime);
      const waypoints: LatLng[] = [loaded.depot, ...orderedStops.map((o) => o.location)];

      const planned = await planRouteWithHazardFallback({
        coordinates: waypoints,
        avoidPolygons: loaded.avoidPolygons,
        primaryHazardAdapter,
        fallbackAdapter,
      });

      // Calculate cumulative ETAs for each stop
      let cursorMs = departureTime.getTime();
      const stopsWithEta = orderedStops.map((order, stopIdx) => {
        const legSecs = planned.route.legDurationsSeconds[stopIdx] ?? 300;
        cursorMs += legSecs * 1000;
        const eta = new Date(cursorMs);
        cursorMs += SERVICE_SECONDS_PER_STOP * 1000;
        return {
          orderId: order.id,
          stopOrder: stopIdx + 1,
          eta,
        };
      });

      return {
        shipper,
        planned,
        stopsWithEta,
      };
    }),
  );

  // Step 3: Persist routes, route_stops, and order assignments atomically inside RLS transaction
  const createdRoutes = await withTenantTx(user, async (trx) => {
    const results: AutoAssignedRouteDto[] = [];

    for (const item of plannedPerShipper) {
      const maxSeqRow = await trx('routes')
        .where({
          shipper_id: item.shipper.id,
          trip_date: input.tripDate,
        })
        .max<{ max_seq: number | null }>('trip_sequence as max_seq')
        .first();

      const nextSequence = Number(maxSeqRow?.max_seq ?? 0) + 1;

      const [insertedRoute] = await trx('routes')
        .insert({
          shop_id: shopId,
          shipper_id: item.shipper.id,
          trip_date: input.tripDate,
          trip_sequence: nextSequence,
          status: RouteStatus.PLANNED,
          route_geometry: item.planned.route.geometry,
          has_hazard_fallback: item.planned.hasHazardFallback,
          total_distance_m: item.planned.route.totalDistanceMeters,
        })
        .returning<{ id: string }[]>('id');

      const routeId = insertedRoute!.id;
      const stopOrderIds = item.stopsWithEta.map((s) => s.orderId);

      // Clean any previous route_stops if an already-ASSIGNED order is being re-routed
      await trx('route_stops').whereIn('order_id', stopOrderIds).del();

      await trx('route_stops').insert(
        item.stopsWithEta.map((s) => ({
          shop_id: shopId,
          route_id: routeId,
          order_id: s.orderId,
          stop_order: s.stopOrder,
          eta: s.eta,
        })),
      );

      await trx('orders').whereIn('id', stopOrderIds).update({
        status: OrderStatus.ASSIGNED,
        assigned_shipper_id: item.shipper.id,
        route_id: routeId,
        updated_at: trx.fn.now(),
      });

      results.push({
        id: routeId,
        shipperId: item.shipper.id,
        tripDate: input.tripDate,
        tripSequence: nextSequence,
        status: RouteStatus.PLANNED,
        hasHazardFallback: item.planned.hasHazardFallback,
        warning: item.planned.warning,
        routeGeometry: item.planned.route.geometry,
        totalDistanceMeters: item.planned.route.totalDistanceMeters,
        stops: item.stopsWithEta.map((s) => ({
          orderId: s.orderId,
          stopOrder: s.stopOrder,
          eta: s.eta.toISOString(),
        })),
      });
    }

    return results;
  });

  // Step 4: Enqueue BullMQ FCM Push jobs for every assigned shipper
  for (let i = 0; i < createdRoutes.length; i += 1) {
    const routeDto = createdRoutes[i]!;
    const shipper = plannedPerShipper[i]!.shipper;
    await enqueuePush({
      type: 'ROUTE_ASSIGNED',
      shopId,
      shipperId: routeDto.shipperId,
      routeId: routeDto.id,
      stopCount: routeDto.stops.length,
      hasHazardFallback: routeDto.hasHazardFallback,
      tokens: shipper.fcm_token ? [shipper.fcm_token] : [],
    });
  }

  return { routes: createdRoutes };
}

export async function getMyActiveRoute(user: TenantUserContext): Promise<ActiveRouteDto | null> {
  const shipperId = user.id!;

  return withTenantTx(user, async (trx) => {
    const route = await trx('routes')
      .where({ shipper_id: shipperId })
      .whereIn('status', [RouteStatus.IN_PROGRESS, RouteStatus.PLANNED])
      .orderByRaw("CASE WHEN status = 'IN_PROGRESS' THEN 0 ELSE 1 END")
      .orderBy('trip_date', 'desc')
      .orderBy('trip_sequence', 'desc')
      .orderBy('created_at', 'desc')
      .first<{
        id: string;
        shipper_id: string;
        trip_date: Date | string;
        trip_sequence: number;
        status: RouteStatus;
        has_hazard_fallback: boolean;
        route_geometry: string | null;
        total_distance_m: number;
        started_at: Date | null;
      }>();

    if (!route) return null;

    const stopRows = (await trx('route_stops as rs')
      .join('orders as o', 'rs.order_id', 'o.id')
      .join('customers as c', 'o.customer_id', 'c.id')
      .where('rs.route_id', route.id)
      .select(
        'rs.id',
        'rs.order_id',
        'rs.stop_order',
        'rs.eta',
        'rs.arrived_at',
        'o.status',
        'o.cod_amount',
        'o.shipping_fee',
        'o.shipping_payer',
        'o.delivery_address_text',
        trx.raw('ST_Y(o.delivery_location::geometry) AS lat'),
        trx.raw('ST_X(o.delivery_location::geometry) AS lng'),
        'o.delivery_note',
        'o.time_window_start',
        'o.time_window_end',
        'c.phone as customer_phone',
        'c.full_name as customer_name',
      )
      .orderBy('rs.stop_order', 'asc')) as Array<{
      id: string;
      order_id: string;
      stop_order: number;
      eta: Date | null;
      arrived_at: Date | null;
      status: OrderStatus;
      cod_amount: number;
      shipping_fee: number;
      shipping_payer: ShippingPayer;
      delivery_address_text: string;
      lat: number;
      lng: number;
      delivery_note: string | null;
      time_window_start: Date | null;
      time_window_end: Date | null;
      customer_phone: string;
      customer_name: string | null;
    }>;

    return {
      id: route.id,
      shipperId: route.shipper_id,
      tripDate: formatDateOnly(route.trip_date),
      tripSequence: route.trip_sequence,
      status: route.status,
      hasHazardFallback: route.has_hazard_fallback,
      warning: route.has_hazard_fallback ? HAZARD_FALLBACK_WARNING : null,
      routeGeometry: route.route_geometry,
      totalDistanceMeters: route.total_distance_m,
      startedAt: route.started_at ? new Date(route.started_at).toISOString() : null,
      stops: stopRows.map((row) => ({
        id: row.id,
        orderId: row.order_id,
        stopOrder: row.stop_order,
        eta: row.eta ? new Date(row.eta).toISOString() : null,
        arrivedAt: row.arrived_at ? new Date(row.arrived_at).toISOString() : null,
        status: row.status,
        codAmount: Number(row.cod_amount),
        shippingFee: Number(row.shipping_fee),
        shippingPayer: row.shipping_payer,
        customerPhone: row.customer_phone,
        customerName: row.customer_name,
        deliveryAddressText: row.delivery_address_text,
        deliveryLocation: { lat: Number(row.lat), lng: Number(row.lng) },
        deliveryNote: row.delivery_note,
        timeWindowStart: row.time_window_start ? new Date(row.time_window_start).toISOString() : null,
        timeWindowEnd: row.time_window_end ? new Date(row.time_window_end).toISOString() : null,
      })),
    };
  });
}
