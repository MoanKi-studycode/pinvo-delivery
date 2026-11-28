import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoordSource,
  ErrorCode,
  OrderStatus,
  Role,
  RouteStatus,
  ShopStatus,
} from '@sme/shared-contracts';
import { buildApp } from '../src/app.js';
import { closeDb, withTenantTx, type TenantUserContext } from '../src/config/db.js';
import { closeRedis, redis, revokedUserKey } from '../src/config/redis.js';
import { SEED_DEFAULT_PASSWORD, SEED_IDS, SEED_PHONES } from '../src/db/seed-constants.js';

const superAdminCtx: TenantUserContext = {
  id: SEED_IDS.superAdmin,
  role: Role.SUPER_ADMIN,
  shopId: null,
};

describe('Phase 2 — Core API Integration (Auth, Revocation, Zalo Parser, Orders, PII & POD-wins)', () => {
  let app: FastifyInstance;
  const runSuffix = crypto.randomInt(100000, 999999).toString();
  const createdShopIds: string[] = [];
  const createdShipperIds: string[] = [];
  const createdCustomerIds: string[] = [];
  const createdOrderIds: string[] = [];
  const createdRouteIds: string[] = [];

  let superAdminToken: string;
  let ownerAToken: string;
  let shipperA1Token: string;

  beforeAll(async () => {
    await redis.connect();

    app = await buildApp({
      logger: false,
      zaloParserDeps: {
        resolveUrl: async (url: string) => {
          if (url.includes('maps.app.goo.gl/valid-pin')) {
            return 'https://www.google.com/maps/place/Test/@12.2300,109.1900,17z/data=!8m2!3d12.2388!4d109.1967';
          }
          if (url.includes('maps.app.goo.gl/broken-link')) {
            const err = new Error('Simulated 404 / timeout');
            err.name = 'SsrfNetworkError';
            throw err;
          }
          return url;
        },
      },
    });
    await app.ready();

    // Log in seeded SUPER_ADMIN, Shop A Owner, and Shipper A1
    const adminLogin = await request(app.server)
      .post('/api/v1/auth/login')
      .send({ phone: SEED_PHONES.superAdmin, password: SEED_DEFAULT_PASSWORD });
    expect(adminLogin.status).toBe(200);
    superAdminToken = adminLogin.body.data.accessToken;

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
    // Clean up mutable test fixtures (shops/users referenced by append-only audit_logs stay soft-disabled)
    await withTenantTx(superAdminCtx, async (trx) => {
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
    });

    for (const sid of createdShipperIds) {
      await redis.del(revokedUserKey(sid));
    }

    await app.close();
    await closeRedis();
    await closeDb();
  });

  it('rejects invalid credentials and supports refresh token rotation + logout', async () => {
    const badLogin = await request(app.server)
      .post('/api/v1/auth/login')
      .send({ phone: SEED_PHONES.ownerA, password: 'WrongPassword!' });

    expect(badLogin.status).toBe(401);
    expect(badLogin.body.success).toBe(false);
    expect(badLogin.body.error.code).toBe(ErrorCode.INVALID_CREDENTIALS);

    // Login -> Refresh (rotates old token) -> Reuse old token fails with TOKEN_REVOKED -> Logout
    const loginRes = await request(app.server)
      .post('/api/v1/auth/login')
      .send({ phone: SEED_PHONES.ownerB, password: SEED_DEFAULT_PASSWORD });
    expect(loginRes.status).toBe(200);
    const oldRefresh = loginRes.body.data.refreshToken as string;

    const refreshRes = await request(app.server)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: oldRefresh });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();
    const newRefresh = refreshRes.body.data.refreshToken as string;
    const newAccess = refreshRes.body.data.accessToken as string;

    const replayOldRefresh = await request(app.server)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: oldRefresh });
    expect(replayOldRefresh.status).toBe(401);
    expect(replayOldRefresh.body.error.code).toBe(ErrorCode.TOKEN_REVOKED);

    const logoutRes = await request(app.server)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${newAccess}`)
      .send({ refreshToken: newRefresh });
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.data).toEqual({ ok: true });

    const afterLogoutRefresh = await request(app.server)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: newRefresh });
    expect(afterLogoutRefresh.status).toBe(401);
    expect(afterLogoutRefresh.body.error.code).toBe(ErrorCode.TOKEN_REVOKED);
  });

  it('enforces 403 SHOP_SUSPENDED when SUPER_ADMIN suspends a shop (UC-01)', async () => {
    const shopPhone = `0977${runSuffix}`;
    const createShopRes = await request(app.server)
      .post('/api/v1/shops')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        name: `Shop Tạm ${runSuffix}`,
        phone: shopPhone,
        ownerFullName: 'Chủ Shop Tạm',
        ownerPassword: SEED_DEFAULT_PASSWORD,
      });

    expect(createShopRes.status).toBe(201);
    const shopId = createShopRes.body.data.shop.id as string;
    createdShopIds.push(shopId);

    const ownerLogin = await request(app.server)
      .post('/api/v1/auth/login')
      .send({ phone: shopPhone, password: SEED_DEFAULT_PASSWORD });
    expect(ownerLogin.status).toBe(200);
    const ownerToken = ownerLogin.body.data.accessToken as string;

    // Suspend the shop
    const suspendRes = await request(app.server)
      .patch(`/api/v1/shops/${shopId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ status: ShopStatus.SUSPENDED });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.status).toBe(ShopStatus.SUSPENDED);

    // Existing token is immediately rejected with 403 SHOP_SUSPENDED
    const apiCallWhileSuspended = await request(app.server)
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(apiCallWhileSuspended.status).toBe(403);
    expect(apiCallWhileSuspended.body.error.code).toBe(ErrorCode.SHOP_SUSPENDED);

    // Fresh login is also rejected with 403 SHOP_SUSPENDED
    const loginWhileSuspended = await request(app.server)
      .post('/api/v1/auth/login')
      .send({ phone: shopPhone, password: SEED_DEFAULT_PASSWORD });
    expect(loginWhileSuspended.status).toBe(403);
    expect(loginWhileSuspended.body.error.code).toBe(ErrorCode.SHOP_SUSPENDED);
  });

  it('immediately revokes shipper access & refresh tokens via Redis on revoke (UC-02)', async () => {
    const shipperPhone = `0966${runSuffix}`;
    const createRes = await request(app.server)
      .post('/api/v1/shops/shippers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        fullName: 'Shipper Test Revoke',
        phone: shipperPhone,
        password: SEED_DEFAULT_PASSWORD,
      });

    expect(createRes.status).toBe(201);
    const shipperId = createRes.body.data.id as string;
    createdShipperIds.push(shipperId);

    // Duplicate phone rejected with 409 PHONE_EXISTS
    const dupRes = await request(app.server)
      .post('/api/v1/shops/shippers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        fullName: 'Duplicate Phone',
        phone: shipperPhone,
        password: SEED_DEFAULT_PASSWORD,
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe(ErrorCode.PHONE_EXISTS);

    // Shipper logs in and accesses orders successfully
    const loginRes = await request(app.server)
      .post('/api/v1/auth/login')
      .send({ phone: shipperPhone, password: SEED_DEFAULT_PASSWORD });
    expect(loginRes.status).toBe(200);
    const shipperAccess = loginRes.body.data.accessToken as string;
    const shipperRefresh = loginRes.body.data.refreshToken as string;

    const beforeRevoke = await request(app.server)
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${shipperAccess}`);
    expect(beforeRevoke.status).toBe(200);

    // Shop Owner revokes shipper
    const revokeRes = await request(app.server)
      .post(`/api/v1/shops/shippers/${shipperId}/revoke`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({});
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.data).toEqual({ revoked: true });

    // Redis flag is set and existing access & refresh tokens immediately get 401 TOKEN_REVOKED
    expect(await redis.get(revokedUserKey(shipperId))).toBe('1');

    const afterRevokeApi = await request(app.server)
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${shipperAccess}`);
    expect(afterRevokeApi.status).toBe(401);
    expect(afterRevokeApi.body.error.code).toBe(ErrorCode.TOKEN_REVOKED);

    const afterRevokeRefresh = await request(app.server)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: shipperRefresh });
    expect(afterRevokeRefresh.status).toBe(401);
    expect(afterRevokeRefresh.body.error.code).toBe(ErrorCode.TOKEN_REVOKED);
  });

  it('parses Zalo share text, computes PostGIS distanceWarningMeters, blocks SSRF, and degrades broken links (UC-03)', async () => {
    const customerPhone = `0933${runSuffix}`;
    // Seed an existing customer with a slightly offset saved address (~39m away)
    await withTenantTx(
      { id: SEED_IDS.owners.ownerA, role: Role.SHOP_OWNER, shopId: SEED_IDS.shops.shopA },
      async (trx) => {
        const [cust] = await trx('customers')
          .insert({
            shop_id: SEED_IDS.shops.shopA,
            phone: customerPhone,
            full_name: 'Anh Hùng Quen',
          })
          .returning('id');
        createdCustomerIds.push(cust.id);

        await trx('customer_addresses').insert({
          shop_id: SEED_IDS.shops.shopA,
          customer_id: cust.id,
          label: 'Nhà riêng',
          address_text: '10 Trần Phú, Nha Trang',
          location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [109.1965, 12.2385]),
          coord_source: CoordSource.ZALO_LINK,
          is_default: true,
        });
      },
    );

    // 1. Valid short link -> resolves !3d!4d + matches customer + PostGIS ST_Distance
    const validRes = await request(app.server)
      .post('/api/v1/orders/parse-zalo')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        rawText: `Anh Hùng ${customerPhone} 2 thùng nước https://maps.app.goo.gl/valid-pin`,
      });
    expect(validRes.status).toBe(200);
    expect(validRes.body.data.phone).toBe(customerPhone);
    expect(validRes.body.data.note).toBe('Anh Hùng 2 thùng nước');
    expect(validRes.body.data.location).toEqual({ lat: 12.2388, lng: 109.1967 });
    expect(validRes.body.data.coordSource).toBe(CoordSource.ZALO_LINK);
    expect(validRes.body.data.matchedCustomer?.fullName).toBe('Anh Hùng Quen');
    expect(validRes.body.data.distanceWarningMeters).toBeGreaterThan(25);
    expect(validRes.body.data.distanceWarningMeters).toBeLessThan(60);

    // 2. Disallowed domain / internal IP -> 400 SSRF_BLOCKED_URL
    const ssrfRes = await request(app.server)
      .post('/api/v1/orders/parse-zalo')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        rawText: `Khách ${customerPhone} http://169.254.169.254/latest/meta-data/`,
      });
    expect(ssrfRes.status).toBe(400);
    expect(ssrfRes.body.error.code).toBe(ErrorCode.SSRF_BLOCKED_URL);

    // 3. Broken allowlisted link -> 200 OK with location: null, preserving phone & note
    const brokenRes = await request(app.server)
      .post('/api/v1/orders/parse-zalo')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        rawText: `Anh Hùng ${customerPhone} giao gấp https://maps.app.goo.gl/broken-link`,
      });
    expect(brokenRes.status).toBe(200);
    expect(brokenRes.body.data.phone).toBe(customerPhone);
    expect(brokenRes.body.data.note).toBe('Anh Hùng giao gấp');
    expect(brokenRes.body.data.location).toBeNull();
    expect(brokenRes.body.data.coordSource).toBeNull();
    expect(brokenRes.body.data.matchedCustomer?.fullName).toBe('Anh Hùng Quen');
  });

  it('enforces Idempotency-Key, updates SHIPPER_VERIFIED coords, blocks reassign after delivery, and masks PII > 24h', async () => {
    const phone = `0944${runSuffix}`;
    const idemKey = `order-idem-${runSuffix}`;
    const payload = {
      customerPhone: phone,
      customerName: 'Chị Mai',
      addressText: '50 Nguyễn Thị Minh Khai, Nha Trang',
      location: { lat: 12.241, lng: 109.193 },
      coordSource: CoordSource.ZALO_LINK,
      codAmount: 180000,
      shippingFee: 20000,
    };

    // Missing Idempotency-Key -> 400 IDEMPOTENCY_KEY_REQUIRED
    const missingKeyRes = await request(app.server)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send(payload);
    expect(missingKeyRes.status).toBe(400);
    expect(missingKeyRes.body.error.code).toBe(ErrorCode.IDEMPOTENCY_KEY_REQUIRED);

    // First create -> 201
    const firstCreate = await request(app.server)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('Idempotency-Key', idemKey)
      .send(payload);
    expect(firstCreate.status).toBe(201);
    const orderId = firstCreate.body.data.id as string;
    const customerId = firstCreate.body.data.customerId as string;
    const addressId = firstCreate.body.data.addressId as string;
    createdOrderIds.push(orderId);
    createdCustomerIds.push(customerId);

    // Duplicate create with same Idempotency-Key -> 200 returning identical order ID
    const secondCreate = await request(app.server)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('Idempotency-Key', idemKey)
      .send(payload);
    expect(secondCreate.status).toBe(200);
    expect(secondCreate.body.data.id).toBe(orderId);

    // Assign to Shipper A1 via reassign
    const assignRes = await request(app.server)
      .post(`/api/v1/orders/${orderId}/reassign`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ toShipperId: SEED_IDS.shippers.shipperA1, reason: 'Phân ca sáng' });
    expect(assignRes.status).toBe(200);

    // Shipper A1 delivers order with timestamp 26 hours ago + updates customer doorstep coord
    const delivered26HoursAgo = new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString();
    const deliverRes = await request(app.server)
      .patch(`/api/v1/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${shipperA1Token}`)
      .send({
        status: OrderStatus.DELIVERED,
        podPhotoKey: `pod/shopA/${orderId}.webp`,
        verifiedLocation: { lat: 12.2415, lng: 109.1935 },
        updateCustomerCoord: true,
        clientTimestamp: delivered26HoursAgo,
      });
    expect(deliverRes.status).toBe(200);
    expect(deliverRes.body.data.status).toBe(OrderStatus.DELIVERED);

    // Verify customer_addresses was upgraded to SHIPPER_VERIFIED
    await withTenantTx(superAdminCtx, async (trx) => {
      const addr = await trx('customer_addresses')
        .where({ id: addressId })
        .select('coord_source')
        .first();
      expect(addr?.coord_source).toBe(CoordSource.SHIPPER_VERIFIED);
    });

    // Reassigning an already DELIVERED order fails with 409 ORDER_ALREADY_DELIVERED
    const reassignDeliveredRes = await request(app.server)
      .post(`/api/v1/orders/${orderId}/reassign`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ toShipperId: SEED_IDS.shippers.shipperA2, reason: 'Thử chuyển đơn đã giao' });
    expect(reassignDeliveredRes.status).toBe(409);
    expect(reassignDeliveredRes.body.error.code).toBe(ErrorCode.ORDER_ALREADY_DELIVERED);

    // PII Masking check (>24h): SHIPPER sees masked phone & null deliveryLocation; SHOP_OWNER sees full data
    const shipperView = await request(app.server)
      .get(`/api/v1/orders/${orderId}`)
      .set('Authorization', `Bearer ${shipperA1Token}`);
    expect(shipperView.status).toBe(200);
    expect(shipperView.body.data.customerPhone).toBe(`${phone.slice(0, 4)}***${phone.slice(-3)}`);
    expect(shipperView.body.data.deliveryLocation).toBeNull();

    const ownerView = await request(app.server)
      .get(`/api/v1/orders/${orderId}`)
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(ownerView.status).toBe(200);
    expect(ownerView.body.data.customerPhone).toBe(phone);
    expect(ownerView.body.data.deliveryLocation).toEqual({ lat: 12.241, lng: 109.193 });
  });

  it('resolves offline sync-batch conflict with POD-wins, removes stop from new shipper route, and writes audit_logs (UC-06)', async () => {
    const phone = `0955${runSuffix}`;
    const createRes = await request(app.server)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('Idempotency-Key', `pod-wins-${runSuffix}`)
      .send({
        customerPhone: phone,
        customerName: 'Anh Tuấn Offline',
        addressText: '88 Hùng Vương, Nha Trang',
        location: { lat: 12.2392, lng: 109.1958 },
        codAmount: 250000,
        shippingFee: 15000,
      });
    expect(createRes.status).toBe(201);
    const orderId = createRes.body.data.id as string;
    createdOrderIds.push(orderId);
    createdCustomerIds.push(createRes.body.data.customerId as string);

    // Create active routes for Shipper A1 and Shipper A2, assign order to Shipper A1 initially
    let routeA1Id!: string;
    let routeA2Id!: string;
    const tripSeq = crypto.randomInt(100, 99999);
    await withTenantTx(
      { id: SEED_IDS.owners.ownerA, role: Role.SHOP_OWNER, shopId: SEED_IDS.shops.shopA },
      async (trx) => {
        const [r1] = await trx('routes')
          .insert({
            shop_id: SEED_IDS.shops.shopA,
            shipper_id: SEED_IDS.shippers.shipperA1,
            trip_date: '2026-11-28',
            trip_sequence: tripSeq,
            status: RouteStatus.IN_PROGRESS,
          })
          .returning('id');
        routeA1Id = r1.id;
        createdRouteIds.push(routeA1Id);

        const [r2] = await trx('routes')
          .insert({
            shop_id: SEED_IDS.shops.shopA,
            shipper_id: SEED_IDS.shippers.shipperA2,
            trip_date: '2026-11-28',
            trip_sequence: tripSeq,
            status: RouteStatus.IN_PROGRESS,
          })
          .returning('id');
        routeA2Id = r2.id;
        createdRouteIds.push(routeA2Id);

        await trx('orders').where({ id: orderId }).update({
          assigned_shipper_id: SEED_IDS.shippers.shipperA1,
          route_id: routeA1Id,
          status: OrderStatus.PICKED_UP,
        });

        await trx('route_stops').insert({
          shop_id: SEED_IDS.shops.shopA,
          route_id: routeA1Id,
          order_id: orderId,
          stop_order: 1,
        });
      },
    );

    // While Shipper A1 is offline in an alley, Shop Owner reassigns order to Shipper A2
    const reassignRes = await request(app.server)
      .post(`/api/v1/orders/${orderId}/reassign`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ toShipperId: SEED_IDS.shippers.shipperA2, reason: 'Mất liên lạc tạm thời' });
    expect(reassignRes.status).toBe(200);
    expect(reassignRes.body.data.fromShipperId).toBe(SEED_IDS.shippers.shipperA1);
    expect(reassignRes.body.data.toShipperId).toBe(SEED_IDS.shippers.shipperA2);
    expect(reassignRes.body.data.updatedRoutes).toContain(routeA1Id);
    expect(reassignRes.body.data.updatedRoutes).toContain(routeA2Id);

    // Shipper A1 regains 4G and syncs DELIVERED + POD photo -> POD-wins!
    const podKey = `pod/shopA/offline-${runSuffix}.webp`;
    const syncRes = await request(app.server)
      .post('/api/v1/orders/sync-batch')
      .set('Authorization', `Bearer ${shipperA1Token}`)
      .send({
        events: [
          {
            idempotencyKey: `sync-evt-${runSuffix}`,
            orderId,
            action: 'DELIVERED',
            podPhotoKey: podKey,
            clientTimestamp: new Date().toISOString(),
          },
        ],
      });

    expect(syncRes.status).toBe(200);
    expect(syncRes.body.data.conflicts).toEqual([
      {
        idempotencyKey: `sync-evt-${runSuffix}`,
        orderId,
        resolution: 'POD_WINS',
        syncConflictFlag: true,
      },
    ]);

    // Verify DB state: DELIVERED by Shipper A1, sync_conflict_flag=true, removed from Route A2, audit logged
    await withTenantTx(superAdminCtx, async (trx) => {
      const ord = await trx('orders')
        .where({ id: orderId })
        .select('status', 'assigned_shipper_id', 'pod_photo_key', 'sync_conflict_flag', 'route_id')
        .first();
      expect(ord).toEqual({
        status: OrderStatus.DELIVERED,
        assigned_shipper_id: SEED_IDS.shippers.shipperA1,
        pod_photo_key: podKey,
        sync_conflict_flag: true,
        route_id: null,
      });

      const remainingStops = await trx('route_stops').where({ order_id: orderId });
      expect(remainingStops).toHaveLength(0);

      const audit = await trx('audit_logs')
        .where({ entity_id: orderId, action: 'OFFLINE_SYNC_CONFLICT_POD_WINS' })
        .first();
      expect(audit).toBeDefined();
    });
  });
});
