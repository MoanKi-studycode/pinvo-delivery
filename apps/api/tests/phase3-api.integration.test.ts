import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  CodSettlementStatus,
  ErrorCode,
  HazardType,
  OrderStatus,
  Role,
  ShippingPayer,
} from '@sme/shared-contracts';
import { buildApp } from '../src/app.js';
import { closeDb, withTenantTx, type TenantUserContext } from '../src/config/db.js';
import { closeRedis, redis } from '../src/config/redis.js';
import { SEED_DEFAULT_PASSWORD, SEED_IDS, SEED_PHONES } from '../src/db/seed-constants.js';
import {
  closePushQueue,
  processPushJob,
  type PushJobPayload,
} from '../src/modules/notifications/push.queue.js';
import type { IGeoAdapter, RouteRequest } from '../src/modules/routing/adapters/geo-adapter.interface.js';
import { HAZARD_FALLBACK_WARNING } from '../src/modules/routing/optimizer/route-planner.js';

const superAdminCtx: TenantUserContext = {
  id: SEED_IDS.superAdmin,
  role: Role.SUPER_ADMIN,
  shopId: null,
};

describe('Phase 3 — Media Presigned URL, Hazards ST_Buffer, Routing ORS Fallback & 2-Way COD', () => {
  let app: FastifyInstance;
  const runSuffix = crypto.randomInt(100000, 999999).toString();
  const enqueuedPushes: PushJobPayload[] = [];
  const createdOrderIds: string[] = [];
  const createdCustomerIds: string[] = [];
  const createdRouteIds: string[] = [];
  const createdHazardIds: string[] = [];
  const createdSettlementIds: string[] = [];

  let ownerAToken: string;
  let shipperA1Token: string;

  // Mock ORS adapter that fails whenever avoid_polygons is supplied (simulating flooded stop),
  // forcing fallback route and hasHazardFallback = true.
  const mockOrsAdapter: IGeoAdapter = {
    name: 'ors',
    calculateRoute: vi.fn(async (req: RouteRequest) => {
      if (req.avoidPolygons && req.avoidPolygons.coordinates.length > 0) {
        throw new Error('ORS 2009: avoid_polygons encloses stop');
      }
      return {
        geometry: 'ors_standard_polyline_v1',
        totalDistanceMeters: 2800,
        totalDurationSeconds: 420,
        legDurationsSeconds: Array<number>(Math.max(1, req.coordinates.length - 1)).fill(210),
        provider: 'ors' as const,
      };
    }),
  };

  beforeAll(async () => {
    await redis.connect();

    app = await buildApp({
      logger: false,
      hazardDeps: {
        enqueuePush: async (payload) => {
          enqueuedPushes.push(payload);
        },
      },
      routingDeps: {
        orsAdapter: mockOrsAdapter,
        fallbackAdapter: mockOrsAdapter,
        enqueuePush: async (payload) => {
          enqueuedPushes.push(payload);
        },
      },
    });
    await app.ready();

    const ownerLogin = await request(app.server)
      .post('/api/v1/auth/login')
      .send({ phone: SEED_PHONES.ownerA, password: SEED_DEFAULT_PASSWORD });
    expect(ownerLogin.status).toBe(200);
    ownerAToken = ownerLogin.body.data.accessToken;

    const shipperLogin = await request(app.server)
      .post('/api/v1/auth/login')
      .send({ phone: SEED_PHONES.shipperA1, password: SEED_DEFAULT_PASSWORD });
    expect(shipperLogin.status).toBe(200);
    shipperA1Token = shipperLogin.body.data.accessToken;
  });

  afterAll(async () => {
    await withTenantTx(superAdminCtx, async (trx) => {
      if (createdSettlementIds.length > 0) {
        await trx('cod_settlements').whereIn('id', createdSettlementIds).del();
      }
      if (createdOrderIds.length > 0) {
        await trx('route_stops').whereIn('order_id', createdOrderIds).del();
        await trx('orders').whereIn('id', createdOrderIds).del();
      }
      if (createdRouteIds.length > 0) {
        await trx('routes').whereIn('id', createdRouteIds).del();
      }
      if (createdCustomerIds.length > 0) {
        await trx('customer_addresses').whereIn('customer_id', createdCustomerIds).del();
        await trx('customers').whereIn('id', createdCustomerIds).del();
      }
      if (createdHazardIds.length > 0) {
        await trx('hazard_zones').whereIn('id', createdHazardIds).del();
      }
    });

    await app.close();
    await closePushQueue();
    await closeRedis();
    await closeDb();
  });

  it('generates real S3/R2 Presigned PUT URLs and enforces strict MIME & 500KB size limits', async () => {
    const podRes = await request(app.server)
      .post('/api/v1/media/presigned-upload')
      .set('Authorization', `Bearer ${shipperA1Token}`)
      .send({
        purpose: 'POD',
        contentType: 'image/webp',
        sizeBytes: 210_000,
      });

    expect(podRes.status).toBe(200);
    expect(podRes.body.data.expiresInSeconds).toBe(300);
    expect(podRes.body.data.objectKey).toMatch(
      new RegExp(`^pod/${SEED_IDS.shops.shopA}/\\d{8}/[0-9a-f-]+\\.webp$`),
    );
    expect(podRes.body.data.uploadUrl).toContain('X-Amz-Signature=');
    expect(podRes.body.data.uploadUrl).toContain('X-Amz-Expires=300');

    const hazardRes = await request(app.server)
      .post('/api/v1/media/presigned-upload')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        purpose: 'HAZARD',
        contentType: 'image/jpeg',
        sizeBytes: 120_000,
      });
    expect(hazardRes.status).toBe(200);
    expect(hazardRes.body.data.objectKey).toMatch(
      new RegExp(`^hazard/${SEED_IDS.shops.shopA}/\\d{8}/[0-9a-f-]+\\.jpg$`),
    );

    // Reject unsupported MIME type
    const badMime = await request(app.server)
      .post('/api/v1/media/presigned-upload')
      .set('Authorization', `Bearer ${shipperA1Token}`)
      .send({
        purpose: 'POD',
        contentType: 'image/png',
        sizeBytes: 100_000,
      });
    expect(badMime.status).toBe(400);
    expect(badMime.body.error.code).toBe(ErrorCode.INVALID_MEDIA_TYPE);

    // Reject oversized file (> 500KB)
    const tooLarge = await request(app.server)
      .post('/api/v1/media/presigned-upload')
      .set('Authorization', `Bearer ${shipperA1Token}`)
      .send({
        purpose: 'POD',
        contentType: 'image/webp',
        sizeBytes: 600_000,
      });
    expect(tooLarge.status).toBe(400);
    expect(tooLarge.body.error.code).toBe(ErrorCode.MEDIA_TOO_LARGE);
  });

  it('creates PostGIS ST_Buffer hazard polygon, respects active TTL, dismisses with audit_logs, and enqueues FCM alert (UC-07)', async () => {
    const createRes = await request(app.server)
      .post('/api/v1/hazards')
      .set('Authorization', `Bearer ${shipperA1Token}`)
      .send({
        hazardType: HazardType.FLOOD,
        location: { lat: 12.245, lng: 109.192 },
        radiusMeters: 80,
        ttlMinutes: 150,
        photoKey: `hazard/${SEED_IDS.shops.shopA}/flood.webp`,
      });

    expect(createRes.status).toBe(201);
    const hazardId = createRes.body.data.id as string;
    createdHazardIds.push(hazardId);
    expect(createRes.body.data.isActive).toBe(true);
    expect(createRes.body.data.area.type).toBe('Polygon');
    expect(createRes.body.data.area.coordinates[0].length).toBeGreaterThanOrEqual(8);

    // Verify HAZARD_ALERT push job was enqueued and graceful no-op works when FCM not configured
    const hazardPush = enqueuedPushes.find(
      (j) => j.type === 'HAZARD_ALERT' && j.hazardId === hazardId,
    );
    expect(hazardPush).toBeDefined();
    await expect(processPushJob(hazardPush!)).resolves.toEqual({ sent: 0, skipped: true });

    // Insert an expired hazard directly to verify TTL filter in GET /hazards/active
    let expiredHazardId!: string;
    await withTenantTx(
      { id: SEED_IDS.owners.ownerA, role: Role.SHOP_OWNER, shopId: SEED_IDS.shops.shopA },
      async (trx) => {
        const [exp] = await trx('hazard_zones')
          .insert({
            shop_id: SEED_IDS.shops.shopA,
            reported_by: SEED_IDS.shippers.shipperA1,
            hazard_type: HazardType.TRAFFIC,
            center_point: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
              109.19,
              12.25,
            ]),
            area: trx.raw('ST_Buffer(ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, 80, 8)', [
              109.19,
              12.25,
            ]),
            is_active: true,
            expires_at: trx.raw("NOW() - INTERVAL '10 minutes'"),
          })
          .returning('id');
        expiredHazardId = exp.id;
        createdHazardIds.push(expiredHazardId);
      },
    );

    const activeRes = await request(app.server)
      .get('/api/v1/hazards/active')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(activeRes.status).toBe(200);
    const activeIds = (activeRes.body.data as Array<{ id: string }>).map((h) => h.id);
    expect(activeIds).toContain(hazardId);
    expect(activeIds).not.toContain(expiredHazardId);

    // Dismiss hazard as SHOP_OWNER -> audit_logs entry + excluded from active list
    const dismissRes = await request(app.server)
      .patch(`/api/v1/hazards/${hazardId}/dismiss`)
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(dismissRes.status).toBe(200);
    expect(dismissRes.body.data.isActive).toBe(false);
    expect(dismissRes.body.data.dismissedAt).toBeTruthy();

    const afterDismiss = await request(app.server)
      .get('/api/v1/hazards/active')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect((afterDismiss.body.data as Array<{ id: string }>).map((h) => h.id)).not.toContain(
      hazardId,
    );

    await withTenantTx(superAdminCtx, async (trx) => {
      const audit = await trx('audit_logs')
        .where({ entity_id: hazardId, action: 'HAZARD_DISMISSED' })
        .first();
      expect(audit).toBeDefined();
    });
  });

  it('auto-assigns routes with ORS hazard fallback, increments trip_sequence per day, exposes my-active, and settles 2-way COD with audit log (UC-04 & UC-08)', async () => {
    const tripDate = '2026-12-15';

    // Report an active flood zone so auto-assign triggers ORS avoid_polygons -> fallback
    const activeFloodRes = await request(app.server)
      .post('/api/v1/hazards')
      .set('Authorization', `Bearer ${shipperA1Token}`)
      .send({
        hazardType: HazardType.FLOOD,
        location: { lat: 12.244, lng: 109.193 },
      });
    expect(activeFloodRes.status).toBe(201);
    createdHazardIds.push(activeFloodRes.body.data.id as string);

    // Create 4 orders for Shop A with distinct COD & shipping_payer combinations
    const orderSpecs = [
      {
        phone: `0981${runSuffix}`,
        lat: 12.241,
        lng: 109.196,
        codAmount: 150_000,
        shippingFee: 20_000,
        shippingPayer: ShippingPayer.RECEIVER,
      },
      {
        phone: `0982${runSuffix}`,
        lat: 12.243,
        lng: 109.195,
        codAmount: 250_000,
        shippingFee: 30_000,
        shippingPayer: ShippingPayer.SENDER,
      },
      {
        phone: `0983${runSuffix}`,
        lat: 12.265,
        lng: 109.191,
        codAmount: 100_000,
        shippingFee: 15_000,
        shippingPayer: ShippingPayer.RECEIVER,
      },
      {
        phone: `0984${runSuffix}`,
        lat: 12.268,
        lng: 109.189,
        codAmount: 200_000,
        shippingFee: 25_000,
        shippingPayer: ShippingPayer.RECEIVER,
      },
    ];

    const batchOrderIds: string[] = [];
    for (let i = 0; i < orderSpecs.length; i += 1) {
      const spec = orderSpecs[i]!;
      const res = await request(app.server)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('Idempotency-Key', `p3-ord-${runSuffix}-${i}`)
        .send({
          customerPhone: spec.phone,
          customerName: `Khách P3 #${i + 1}`,
          addressText: `Địa chỉ test #${i + 1}, Nha Trang`,
          location: { lat: spec.lat, lng: spec.lng },
          codAmount: spec.codAmount,
          shippingFee: spec.shippingFee,
          shippingPayer: spec.shippingPayer,
        });
      expect(res.status).toBe(201);
      batchOrderIds.push(res.body.data.id as string);
      createdOrderIds.push(res.body.data.id as string);
      createdCustomerIds.push(res.body.data.customerId as string);
    }

    // 1st auto-assign on tripDate across 2 shippers -> balanced [2, 2], tripSequence = 1, hasHazardFallback = true
    const firstAssign = await request(app.server)
      .post('/api/v1/routes/auto-assign')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        tripDate,
        orderIds: batchOrderIds,
        shipperIds: [SEED_IDS.shippers.shipperA1, SEED_IDS.shippers.shipperA2],
      });

    expect(firstAssign.status).toBe(200);
    const routes = firstAssign.body.data.routes as Array<{
      id: string;
      shipperId: string;
      tripSequence: number;
      hasHazardFallback: boolean;
      warning: string | null;
      routeGeometry: string;
      stops: Array<{ orderId: string; stopOrder: number; eta: string }>;
    }>;

    expect(routes).toHaveLength(2);
    for (const r of routes) {
      createdRouteIds.push(r.id);
      expect(r.tripSequence).toBe(1);
      expect(r.stops).toHaveLength(2);
      expect(r.hasHazardFallback).toBe(true);
      expect(r.warning).toBe(HAZARD_FALLBACK_WARNING);
      expect(r.routeGeometry).toBe('ors_standard_polyline_v1');
    }

    const shipperA1Route = routes.find((r) => r.shipperId === SEED_IDS.shippers.shipperA1)!;
    expect(shipperA1Route).toBeDefined();

    // Verify Push FCM ROUTE_ASSIGNED jobs were enqueued
    const routePushes = enqueuedPushes.filter(
      (j) => j.type === 'ROUTE_ASSIGNED' && j.routeId === shipperA1Route.id,
    );
    expect(routePushes).toHaveLength(1);

    // 2nd auto-assign on SAME tripDate for Shipper A1 -> tripSequence automatically increments to 2!
    const extraOrderRes = await request(app.server)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('Idempotency-Key', `p3-trip2-${runSuffix}`)
      .send({
        customerPhone: `0985${runSuffix}`,
        customerName: 'Khách Chuyến 2',
        addressText: '99 Lý Tự Trọng, Nha Trang',
        location: { lat: 12.246, lng: 109.194 },
        codAmount: 90_000,
        shippingFee: 15_000,
        shippingPayer: ShippingPayer.RECEIVER,
      });
    expect(extraOrderRes.status).toBe(201);
    const extraOrderId = extraOrderRes.body.data.id as string;
    createdOrderIds.push(extraOrderId);
    createdCustomerIds.push(extraOrderRes.body.data.customerId as string);

    const secondAssign = await request(app.server)
      .post('/api/v1/routes/auto-assign')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        tripDate,
        orderIds: [extraOrderId],
        shipperIds: [SEED_IDS.shippers.shipperA1],
      });
    expect(secondAssign.status).toBe(200);
    const secondRoute = secondAssign.body.data.routes[0];
    createdRouteIds.push(secondRoute.id as string);
    expect(secondRoute.tripSequence).toBe(2);

    // GET /api/v1/routes/my-active returns Shipper A1's newest active trip with stops & fallback banner
    const myActiveRes = await request(app.server)
      .get('/api/v1/routes/my-active')
      .set('Authorization', `Bearer ${shipperA1Token}`);
    expect(myActiveRes.status).toBe(200);
    expect(myActiveRes.body.data.id).toBe(secondRoute.id);
    expect(myActiveRes.body.data.hasHazardFallback).toBe(true);
    expect(myActiveRes.body.data.warning).toBe(HAZARD_FALLBACK_WARNING);
    expect(myActiveRes.body.data.stops).toHaveLength(1);

    // --- 2-Way COD Settlement on shipperA1Route (2 assigned orders + 1 FAILED order attached) ---
    // Force exact COD values on shipperA1Route's 2 stops so test is independent of cluster assignment:
    const [stop1OrderId, stop2OrderId] = shipperA1Route.stops.map((s) => s.orderId) as [
      string,
      string,
    ];

    // Update stop1 (RECEIVER pays ship) & stop2 (SENDER pays ship) to DELIVERED
    await withTenantTx(superAdminCtx, async (trx) => {
      await trx('orders').where({ id: stop1OrderId }).update({
        cod_amount: 150_000,
        shipping_fee: 20_000,
        shipping_payer: ShippingPayer.RECEIVER,
      });
      await trx('orders').where({ id: stop2OrderId }).update({
        cod_amount: 250_000,
        shipping_fee: 30_000,
        shipping_payer: ShippingPayer.SENDER,
      });
    });

    const del1 = await request(app.server)
      .patch(`/api/v1/orders/${stop1OrderId}/status`)
      .set('Authorization', `Bearer ${shipperA1Token}`)
      .send({ status: OrderStatus.DELIVERED, podPhotoKey: 'pod/shopA/cod1.webp' });
    expect(del1.status).toBe(200);

    const del2 = await request(app.server)
      .patch(`/api/v1/orders/${stop2OrderId}/status`)
      .set('Authorization', `Bearer ${shipperA1Token}`)
      .send({ status: OrderStatus.DELIVERED, podPhotoKey: 'pod/shopA/cod2.webp' });
    expect(del2.status).toBe(200);

    // Shipper submits COD settlement for shipperA1Route
    const submitCodRes = await request(app.server)
      .post('/api/v1/cod/settlements/submit')
      .set('Authorization', `Bearer ${shipperA1Token}`)
      .send({ routeId: shipperA1Route.id, note: 'Nộp đủ tiền mặt cuối ca' });

    expect(submitCodRes.status).toBe(201);
    const settlementId = submitCodRes.body.data.id as string;
    createdSettlementIds.push(settlementId);
    expect(submitCodRes.body.data.totalCodGoods).toBe(400_000); // 150k + 250k
    expect(submitCodRes.body.data.totalShippingCollected).toBe(20_000); // Only RECEIVER-paid!
    expect(submitCodRes.body.data.status).toBe(CodSettlementStatus.SHIPPER_SUBMITTED);

    // Shop Owner confirms COD settlement -> SHOP_CONFIRMED + audit_logs
    const confirmCodRes = await request(app.server)
      .post(`/api/v1/cod/settlements/${settlementId}/confirm`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ note: 'Đã kiểm đủ 420.000đ' });

    expect(confirmCodRes.status).toBe(200);
    expect(confirmCodRes.body.data.status).toBe(CodSettlementStatus.SHOP_CONFIRMED);
    expect(confirmCodRes.body.data.confirmedBy).toBe(SEED_IDS.owners.ownerA);
    expect(confirmCodRes.body.data.confirmedAt).toBeTruthy();

    // Confirming twice returns 409 CONFLICT
    const doubleConfirmRes = await request(app.server)
      .post(`/api/v1/cod/settlements/${settlementId}/confirm`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({});
    expect(doubleConfirmRes.status).toBe(409);

    await withTenantTx(superAdminCtx, async (trx) => {
      const audit = await trx('audit_logs')
        .where({ entity_id: settlementId, action: 'COD_SETTLEMENT_CONFIRMED' })
        .first();
      expect(audit).toBeDefined();
    });
  });
});
