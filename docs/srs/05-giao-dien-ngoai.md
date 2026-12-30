# 5. Yêu cầu giao diện ngoài

## 5.1 Giao diện người dùng (UI)
| Màn hình | Đường dẫn tham chiếu | Yêu cầu chính |
|---|---|---|
| Trang chủ | `/` | Hero, tìm kiếm, sự kiện nổi bật/gợi ý |
| Danh sách sự kiện | `/events` | Lọc/tìm kiếm/phân trang |
| Chi tiết sự kiện | `/events/:id` | Thông tin sự kiện, loại vé, CTA chọn vé |
| Chọn vé/ghế | `/events/:id/select` | Chọn vé/ghế, tính tổng, chuyển checkout |
| Checkout | `/checkout` | Nhập thông tin khách, chọn phương thức thanh toán, tạo đơn |
| Chờ thanh toán | `/payment/pending` | Hiển thị QR/chuyển khoản và trạng thái chờ |
| Kết quả thanh toán | `/payment/result` | Hiển thị trạng thái thanh toán/đơn |
| Vé của tôi | `/my-tickets` | Danh sách vé/đơn, mở QR khi PAID |
| Hồ sơ | `/profile` | Xem/cập nhật thông tin cá nhân |
| Đăng nhập/Đặt lại MK | `/login`, `/reset-password` | Xác thực và khôi phục mật khẩu |
| Chatbot | `/chatbot` + nút nổi | Chat hỏi đáp sự kiện |
| Admin | `/admin/*` | CRUD/quản trị dữ liệu |

## 5.2 Giao diện phần mềm (API)
| Nhóm API | Endpoint tiêu biểu | Mục đích |
|---|---|---|
| Health | `GET /api/health` | Kiểm tra trạng thái service |
| Auth | `POST /api/auth/register`, `/login`, `/logout`, `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/change-password`, forgot/reset password | Xác thực và tài khoản |
| Catalog | `GET /api/catalog/*` | Lấy regions/categories/events public |
| Orders/Payment | `POST /api/orders`, `GET /api/orders/:code`, webhook/payment endpoints | Tạo đơn, kiểm tra trạng thái, xác nhận thanh toán |
| Admin | `/api/admin/*` | CRUD quản trị (yêu cầu ADMIN) |
| Chatbot | `POST /api/chatbot/ask` | Hỏi đáp RAG theo dữ liệu sự kiện |

## 5.3 Giao diện phần cứng
- Không yêu cầu phần cứng chuyên dụng.
- Thiết bị người dùng: PC/laptop/điện thoại có trình duyệt và Internet.
- Máy chủ: môi trường chạy Node.js + PostgreSQL (local hoặc Render).

## 5.4 Giao diện truyền thông
- HTTP/HTTPS REST API.
- CORS cho phép origin frontend cấu hình qua `CLIENT_URL`.
- Webhook SePay nhận callback qua HTTPS endpoint backend.
- Gửi email qua SMTP hoặc Resend API (tùy cấu hình).
