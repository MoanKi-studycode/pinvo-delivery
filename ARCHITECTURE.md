# ARCHITECTURE.md — Kiến trúc Hệ thống, CSDL & Hợp đồng API

---

## 1. Sơ đồ Luồng Dữ liệu (Data Flow)

### 1.1. Kiến trúc tổng thể (VPS 2GB RAM + Cloud APIs)
```mermaid
flowchart LR
    subgraph Clients
        MA[Flutter Android App\nShop Owner & Shipper\nDrift SQLite + MapLibre]
        WA[React Web Admin\nSuper Admin & Desktop Shop]
    end

    subgraph VPS["VPS 2GB RAM (Docker Compose)"]
        PROXY[Caddy/Nginx TLS]
        API[Fastify 5 API - 512m\nAuth + RLS + SSRF Guard]
        PG[(PostgreSQL 16 + PostGIS - 768m\nRow Level Security)]
        RD[(Redis 7 - 128m\nTokens, Cache, BullMQ)]
    end

    subgraph Cloud["External Managed Services"]
        GEO[Goong / VIETMAP API\nGeocoding & Traffic]
        ORS[OpenRouteService API\navoid_polygons]
        R2[(Cloudflare R2 / S3\nPOD Photos)]
        FCM[Firebase Cloud Messaging\nPush Notifications]
    end

    MA -->|HTTPS JSON + JWT| PROXY
    WA -->|HTTPS JSON + JWT| PROXY
    PROXY --> API
    API -->|withTenantTx SET LOCAL| PG
    API --> RD
    API -->|Geocode new address| GEO
    API -->|Route + avoid_polygons| ORS
    API -->|Presigned Upload URL| R2
    MA -.->|Direct Upload Compressed POD| R2
    API -->|Dispatch & Hazard Push| FCM
    FCM -.->|Push Alert| MA
```

### 1.2. Luồng Tách Tọa độ Zalo & Chống SSRF
```mermaid
sequenceDiagram
    participant U as Chủ Shop (Flutter/Web)
    participant API as Fastify /orders/parse-zalo
    participant SSRF as SSRF Guard
    participant GM as maps.app.goo.gl
    participant PG as PostGIS (RLS)

    U->>API: POST rawText (tin nhắn + link Zalo)
    API->>API: Tách SĐT + URL bằng Regex
    API->>SSRF: resolveSafeMapUrl(url)
    SSRF->>SSRF: Check allowlist domain + DNS lookup (chặn Private IP)
    SSRF->>GM: HEAD/GET (redirect: manual, max 3 hops, timeout 3s)
    GM-->>SSRF: 302 Location -> full Google Maps URL
    SSRF-->>API: Safe Expanded URL
    API->>API: Extract lat/lng (ưu tiên !3d!4d -> q=/ll= -> @lat,lng)
    API->>PG: Tra cứu customer + customer_addresses theo SĐT & ST_Distance
    PG-->>API: matchedCustomer + distanceWarningMeters
    API-->>U: 200 OK { phone, note, location, matchedCustomer, distanceWarningMeters }
```

### 1.3. Luồng Định tuyến Né Ngập & Fallback
```mermaid
sequenceDiagram
    participant API as Routing Service
    participant PG as PostGIS
    participant ORS as OpenRouteService API
    participant FB as Fallback Provider (ORS/Goong)

    API->>PG: Lấy danh sách orders + active hazard_zones (expires_at > NOW())
    API->>API: Balanced K-Means phân cụm + 2-Opt ưu tiên Time Windows
    API->>ORS: POST /v2/directions (coordinates + options.avoid_polygons)
    alt ORS thành công
        ORS-->>API: Polyline + ETA (has_hazard_fallback = false)
    else ORS lỗi / vùng ngập bọc điểm giao / timeout
        API->>FB: Yêu cầu tuyến thường (không avoid_polygons)
        FB-->>API: Polyline + ETA
        API->>API: Set has_hazard_fallback = true + ghi warning
    end
    API->>PG: Lưu routes + route_stops & Push FCM tới Shipper
```

---

## 2. Thiết kế Database Schema (PostgreSQL 16 + PostGIS 3.4 + RLS)

### 2.1. Extensions & Role nền tảng
```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";
```

