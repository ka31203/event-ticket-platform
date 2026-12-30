# 4. Yêu cầu dữ liệu

## 4.1 Thực thể dữ liệu chính (Prisma)
| Nhóm | Thực thể | Mục đích |
|---|---|---|
| Xác thực/phân quyền | `Role`, `User`, `PasswordResetToken` | Quản lý vai trò, người dùng, đặt lại mật khẩu |
| Danh mục sự kiện | `Region`, `Category`, `Event`, `TicketType` | Quản lý địa điểm/khu vực, loại sự kiện, sự kiện, loại vé |
| Đặt hàng/thanh toán | `Order`, `OrderItem`, `Payment`, `SeatReservation` | Đơn hàng, chi tiết vé mua, thanh toán, giữ ghế |
| Vé | `Ticket` | Vé điện tử/QR sau thanh toán |
| Vận hành/mở rộng | `ActivityLog`, `Notification`, `ChatConversation`, `ChatMessage` | Nhật ký, thông báo, lịch sử chat |

## 4.2 Ràng buộc dữ liệu quan trọng
- `User.email` duy nhất; `Role.key` là khóa định danh vai trò.
- `Order.orderCode` duy nhất; `Ticket.ticketCode` duy nhất.
- Quan hệ chính có khóa ngoại (User-Order, Event-Order/TicketType/Ticket, Order-OrderItem/Payment/Ticket).
- Một số enum trạng thái: `UserStatus`, `EventStatus`, `TicketTypeStatus`, `OrderStatus`, `PaymentStatus`, `TicketStatus`, `ChatMessageRole`.
- Vé/đơn phải gắn được với người dùng và sự kiện.
- Seat reservation phải tránh trùng ghế cho cùng sự kiện (ràng buộc unique theo event + seat).

## 4.3 Quy tắc nghiệp vụ dữ liệu
- Đơn mới tạo: `PENDING`.
- Chỉ khi thanh toán hợp lệ: cập nhật `PAID`.
- QR vé chỉ có giá trị sử dụng khi đơn PAID.
- Email biên nhận chỉ gửi sau khi đơn PAID; lỗi gửi mail không làm rollback trạng thái thanh toán.
- Dữ liệu cũ chưa có `paymentStatus` (nếu có) được xem là đã thanh toán theo quyết định dự án.

## 4.4 Dữ liệu khởi tạo (seed)
- Vai trò: `CUSTOMER`, `ADMIN`.
- Tài khoản demo:
  - Admin: `admin@soundpass.vn` / `Admin@123`
  - Customer: `minhanh.nguyen@example.com` / `User@123`
- Dữ liệu mẫu regions/categories/events/ticket types từ bộ dữ liệu frontend seed (`frontend/src/data/events.js`).
