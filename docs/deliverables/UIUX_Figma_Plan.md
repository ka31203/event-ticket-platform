# Soundpass — Kế hoạch UI/UX & Figma (không "AI template", không sửa `src`)

> Đối chiếu theo mã nguồn thật: `frontend/src/styles.css`, `HomePage.jsx`, `CheckoutPage.jsx`, `PaymentPendingPage.jsx`, `MyTicketsPage.jsx`, `frontend/src/utils/bookings.js`, `backend/src/modules/catalog.js`. Bản phân tích đầy đủ xem `Phan_tich_de_tai_Phan_bien.md`.

## 1. Chẩn đoán điểm "đại trà" đang có thật

| Vị trí | Bằng chứng | Vấn đề |
| --- | --- | --- |
| `styles.css` (~250–550) | `.tickets-hero` radial-gradient + dotted mask; `.tickets-orbit--two` xoay 28s; `.tickets-hero__ticket` `tickets-float 4.5s`; `.tickets-hero__spark` nhấp nháy; `backdrop-filter: blur(8px)`; `.booking-card` stagger `calc(var(--card-index)*75ms)` | Trang trí chuyển động không mang thông tin = dấu hiệu landing page do AI sinh |
| `HomePage.jsx` | `useMockLoad(350, ...)` | Giả độ trễ 350ms dù dữ liệu đã về từ API |
| `backend/src/modules/catalog.js` | `rating: 4.8`, `tone: "#1f3040"`, `tags: []`, `highlights: []`, `seating: {type:"standing"}` | Rating giả cho mọi show; field rỗng |
| `CheckoutPage.jsx` | ~100 dòng form thẻ/chuyển khoản cũ trong `{false && ...}`; `secondsLeft = 1800` cứng; chữ "Demo: SOUNDPASS10" | Code chết + đồng hồ sai (BE: MBBANK 30', MoMo 10') |
| `utils/bookings.js` | `buildPaymentQrValue` so sánh `"Chuy?n kho?n" / "MoMo" / "VNPay"` nhưng BE phát `"MBBANK"`; `BANK_ACCOUNT` hardcode tên cá nhân | Điều kiện sai, dữ liệu nhạy cảm nằm trong FE |
| `MyTicketsPage.jsx` | `cancelBooking()` chỉ sửa `localStorage`, thông báo "hoàn 80% trong 3-5 ngày" | Hứa không có backend |

**Giữ lại**: bảng màu `ink-950 #0B121B` / `paper #F7F5F0` / `accent #E4572E` + `Manrope / DM Sans` — đã có cá tính, **không chuyển sang purple-gradient SaaS**.

## 2. Concept: "Physical Ticket / Stage Light"

*Vé giấy in nhiệt dưới ánh đèn sân khấu đêm.* Mỗi show là một poster/tấm vé có số serialize, đường cắt răng cưa giữa phần thông tin và phần QR, con dấu `PAID / ĐÃ THANH TOÁN`. Không orb phát sáng, không blur nền, không icon 3D.

| Token | Giá trị |
| --- | --- |
| Colors | `Ink950 #0B121B` · `Ink900 #101A26` · `Ink800 #182430` · `Paper #F7F5F0` · `Paper2 #EFECE4` · `Line #E3DED2` · `Accent #E4572E` · `AccentDark #C44722` · `Success #2F7D54` · `Warning #A9761C` · `Danger #B93B2F` · `Muted #6B7280` |
| Semantic seat | available `#FFFFFF` · selected `#E4572E` · held `#A9761C` + icon khoá · sold `#E3DED2` + gạch chéo |
| Typography | Display **Manrope 800** (`-0.03em`) · Body **DM Sans 400/600** · Mã đơn/STK/mã vé **JetBrains Mono 500** (chống nhầm số) |
| Scale | Display `40/44 B800` · H1 `30/36 B800` · H2 `22/28 B800` · Body `15/24 R400` · Caption `12/18 M600` · Mono `13/20 M500` |
| Grid | Desktop 12 col / max 1180 / gutter 24 · Mobile 4 col / 16 · Spacing `4 8 12 16 24 32 48 64` |
| Radius / Shadow | `0` (mép vé), `8` (control), `12` (card), `999` (badge) · card `0 1px 2px rgba(16,26,38,.05), 0 10px 26px -18px rgba(16,26,38,.35)` · pop `0 18px 50px -22px rgba(11,18,27,.55)` |
| Motion | Chỉ `120ms` đổi nút, `180ms` chuyển tab, pulse nhẹ khi `PENDING → PAID` + đếm ngược thật. **Xóa** orbit/sparkle/blur/float/stagger. Tôn trọng `prefers-reduced-motion` |

