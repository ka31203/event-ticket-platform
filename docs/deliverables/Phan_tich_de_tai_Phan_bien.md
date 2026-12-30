# Soundpass — Phân tích đề tài & Bộ phản biện (thẳng, theo mã nguồn thật)

> Phạm vi: đánh giá **mã nguồn đang có** trong `backend/src`, `frontend/src`, `backend/prisma/schema.prisma`, `docs/database/`, `render.yaml`, `.github/workflows/ci.yml`, `PROJECT_LOG.md` và kết quả đo thực tế tại `https://soundpass.onrender.com/` ngày 30/12/2026. **Không sửa `src`**; mọi "cách vá" là đề xuất để bạn quyết định.
> Nguyên tắc chấm: không khen bừa, không bịa số liệu. Chỗ chưa đo ghi rõ "chưa đo".

---

## BẢNG ĐIỂM TỔNG HỢP (thang 0–10)

| Hạng mục | Điểm | Lý do chấm (có bằng chứng) | Điểm yếu chí mạng |
| --- | --- | --- | --- |
| **1. Vấn đề thực tế** | **7.0** | Có nỗi đau thật: chuyển khoản xong không bị phát QR giả, không bán trùng ghế, không chờ admin duyệt tay (`backend/src/modules/orders.js`: `issuePaidOrder` chỉ chạy sau `PAID`). | "Hủy vé / hoàn 80%" chỉ là hứa trên UI, không có API; không có cơ chế giữ chân nào chạy thật trên server. |
| **2. Giải pháp & khác biệt** | **7.5** | `PENDING → SePay webhook → PAID → sinh Ticket+QR` + chatbot RAG-only không LLM (`chatbot.service.js`) là khác biệt thật so với bài CRUD đặt vé. | Chatbot trả lời **sai sự thật**: `STATIC.buy` nhắc "VNPay, thẻ", `STATIC.cancel` hứa hủy/hoàn 20% trong khi backend không có luồng này. |
| **3. Kiến trúc & Database** | **7.0** | 16 model Prisma, `@@unique([eventId, seatCode])` trên `SeatReservation` & `Ticket`, `orderCode/ticketCode/transactionCode @unique`, cập nhật tồn kho có điều kiện nguyên tử trong `$transaction`. | `docs/database/` thiết kế **21 bảng**, 7 bảng (Organizer, Area, Seat, PromoCode, TicketHold, CheckIn, KnowledgeDocument) **không tồn tại trong Prisma thật**; `test_schema.sh` test DB mô phỏng, không test DB production. |
| **4. Bảo mật & phân quyền** | **8.0** | `authenticate` verify JWT rồi **đọc role từ DB** (`auth.middleware.js`), `router.use(authenticate, requireAdmin)` cho toàn bộ `/api/admin`, Zod `.strict()`, bcrypt 12, `timingSafeEqual` cho SePay key và HMAC MoMo, idempotency qua `transactionCode`. | JWT stateless → `/api/auth/logout` chỉ xóa ở client, không revoke; `ActivityLog`/`Notification` có bảng nhưng **không được ghi** ở luồng nghiệp vụ nào. |
| **5. Hiệu năng & vận hành** | **5.5** | Deploy thật trên Render, `/api/health`, CI chạy build + `node --test`, có SePay/MoMo thật. | Free tier cold start (đo 10 request: **2 request đầu lỗi**, chậm nhất 1523.8 ms), polling cứng **3 giây** gọi cả `queryMomoPayment` ra MoMo (~20 req/phút/user), **chưa có p50/p95, EXPLAIN, backup/PITR**; Render chưa cấu hình email. |
| **6. UI/UX & trải nghiệm** | **5.0** | Bảng màu ink/paper/accent không rơi vào purple-gradient SaaS; có stepper, copy nội dung chuyển khoản 1 chạm, QR thanh toán VietQR thật. | `styles.css` hero có orbit xoay, sparkle nhấp nháy, blur, gradient trang trí; `useMockLoad(350)` giả độ trễ; `rating: 4.8` giả cho mọi show; ~100 dòng form thẻ/tài khoản chết `{false && ...}`; hủy vé chỉ sửa localStorage. |

**Tổng: 6.7/10** — Backend/nghiệp vụ thanh toán là phần đáng bảo vệ nhất; UI, vận hành và tính nhất quán giữa tài liệu–code– chatbot là phần dễ bị hạ điểm nhất.

---

# PHẦN 1 — ĐỀ TÀI CÓ TẠO ẤN TƯỢNG THẬT KHÔNG?

## 1.1 Giải pháp thực tế hay bài tập CRUD?

**Câu trả lời thẳng: 70% là nghiệp vụ thanh toán có thật, 30% vẫn là CRUD + mock vỏ.**

| Thành phần | Bằng chứng | Đánh giá |
| --- | --- | --- |
| Chống phát vé trước khi thu tiền | `orders.js: issuePaidOrder()` kiểm tra `paymentStatus === "PENDING"`, `payment.requestId` khớp, `transactionCode` chưa có, `activeReservations >= reservedSeatCount`, rồi mới `ticket.create` + `qrCode` | **Đây là phần "đắt" nhất của đề tài.** Hội đồng nên được dẫn vào đúng 40 dòng này. |
| Đối soát chuyển khoản | `POST /orders/sepay/webhook`: `timingSafeEqual("Apikey " + SEPAY_WEBHOOK_API_KEY)`, `gateway === "mbbank"`, `isCredit`, khớp `MBANK_ACCOUNT_NUMBER`, `SOUNDPASS <orderCode>`, khớp **số tiền chính xác**, chưa hết hạn | Có thật, không phải mock. |
| Chống bán trùng tồn kho/ghế | `ticketType.updateMany({ where: { ..., quantity: { gte: sold + reserved + qty } } })` trong `$transaction`; `@@unique([eventId, seatCode])` | Đúng hướng; nhưng xử lý lỗi va chạm ghế chưa mịn (xem Phần 2.A). |
| Chatbot RAG-only | `chatbot.service.js: retrieve()` đọc `prisma.event.findMany` tối đa 60 bản ghi, score theo artist/city/category/budget, trả `sources` | Không gọi LLM, không bịa → **điểm cộng thật**, nhưng static answer sai (xem 1.4). |
| Admin CRUD | `admin.routes.js`: accounts/customers/roles/regions/events/ticket-types + `GET /orders` | Đây **chính là CRUD**; không nên dùng nó làm "điểm nhấn" khi bảo vệ. |
| Hủy vé / hoàn tiền | `MyTicketsPage.confirmCancel()` gọi `cancelBooking()` → `useAppStore` → `localStorage` | **Không có backend.** Reload là vé hiện lại. Chatbot vẫn hứa hoàn 80%. |

## 1.2 Vấn đề người dùng thật nào đã được giải quyết?

