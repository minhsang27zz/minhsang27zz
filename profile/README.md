# Chỉnh hồ sơ GitHub

Mở [config.json](config.json) để sửa tên, vai trò, thành phố, nội dung giới thiệu, công cụ, dự án và liên kết. Mỗi lần dựng lại, chương trình ghi đè README ở thư mục gốc và các ảnh trong `profile/cards/`.

## Xem trước

Tại thư mục gốc của repo, dùng Node.js 22 trở lên và chạy các lệnh sau.

```sh
npm ci
npm run preview
```

Mở [trang xem trước](http://127.0.0.1:4173/) rồi chọn **Tối**, **Sáng** hoặc **Cả hai**. Để cập nhật sau khi sửa cấu hình, chạy `npm run render` trong cửa sổ khác rồi tải lại trang. Dùng `npm test` để kiểm tra kết quả.

## Nội dung

- Tên pixel nhận tối đa 8 chữ cái hoặc chữ số. Tên tiếng Việt được bỏ dấu trên lưới. Sau khi tên hiện xong, lưới chuyển sang năm sinh trong `birthYear`. Để `birthYear` trống nếu chỉ muốn hiện tên. Chế độ giảm chuyển động giữ nguyên tên.
- Dòng `role` hiển thị tên trường hoặc vai trò, và `studyYears` hiển thị niên khóa bên dưới. Khi `role` trống, phần đầu dùng `tagline`. Khi `location` trống, địa điểm được ẩn.
- Trong phần About me, `major` là ngành học và `specialization` là chuyên ngành. Để trống mục nào thì thẻ sẽ ẩn mục đó.
- `about` xếp từ mới đến cũ. Mã ngắn được tạo từ từng dòng giới thiệu. Các mã này chỉ dùng cho hiệu ứng nhật ký Git.
- `stack` nhận tối đa 16 tên. Trong `projects`, xếp các repo ưu tiên theo thứ tự bạn muốn. GitHub Actions điền các vị trí trống bằng repo công khai được push gần nhất của tài khoản, bỏ qua fork. Tối đa bốn dự án được hiển thị.
- Dùng `"kind": "team"` để ghim dự án nhóm của tài khoản khác, và `"kind": "private"` cho repo chỉ người có quyền mới mở được. Tên và liên kết của thẻ sẽ hiện trên hồ sơ công khai sau khi push. Workflow chỉ truy vấn dữ liệu công khai. Nếu repo riêng tư của bạn chuyển sang công khai, lần cập nhật thành công kế tiếp sẽ dùng nhãn và dữ liệu công khai. Khi chưa tải dữ liệu GitHub về máy, bản xem trước dùng thông tin trong cấu hình.
- Điền đường dẫn HTTPS vào `instagram` và `linkedin`. Khi để trống, các nút dẫn đến danh sách repo và mục Stars. Email sẽ hiển thị công khai trong mã liên kết. Xóa giá trị email nếu bạn muốn thay nút đó bằng Followers.
- Chân dung dùng lưới [portrait.txt](portrait.txt) gồm 40 dòng. Ảnh gốc `profile/avatar.jpg` được Git bỏ qua. Khi thay ảnh, đổi `outline` thành `[]`, đặt `zoom` về 1 và `centerX`, `centerY` về 0.5. Dùng ảnh nền trơn, tăng zoom để cắt gần hơn, rồi chạy `npm run render`. Tệp `portrait.txt` mới giúp GitHub Actions vẽ lại ảnh mà không cần bản gốc.

## Thống kê

Chạy `npm run fetch` trước khi dựng nếu đã đặt biến môi trường `GITHUB_TOKEN`. Khi thiếu token, chương trình dùng dữ liệu trong `profile/data/` hoặc giữ các biểu đồ đã xuất bản của cùng tài khoản. Khi chưa có cả hai, ba thẻ có nhãn **Sample data** dùng số minh họa. Không ghi token vào cấu hình.

Sau lần push đầu tiên, xem **Actions → Profile cards**. Workflow dùng token có sẵn của GitHub, chạy hằng ngày lúc 01:17 UTC, khi cập nhật mã nguồn trên main hoặc khi chọn **Run workflow**. Workflow chỉ commit khi README hoặc SVG thay đổi.

Số commit, PR, issue và lịch đóng góp tính trong 365 ngày. Sao và số repo được cộng trên các repo công khai thuộc tài khoản. Tỉ lệ ngôn ngữ tính theo byte và bỏ qua fork. Chuỗi ngày vẫn được giữ nếu hôm nay chưa có đóng góp nhưng hôm qua có. Thẻ cuối chỉ mô phỏng lệnh Git.

Phông chữ [JetBrains Mono](JetBrainsMono-LICENSE.txt) được nhúng theo từng thẻ. Logo lấy từ [Simple Icons](https://simpleicons.org/).
