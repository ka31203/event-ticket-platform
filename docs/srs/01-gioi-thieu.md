# 1. Giới thiệu

## 1.1 Mục đích
Tài liệu SRS mô tả đầy đủ yêu cầu chức năng và phi chức năng của hệ thống Soundpass, làm cơ sở cho:
- Phân tích, thiết kế, lập trình và kiểm thử.
- Thống nhất phạm vi giữa các thành viên nhóm.
- Đánh giá sản phẩm và nghiệm thu theo môn học.

## 1.2 Phạm vi sản phẩm
Soundpass là ứng dụng web đặt vé sự kiện âm nhạc theo khu vực. Hệ thống cho phép:
- Khách hàng xem sự kiện, chọn vé/ghế, đặt đơn, thanh toán và nhận vé điện tử (QR) sau khi thanh toán thành công.
- Quản trị viên quản lý dữ liệu hệ thống (tài khoản, khách hàng, vai trò, sự kiện/đơn hàng) qua khu vực `/admin`.
- Người dùng tra cứu nhanh thông tin sự kiện qua chatbot RAG bám dữ liệu hệ thống.

Hệ thống gồm 2 phần chạy riêng:
- Frontend: React/Vite (`frontend`).
- Backend API: Node.js/Express + Prisma + PostgreSQL (`backend`).

## 1.3 Định nghĩa, từ viết tắt
| Thuật ngữ | Ý nghĩa |
|---|---|
| SRS | Software Requirements Specification – Tài liệu đặc tả yêu cầu phần mềm |
| Customer | Khách hàng đặt vé |
| Admin | Quản trị viên hệ thống |
| PENDING | Trạng thái đơn chờ thanh toán |
| PAID | Trạng thái đã thanh toán thành công |
| QR vé | Mã QR dùng để xác nhận/soát vé |
| RAG | Retrieval-Augmented Generation (ở dự án này: truy xuất dữ liệu thật rồi trả lời theo context, không dùng LLM) |
| SePay | Dịch vụ webhook nhận biến động thanh toán để tự xác nhận đơn |
| VietQR | Mã QR chuyển khoản ngân hàng theo chuẩn VietQR |
| JWT | JSON Web Token, dùng xác thực phiên đăng nhập |

## 1.4 Tài liệu tham chiếu
- `README.md` – hướng dẫn chạy, API chính, chatbot, tài khoản demo.
- `PROJECT_LOG.md` – quy trình, task, mốc thời gian, PR/commit.
- `backend/prisma/schema.prisma` – mô hình dữ liệu.
- `docs/database/schema.sql`, `docs/database/queries.sql`, `docs/database/erd/*` – thiết kế CSDL/ERD.
- `render.yaml` – cấu hình deploy Render.
- `.github/workflows/ci.yml` – quy trình CI.

## 1.5 Tổng quan tài liệu
- Phần 2 mô tả tổng quan hệ thống.
- Phần 3 đặc tả yêu cầu chức năng.
- Phần 4 mô tả yêu cầu dữ liệu.
- Phần 5 mô tả giao diện ngoài.
- Phần 6 mô tả yêu cầu phi chức năng.
- Phần 7 nêu ràng buộc/rủi ro/vấn đề mở.
- Phần 8-9 nêu truy vết và phụ lục.
