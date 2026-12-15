# Thiết kế Đổi lớp

## Dữ liệu

`student_tools.swaps` lưu UUID, người đăng, cơ sở, kỳ, mã môn, mã lớp hiện tại và muốn chuyển đến, trạng thái, thời điểm tạo và hết hạn. Tin hết hạn sau 14 ngày. Chỉ mục duy nhất theo người đăng, cơ sở, kỳ và môn áp dụng cho tin mở. Tra cứu ghép theo cơ sở, kỳ, môn và hai mã lớp.

## API và quyền

- GET `/api/v1/student-tools/campuses` và `/swaps` công khai. GET `/my-swaps`, POST `/swaps` và `/swaps/{id}/close` cần tài khoản. Kết quả danh sách dùng cursor UUID.
- GET `/matches/{id}` và `/matches/{id}/{target}/peer` xác thực người dùng, quyền sở hữu tin gốc và trạng thái còn hiệu lực của cặp đổi chéo. Sau khi trả về ID đối phương, web mở hội thoại trực tiếp bằng API chat hiện có.
- GET `/api/v1/admin/student-tools/swaps` và POST `/swaps/{id}/hide` yêu cầu `student-tools.moderate`. Thao tác gỡ có lý do trong audit.

## Sự kiện và vận hành

Sự kiện mở, đóng và gỡ đăng ký dưới visibility PRIVATE, ghi qua activity outbox hiện có lên `ftes.activity.events`. Payload dùng ID tin và không chứa dữ liệu liên hệ. Hết hạn theo truy vấn PostgreSQL. Dùng cơ chế triển khai hiện có.

## Luồng

Từ menu Cộng đồng, sinh viên xem tin và lọc theo cơ sở, kỳ, môn. Sau khi đăng nhập, sinh viên nhập hai mã lớp và đăng tin. Trong Của tôi, sinh viên xem các cặp đảo chiều, mở nhắn tin rồi đóng tin khi không còn nhu cầu.
