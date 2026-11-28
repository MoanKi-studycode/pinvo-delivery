# IMPLEMENTATION_PLAN.md — Lộ trình Triển khai Từng Bước cho AI Coding Agent

Thực hiện tuần tự từ Phase 0 đến Phase 6. Chỉ đánh dấu `[x]` khi đã chạy qua lệnh kiểm tra (typecheck/lint/test/build) không lỗi.

---

## Phase 0: Khởi tạo Monorepo & Hạ tầng VPS 2GB RAM
- [x] Khởi tạo `pnpm` workspace (`package.json`, `pnpm-workspace.yaml`) với 3 app: `apps/api`, `apps/web-admin`, `apps/mobile` và `packages/shared-contracts`.
- [x] Tạo `.env.example` đầy đủ tất cả biến môi trường theo `ARCHITECTURE.md` và `AGENTS.md`.
- [x] Tạo `infra/docker-compose.yml` cấu hình giới hạn RAM cứng cho VPS 2GB:
  - `postgres` (`postgis/postgis:16-3.4-alpine`, `mem_limit: 768m`, `shared_buffers=192MB`).
  - `redis` (`redis:7-alpine`, `mem_limit: 128m`, `maxmemory 96mb`).
  - `api` (Node 22, `mem_limit: 512m`, `NODE_OPTIONS=--max-old-space-size=384`).
- [x] Tạo `infra/postgres/init.sql` (bật `postgis`, `uuid-ossp`, tạo DB user không có quyền `BYPASSRLS` cho ứng dụng).
- [x] Tạo `packages/shared-contracts` định nghĩa `ErrorCode`, `ApiResponse<T>`, `LatLng`, `OrderStatus`, `Role`.
- [x] **Verify Phase 0:** Chạy `docker compose -f infra/docker-compose.yml up -d postgres redis` và xác nhận `SELECT PostGIS_Version();` thành công.

---

## Phase 1: Cơ sở dữ liệu PostgreSQL + PostGIS + RLS
- [x] Cấu hình `apps/api/knexfile.ts` và `apps/api/src/config/env.ts` (Zod validation, fail-fast nếu thiếu biến môi trường).
- [x] Viết Migration 01: Tạo bảng `shops`, `users`, `customers`, `customer_addresses` (kèm GiST index cho `location`).
- [x] Viết Migration 02: Tạo bảng `routes`, `orders`, `route_stops`, `order_reassignments`, `cod_settlements`, `hazard_zones` (kèm GiST index cho `area` và `delivery_location`).
- [x] Viết Migration 03: Tạo bảng `audit_logs` và trigger `trg_audit_append_only` cấm `UPDATE`/`DELETE`.
- [x] Viết Migration 04: Bật `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` và tạo `tenant_isolation` policy cho toàn bộ bảng có `shop_id`.
- [x] Viết helper `withTenantTx(user, callback)` trong `apps/api/src/config/db.ts` thực thi `SET LOCAL app.current_shop_id` & `SET LOCAL app.is_super_admin`.
- [x] Viết seed dữ liệu mẫu (`1 SUPER_ADMIN`, `2 shops`, `2 SHOP_OWNER`, `4 SHIPPER`).
- [x] **Verify Phase 1:** Chạy migration + seed và chạy Integration Test chứng minh Shop A không thể đọc/sửa bản ghi của Shop B, đồng thời `UPDATE audit_logs` bị DB từ chối.

---

