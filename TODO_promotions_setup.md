# TODO - Promotions (discount) + API

## Mục tiêu
- Thêm table `promotions`
- Tạo API validate mã giảm giá
- Chỉnh `POST /api/bookings` để áp giảm giá, vẫn tạo booking với `status='Pending'`

## Steps
1. [ ] Chạy SQL tạo table `promotions` (theo lệnh đã đưa).
2. [ ] Thêm endpoint: `GET /api/promotions/validate?code=...&date=YYYY-MM-DD` trong `backend/server.js`.
3. [ ] Chỉnh `POST /api/bookings` để nhận `promotion_code` và trừ `discount_amount` vào `total_amount`.
4. [ ] (Nếu cần) cập nhật app: `App/app/room-type/[typeId].tsx` để gửi `promotion_code` thay vì chỉ ghi vào `notes`.
5. [ ] Test: gọi validate, rồi thử tạo booking với `promotion_code`.

