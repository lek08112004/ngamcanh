# Giao diện (CSS)

Không có bước build: `index.html` nạp từng file theo **số thứ tự**, và thứ tự đó chính là thứ tự
cascade. Các file được tách liền mạch từ `style.css` cũ, nên giao diện không đổi.

| File | Phần giao diện |
|---|---|
| `01-base.css` | Biến màu (`:root`), reset, khung kính (glass), màn tải, thẻ giới thiệu |
| `02-hud.css` | HUD: nút góc trên, dòng trạng thái, công tắc chế độ, dock, nút lửa trại, chớp ảnh, mất WebGL |
| `03-journal.css` | Sổ tay, thẻ chòm sao, nhãn chòm sao trên trời |
| `04-wayfinding.css` | Thanh nhanh, đi cùng bạn, la bàn, cần đi (cảm ứng), nhật ký đường đi, hướng dẫn |
| `05-story.css` | Mạch truyện trong ngày, các chế độ (zen…), quy tắc màn nhỏ đầu tiên, thanh giờ, chuyện hoa |
| `06-camp.css` | Việc ở trại: nút hành động, nghỉ, nhật ký |
| `07-book.css` | Kệ sách và trang sách ở ghế vườn, mục lục |
| `08-cat-fishing.css` | Choco, câu cá, các tab sổ tay, Bách thư cá, Khám phá |
| `09-sky-tools.css` | Kính thiên văn, tab Bầu trời, mô hình Hệ Mặt Trời, nhóm Tuỳ chỉnh |
| `10-small-screens.css` | Điện thoại và màn hình nhỏ |
| `11-menu.css` | Menu chính: hộp thoại, nội dung, hàng cài đặt, popover, biểu tượng thanh nhanh |
| `12-home.css` | Nhà gỗ và lều: ngồi/nằm, nghỉ, ghi chú |
| `13-panels.css` | Tài khoản và bản trên mây, bản đồ, album ảnh, sổ viết |
| `14-atlas.css` | Thiên đồ (`js/atlas/`) |
| `15-observatory.css` | Đài thiên văn (`js/observatory/`) |

Quy tắc:

- Thêm kiểu cho một phần nào thì viết vào file của phần đó. Phần mới hẳn thì tạo file mới, đánh số
  tiếp theo, rồi thêm một dòng `<link>` vào `index.html` (đúng thứ tự).
- Quy tắc dành cho màn nhỏ của một phần nên nằm ngay trong file của phần đó (`@media`), không dồn
  về `10-small-screens.css`.
- Màu dùng biến trong `01-base.css`; đừng chép mã màu mới khi đã có biến.
- Đừng đặt tên class chung chung cho thứ bật/tắt (ví dụ `.quick` đã từng trùng thanh nhanh và đẩy
  màn chuyển cảnh lệch nửa màn hình). Thêm tiền tố theo phần: `.veil-quick`, `.ws-name`...