### 2.2. DDL Chi tiết các bảng
```sql
-- 1. Hộ kinh doanh / Doanh nghiệp (Tenant)
CREATE TABLE shops (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(20) NOT NULL UNIQUE,
    address_text TEXT,
    depot_location GEOGRAPHY(Point, 4326),
    plan_tier VARCHAR(30) NOT NULL DEFAULT 'BASIC', -- FREE | BASIC | PRO
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',   -- ACTIVE | SUSPENDED
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Người dùng (3 vai trò)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    shop_id UUID REFERENCES shops(id) ON DELETE CASCADE, -- NULL cho SUPER_ADMIN
    role VARCHAR(20) NOT NULL CHECK (role IN ('SUPER_ADMIN', 'SHOP_OWNER', 'SHIPPER')),
    full_name VARCHAR(120) NOT NULL,
    phone VARCHAR(20) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL, -- Argon2id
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

-- 4. Kho Tọa độ chuẩn (1 khách có nhiều địa chỉ: Nhà riêng, Công ty...)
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

-- 5. Chuyến giao hàng (Hỗ trợ nhiều chuyến/ngày cho 1 shipper)
CREATE TABLE routes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    shipper_id UUID NOT NULL REFERENCES users(id),
    trip_date DATE NOT NULL,
    trip_sequence INT NOT NULL DEFAULT 1,
    status VARCHAR(20) NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED', 'IN_PROGRESS', 'COMPLETED')),
    route_geometry TEXT, -- Encoded polyline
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
    shipping_payer VARCHAR(20) NOT NULL DEFAULT 'RECEIVER' CHECK (shipping_payer IN ('SENDER', 'RECEIVER')),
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
    area GEOGRAPHY(Polygon, 4326) NOT NULL, -- Buffer 50-100m quanh center_point
    photo_key TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at TIMESTAMPTZ NOT NULL,        -- Mặc định NOW() + INTERVAL '2 hours 30 minutes'
    dismissed_by UUID REFERENCES users(id),
    dismissed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_hazards_active ON hazard_zones(shop_id, is_active, expires_at);
CREATE INDEX idx_hazards_geo ON hazard_zones USING GIST (area);

-- 11. Audit Logs (Append-Only)
CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    shop_id UUID REFERENCES shops(id) ON DELETE SET NULL,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(60) NOT NULL,
    entity_type VARCHAR(40) NOT NULL,
    entity_id UUID,
    old_value JSONB,
    new_value JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_shop_time ON audit_logs(shop_id, created_at DESC);

-- Chặn UPDATE/DELETE trên audit_logs ở tầng DB
CREATE OR REPLACE FUNCTION prevent_audit_modification() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_append_only
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_audit_modification();
```

### 2.3. Row Level Security (RLS) Policy Mẫu
Áp dụng cho tất cả bảng có `shop_id` (`customers`, `customer_addresses`, `routes`, `orders`, `route_stops`, `order_reassignments`, `cod_settlements`, `hazard_zones`, `audit_logs`):
```sql
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_orders ON orders
USING (
    current_setting('app.is_super_admin', true) = 'true'
    OR shop_id = NULLIF(current_setting('app.current_shop_id', true), '')::uuid
)
WITH CHECK (
    current_setting('app.is_super_admin', true) = 'true'
    OR shop_id = NULLIF(current_setting('app.current_shop_id', true), '')::uuid
);
```

---

## 3. Đặc tả API Endpoints (`/api/v1`)

### 3.1. Auth & Quản lý tài khoản
| Method | Route | Quyền | Request Payload | Response & Status |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Public | `{ "phone": "0905111222", "password": "..." }` | `200` `{ accessToken, refreshToken, user: { id, role, shopId, fullName } }` / `401 INVALID_CREDENTIALS` |
| `POST` | `/auth/refresh` | Public | `{ "refreshToken": "..." }` | `200` `{ accessToken, refreshToken }` / `401 TOKEN_REVOKED` |
| `POST` | `/auth/logout` | Auth | `{ "refreshToken": "..." }` | `200` `{ ok: true }` |
| `POST` | `/shops/shippers` | `SHOP_OWNER` | `{ "fullName": "...", "phone": "...", "password": "..." }` | `201` `{ id, fullName, phone, isActive }` / `409 PHONE_EXISTS` |
| `POST` | `/shops/shippers/:id/revoke` | `SHOP_OWNER` | `{}` | `200` `{ revoked: true }` (vô hiệu hóa user + xóa Redis tokens) |

