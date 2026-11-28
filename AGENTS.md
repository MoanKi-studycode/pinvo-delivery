# AGENTS.md — Luật & Ngữ cảnh cốt lõi cho AI Coding Agent

Tài liệu này là nguồn chuẩn duy nhất (Single Source of Truth) về quy tắc kỹ thuật cho mọi AI Coding Agent làm việc trên dự án `sme-delivery-platform`. Mọi thay đổi kiến trúc trái với tài liệu này đều bị cấm trừ khi có xác nhận từ người dùng.

---

## 1. Tech Stack Khóa Cứng

### 1.1. Công nghệ & Thư viện BẮT BUỘC dùng
| Phạm vi | Stack & Thư viện bắt buộc |
| :--- | :--- |
| **Runtime & Ngôn ngữ** | Node.js `22 LTS`, TypeScript `5.x` (`strict: true`), Dart `3.5+` / Flutter `3.24+` |
| **Backend API** | `fastify` v5, `fastify-type-provider-zod`, `zod`, `knex`, `pg`, `ioredis`, `bullmq`, `argon2`, `@fastify/jwt`, `@fastify/cors`, `@fastify/rate-limit`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `firebase-admin` |
| **Database** | `PostgreSQL 16` + `PostGIS 3.4` (`GEOGRAPHY(Point/Polygon, 4326)`), `Redis 7` |
| **Mobile App (Android)** | `flutter_riverpod`, `riverpod_annotation`, `drift` + `sqlite3_flutter_libs`, `dio`, `maplibre_gl`, `geolocator`, `flutter_foreground_task`, `receive_sharing_intent`, `firebase_messaging`, `flutter_image_compress`, `go_router` |
| **Web Admin** | `react` 18, `vite`, `typescript`, `tailwindcss`, `maplibre-gl`, `@tanstack/react-query`, `axios`, `react-router-dom` |
| **Testing & Lint** | Backend/Web: `vitest`, `supertest`, `eslint`, `prettier`. Mobile: `flutter_test`, `mocktail`, `flutter_lints` |
| **Container** | Docker + Docker Compose (tối ưu giới hạn cứng cho VPS 2GB RAM) |

### 1.2. Thư viện & Hành vi CẤM DÙNG
* **CẤM** dùng `Prisma`, `TypeORM`, `Sequelize` (vướng PostGIS `geography` và PostgreSQL RLS `SET LOCAL`).
* **CẤM** dùng `Express` hoặc `NestJS` (đã chốt `Fastify 5`).
* **CẤM** dùng `BLoC`, `GetX`, `Provider`, `Isar`, `Hive` trên Flutter (đã chốt `Riverpod` + `Drift`).
* **CẤM** khai báo quyền `ACCESS_BACKGROUND_LOCATION` trong `AndroidManifest.xml` (vi phạm định hướng duyệt Google Play — chỉ dùng Foreground Location Service khi shipper đang trong ca giao).
* **CẤM** dùng kiểu `FLOAT` / `DOUBLE` cho tiền tệ (bắt buộc `BIGINT` VND nguyên).
* **CẤM** để client upload ảnh POD đi qua RAM của Node.js API (bắt buộc upload thẳng S3/R2 qua Presigned URL).
* **CẤM** gọi `fetch`/`axios` trực tiếp tới URL từ tin nhắn Zalo mà không qua `ssrf-guard.ts`.

---

## 2. Cấu trúc Thư mục Monorepo Chuẩn

