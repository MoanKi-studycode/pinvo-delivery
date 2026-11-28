import argon2 from 'argon2';
import { ErrorCode, Role, ShopStatus, type LatLng } from '@sme/shared-contracts';
import { AppError } from '../../common/errors.js';
import { withTenantTx, type TenantUserContext } from '../../config/db.js';
import { env } from '../../config/env.js';
import {
  deleteKeysByPattern,
  parseDurationToSeconds,
  redis,
  revokedUserKey,
} from '../../config/redis.js';
import { writeAuditLog } from '../audit/audit.service.js';
import type {
  CreateShipperBody,
  CreateShopBody,
  ListShopsQuery,
  UpdateShopBody,
} from './shop.schema.js';

interface ShopRow {
  id: string;
  name: string;
  phone: string;
  address_text: string | null;
  lat: number | null;
  lng: number | null;
  plan_tier: string;
  status: string;
  created_at: Date;
  updated_at: Date;
}

export interface ShopDto {
  id: string;
  name: string;
  phone: string;
  addressText: string | null;
  depotLocation: LatLng | null;
  planTier: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShipperDto {
  id: string;
  fullName: string;
  phone: string;
  isActive: boolean;
  createdAt?: string;
}

function mapShopRow(row: ShopRow): ShopDto {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    addressText: row.address_text,
    depotLocation:
      row.lat !== null && row.lng !== null ? { lat: Number(row.lat), lng: Number(row.lng) } : null,
    planTier: row.plan_tier,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function isPgUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === '23505';
}

export async function listShops(
  user: TenantUserContext,
  query: ListShopsQuery,
): Promise<{ items: ShopDto[]; total: number }> {
  return withTenantTx(user, async (trx) => {
    const baseQuery = trx('shops');
    if (query.status) {
      baseQuery.where('status', query.status);
    }

    const countRow = await baseQuery.clone().count<{ count: number }>('* as count').first();
    const rows = await baseQuery
      .clone()
      .select<ShopRow[]>(
        'id',
        'name',
        'phone',
        'address_text',
        trx.raw('ST_Y(depot_location::geometry) AS lat'),
        trx.raw('ST_X(depot_location::geometry) AS lng'),
        'plan_tier',
        'status',
        'created_at',
        'updated_at',
      )
      .orderBy('created_at', 'desc')
      .limit(query.limit)
      .offset((query.page - 1) * query.limit);

    return {
      items: rows.map(mapShopRow),
      total: Number(countRow?.count ?? 0),
    };
  });
}

export async function getShopById(user: TenantUserContext, shopId: string): Promise<ShopDto> {
  return withTenantTx(user, async (trx) => {
    const row = await trx('shops')
      .where({ id: shopId })
      .select<ShopRow | undefined>(
        'id',
        'name',
        'phone',
        'address_text',
        trx.raw('ST_Y(depot_location::geometry) AS lat'),
        trx.raw('ST_X(depot_location::geometry) AS lng'),
        'plan_tier',
        'status',
        'created_at',
        'updated_at',
      )
      .first();

    if (!row) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Shop not found');
    }
    return mapShopRow(row);
  });
}

export async function createShopWithOwner(
  user: TenantUserContext,
  input: CreateShopBody,
): Promise<{ shop: ShopDto; owner: { id: string; fullName: string; phone: string; role: Role } }> {
  const passwordHash = await argon2.hash(input.ownerPassword, { type: argon2.argon2id });
  const ownerPhone = input.ownerPhone ?? input.phone;

  try {
    return await withTenantTx(user, async (trx) => {
      const [insertedShop] = await trx('shops')
        .insert({
          name: input.name,
          phone: input.phone,
          address_text: input.addressText ?? null,
          depot_location: input.depotLocation
            ? trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
                input.depotLocation.lng,
                input.depotLocation.lat,
              ])
            : null,
          plan_tier: input.planTier,
          status: ShopStatus.ACTIVE,
        })
        .returning<{ id: string }[]>('id');

      const shopId = insertedShop!.id;

      const [ownerRow] = await trx('users')
        .insert({
          shop_id: shopId,
          role: Role.SHOP_OWNER,
          full_name: input.ownerFullName,
          phone: ownerPhone,
          password_hash: passwordHash,
          is_active: true,
        })
        .returning<{ id: string; full_name: string; phone: string; role: Role }[]>([
          'id',
          'full_name',
          'phone',
          'role',
        ]);

      await writeAuditLog(trx, {
        shopId,
        actorId: user.id ?? null,
        action: 'SHOP_CREATED',
        entityType: 'SHOP',
        entityId: shopId,
        newValue: {
          name: input.name,
          phone: input.phone,
          planTier: input.planTier,
          ownerId: ownerRow!.id,
        },
      });

      const shopRow = await trx('shops')
        .where({ id: shopId })
        .select<ShopRow>(
          'id',
          'name',
          'phone',
          'address_text',
          trx.raw('ST_Y(depot_location::geometry) AS lat'),
          trx.raw('ST_X(depot_location::geometry) AS lng'),
          'plan_tier',
          'status',
          'created_at',
          'updated_at',
        )
        .first();

      return {
        shop: mapShopRow(shopRow!),
        owner: {
          id: ownerRow!.id,
          fullName: ownerRow!.full_name,
          phone: ownerRow!.phone,
          role: ownerRow!.role,
        },
      };
    });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(409, ErrorCode.PHONE_EXISTS, 'Phone number is already registered');
    }
    throw err;
  }
}

