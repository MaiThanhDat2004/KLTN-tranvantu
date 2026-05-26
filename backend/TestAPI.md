Các bước test “cái còn lại” trên Apidog cho các endpoint có token/role trong backend hiện tại:

A) Auth (giống cách test register/login)

POST /api/auth/register
Headers: Content-Type: application/json
Body (raw JSON):
{
"username": "customer1",
"password": "123456",
"full_name": "Khách A",
"phone": "0900000001",
"email": "a@example.com",
"role": "customer"
}
2) POST /api/auth/login

Body:
{
"username": "customer1",
"password": "123456"
}

Lưu token.
B) API đọc cấu hình

GET /api/hotel-info
Method GET
Headers: Authorization: Bearer
Body: (trống)
C) Room Types / Rooms (owner/reception)

POST /api/room-types
Headers: Authorization: Bearer <token_owner_or_reception>
Body:
{
"room_type_name": "Phòng đôi",
"amenities_description": "Điều hòa, Wifi, Tủ lạnh",
"base_price_per_day": 1200000,
"capacity": 2
}
2) POST /api/rooms

Headers: Authorization: Bearer <token_owner_or_reception>
Body:
{
"room_number": "P.101",
"room_type_id": 1,
"status": "vacant"
}

D) Booking (customer)

POST /api/bookings
Headers: Authorization: Bearer <token_customer>
Body:
{
"room_id": 1,
"planned_check_in": "2026-06-01",
"planned_check_out": "2026-06-03"
}

Kỳ vọng: 200/201 với booking_id, hoặc 409 nếu trùng lịch.
PUT /api/bookings/:id/status
Method PUT
URL: {{base_url}}/api/bookings/<booking_id>/status
Headers: Authorization: Bearer <token_reception_or_owner>
Body:
{ "status": "confirmed" }

E) Review (customer)

POST /api/bookings/:id/review
Headers: Authorization: Bearer <token_customer>
Body:
{
"content": "Sạch sẽ và tiện nghi",
"stars": 5
}

Lưu ý: endpoint này yêu cầu booking.status === 'completed'.
F) Promotions (owner)

POST /api/promotions
Headers: Authorization: Bearer <token_owner>
Body:
{
"promo_code": "EASY10",
"discount_percent": 10,
"start_at": "2026-06-01T00:00:00.000Z",
"end_at": "2026-06-30T23:59:59.000Z"
}
2) GET /api/promotions/active

Headers: Authorization: Bearer <token bất kỳ có auth>
Body trống
G) GET /api/users/me

Method GET
URL: {{base_url}}/api/users/me
Headers: Authorization: Bearer
Body trống
Nếu bạn muốn test nhanh theo chuỗi thực tế, làm theo thứ tự:
register(owner)→login(owner)→initDb→hotel-info→room-type→rooms→register(customer)→login(customer)→bookings→reception cập nhật status→customer review→owner tạo promotion.