# Nhật ký thay đổi

Các đợt thay đổi lớn, mới nhất ở trên. Dự án chưa đánh số phiên bản; mỗi đợt ghi theo ngày. Chi tiết của
từng hệ thống ở hiện tại nằm trong [`docs/`](docs/README.md).

## Chưa phát hành

### Phim ngắn
- Ba phim quay ngay trong thung lũng: "Một ngày ở Aurora Vale", "Bốn mùa", "Đêm phương Bắc". Máy quay theo kịch bản, cắt cảnh, chồng
  mờ, xoá phông trước và sau, khung 2,39:1, lời dẫn. Xem xong, giờ, mùa, trời, lửa và hai con vật về đúng như cũ.
- Quay phim thành file video trên máy người xem. Lần đầu vào trại có cảnh máy quay hạ từ trên cao xuống.
- Bộ kiểm thử `cinema`; tài liệu `docs/systems/cinema.md`; lộ trình `docs/roadmap.md`.

### Êm máy và sửa lỗi
- Mức Vừa: xạ hương lan có mô hình xa nhẹ hơn, mô hình hoa cận cảnh chỉ dựng trong 4,5 m, vách núi bớt ba lần tính nhiễu.
- Màn hình 120 Hz trở lên chỉ vẽ mỗi hai hoặc ba nhịp một hình; có nút "Tối đa".
- Kính thiên văn: mục tiêu thứ 25 không ghi được vào sổ và báo lặp mãi; nay ghi đủ.
- Phím Space bấm được nút đang chọn bằng Tab. Sổ tay nhận focus khi mở, giữ Tab bên trong, thung lũng không còn nhận phím phía sau.
- Ẩn nút Toàn màn hình ở trình duyệt không hỗ trợ. Bản công khai thôi hỏi các file sách riêng.

### Thung lũng đẹp hơn
- **Hoa**: cánh có tuổi, vết loang, nếp nhăn và độ trong riêng, bớt bóng; thêm mô hình cận cảnh cho oải hương, cúc hoạ
  mi, anh túc, cánh bướm, cúc vàng. Bông cánh bướm thu về cỡ hợp lý.
- **Vườn**: luống chia ba tầng thấp, giữa, cao; mỗi mảng một màu; dải cỏ cắt ngắn giữa các luống cong; hàng rào cây
  thấp; lối sỏi hết cỏ dại.
- **Rừng**: vân sam và bạch dương quanh thung lũng, đổi theo mùa.
- **Núi và đồng cỏ**: vách có rãnh nước, gờ đá, bãi đá vụn; cỏ xa hết phẳng; màu cỏ và lá anh đào bớt gắt.
- **Bơ và Choco**: thân một lớp da liền thay cho capsule ghép, bộ lông nhìn gần, khuôn mặt mới cho Bơ.
- **Nhà gỗ**: tường gỗ tròn thật, sàn hiên không còn bị đất vùi (trước đây ngập tới 0,9 m), thùng nước mưa, ghế ván;
  trong nhà ban ngày sáng hơn.
- Sửa hàng nút chỗ ngồi chạm nút chính 2 px ở màn hình điện thoại.

### Thả đèn trời
- Trời tối, viết một điều ước rồi thả ngọn đèn giấy lên; ít giây sau đèn khắp thung lũng bay theo. Điều ước, lần đầu
  và dòng nhật ký nằm trong Sổ tay. "Một ngày ở trại" thêm trang thứ hai mươi. Bộ kiểm thử `lantern`.

### Giao diện mới cho thung lũng
- Một kiểu chung với Thuyền Mây: nền mực đêm, chữ kem, vàng đèn. Màn chào tràn cả cảnh, la bàn và thẻ truyện bỏ khung,
  menu thành ngăn kéo cao hết màn hình, đầu trang Tổng quan có tranh thung lũng theo giờ và mùa.
- Chữ nhỏ được nâng lên, bỏ tiêu đề viết hoa giãn chữ, bỏ lớp làm mờ sau các bảng.
- Sửa thanh giờ tràn khỏi bảng "Giờ & mùa"; thanh giờ hiện đúng màu của ngày và đêm; thanh "Trời quay nhanh" không còn tô
  sẵn 70 % khi đang ở 0; sổ tay không còn bị nhìn xuyên.
- Gỡ CSS không dùng của bảng Khám phá cũ.

### Ngắm cảnh trong Thuyền Mây
- Thắp xong đèn lớn, game dừng cho ngắm: trời chuyển đêm, máy quay bay quanh chuỗi đèn, đèn trời bay lên. Xoay, phóng,
  đổi góc và chụp vào album được. Trang sổ chỉ mở khi bấm, không tự che màn hình sau bảy giây nữa.
