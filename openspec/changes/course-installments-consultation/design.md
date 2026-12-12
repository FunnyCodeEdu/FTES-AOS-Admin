## Context
Tích hợp vào luồng VietQR/fulfillment và AccessResolver hiện có; giữ full payment và các quyền học khác. Ba repo dùng cùng hợp đồng.

## Goals / Non-Goals
- Thu 40%, 30%, phần dư còn lại (VND nguyên), không tự trừ thẻ.
- Phạm vi: sản phẩm COURSE_UNLOCK đang bán, gói full-course hợp lệ, không bán lại cho người đã sở hữu. Lưu số điện thoại chỉ trong công nợ có quyền.
- Không tích hợp ngân hàng cho vay, không triển khai khi chưa được duyệt.

## Decisions
### Data model
commerce.installment_plans UUID PK, user_id/course_id/product_id/package_id, total_amount numeric, phone varchar(20), course_title, created_at/started_at, state, unique(user_id,course_id). commerce.installment_steps PK(plan_id,number), amount, paid_at, order_id UNIQUE FK, receipt_id UNIQUE. Chốt giá/loại gói trên plan, không tin số tiền trình duyệt. Dùng row lock plan/order và idempotency; không tạo hai plan đồng thời.
### API
- GET /api/v1/commerce/installments/offers?courseId&packageId: đề xuất công khai hợp lệ.
- POST /api/v1/commerce/installments: productId, phone, requestId; trả plan của chính người đăng nhập.
- GET /api/v1/commerce/installments/mine?courseId: công nợ của chính người đăng nhập.
- POST /api/v1/commerce/installments/{id}/pay: tạo/tiếp tục đúng QR đợt tiếp theo.
- GET /api/v1/admin/installments: phân trang, lọc tìm kiếm/quá hạn, quyền admin.commerce.read.
- POST /api/v1/admin/installments/{id}/collect: step, amount, receiptId, reference; quyền admin.commerce.manage; audit trong transaction.
### Kafka / activity
Mỗi đợt là order/payment thật với amount đúng kỳ. Phát ORDER_CREATED, PAYMENT_SUCCEEDED và activity outbox hiện có. Thêm installment.created/collected/refunded (PRIVATE, chỉ ID/số tiền, không điện thoại/email); thu thủ công audit actor/reference.
### Redis / content authorization
Không cache công nợ. AccessResolver áp giới hạn SAU cache entitlement ở mọi request gồm video/document/quiz/AI/assignment. Không có plan thì giữ nguyên. Người quản khóa bypass. Mở floor(N*p/100) bài; N<3 không cho trả góp. Không cấp bài ngoài gói. Bài hidden không tính. Trước cọc không cấp quyền, đến hạn chưa trả chặn bài trả phí, bài free giữ công khai. Chặn bài tập gắn bài chưa mở. Hoàn tiền một đợt thì vô hiệu plan và thu hồi quyền qua đường chuẩn.
### Flows
Tạo plan -> QR40 -> webhook/manual xác nhận -> grant gói -> giới hạn40 -> QR30 ->70 -> QR còn lại ->100. Mốc hạn bám thời điểm cọc, không bám ngày tạo QR. Hết hạn QR cho tạo order mới ở cùng step, không nhân nợ. Admin xác nhận đúng step/số tiền, không thể đánh dấu nhảy kỳ. Kiểm tra mọi API owner/permission; loại preview ngoài cap để không lộ video URL.
### UI
Giữ bố cục mua khóa hiện tại, thêm thẻ lịch trả góp và số điện thoại. Tái sử dụng PaymentModal.resumeOrderId; trạng thái/lỗi/đang thu hiển thị rõ. Banner trong learn có nút đóng kỳ tiếp và thông báo vui lòng thanh toán để xem tiếp. Admin thêm route công nợ trong Commerce, xác nhận trước ghi nhận. Tư vấn là khung chat thật cạnh sói, chào một lần mỗi khóa trong phiên, điều hướng khóa thì đổi ngữ cảnh; không bịa câu trả lời AI hoặc giá. Câu hỏi tư vấn dùng hỗ trợ hiện có hoặc trả lời chỉ từ dữ liệu khóa.
### Security / operations
Không public PII; request/memo idempotent; source server amount. Không đổi hạ tầng, không scheduler mới cần cho hạn (tính theo server time mỗi request). Không tự gửi email/SMS. Chạy verify backend, build Web/Admin và tests.

## Risks / Trade-offs
Quyền tính theo số bài (không thời lượng), làm tròn xuống; nội dung mới nằm trong thứ tự hiện hành. Không cam kết chống tải tuyệt đối. Theo dõi doanh thu theo từng khoản thực thu, không cộng toàn giá khóa tại lần cọc.
