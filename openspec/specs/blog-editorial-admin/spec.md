# blog-editorial-admin Specification

## Purpose
TBD - created by archiving change blog-comment-moderation. Update Purpose after archive.
## Requirements
### Requirement: Post list uses server-side published filter and real total
`useBlogPosts` SHALL gửi filter trạng thái xuất bản lên BE qua query param `published` của
`GET /api/v1/blog/admin/posts` (bỏ hẳn bước lọc client-side trên trang hiện tại), và SHALL
lấy `total` cho pagination antd từ field `totalElements` của response; khi BE chưa trả
field này (null/vắng — BE chưa deploy delta `blog-admin-filter-and-engagement-seed`) SHALL
fallback về heuristic `hasNext` hiện có thay vì vỡ trang.

#### Scenario: Lọc bản nháp đúng trên mọi trang
- **GIVEN** hệ thống có bản nháp nằm ngoài trang đầu của danh sách tổng
- **WHEN** admin chọn filter "Bản nháp"
- **THEN** request mang `published=false` và bảng hiển thị đủ các bản nháp theo phân trang server-side (không còn cảnh trang đầu rỗng dù còn nháp ở trang sau)

#### Scenario: Total thật từ BE
- **GIVEN** BE đã trả `totalElements`
- **WHEN** danh sách tải xong
- **THEN** pagination antd hiển thị đúng tổng số bài khớp filter (không còn total suy diễn từ `hasNext`)

#### Scenario: Tương thích BE cũ
- **GIVEN** BE chưa có `totalElements`
- **WHEN** danh sách tải
- **THEN** UI dùng lại heuristic `hasNext` cũ để vẫn bấm được trang kế tiếp, không lỗi runtime

### Requirement: Upload a Blog cover image from the editor

The Blog editor SHALL let users with existing Blog management access upload a cover image from the article form and preview its returned URL. The cover field SHALL continue accepting existing manual URLs.

#### Scenario: Choose and upload a new cover

- **WHEN** an editor picks a supported image from their device
- **THEN** the editor uploads the file using the Blog media endpoint and previews the returned image
- **AND** a later save or publish uses the returned URL as the cover.

#### Scenario: The selected upload is invalid or fails

- **WHEN** the file is unsupported or the upload fails
- **THEN** the editor reports the problem and retains the previous cover URL.

### Requirement: Retain the slug chosen by a Blog editor

The Blog editor SHALL preserve a custom slug when the title changes and send it to the save API. An unedited automatic slug SHALL continue using the server default.

#### Scenario: Save a custom slug from the editor

- **WHEN** an editor enters a valid custom slug and saves a new or existing article
- **THEN** the request carries the entered slug and the saved editor shows the slug returned by the server.

#### Scenario: Edit a published slug

- **WHEN** the editor displays a published article
- **THEN** it informs the editor that changing the slug changes the public article URL.