## Phase 2: Core Backend — Auth, SSRF Guard, Zalo Parser & Orders
- [x] Dựng khung Fastify 5 (`app.ts`, `server.ts`, `error-handler.plugin.ts`, `@fastify/cors`, `@fastify/rate-limit`, `fastify-type-provider-zod`).
- [x] Xây dựng `modules/auth`: `POST /auth/login` (Argon2id), `POST /auth/refresh`, `POST /auth/logout`, `auth.plugin.ts` kiểm tra JWT + Redis `revoked_user:<id>`.
- [x] Xây dựng `modules/shops`: CRUD shop cho `SUPER_ADMIN`, tạo/khóa shipper (`POST /shops/shippers/:id/revoke`) cho `SHOP_OWNER`.
- [x] Xây dựng `common/ssrf-guard.ts`: Allowlist domain + DNS lookup chặn private/loopback/link-local IP + manual redirect tối đa 3 hop + timeout 3000ms.
- [x] Xây dựng `modules/zalo-parser`: Tách SĐT VN, giải mã `maps.app.goo.gl` qua `ssrf-guard`, trích xuất `{ lat, lng }` theo thứ tự `!3d!4d` → `q=/ll=` → `@lat,lng`, đối chiếu bảng `customers` + `ST_Distance` trả `distanceWarningMeters`.
- [x] Xây dựng `modules/customers` & `modules/orders`: CRUD đơn hàng có `Idempotency-Key`, cập nhật trạng thái, chuyển đơn giữa ca (`POST /orders/:id/reassign` + ghi `order_reassignments` & `audit_logs`), và bộ lọc `common/pii-masker.ts` che SĐT/tọa độ sau 24h cho `SHIPPER`.
- [x] Xây dựng `POST /orders/sync-batch`: Xử lý hàng đợi Offline từ Flutter với quy tắc xung đột **POD-wins** (`sync_conflict_flag = true` + ghi `audit_logs` + hủy stop ở tuyến shipper cũ).
- [x] **Verify Phase 2:** Pass 100% Unit & Integration Tests cho `ssrf-guard`, `zalo-parser`, `auth revocation`, `pii-masker` và `sync-batch` conflict.

---

## Phase 3: Routing Né Ngập, Hazards, Media R2/S3 & COD 2 Chiều
- [x] Xây dựng `modules/media`: `POST /media/presigned-upload` sinh Presigned PUT URL lên Cloudflare R2 / AWS S3 (giới hạn MIME `image/webp|image/jpeg` và size `<= 500KB`).
- [x] Xây dựng `modules/hazards`: `POST /hazards` (tạo PostGIS Polygon bằng `ST_Buffer(center_point, radiusMeters)` + `expires_at = NOW() + 2.5h`), `GET /hazards/active`, `PATCH /hazards/:id/dismiss` (ghi `audit_logs`).
- [x] Xây dựng `modules/routing/adapters`: Interface `IGeoAdapter` + `GoongAdapter`, `VietmapAdapter`, `OrsAdapter` (truyền GeoJSON MultiPolygon vào `options.avoid_polygons`).
- [x] Xây dựng `modules/routing/optimizer`: Balanced K-Means phân cụm đơn theo số shipper + 2-Opt có phạt trễ `time_window_end` + cơ chế fallback tuyến thường (`has_hazard_fallback = true`) khi ORS lỗi hoặc vùng ngập bọc điểm giao.
- [x] Xây dựng `POST /routes/auto-assign` & `GET /routes/my-active` (tự tăng `trip_sequence` theo ngày) + tích hợp gửi Push FCM qua BullMQ worker.
- [x] Xây dựng `modules/cod`: `POST /cod/settlements/submit` (tự tổng hợp tách riêng `total_cod_goods` và `total_shipping_collected`) và `POST /cod/settlements/:id/confirm` (ghi `audit_logs`).
- [x] **Verify Phase 3:** Chạy `pnpm --filter @sme/api typecheck && pnpm --filter @sme/api lint && pnpm --filter @sme/api test` (bao gồm mock test ORS fallback).

---

## Phase 4: Mobile App Android (Flutter — Riverpod + Drift + MapLibre)
- [ ] Cấu hình `AndroidManifest.xml`:
  - Thêm `<intent-filter>` cho `ACTION_SEND` (`text/plain`) để nhận trực tiếp chia sẻ từ Zalo.
  - Khai báo Foreground Location Service (`FOREGROUND_SERVICE_LOCATION`) — **KHÔNG** khai báo `ACCESS_BACKGROUND_LOCATION`.