Đã giải quyết (có mã nguồn chứng minh):
1. **Mua vé nhạc không bị "trả tiền rồi mới biết hết vé / QR giả"**: QR vé (`qrValue`, `qrCode`) chỉ tồn tại khi `paymentStatus === "PAID"` (`frontend/src/utils/bookings.js: isBookingPaid`).
2. **Không phải inbox ban tổ chức hỏi "show nào, giá bao nhiêu, ở đâu"**: catalog API + chatbot RAG trả lời trực tiếp từ DB.
3. **Không chờ admin xác nhận thủ công**: SePay/MoMo IPN tự chuyển `PENDING → PAID`.

Chưa giải quyết / chưa đủ "đau" nếu muốn nói về **quan sát thực tế**:
- **Sợ chuyển nhầm nội dung / nhầm số tiền**: đã giảm bằng copy-1-chạm + VietQR, nhưng nếu user vẫn sửa nội dung thì đơn treo 30 phút rồi `FAILED`, tiền đã vào tài khoản → **hiện không có luồng đối soát/hoàn thủ công**. Đây là nỗi đau thật nên đưa vào báo cáo như "rủi ro đã nhận diện + quy trình xử lý đề xuất", đừng nói là đã xong.
- **Vé bị lỗi / cần đổi thông tin người nhận**: UI nói "liên hệ ban tổ chức trước khi hủy" nhưng không có kênh hỗ trợ, không có ticket hỗ trợ.

## 1.3 Retention: hiện có gì, nên thêm gì?

| Cơ chế | Hiện trạng (bằng chứng) | Đánh giá thật |
| --- | --- | --- |
| "Vé của tôi" / lịch sử đơn | `GET /api/orders` chỉ trả `paymentStatus: "PAID"`; `MyTicketsPage` merge với `localStorage` | Có, nhưng **chỉ lưu vé đã PAID** → đơn PENDING/FAILED mất khi đổi máy, không thể tra cứu lại để thanh toán tiếp. |
| Bot giải đáp nhanh | `POST /api/chatbot/ask`, 60 req/15 phút/IP | Có, nhưng câu trả lời tĩnh có thông tin sai → làm người dùng **mất niềm tin**, phản retention. |
| Thông báo | Có bảng `Notification` trong Prisma | **Chưa có API ghi/đọc** → không phải cơ chế giữ chân, chỉ là schema. |

**2–3 cơ chế retention đúng nghĩa, không phải "thêm tính năng rỗng":**
1. **Khôi phục đơn PENDING/FAILED theo mã đơn** (đã có `GET /api/orders/:orderCode`, chỉ cần cho tra cứu không cần đăng nhập hoặc thêm mục "Đơn chờ thanh toán"): giải đúng nỗi đau "đóng trình duyệt lúc đang chuyển khoản".
2. **Gửi lại biên nhận idempotent** (`POST /api/orders/:orderCode/resend-receipt` **đã có thật** trong `orders.js`): biến lỗi email thành trải nghiệm tự phục vụ, không mất vé. Đây là retention miễn phí mà bạn đang có nhưng chưa nói trong slide.
3. **Nhắc lịch diễn trước show qua Notification + email** (dùng bảng `Notification` đã có): lý do quay lại app tự nhiên nhất của vé nhạc, không cần AI.

## 1.4 Bảng nâng tầm — khả thi & ưu tiên

| Ý tưởng | Giá trị thực | Độ khó | Có nên làm trong đồ án? | Lý do (thẳng) |
| --- | --- | --- | --- | --- |
| **RAG có trích dẫn nguồn** | Cao | Thấp | **CÓ, làm ngay bằng cách nói đúng cái đang có** | `chatbot.service.js` **đã trả `sources: [{type:"event", id, label}]`** và frontend đã hiển thị nguồn. Việc cần làm là **sửa 2 chuỗi `STATIC.buy`/`STATIC.cancel` cho khớp thực tế**, không phải thêm tính năng. |
| **OCR ảnh hóa đơn + tự điền form** | **Thấp / âm** | Cao | **KHÔNG** | SePay webhook đã đối soát trực tiếp từ dòng tiền thực (`STK + số tiền + nội dung`), **tin cậy hơn ảnh** (ảnh có thể Photoshop, edit nội dung, chụp đơn cũ). Thêm OCR chỉ tạo thêm bề mặt gian lận và làm đề tài bị hỏi "tại sao không dùng webhook có sẵn?". Nếu vẫn muốn nhắc trong slide, phải trình bày như **phương án dự phòng khi không có webhook**, kèm trade-off rõ ràng. |
| **Tìm kiếm ngữ cảnh (location + thời gian + ngân sách + nghệ sĩ + còn vé)** | Trung bình | Trung bình | **CÓ, nhưng gắn vào cái đã có** | `knowledge.js` đã parse city/category/budget/artist và `eventToContext` đã có `available: quantity - sold`. Tuy nhiên `buildEventAnswer` **không hiển thị "còn vé"** và `retrieve` lấy `take: 60` rồi lọc trong RAM → chưa phải tìm kiếm thông minh thực thụ. Đừng gọi là "AI search", hãy gọi là "tìm kiếm theo ý định có ràng buộc dữ liệu". |
| **Nguyên tắc "1 vấn đề thật > 10 tính năng"** | — | — | **Cắt: OCR, VNPay/thẻ, hủy vé giả, rating 4.8 giả, hero hoạt ảnh trang trí. Giữ: SePay gating + QR sau PAID + RAG trích nguồn + resend receipt.** | Đây chính là câu trả lời gọn nhất cho hội đồng khi bị hỏi "sao không làm thêm tính năng X?". |

---

# PHẦN 2 — BẢNG PHẢN BIỆN BẮT BUỘC

## A. Kiến trúc & Database

