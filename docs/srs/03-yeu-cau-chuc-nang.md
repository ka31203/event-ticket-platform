# 3. Yêu cầu chức năng

## 3.1 Sơ đồ vai trò – chức năng (tóm tắt)
| Mã | Nhóm chức năng | Guest | Customer | Admin |
|---|---|---|---|---|
| FR-AUTH | Xác thực & tài khoản | Xem/đăng ký/đăng nhập | Có | Có |
| FR-CATALOG | Danh mục sự kiện | Xem | Xem | Quản lý |
| FR-BOOKING | Đặt vé/đơn hàng | Không | Có | Xem/quản lý |
| FR-PAYMENT | Thanh toán/xác nhận | Không | Có | Xem/quản lý |
| FR-TICKET | Vé điện tử/QR | Không | Có (vé của mình) | Xem/quản lý |
| FR-ADMIN | Quản trị hệ thống | Không | Không | Có |
| FR-CHATBOT | Trợ lý hỏi đáp | Có | Có | Có |

## 3.2 FR-AUTH – Xác thực và quản lý tài khoản
| ID | Yêu cầu | Mô tả chi tiết | Điều kiện tiên quyết | Kết quả mong đợi |
|---|---|---|---|---|
| FR-AUTH-01 | Đăng ký | Người dùng nhập tên, email, mật khẩu để tạo tài khoản. Hệ thống tạo tài khoản vai trò `CUSTOMER`, không nhận role từ client. | Email chưa tồn tại | Tạo tài khoản thành công; mật khẩu được lưu dạng hash |
| FR-AUTH-02 | Đăng nhập | Người dùng đăng nhập bằng email/mật khẩu. | Tài khoản tồn tại, hợp lệ | Trả JWT và thông tin người dùng; client lưu token |
| FR-AUTH-03 | Đăng xuất | Người dùng đăng xuất khỏi phiên hiện tại. | Đã đăng nhập | Client xóa token; server phản hồi thành công (stateless) |
| FR-AUTH-04 | Xem thông tin cá nhân | Lấy thông tin người dùng hiện tại từ token. | Có Bearer token hợp lệ | Trả profile (id, name, email, role...) |
| FR-AUTH-05 | Cập nhật hồ sơ | Cập nhật tên/số điện thoại/avatar (theo API hỗ trợ). | Đã đăng nhập | Hồ sơ được cập nhật trong DB |
| FR-AUTH-06 | Đổi mật khẩu | Người dùng nhập mật khẩu hiện tại và mật khẩu mới. | Đã đăng nhập | Mật khẩu mới được hash và lưu |
| FR-AUTH-07 | Quên mật khẩu | Người dùng yêu cầu đặt lại mật khẩu qua email. | Email đã đăng ký; cấu hình email | Hệ thống tạo token reset và gửi email hướng dẫn |
| FR-AUTH-08 | Đặt lại mật khẩu | Người dùng đặt mật khẩu mới bằng token hợp lệ. | Token reset hợp lệ, chưa hết hạn | Mật khẩu cập nhật; token không dùng lại |
| FR-AUTH-09 | Phân quyền truy cập | Hệ thống kiểm tra role từ JWT/middleware. | Có token | `ADMIN` vào `/admin`; `CUSTOMER` bị chặn khỏi chức năng admin |

## 3.3 FR-CATALOG – Danh mục và tìm kiếm sự kiện
| ID | Yêu cầu | Mô tả chi tiết | Điều kiện tiên quyết | Kết quả mong đợi |
|---|---|---|---|---|
| FR-CAT-01 | Xem danh sách sự kiện | Hiển thị sự kiện từ API catalog (dữ liệu DB). | Backend/DB hoạt động | Danh sách sự kiện hiển thị đúng |
| FR-CAT-02 | Lọc và tìm kiếm | Lọc theo khu vực, danh mục, từ khóa, thời gian/giá (theo UI hiện có). | Có dữ liệu catalog | Kết quả phù hợp bộ lọc |
| FR-CAT-03 | Xem chi tiết sự kiện | Hiển thị thông tin sự kiện, thời gian, địa điểm, loại vé, giá, mô tả. | Event tồn tại/còn khả dụng | Trang chi tiết hiển thị đúng |
| FR-CAT-04 | Lấy danh mục khu vực/thể loại | Frontend lấy regions/categories từ API public. | API catalog hoạt động | Bộ lọc hiển thị dữ liệu thật |
| FR-CAT-05 | Xem loại vé | Hiển thị ticket types của sự kiện (giá, số lượng còn, trạng thái). | Event có ticket types | Người dùng chọn được loại vé hợp lệ |

