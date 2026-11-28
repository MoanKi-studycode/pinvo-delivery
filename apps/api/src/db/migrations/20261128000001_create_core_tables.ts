import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
    CREATE EXTENSION IF NOT EXISTS "postgis";

    -- 1. Hộ kinh doanh / Doanh nghiệp (Tenant)
    CREATE TABLE shops (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      name VARCHAR(150) NOT NULL,
      phone VARCHAR(20) NOT NULL UNIQUE,
      address_text TEXT,
      depot_location GEOGRAPHY(Point, 4326),
      plan_tier VARCHAR(30) NOT NULL DEFAULT 'BASIC' CHECK (plan_tier IN ('FREE', 'BASIC', 'PRO')),
      status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- 2. Người dùng (3 vai trò: SUPER_ADMIN, SHOP_OWNER, SHIPPER)
    CREATE TABLE users (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      shop_id UUID REFERENCES shops(id) ON DELETE CASCADE,
      role VARCHAR(20) NOT NULL CHECK (role IN ('SUPER_ADMIN', 'SHOP_OWNER', 'SHIPPER')),
      full_name VARCHAR(120) NOT NULL,
      phone VARCHAR(20) NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      fcm_token TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX idx_users_shop_role ON users(shop_id, role);

    -- 3. Kho Khách hàng theo từng Shop
    CREATE TABLE customers (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      phone VARCHAR(20) NOT NULL,
      full_name VARCHAR(120),
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (shop_id, phone)
    );
    CREATE INDEX idx_customers_shop_phone ON customers(shop_id, phone);

    -- 4. Kho Tọa độ chuẩn (1 khách có nhiều địa chỉ)
    CREATE TABLE customer_addresses (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      label VARCHAR(50) NOT NULL DEFAULT 'Nhà riêng',
      address_text TEXT NOT NULL,
      location GEOGRAPHY(Point, 4326) NOT NULL,
      coord_source VARCHAR(30) NOT NULL CHECK (
        coord_source IN ('ZALO_LINK', 'ZALO_OA', 'SHIPPER_VERIFIED', 'GEOCODED', 'MANUAL_PIN')
      ),
      delivery_note TEXT,
      is_default BOOLEAN NOT NULL DEFAULT FALSE,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX idx_customer_addresses_customer ON customer_addresses(shop_id, customer_id);
    CREATE INDEX idx_customer_addresses_geo ON customer_addresses USING GIST (location);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS customer_addresses;
    DROP TABLE IF EXISTS customers;
    DROP TABLE IF EXISTS users;
    DROP TABLE IF EXISTS shops;
  `);
}
