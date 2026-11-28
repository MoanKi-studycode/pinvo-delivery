# PRD.md — Yêu cầu Chức năng & Logic Nghiệp vụ (Phase 1 — MVP)

---

## 1. Mục tiêu Phase 1 (MVP) & Phạm vi Loại trừ

### 1.1. Mục tiêu cốt lõi
Xây dựng hệ thống gọn nhẹ chạy ổn định trên VPS 2GB RAM và App Android phát hành Google Play, giải quyết trọn vẹn 5 bài toán:
1. Lên đơn nhanh bằng cách **Chia sẻ (Share) / Dán tin nhắn Zalo** để tự tách SĐT và tọa độ.
2. **Cache kho tọa độ khách quen theo SĐT** (hỗ trợ nhiều địa chỉ/khách và cho phép shipper chốt lại tọa độ cửa nhà).
3. **Phân cụm đơn và sắp tuyến giao tối ưu** theo khung giờ hẹn giao (Time Windows), hỗ trợ nhiều chuyến/ngày và chuyển đơn giữa shipper giữa ca.
4. **Né vùng ngập lụt / kẹt xe động** (shipper báo 1 chạm có TTL 2–3 giờ, chủ shop tắt sớm, tự fallback tuyến thường kèm cảnh báo đỏ khi không có đường vòng).
5. **Đối soát COD 2 chiều** (tách riêng tiền hàng & phí ship) có Audit Log và vận hành **Offline-first** trên máy shipper.

### 1.2. Phạm vi Loại trừ (Out-of-Scope — Agent KHÔNG tự ý code)
* **KHÔNG** làm đăng nhập OTP SMS / Zalo ZNS (MVP dùng SĐT + Mật khẩu).
* **KHÔNG** tích hợp Zalo OA Webhook tự động (để Phase 2; MVP chỉ dùng Smart Paste & Android `ACTION_SEND`).
* **KHÔNG** làm ràng buộc tải trọng (kg) / thể tích (cm³) xe máy.
* **KHÔNG** làm bản đồ tracking realtime vị trí shipper gửi về mỗi giây lên màn hình khách hàng cuối (End-customer live tracking).
* **KHÔNG** làm cổng thanh toán online (VNPay/MoMo) hoặc xuất hóa đơn điện tử.
* **KHÔNG** build bản iOS trong Phase 1 (chỉ ưu tiên Android Google Play; vẫn giữ code Flutter sạch để build iOS ở Phase 2).

---

## 2. Chi tiết Use Cases, Acceptance Criteria & Edge Cases

### UC-01: Quản trị Hộ kinh doanh (Super Admin — Web Admin)
* **User Story:** Là Nhà cung cấp dịch vụ, tôi muốn tạo/khóa tài khoản hộ kinh doanh (`shops`) và tài khoản `SHOP_OWNER` đầu tiên để cấp quyền sử dụng hệ thống.
* **Acceptance Criteria:**
  * Given đăng nhập bằng `SUPER_ADMIN`, When tạo shop mới kèm SĐT chủ shop, Then hệ thống tạo bản ghi `shops` và 1 user `SHOP_OWNER` với mật khẩu băm Argon2id.
  * Given shop bị đổi trạng thái sang `SUSPENDED`, When bất kỳ `SHOP_OWNER` hoặc `SHIPPER` nào của shop đó gọi API, Then trả về `403 SHOP_SUSPENDED`.

### UC-02: Cấp và Thu hồi tài khoản Shipper (Shop Owner)
* **User Story:** Là Chủ shop, tôi muốn tự tạo tài khoản (SĐT + Mật khẩu) cho shipper và khóa ngay khi shipper nghỉ việc để bảo vệ danh sách khách hàng.
* **Acceptance Criteria:**
  * Given `SHOP_OWNER` bấm khóa shipper, When API `/shops/shippers/:id/revoke` chạy xong, Then `users.is_active = false`, toàn bộ Refresh Token của shipper trong Redis bị xóa và set cờ `revoked_user:<id>`.
  * Given shipper đang mở app Android có dữ liệu offline, When gọi bất kỳ API nào nhận `401 TOKEN_REVOKED`, Then app lập tức xóa trắng database Drift SQLite cục bộ và chuyển về màn hình đăng nhập.