**Mobile khi vội**: 1 mục tiêu/màn hình · stepper 3 bước luôn thấy · tóm tắt giá dính đáy · vùng chạm ghế ≥ 44×44px · `PENDING/PAID/FAILED` dùng **màu + chữ + icon** · nút copy nội dung CK ngay dưới mã đơn.

**Sáng tạo có mục đích**: (1) vé kỹ thuật số dạng vé giấy (răng cưa + QR + `TKT-...` + số ghế + dấu PAID), (2) đồng hồ giữ ghế lấy từ `expiresAt` server (30'/10'), (3) khối thanh toán 1 chạm (VietQR + STK + `SOUNDPASS <mã>` + Copy), (4) nhãn nguồn trạng thái "Đang chờ SePay báo tiền về" → "Đã đối soát lúc HH:mm".

## 3. Cấu trúc file Figma `Soundpass_Design_v1.fig`

| Page | Nội dung |
| --- | --- |
| `00 Cover & Direction` | Moodboard (vé giấy / đèn sân khấu / poster), màu, font, nguyên tắc "trung thực dữ liệu" |
| `01 Design System` | Tokens + 12 component có variants |
| `02 Customer Flow` | Desktop 1440 + Mobile 390: `/`, `/events`, `/events/:id`, `/events/:id/select` |
| `03 Payment & Ticket` | `/checkout`, `/payment/pending`, `/payment/success`, `/my-tickets`, modal resend receipt |
| `04 Auth & Account` | `/login`, `/reset-password`, `/profile` |
| `05 Chatbot` | Floating window + `/chatbot` full page + states sources/offtopic/error/429 |
| `06 Admin` | `/admin` + 10 trang bảng dữ liệu (không dashboard biểu đồ trang trí) |
| `07 States & Responsive` | loading / empty / error / sold-out / unauthorized / expired / email-failed |
| `08 Prototype` | Luồng click + annotation business rule |

## 4. Frame cụ thể & luồng prototype

| Frame | Size | Thành phần | States |
| --- | --- | --- | --- |
| `Home/Hero` | 1440×760, 390×844 | Search, Region, quick chips, 2 card thật, stats từ API | loading / empty / API error |
| `Events/List` | 1440×900, 390×844 | Filter (vùng/thể loại/giá/ngày), grid, pagination | skeleton / no result / sold-out |
| `Event/Detail` | 1440×1000, 390×844 | Poster, giờ/địa điểm, TicketType + **còn vé thật** | on-sale / sold-out / ended / cancelled |
| `Selection/Seat` | 1440×950, 390×844 | SeatMap ≥44px, legend, limit 8 ghế, sticky giá | loading / max-8 toast / 409 ghế vừa bị giữ |
| `Checkout/Form` | 1440×980, 390×844 | Stepper 2/3, countdown theo method, form, promo, 2 payment, sticky total | invalid / promo sai / 409 / MoMo chưa cấu hình |
| `Payment/Pending` | 1440×900, 390×844 | VietQR thật, STK, `SOUNDPASS <mã>`, Copy 1 chạm, "Chờ SePay" | pending / expired→FAILED / matched→PAID / webhook 401 |
| `Ticket/Paid` | 1440×900, 390×844 | Vé giấy: show + răng cưa + QR + `TKT-...` + dấu PAID | PAID / receipt SENT / FAILED + "Gửi lại biên nhận" |
| `Tickets/My` | 1440×900, 390×844 | 3 tab, BookingCard, policy **đúng backend** | empty / upcoming / past / email failed |
| `Chatbot` | 390×700 float, 1440×900 page | Bubble kèm chip `sources`, nhãn "Dữ liệu từ DB" | typing / sources / offtopic / error / 429 |
| `Admin/*` | 1440×900 | Bảng CRUD accounts/roles/customers/events/ticket-types/orders | unauthorized / empty / confirm / last-admin guard |

