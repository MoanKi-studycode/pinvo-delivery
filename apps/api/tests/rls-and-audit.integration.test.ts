import crypto from 'node:crypto';
import argon2 from 'argon2';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CoordSource, OrderStatus, Role, ShippingPayer } from '@sme/shared-contracts';
import { closeDb, db, withTenantTx, type TenantUserContext } from '../src/config/db.js';
import { parseEnv } from '../src/config/env.js';
import { SEED_DEFAULT_PASSWORD, SEED_IDS } from '../src/db/seed-constants.js';

const superAdminCtx: TenantUserContext = {
  id: SEED_IDS.superAdmin,
  role: Role.SUPER_ADMIN,
  shopId: null,
};

const shopAOwnerCtx: TenantUserContext = {
  id: SEED_IDS.owners.ownerA,
  role: Role.SHOP_OWNER,
  shopId: SEED_IDS.shops.shopA,
};

const shopBOwnerCtx: TenantUserContext = {
  id: SEED_IDS.owners.ownerB,
  role: Role.SHOP_OWNER,
  shopId: SEED_IDS.shops.shopB,
};

describe('Phase 1 — PostgreSQL + PostGIS + RLS & Audit Append-Only', () => {
  const runTag = crypto.randomUUID().slice(0, 8);
  let customerAId: string;
  let customerBId: string;
  let addressAId: string;
  let addressBId: string;
  let orderAId: string;
  let orderBId: string;

  beforeAll(async () => {
    // Insert isolated fixture data for Shop A using Shop A tenant context
    await withTenantTx(shopAOwnerCtx, async (trx) => {
      const [customerA] = await trx('customers')
        .insert({
          shop_id: SEED_IDS.shops.shopA,
          phone: `0911${runTag}`,
          full_name: `Khách Shop A ${runTag}`,
        })
        .returning('id');
      customerAId = customerA.id;

      const [addrA] = await trx('customer_addresses')
        .insert({
          shop_id: SEED_IDS.shops.shopA,
          customer_id: customerAId,
          label: 'Nhà riêng',
          address_text: '10 Trần Phú, Nha Trang',
          location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [109.1967, 12.2388]),
          coord_source: CoordSource.ZALO_LINK,
          is_default: true,
        })
        .returning('id');
      addressAId = addrA.id;

      const [ordA] = await trx('orders')
        .insert({
          shop_id: SEED_IDS.shops.shopA,
          customer_id: customerAId,
          address_id: addressAId,
          idempotency_key: `idem-a-${runTag}`,
          status: OrderStatus.CREATED,
          cod_amount: 150000,
          shipping_fee: 20000,
          shipping_payer: ShippingPayer.RECEIVER,
          delivery_address_text: '10 Trần Phú, Nha Trang',
          delivery_location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
            109.1967,
            12.2388,
          ]),
        })
        .returning('id');
      orderAId = ordA.id;
    });

    // Insert isolated fixture data for Shop B using Shop B tenant context
    await withTenantTx(shopBOwnerCtx, async (trx) => {
      const [customerB] = await trx('customers')
        .insert({
          shop_id: SEED_IDS.shops.shopB,
          phone: `0922${runTag}`,
          full_name: `Khách Shop B ${runTag}`,
        })
        .returning('id');
      customerBId = customerB.id;

      const [addrB] = await trx('customer_addresses')
        .insert({
          shop_id: SEED_IDS.shops.shopB,
          customer_id: customerBId,
          label: 'Công ty',
          address_text: '200 Đường 2/4, Nha Trang',
          location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [109.1895, 12.2625]),
          coord_source: CoordSource.MANUAL_PIN,
          is_default: true,
        })
        .returning('id');
      addressBId = addrB.id;

      const [ordB] = await trx('orders')
        .insert({
          shop_id: SEED_IDS.shops.shopB,
          customer_id: customerBId,
          address_id: addressBId,
          idempotency_key: `idem-b-${runTag}`,
          status: OrderStatus.CREATED,
          cod_amount: 320000,
          shipping_fee: 25000,
          shipping_payer: ShippingPayer.SENDER,
          delivery_address_text: '200 Đường 2/4, Nha Trang',
          delivery_location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
            109.1895,
            12.2625,
          ]),
        })
        .returning('id');
      orderBId = ordB.id;
    });
  });

  afterAll(async () => {
    // Clean up test orders, addresses, and customers (audit_logs rows are intentionally append-only)
    await withTenantTx(superAdminCtx, async (trx) => {
      const orderIds = [orderAId, orderBId].filter(Boolean);
      if (orderIds.length > 0) {
        await trx('orders').whereIn('id', orderIds).del();
      }
      const addressIds = [addressAId, addressBId].filter(Boolean);
      if (addressIds.length > 0) {
        await trx('customer_addresses').whereIn('id', addressIds).del();
      }
      const customerIds = [customerAId, customerBId].filter(Boolean);
      if (customerIds.length > 0) {
        await trx('customers').whereIn('id', customerIds).del();
      }
    });
    await closeDb();
  });

  it('validates fail-fast env parsing when required variables are missing', () => {
    expect(() => parseEnv({})).toThrow(/Invalid environment configuration/);
  });

  it('connects runtime pool as non-BYPASSRLS app_user and verifies seeded Argon2id passwords', async () => {
    const roleResult = await db.raw<{
      rows: Array<{ current_user: string; rolsuper: boolean; rolbypassrls: boolean }>;
    }>(`
      SELECT current_user, r.rolsuper, r.rolbypassrls
      FROM pg_roles r
      WHERE r.rolname = current_user
    `);

    const roleInfo = roleResult.rows[0];
    expect(roleInfo).toBeDefined();
    expect(roleInfo?.current_user).toBe('app_user');
    expect(roleInfo?.rolsuper).toBe(false);
    expect(roleInfo?.rolbypassrls).toBe(false);

    // Without withTenantTx, RLS fails closed and returns 0 rows
    const leakedOrders = await db('orders').select('id');
    expect(leakedOrders).toHaveLength(0);

    // Verify seeded users (1 SUPER_ADMIN + 2 SHOP_OWNER + 4 SHIPPER = 7) and Argon2id hashes
    await withTenantTx(superAdminCtx, async (trx) => {
      const users = await trx('users').select('id', 'role', 'password_hash');
      expect(users.length).toBeGreaterThanOrEqual(7);

      const superAdmin = users.find((u) => u.id === SEED_IDS.superAdmin);
      expect(superAdmin?.role).toBe(Role.SUPER_ADMIN);
      expect(superAdmin?.password_hash.startsWith('$argon2id$')).toBe(true);
      await expect(
        argon2.verify(superAdmin!.password_hash, SEED_DEFAULT_PASSWORD),
      ).resolves.toBe(true);
    });
  });

  it('rejects withTenantTx for non-SUPER_ADMIN without valid shopId', async () => {
    await expect(
      withTenantTx({ role: Role.SHOP_OWNER, shopId: null }, async (trx) => {
        return trx('orders').select('id');
      }),
    ).rejects.toThrow(/valid shopId UUID/);
  });

  it('prevents Shop A from reading, updating, deleting, or forging Shop B records via RLS', async () => {
    await withTenantTx(shopAOwnerCtx, async (trx) => {
      // 1. SELECT returns only Shop A records, never Shop B
      const visibleCustomers = await trx('customers')
        .whereIn('id', [customerAId, customerBId])
        .select('id', 'shop_id');
      expect(visibleCustomers).toEqual([{ id: customerAId, shop_id: SEED_IDS.shops.shopA }]);

      const visibleOrders = await trx('orders')
        .whereIn('id', [orderAId, orderBId])
        .select('id', 'shop_id', 'cod_amount');
      expect(visibleOrders).toEqual([
        { id: orderAId, shop_id: SEED_IDS.shops.shopA, cod_amount: 150000 },
      ]);

      // Direct lookup by Shop B order ID returns nothing
      const shopBOrder = await trx('orders').where({ id: orderBId }).first();
      expect(shopBOrder).toBeUndefined();

      // Users table is also tenant-isolated (Shop A sees only Shop A users, never Shop B or SUPER_ADMIN)
      const visibleUsers = await trx('users').select('id', 'shop_id');
      expect(visibleUsers.length).toBeGreaterThanOrEqual(3);
      expect(visibleUsers.every((u) => u.shop_id === SEED_IDS.shops.shopA)).toBe(true);
      expect(visibleUsers.some((u) => u.id === SEED_IDS.owners.ownerB)).toBe(false);
      expect(visibleUsers.some((u) => u.id === SEED_IDS.superAdmin)).toBe(false);

      // 2. UPDATE targeting Shop B order affects 0 rows
      const updatedCount = await trx('orders')
        .where({ id: orderBId })
        .update({ cod_amount: 999999 });
      expect(updatedCount).toBe(0);

      // 3. DELETE targeting Shop B order affects 0 rows
      const deletedCount = await trx('orders').where({ id: orderBId }).del();
      expect(deletedCount).toBe(0);
    });

    // 4. INSERT with Shop B shop_id inside Shop A transaction fails WITH CHECK policy (SQLSTATE 42501)
    await expect(
      withTenantTx(shopAOwnerCtx, async (trx) => {
        await trx('customers').insert({
          shop_id: SEED_IDS.shops.shopB,
          phone: `0999${runTag}`,
          full_name: 'Cross-tenant Forge Attempt',
        });
      }),
    ).rejects.toThrow(/row-level security policy/i);

    // 5. Verify Shop B data remained completely intact and SET LOCAL did not leak across pool
    await withTenantTx(shopBOwnerCtx, async (trx) => {
      const shopBOrder = await trx('orders')
        .where({ id: orderBId })
        .select('id', 'cod_amount', 'shipping_fee')
        .first();
      expect(shopBOrder).toEqual({
        id: orderBId,
        cod_amount: 320000,
        shipping_fee: 25000,
      });

      const shopAOrder = await trx('orders').where({ id: orderAId }).first();
      expect(shopAOrder).toBeUndefined();
    });
  });

  it('allows SUPER_ADMIN to read records across both Shop A and Shop B', async () => {
    await withTenantTx(superAdminCtx, async (trx) => {
      const orders = await trx('orders')
        .whereIn('id', [orderAId, orderBId])
        .select('id', 'shop_id')
        .orderBy('shop_id', 'asc');

      expect(orders).toHaveLength(2);
      expect(orders.map((o) => o.shop_id)).toEqual([
        SEED_IDS.shops.shopA,
        SEED_IDS.shops.shopB,
      ]);

      const shops = await trx('shops').select('id');
      expect(shops.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('enforces append-only audit_logs by rejecting UPDATE and DELETE via PostgreSQL trigger', async () => {
    let auditLogId: number;

    // INSERT succeeds inside Shop A tenant transaction
    await withTenantTx(shopAOwnerCtx, async (trx) => {
      const [inserted] = await trx('audit_logs')
        .insert({
          shop_id: SEED_IDS.shops.shopA,
          actor_id: SEED_IDS.owners.ownerA,
          action: 'PHASE1_RLS_TEST',
          entity_type: 'ORDER',
          entity_id: orderAId,
          old_value: null,
          new_value: { codAmount: 150000 },
        })
        .returning('id');
      auditLogId = inserted.id;
      expect(typeof auditLogId).toBe('number');
    });

    // UPDATE rejected by trigger for Shop Owner
    await expect(
      withTenantTx(shopAOwnerCtx, async (trx) => {
        await trx('audit_logs').where({ id: auditLogId }).update({ action: 'TAMPERED' });
      }),
    ).rejects.toThrow(/audit_logs is append-only/);

    // DELETE rejected by trigger for Shop Owner
    await expect(
      withTenantTx(shopAOwnerCtx, async (trx) => {
        await trx('audit_logs').where({ id: auditLogId }).del();
      }),
    ).rejects.toThrow(/audit_logs is append-only/);

    // Even SUPER_ADMIN cannot UPDATE or DELETE audit_logs
    await expect(
      withTenantTx(superAdminCtx, async (trx) => {
        await trx('audit_logs').where({ id: auditLogId }).update({ action: 'ADMIN_TAMPER' });
      }),
    ).rejects.toThrow(/audit_logs is append-only/);

    await expect(
      withTenantTx(superAdminCtx, async (trx) => {
        await trx('audit_logs').where({ id: auditLogId }).del();
      }),
    ).rejects.toThrow(/audit_logs is append-only/);
  });
});
