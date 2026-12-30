# 9. Phụ lục

## 9.1 Tài khoản demo
| Vai trò | Email | Mật khẩu |
|---|---|---|
| Admin | `admin@soundpass.vn` | `Admin@123` |
| Customer | `minhanh.nguyen@example.com` | `User@123` |

## 9.2 Lệnh chạy tham chiếu
```bash
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

## 9.3 API kiểm tra nhanh
```bash
# Health
GET /api/health

# Chatbot
POST /api/chatbot/ask
{
  "message": "Suboi có lịch diễn ở đâu và mấy giờ?",
  "history": []
}
```

## 9.4 Ghi chú nộp kèm
- SRS nên được nộp cùng: UML, ERD/DB script, UI/UX prototype, mã nguồn/demo, báo cáo tiến độ-chi phí, slide.
- Khi xuất PDF/Word, cần bổ sung trang bìa, danh sách thành viên, chữ ký/xác nhận nhóm (nếu giảng viên yêu cầu).