```text
sme-delivery-platform/
├── AGENTS.md
├── ARCHITECTURE.md
├── PRD.md
├── IMPLEMENTATION_PLAN.md
├── package.json                        # pnpm workspaces
├── pnpm-workspace.yaml
├── .env.example
├── apps/
│   ├── api/                            # Fastify 5 + TypeScript + Knex/pg
│   │   ├── knexfile.ts
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── server.ts
│   │       ├── app.ts
│   │       ├── config/
│   │       │   ├── env.ts              # Zod env schema (fail-fast on boot)
│   │       │   ├── db.ts               # Knex pool + withTenantTx() helper
│   │       │   └── redis.ts            # ioredis client
│   │       ├── plugins/
│   │       │   ├── auth.plugin.ts      # JWT verify + Redis revocation check
│   │       │   ├── error-handler.plugin.ts
│   │       │   └── rate-limit.plugin.ts
│   │       ├── common/
│   │       │   ├── ssrf-guard.ts       # OWASP allowlist + DNS private IP block
│   │       │   ├── pii-masker.ts       # Mask SĐT & ẩn tọa độ sau 24h cho Shipper
│   │       │   ├── response.ts         # ok(), fail(), paginated()
│   │       │   └── errors.ts           # AppError + ErrorCode enum
│   │       ├── modules/
│   │       │   ├── auth/
│   │       │   ├── shops/
│   │       │   ├── customers/
│   │       │   ├── zalo-parser/
│   │       │   ├── orders/
│   │       │   ├── routing/            # adapters/ (goong, vietmap, ors) + optimizer/
│   │       │   ├── hazards/
│   │       │   ├── cod/
│   │       │   ├── media/
│   │       │   └── audit/
│   │       └── db/
│   │           ├── migrations/         # YYYYMMDDHHMMSS_name.ts
│   │           └── seeds/
│   ├── web-admin/                      # React 18 + Vite + Tailwind + MapLibre GL JS
│   │   └── src/
│   │       ├── api/
│   │       ├── components/
│   │       ├── features/
│   │       │   ├── auth/
│   │       │   ├── super-admin/
│   │       │   ├── dispatch/
│   │       │   └── cod/
│   │       └── routes/
│   └── mobile/                         # Flutter Android (Shop Owner + Shipper)
│       ├── android/app/src/main/AndroidManifest.xml
│       └── lib/
│           ├── main.dart
│           ├── core/
│           │   ├── network/            # Dio + AuthInterceptor (401 -> wipe Drift)
│           │   ├── database/           # Drift tables + sync_queue
│           │   ├── location/           # Foreground location service
│           │   └── share/              # Zalo ACTION_SEND intent handler
│           └── features/
│               ├── auth/
│               ├── shop/               # Smart Paste/Share, Orders, Reassign, COD
│               └── shipper/            # Active Route, Map, POD, 1-Tap Hazard
├── packages/
│   └── shared-contracts/               # Shared TS types, Zod schemas, ErrorCodes
└── infra/
    ├── docker-compose.yml              # 2GB RAM tuned (PG 768m, API 512m, Redis 128m)
    ├── postgres/init.sql               # Enable postgis, uuid-ossp, app_user role
    └── backups/pg-backup.sh
```

---

## 3. Coding Conventions & Quy tắc Bảo mật Bắt buộc

### 3.1. Đặt tên & Kiểu dữ liệu
* **File TypeScript:** `kebab-case.ts` (ví dụ: `order.controller.ts`, `order.service.ts`, `order.schema.ts`, `ssrf-guard.ts`).
* **File Dart/Flutter:** `snake_case.dart` (ví dụ: `active_route_screen.dart`, `sync_queue_dao.dart`).
* **Biến / Hàm:** `camelCase` trong TS/Dart; `snake_case` trong SQL/Database.
* **Tọa độ JSON API:** Luôn dùng `{ "lat": number, "lng": number }`. Chỉ chuyển sang `ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography` ở tầng Repository/SQL.
* **Tiền tệ:** Luôn dùng `BIGINT` (VND nguyên) trong DB và `integer` trong JSON (hoặc string nếu cần độ chính xác lớn, ưu tiên safe integer JS `<= 9e15`).
* **Thời gian:** Luôn lưu `TIMESTAMPTZ` UTC trong DB; ISO-8601 UTC trong API; format `Asia/Ho_Chi_Minh` ở UI.