### UC-03: Lên đơn nhanh từ Chia sẻ Zalo & Cache Tọa độ Khách quen
* **User Story:** Là Chủ shop, tôi muốn bấm *Chia sẻ* từ Zalo sang App Android (hoặc dán vào Web) để tự tách SĐT, tọa độ và tự động khớp hồ sơ khách quen.
* **Acceptance Criteria:**
  * Given tin nhắn chứa link `maps.app.goo.gl/...` và SĐT, When gửi tới `/orders/parse-zalo`, Then Backend đi qua `ssrf-guard`, giải mã redirect và trả về `{ lat, lng }` chính xác theo thứ tự ưu tiên `!3d!4d` → `q=/ll=` → `@lat,lng`.
  * Given SĐT đã tồn tại trong `customers`, Then trả kèm địa chỉ mặc định cũ và `distanceWarningMeters`.
* **Edge Cases:**
  * **Link nằm ngoài allowlist / trỏ IP nội bộ:** Trả `400 SSRF_BLOCKED_URL`, không gửi HTTP request ra ngoài.
  * **Link hỏng hoặc khách gửi ảnh bản đồ (không có URL):** Trả `location: null` nhưng vẫn trả `phone` + `note`; UI hiển thị bản đồ mini cho chủ shop chấm ghim thủ công.
  * **Tọa độ mới lệch > 200m so với tọa độ cũ cùng SĐT:** UI hiện hộp thoại chọn *"Lưu thành địa chỉ mới (VD: Công ty)"* hoặc *"Cập nhật địa chỉ cũ"*.
  * **Chủ shop bấm tạo đơn 2 lần khi mạng chậm:** `Idempotency-Key` ngăn tạo đơn trùng, trả lại đúng đơn đã tạo.

### UC-04: Phân tuyến Tự động (Time Windows + Né vùng ngập)
* **User Story:** Là Chủ shop, tôi muốn chọn danh sách đơn chờ giao và shipper đang trực để hệ thống tự chia cụm đều nhau, xếp thứ tự giao ngắn nhất đúng khung giờ hẹn và né các vùng ngập đang hoạt động.
* **Acceptance Criteria:**
  * Given chọn `N` đơn và `K` shipper, When gọi `/routes/auto-assign`, Then hệ thống chia cụm cân bằng, sắp thứ tự ưu tiên đơn có `time_window_end` sớm hơn rồi tối ưu 2-Opt, sau đó gọi ORS kèm `avoid_polygons` lấy từ `hazard_zones` còn hiệu lực (`is_active = true AND expires_at > NOW()`).
  * Tạo bản ghi `routes` (tự tăng `trip_sequence` nếu shipper đã có chuyến trong ngày), cập nhật đơn sang `ASSIGNED` và gửi Push FCM cho shipper.
* **Edge Cases:**
  * **Vùng ngập bao trùm điểm giao hoặc ORS lỗi/timeout:** Tự động fallback sang tuyến thường (không `avoid_polygons`), set `has_hazard_fallback = true`, hiển thị banner cảnh báo đỏ *"Tuyến có thể đi qua vùng ngập/kẹt — chú ý quan sát"*.

### UC-05: Chuyển đơn giữa các Shipper giữa ca
* **User Story:** Là Chủ shop, tôi muốn chuyển 1 đơn đang ở trạng thái `ASSIGNED` hoặc `PICKED_UP` từ Shipper A sang Shipper B khi Shipper A gặp sự cố.
* **Acceptance Criteria:**
  * Given đơn chưa ở trạng thái `DELIVERED` hoặc `CANCELLED`, When gọi `/orders/:id/reassign`, Then cập nhật `assigned_shipper_id = B`, ghi lịch sử vào `order_reassignments` và `audit_logs`, gỡ khỏi `route_stops` của A, chèn vào tuyến hiện tại của B và gửi Push FCM cho cả hai.
