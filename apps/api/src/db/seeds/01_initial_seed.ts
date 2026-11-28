import argon2 from 'argon2';
import type { Knex } from 'knex';
import { Role, ShopPlanTier, ShopStatus } from '@sme/shared-contracts';
import { SEED_DEFAULT_PASSWORD, SEED_IDS, SEED_PHONES } from '../seed-constants.js';

export async function seed(knex: Knex): Promise<void> {
  const passwordHash = await argon2.hash(SEED_DEFAULT_PASSWORD, {
    type: argon2.argon2id,
  });

  // 1. Seed 2 shops (Nha Trang realistic depot locations)
  await knex('shops')
    .insert([
      {
        id: SEED_IDS.shops.shopA,
        name: 'Cửa hàng Nước Suối Minh Tâm',
        phone: SEED_PHONES.ownerA,
        address_text: '45 Lê Thánh Tôn, Lộc Thọ, Nha Trang, Khánh Hòa',
        depot_location: knex.raw(
          'ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography',
          [109.1967, 12.2388],
        ),
        plan_tier: ShopPlanTier.PRO,
        status: ShopStatus.ACTIVE,
      },
      {
        id: SEED_IDS.shops.shopB,
        name: 'Tạp hóa Phương Nam',
        phone: SEED_PHONES.ownerB,
        address_text: '128 Đường 2/4, Vĩnh Hải, Nha Trang, Khánh Hòa',
        depot_location: knex.raw(
          'ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography',
          [109.1895, 12.2625],
        ),
        plan_tier: ShopPlanTier.BASIC,
        status: ShopStatus.ACTIVE,
      },
    ])
    .onConflict('id')
    .ignore();

  // 2. Seed 1 SUPER_ADMIN, 2 SHOP_OWNER, 4 SHIPPER
  await knex('users')
    .insert([
      {
        id: SEED_IDS.superAdmin,
        shop_id: null,
        role: Role.SUPER_ADMIN,
        full_name: 'Quản trị Hệ thống',
        phone: SEED_PHONES.superAdmin,
        password_hash: passwordHash,
        is_active: true,
      },
      {
        id: SEED_IDS.owners.ownerA,
        shop_id: SEED_IDS.shops.shopA,
        role: Role.SHOP_OWNER,
        full_name: 'Nguyễn Minh Tâm',
        phone: SEED_PHONES.ownerA,
        password_hash: passwordHash,
        is_active: true,
      },
      {
        id: SEED_IDS.owners.ownerB,
        shop_id: SEED_IDS.shops.shopB,
        role: Role.SHOP_OWNER,
        full_name: 'Trần Phương Nam',
        phone: SEED_PHONES.ownerB,
        password_hash: passwordHash,
        is_active: true,
      },
      {
        id: SEED_IDS.shippers.shipperA1,
        shop_id: SEED_IDS.shops.shopA,
        role: Role.SHIPPER,
        full_name: 'Lê Văn Hùng',
        phone: SEED_PHONES.shipperA1,
        password_hash: passwordHash,
        is_active: true,
      },
      {
        id: SEED_IDS.shippers.shipperA2,
        shop_id: SEED_IDS.shops.shopA,
        role: Role.SHIPPER,
        full_name: 'Phạm Quốc Bảo',
        phone: SEED_PHONES.shipperA2,
        password_hash: passwordHash,
        is_active: true,
      },
      {
        id: SEED_IDS.shippers.shipperB1,
        shop_id: SEED_IDS.shops.shopB,
        role: Role.SHIPPER,
        full_name: 'Võ Thành Đạt',
        phone: SEED_PHONES.shipperB1,
        password_hash: passwordHash,
        is_active: true,
      },
      {
        id: SEED_IDS.shippers.shipperB2,
        shop_id: SEED_IDS.shops.shopB,
        role: Role.SHIPPER,
        full_name: 'Đặng Hoàng Long',
        phone: SEED_PHONES.shipperB2,
        password_hash: passwordHash,
        is_active: true,
      },
    ])
    .onConflict('id')
    .ignore();
}