- Phím `V` hoặc nút "Ngắm" mở lại bất cứ lúc nào.

### Thuyền Mây thay Thiên đồ
- Trò chơi mới thay trò dệt sao: lái thuyền trên biển mây qua bảy vùng, thắp đèn, nối đường và vòng sáng, xưởng
  thuyền, thêu chòm sao lên buồm, mười tám trang sổ của ông Kim và một chuyến đêm cuối.
- Thiên đồ và trò dệt sao trên trời thung lũng được gỡ hẳn khỏi mã. Bản lưu cũ được chuyển sang: chòm đã dệt, hình đã
  vẽ, trang "dệt sao" trong ngày. Mười chương thần thoại nằm trong Sổ tay, đọc được hết.
- Bộ kiểm thử `voyage` (chơi trọn từ đầu tới cuối) và `rules` (đi qua mọi trạng thái của từng vùng, chạy trong CI).

### Câu cá nhiều cách hơn
- Ba kiểu mồi: giun dưới phao, thìa xoay (giữ `E` kéo về), ruồi khô trôi theo dòng. Mỗi loài thích một kiểu, ghi
  trong Bách thư cá.
- Câu băng mùa đông ở Vực suối và Ao lặng: khoan lỗ, cần ngắn, bảng loài riêng. Ghềnh suối băng mỏng, không khoan được.
- Cá đủ cỡ giữ lại được (giỏ hai con) và nướng ở lửa trại: xiên que, trở mặt, gỡ ra ăn.
- Mùa đổi giữa lúc đang câu thì cất cần và đưa về bờ, thay vì để phao nằm trên băng.
- Bộ kiểm thử `fishing`; `CDP_PORT` đổi cổng điều khiển Chrome khi cổng mặc định đang bận.
- `npm run serve` dùng `tools/serve.mjs` (Node), không cần Python nữa.

### Màn tải và ngoại tuyến
- Màn tải có thanh tiến độ thật: đếm module khi tải, rồi sáu bước dựng thung lũng, rồi hình đầu tiên.
  Lỗi tải có nút "Tải lại trang".
- Service worker (`sw.js`): mở lại được khi mất mạng sau một lần mở có mạng. File của site lấy mạng
  trước, thư viện CDN lấy bản lưu trước, `private/` không bao giờ bị lưu. Tắt trên localhost trừ khi `?sw=1`.
- Bộ kiểm thử `offline`; `tools/syntax.mjs` kiểm số module và danh sách `PRECACHE`.

### Cấu trúc
- Mã nguồn chia theo thư mục chức năng: `js/core`, `world`, `home`, `animals`, `fishing`, `sky`, `ui`, `audio`.
  Ở `js/` chỉ còn `boot.js` và `main.js`.
- `css/style.css` (2106 dòng) được tách thành 15 file nạp theo thứ tự, cascade không đổi.
- Bảng phím và điều khiển tách khỏi `main.js` sang `js/ui/controlsui.js`.
- Supabase: migration 2 đã chạy trên dự án thật, bài kiểm tra RLS hai người dùng 12/12 `ok`, Site URL đặt
  về `https://ngamcanh.pages.dev`; đã xoá bốn bản lưu thử `rls-check` còn sót.
- CodeQL chỉ quét mã của site, bỏ qua `tests/` và `tools/` (chỉ chạy trên máy dev, không nằm trong gói deploy).
- Kiểm thử chuyển sang `tests/`:
  - `tests/run.mjs` chạy từng bộ;
  - `tests/e2e/` mỗi bộ một file;
  - `tests/net/` cho giao thức phòng;
  - `tests/mocks/` cho Supabase giả;
  - `tests/live/` cho kiểm thử với máy chủ thật.
- Công cụ chia lại thành `tools/lib/` (điều khiển Chrome), `tools/perf/` (đo hiệu năng), `tools/labs/` (trang thử).
- Migration Supabase đặt tên theo quy ước của CLI (`supabase/migrations/<thời điểm>_<tên>.sql`).
- Tài liệu viết lại bằng tiếng Việt và chia theo hệ thống. Có thêm `docs/README.md` làm mục lục.
- `tools/syntax.mjs` báo lỗi khi import trỏ tới file không có hoặc xin một tên không được export.
- ESLint sạch, không còn cảnh báo. Bỏ biến và hàm không dùng.

### Thời tiết, nửa sau
- Mỗi kiểu thời tiết có gió riêng. Đất ngấm nước khi mưa (khoảng 90 giây) và khô dần (khoảng 240 giây);
  mùa đông không ướt.
- Trên mặt đất:
  - đất trống, sỏi và đá tối đi khi ướt;
  - vũng nước đọng trên lối sỏi, lối lên đồi và một ít trong luống, có vòng gợn mưa ở gần;
  - đá ướt có ánh sát.