## 3.4 FR-BOOKING – Chọn vé và tạo đơn hàng
| ID | Yêu cầu | Mô tả chi tiết | Điều kiện tiên quyết | Kết quả mong đợi |
|---|---|---|---|---|
| FR-BK-01 | Chọn sự kiện để đặt vé | Từ trang chi tiết, người dùng vào trang chọn vé/chỗ. | Event hợp lệ | Hiển thị màn chọn vé |
| FR-BK-02 | Chọn ghế (sự kiện có sơ đồ ghế) | Cho phép chọn/bỏ chọn ghế, giới hạn tối đa 8 ghế/lần đặt. | Sự kiện kiểu seated | Danh sách ghế cập nhật đúng, không vượt giới hạn |
| FR-BK-03 | Chọn số lượng vé (sự kiện đứng/khu vực) | Chọn số lượng theo ticket type, không vượt tồn kho/số lượng cho phép. | Ticket type hợp lệ | Tổng tiền và số lượng cập nhật đúng |
| FR-BK-04 | Kiểm tra thông tin checkout | Hiển thị tóm tắt đơn: sự kiện, vé/ghế, phí, giảm giá, tổng tiền. | Có lựa chọn vé | Tóm tắt chính xác |
| FR-BK-05 | Tạo đơn hàng | Gửi dữ liệu đơn lên `POST /api/orders`. | Đã đăng nhập; dữ liệu hợp lệ | Tạo đơn trạng thái `PENDING` + mã đơn |
| FR-BK-06 | Giữ trạng thái chờ thanh toán | Đơn mới tạo chưa được coi là đã có vé dùng. | Đơn PENDING | Không sinh/không cho dùng QR vé |
| FR-BK-07 | Kiểm tra tồn kho/điều kiện bán | Từ chối đặt khi vé không hợp lệ/hết chỗ/không bán. | Có ticket type | Trả lỗi rõ ràng, không tạo đơn sai |

## 3.5 FR-PAYMENT – Thanh toán và xác nhận
| ID | Yêu cầu | Mô tả chi tiết | Điều kiện tiên quyết | Kết quả mong đợi |
|---|---|---|---|---|
| FR-PAY-01 | Chọn phương thức thanh toán | Hỗ trợ MB Bank (VietQR/chuyển khoản) và MoMo (theo cấu hình). | Đang checkout | Phương thức được lưu vào đơn/thanh toán |
| FR-PAY-02 | Tạo thông tin thanh toán MB Bank | Hiển thị QR VietQR thật với STK người nhận, tên người nhận, số tiền, nội dung `SOUNDPASS <mã đơn>`. | Đơn PENDING, phương thức MB | Người dùng quét QR/chuyển khoản đúng thông tin |
| FR-PAY-03 | Trang chờ thanh toán | Hiển thị trạng thái đơn chờ xác nhận và tự làm mới/kiểm tra. | Có mã đơn | Khi chưa PAID: hiển thị pending; khi PAID: chuyển kết quả |
| FR-PAY-04 | Xác nhận thanh toán tự động (SePay) | Webhook SePay xác nhận đơn khi khớp tài khoản nhận + số tiền + nội dung đơn. | Có webhook key/cấu hình đúng | Đơn chuyển `PAID` |
| FR-PAY-05 | Xác nhận thanh toán MoMo | Hỗ trợ luồng tạo/truy vấn/xác minh giao dịch MoMo (theo module payments). | Cấu hình MoMo hợp lệ | Đơn cập nhật trạng thái đúng |
| FR-PAY-06 | Chặn cấp vé trước thanh toán | QR vé chỉ được sinh/xem khi đơn đã PAID. | Đơn chưa PAID | Không hiển thị QR vé dùng được |
| FR-PAY-07 | Hiển thị kết quả thanh toán | Trang kết quả hiển thị thành công/thất bại/chờ theo trạng thái đơn. | Có mã đơn | Người dùng biết trạng thái hiện tại |
| FR-PAY-08 | Gửi email xác nhận thanh toán | Khi đơn chuyển PAID, hệ thống gửi email biên nhận/xác nhận (nếu cấu hình mail). | Đơn PAID, có email khách | Email gửi thành công hoặc ghi log lỗi không làm fail thanh toán |