| Hội đồng hỏi | Trả lời đúng sự thật (kèm minh chứng) | Điểm yếu thật + cách vá |
| --- | --- | --- |
| **Tại sao tách Region/Category/Event/TicketType/Order/OrderItem/Payment/SeatReservation/Ticket?**
| Tách theo **vòng đời và cardinality**: `Event` (1) — `TicketType` (n) — `OrderItem` (n) lưu **giá tại thời điểm mua** (`price`, `subtotal` trong `OrderItem`), nên đổi giá show sau này không làm lệch đơn đã chốt. `Payment` tách riêng để lưu `requestId`, `transactionCode`, `paidAt` phục vụ đối soát/idempotency. `SeatReservation` tách khỏi `Ticket` vì **ghế được giữ trước khi thu tiền, vé chỉ sinh sau PAID** — đây là lý do kiến trúc cốt lõi. `backend/prisma/schema.prisma`. | Docs thiết kế `docs/database/` nói 21 bảng nhưng Prisma thật chỉ **16 model**; 7 bảng thiết kế chưa triển khai. **Vá lời**: "21 bảng là bản thiết kế mục tiêu (có ERD + 9 truy vấn + 17 test trên DB mẫu); production chạy 16 model đã migration, 7 bảng còn lại là roadmap và tôi nói rõ ranh giới này." Không được nói "đã triển khai 21 bảng". |
| **Chuẩn 3NF? Có denormalize không?** | 3NF ở các bảng danh mục (`Region`, `Category`, `Event`, `Role`); **cố tình denormalize có kiểm soát**: `OrderItem.price/subtotal` (snapshot giá), `Order.customerName/customerEmail` (snapshot người nhận, không phụ thuộc việc đổi hồ sơ `User`), `TicketType.sold/reserved` (bộ đếm tồn kho để tránh `COUNT(Ticket)` mỗi lần đặt), `Order.receiptEmailStatus/receiptEmailError`. | `sold`, `reserved`, `ticketType.sold` có thể lệch nếu migration/restore sai → cần định kỳ `reconcile` đối chiếu với `Ticket` + `Payment`. Chưa có job này; phải nói "chưa có, đề xuất cron đối soát". |
| **Ràng buộc nào chống trùng mã đơn / mã vé / ghế?** | `Order.orderCode @unique`, `Ticket.ticketCode @unique`, `SeatReservation @@unique([eventId, seatCode])`, `Ticket @@unique([eventId, seatCode])` (nullable seatCode nên với vé đứng không áp dụng), `Payment.orderId @unique`, `Payment.transactionCode @unique`, `Payment.requestId @unique`, `TicketType @@unique([eventId, name])`. | `Ticket @@unique([eventId, seatCode])` cho phép nhiều row `seatCode = NULL` (đúng cho vé đứng) nhưng **không chặn cùng 1 ghế bị hủy rồi bán lại cùng lúc** nếu không cópartial/filter điều kiện `status != 'CANCELLED'` như `docs/database/schema.sql` thiết kế. Nói rõ: production dùng unique cứng + xóa `SeatReservation` khi thanh toán. |
| **Index nào đã có? Đo EXPLAIN chưa?** | Có sẵn trong schema: `Event @@index([status, startDate])`, `@@index([regionId, startDate])`, `@@index([categoryId, startDate])`; `Order @@index([userId, createdAt])`, `@@index([eventId, createdAt])`, `@@index([status, paymentStatus])`; `Ticket @@index([userId, createdAt])`; `ActivityLog` 4 index; `SeatReservation @@index([expiresAt])`. **CHƯA đo EXPLAIN / p50-p95 trên production DB.** | Bị hỏi "đã tối ưu chưa" thì **không được nói đã đo**. Trả lời: "đã ĐỊNH NGHĨA index theo pattern truy vấn, chưa chạy EXPLAIN ANALYZE; kế hoạch đo bằng `EXPLAIN (ANALYZE, BUFFERS)` trên 3 truy vấn nặng nhất trước khi bảo vệ." Bảng đo ở Phần 2.C. |
| **2 người cùng giữ ghế cuối / cùng đổi dữ liệu có xung đột không?** | Có 2 lớp: (1) **Tồn kho vé**: `ticketType.updateMany` với điều kiện `quantity >= sold + reserved + qty` là **atomic row lock** trong PostgreSQL → chỉ 1 người đi qua, người kia nhận `count = 0` → `409`. (2) **Cùng ghế**: `SeatReservation @@unique([eventId, seatCode])` + xóa reservation hết hạn trước khi `createMany`. (3) **Thanh toán lặp**: `issuePaidOrder` đọc lại `paymentStatus` trong `$transaction` và kiểm tra `transactionCode` → webhook lặp không sinh trùng vé. | **Lỗ hổng thật**: khi 2 người chọn **cùng 1 ghế đang tự do**, cả hai có thể cùng xóa expired reservation rồi `createMany`; người thứ hai dính `P2002` **không được bắt** trong `orders.js` → trả `500 Internal server error` thay vì `409 "Ghế vừa bị người khác giữ"`. Cách vá: bắt `P2002` → `AppError(..., 409)` và retry/refresh sơ đồ ghế. Câu trả lời bảo vệ phải thừa nhận điều này. |
| **DB sự cố thì khôi phục thế nào?** | **Thật**: `render.yaml` dùng Render Postgres `plan: free`, startCommand chạy `prisma migrate deploy && node prisma/seed.js`. **Chưa có** tài liệu backup/PITR, chưa có script đối soát SePay. | Đừng bịa "đã có PITR 7 ngày" (free plan không có PITR đầy đủ). Trả lời trung thực + quy trình đề xuất: (1) export `pg_dump` định kỳ trước demo, (2) khi restore: đối chiếu `Payment.transactionCode` với log SePay / MoMo IPN, (3) đơn `PAID` nhưng thiếu `Ticket`/`receiptEmailStatus` → chạy lại `issuePaidOrder` (idempotent) và `POST /orders/:code/resend-receipt`, (4) ghi `ActivityLog`. |

## B. Bảo mật & Phân quyền

| Hội đồng hỏi | Trả lời đúng sự thật (kèm minh chứng) | Điểm yếu thật + cách vá |
| --- | --- | --- |
| **User gọi trực tiếp `/api/admin/*`, sửa role trong payload, giả JWT thì sao?** | `admin.routes.js: router.use(authenticate, requireAdmin)`. `authenticate` verify chữ ký bằng `JWT_SECRET`, lấy `payload.sub` rồi **truy DB lấy `roleKey` và `status` hiện tại** (`auth.middleware.js`), **không tin field `role` trong token hay body**. `requireAdmin` trả `401` nếu chưa đăng nhập, `403 Forbidden` nếu role ≠ `ADMIN`. Mọi schema admin dùng `.strict()` nên field lạ bị từ chối `400`. | **Chưa có log từ chối 403** (`error.middleware.js` chỉ `console.error` cho `status >= 500`). Nếu bị hỏi "có log không" → trả lời "chưa, đề xuất thêm log audit cho 401/403 kèm IP". Frontend `RequireAdmin.jsx` chỉ là **chặn UX** đọc `localStorage`, không phải hàng rào bảo mật — nói rõ để khỏi bị bắt bẻ. |
| **Đăng ký public có nhận `role` không?** | **Không.** `registerSchema = z.object({name,email,password}).strict()` (`auth.validation.js`), `auth.service.js` gán cứng `roleKey: "CUSTOMER"`. Gửi thêm `role: "ADMIN"` → `400`. | Đúng, nhưng admin **có thể tạo/cấp `ADMIN`** qua `POST /api/admin/accounts` (`accountCreateSchema` nhận `roleKey`) — đây là quyền hợp pháp của admin, cần giải thích kèm nguyên tắc "tối thiểu quyền" và nên chặn self-escalation/kiểm tra `isSystem`. |
| **Tài khoản bị đánh cắp có cơ chế gì?** | `bcrypt` cost 12; JWT `JWT_SECRET >= 32 ký tự`, hạn `1d`; forgot/reset dùng `randomBytes(32)` **chỉ lưu SHA-256 hash**, hạn 30 phút, xóa token cũ và xóa token sau khi dùng; `publicUser` **không trả `passwordHash`**; Helmet + CSP, CORS theo `CLIENT_URL`, `express.json({limit:"32kb"})`, rate limit 20 req/15 phút cho auth và 60 req/15 phút cho chatbot, `app.disable("x-powered-by")`, `.env` không commit. | **Thiếu thật**: (1) `logout` không revoke JWT (client tự xóa), (2) chưa có 2FA, (3) reset password **không xóa các token cũ**, (4) đổi mật khẩu không xóa session khác, (5) `ActivityLog` chưa được ghi. Nói thẳng: "đây là kiến trúc phù hợp quy mô đồ án; 2FA/refresh-token rotation nằm trong roadmap". |
| **Webhook thanh toán giả mạo / lặp thì sao?** | SePay: `secureWebhookKeyMatches` dùng `timingSafeEqual` với `Apikey <SEPAY_WEBHOOK_API_KEY>`, **thiếu key → 401**; sau đó khớp `gateway=mbbank`, chiều `in/credit`, `accountNumber === MBANK_ACCOUNT_NUMBER`, `SOUNDPASS <orderCode>`, **số tiền đúng bằng `order.totalAmount` và `payment.amount`**, chưa quá `expiresAt`. MoMo IPN: HMAC-SHA256 theo canonical string + `secureEqual`, khớp `partnerCode`, `requestId`, `amount`. Idempotency: `transactionCode @unique` + `issuePaidOrder` return sớm nếu đã `PAID` hoặc đã có `transactionCode`. | Nếu **`SEPAY_WEBHOOK_API_KEY` chưa set trên Render** thì webhook luôn `401` → đơn MB Bank không bao giờ `PAID`. Đây là cấu hình, không phải bug code; phải kiểm tra trước khi demo. Ngoài ra `app.set("trust proxy", 1)` chỉ đúng nếu có đúng 1 lớp proxy của Render; cấu hình sai có thể làm rate-limit đếm nhầm IP. |

