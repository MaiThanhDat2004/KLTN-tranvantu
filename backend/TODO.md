# TODO - EasyStay Backend (làm đầy đủ)

## Mục tiêu
Mở rộng SQLite schema và REST API để đáp ứng đầy đủ:
- Customer: profile, search & đặt phòng theo ngày, lịch sử, hủy, đánh giá sau lưu trú
- Hotel owner: hotel profile, room details, pricing theo thời điểm, promotions, realtime availability theo lịch
- Reception staff: quản lý đơn đặt phòng (lifecycle), check-in/out, quản lý trạng thái phòng theo vận hành

## Bước triển khai (theo thứ tự)
1. Mở rộng DB schema trong `backend/server.js`:
   - Hotels
   - Rooms (chia thành RoomSpec + RoomInventory theo nhu cầu)
   - RoomImages/amenities (tối giản)
   - RoomPricing (theo khoảng ngày/season)
   - Promotions
   - Booking: tách status theo lifecycle + tạo bảng BookingItems nếu cần
   - BookingCancel/Rejection reason (nếu cần)
   - CheckIns/CheckOuts hoặc dùng Booking fields
   - Reviews/Ratings
   - RoomSchedule/Occupancy (để tính realtime theo khoảng ngày)

2. Cập nhật API:
   - Customer
     - GET/PUT /api/me (profile)
     - GET /api/hotels, GET /api/hotels/:id
     - GET /api/rooms/search?check_in&check_out&type&max_price&min_price
     - POST /api/bookings (kiểm tra conflict theo check-in/check-out và tính giá theo pricing/promotions)
     - GET /api/bookings (lịch sử theo user)
     - POST /api/bookings/:id/cancel
     - POST /api/bookings/:id/review
   - Hotel owner (staff role)
     - CRUD /api/hotels
     - CRUD /api/rooms (detail)
     - CRUD /api/rooms/:id/pricing
     - CRUD /api/promotions
     - GET availability theo lịch
   - Reception staff
     - PUT /api/bookings/:id/status (pending/confirmed/checked_in/checked_out/cancelled)
     - POST /api/check-in (hoặc PUT status theo booking)
     - POST /api/check-out
     - PUT /api/rooms/:id/operational-status (available/occupied/cleaning)

3. Bổ sung helper tính conflict schedule trong SQLite (query theo khoảng ngày):
   - 1 phòng không được có 2 booking overlap khi status != cancelled

4. Seed dữ liệu mẫu cho hotels/rooms/pricing/promotions.

5. Chạy server và kiểm tra bằng curl/postman cho các luồng chính.

POST /api/admin/db/init
POST /api/auth/register, POST /api/auth/login, GET /api/users/me
GET/PUT /api/hotel-info
GET/POST /api/room-types, PUT/DELETE /api/room-types/:id
GET/POST /api/rooms, PUT /api/rooms/:id, PUT /api/rooms/:id/operational-status
POST /api/bookings (check conflict), GET /api/bookings, PUT /api/bookings/:id/status
POST /api/bookings/:id/review
POST /api/promotions, GET /api/promotions/active