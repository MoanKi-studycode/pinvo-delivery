import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  CodSettlementStatus,
  CoordSource,
  ErrorCode,
  HazardType,
  OrderStatus,
  Role,
  RouteStatus,
  ShippingPayer,
} from '@sme/shared-contracts';
import { buildApp } from '../src/app.js';
import { closeDb, withTenantTx, type TenantUserContext } from '../src/config/db.js';
import { closeRedis, redis, revokedUserKey } from '../src/config/redis.js';
import { SEED_DEFAULT_PASSWORD, SEED_IDS, SEED_PHONES } from '../src/db/seed-constants.js';
import { closePushQueue } from '../src/modules/notifications/push.queue.js';
import type { IGeoAdapter, RouteRequest } from '../src/modules/routing/adapters/geo-adapter.interface.js';
import { HAZARD_FALLBACK_WARNING } from '../src/modules/routing/optimizer/route-planner.js';

const superAdminCtx: TenantUserContext = {
  id: SEED_IDS.superAdmin,
  role: Role.SUPER_ADMIN,
  shopId: null,
};

describe('Phase 6 — End-to-End 5 Core Scenarios', () => {
  let app: FastifyInstance;
  const runSuffix = crypto.randomInt(100000, 999999).toString();

  // Cleanup tracking (audit_logs & audited users remain immutable/append-only)
  const createdOrderIds: string[] = [];
  const createdCustomerIds: string[] = [];
  const createdRouteIds: string[] = [];
  const createdHazardIds: string[] = [];
  const createdSettlementIds: string[] = [];
  const createdRevokedShipperIds: string[] = [];

  let ownerAToken: string;
  let shipperA1Token: string;

  // Toggleable ORS mock so Scenario 2 verifies BOTH successful avoid_polygons AND fallback warning
  let simulateOrsAvoidFailure = false;
  let observedAvoidPolygonsCount = 0;

  const mockOrsAdapter: IGeoAdapter = {
    name: 'ors',
    calculateRoute: vi.fn(async (req: RouteRequest) => {
      if (req.avoidPolygons && req.avoidPolygons.coordinates.length > 0) {
        observedAvoidPolygonsCount += 1;
        if (simulateOrsAvoidFailure) {
          throw new Error('ORS 2009: Route could not avoid flood polygon enclosing delivery point');
        }
        return {
          geometry: 'e2e_ors_avoid_flood_polyline',
          totalDistanceMeters: 3450,
          totalDurationSeconds: 510,
          legDurationsSeconds: Array<number>(Math.max(1, req.coordinates.length - 1)).fill(255),
          provider: 'ors' as const,
        };
      }
      return {
        geometry: 'e2e_ors_standard_fallback_polyline',
        totalDistanceMeters: 2600,
        totalDurationSeconds: 390,
        legDurationsSeconds: Array<number>(Math.max(1, req.coordinates.length - 1)).fill(195),
        provider: 'ors' as const,
      };
    }),
  };

  beforeAll(async () => {
    await redis.connect();

    app = await buildApp({
      logger: false,
      zaloParserDeps: {
        resolveUrl: async (url: string) => {
          if (url.includes('maps.app.goo.gl/e2e-home')) {
            return 'https://www.google.com/maps/place/Home/@12.2300,109.1900,17z/data=!8m2!3d12.2388!4d109.1967';
          }
          if (url.includes('maps.app.goo.gl/e2e-office')) {
            return 'https://www.google.com/maps/place/Office/@12.2300,109.1900,17z/data=!8m2!3d12.2420!4d109.1967';
          }
          return url;
        },
      },
      hazardDeps: {
        enqueuePush: async () => undefined,
      },
      routingDeps: {
        orsAdapter: mockOrsAdapter,
        fallbackAdapter: mockOrsAdapter,
        enqueuePush: async () => undefined,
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
        await trx('order_reassignments').whereIn('order_id', createdOrderIds).del();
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

    for (const sid of createdRevokedShipperIds) {
      await redis.del(revokedUserKey(sid));
    }

    await app.close();
    await closePushQueue();
    await closeRedis();
    await closeDb();
  });

  it('Scenario 1: Zalo Share -> Create Order -> Repeat Customer Coord Cache & >200m Distance Warning', async () => {
    const customerPhone = `0912${runSuffix}`;

    // 1st Zalo share for brand-new customer
    const firstParse = await request(app.server)
      .post('/api/v1/orders/parse-zalo')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        rawText: `Anh Khoa ${customerPhone} 3 bình nước https://maps.app.goo.gl/e2e-home`,
      });
    expect(firstParse.status).toBe(200);
    expect(firstParse.body.data.phone).toBe(customerPhone);
    expect(firstParse.body.data.location).toEqual({ lat: 12.2388, lng: 109.1967 });
    expect(firstParse.body.data.matchedCustomer).toBeNull();

    // Create 1st order -> caches customer & default address in PostGIS
    const createRes = await request(app.server)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('Idempotency-Key', `e2e-s1-${runSuffix}`)
      .send({
        customerPhone,
        customerName: 'Anh Khoa',
        addressLabel: 'Nhà riêng',
        addressText: '12 Lê Thánh Tôn, Nha Trang',
        location: firstParse.body.data.location,
        coordSource: CoordSource.ZALO_LINK,
        codAmount: 120_000,
        shippingFee: 15_000,
        shippingPayer: ShippingPayer.RECEIVER,
      });
    expect(createRes.status).toBe(201);
    createdOrderIds.push(createRes.body.data.id as string);
    createdCustomerIds.push(createRes.body.data.customerId as string);

    // 2nd Zalo share from SAME customer ~355m north -> auto-matches customer & returns distanceWarningMeters > 200
    const secondParse = await request(app.server)
      .post('/api/v1/orders/parse-zalo')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        rawText: `Anh Khoa ${customerPhone} giao công ty https://maps.app.goo.gl/e2e-office`,
      });
    expect(secondParse.status).toBe(200);
    expect(secondParse.body.data.matchedCustomer?.fullName).toBe('Anh Khoa');
    expect(secondParse.body.data.matchedCustomer?.defaultAddress?.location).toEqual({
      lat: 12.2388,
      lng: 109.1967,
    });
    expect(secondParse.body.data.distanceWarningMeters).toBeGreaterThan(200);
  });

  it('Scenario 2: Report Hazard -> Avoid-Polygon Routing -> ORS Fallback Red Warning Banner', async () => {
    const tripDate = '2026-12-20';

    // Report active flood zone
    const hazardRes = await request(app.server)
      .post('/api/v1/hazards')
      .set('Authorization', `Bearer ${shipperA1Token}`)
      .send({
        hazardType: HazardType.FLOOD,
        location: { lat: 12.244, lng: 109.193 },
        radiusMeters: 90,
        ttlMinutes: 150,
      });
    expect(hazardRes.status).toBe(201);
    const hazardId = hazardRes.body.data.id as string;
    createdHazardIds.push(hazardId);

    // Create 2 orders
    const ordIds: string[] = [];
    for (let i = 0; i < 2; i += 1) {
      const res = await request(app.server)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('Idempotency-Key', `e2e-s2-${runSuffix}-${i}`)
        .send({
          customerPhone: `0913${runSuffix.slice(0, 5)}${i}`,
          customerName: `Khách Ngập #${i + 1}`,
          addressText: `Đường 2/4 #${i + 1}`,
          location: { lat: 12.245 + i * 0.004, lng: 109.193 },
          codAmount: 100_000,
          shippingFee: 20_000,
        });
      expect(res.status).toBe(201);
      ordIds.push(res.body.data.id as string);
      createdOrderIds.push(res.body.data.id as string);
      createdCustomerIds.push(res.body.data.customerId as string);
    }

    // 2a: ORS avoids flood polygon cleanly -> hasHazardFallback = false
    simulateOrsAvoidFailure = false;
    observedAvoidPolygonsCount = 0;
    const avoidRes = await request(app.server)
      .post('/api/v1/routes/auto-assign')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        tripDate,
        orderIds: [ordIds[0]!],
        shipperIds: [SEED_IDS.shippers.shipperA1],
      });
    expect(avoidRes.status).toBe(200);
    expect(observedAvoidPolygonsCount).toBeGreaterThanOrEqual(1);
    const avoidedRoute = avoidRes.body.data.routes[0];
    createdRouteIds.push(avoidedRoute.id as string);
    expect(avoidedRoute.hasHazardFallback).toBe(false);
    expect(avoidedRoute.warning).toBeNull();
    expect(avoidedRoute.routeGeometry).toBe('e2e_ors_avoid_flood_polyline');

    // 2b: ORS fails due to enclosed stop -> automatic fallback with red banner warning
    simulateOrsAvoidFailure = true;
    const fallbackRes = await request(app.server)
      .post('/api/v1/routes/auto-assign')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        tripDate,
        orderIds: [ordIds[1]!],
        shipperIds: [SEED_IDS.shippers.shipperA1],
      });
    expect(fallbackRes.status).toBe(200);
    const fallbackRoute = fallbackRes.body.data.routes[0];
    createdRouteIds.push(fallbackRoute.id as string);
    expect(fallbackRoute.tripSequence).toBe(2);
    expect(fallbackRoute.hasHazardFallback).toBe(true);
    expect(fallbackRoute.warning).toBe(HAZARD_FALLBACK_WARNING);

    // Shipper sees fallback warning on GET /routes/my-active
    const myActive = await request(app.server)
      .get('/api/v1/routes/my-active')
      .set('Authorization', `Bearer ${shipperA1Token}`);
    expect(myActive.status).toBe(200);
    expect(myActive.body.data.id).toBe(fallbackRoute.id);
    expect(myActive.body.data.hasHazardFallback).toBe(true);
    expect(myActive.body.data.warning).toBe(HAZARD_FALLBACK_WARNING);
  });

  it('Scenario 3: Mid-Shift Reassign + Offline POD-wins Conflict Resolution', async () => {
    const createRes = await request(app.server)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('Idempotency-Key', `e2e-s3-${runSuffix}`)
      .send({
        customerPhone: `0914${runSuffix}`,
        customerName: 'Khách Hẻm Mất Sóng',
        addressText: 'Hẻm 44 Nguyễn Thiện Thuật',
        location: { lat: 12.2375, lng: 109.1945 },
        codAmount: 180_000,
        shippingFee: 20_000,
      });
    expect(createRes.status).toBe(201);
    const orderId = createRes.body.data.id as string;
    createdOrderIds.push(orderId);
    createdCustomerIds.push(createRes.body.data.customerId as string);

    // Seed active routes for Shipper A1 & Shipper A2, assign order to A1
    const seq = crypto.randomInt(200, 80000);
    await withTenantTx(
      { id: SEED_IDS.owners.ownerA, role: Role.SHOP_OWNER, shopId: SEED_IDS.shops.shopA },
      async (trx) => {
        const [r1] = await trx('routes')
          .insert({
            shop_id: SEED_IDS.shops.shopA,
            shipper_id: SEED_IDS.shippers.shipperA1,
            trip_date: '2026-12-21',
            trip_sequence: seq,
            status: RouteStatus.IN_PROGRESS,
          })
          .returning('id');
        const [r2] = await trx('routes')
          .insert({
            shop_id: SEED_IDS.shops.shopA,
            shipper_id: SEED_IDS.shippers.shipperA2,
            trip_date: '2026-12-21',
            trip_sequence: seq,
            status: RouteStatus.IN_PROGRESS,
          })
          .returning('id');
        createdRouteIds.push(r1.id, r2.id);

        await trx('orders').where({ id: orderId }).update({
          assigned_shipper_id: SEED_IDS.shippers.shipperA1,
          route_id: r1.id,
          status: OrderStatus.PICKED_UP,
        });
        await trx('route_stops').insert({
          shop_id: SEED_IDS.shops.shopA,
          route_id: r1.id,
          order_id: orderId,
          stop_order: 1,
        });
      },
    );

    // Shop Owner reassigns to Shipper A2 while A1 is offline
    const reassignRes = await request(app.server)
      .post(`/api/v1/orders/${orderId}/reassign`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ toShipperId: SEED_IDS.shippers.shipperA2, reason: 'Shipper A1 mất tín hiệu' });
    expect(reassignRes.status).toBe(200);

    // Shipper A1 reconnects and syncs DELIVERED + POD -> POD_WINS
    const syncRes = await request(app.server)
      .post('/api/v1/orders/sync-batch')
      .set('Authorization', `Bearer ${shipperA1Token}`)
      .send({
        events: [
          {
            idempotencyKey: `e2e-pod-wins-${runSuffix}`,
            orderId,
            action: 'DELIVERED',
            podPhotoKey: `pod/shopA/e2e-${runSuffix}.webp`,
            clientTimestamp: new Date().toISOString(),
          },
        ],
      });
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.data.conflicts[0]).toMatchObject({
      orderId,
      resolution: 'POD_WINS',
      syncConflictFlag: true,
    });

    await withTenantTx(superAdminCtx, async (trx) => {
      const stops = await trx('route_stops').where({ order_id: orderId });
      expect(stops).toHaveLength(0);
      const audit = await trx('audit_logs')
        .where({ entity_id: orderId, action: 'OFFLINE_SYNC_CONFLICT_POD_WINS' })
        .first();
      expect(audit).toBeDefined();
    });
  });

  it('Scenario 4: 2-Way COD Settlement (BIGINT VND Split) + Append-Only Audit Log', async () => {
    // Create a dedicated route with 2 DELIVERED orders (1 RECEIVER-paid, 1 SENDER-paid)
    let codRouteId!: string;
    const seq = crypto.randomInt(200, 80000);
    await withTenantTx(
      { id: SEED_IDS.owners.ownerA, role: Role.SHOP_OWNER, shopId: SEED_IDS.shops.shopA },
      async (trx) => {
        const [r] = await trx('routes')
          .insert({
            shop_id: SEED_IDS.shops.shopA,
            shipper_id: SEED_IDS.shippers.shipperA1,
            trip_date: '2026-12-22',
            trip_sequence: seq,
            status: RouteStatus.COMPLETED,
          })
          .returning('id');
        codRouteId = r.id;
        createdRouteIds.push(codRouteId);

        const [cust] = await trx('customers')
          .insert({
            shop_id: SEED_IDS.shops.shopA,
            phone: `0915${runSuffix}`,
            full_name: 'Khách COD E2E',
          })
          .returning('id');
        createdCustomerIds.push(cust.id);

        const insertedOrders = await trx('orders')
          .insert([
            {
              shop_id: SEED_IDS.shops.shopA,
              customer_id: cust.id,
              assigned_shipper_id: SEED_IDS.shippers.shipperA1,
              route_id: codRouteId,
              idempotency_key: `e2e-cod-1-${runSuffix}`,
              status: OrderStatus.DELIVERED,
              cod_amount: 200_000,
              shipping_fee: 25_000,
              shipping_payer: ShippingPayer.RECEIVER,
              delivery_address_text: 'Đơn COD 1',
              delivery_location: trx.raw('ST_SetSRID(ST_MakePoint(109.196, 12.240), 4326)::geography'),
              delivered_at: trx.fn.now(),
            },
            {
              shop_id: SEED_IDS.shops.shopA,
              customer_id: cust.id,
              assigned_shipper_id: SEED_IDS.shippers.shipperA1,
              route_id: codRouteId,
              idempotency_key: `e2e-cod-2-${runSuffix}`,
              status: OrderStatus.DELIVERED,
              cod_amount: 350_000,
              shipping_fee: 30_000,
              shipping_payer: ShippingPayer.SENDER,
              delivery_address_text: 'Đơn COD 2',
              delivery_location: trx.raw('ST_SetSRID(ST_MakePoint(109.197, 12.241), 4326)::geography'),
              delivered_at: trx.fn.now(),
            },
          ])
          .returning<{ id: string }[]>('id');

        createdOrderIds.push(...insertedOrders.map((o) => o.id));
      },
    );

    const submitRes = await request(app.server)
      .post('/api/v1/cod/settlements/submit')
      .set('Authorization', `Bearer ${shipperA1Token}`)
      .send({ routeId: codRouteId, note: 'Chốt sổ E2E' });
    expect(submitRes.status).toBe(201);
    const settlementId = submitRes.body.data.id as string;
    createdSettlementIds.push(settlementId);
    expect(submitRes.body.data.totalCodGoods).toBe(550_000);
    expect(submitRes.body.data.totalShippingCollected).toBe(25_000);
    expect(submitRes.body.data.status).toBe(CodSettlementStatus.SHIPPER_SUBMITTED);

    const confirmRes = await request(app.server)
      .post(`/api/v1/cod/settlements/${settlementId}/confirm`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ note: 'Đã nhận đủ 575.000đ' });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.status).toBe(CodSettlementStatus.SHOP_CONFIRMED);

    // Verify GET /api/v1/audit-logs exposes the confirmation & DB trigger blocks tampering
    const auditRes = await request(app.server)
      .get('/api/v1/audit-logs?action=COD_SETTLEMENT_CONFIRMED')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(auditRes.status).toBe(200);
    const matchedAudit = (auditRes.body.data as Array<{ id: number; entityId: string }>).find(
      (a) => a.entityId === settlementId,
    );
    expect(matchedAudit).toBeDefined();

    await expect(
      withTenantTx(superAdminCtx, async (trx) => {
        await trx('audit_logs').where({ id: matchedAudit!.id }).update({ action: 'HACKED' });
      }),
    ).rejects.toThrow(/audit_logs is append-only/);
  });

  it('Scenario 5: Revoke Shipper (401 TOKEN_REVOKED) + Law 91/2025/QH15 PII Masking > 24h', async () => {
    // Create a temporary shipper for revocation + PII verification
    const shipperPhone = `0916${runSuffix}`;
    const createShipper = await request(app.server)
      .post('/api/v1/shops/shippers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        fullName: 'Shipper E2E Revoke',
        phone: shipperPhone,
        password: SEED_DEFAULT_PASSWORD,
      });
    expect(createShipper.status).toBe(201);
    const shipperId = createShipper.body.data.id as string;
    createdRevokedShipperIds.push(shipperId);

    const loginRes = await request(app.server)
      .post('/api/v1/auth/login')
      .send({ phone: shipperPhone, password: SEED_DEFAULT_PASSWORD });
    expect(loginRes.status).toBe(200);
    const accessToken = loginRes.body.data.accessToken as string;
    const refreshToken = loginRes.body.data.refreshToken as string;

    // Create an order delivered 26 hours ago assigned to this shipper
    const customerPhone = `0905${runSuffix}`;
    let oldDeliveredOrderId!: string;
    await withTenantTx(
      { id: SEED_IDS.owners.ownerA, role: Role.SHOP_OWNER, shopId: SEED_IDS.shops.shopA },
      async (trx) => {
        const [cust] = await trx('customers')
          .insert({
            shop_id: SEED_IDS.shops.shopA,
            phone: customerPhone,
            full_name: 'Khách PII 24h',
          })
          .returning('id');
        createdCustomerIds.push(cust.id);

        const [ord] = await trx('orders')
          .insert({
            shop_id: SEED_IDS.shops.shopA,
            customer_id: cust.id,
            assigned_shipper_id: shipperId,
            idempotency_key: `e2e-pii-${runSuffix}`,
            status: OrderStatus.DELIVERED,
            cod_amount: 100_000,
            shipping_fee: 15_000,
            delivery_address_text: 'Địa chỉ bí mật',
            delivery_location: trx.raw('ST_SetSRID(ST_MakePoint(109.1967, 12.2388), 4326)::geography'),
            delivered_at: new Date(Date.now() - 26 * 60 * 60 * 1000),
          })
          .returning('id');
        oldDeliveredOrderId = ord.id;
        createdOrderIds.push(oldDeliveredOrderId);
      },
    );

    // 5a: Shipper sees masked phone (`0905***xxx`) & `deliveryLocation: null` after 24h
    const shipperOrderView = await request(app.server)
      .get(`/api/v1/orders/${oldDeliveredOrderId}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(shipperOrderView.status).toBe(200);
    expect(shipperOrderView.body.data.customerPhone).toBe(
      `${customerPhone.slice(0, 4)}***${customerPhone.slice(-3)}`,
    );
    expect(shipperOrderView.body.data.deliveryLocation).toBeNull();

    // 5b: Shop Owner revokes shipper -> immediate 401 TOKEN_REVOKED on both access & refresh tokens
    const revokeRes = await request(app.server)
      .post(`/api/v1/shops/shippers/${shipperId}/revoke`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({});
    expect(revokeRes.status).toBe(200);

    const revokedApiCall = await request(app.server)
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(revokedApiCall.status).toBe(401);
    expect(revokedApiCall.body.error.code).toBe(ErrorCode.TOKEN_REVOKED);

    const revokedRefresh = await request(app.server)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken });
    expect(revokedRefresh.status).toBe(401);
    expect(revokedRefresh.body.error.code).toBe(ErrorCode.TOKEN_REVOKED);
  });
});