## C. Hiệu năng & Quy mô ("10.000 user cùng lúc")

**Tính toán sơ bộ, không bịa**: Render `plan: free` (1 instance, 512 MB RAM, ~0.1 CPU, ngủ khi idle) + Postgres `plan: free` (kết nối tối đa ~20–25, 1 GB). Với 10.000 user đồng thời:
- **Nút thắt 1 — Cold start & CPU đơn lẻ**: đo thực tế 10 request liên tiếp tới `/api/health` lúc 30/12/2026: **2 request đầu thất bại**, các lần thành công `205.4 / 228.9 / 250.2 / 256 / 256.9 / 282.9 / 705 / 1523.8 ms`. Đây là số đo thật của 1 client tuần tự, **không phải load test**.
- **Nút thắt 2 — Polling**: `PaymentPendingPage.jsx` `setInterval(refresh, 3000)` **cứng**, không backoff. Với MoMo, mỗi lần refresh gọi `GET /api/orders/:code` → backend gọi `queryMomoPayment()` (HTTP ra MoMo, timeout 12s). **1 user = ~20 request/phút vào cả app lẫn cổng MoMo**; 1.000 user đang chờ thanh toán = ~20.000 req/phút + 20.000 call tới MoMo.
- **Nút thắt 3 — Chatbot**: mỗi `/api/chatbot/ask` làm `prisma.event.findMany(take: 60, include: region/category/ticketTypes)` rồi lọc trong JS, **không cache**.
- **Nút thắt 4 — Connection pool**: `PrismaClient` mặc định pool `num_cpus * 2 + 1`; trên free plan dễ chạm giới hạn kết nối Postgres khi có đột biến.

| Endpoint | Số req | p50 | p95 | Lỗi | Cách đo (kế hoạch, **chưa chạy load test**) |
| --- | --- | --- | --- | --- | --- |
| `GET /api/health` | 10 (tuần tự, thật) | **256 ms** | **~1195 ms** (đo được cao nhất 1523.8 ms) | **2/10** (cold start) | PowerShell `Invoke-WebRequest` + Stopwatch, 30/12/2026 |
| `GET /api/catalog/events` | 1 (thật) | 200 OK, 22.068 bytes | — | 0 | `Invoke-WebRequest`, không đo phân phối |
| `GET /api/catalog/events` | 100 virtual users / 60s | **chưa đo** | **chưa đo** | **chưa đo** | `k6 run` / `autocannon` từ máy khác, ghi p50/p95/p99 + error rate |
| `POST /api/chatbot/ask` | 100 VU / 60s | **chưa đo** | **chưa đo** | **chưa đo** | `k6` với payload cố định, kèm `EXPLAIN ANALYZE` truy vấn `Event.findMany` |
| `GET /api/orders/:code` (PENDING MoMo) | 50 VU / 60s | **chưa đo** | **chưa đo** | **chưa đo** | Đo riêng để lộ chi phí `queryMomoPayment` |
| `POST /api/orders/sepay/webhook` | 50 req burst | **chưa đo** | **chưa đo** | **chưa đo** | Kiểm tra idempotency + không trùng `Ticket` |

**Câu trả lời khi bị hỏi "10.000 user thì sao?" (không bịa)**: "Ở cấu hình Render free hiện tại thì **không chịu được 10.000 user đồng thời** — tôi không né câu này. Điểm nghẽn đầu tiên là polling 3s gọi sang MoMo và số kết nối Postgres. Lộ trình scale: (1) đổi polling sang exponential backoff + SSE, (2) PgBouncer + tăng plan instance/DB, (3) cache catalog 30–60s + Redis cho rate limit, (4) đẩy webhook/email vào queue, (5) CDN ảnh. Mức 10.000 CCU là **mục tiêu thiết kế, không phải kết quả đã kiểm thử**."

## D. Chính xác dữ liệu & Trách nhiệm

