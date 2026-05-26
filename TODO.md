# TODO - Reception Dashboard (Lễ tân nội bộ)

## Plan đã duyệt
- Thêm endpoint backend: `/api/rooms-map`, `/api/inhouse-guests`
- Thêm endpoint orchestration cho check-in/check-out để tự update trạng thái phòng
- Tạo/ cập nhật screens: Real-time Room Map, Bookings Management, In-house Guests

## Steps
- [ ] Backend: cập nhật `backend/server.js`
  - [ ] Thêm `GET /api/rooms-map`
  - [ ] Thêm `GET /api/inhouse-guests`
  - [ ] Thêm `PUT /api/bookings/:id/check-in`
  - [ ] Thêm `PUT /api/bookings/:id/check-out`
  - [ ] Implement map status: vacant/booked/occupied/cleaning
- [ ] Frontend: cập nhật `App/app/tabs/_layout.tsx` (thêm tab mới)
- [ ] Frontend: tạo `App/app/tabs/room-map.tsx`
  - [ ] Fetch `/api/rooms-map` định kỳ (poll)
  - [ ] Hiển thị list/ grid theo màu trạng thái
- [ ] Frontend: tạo `App/app/tabs/bookings.tsx`
  - [ ] Fetch `/api/bookings`
  - [ ] UI pending → confirm, check-in/out orchestration
- [ ] Frontend: tạo `App/app/tabs/inhouse-guests.tsx`
  - [ ] Fetch `/api/inhouse-guests`
  - [ ] Search/filter cơ bản
- [ ] Testing
  - [ ] Test flow pending→confirmed→checked_in→checked_out
  - [ ] Kiểm tra room màu thay đổi theo booking