**Mũi tên Prototype**: `Home → Events → Event Detail → Selection → Checkout → Payment Pending → (SePay PAID) → Ticket Paid → My Tickets`; nhánh lỗi `Checkout → (409) Selection`, `Pending → (expired) → Events`, `My Tickets → (receipt FAILED) Modal Resend → Toast SENT`; nhánh quyền `Home → /admin → Unauthorized → Login`; nhánh bot `Chatbot (sources) → Event Detail`.

## 5. Component list & variants

`Button`(primary/secondary/dark/danger/ghost × default/hover/disabled/loading × sm/md/lg) · `Input`(default/focus/error/disabled + prefix) · `Badge`(PAID/PENDING/FAILED/ON-SALE/SOLD-OUT) · `Seat`(available/selected/held/sold) · `EventCard`(grid/compact/featured × sold-out) · `TicketQR`(physical/compact × PAID/unpaid-locked) · `Stepper`(0/1/2) · `Toast`(success/error/warning) · `Modal`(confirm/delete/resend-receipt) · `CopyField`(label/value/copied) · `PriceSummary`(sticky desktop / bottom mobile) · `CountDown`(MBBANK 30' / MoMo 10').

## 6. Đối chiếu Route ↔ Frame ↔ Dữ liệu ↔ Business rule

| Route | Frame | Dữ liệu | Rule |
| --- | --- | --- | --- |
| `/` | `Home/Hero` | `/api/catalog/events,regions,categories` | Bỏ rating 4.8 giả, bỏ `useMockLoad` |
| `/events` | `Events/List` | catalog + filter | Chỉ `PUBLISHED/COMPLETED` |
| `/events/:id` | `Event/Detail` | `/api/catalog/events/:id` | Còn vé = `quantity - sold - reserved` |
| `/events/:id/select` | `Selection/Seat` | `ticketTypes` | Tối đa 8 ghế, không trộn ghế & vé đứng |
| `/checkout` | `Checkout/Form` | `POST /api/orders` | MBBANK 30' / MoMo 10', phí 2%, `SOUNDPASS10`/`SINHVIEN` |
| `/payment/pending` | `Payment/Pending` | `PENDING` | **Chưa có `qrValue`**, copy `SOUNDPASS <code>` |
| `/payment/success` | `Ticket/Paid` | `PAID` | QR chỉ sau `PAID`, hiện `receiptEmailStatus` thật |
| `/my-tickets` | `Tickets/My` | `GET /api/orders` (PAID) | Không hứa hoàn 80% khi chưa có API |
| `/profile`, `/login`, `/reset-password` | `Auth/*` | `/api/auth/*` | Reset token 30', không lộ `passwordHash` |
| `/chatbot` | `Chatbot` | `POST /api/chatbot/ask` | RAG-only, `sources`, từ chối ngoài phạm vi, 60 req/15' |
| `/admin/*` | `Admin/*` | `/api/admin/*` | ADMIN only 401/403, không xóa chính mình / admin cuối / role system |

## 7. Trình bày trong slide

Cặp ảnh song song cho 3 màn hình `Home`, `Payment/Pending`, `Ticket/Paid`: **trái = Figma, phải = ảnh chụp thật trên `https://soundpass.onrender.com/`**, kèm URL + timestamp + mã đơn demo (che dữ liệu cá nhân). Chú thích: *"Thiết kế → Hiện thực: cùng token, cùng luồng dữ liệu, QR chỉ sinh sau khi SePay xác nhận PAID"*. Nếu Figma và live còn lệch do chưa đổi `src`, đặt Figma vào mục **"Đề xuất v2"** và ảnh thật vào mục **"Sản phẩm đang chạy"** — trung thực hơn khi đối chiếu.