| Hội đồng hỏi | Trả lời đúng sự thật (kèm minh chứng) | Điểm yếu thật + cách vá |
| --- | --- | --- |
| **User nhập sai email / vượt tồn / chọn ghế đã bán / mã giảm giá sai / nội dung CK sai?** | Hai lớp validation: FE `CheckoutPage.validateCustomer` (tên, email regex, SĐT `^0\d{9}$`), BE `createOrderSchema` + `validateBody` (Zod). Vượt tồn → `409 "Vé ... đã hết hoặc vừa được người khác đặt"`; trùng/mất ghế → `409`; mã sai → FE `findPromo` báo lỗi, BE chỉ chấp nhận `"" / SOUNDPASS10 / SINHVIEN`; **nội dung CK sai** → `sepay/webhook` trả `matched:false`, đơn tự `FAILED` khi hết hạn, **không sinh vé, không cộng tiền**. | Countdown FE cứng `1800` giây cho **cả 2 phương thức**, trong khi BE cấp `30 phút` cho MBBANK và `10 phút` cho MoMo → user MoMo thấy đồng hồ sai. Phải nói rõ hoặc sửa. |
| **Ai trả kết quả sai thì sao? Có cho user tự sửa không?** | Chính sách phân biệt rõ: **(1) Lỗi đầu vào của user** (email/phone/số lượng, đơn còn `PENDING`) → cho sửa lại qua hủy đơn hết hạn + tạo mới; không cho sửa đơn `PAID`. **(2) Lỗi hệ thống / đối soát sai** (báo `PAID` nhầm, webhook khớp nhầm) → **không cho user tự sửa vé/đơn**, phải có `ActivityLog` + biên bản đính chính/hoàn tiền do admin thực hiện. | **`ActivityLog` hiện chưa được ghi ở bất kỳ luồng nào** (chỉ có model + index). Không được nói "đã có nhật ký đầy đủ". Nói: "schema đã chuẩn bị bảng, chưa wired; trước bảo vệ cần ít nhất log các thao tác admin + chuyển trạng thái PAID/FAILED". |
| **Email biên nhận lỗi nhưng đơn đã PAID?** | Đã xử lý đúng: `sendPaymentSuccessEmail` nằm **ngoài** `$transaction` của `issuePaidOrder`, lỗi chỉ ghi `receiptEmailStatus: "FAILED"` + `receiptEmailError` (đã redact email/API key qua `safeReceiptError`), **không làm fail thanh toán**. Có `POST /api/orders/:orderCode/resend-receipt` dùng `updateMany(... status: FAILED → PENDING)` làm **claim nguyên tử** → không gửi trùng; `SENT` thì trả về ngay. | Render **chưa set `RESEND_API_KEY` + `MAIL_FROM`** → mọi đơn PAID trên live hiện `receiptEmailStatus = FAILED`, và nút "Gửi lại biên nhận" cũng chưa gửi được cho đến khi cấu hình xong. Đây là việc phải làm trước demo. |

## E. Chứng minh "chạy thật" trước hội đồng

**Checklist bằng chứng (đã kiểm tra được):**
- `https://soundpass.onrender.com/api/health` → `200 {"success":true,"data":{"status":"ok"}}`
- `https://soundpass.onrender.com/api/catalog/events` → `200`, 22.068 bytes
- Trang chủ → `200`, bundle hiện tại `assets/index-Fh4NTMk5.js`, `assets/index-DMm9BRm7.css`
- `render.yaml` (blueprint), `.github/workflows/ci.yml` (build FE + `node --check` BE + `npm run test -w @event-platform/backend`)
- `PROJECT_LOG.md`: commit/PR/timeline; Jira `F5` 8 sprint; `git log` trên repo
- Tài khoản demo: `admin@soundpass.vn / Admin@123`, `minhanh.nguyen@example.com / User@123`

**Script demo 3 phút (dùng QR trên slide trỏ tới URL thật, không phải ảnh mock):**
| Phút | Hành động | Điểm chứng minh |
| --- | --- | --- |
| 0:00–0:30 | Quét QR → `/` → chọn TP.HCM → `/events` → mở `hcm-music-night` | Dữ liệu từ Postgres qua `/api/catalog/events`, không mock |
| 0:30–1:15 | `/events/hcm-music-night/select` chọn ghế → `/checkout` → tạo đơn MBBANK | `GET /api/orders/<code>` trả `paymentStatus: PENDING`, **không có `qrValue`** |
| 1:15–2:00 | Quét VietQR / chuyển khoản đúng nội dung `SOUNDPASS <mã đơn>` → chờ SePay webhook | Trang tự nhảy `/payment/success`, `/my-tickets` **lúc này mới có QR vé** |
| 2:00–2:30 | Đăng xuất → đăng nhập tài khoản customer → gõ `/admin` | Bị chuyển về `/login`; gọi `GET /api/admin/orders` bằng token customer → `403` (mở DevTools Network) |
| 2:30–3:00 | Hỏi chatbot: *"Suboi có lịch diễn ở đâu và mấy giờ?"* | Trả lời kèm `sources` từ DB; hỏi ngoài phạm vi → từ chối rõ ràng |

> **Cảnh báo trước khi demo**: nếu chưa set `SEPAY_WEBHOOK_API_KEY`, `MBANK_ACCOUNT_NUMBER`, `RESEND_API_KEY`, `MAIL_FROM` trên Render thì nhánh MB Bank và email sẽ không chạy. Hãy chạy thử 1 đơn **trước** ngày bảo vệ và chụp màn hình response webhook `matched: true`.

---

# PHẦN 3 — UI/UX KHÔNG ĐI THEO KHUÔN "AI / TEMPLATE ĐẠI TRÀ"

> Không có ảnh chụp màn hình được đính kèm trong phiên này, nên phần dưới **dựa trên mã nguồn thật** (`styles.css`, `HomePage.jsx`, `MyTicketsPage.jsx`, `CheckoutPage.jsx`, `catalog.js`, `bookings.js`), không phải đoán màu sắc từ ảnh.

## 3.1 Điểm "đại trà / AI sinh" đang có thật trong code

| Vị trí | Bằng chứng | Tại sao bị chê |
| --- | --- | --- |
| `frontend/src/styles.css` (dòng ~250–550) | `.tickets-hero` radial-gradient + dotted mask, `.tickets-orbit--two` xoay 28s, `.tickets-hero__ticket` lơ lửng `tickets-float 4.5s`, `.tickets-hero__spark` nhấp nháy, `backdrop-filter: blur(8px)`, `.booking-card` stagger animation `calc(var(--card-index)*75ms)` | **Decorative motion không mang thông tin** — đúng dấu hiệu "landing page AI sinh ra". Người đang vội mua vé không cần hạt sao nhấp nháy. |
| `frontend/src/pages/HomePage.jsx` | `useMockLoad(350, ...)` | **Giả độ trễ 350ms** dù dữ liệu đã có từ API → cảm giác "demo mock" chứ không phải sản phẩm thật. |
| `frontend/src/modules/catalog.js` | `rating: 4.8`, `tone: "#1f3040"`, `tags: []`, `highlights: []`, `seating: { type: "standing" }`, `organizer.description: ""` | **Số liệu giả** (mọi show đều 4.8 sao) + field rỗng → hội đồng hỏi "rating 4.8 lấy từ đâu?" là bí. |
| `frontend/src/pages/CheckoutPage.jsx` | ~100 dòng form **thẻ tín dụng / chuyển khoản cũ** nằm trong `{false && ...}`; `secondsLeft = 1800` cứng; text "Demo: SOUNDPASS10" | Code chết + đồng hồ sai với backend + chữ "Demo" ngay màn thanh toán → phá niềm tin. |
| `frontend/src/utils/bookings.js` | `buildPaymentQrValue` kiểm tra `"Chuy?n kho?n" || "MoMo" || "VNPay"` trong khi backend phát `"MBBANK"` | Hàm chết/điều kiện sai; `BANK_ACCOUNT` hardcode tên người nhận cá nhân trong FE. |
| `frontend/src/pages/MyTicketsPage.jsx` | Hủy vé chỉ `cancelBooking()` → localStorage, thông báo "hoàn 80% trong 3-5 ngày" | **Hứa không có thật** — lỗi UX nghiêm trọng nhất, không phải lỗi thẩm mỹ. |

