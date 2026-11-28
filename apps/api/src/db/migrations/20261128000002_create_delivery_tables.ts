import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    -- 5. Chuyến giao hàng (Hỗ trợ nhiều chuyến/ngày cho 1 shipper)
    CREATE TABLE routes (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      shipper_id UUID NOT NULL REFERENCES users(id),
      trip_date DATE NOT NULL,
      trip_sequence INT NOT NULL DEFAULT 1,
      status VARCHAR(20) NOT NULL DEFAULT 'PLANNED' CHECK (
        status IN ('PLANNED', 'IN_PROGRESS', 'COMPLETED')
      ),
      route_geometry TEXT,
      has_hazard_fallback BOOLEAN NOT NULL DEFAULT FALSE,
      total_distance_m INT NOT NULL DEFAULT 0,
      started_at TIMESTAMPTZ,
      completed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (shop_id, shipper_id, trip_date, trip_sequence)
    );
    CREATE INDEX idx_routes_shipper_date ON routes(shop_id, shipper_id, trip_date);

    -- 6. Đơn hàng
    CREATE TABLE orders (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      customer_id UUID NOT NULL REFERENCES customers(id),
      address_id UUID REFERENCES customer_addresses(id),
      assigned_shipper_id UUID REFERENCES users(id),
      route_id UUID REFERENCES routes(id) ON DELETE SET NULL,
      idempotency_key VARCHAR(100) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'CREATED' CHECK (
        status IN ('CREATED', 'ASSIGNED', 'PICKED_UP', 'DELIVERED', 'FAILED', 'CANCELLED')
      ),
      cod_amount BIGINT NOT NULL DEFAULT 0 CHECK (cod_amount >= 0),
      shipping_fee BIGINT NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
      shipping_payer VARCHAR(20) NOT NULL DEFAULT 'RECEIVER' CHECK (
        shipping_payer IN ('SENDER', 'RECEIVER')
      ),
      time_window_start TIMESTAMPTZ,
      time_window_end TIMESTAMPTZ,
      delivery_address_text TEXT NOT NULL,
      delivery_location GEOGRAPHY(Point, 4326) NOT NULL,
      delivery_note TEXT,
      pod_photo_key TEXT,
      fail_reason TEXT,
      sync_conflict_flag BOOLEAN NOT NULL DEFAULT FALSE,
      delivered_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (shop_id, idempotency_key)
    );
    CREATE INDEX idx_orders_shop_status ON orders(shop_id, status, created_at DESC);
    CREATE INDEX idx_orders_shipper_status ON orders(shop_id, assigned_shipper_id, status);
    CREATE INDEX idx_orders_geo ON orders USING GIST (delivery_location);

    -- 7. Thứ tự điểm dừng trên tuyến
    CREATE TABLE route_stops (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      route_id UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
      order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      stop_order INT NOT NULL,
      eta TIMESTAMPTZ,
      arrived_at TIMESTAMPTZ,
      UNIQUE (route_id, order_id)
    );
    CREATE INDEX idx_route_stops_route ON route_stops(route_id, stop_order);

    -- 8. Lịch sử chuyển đơn giữa shipper giữa ca
    CREATE TABLE order_reassignments (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      from_shipper_id UUID REFERENCES users(id),
      to_shipper_id UUID NOT NULL REFERENCES users(id),
      reassigned_by UUID NOT NULL REFERENCES users(id),
      reason TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- 9. Đối soát COD 2 chiều
    CREATE TABLE cod_settlements (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      shipper_id UUID NOT NULL REFERENCES users(id),
      route_id UUID REFERENCES routes(id),
      settlement_date DATE NOT NULL,
      total_cod_goods BIGINT NOT NULL DEFAULT 0,
      total_shipping_collected BIGINT NOT NULL DEFAULT 0,
      status VARCHAR(25) NOT NULL DEFAULT 'SHIPPER_SUBMITTED' CHECK (
        status IN ('SHIPPER_SUBMITTED', 'SHOP_CONFIRMED', 'DISPUTED')
      ),
      submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      confirmed_by UUID REFERENCES users(id),
      confirmed_at TIMESTAMPTZ,
      note TEXT
    );
    CREATE INDEX idx_cod_shop_date ON cod_settlements(shop_id, settlement_date, shipper_id);

    -- 10. Vùng ngập lụt / kẹt xe (TTL tự hết hạn)
    CREATE TABLE hazard_zones (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      reported_by UUID NOT NULL REFERENCES users(id),
      hazard_type VARCHAR(20) NOT NULL CHECK (hazard_type IN ('FLOOD', 'TRAFFIC', 'ROAD_BLOCK')),
      center_point GEOGRAPHY(Point, 4326) NOT NULL,
      area GEOGRAPHY(Polygon, 4326) NOT NULL,
      photo_key TEXT,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      expires_at TIMESTAMPTZ NOT NULL,
      dismissed_by UUID REFERENCES users(id),
      dismissed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX idx_hazards_active ON hazard_zones(shop_id, is_active, expires_at);
    CREATE INDEX idx_hazards_geo ON hazard_zones USING GIST (area);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS hazard_zones;
    DROP TABLE IF EXISTS cod_settlements;
    DROP TABLE IF EXISTS order_reassignments;
    DROP TABLE IF EXISTS route_stops;
    DROP TABLE IF EXISTS orders;
    DROP TABLE IF EXISTS routes;
  `);
}
