# 6. Yêu cầu phi chức năng

## 6.1 Bảo mật
| ID | Yêu cầu |
|---|---|
| NFR-SEC-01 | Mật khẩu phải được băm (bcrypt), không lưu plain text. |
| NFR-SEC-02 | API bảo vệ dùng JWT Bearer token. |
| NFR-SEC-03 | Phân quyền theo role (`CUSTOMER`/`ADMIN`); admin route bắt buộc kiểm tra quyền. |
| NFR-SEC-04 | Không nhận role từ payload đăng ký công khai. |
| NFR-SEC-05 | Ẩn thông tin nhạy cảm (`passwordHash`) khỏi response. |
| NFR-SEC-06 | Có helmet, CORS, giới hạn kích thước JSON (`32kb`), rate limit chatbot. |
| NFR-SEC-07 | Webhook thanh toán phải kiểm tra khóa/bí mật cấu hình (SePay). |

## 6.2 Hiệu năng
| ID | Yêu cầu |
|---|---|
| NFR-PERF-01 | Trang danh sách/chi tiết sự kiện phản hồi trong mức chấp nhận được với dữ liệu seed/demo (< 3 giây trong môi trường local bình thường). |
| NFR-PERF-02 | API chatbot giới hạn tần suất (60 request/15 phút/IP theo README). |
| NFR-PERF-03 | Truy vấn catalog/chatbot chỉ lấy dữ liệu cần thiết từ DB. |

## 6.3 Tính sẵn sàng và độ tin cậy
| ID | Yêu cầu |
|---|---|
| NFR-REL-01 | Có endpoint health check `/api/health` để giám sát. |
| NFR-REL-02 | Lỗi gửi email xác nhận không được làm hỏng trạng thái thanh toán đã xác nhận. |
| NFR-REL-03 | Khi chưa thanh toán, hệ thống không được cấp QR vé hợp lệ. |
| NFR-REL-04 | Dữ liệu đơn hàng/thanh toán phải nhất quán theo trạng thái (`PENDING`/`PAID`/...). |

## 6.4 Khả năng bảo trì và mở rộng
| ID | Yêu cầu |
|---|---|
| NFR-MAINT-01 | Frontend/backend tách module, dễ phát triển độc lập. |
| NFR-MAINT-02 | Schema Prisma quản lý mô hình dữ liệu tập trung. |
| NFR-MAINT-03 | Có CI tự động kiểm tra build/syntax/test cơ bản. |
| NFR-MAINT-04 | Cấu hình nhạy cảm đặt trong biến môi trường, không hardcode vào mã nguồn. |

## 6.5 Tính dùng được (Usability)
| ID | Yêu cầu |
|---|---|
| NFR-UX-01 | Giao diện có trạng thái loading/empty/error/toast rõ ràng. |
| NFR-UX-02 | Luồng đặt vé theo bước: chọn vé → checkout → chờ thanh toán → kết quả/vé. |
| NFR-UX-03 | Thông báo lỗi nghiệp vụ phải dễ hiểu (hết vé, chưa đăng nhập, thanh toán chưa xác nhận...). |
| NFR-UX-04 | Chatbot hỗ trợ nhập câu hỏi tự do, không bắt buộc mẫu câu hỏi. |

## 6.6 Khả năng triển khai
| ID | Yêu cầu |
|---|---|
| NFR-DEP-01 | Chạy local bằng npm scripts/workspaces. |
| NFR-DEP-02 | Deploy Render bằng blueprint `render.yaml`. |
| NFR-DEP-03 | Start production chạy migrate deploy + seed + start server. |