- [ ] Dựng `core/database` (Drift SQLite): Bảng cục bộ `local_routes`, `local_orders`, `local_hazards`, `sync_queue`.
- [ ] Dựng `core/network` (Dio + `AuthInterceptor`): Tự refresh token; khi gặp `401 TOKEN_REVOKED` lập tức xóa trắng Drift DB và đẩy về màn hình Login.
- [ ] Dựng `core/sync`: Background connectivity listener tự nén ảnh (`flutter_image_compress` <= 250KB), upload lên S3/R2 qua Presigned URL rồi gọi `POST /orders/sync-batch`.
- [ ] Dựng màn hình phân nhánh theo role sau khi đăng nhập:
  - **`SHOP_OWNER`:** Màn hình nhận Share/Paste Zalo lên đơn nhanh (có popup xử lý lệch >200m / chấm ghim tay), Danh sách đơn + Chuyển shipper giữa ca, Bản đồ phân tuyến & tắt vùng ngập sớm, Màn hình xác nhận COD 2 chiều.
  - **`SHIPPER`:** Nút *"Bắt đầu/Kết thúc ca giao"* (bật/tắt Foreground Service), Danh sách điểm dừng tối ưu (kèm cảnh báo đỏ nếu `has_hazard_fallback = true`), Nút mở chỉ đường theo `lat,lng`, Màn hình chụp POD + tùy chọn *"Cập nhật tọa độ cửa nhà"*, Nút **Báo ngập 1 chạm**, Màn hình chốt sổ COD cuối ca.
- [ ] **Verify Phase 4:** Chạy `flutter analyze && flutter test` và test thực tế trên máy ảo/thiết bị Android: Share link Zalo → Tạo đơn → Tắt mạng giao hàng → Bật mạng đồng bộ.

---

## Phase 5: Web Admin (React 18 + Vite + Tailwind + MapLibre GL JS)
- [ ] Dựng khung React + Vite + Tailwind + React Query + Auth Guard (chỉ cho phép `SUPER_ADMIN` và `SHOP_OWNER`).
- [ ] Màn hình `SUPER_ADMIN`: Quản lý danh sách `shops` (tạo mới, đổi gói, khóa/mở khóa), xem thống kê hệ thống.
- [ ] Màn hình `SHOP_OWNER` (Desktop Dispatch): Giao diện chia đôi (Danh sách đơn chờ giao + Bản đồ MapLibre hiển thị điểm giao & vùng ngập), nút *"Tự động chia tuyến"*, kéo-thả chuyển shipper, bảng đối soát COD & xem `audit_logs`.
- [ ] **Verify Phase 5:** Chạy `pnpm --filter @sme/web-admin typecheck && pnpm --filter @sme/web-admin build`.

---

## Phase 6: Kiểm thử End-to-End & Đóng gói Triển khai
- [ ] Chạy kiểm thử toàn trình (E2E) 5 kịch bản cốt lõi: (1) Zalo Share → Cache tọa độ khách quen, (2) Báo ngập → Tính lại tuyến né ngập & Fallback cảnh báo đỏ, (3) Xung đột Offline POD-wins khi chuyển đơn giữa ca, (4) Chốt sổ COD 2 chiều + kiểm tra Audit Log, (5) Khóa shipper → Xóa trắng SQLite + Ẩn SĐT sau 24h.
- [ ] Kiểm tra mức tiêu thụ RAM thực tế của toàn bộ stack trên Docker (`docker stats`) đảm bảo nằm gọn dưới `1.5GB` cho VPS 2GB RAM.
- [ ] Thiết lập cronjob chạy `infra/backups/pg-backup.sh` sao lưu DB hàng ngày lên R2/S3.
- [ ] Build Android App Bundle (`.aab`) phát hành lên Google Play Console (khai báo chính sách quyền riêng tư và Foreground Location Service).
