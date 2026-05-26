# TestAPI - Promotions

## 1) Validate promotion code
```bash
curl "http://localhost:3000/api/promotions/validate?code=EASY10&date=2026-01-01"
```

Expected:
- `{ valid: true, promotion: {...} }` nếu hợp lệ
- `{ valid: false }` nếu không hợp lệ

## 2) Create booking with promotion code
(Phần authOptional có thể chạy không token, tùy cách bạn tạo guest.
Trong app hiện tại bạn chỉ truyền `notes` và `details`, nên phải thêm `promotion_code` vào body.)

Ví dụ body:
```json
{
  "guest": {
    "full_name": "Test User",
    "phone": "",
    "email_contact": "",
    "id_card_number": "123456789"
  },
  "promotion_code": "EASY10",
  "details": [
    {
      "room_id": 101,
      "check_in_date": "2026-01-01",
      "check_out_date": "2026-01-03"
    }
  ]
}
```

Endpoint:
```bash
curl -X POST "http://localhost:3000/api/bookings" \
  -H "Content-Type: application/json" \
  -d @body.json
```

Expected:
- booking `status` = `Pending`
- `total_amount` đã được giảm (nếu promo hợp lệ)

