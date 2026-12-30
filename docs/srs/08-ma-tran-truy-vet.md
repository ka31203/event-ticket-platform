# 8. Ma trận truy vết yêu cầu (rút gọn)

| Yêu cầu | Module/Màn hình | Bằng chứng kiểm tra |
|---|---|---|
| FR-AUTH | Login/Profile/ResetPassword, `auth` module | `README.md`, routes auth, middleware auth |
| FR-CATALOG | Home/Events/EventDetail, `catalog` module | pages/components catalog, `app.js` dùng `/api/catalog` |
| FR-BOOKING | SeatSelection/Checkout/bookingStore | `SeatSelectionPage.jsx`, `CheckoutPage.jsx`, `bookingStore.js` (`MAX_SEATS_PER_ORDER=8`) |
| FR-PAYMENT | Checkout/PaymentPending/Result, `orders` module | `orders.js` có PENDING/PAID/MoMo/SePay/receipt; `PaymentPendingPage.jsx` |
| FR-TICKET | MyTickets/QRCodeTicket/PaymentResult | UI vé + rule chỉ PAID mới có QR |
| FR-ADMIN | `/admin/*`, `admin` module, admin middleware | `requireAdmin`, `app.use("/api/admin")`, pages admin |
| FR-CHATBOT | Chatbot page/window/button, `chatbot` module | `POST /api/chatbot/ask`, `chatbot.service.js` dùng Prisma retrieval |
| NFR-SEC/DEP | backend config/middleware/CI/render | helmet/cors/rate-limit/JWT, `.github/workflows/ci.yml`, `render.yaml` |
