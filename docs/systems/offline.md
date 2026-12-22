# Màn tải và chạy ngoại tuyến

Mã: `index.html` (đoạn script đầu trong `#loader`), [`js/core/loading.js`](../../js/core/loading.js),
[`js/core/offline.js`](../../js/core/offline.js), [`sw.js`](../../sw.js).

## Màn tải

Thanh tiến độ dưới dòng "Đang nhóm lửa…" chạy theo ba chặng có số đo thật:

| Chặng | Thanh | Đo bằng |
|---|---|---|
| Mã nguồn về máy | 0–50 % | Đoạn script trong `index.html` đếm từng module của site đã tải xong (`PerformanceObserver`), chia cho `data-modules` trên `#loader` |
| Dựng thung lũng | 55–95 % | `main.js` gọi `step(chữ, tỉ lệ)` ở sáu chỗ nặng: núi và bầu trời, cỏ, vườn hoa, nhà gỗ và lều, Bơ và Choco, ánh sáng |
| Hình đầu tiên | 100 % | Khung hình đầu vẽ xong thì màn che mờ đi |

- `step()` nhường trình duyệt một khung hình để thanh và dòng chữ kịp vẽ. Tab bị ẩn thì không có khung
  hình, nên mỗi bước chờ tối đa 60 ms rồi đi tiếp. Sáu bước thêm khoảng 0,1 s vào thời gian mở trang.
- `data-modules` là số module của site tải trước khi `main.js` chạy (đồ thị import tĩnh của `boot.js`
  rồi của `main.js`). `node tools/syntax.mjs` tính lại con số này và báo lỗi nếu nó lệch.
- Lỗi tải (mất mạng lần đầu, CDN hỏng): dòng chữ đổi thành lời giải thích và hiện nút "Tải lại trang".
- Không có mạng khi mở: dòng dưới thanh ghi "Ngoại tuyến · mở từ bản đã lưu trên máy".

## Chạy ngoại tuyến

`boot.js` gọi `registerOffline()` sau khi thung lũng đã hiện, nên service worker không tranh băng
thông với lần tải đầu.

| Loại | Cách lấy | Lý do |
|---|---|---|
| File của site (`./`, `js/`, `css/`) | Mạng trước, bản lưu khi mạng hỏng | Khi có mạng không bao giờ chạy mã cũ |
| `unpkg.com`, `esm.sh` | Bản lưu trước, mạng lần đầu | Địa chỉ có số phiên bản, nội dung không đổi |
| Supabase, máy môi giới PeerJS, mọi thứ khác | Không đụng tới | Dữ liệu sống, không lưu |
| `private/`, `tests/`, `tools/`, ảnh và âm thanh | Không bao giờ lưu | Sách riêng không được nằm trong bất kỳ bản lưu nào |

- Khi cài, service worker lưu sẵn mọi file trong `PRECACHE` (trang và toàn bộ `js/`, `css/`), nên cả
  những module chỉ tải khi cần (Thiên đồ, Đài thiên văn...) cũng có khi mất mạng.
- Sau khi đăng ký, trang gửi cho service worker danh sách mọi thứ lần này đã tải. Nhờ vậy các file
  three.js trên CDN được lưu ngay từ lần mở đầu tiên.
- `PRECACHE` phải khớp với thư mục: `node tools/syntax.mjs` báo thiếu hoặc thừa. Sửa danh sách là đổi
  nội dung `sw.js`, nên trình duyệt cài lại bản mới và xoá bộ đệm cũ (`aurora-vale-*`).
- Trên localhost service worker tắt, trừ khi có `?sw=1`, để người phát triển không bao giờ chạy mã cũ
  từ bộ đệm. `?sw=0` tắt nó ở mọi nơi.
- Bản lưu trên mây, phòng "Đi cùng bạn" và đăng nhập vẫn cần mạng. Tiến trình luôn lưu trên máy trước
  (xem [`data.md`](data.md)).

## Kiểm thử

`node tests/run.mjs offline` tự chạy một máy chủ riêng ở cổng 8791:

- thanh tiến độ về 100 % và màn che biến mất;
- trên localhost không có service worker nếu không có `?sw=1`;
- có `?sw=1` thì bộ đệm giữ trang, mọi file của site, three.js và các add-on trên CDN, và không có gì
  từ `private/`, `tests/`, `tools/`;
- tắt máy chủ rồi mở lại: thung lũng vẫn mở, không có lỗi console.

## Giới hạn

- Chưa thử trên điện thoại thật, chưa thử với Firefox và Safari.
- Chưa có nút "cài như ứng dụng" (manifest cần biểu tượng; dự án không dùng file ảnh).
- Thiên đồ, Đài thiên văn và Bách thư cá chạy được khi mất mạng vì mọi module đã được lưu sẵn. Phòng "Đi
  cùng bạn" thì không (cần PeerJS và mạng).