**Điểm không đại trà cần GIỮ**: bảng màu `ink-950 #0b121b`, `paper #f7f5f0`, `accent #e4572e` (giấy vé + mực in + đèn sân khấu) và font `Manrope / DM Sans` đã có cá tính riêng, **không cần đổi sang purple-gradient**. Việc cần làm là **bớt trang trí, tăng trung thực dữ liệu**.

## 3.2 Định hướng thiết kế có nhận diện riêng: "Physical Ticket / Stage Light"

| Thành phần | Định nghĩa cụ thể |
| --- | --- |
| **Concept** | *Vé giấy in nhiệt dưới ánh đèn sân khấu đêm*. Không có SaaS dashboard, không có orb phát sáng. Mỗi màn hình như một phần của **tấm vé / poster concert**: mã đơn kiểu số serialize, đường cắt răng cưa (perforation) giữa phần thông tin và phần QR, dấu đóng dấu "PAID / ĐÃ THANH TOÁN". |
| **Moodboard bằng lời** | Giấy bồi màu kem `#F7F5F0`, mực đen xanh `#0B121B`, cam đỏ đèn sân khấu `#E4572E`, vàng nhạt giấy cũ `#E8DFC8`, bụi đèn mờ `#1B2B3B`. Không blur nền, không gradient cầu vồng, không icon 3D. |
| **Bảng màu (hex)** | `Ink950 #0B121B` · `Ink900 #101A26` · `Paper #F7F5F0` · `Paper2 #EFECE4` · `Line #E3DED2` · `Accent #E4572E` · `AccentDark #C44722` · `Success #2F7D54` · `Warning #A9761C` · `Danger #B93B2F` · `Muted #6B7280` |
| **Typography** | Display: **Manrope 800** (poster/tiêu đề show, tracking `-0.03em`), Body: **DM Sans 400/600**, Mã đơn / mã vé / STK: **JetBrains Mono 500** (bắt buộc để chống nhầm số). Không dùng font chữ "AI" kiểu Inter mặc định cho mọi thứ. |
| **Grid & khoảng trắng** | Desktop 12 cột / max 1180px, gutter 24px; Mobile 4 cột / 16px. Spacing 4-8-12-16-24-32-48. Radius: `8px` control, `12px` card, `0px` ở mép vé (vuốt phẳng như giấy cắt). |
| **Motion tiết chế** | Chỉ 3 loại: (1) `120ms` đổi trạng thái nút/select, (2) `180ms` chuyển tab, (3) **đếm ngược giữ ghế + pulse nhẹ khi chuyển `PENDING → PAID`**. Xóa orbit/sparkle/blur/float/stagger. `prefers-reduced-motion` tắt hết. |
| **Nguyên tắc mobile vội** | 1 mục tiêu / màn hình · stepper 3 bước luôn thấy · **tóm tắt giá dính đáy màn hình** (sticky bottom bar trên mobile) · vùng chạm ghế ≥ 44×44px · trạng thái `PENDING / PAID / FAILED` luôn dùng **màu + chữ + icon** (không chỉ màu) · nút "Copy nội dung chuyển khoản" nằm ngay dưới mã đơn, không cần cuộn. |
| **Sáng tạo có mục đích** | (1) **Vé kỹ thuật số dạng vé giấy**: phần trên thông tin show, đường răng cưa, phần dưới QR + `TKT-...` + số ghế + dấu "PAID"; (2) **Thanh giữ ghế đếm ngược đồng bộ với `expiresAt` thật từ server** (30' MBBANK / 10' MoMo, không phải 1800 cứng); (3) **Khối thanh toán 1 chạm**: VietQR + STK + nội dung `SOUNDPASS <mã>` + nút copy; (4) **Trạng thái đối soát realtime có nhãn nguồn**: "Đang chờ SePay báo tiền về" → "Đã đối soát lúc HH:mm". |

---

# PHẦN 4 — KẾ HOẠCH FIGMA CHI TIẾT (vẽ được ngay, không đụng `src`)

## 4.1 Cấu trúc file Figma `Soundpass_Design_v1.fig`

| Page | Nội dung |
| --- | --- |
| `00 Cover & Direction` | Moodboard 3 ảnh (vé giấy, ánh đèn sân khấu, poster concert), bảng màu, typography specimen, nguyên tắc "trung thực dữ liệu" |
| `01 Design System` | Tokens + 12 component có variants (xem 4.3) |
| `02 Customer Flow` | Desktop 1440 + Mobile 390 cho `/`, `/events`, `/events/:id`, `/events/:id/select` |
| `03 Payment & Ticket` | `/checkout`, `/payment/pending`, `/payment/success`, `/my-tickets`, resend-receipt modal |
| `04 Auth & Account` | `/login`, `/reset-password`, `/profile` |
| `05 Chatbot` | Floating window + `/chatbot` full page, states: answer có `sources`, offtopic, error, rate-limit |
| `06 Admin` | `/admin` overview + 10 trang quản trị (dạng bảng dữ liệu, không dashboard biểu đồ trang trí) |
| `07 States & Responsive` | loading / empty / error / sold-out / unauthorized / expired / email-failed cho mọi frame chính |
| `08 Prototype` | Copy frame từ các page trên, nối luồng click + annotation business rule |

## 4.2 Danh sách frame cụ thể

| Tên frame | Kích thước | Thành phần chính | States bắt buộc |
| --- | --- | --- | --- |
| `Home/Hero` | 1440×760 & 390×844 | SearchBar, LocationSelector, quick chips, 2 event card thật (không rating giả), stats từ API | loading / empty / API error |
| `Events/List` | 1440×900 & 390×844 | FilterPanel (region/category/price/date), EventGrid, Pagination | loading skeleton / no result / sold-out badge |
| `Event/Detail` | 1440×1000 & 390×844 | Poster, ngày/giờ/địa điểm, danh sách TicketType với **còn vé thật** (`quantity - sold - reserved`), nút "Chọn vé" | on-sale / sold-out / ended / cancelled |
| `Selection/Seat` | 1440×950 & 390×844 | SeatMap ≥44px, legend (trống/đã giữ/đã bán/đang chọn), limit 8 ghế, sticky PriceSummary | seats loading / max 8 toast / seat taken 409 |
| `Checkout/Form` | 1440×980 & 390×844 | Stepper 2/3, countdown **theo method**, form tên/email/SĐT, promo, 2 payment method, sticky total | invalid field / promo invalid / 409 hết vé / MoMo not configured |
| `Payment/Pending` | 1440×900 & 390×844 | **VietQR thật**, STK + nội dung `SOUNDPASS <mã>` + Copy 1 chạm, trạng thái "Chờ SePay", đồng hồ hết hạn | pending / expired→FAILED / matched→PAID / webhook 401 |
| `Ticket/Paid` | 1440×900 & 390×844 | **Physical ticket**: phần show + đường răng cưa + QR + `TKT-...` + số ghế + dấu PAID | PAID / receipt SENT / receipt FAILED + nút "Gửi lại biên nhận" |
| `Tickets/My` | 1440×900 & 390×844 | 3 tab (Sắp diễn / Đã qua / Đã hủy), BookingCard, policy **đúng thực tế** (không hứa hoàn 80% nếu chưa có API) | empty / upcoming / past / email failed |
| `Chatbot` | 390×700 floating & 1440×900 page | Bubble có `sources` chip trỏ tới event, from-tooltip rõ "Dữ liệu từ DB", offtopic refusal | typing / sources / offtopic / error / 429 |
| `Admin/*` | 1440×900 | Bảng accounts/roles/customers/events/ticket-types/orders, filter, modal tạo/sửa, xác nhận xóa | unauthorized 403 / empty / confirm delete / last-admin guard |

