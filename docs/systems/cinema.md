# Phim ngắn

"Phim" chiếu những thước phim quay ngay trong thung lũng: máy quay đi theo kịch bản, cắt cảnh, chồng mờ, xoá phông,
có tựa và lời dẫn. Mở ở Khám phá → Quanh trại → Phim ngắn, hoặc gõ "phim" vào ô tìm kiếm.

| File | Việc |
|---|---|
| `js/cinema/films.js` | Kịch bản, chỉ là dữ liệu: ba phim và cảnh mở đầu |
| `js/cinema/cinema.js` | Đạo diễn: đường máy quay, cắt cảnh, khung hình, tựa, lời dẫn, quay video |
| `js/app/screening.js` | Cầu nối với thung lũng: cho mượn giờ, mùa, trời, lửa rồi trả lại |
| `css/16-cinema.css` | Hai dải đen, chữ, các nút |

## Ba phim và cảnh mở đầu

- **Một ngày ở Aurora Vale** (mười một cảnh), **Bốn mùa** (bảy cảnh), **Đêm phương Bắc** (sáu cảnh). Lời dẫn là lời gốc.
- **Cảnh mở đầu**: lần đầu bấm "Vào trại", máy quay từ trên cao hạ xuống đúng chỗ bạn sẽ đứng, tám giây. Phím, chạm hay
  bấm chuột bất kỳ là bỏ qua. Chỉ có một lần (`me.firsts` có `opening`), không có khi máy đặt giảm chuyển động.

## Viết một cảnh

Đầu file `films.js` ghi mọi trường của một cảnh. Vài điều nên biết:

- Độ cao tính từ mặt đất. Hoa cao tới 0,8 m, nên máy quay trong luống phải ở trên 0,9 m, không thì một cánh hoa che hết hình.
- `focus` và `back`: ống kính lấy nét ở `focus` mét, vật ở sau mờ theo `back` (uniform `uBack` của `LensShader`). Ngoài phim
  `uBack` luôn bằng 0 và ống kính chạy như cũ. Mức `low` không có lớp ống kính nên cảnh nét hết.
- `animal` với `mark`: con vật được đặt lên điểm diễn trước khi máy chọn góc, và về chỗ cũ khi hết phim.
- `part`: nhiều cảnh cùng đi trên một đường máy. "Bốn mùa" dùng cách này để cây anh đào đổi mùa mà máy không dừng.

## Những gì được giữ nguyên

- `screening.js` cất chỗ đứng, hướng nhìn, đồng hồ, mùa, thời tiết, sắc cực quang, lửa, chỗ của Bơ và Choco, rồi trả lại đúng như
  trước. Trong lúc chiếu, mạch truyện và các nút không chạy, thông báo không hiện.
- Bản lưu chỉ nhận một dòng: đã xem phim lần đầu.
- Đang ở trong phòng "Đi cùng bạn" thì không chiếu, vì phim đổi giờ và trời.
- Khi cắt cảnh, những gì vốn chuyển dần (đường bóng núi, mắt quen sáng, cực quang, lửa, bản đồ bóng) nhảy tới ngay:
  biến `sceneCut` trong `main.js`.

## Quay thành video

- "Quay thành video" vừa chiếu vừa ghi. Hết phim, file `aurora-vale-<phim>.mp4` hoặc `.webm` được tải về máy; không gửi đi đâu.
- Hình được ghép lại trên một canvas ẩn: cảnh, lớp chồng mờ, chữ. Rộng 1280 điểm ảnh, màn dọc 720. Tiếng là tiếng đang nghe.
- Trình duyệt không có `MediaRecorder` hoặc `captureStream` thì không có nút này.

## Kiểm tra

`tests/run.mjs cinema`.
