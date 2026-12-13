## Data model
Không đổi dữ liệu lưu trong Admin.

## API
- PATCH /api/v1/admin/shortvideo/clips/{id} dùng shortvideo.manage.
- GET/PATCH /api/v1/admin/advertisements/community-rail dùng advertisement.manage.
- Tìm tài khoản qua GET /api/v1/profiles/mentionable, chỉ hồ sơ có thể tìm thấy.

## Workflow
Studio hiển thị tên mới sau khi lưu. Bảng vàng gửi cùng UUID qua API có sẵn, vẫn hỗ trợ UUID trực tiếp. Mục Quảng cáo sửa đúng ảnh, tiêu đề, đường dẫn và CTA của quảng cáo đang phát ở Cộng đồng.

## Authorization
Giữ quyền riêng từng màn, dùng permission catalog thay cho vai trò.