**Luồng click Prototype (mũi tên điều hướng):**
`Home/Hero → Events/List → Event/Detail → Selection/Seat → Checkout/Form → Payment/Pending → (SePay PAID) → Ticket/Paid → Tickets/My`; nhánh lỗi: `Checkout/Form → (409) Selection/Seat`, `Payment/Pending → (expired) Empty/Expired → Events/List`, `Tickets/My → (receipt FAILED) Modal/ResendReceipt → (SENT) Toast`; nhánh phân quyền: `Home → /admin → Auth/Unauthorized → Login/Admin`; nhánh bot: `Chatbot (sources) → Event/Detail`.

## 4.3 Design tokens & Component variants

- **Colors**: 11 token như mục 3.2 + semantic `seat-available #FFFFFF`, `seat-selected #E4572E`, `seat-held #A9761C` (kèm icon khoá), `seat-sold #E3DED2` (kèm gạch chéo).
- **Typography scale**: Display `40/44 B800`, `H1 30/36 B800`, `H2 22/28 B800`, `Body 15/24 R400`, `Caption 12/18 M600`, `Mono 13/20 M500`.
- **Spacing**: `4, 8, 12, 16, 24, 32, 48, 64`. **Radius**: `0 (ticket edge), 8 (control), 12 (card), 999 (badge)`. **Shadow**: `card 0 1px 2px rgba(16,26,38,.05), 0 10px 26px -18px rgba(16,26,38,.35)`, `pop 0 18px 50px -22px rgba(11,18,27,.55)`.
- **Icon set**: Lucide (đang dùng trong dự án), stroke `1.8`, size `14/16/18/24`; bắt buộc kèm label cho trạng thái.
- **Components & variants**: `Button`(primary/secondary/dark/danger/ghost × default/hover/disabled/loading × sm/md/lg), `Input`(default/focus/error/disabled + prefix icon), `Badge`(PAID/PENDING/FAILED/ON-SALE/SOLD-OUT), `Seat`(available/selected/held/sold), `EventCard`(grid/compact/featured × sold-out), `TicketQR`(physical/compact × PAID/unpaid-locked), `Stepper`(current 0/1/2), `Toast`(success/error/warning), `Modal`(confirm/delete/resend-receipt), `CopyField`(label/value/copied).

## 4.4 Bảng đối chiếu Route ↔ Frame ↔ Dữ liệu ↔ Business rule

| Route thực tế | Frame Figma | Trạng thái dữ liệu | Business rule phải thể hiện |
| --- | --- | --- | --- |
| `/` | `Home/Hero` | `GET /api/catalog/events,regions,categories` | Không hiện `rating: 4.8` giả; không `useMockLoad` |
| `/events` | `Events/List` | catalog + filter client | Chỉ `PUBLISHED/COMPLETED` |
| `/events/:id` | `Event/Detail` | `GET /api/catalog/events/:id` | Hiện `còn vé = quantity - sold - reserved` |
| `/events/:id/select` | `Selection/Seat` | `event.ticketTypes`, `SeatMap` | Tối đa **8 ghế**; không trộn ghế & vé đứng |
| `/checkout` | `Checkout/Form` | `POST /api/orders` | MBBANK 30' / MoMo 10'; phí 2%; mã `SOUNDPASS10` / `SINHVIEN` |
| `/payment/pending` | `Payment/Pending` | `PENDING` | **Chưa có `qrValue`**; copy nội dung `SOUNDPASS <code>`; polling có backoff |
| `/payment/success` | `Ticket/Paid` | `PAID` | QR chỉ có sau `PAID`; `receiptEmailStatus` hiển thị thật |
| `/my-tickets` | `Tickets/My` | `GET /api/orders` (chỉ PAID) | Không hứa hủy/hoàn 80% khi chưa có API |
| `/profile`, `/login`, `/reset-password` | `Auth/*` | `/api/auth/*` | Reset token 30'; không trả `passwordHash` |
| `/chatbot` | `Chatbot` | `POST /api/chatbot/ask` | RAG-only, có `sources`, từ chối ngoài phạm vi, 60 req/15' |
| `/admin/*` | `Admin/*` | `/api/admin/*` | `ADMIN` only, 401/403; không xóa chính mình / admin cuối / role system |

## 4.5 Trình bày trong slide & báo cáo

Đặt **cặp ảnh song song** cho 3 màn hình trọng điểm (`Home`, `Payment/Pending`, `Ticket/Paid`): trái = frame Figma, phải = ảnh chụp thật trên `https://soundpass.onrender.com/` cùng lúc, có ghi URL + timestamp + mã đơn demo (che thông tin cá nhân). Dòng chú thích: *"Thiết kế → Hiện thực: cùng token màu, cùng luồng dữ liệu, QR chỉ xuất hiện sau khi SePay xác nhận PAID"*. Nếu frame Figma và màn hình thật còn lệch (do chưa sửa `src`), **đừng ghép ảnh giả** — hãy đưa Figma vào mục "Đề xuất cải tiến UI/UX v2" và để ảnh thật ở mục "Sản phẩm đang chạy", trung thực hơn và không bị bắt bẻ khi đối chiếu.

---

# 10 CÂU HỎI HỘI ĐỒNG KHÓ NHẤT + CÂU TRẢ LỜI MẪU

1. **"Chuyển khoản xong nhưng SePay webhook không báo thì tiền của khách mất như thế nào?"**
   → "Đơn vẫn `PENDING` và tự `FAILED` sau 30 phút, **không sinh vé**; tiền nằm lại ở STK MB Bank. Hệ thống log `matched:false` và để lại mã đơn `SOUNDPASS <code>` để đối soát thủ công/hoàn tiền. Đây là điểm yếu vận hành đã nhận diện; trước bảo vệ tôi bổ sung quy trình đối soát bằng log SePay + `ActivityLog`."

2. **"2 người bấm mua ghế cuối cùng cùng 1 ms, chứng minh không bán trùng?"**
   → "Hai lớp: `ticketType.updateMany` với `quantity >= sold + reserved + qty` là atomic update trong `$transaction` (chỉ 1 row được cập nhật), rồi `@@unique([eventId, seatCode])` trên `SeatReservation` và `Ticket` chặn trùng ghế ở DB. Trường hợp hiếm va chạm cùng ghế tự do hiện có thể trả `500` do chưa bắt `P2002`; tôi nói thật và đề xuất map `P2002 → 409`."