export async function updateShop(
  user: TenantUserContext,
  shopId: string,
  input: UpdateShopBody,
): Promise<ShopDto> {
  return withTenantTx(user, async (trx) => {
    const existing = await trx('shops')
      .where({ id: shopId })
      .forUpdate()
      .select<{ id: string; name: string; plan_tier: string; status: string } | undefined>(
        'id',
        'name',
        'plan_tier',
        'status',
      )
      .first();

    if (!existing) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Shop not found');
    }

    const patch: Record<string, unknown> = {
      updated_at: trx.fn.now(),
    };
    if (input.name !== undefined) patch.name = input.name;
    if (input.addressText !== undefined) patch.address_text = input.addressText;
    if (input.planTier !== undefined) patch.plan_tier = input.planTier;
    if (input.status !== undefined) patch.status = input.status;
    if (input.depotLocation !== undefined) {
      patch.depot_location = input.depotLocation
        ? trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
            input.depotLocation.lng,
            input.depotLocation.lat,
          ])
        : null;
    }

    await trx('shops').where({ id: shopId }).update(patch);

    await writeAuditLog(trx, {
      shopId,
      actorId: user.id ?? null,
      action: input.status === ShopStatus.SUSPENDED ? 'SHOP_SUSPENDED' : 'SHOP_UPDATED',
      entityType: 'SHOP',
      entityId: shopId,
      oldValue: {
        name: existing.name,
        planTier: existing.plan_tier,
        status: existing.status,
      },
      newValue: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.planTier !== undefined ? { planTier: input.planTier } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
    });

    const updated = await trx('shops')
      .where({ id: shopId })
      .select<ShopRow>(
        'id',
        'name',
        'phone',
        'address_text',
        trx.raw('ST_Y(depot_location::geometry) AS lat'),
        trx.raw('ST_X(depot_location::geometry) AS lng'),
        'plan_tier',
        'status',
        'created_at',
        'updated_at',
      )
      .first();

    return mapShopRow(updated!);
  });
}

export async function listShopShippers(user: TenantUserContext): Promise<ShipperDto[]> {
  return withTenantTx(user, async (trx) => {
    const rows = await trx('users')
      .where({ role: Role.SHIPPER })
      .select<{ id: string; full_name: string; phone: string; is_active: boolean; created_at: Date }[]>(
        'id',
        'full_name',
        'phone',
        'is_active',
        'created_at',
      )
      .orderBy('created_at', 'desc');

    return rows.map((row) => ({
      id: row.id,
      fullName: row.full_name,
      phone: row.phone,
      isActive: row.is_active,
      createdAt: new Date(row.created_at).toISOString(),
    }));
  });
}

export async function createShopShipper(
  user: TenantUserContext,
  input: CreateShipperBody,
): Promise<ShipperDto> {
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });

  try {
    return await withTenantTx(user, async (trx) => {
      const [inserted] = await trx('users')
        .insert({
          shop_id: user.shopId,
          role: Role.SHIPPER,
          full_name: input.fullName,
          phone: input.phone,
          password_hash: passwordHash,
          is_active: true,
        })
        .returning<{ id: string; full_name: string; phone: string; is_active: boolean }[]>([
          'id',
          'full_name',
          'phone',
          'is_active',
        ]);

      await writeAuditLog(trx, {
        shopId: user.shopId,
        actorId: user.id ?? null,
        action: 'SHIPPER_CREATED',
        entityType: 'USER',
        entityId: inserted!.id,
        newValue: { fullName: inserted!.full_name, phone: inserted!.phone },
      });

      return {
        id: inserted!.id,
        fullName: inserted!.full_name,
        phone: inserted!.phone,
        isActive: inserted!.is_active,
      };
    });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(409, ErrorCode.PHONE_EXISTS, 'Phone number is already registered');
    }
    throw err;
  }
}

export async function revokeShopShipper(
  user: TenantUserContext,
  shipperId: string,
): Promise<{ revoked: true }> {
  await withTenantTx(user, async (trx) => {
    const shipper = await trx('users')
      .where({ id: shipperId, role: Role.SHIPPER })
      .forUpdate()
      .select<{ id: string; is_active: boolean } | undefined>('id', 'is_active')
      .first();

    if (!shipper) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Shipper not found');
    }

    await trx('users').where({ id: shipperId }).update({
      is_active: false,
      updated_at: trx.fn.now(),
    });

    await writeAuditLog(trx, {
      shopId: user.shopId,
      actorId: user.id ?? null,
      action: 'SHIPPER_REVOKED',
      entityType: 'USER',
      entityId: shipperId,
      oldValue: { isActive: shipper.is_active },
      newValue: { isActive: false },
    });
  });

  // Immediately invalidate all refresh tokens and set short-lived access revocation flag in Redis
  await deleteKeysByPattern(`refresh_token:${shipperId}:*`);
  const accessTtlSeconds = parseDurationToSeconds(env.JWT_ACCESS_EXPIRES_IN);
  await redis.set(revokedUserKey(shipperId), '1', 'EX', accessTtlSeconds);

  return { revoked: true };
}