### 3.2. Tách tọa độ Zalo & Kho Khách hàng
* **`POST /orders/parse-zalo`** (`SHOP_OWNER`)
  * Request: `{ "rawText": "Anh Hùng 0905123456 2 thùng nước https://maps.app.goo.gl/xyz" }`
  * Response `200`:
    ```json
    {
      "success": true,
      "data": {
        "phone": "0905123456",
        "note": "Anh Hùng 2 thùng nước",
        "location": { "lat": 12.2388, "lng": 109.1967 },
        "coordSource": "ZALO_LINK",
        "matchedCustomer": {
          "id": "uuid",
          "fullName": "Anh Hùng",
          "defaultAddress": { "id": "uuid", "label": "Nhà riêng", "location": { "lat": 12.2385, "lng": 109.1965 } }
        },
        "distanceWarningMeters": 39
      }
    }
    ```
  * Lỗi: `400 SSRF_BLOCKED_URL` (link ngoài allowlist / IP nội bộ), `200` với `location: null` nếu link hỏng nhưng vẫn giữ `phone` và `note`.

### 3.3. Đơn hàng, Chuyển Shipper & Đồng bộ Offline
* **`POST /orders`** (`SHOP_OWNER`) — Header bắt buộc: `Idempotency-Key: <uuid>`
  * Request: `{ "customerPhone": "0905123456", "customerName": "Anh Hùng", "addressLabel": "Nhà riêng", "addressText": "...", "location": { "lat": 12.2388, "lng": 109.1967 }, "coordSource": "ZALO_LINK", "codAmount": 150000, "shippingFee": 20000, "shippingPayer": "RECEIVER", "timeWindowStart": "2026-11-28T07:00:00Z", "timeWindowEnd": "2026-11-28T09:00:00Z", "deliveryNote": "Hẻm xe máy" }`
  * Response: `201` `{ id, status: "CREATED", ... }` (hoặc `200` trả đơn cũ nếu trùng `Idempotency-Key`).
* **`POST /orders/:id/reassign`** (`SHOP_OWNER`)
  * Request: `{ "toShipperId": "uuid", "reason": "Shipper cũ xe hư" }`
  * Response: `200` `{ orderId, fromShipperId, toShipperId, updatedRoutes: [...] }` / `409 ORDER_ALREADY_DELIVERED`.
* **`PATCH /orders/:id/status`** (`SHIPPER` / `SHOP_OWNER`)
  * Request: `{ "status": "DELIVERED", "podPhotoKey": "pod/shop1/ord1.webp", "verifiedLocation": { "lat": 12.2389, "lng": 109.1968 }, "updateCustomerCoord": true, "clientTimestamp": "2026-11-28T08:15:00Z" }`
  * Response: `200` `{ id, status, syncConflictFlag }`.
* **`POST /orders/sync-batch`** (`SHIPPER`)
  * Request: `{ "events": [ { "idempotencyKey": "uuid", "orderId": "uuid", "action": "DELIVERED", "podPhotoKey": "...", "clientTimestamp": "..." } ] }`
  * Response `200`: `{ "processed": [...], "conflicts": [ { "orderId": "...", "resolution": "POD_WINS", "syncConflictFlag": true } ] }`.

### 3.4. Phân tuyến, Né ngập, Media & Đối soát COD
* **`POST /routes/auto-assign`** (`SHOP_OWNER`)
  * Request: `{ "tripDate": "2026-11-28", "orderIds": ["uuid1", "uuid2"], "shipperIds": ["s1", "s2"] }`
  * Response `200`: `{ "routes": [ { "id": "uuid", "shipperId": "s1", "tripSequence": 1, "hasHazardFallback": false, "routeGeometry": "encoded...", "stops": [ { "orderId": "uuid1", "stopOrder": 1, "eta": "..." } ] } ] }`.
* **`POST /hazards`** (`SHIPPER` / `SHOP_OWNER`)
  * Request: `{ "hazardType": "FLOOD", "location": { "lat": 12.245, "lng": 109.192 }, "radiusMeters": 80, "ttlMinutes": 150, "photoKey": "hazard/..." }`
  * Response: `201` `{ id, expiresAt, isActive: true }`.
* **`PATCH /hazards/:id/dismiss`** (`SHOP_OWNER`) → `200` `{ id, isActive: false, dismissedAt }`.
* **`POST /media/presigned-upload`** (`SHIPPER` / `SHOP_OWNER`)
  * Request: `{ "purpose": "POD", "contentType": "image/webp", "sizeBytes": 210000 }`
  * Response: `200` `{ "uploadUrl": "https://...", "objectKey": "pod/...", "expiresInSeconds": 300 }`.
* **`POST /cod/settlements/submit`** (`SHIPPER`) → `201` `{ id, totalCodGoods, totalShippingCollected, status: "SHIPPER_SUBMITTED" }`.
* **`POST /cod/settlements/:id/confirm`** (`SHOP_OWNER`) → `200` `{ id, status: "SHOP_CONFIRMED", confirmedAt }`.