- Cỏ và hoa đung đưa rộng hơn khi có gió, và các đợt gió lăn qua đồng cỏ. Bóng mây tăng theo độ phủ mây.
- Vật dựng tối và bóng lên khi ướt. Nước phản chiếu mây xám.
- Bộ kiểm thử `weather` có thêm phần gió và đất ướt; có công cụ `tools/weathershots.mjs`.

## 2026-11-30

- **CI/CD và bảo mật**:
  - kiểm tra trên mỗi pull request, quét bí mật toàn bộ lịch sử, CodeQL;
  - triển khai lên Cloudflare Pages từ bản xuất sạch của commit;
  - `tools/guard.mjs`; tài liệu cho người cùng làm.
- **Tách thêm khỏi `main.js`**: đi cùng bạn, la bàn, nhãn sao, va chạm, dạo vườn, ghi chú, chuyển sang hai
  nơi riêng, mức chất lượng, sao băng.
- **Thiên đồ và Đài thiên văn**:
  - trò chơi sao trở thành một nơi riêng, với ba cơ chế và ba tuyến thần thoại có nguồn;
  - Đài thiên văn có nơi và giờ riêng, 25 mục tiêu, ba dụng cụ, sổ quan sát, chòm sao 3D, sáu bài khám phá.
- **Tài khoản và đồng bộ**:
  - đăng nhập bằng mã gửi qua email;
  - phiên bản phía máy chủ (`put_save`), hộp thoại khi xung đột, bản sao lưu trong IndexedDB.
- **Tiện ích**: vĩ cầm tổng hợp, bản đồ, album ảnh, sổ viết, đổi phím, giao thức phòng v1.
- **Thời tiết, nửa đầu**: quang, mây, sương, mưa, tuyết, với ánh sáng, sương, trời, mưa rơi và tiếng mưa.
- **Lối lên đồi đông và kỷ niệm**.
- **Sửa theo báo cáo của chủ dự án**:
  - màn chuyển cảnh lệch nửa màn hình;
  - nút trong lều còn lại sau khi ra;
  - "màn hình nước" khi nằm trong lều;
  - sàn lều theo dốc;
  - các mảng đen lúc mặt trời thấp (tăng ánh trời, mắt thích nghi).
- **Sông và cá**:
  - sông rộng hơn, có cầu gỗ và đá giữa ghềnh;
  - hàng rào, khúc gỗ và ghế chặn bước;
  - bến câu đầy đủ đồ;
  - cá có vảy thật, lớp nhớt, vây trong mờ, và bơi uốn thân.

## 2026-11-24

- Câu cá ở ba chỗ, với 18 loài theo danh sách của Đại học Oulu và 8 hồ sơ tham khảo; Bách thư cá.
- Bầu trời tính toán cho kính thiên văn trên đồi. Có mô hình Hệ Mặt Trời và hai tuyến thần thoại.
- Một menu duy nhất; sổ tay có các tab.
- Nhà gỗ và lều để ở:
  - nằm, ngồi, đọc sách, pha trà bên bếp lò, ghi chú;
  - nghỉ là việc người chơi chọn, và cửa không còn làm đồng hồ chạy.

## 2026-11-14 tới 2026-11-16

- Bốn mùa và hoàng hôn, đồng hồ tự chạy, một kho lưu duy nhất (`store.js`).
- Luống hoa uốn lượn trồng theo đám, lối hoa đầy hoa mọi mùa, vườn phủ kín.
- Kệ sách ở ghế vườn với bảy cuốn, cùng góc ghế đầy hoa và đèn.
- Căn phòng thật trong nhà gỗ, chú chó Bơ, và bóng cho vật di chuyển.
- Lớp lót cỏ khi nhìn xuống, mùa đông thật (tuyết, băng), đường bóng núi lúc hoàng hôn, bình minh riêng.
- Ô trồng hoa được loại trước khi tới GPU, camera bóng được khớp theo cảnh, bản sao trên mây, dòng hiệu năng tuỳ chọn.
- Sự tích thung lũng (truyện gốc), mèo Choco, người tuyết Bấc và Mầm.

## 2026-11-12 tới 2026-11-13

- Bản đầu tiên: thung lũng, lều, lửa trại, cực quang, ngắm sao, trò dệt sao.
- Làm lại độ chân thực:
  - hoa cánh cong theo UV, tulip hình chén, hồng xoắn ốc;
  - ống kính tự lấy nét;
  - núi thật, bóng nắng, trại chi tiết;
  - mức chất lượng.
- Bạn đồng hành biết đi và vẫy tay, âm thanh có chiều sâu, kiểm thử bằng phím thật.
- "Một ngày ở trại", nhận ra chòm sao, Sổ hoa, dạo vườn.