* **Edge Cases:**
  * **Đơn đã giao xong trên server:** Trả `409 ORDER_ALREADY_DELIVERED`, từ chối chuyển.

### UC-06: Thực hiện Giao hàng, Chụp POD, Chốt tọa độ cửa nhà & Offline-first
* **User Story:** Là Shipper, tôi muốn xem tuyến giao theo thứ tự, mở chỉ đường theo đúng `lat,lng`, chụp ảnh POD và giao hàng bình thường kể cả khi vào hẻm mất sóng 4G.
* **Acceptance Criteria:**
  * Khi bấm *"Bắt đầu ca giao"*, Android khởi chạy **Foreground Service** (có notification đang trong ca giao) để giữ GPS ổn định; tắt ngay khi bấm *"Kết thúc ca"*.
  * Nút **Chỉ đường** mở ứng dụng bản đồ truyền thẳng `lat,lng` (không truyền chuỗi địa chỉ chữ).
  * Khi bấm *"Đã giao"*, ảnh POD được nén dưới `250KB` trên máy, lấy Presigned URL đẩy thẳng lên S3/R2; nếu shipper bật *"Cập nhật tọa độ cửa nhà"*, hệ thống cập nhật `customer_addresses.location` với `coord_source = 'SHIPPER_VERIFIED'`.
* **Edge Cases:**
  * **Mất mạng khi đang giao:** Lưu trạng thái `DELIVERED` + đường dẫn ảnh cục bộ vào bảng `sync_queue` (Drift SQLite). Khi có mạng lại, app tự upload ảnh qua Presigned URL rồi gọi `/orders/sync-batch`.
  * **Xung đột Offline (Shipper A đã giao có ảnh POD khi mất mạng, nhưng Chủ shop đã chuyển đơn sang Shipper B):** Server áp dụng quy tắc **POD-wins** — giữ trạng thái `DELIVERED` của A, tự động gỡ đơn khỏi tuyến B (Push FCM hủy điểm dừng cho B), bật `sync_conflict_flag = true` và ghi `audit_logs`.
  * **Bảo mật PII sau giao (Luật 91/2025/QH15):** Sau 24 giờ kể từ `delivered_at`, API lịch sử trả cho `SHIPPER` tự động che SĐT (`0905***123`) và trả `deliveryLocation: null`.

### UC-07: Báo ngập lụt / kẹt xe 1 chạm & Tắt sớm
* **User Story:** Là Shipper, tôi muốn bấm 1 nút báo ngập/kẹt ngay tại vị trí GPS hiện tại để các shipper khác cùng shop được cảnh báo và tự né đường.
* **Acceptance Criteria:**
  * Given Shipper bấm **Báo ngập**, When gửi `/hazards`, Then Backend tạo `Polygon` buffer bán kính `80m` (mặc định) trong PostGIS với `expires_at = NOW() + 2.5 hours`, áp dụng tức thì cho các lần tính tuyến mới và gửi Push FCM cảnh báo tới các shipper đang chạy ca của shop.
  * Given Chủ shop thấy đường đã thông, When gọi `/hazards/:id/dismiss`, Then set `is_active = false`, ghi `audit_logs`.

### UC-08: Đối soát COD 2 chiều & Audit Log
* **User Story:** Là Shipper và Chủ shop, chúng tôi muốn chốt tiền thu hộ cuối ca minh bạch, tách riêng tiền hàng COD và phí ship khách trả.
* **Acceptance Criteria:**
  * Given Shipper kết ca và gọi `/cod/settlements/submit`, Then hệ thống tự tính tổng `total_cod_goods` (tổng `cod_amount` các đơn `DELIVERED`) và `total_shipping_collected` (tổng `shipping_fee` các đơn `DELIVERED` có `shipping_payer = 'RECEIVER'`), tạo phiếu `SHIPPER_SUBMITTED`.
  * Given Chủ shop kiểm tiền xong và gọi `/cod/settlements/:id/confirm`, Then phiếu chuyển sang `SHOP_CONFIRMED` và ghi `audit_logs`. Không ai được sửa/xóa bản ghi `audit_logs`.
