# Tài liệu Aurora Vale

Mọi tài liệu viết bằng tiếng Việt. Mã nguồn, comment, tên biến và commit viết bằng tiếng Anh. Chữ trên
giao diện là tiếng Việt.

## Bắt đầu

| Tài liệu | Dành cho |
|---|---|
| [`../README.md`](../README.md) | Giới thiệu, chạy thử trên máy |
| [`../CONTRIBUTING.md`](../CONTRIBUTING.md) | Nhánh, pull request, kiểm tra trước khi gửi, quy tắc không được phá |
| [`../SECURITY.md`](../SECURITY.md) | Báo lỗ hổng, cách trang giữ dữ liệu, CI/CD |
| [`gameplay.md`](gameplay.md) | Người chơi và người kiểm thử: có gì để làm, phím, tham số địa chỉ |
| [`architecture.md`](architecture.md) | Bản đồ mã: thư mục, ai làm gì, dữ liệu nằm đâu, quy ước |
| [`development.md`](development.md) | Chạy, kiểm thử, công cụ, những chỗ hay vấp |

## Từng hệ thống

| Tài liệu | Nội dung |
|---|---|
| [`systems/time-and-seasons.md`](systems/time-and-seasons.md) | Đồng hồ, mùa, đường bóng núi, mùa đông |
| [`systems/rendering.md`](systems/rendering.md) | Núi, đồng cỏ, bóng nắng, ống kính, hậu kỳ, dựng sẵn shader |
| [`systems/flowers.md`](systems/flowers.md) | Mô hình hoa, luống, vườn, cây anh đào |
| [`systems/weather.md`](systems/weather.md) | Trạng thái thời tiết và những gì đọc nó |
| [`systems/animals.md`](systems/animals.md) | Bơ, Choco, hai người tuyết |
| [`systems/cinema.md`](systems/cinema.md) | Phim ngắn: kịch bản, máy quay, quay video |
| [`systems/home.md`](systems/home.md) | Nhà gỗ, lều, pha trà, giá sách, trang trí, ghi chú |
| [`systems/fishing.md`](systems/fishing.md) | Câu cá, mô hình cá, Bách thư cá |
| [`systems/voyage.md`](systems/voyage.md) | Thuyền Mây: luật, vùng, hình, bản lưu, kiểm tra |
| [`systems/sky.md`](systems/sky.md) | Bầu trời tính toán, kính, thần thoại, Đài thiên văn, nguồn |
| [`systems/data.md`](systems/data.md) | Bản lưu, IndexedDB, bản trên mây, tài khoản, dòng hiệu năng |
| [`systems/multiplayer.md`](systems/multiplayer.md) | Phòng "Đi cùng bạn": giao thức, chi phí, 500 người |
| [`systems/interface.md`](systems/interface.md) | Menu, sổ tay, bản đồ, album, sổ viết, phím |
| [`systems/audio.md`](systems/audio.md) | Âm thanh tổng hợp, vĩ cầm |
| [`systems/offline.md`](systems/offline.md) | Màn tải có tiến độ, chạy khi mất mạng (service worker) |

## Khác

| Tài liệu | Nội dung |
|---|---|
| [`performance.md`](performance.md) | Mức chất lượng, tự giảm tải, số đo |
| [`astronomy-guide.md`](astronomy-guide.md) | Hướng dẫn cho người làm phần thiên văn |
| [`roadmap.md`](roadmap.md) | Việc sẽ làm, theo thứ tự, và kịch bản của việc đứng đầu |
| [`known-issues.md`](known-issues.md) | Giới hạn đã biết và việc chưa làm |
| [`../CHANGELOG.md`](../CHANGELOG.md) | Các đợt thay đổi lớn |
| [`../supabase/README.md`](../supabase/README.md) | Cơ sở dữ liệu: migration, chính sách RLS, đăng nhập email |
| [`../css/README.md`](../css/README.md) | Các file giao diện và thứ tự nạp |

## Quy ước viết tài liệu

- Tên file viết thường, tiếng Anh, nối bằng gạch ngang (`time-and-seasons.md`). Nội dung viết tiếng Việt.
- Tên trong mã (hàm, biến, file, uniform) để trong dấu `` ` ``, giữ đúng chính tả của mã.
- Tài liệu mô tả **trạng thái hiện tại**. Lịch sử thay đổi ghi vào `CHANGELOG.md`, không ghi "đợt này",
  "mới nhất" trong tài liệu hệ thống.
- Số đo phải ghi máy, độ phân giải, mức chất lượng và công cụ đã dùng. Điều chưa kiểm chứng phải nói là chưa.
- Không đưa tên thật, email, đường dẫn trên máy cá nhân hay nội dung `private/` vào tài liệu.