## 3.6 FR-TICKET – Vé điện tử
| ID | Yêu cầu | Mô tả chi tiết | Điều kiện tiên quyết | Kết quả mong đợi |
|---|---|---|---|---|
| FR-TK-01 | Xem danh sách vé/đơn của tôi | Người dùng xem các đơn/vé đã đặt. | Đã đăng nhập | Hiển thị danh sách đơn/vé |
| FR-TK-02 | Xem chi tiết vé | Xem thông tin sự kiện, mã đơn, loại vé/ghế, trạng thái thanh toán. | Đơn thuộc người dùng | Hiển thị đúng thông tin |
| FR-TK-03 | Hiển thị QR vé khi đã thanh toán | Chỉ đơn PAID mới hiển thị QR vé để check-in. | Đơn PAID | QR hiển thị |
| FR-TK-04 | Ẩn/khóa QR khi chưa thanh toán | Đơn PENDING/FAILED không có QR vé dùng được. | Đơn chưa PAID | Không lộ QR vé hợp lệ |
| FR-TK-05 | Truy xuất vé sau thanh toán | Người dùng có thể mở lại vé từ trang kết quả hoặc “Vé của tôi”. | Đơn PAID | Truy xuất được thông tin vé |

## 3.7 FR-ADMIN – Quản trị hệ thống
| ID | Yêu cầu | Mô tả chi tiết | Điều kiện tiên quyết | Kết quả mong đợi |
|---|---|---|---|---|
| FR-AD-01 | Truy cập khu vực admin | Chỉ ADMIN truy cập `/admin/*`. | Đăng nhập role ADMIN | CUSTOMER/Guest bị chặn |
| FR-AD-02 | Quản lý tài khoản | Xem/tạo/sửa/xóa tài khoản (theo rule an toàn). | ADMIN | Dữ liệu lưu DB thật |
| FR-AD-03 | Quản lý khách hàng | Xem/tạo/sửa/xóa thông tin khách hàng. | ADMIN | Dữ liệu lưu DB thật |
| FR-AD-04 | Quản lý vai trò | Xem/tạo/sửa/xóa role (không xóa role hệ thống/role đang dùng theo rule). | ADMIN | Role cập nhật hợp lệ |
| FR-AD-05 | Quản lý sự kiện/đơn hàng | Xem và cập nhật dữ liệu vận hành (sự kiện, đơn hàng, trạng thái). | ADMIN | Dữ liệu phản ánh đúng DB |
| FR-AD-06 | Không dùng dữ liệu mock cho admin | Các trang admin đọc/ghi qua API/DB thật. | Backend hoạt động | Không hiển thị dữ liệu giả khi đã có API |

## 3.8 FR-CHATBOT – Trợ lý hỏi đáp RAG
| ID | Yêu cầu | Mô tả chi tiết | Điều kiện tiên quyết | Kết quả mong đợi |
|---|---|---|---|---|
| FR-CB-01 | Gửi câu hỏi chatbot | Người dùng nhập câu hỏi tự do (không form câu hỏi mẫu). | Frontend/backend hoạt động | Nhận phản hồi từ API chatbot |
| FR-CB-02 | Truy xuất dữ liệu sự kiện | Backend truy xuất sự kiện từ DB (event/region/category/ticket types). | DB có dữ liệu | Có context thật để trả lời |
| FR-CB-03 | Trả lời bám dữ liệu | Trả lời về lịch diễn/địa điểm/giá/ca sĩ/sự kiện dựa trên dữ liệu truy xuất. | Có context phù hợp | Câu trả lời đúng dữ liệu, không bịa |
| FR-CB-04 | Không dùng LLM | Chatbot không gọi Gemini/LLM; dùng logic RAG/rule-based. | N/A | Phản hồi được tạo từ dữ liệu nội bộ |
| FR-CB-05 | Từ chối ngoài phạm vi | Câu hỏi ngoài dữ liệu/ngoài chủ đề sự kiện được trả lời an toàn, không bịa. | N/A | Phản hồi giới hạn phạm vi |
| FR-CB-06 | Giới hạn tần suất | API chatbot có rate limit. | N/A | Giảm spam/lạm dụng |
| FR-CB-07 | Fallback frontend | Nếu backend chatbot lỗi, frontend có thể dùng fallback cục bộ (theo thiết kế hiện có). | Backend lỗi | Người dùng vẫn nhận được phản hồi cơ bản |
