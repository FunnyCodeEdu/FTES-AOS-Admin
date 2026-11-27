# Thiết kế

## Route & màn hình
`/instructor/courses/:courseId?tab=students`, layout admin. Tab Học viên đứng thứ hai, gồm tổng học viên, tìm tên/email, bảng, copy email và tải CSV UTF-8.

## Permission gates
Trang chỉ dựng tabs sau GET manage thành công. API roster độc lập enforce owner hoặc course.manage scoped/global hoặc admin.course.manage. 403 vẫn hiện lỗi quyền, không gọi report cross-course. Tab mới chỉ đọc, không mount hooks/modal thêm/xóa học viên kể cả caller có grant quản lý. Màn admin cũ giữ nguyên hành vi quản lý.

## API contract
GET `/api/v1/courses/:courseId/manage` giữ nguyên. GET `/api/v1/courses/admin/reports/courses/:courseId/students` trả envelope `{code,message,data}` với courseId,totalStudents,students:[userId,username,email]. Endpoint đã có ownership authorization, không thay đổi backend.

## State & data
Tái sử dụng `coursesKeys.students(courseId)`. Search cục bộ, không đưa email vào URL/log. Tab chọn lưu trong query tab, tham số khác được giữ. CSV chỉ chứa tên đăng nhập và email; escape quotes và công thức spreadsheet. Bản chỉ đọc tách khỏi component quản lý để không gọi package/enrollment mutation hooks.

## Luồng
1. Chủ khóa mở link: manage hợp lệ, chọn Học viên, API roster lấy đúng courseId, tìm và copy/tải kết quả đang lọc.
2. Khóa rỗng: thông báo chưa có học viên, nút xuất disabled.
3. Thu hồi quyền: API 403 hiện cảnh báo, không hiển thị contacts.
4. Manage bị chặn: trang báo lỗi, không mount roster hay gọi API contacts.

## UX states
Skeleton khi tải, lỗi có nút thử lại cho lỗi mạng, 403 có cảnh báo quyền, thông báo clipboard lỗi, giao diện mobile co giãn. Không có hành động mutation trong tab này; màn quản trị cũ vẫn có confirm/audit như trước.