3. **"User dùng token CUSTOMER gọi `/api/admin/orders` thì sao?"**
   → "`router.use(authenticate, requireAdmin)` → `401` nếu không có token hợp lệ, `403 Forbidden` nếu role đọc từ DB không phải `ADMIN`. Role không lấy từ payload JWT hay body; mọi schema admin `.strict()`. Chưa có audit log cho 403 → đó là hạng mục bổ sung."

4. **"10.000 user cùng lúc, Render free có chịu không?"**
   → "Không. Tôi đo 10 request tuần tự tới `/api/health`: 2 request đầu lỗi cold start, cao nhất 1523.8 ms. Polling cứng 3s với MoMo tạo ~20 req/phút/user. Lộ trình: backoff/SSE, PgBouncer, cache catalog, queue webhook/email, nâng plan. 10.000 CCU là mục tiêu thiết kế, **không phải số đã benchmark**."

5. **"Đã đo p50/p95 và EXPLAIN chưa?"**
   → "Chưa đo load test và chưa chạy `EXPLAIN ANALYZE`. Index đã định nghĩa theo pattern truy vấn (`Event(status,startDate)`, `Order(userId,createdAt)`, `Order(status,paymentStatus)`, `Ticket(userId,createdAt)`...). Trước bảo vệ tôi chạy `k6` 100 VU/60s và `EXPLAIN (ANALYZE, BUFFERS)` cho 3 query nặng nhất, bảng số liệu để trống chỗ nào thì điền chỗ đó."

6. **"Tại sao docs/database nói 21 bảng mà Prisma chỉ có 16 model?"**
   → "21 bảng là bản **thiết kế mục tiêu** kèm ERD, 9 truy vấn và 17 test trên DB mẫu (`docs/database/test_schema.sh`); production đã migration **16 model** cần thiết cho luồng chạy thật, 7 bảng còn lại (Organizer, Area, Seat, PromoCode, TicketHold, CheckIn, KnowledgeDocument) là roadmap. Tôi phân biệt rõ 'thiết kế' và 'đang chạy' thay vì nói gộp."

7. **"Hủy vé hoàn 80% có thật không? Chatbot còn hứa 48 giờ/20%!"**
   → "Chưa có thật: nút hủy hiện chỉ đổi trạng thái trong `localStorage`, và chuỗi tĩnh của chatbot đang lỗi thời so với backend. Đây là **lỗi nghiêm trọng nhất** cần xử lý: hoặc bỏ hứa hủy vé khỏi UI + chatbot trước khi nộp, hoặc triển khai API hủy có transaction hoàn tồn kho + ghi `ActivityLog`. Không được để chatbot hứa cái hệ thống không làm."

8. **"Database sập giữa lúc đã trừ tiền nhưng chưa gửi email thì khôi phục ra sao?"**
   → "Ưu tiên tính toàn vẹn tiền: `issuePaidOrder` nằm trong 1 `$transaction` (cập nhật `Payment`, `TicketType`, tạo `Ticket`, set `PAID`), email nằm **ngoài** transaction nên lỗi email không làm mất vé. Khi restore, đối chiếu `Payment.transactionCode` với log SePay/MoMo; nếu `PAID` mà thiếu vé thì chạy lại logic idempotent, nếu thiếu email thì dùng `POST /orders/:code/resend-receipt` (claim nguyên tử, không gửi trùng). render.yaml hiện dùng free plan nên **chưa có PITR** — tôi nêu rõ và xuất `pg_dump` trước demo."

9. **"Chatbot RAG nhưng sao vẫn nhắc VNPay/thẻ tín dụng?"**
   → "Đó là 2 chuỗi trả lời tĩnh (`STATIC.buy`, `STATIC.cancel`) còn sót từ phiên bản thiết kế cũ; phần truy xuất động (`retrieve`/`buildEventAnswer`) đọc DB thật và trả `sources`. Tôi sửa 2 chuỗi này cho khớp đúng 2 phương thức `MBBANK`/`MoMo` và bỏ hứa hoàn tiền, rồi thêm test kiểm tra từ khoá cấm."

10. **"Giao diện này khác gì mọi landing page AI tạo ra? Vì sao lại có hạt sao/orbit và rating 4.8?"**
   → "Tôi thừa nhận phần trang trí hero và `rating: 4.8` hardcoded là điểm yếu, không phải thiết kế có chủ đích; định hướng đúng của Soundpass là **'vé giấy dưới ánh đèn sân khấu'**: bỏ motion trang trí, bỏ `useMockLoad(350)`, bỏ code chết, dùng dữ liệu tồn kho/đếm ngược/đối soát thật làm 'sáng tạo có mục đích'. Bảng Figma `Soundpass_Design_v1.fig` và đối chiếu route→frame nằm trong `docs/deliverables/UIUX_Figma_Plan.md`."

---

## VIỆC PHẢI LÀM TRONG 48H TRƯỚC KHI NỘP (ưu tiên theo thứ tự)

| # | Việc | Bằng chứng/đầu ra | Đụng `src`? |
| --- | --- | --- | --- |
| 1 | Cấu hình trên Render: `SEPAY_WEBHOOK_API_KEY`, `MBANK_ACCOUNT_NUMBER`, `MBANK_ACCOUNT_NAME`, `RESEND_API_KEY`, `MAIL_FROM` → Manual Deploy → chạy 1 đơn thật | Response `matched:true`, `receiptEmailStatus: SENT` | Không |
| 2 | Đồng bộ nhánh deploy `deploy/render-blueprint-clean` với logic fix `7f53133` (`catalogApi.getEvent`) → verify `/events/hcm-music-night/select` trên live | Live bundle mới, không lỗi tải event | Không (chỉ deploy) |
| 3 | Xử lý **hứa hủy vé / hoàn tiền**: bỏ text hủy trong UI + 2 chuỗi `STATIC.buy`/`STATIC.cancel`, hoặc triển khai API hủy thật | Không còn thông tin sai khi demo | Có (nếu bạn cho phép) |
| 4 | Đo thực tế: `k6` 100 VU/60s cho 3 endpoint + `EXPLAIN ANALYZE` + 10 request `/api/health` lưu lại | Bảng số liệu có p50/p95 thay chỗ "chưa đo" | Không |
| 5 | Xuất `pg_dump` + viết 1 trang quy trình khôi phục/đối soát SePay | File backup + `docs/database/Recovery.md` | Không |
| 6 | Vẽ Figma theo `UIUX_Figma_Plan.md` (ưu tiên 3 frame `Home`, `Payment/Pending`, `Ticket/Paid`) + QR trỏ live lên slide cuối | File `.fig` + ảnh cặp Figma/thật | Không |
| 7 | Chụp Jira F5 backlog 8 sprint, mời `nhtrung0911@gmail.com`, gộp PR #17 | Ảnh board + access confirmed | Không |
