# instructor-course-student-roster — Học viên trong khóa của giảng viên

## Why
Giảng viên quản lý được khóa của mình nhưng không có quyền báo cáo toàn hệ thống. Đường `/academic/student-emails` trả 403 đúng phân quyền, còn màn `/instructor/courses/:courseId` thiếu tab học viên.

## What Changes
- Thêm tab Học viên chỉ đọc ngay sau Tổng quan trong workspace từng khóa.
- Tìm tên/email, copy email và tải CSV đúng danh sách của khóa đang mở.
- Tái sử dụng API roster đã kiểm tra ownership/scope; không cấp thêm quyền toàn hệ thống.
- Cho phép liên kết trực tiếp `?tab=students`. Không mở chức năng cấp/xóa học viên trong tab chỉ đọc.

## Capabilities
### New Capabilities
- `instructor-course-student-roster`: đọc và xuất học viên trong khóa được quản lý.
### Modified Capabilities
Không thay đổi quyền báo cáo cross-course hay quyền sửa enrollment.

## Impact
Admin instructor workspace và UI roster; không đổi backend/schema/token/account.