### 3.2. Chuẩn Xử lý Lỗi & Response
* Mọi endpoint đều trả về envelope chuẩn: `{ success: true, data, meta? }` hoặc `{ success: false, error: { code, message, details? } }`.
* Không bao giờ leak stack trace hoặc lỗi SQL gốc ra client khi `NODE_ENV=production`.
* Mọi API tạo mới đơn hàng (`POST /orders`) và đồng bộ Offline (`POST /orders/sync-batch`) bắt buộc xử lý `idempotency_key` để đảm bảo an toàn khi gọi lặp.

### 3.3. Quy tắc Bảo mật Không được Bỏ qua
1. **RLS Isolation:** Mọi truy vấn DB thuộc request đã xác thực PHẢI chạy bên trong `withTenantTx(req.user, async (trx) => ...)` — hàm này tự động gọi `SET LOCAL app.current_shop_id` và `SET LOCAL app.is_super_admin`. Tuyệt đối không truy vấn thẳng từ `db` pool bên ngoài `withTenantTx` ở các module nghiệp vụ.
2. **SSRF Guard:** Mọi URL tách từ tin nhắn Zalo phải đi qua `resolveSafeMapUrl(url)`:
   * Kiểm tra hostname thuộc `ALLOWED_REDIRECT_DOMAINS`.
   * Phân giải DNS và chặn mọi IP private/loopback/link-local (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7`).
   * Follow redirect thủ công (`redirect: 'manual'`), tối đa 3 hop, kiểm tra lại allowlist + IP ở từng hop, timeout `3000ms`.
3. **Auth Revocation & Offline Wipe:** Khi chủ shop khóa shipper, xóa key `refresh_token:<userId>:*` và set `revoked_user:<userId>` trên Redis (TTL = `JWT_ACCESS_EXPIRES_IN`). Khi API trả `401 TOKEN_REVOKED`, Flutter `AuthInterceptor` bắt buộc xóa trắng Drift SQLite và đá về màn hình Login.
4. **PII Masking (Luật 91/2025/QH15):** Với role `SHIPPER`, nếu `order.status === 'DELIVERED'` và `NOW() - delivered_at > 24 hours`, API bắt buộc che SĐT thành `0905***123` và trả `deliveryLocation: null`.
5. **Audit Log Append-Only:** Mọi thao tác sửa COD, đổi trạng thái đơn đã giao, chuyển shipper, xung đột Offline, tắt sớm vùng ngập đều phải ghi `audit_logs` trong cùng DB transaction.

---

## 4. Quy trình Làm việc Bắt buộc của AI Coding Agent

1. **Đọc trước khi code:** Trước mỗi task, kiểm tra `IMPLEMENTATION_PLAN.md` để xác định đúng checklist item đang thực hiện và đối chiếu contract tại `ARCHITECTURE.md` + `PRD.md`.
2. **Không tự ý đổi kiến trúc:** Nếu phát hiện thiếu trường dữ liệu hoặc xung đột spec, dừng lại và hỏi người dùng thay vì tự thêm thư viện hoặc tự sửa schema ngoài kế hoạch.
3. **Cổng kiểm tra chất lượng (Quality Gate) sau mỗi milestone:**
   * Backend: chạy `pnpm --filter @sme/api typecheck && pnpm --filter @sme/api lint && pnpm --filter @sme/api test`.
   * Web Admin: chạy `pnpm --filter @sme/web-admin typecheck && pnpm --filter @sme/web-admin build`.
   * Mobile: chạy `flutter analyze && flutter test`.
4. **Test bắt buộc cho vùng rủi ro cao:** Luôn viết Unit/Integration Test cho: (a) `ssrf-guard` (chặn IP nội bộ & domain lạ), (b) `zalo-parser` (tách `!3d!4d`, `?q=`, `@lat,lng`, SĐT), (c) PostgreSQL RLS isolation (Shop A không đọc được Shop B), (d) Offline sync conflict (POD-wins), (e) ORS fallback khi lỗi `avoid_polygons`.
5. **Cập nhật tiến độ:** Sau khi pass toàn bộ test và lint của 1 mục, đánh dấu `[x]` trong `IMPLEMENTATION_PLAN.md` rồi mới chuyển sang mục kế tiếp.
