# Hiệu năng và mức chất lượng

Mã: `js/app/quality.js` (`tiersFor()`, phát hiện máy), `adaptQuality`, `applyShed`, `PRIORITY` trong `js/main.js`.
Công cụ đo: [`development.md`](development.md#công-cụ).

## Ba mức

- `low`, `medium`, `high` được chọn tự động:
  - màn cảm ứng hoặc GL phần mềm thì `low`;
  - card đồ hoạ tích hợp thì `medium`;
  - còn lại thì `high`.
- Người chơi đổi được trong Tuỳ chỉnh → Hình ảnh, hoặc qua `?q=`.
- **Mỗi mức đặt**:
  - lát cực quang, ba mật độ cỏ, cỏ mái nhà;
  - `terrainQ` (bump và chi tiết gần tắt ở `low`), `flowerLod` (tầm mét của mô hình hoa cận cảnh: 7, 4,5 hoặc không có), số tulip và hoa vườn;
  - MSAA, số lần lấy mẫu của ống kính, cỡ bản đồ bóng;
  - độ chi tiết lưới núi, `mtnMap` (cỡ bản đồ nướng), `mtnQ` (số tầng vân đá).
- **Mức `low`** tắt khử răng cưa, bóng đổ, xoá phông, chi tiết nổi mặt đất và mô hình hoa cận cảnh. Cỏ và
  hoa còn khoảng một phần tư.
- Trang dựng ở độ phân giải gốc của màn hình, pixel ratio tối đa 2, MSAA 4× ở `high`.

## Nhịp khung hình (`js/app/pacer.js`)

- Màn hình 120 Hz trở lên đòi vẽ rất nhiều hình mỗi giây, làm card chạy hết công suất cho một cảnh đứng yên. Mặc định
  ("Êm máy") chỉ vẽ mỗi hai, ba hoặc bốn nhịp một hình, luôn chia đều và không dưới khoảng 55 hình/giây: 144 Hz thành 72, 240 Hz
  thành 60. Màn hình 60 đến 90 Hz không đổi.
- "Tối đa" (Tuỳ chỉnh → Hình ảnh → Nhịp hình) vẽ theo đúng nhịp màn hình. Lưu riêng từng máy.
- `?debug=1` tắt bộ này để công cụ đo đúng; thêm `&cap=1` để bật lại.

## Tự giảm tải (chỉ ở chất lượng Tự động)

- Một số duy nhất `adapt.shed`. Các bậc theo thứ tự `PRIORITY`: lát cực quang → xoá phông → mật độ cỏ →
  mật độ hoa → độ phân giải (mỗi bước 1/8).
- **Cách quyết định**:
  - lấy trung vị của ba cửa sổ 2 giây;
  - nghỉ 6 giây sau mỗi lần đổi;
  - trả lại từng bậc khi máy dư sức;
  - một bậc vừa trả lại mà phải bớt ngay trong vòng 20 giây thì thành trần cho lần chơi đó.
- **Không lưu**: lần sau lại bắt đầu đầy đủ. Thời gian tab bị ẩn không được tính.
- **`settings.priority`** đặt ngưỡng hạ:
  - Mượt: 52 fps;
  - Cân bằng (mặc định): 42 fps;
  - Đẹp: 26 fps, chỉ được bớt cực quang và xoá phông.
- `watchDensity()` theo dõi khi devicePixelRatio đổi (kéo cửa sổ sang màn hình khác).
- **Cài đặt hiển thị** `settings.priority|lens|bloom|sway` thuộc về máy (`DISPLAY`). "Máy quay trôi nhẹ"
  tắt chuyển động trôi trang trí của camera, và luôn tắt khi máy đặt giảm chuyển động.

## Cái gì tốn

- Máy duy nhất từng được đo là **AMD Radeon 780M** (đồ hoạ tích hợp), khoảng 1900×980.
- Chưa đo trên điện thoại, card rời hay máy bàn yếu.
- 780M chia ngân sách điện với CPU. Bớt việc thường làm hạ xung nhịp chứ không hạ thời gian khung. Vì vậy
  khoản tiết kiệm của từng phần (`tools/perf/costs.mjs`) không cộng lại được, và chênh lệch vài phần trăm
  nằm trong nhiễu.
- **Kết quả các lần tắt từng phần**, mức `high`, tính dồn:
  - ban ngày, khung khoảng 31 ms: cỏ khoảng 8 ms, hoa khoảng 7 ms;
  - ban đêm: trời cực quang khoảng 8 ms;
  - xoá phông + quầng sáng + màu cuối + chuỗi hậu kỳ trống: khoảng 9 ms;
  - nhìn vào vườn: hoa khoảng 27 ms của khoảng 31 ms.
- **Ở trong nhà gỗ** chỉ tốn khoảng một phần ba so với ngoài trời, vì nhà gỗ là lớp riêng.
- **Chi phí của hoa** gần như hoàn toàn là vertex (khoảng 10 ms của khung vườn). Cắt thành ô (`plots()`) và
  tắt luống ngoài mùa là hai thứ trả được giá cho số hoa hiện có.

## Số đo gần nhất

Bảng dưới đo với `tools/perf/perf.mjs`, A là bản trước, B là bản sau, xen kẽ trong cùng một phiên. Đơn vị
là ms mỗi khung, trừ cột calls (số lệnh vẽ mỗi khung) và Mtris (triệu tam giác mỗi khung). 780M, 1902×984.

**`high`, chặn màn hình đã gỡ** (khi thêm dựng sẵn shader, gộp bước màu cuối, bỏ bước xoá phông khi khép khẩu):

| Cảnh | Bản | Trung bình | Trung vị | p95 | Lệnh vẽ | Mtris |
|---|---|---|---|---|---|---|
| Trại ban ngày | A | 28,2 | 27,9 | 38,0 | 789 | 6,25 |
| | B | 28,2 | 26,9 | 47,3 | 849 | 6,29 |
| Trại ban đêm | A | 38,9 | 38,0 | 58,0 | 793 | 7,16 |
| | B | 35,1 | 32,3 | 62,7 | 813 | 7,17 |
| Dạo vườn | A | 33,5 | 31,3 | 65,6 | 182 | 9,40 |
| | B | 32,9 | 31,0 | 75,3 | 188 | 9,64 |
| Mùa đông ban ngày | A | 35,5 | 34,3 | 51,8 | 710 | 12,02 |
| | B | 34,7 | 31,5 | 47,6 | 709 | 12,02 |
| Nhà gỗ ban đêm | A | 16,2 | 15,8 | 33,2 | 162 | 0,04 |
| | B | 10,0 | 9,7 | 14,4 | 160 | 0,04 |

- p95 xấu đi ở trại ban ngày (+24 %) và dạo vườn (+15 %). Chưa giải thích được: các lần chạy của B gồm cả
  cú khựng dựng sẵn shader ở vài giây đầu, và xung nhịp 780M thay đổi khi chịu tải.
- **Khựng khi dùng lần đầu** (`tools/perf/hitch.mjs`, `high`):
  - vào nhà gỗ 3264 → 69 ms;
  - ra khỏi nhà 500 → 0 ms;
  - sang mùa đông 111 → 63 ms.

**`medium`, có vsync** (thời tiết và Đài thiên văn so với bản trước đó): trung vị bằng nhau ở cả
bốn cảnh:

| Cảnh | Trung vị (ms) |
|---|---|
| Trại ban ngày | 14,0 |
| Trại ban đêm | 20,7 |
| Vườn | 16,9 |
| Nhà gỗ ban đêm | 7,0 |

p95 bằng hoặc thấp hơn. Trung bình lệch trong khoảng −5,5 % tới +5 %, đúng bằng độ dao động giữa các lần
chạy trên máy này.

**Đợt làm đẹp thung lũng** (`medium`, bỏ vsync, một lượt xen kẽ, 1902×984, so với bản ngay trước đợt đó):

| Cảnh | Trung vị cũ → mới (ms) | Trung bình | p95 (ms) | Triệu tam giác |
|---|---|---|---|---|
| Trại ban ngày | 14,6 → 15,6 | +9,9 % | 17,5 → 33,6 | 3,51 → 4,03 |
| Vườn | 15,0 → 15,5 | +10,5 % | 37,9 → 39,7 | 5,48 → 5,14 |

- p95 của cùng bản cũ ở trại nhảy từ 17,5 tới 31,8 ms giữa hai lượt đo, nên con số p95 chưa nói được gì.
- Tắt từng phần rồi đo không cộng lại thành tổng: 780M tự hạ xung khi bớt việc.

**Đài thiên văn** (`medium`, vsync): màn hình nào cũng 6,9 ms trung vị (chặn 144 Hz), luồng chính 0,5–2,7 ms mỗi khung.

**Thuyền Mây** (`medium`, 1536×860, vsync, Radeon 780M): 7 ms trung vị (chặn 144 Hz), tỉ lệ ảnh giữ ở 1. Chưa đo ở
`high`, chưa đo khi bỏ vsync.

**Mở trang**: khoảng 2,1 giây tới khung đầu khi chưa có bộ đệm, 1,8 giây khi đã có. Lần đầu tiên tuyệt
đối có thể tới khoảng 17 giây, vì phải tải three.js từ CDN.

Lịch sử các lần đo trước nằm trong [`../CHANGELOG.md`](../CHANGELOG.md). Số liệu của những ngày khác nhau
không so sánh được với nhau.
