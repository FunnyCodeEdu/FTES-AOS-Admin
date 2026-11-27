## Why
Mentor chỉ xem thống kê hiện bị chặn danh sách sinh viên và không lọc/copy email theo gói. User yêu cầu mở đúng chức năng chỉ đọc này trong trang quản trị.

## What Changes
- Cho mentor vào màn Sinh viên & email, lọc khóa/gói/trạng thái/ngày, copy hoặc tải CSV.
- Thêm hai GET cô lập cho danh mục bộ lọc và danh sách; giữ nguyên các đường sửa dữ liệu và realm đăng nhập.
- Admin thường tiếp tục dùng cùng màn báo cáo; không cấp quyền quản khóa cho mentor.

## Capabilities
### New Capabilities
- `mentor-student-reports`: read-only student roster and package email filtering.

## Impact
Admin route/nav/report hooks; backend report-session filter/access response and course-owned reporting controller/query. Không đổi schema, đơn hàng, ghi danh, tiền hay tài khoản.
