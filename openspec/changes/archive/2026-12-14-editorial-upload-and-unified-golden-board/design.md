## Design

### Quảng cáo Cộng đồng

`POST /api/v1/admin/advertisements/community-rail/image` nhận multipart, yêu cầu `advertisement.manage`. Dùng pipeline lưu ảnh công khai và kiểm tra PNG/JPEG/WebP hiện có, giới hạn 10 MB. Ảnh tải xong điền URL và hiện bản xem trước. Quảng cáo thay đổi khi người dùng bấm Lưu.

### Bảng vàng

- V425 thêm `display_position` cho bảng hiện có, khởi tạo theo hạng cũ, thời gian tạo và ID, giữ tất cả dòng. `term_id` trở thành thông tin lịch sử tùy chọn. Xóa kỳ sẽ để lại dòng vinh danh.
- `GET /api/v1/golden-board/all` công khai chỉ trả dòng bật, theo vị trí, không gắn kỳ. Home và trang Bảng vàng đọc cùng API.
- `GET/POST /api/v1/admin/golden-board/entries` và `PUT /api/v1/admin/golden-board/entries/{id}/global` yêu cầu `goldenboard.manage`. Admin xem đủ dòng, kể cả dòng ẩn.
- Thêm hoặc chuyển một người tới vị trí đã có sẽ dịch các dòng còn lại, khóa ghi trong một transaction. Vị trí bắt đầu từ 1. Dòng đã ẩn giữ ưu tiên trong Admin, bảng công khai lấy thứ tự các dòng đang bật.
- API bảng theo kỳ hiện có tiếp tục đọc và ghi các thuộc tính cũ, nhằm tương thích với bản chạy trước khi Web/Admin được cập nhật.

### Hạ tầng

Dùng PostgreSQL và kho ảnh hiện có. Không thêm Redis, Kafka hay worker.
