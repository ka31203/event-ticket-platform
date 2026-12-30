# 7. Ràng buộc, rủi ro và vấn đề mở

## 7.1 Ràng buộc
- Thời gian môn học/hạn nộp theo yêu cầu giảng viên.
- Nhóm nhỏ, phân công chính 2 dev + review.
- Phụ thuộc dịch vụ ngoài (Render, email provider, SePay/MoMo) khi triển khai thật.

## 7.2 Rủi ro
| Rủi ro | Ảnh hưởng | Hướng giảm thiểu |
|---|---|---|
| Cấu hình env thiếu trên Render | Không gửi mail / không auto-confirm thanh toán | Kiểm tra biến môi trường trước demo |
| Webhook SePay sai cấu hình | Đơn không tự chuyển PAID | Đối chiếu mã đơn/số tiền/STK, kiểm tra log |
| Dữ liệu/encoding lỗi | Hiển thị tiếng Việt sai | Chuẩn hóa Unicode UTF-8, kiểm tra UI |
| Deploy nhầm nhánh/commit | Bản live không có fix mới | Kiểm tra commit hash trên Render trước demo |
| Đồng bộ tài liệu và code | Báo cáo sai khác thực tế | Chụp minh chứng từ hệ thống chạy thật |

## 7.3 Vấn đề mở (cần xác nhận khi báo cáo)
- Mức độ đầy đủ của các màn admin (events/orders/roles/accounts/customers) cần minh chứng bằng demo thực tế.
- Tên thành viên thật, MSSV, vai trò chính thức cần cập nhật vào báo cáo.
- Link Jira/Figma/Drive và quyền truy cập giảng viên cần hoàn tất.
- Bổ sung UML, prototype/Figma, EVM/S-curve nếu nộp đầy đủ hồ sơ môn học.
