## Data model
Đọc course.courses/packages/enrollments/package_purchases và identity qua UserQueryApi hiện có; không đổi schema. Chỉ trả userId/username/email, khóa/gói, active, joinedAt; không trả thông tin đăng nhập.

## API
GET /api/v1/admin/analytics/market-insights/students/options trả courses[{id,title,code,packages[{id,name}]}]. GET /students nhận courseIds/packageIds/status/from/to (to exclusive), trả StudentEmailExport hiện có với cờ truncated. Reviewer hợp lệ hoặc admin.course.read/manage mới được đọc; anonymous/ordinary user bị từ chối. Mentor không được gọi các API quản lý hiện có.

## Kafka
Không có mutation nghiệp vụ hoặc domain event mới. Truy cập danh sách ghi audit chỉ chứa bộ lọc/count, không ghi email hoặc JWT.

## Redis
Giữ phiên reviewer TTL/revocation hiện tại; không cache bản xuất email.

## Luồng nghiệp vụ
Mentor đăng nhập bình thường -> /access công bố analytics.market.students.view -> menu Sinh viên & email -> GET options -> chọn khóa, gói và ngày -> bấm Lọc -> GET students -> copy email duy nhất hoặc tải CSV hiện có. Đổi khóa xóa gói đã chọn. Không tự tải toàn bộ danh sách khi mở màn; không hiển thị dữ liệu bộ lọc trước trong lúc đổi query. Admin dùng cùng báo cáo, các editor cũ không thay đổi.

## Bảo mật & phân quyền
Whitelist exact GET /students và /students/options trong reviewer filter; POST/PUT/PATCH/DELETE và đường con bất kỳ vẫn 403. FE whitelist chỉ root/report/student-email, kể cả khi vô tình có quyền thừa. Chỉ có nút đọc/copy/export, không link tới editor người dùng/khóa. Course module tự sở hữu controller và query, chỉ dùng public analytics principal/identity APIs.

## K8s/vận hành
Không có worker/migration. Build/test trước khi xin duyệt phát hành; không tự push/deploy.
