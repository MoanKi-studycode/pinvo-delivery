# Pinvo Delivery (`sme-delivery-platform`)

> Nền tảng điều phối giao hàng chặng cuối (Last-Mile Delivery), định tuyến né vùng ngập/kẹt xe động, đối soát COD 2 chiều và vận hành **Offline-first** thiết kế chuyên biệt cho Hộ kinh doanh & Doanh nghiệp vừa và nhỏ (SME) tại Việt Nam — tối ưu chạy ổn định trên **VPS 2GB RAM** (~122.6 MiB RAM thực tế trên Docker).

[![Node.js](https://img.shields.io/badge/Node.js-22_LTS-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Fastify](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white)](https://fastify.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL_16-PostGIS_3.4-336791?logo=postgresql&logoColor=white)](https://postgis.net/)
[![React](https://img.shields.io/badge/React_18-Vite_6_%2B_MapLibre-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Flutter](https://img.shields.io/badge/Flutter_Android-Riverpod_%2B_Drift-02569B?logo=flutter&logoColor=white)](https://flutter.dev/)

---

## 1. Tổng quan Bài toán & Giải pháp

Các hộ kinh doanh phân phối địa phương (nước suối, gas, tạp hóa, thực phẩm tươi sống) thường nhận đơn trực tiếp qua tin nhắn Zalo, giao hàng trong các tuyến hẻm nhỏ mất sóng 4G và chịu ảnh hưởng nặng bởi ngập lụt/kẹt xe cục bộ. Các phần mềm quản lý vận tải lớn thường cồng kềnh, tốn chi phí hạ tầng cao và thiếu tối ưu cho quy trình thực tế tại Việt Nam.

**Pinvo Delivery** giải quyết trọn vẹn 5 bài toán cốt lõi trên một kiến trúc monorepo gọn nhẹ:

1. **Lên đơn siêu tốc từ Zalo:** Chia sẻ trực tiếp từ Zalo qua Android `ACTION_SEND` hoặc dán vào Web Admin (*Smart Paste*) để tự tách SĐT, giải mã link bản đồ rút gọn và khớp kho tọa độ khách quen.
2. **Định tuyến thông minh & Né ngập động:** Phân cụm cân bằng theo số shipper, tối ưu thứ tự theo khung giờ hẹn (*Time Windows*) và tự động né các vùng ngập/kẹt đang hoạt động.
3. **Vận hành Offline-first tại hẻm mất sóng:** App Android lưu tuyến cục bộ bằng Drift SQLite, nén ảnh POD ngay trên thiết bị (`<= 250KB`), tự đồng bộ khi có mạng và xử lý xung đột giữa ca theo quy tắc **POD-wins**.
4. **Đối soát COD 2 chiều minh bạch:** Tách bạch tiền hàng COD và phí ship thu khách bằng số nguyên `BIGINT` (VND), kết hợp nhật ký kiểm toán `audit_logs` chỉ ghi nối tiếp (*append-only*).
5. **Tối ưu chi phí hạ tầng & Bảo mật đa tầng:** Toàn bộ stack (`PostgreSQL + PostGIS`, `Redis`, `Fastify API`) chạy thực tế chỉ tốn **~122.63 MiB RAM** (nằm gọn dưới ngưỡng 1.5GB trên VPS 2GB RAM), cách ly dữ liệu bằng PostgreSQL **Row Level Security** và tuân thủ bảo vệ dữ liệu cá nhân.

---

## 2. Tính năng Cốt lõi

### Tách tọa độ Zalo & Kho Khách hàng chuẩn (PostGIS)
* Nhận chia sẻ trực tiếp từ Zalo (`android.intent.action.SEND`, `text/plain`) trên Android hoặc dán nhanh trên Web Admin (`POST /api/v1/orders/parse-zalo`).
* **SSRF Guard (`ssrf-guard.ts`):** Mọi URL tách từ tin nhắn đều phải qua danh sách domain cho phép (`ALLOWED_REDIRECT_DOMAINS`), kiểm tra DNS chặn toàn bộ IPv4/IPv6 private, loopback, link-local, metadata (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7`, `fe80::/10`, `::ffff:0:0/96`), theo dõi redirect thủ công tối đa 3 hop với timeout `3000ms` (trả `400 SSRF_BLOCKED_URL` nếu vi phạm).
* Trích xuất tọa độ theo thứ tự ưu tiên chính xác: `!3d!4d` → `q=/ll=` → `@lat,lng`. Nếu link hỏng, vẫn giữ `phone` và `note` kèm bản đồ mini MapLibre cho chủ shop chấm ghim thủ công.
* Tự động đối chiếu bảng `customers` theo SĐT và tính sai lệch vị trí bằng `PostGIS ST_Distance`; nếu lệch `> 200m`, UI gợi ý *"Lưu thành địa chỉ mới (VD: Công ty)"* hoặc *"Cập nhật địa chỉ cũ"*.
* Chống tạo đơn trùng khi mạng chập chờn bằng header bắt buộc `Idempotency-Key` (`POST /api/v1/orders`).

### Phân cụm đơn & Định tuyến Né vùng ngập/kẹt động
* **Báo ngập 1 chạm (`POST /api/v1/hazards`):** Shipper báo ngập/kẹt ngay tại GPS hiện tại, hệ thống tạo Polygon PostGIS bằng `ST_Buffer(center_point, radiusMeters)` (mặc định bán kính `80m`, TTL tự hết hạn sau `150 phút`) và đẩy Push FCM cảnh báo tới các shipper cùng shop qua BullMQ. Chủ shop có thể tắt sớm khi đường thông (`PATCH /api/v1/hazards/:id/dismiss`).
* **Bộ tối ưu tuyến (`modules/routing/optimizer`):**
  * **Balanced K-Means:** Chia cụm đơn hàng cân bằng theo số shipper được chọn (chênh lệch tối đa `<= 1` đơn).
  * **2-Opt có Time Windows:** Sắp xếp thứ tự điểm dừng có hàm phạt trễ `time_window_end`.
  * **OpenRouteService `avoid_polygons` + Fallback tự động:** Truyền GeoJSON `MultiPolygon` các vùng ngập đang hoạt động sang ORS; nếu ORS lỗi/timeout hoặc vùng ngập bao trùm điểm giao, hệ thống tự fallback sang tuyến thường, đặt `has_hazard_fallback = true` và hiển thị banner cảnh báo đỏ *"Tuyến có thể đi qua vùng ngập/kẹt — chú ý quan sát"* trên cả Web Admin và App Shipper.
* Hỗ trợ nhiều chuyến giao trong ngày (`trip_sequence` tự động tăng theo `(shop_id, shipper_id, trip_date)`).

### Chuyển đơn giữa ca & Offline-first (POD-wins)
* Chủ shop có thể chuyển đơn chưa giao giữa các shipper giữa ca (`POST /api/v1/orders/:id/reassign`, từ chối `409 ORDER_ALREADY_DELIVERED` nếu đã giao), tự cập nhật `route_stops`, ghi `order_reassignments` và `audit_logs`.
* App Android lưu cache tuyến giao vào **Drift SQLite** (`local_routes`, `local_orders`, `local_hazards`, `sync_queue`) để shipper vẫn xem điểm dừng, mở chỉ đường theo đúng tọa độ `lat,lng`, chụp ảnh POD và cập nhật tọa độ cửa nhà (`SHIPPER_VERIFIED`) khi mất sóng 4G.
* Khi có mạng trở lại, `OfflineSyncService` tự nén ảnh POD sang WebP `<= 250KB`, upload thẳng lên Cloudflare R2 / AWS S3 qua Presigned URL rồi đồng bộ qua `POST /api/v1/orders/sync-batch`.
* **Quy tắc xung đột POD-wins:** Nếu shipper cũ đã giao có ảnh POD khi offline nhưng chủ shop đã chuyển đơn sang shipper mới, server giữ trạng thái `DELIVERED` cho shipper đã có POD, tự gỡ điểm dừng khỏi tuyến shipper mới, bật `sync_conflict_flag = true` và ghi vết vào `audit_logs`.

### Đối soát COD 2 chiều & Audit Log bất biến
* Shipper gửi phiếu chốt sổ cuối ca (`POST /api/v1/cod/settlements/submit`), hệ thống tổng hợp trực tiếp bằng `BIGINT` (VND nguyên) tách riêng **Tiền hàng COD (`total_cod_goods`)** và **Phí ship khách trả (`total_shipping_collected`, `shipping_payer = 'RECEIVER'`)**.
* Chủ shop kiểm tiền và xác nhận (`POST /api/v1/cod/settlements/:id/confirm`), ghi `audit_logs` trong cùng transaction.
* Bảng `audit_logs` được bảo vệ ở tầng PostgreSQL bằng trigger `trg_audit_append_only` cấm mọi lệnh `UPDATE` và `DELETE` (kể cả đối với `SUPER_ADMIN`).

### Bảo mật đa tầng & Tuân thủ Google Play / Luật 91/2025/QH15
* **PostgreSQL Row Level Security (`ENABLE + FORCE RLS`):** Áp dụng đồng bộ trên toàn bộ 10 bảng có `shop_id` (`users`, `customers`, `customer_addresses`, `routes`, `orders`, `route_stops`, `order_reassignments`, `cod_settlements`, `hazard_zones`, `audit_logs`). Runtime API kết nối bằng role `app_user` (`NOSUPERUSER`, `NOBYPASSRLS`) và bắt buộc đi qua `withTenantTx()` (`SET LOCAL app.current_shop_id` / `app.is_super_admin`).
* **Thu hồi phiên Shipper tức thì:** Khi chủ shop khóa shipper (`POST /api/v1/shops/shippers/:id/revoke`), hệ thống xóa toàn bộ `refresh_token:<userId>:*` và set cờ `revoked_user:<userId>` trên Redis. Ngay khi nhận `401 TOKEN_REVOKED` (hoặc `403 SHOP_SUSPENDED`), Flutter `AuthInterceptor` lập tức gọi `wipeAllData()` xóa trắng Drift SQLite, tắt Foreground Location Service và đá về màn hình Login.
* **Che PII sau 24 giờ:** Đối với role `SHIPPER`, các đơn đã `DELIVERED` quá 24 giờ tự động được `pii-masker.ts` che SĐT thành `0905***123` và trả `deliveryLocation: null`.
* **Zero-RAM POD Upload:** Ảnh POD và ảnh báo ngập luôn upload thẳng từ client lên R2/S3 bằng Presigned PUT URL (`image/webp|image/jpeg`, `<= 500KB`, hết hạn `300s`), không đi qua RAM Node.js.
* **Chuẩn Google Play:** Chỉ sử dụng Foreground Location Service (`FOREGROUND_SERVICE_LOCATION`) khi shipper bấm *"Bắt đầu ca giao"*, tuyệt đối không khai báo quyền `ACCESS_BACKGROUND_LOCATION`.

---

## 3. Kiến trúc & Tech Stack

### Sơ đồ Kiến trúc Hệ thống

```mermaid
flowchart LR
    subgraph Clients["Ứng dụng Khách"]
        MA["Flutter Android App (Shop Owner & Shipper)\nRiverpod + Drift SQLite + MapLibre"]
        WA["React 18 Web Admin (Super Admin & Shop Owner)\nVite + Tailwind + MapLibre GL JS"]
    end

    subgraph VPS["VPS 2GB RAM (Docker Compose)"]
        API["Fastify 5 API (mem_limit 512m)\nAuth + RLS + SSRF Guard + BullMQ"]
        PG[("PostgreSQL 16 + PostGIS 3.4\nmem_limit 768m | FORCE RLS")]
        RD[("Redis 7 (mem_limit 128m)\nTokens, Revocation, BullMQ")]
    end

    subgraph Cloud["Dịch vụ Cloud Bên ngoài"]
        GEO["Goong / VIETMAP API\nGeocoding & Directions"]
        ORS["OpenRouteService API\navoid_polygons Routing"]
        R2[("Cloudflare R2 / AWS S3\nPOD & Hazard Photos")]
        FCM["Firebase Cloud Messaging\nDispatch & Hazard Push"]
    end

    MA -->|"HTTPS JSON + JWT"| API
    WA -->|"HTTPS JSON + JWT"| API
    API -->|"withTenantTx (SET LOCAL)"| PG
    API --> RD
    API -->|"Geocode / Fallback Route"| GEO
    API -->|"Route + avoid_polygons"| ORS
    API -->|"Presigned PUT URL"| R2
    MA -.->|"Direct Upload WebP <= 250KB"| R2
    API -->|"BullMQ -> Push Alert"| FCM
    FCM -.->|"Push Notification"| MA
```

### Bảng Tech Stack (đối chiếu từ `package.json` & `pubspec.yaml`)

| Thành phần | Công nghệ & Thư viện |
| :--- | :--- |
| **Monorepo & Runtime** | `pnpm` workspaces, Node.js `22 LTS`, TypeScript `5.x` (`strict: true`), Dart `3.5+` / Flutter `3.24+` (đã verify trên Flutter `3.50.1` / Dart `3.14.0`) |
| **Backend API (`@sme/api`)** | `fastify` v5, `fastify-type-provider-zod`, `zod`, `knex`, `pg`, `ioredis`, `bullmq`, `argon2` (`argon2id`), `@fastify/jwt`, `@fastify/cors`, `@fastify/rate-limit`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `firebase-admin` |
| **Database & Cache** | `PostgreSQL 16` + `PostGIS 3.4` (`postgis/postgis:16-3.4-alpine`), `Redis 7` (`redis:7-alpine`, `maxmemory 96mb`, `noeviction`) |
| **Web Admin (`@sme/web-admin`)** | `react` 18, `vite` 6, `typescript`, `tailwindcss` 3.4, `maplibre-gl` 5, `@tanstack/react-query` 5, `axios`, `react-router-dom` 6, `lucide-react` |
| **Mobile App (`apps/mobile`)** | `flutter_riverpod`, `riverpod_annotation`, `drift` + `sqlite3_flutter_libs`, `dio`, `maplibre_gl`, `geolocator`, `flutter_foreground_task`, `receive_sharing_intent`, `firebase_core`, `firebase_messaging`, `flutter_image_compress`, `go_router`, `connectivity_plus`, `url_launcher`, `image_picker`, `uuid` |
| **Shared Contracts (`@sme/shared-contracts`)** | Shared TypeScript types, Zod schemas, `ErrorCode`, `ApiResponse<T>`, `LatLng`, `OrderStatus`, `Role` |
| **Testing & Quality Gate** | Backend: `vitest`, `supertest`, `eslint`, `typescript-eslint`, `prettier` · Mobile: `flutter_test`, `mocktail`, `flutter_lints` |
| **Container & Backup** | Multi-stage Docker (`node:22-alpine` non-root), Docker Compose, `infra/backups/pg-backup.sh` (`pg_dump` + `gzip` + R2/S3) |

---

## 4. Cấu trúc Monorepo

```text
pinvo-delivery/
├── package.json                        # Root pnpm workspace scripts
├── pnpm-workspace.yaml                 # apps/* & packages/*
├── tsconfig.base.json                  # Strict TypeScript 5.x base config
├── .env.example                        # Template biến môi trường đầy đủ
├── ARCHITECTURE.md                     # Sơ đồ luồng dữ liệu, DDL, RLS & API specs
├── PRD.md                              # Use Cases (UC-01..UC-08) & Acceptance Criteria
├── apps/
│   ├── api/                            # Fastify 5 Backend API + Knex/PostGIS + BullMQ
│   │   ├── Dockerfile                  # Multi-stage Node 22 Alpine (non-root)
│   │   ├── knexfile.ts                 # Migrations/Seeds dùng DATABASE_ADMIN_URL
│   │   ├── src/
│   │   │   ├── config/                 # env.ts (Zod fail-fast), db.ts (withTenantTx), redis.ts
│   │   │   ├── plugins/                # auth.plugin.ts, error-handler, rate-limit
│   │   │   ├── common/                 # ssrf-guard.ts, pii-masker.ts, errors.ts, response.ts
│   │   │   ├── modules/                # auth, shops, customers, zalo-parser, orders,
│   │   │   │                           # routing (adapters + optimizer), hazards, media,
│   │   │   │                           # cod, notifications, audit
│   │   │   └── db/                     # 4 migrations (PostGIS + Trigger + FORCE RLS) & seeds
│   │   └── tests/                      # 8 Unit, Integration & 5-scenario E2E suites
│   ├── web-admin/                      # React 18 + Vite + Tailwind + MapLibre GL JS
│   │   └── src/
│   │       ├── api/                    # Axios client (auto 401 refresh) & typed endpoints
│   │       ├── components/             # AppShell, MapLibreView
│   │       ├── features/               # auth, super-admin, dispatch, cod
│   │       └── routes/                 # Role-based AppRouter (SUPER_ADMIN & SHOP_OWNER)
│   └── mobile/                         # Flutter Android (Shop Owner + Shipper)
│       ├── android/app/src/main/AndroidManifest.xml
│       ├── lib/
│       │   ├── core/                   # database (Drift), network (Dio + AuthInterceptor),
│       │   │                           # sync, location (Foreground Service), share (Zalo)
│       │   └── features/               # auth, shop, shipper
│       └── test/                       # Revocation wipe, Offline sync, Manifest security tests
├── packages/
│   └── shared-contracts/               # @sme/shared-contracts (TS types & Zod schemas)
└── infra/
    ├── docker-compose.yml              # Stack tối ưu VPS 2GB RAM (768m + 128m + 512m)
    ├── postgres/init.sql               # Bật postgis, uuid-ossp & tạo app_user (NOBYPASSRLS)
    └── backups/pg-backup.sh            # Cronjob backup .sql.gz lên Cloudflare R2 / AWS S3
```

---

## 5. Hướng dẫn Cài đặt & Chạy nhanh (Quick Start)

### Yêu cầu môi trường
* Node.js `>= 22.0.0` và `pnpm >= 9.0.0`
* Docker & Docker Compose v2
* Flutter SDK `>= 3.24` (cho `apps/mobile`)

### Bước 1: Cài dependencies & cấu hình biến môi trường

```bash
pnpm install
cp .env.example .env
```

Chỉnh sửa file `.env` theo môi trường máy của bạn (điền `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` >= 32 ký tự và đổi `POSTGRES_PORT` / `PORT` nếu cổng mặc định `5432` hoặc `3000` đang được dùng; ví dụ local dev dùng `POSTGRES_PORT=5433`, `PORT=3001`).

### Bước 2: Khởi chạy Backend Stack (PostgreSQL + PostGIS, Redis, Fastify API)

**Chạy toàn bộ stack bằng Docker Compose (khuyến nghị / giống production):**

```bash
# 1. Khởi chạy PostgreSQL & Redis trước
docker compose --env-file .env -f infra/docker-compose.yml up -d --wait postgres redis

# 2. Chạy migrations (4 files: PostGIS + Audit Trigger + FORCE RLS) và seed dữ liệu mẫu
pnpm --filter @sme/shared-contracts build
pnpm --filter @sme/api db:migrate
pnpm --filter @sme/api db:seed

# 3. Build & khởi chạy API container (non-root Node 22 Alpine)
docker compose --env-file .env -f infra/docker-compose.yml up -d --build --wait api
```

Hoặc chạy API ở chế độ hot-reload local:

```bash
pnpm --filter @sme/api dev
```

Kiểm tra nhanh API:

```bash
curl http://127.0.0.1:3001/health
```

### Bước 3: Chạy Web Admin (`http://localhost:5173`)

```bash
pnpm --filter @sme/web-admin dev
```

Mặc định Web Admin đọc `VITE_API_BASE_URL` (fallback `http://localhost:3001/api/v1`) và tự fallback sang OpenStreetMap raster tiles cho MapLibre GL JS nếu chưa cấu hình Goong MapTiles key.

### Bước 4: Chạy Flutter Android App (`apps/mobile`)

```bash
cd apps/mobile
flutter pub get
dart run build_runner build --delete-conflicting-outputs
```

* **Chạy trên thiết bị Android thật qua USB:** dùng `adb reverse` để thiết bị gọi trực tiếp API local trên máy tính:

  ```bash
  adb reverse tcp:3001 tcp:3001
  flutter run --dart-define=API_BASE_URL=http://127.0.0.1:3001/api/v1
  ```

* **Chạy trên Android Emulator:** mặc định đã cấu hình `http://10.0.2.2:3001/api/v1`:

  ```bash
  flutter run
  ```

### Tài khoản Seed Mẫu (Chỉ dùng cho Local Dev / Demo)

Toàn bộ tài khoản khởi tạo từ `pnpm --filter @sme/api db:seed` dùng chung mật khẩu dev **`SmeDelivery@2026`** (băm bằng `argon2id`):

| Vai trò (`Role`) | Số điện thoại | Hộ kinh doanh | Nền tảng hỗ trợ |
| :--- | :--- | :--- | :--- |
| `SUPER_ADMIN` | `0900000001` | Hệ thống | Web Admin |
| `SHOP_OWNER` | `0905100001` | Cửa hàng Nước Suối Minh Tâm (Shop A — `PRO`) | Web Admin & Android App |
| `SHOP_OWNER` | `0905200001` | Tạp hóa Phương Nam (Shop B — `BASIC`) | Web Admin & Android App |
| `SHIPPER` | `0905100101`, `0905100102` | Shop A | Android App (bị chặn trên Web Admin) |
| `SHIPPER` | `0905200101`, `0905200102` | Shop B | Android App (bị chặn trên Web Admin) |

---

## 6. Hiệu năng VPS 2GB RAM & Kiểm thử

### Mức tiêu thụ RAM thực tế đo bằng `docker stats --no-stream`

| Container | Image | RAM thực tế / Giới hạn cứng | % Giới hạn | Cấu hình tối ưu |
| :--- | :--- | :--- | :--- | :--- |
| `sme_postgres` | `postgis/postgis:16-3.4-alpine` | **68.81 MiB** / 768 MiB | 8.96% | `shared_buffers=192MB`, `max_connections=50` |
| `sme_redis` | `redis:7-alpine` | **7.37 MiB** / 128 MiB | 5.76% | `maxmemory 96mb`, `noeviction`, AOF |
| `sme_api` | `node:22-alpine` (non-root) | **46.45 MiB** / 512 MiB | 9.07% | `NODE_OPTIONS=--max-old-space-size=384` |
| **Tổng toàn stack** | **3/3 Healthy** | **~122.63 MiB** / **1,408 MiB** | **< 1.5 GB** | Dư tải an toàn trên VPS 2GB RAM |

### Lệnh chạy Quality Gate & Kiểm thử Toàn Monorepo

```bash
# 1. Shared Contracts (TypeScript strict)
pnpm --filter @sme/shared-contracts typecheck && pnpm --filter @sme/shared-contracts build

# 2. Backend API (40/40 tests: RLS, Audit Trigger, SSRF Guard, Zalo Parser,
#    PII Masker, Routing/ORS Fallback, Media Presigned URL, COD & 5 kịch bản E2E)
pnpm --filter @sme/api typecheck && pnpm --filter @sme/api lint && pnpm --filter @sme/api test

# 3. Web Admin (TypeScript strict + Production Vite Build)
pnpm --filter @sme/web-admin typecheck && pnpm --filter @sme/web-admin build

# 4. Mobile App Android (0 lint issues, 8/8 Unit/Widget/Security tests & release .aab)
cd apps/mobile
flutter analyze && flutter test
flutter build appbundle --release
```

### Sao lưu CSDL tự động trên VPS

Script [infra/backups/pg-backup.sh](infra/backups/pg-backup.sh) tự động chạy `pg_dump | gzip -9`, kiểm tra toàn vẹn `gzip -t`, đẩy lên Cloudflare R2 / AWS S3 (AWS CLI hoặc `rclone`) và giữ bản sao lưu theo `RETENTION_DAYS`:

```bash
chmod +x /opt/sme-delivery-platform/infra/backups/pg-backup.sh
# Thêm vào crontab (chạy 02:00 hàng ngày):
0 2 * * * /opt/sme-delivery-platform/infra/backups/pg-backup.sh >> /var/log/sme-pg-backup.log 2>&1
```

---

## 7. Ảnh chụp màn hình (Screenshots)

> Đặt ảnh chụp màn hình vào thư mục `docs/screenshots/` và cập nhật đường dẫn bên dưới.

### Web Admin (Desktop Dispatch, Super Admin & COD)

| Desktop Dispatch — Chia tuyến & Vùng ngập MapLibre | Smart Paste Zalo & Chấm ghim thủ công |
| :---: | :---: |
| ![Desktop Dispatch](docs/screenshots/web-dispatch.png) | ![Zalo Quick Order](docs/screenshots/web-zalo-paste.png) |

| Đối soát COD 2 chiều & Audit Logs | Quản trị Hộ kinh doanh (Super Admin) |
| :---: | :---: |
| ![COD & Audit](docs/screenshots/web-cod-audit.png) | ![Super Admin Shops](docs/screenshots/web-super-admin.png) |

### Flutter Android App (Shop Owner & Shipper Offline-First)

| Chủ Shop — Nhận Share Zalo & Tạo đơn | Shipper — Tuyến giao, Ca GPS & Báo ngập 1 chạm | Shipper — Chụp ảnh POD & Offline Sync |
| :---: | :---: | :---: |
| ![Mobile Shop Zalo](docs/screenshots/mobile-shop-zalo.png) | ![Mobile Shipper Route](docs/screenshots/mobile-shipper-route.png) | ![Mobile Shipper POD](docs/screenshots/mobile-shipper-pod.png) |

---

## 8. Tài liệu Kỹ thuật

* [ARCHITECTURE.md](ARCHITECTURE.md) — Kiến trúc luồng dữ liệu, DDL PostgreSQL + PostGIS + RLS và hợp đồng REST API `/api/v1`.
* [PRD.md](PRD.md) — Đặc tả Use Cases (`UC-01` → `UC-08`), Acceptance Criteria và các Edge Cases cốt lõi.
