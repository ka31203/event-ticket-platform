# 2. Mô tả tổng quan

## 2.1 Góc nhìn sản phẩm
Soundpass là hệ thống web độc lập, kiến trúc client-server:
- Client (React SPA) gọi REST API qua Axios (`/api/...`).
- Server (Express) xử lý nghiệp vụ, xác thực, phân quyền, thanh toán, chatbot.
- PostgreSQL lưu dữ liệu nghiệp vụ; Prisma ORM truy cập dữ liệu.
- Có thể triển khai production trên Render (web service + PostgreSQL).

## 2.2 Chức năng tổng quát
- Quản lý xác thực và hồ sơ người dùng.
- Hiển thị danh mục sự kiện/khu vực/thể loại.
- Đặt vé (loại vé/ghế/số lượng) và tạo đơn hàng.
- Thanh toán (MB Bank VietQR/SePay, MoMo) và xác nhận trạng thái thanh toán.
- Cấp/hiển thị QR vé sau khi thanh toán thành công.
- Quản trị dữ liệu cho ADMIN.
- Chatbot trả lời câu hỏi dựa trên dữ liệu sự kiện.

## 2.3 Lớp người dùng và đặc điểm
| Lớp người dùng | Mô tả | Quyền chính |
|---|---|---|
| Khách chưa đăng nhập (Guest) | Người xem thông tin | Xem trang chủ, danh sách/chi tiết sự kiện, dùng chatbot, đăng ký/đăng nhập |
| Khách hàng (CUSTOMER) | Người dùng đã có tài khoản | Đặt vé, checkout, theo dõi thanh toán, xem vé của tôi, quản lý hồ sơ |
| Quản trị viên (ADMIN) | Người vận hành hệ thống | Truy cập `/admin`, quản lý tài khoản/khách hàng/vai trò/sự kiện/đơn hàng và dữ liệu liên quan |

## 2.4 Môi trường vận hành
- Trình duyệt web hiện đại (Chrome/Edge/Firefox).
- Node.js 20.19+ hoặc 22.12+.
- PostgreSQL 14+ (local Docker hoặc Render Postgres).
- Hạ tầng deploy tham chiếu: Render (`render.yaml`), health check `/api/health`.

## 2.5 Ràng buộc thiết kế và triển khai
- Mã nguồn JavaScript (không dùng TypeScript).
- Backend và frontend tách riêng, giao tiếp qua REST API.
- CSDL dùng PostgreSQL + Prisma.
- Không cấp QR vé trước khi thanh toán được xác nhận.
- Chatbot RAG-only, không dùng LLM; không bịa dữ liệu ngoài hệ thống.
- Một số tích hợp phụ thuộc biến môi trường: SMTP/Resend (email), SePay webhook key, thông tin tài khoản MB.

## 2.6 Giả định và phụ thuộc
- Người dùng có kết nối Internet và trình duyệt hỗ trợ JavaScript.
- Dữ liệu sự kiện/khu vực/thể loại đã được seed hoặc quản trị viên tạo trong DB.
- Đồng hồ hệ thống và thời gian hết hạn đơn được cấu hình hợp lệ.
- Với thanh toán tự động SePay: webhook được cấu hình đúng và có `SEPAY_WEBHOOK_API_KEY`.
- Với email: đã cấu hình `RESEND_API_KEY` hoặc SMTP + `MAIL_FROM`.
