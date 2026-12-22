# Hướng dẫn làm phần thiên văn

Dành cho người làm Thiên đồ (trò chơi sao), Đài thiên văn, kính thiên văn và mô hình Hệ Mặt Trời.
Chi tiết phương pháp, nguồn và phạm vi chính xác: [`docs/SKY.md`](SKY.md). Quy trình nhánh và kiểm
tra: [`CONTRIBUTING.md`](../CONTRIBUTING.md).

## 1. Quy tắc quan trọng nhất: tách khỏi thung lũng

Thiên đồ và Đài thiên văn là hai "nơi riêng". Khi một trong hai đang mở:

- vòng khung hình của thung lũng (`frame()` trong `js/main.js`) dừng ngay đầu, không chạy, không vẽ;
- khi đóng, đồng hồ khung hình được đọc lại nên thung lũng không "chạy bù";
- phím chỉ đi tới nơi đang mở, nhạc thung lũng nhỏ lại.

Cả hai **không bao giờ** được đổi giờ, mùa, thời tiết, lửa hay bầu trời của thung lũng. Phần nối
giữa hai bên nằm trong [`js/app/skyplaces.js`](../js/app/skyplaces.js). Bộ `node tools/check.mjs sky`
chơi khoảng 25 giây rồi so giờ, mùa, thời tiết, mức lửa: nếu bạn vô tình đụng vào thung lũng, nó báo.

Bầu trời *của thung lũng* (`js/shaders/sky.js`, `js/sky/game.js`) là phong cảnh, các chòm được sắp cho
đẹp, không đúng vị trí thật. Bầu trời *tính toán* (`js/sky/astro.js`) mới dùng cho kính và Đài thiên văn.

## 2. Bản đồ mã

| File | Làm gì |
|---|---|
| `js/sky/astro.js` | Tính toán: GMST, Mặt Trời và Mặt Trăng (Astronomical Almanac, độ chính xác thấp), hành tinh (Standish), tuế sai (Meeus 21), khúc xạ (Saemundsson), `horizon`, `locateAt`, `nightOf` (lấy mẫu 10 phút một đêm), `calendar`, `planetPhase`, danh sách 25 mục tiêu `TARGETS`, nơi quan sát mẫu `PLACES`, khoảng ngày hỗ trợ 1950–2050 |
| `js/sky/skyinfo.js` | Chữ cho từng mục tiêu: `TARGET_INFO[id] = { eye, fact, src, draw }` (thấy gì qua kính, sự thật, nguồn, phần nào là minh hoạ) |
| `js/sky/constellations.js` | Hình các chòm sao (sao J2000 và đường nối), dùng chung cho lớp phủ chòm sao, Thiên đồ, kính |
| `js/sky/telescope.js` | Kính trên đồi (mô hình 3D) và thị trường kính (Canvas2D): `INSTRUMENTS` (khúc xạ 90 mm, ống nhòm 10×50, phản xạ 200 mm), `viewsOf`, cách vẽ từng loại vật thể (`drawTarget`), lấy nét, seeing, ghi sổ quan sát (`record`) |
| `js/sky/orrery.js` | Mô hình Hệ Mặt Trời (cảnh three.js riêng), `openAt(jd, onClose)` |
| `js/observatory/observatory.js` | Đài thiên văn: thanh nơi/giờ, tab Bầu trời quan sát (biểu đồ toàn trời, lọc, biểu đồ độ cao), Kính, Sổ quan sát, Hệ Mặt Trời, Chòm sao trong không gian, Bài khám phá |
| `js/observatory/space3d.js` | Chòm sao ở khoảng cách đo được (`DIST`, có sai số khi nguồn ghi) |
| `js/observatory/lessons.js` | Sáu bài khám phá (ngày đêm, mùa, pha Mặt Trăng, nhật thực, nghịch hành, phối cảnh) |
| `js/atlas/data.js` | Dữ liệu Thiên đồ: các chòm để dệt (`WEAVES`), các tuyến thần thoại (`LINES`) với hồ sơ nguồn và các chương |
| `js/atlas/atlas.js` | Màn hình và ba cơ chế chơi (dệt, tìm đường, ghi nhớ), gợi ý ba mức, hoàn tác, lưu giữa chương |
| `js/atlas/art.js` | Bản khắc kiểu gốm hình đen (vẽ bằng canvas) |
| `js/atlas/workshop.js` | Xưởng thiên đồ: tác phẩm của người chơi, xuất/nhập, kiểm tra tệp |
| `js/sky/myths.js`, `js/sky/skybook.js` | Thẻ chương thần thoại và tab Bầu trời trong sổ tay |
| `js/app/skyplaces.js` | Mở/đóng hai nơi và cách thung lũng tạm dừng |

Lưu trữ (`js/core/store.js`): `atlas.*` (chế độ, chương đang dở `atlas.cur`, tác phẩm `atlas.works`),
`obs.*` (nơi, giờ, kính, seeing, kế hoạch, sổ `obs.log`), `sky.*` (đã thấy, chương đã chơi/đã đọc).
Thêm trường mới: khai báo trong schema ở đầu `core/store.js`.

## 3. Việc hay làm

**Thêm một mục tiêu quan sát**
1. `js/sky/astro.js`, mảng `TARGETS`: `{ id, vi, kind, group, ra (giờ, J2000), dec (độ), mag, size (phút cung) ... }`.
   `kind`: `moon | planet | double | quad | star | cluster | globular | nebula | galaxy`.
2. `js/sky/skyinfo.js`, `TARGET_INFO[id]`: `eye`, `fact`, `src` (nguồn thật, có đường dẫn), `draw` (phần minh hoạ).
3. Nếu là kiểu vật thể mới: cách vẽ trong `drawTarget` của `js/sky/telescope.js`.
4. Chạy `node tools/check.mjs sky` và `acts`, rồi nhìn qua kính với cả ba dụng cụ (xem mục 4).

**Thêm một chương thần thoại**
1. `js/atlas/data.js`, `LINES[...].chapters`: `{ cons, title, art, steps, tale, play, sky, obs }`.
   `steps` là các bước chơi: `{ kind: 'weave', cons }`, `{ kind: 'route', from, to, reach, shroud, stars }`,
   `{ kind: 'memory', rounds, noReplay }`.
2. Hồ sơ của tuyến (`file`): `follows` (theo nguồn nào), `variants` (các dị bản, không gộp),
   `game` (phần trò chơi sáng tạo), `sky` (thiên văn), `src` (nguồn có đường dẫn).
3. Quy tắc nội dung: chuyện kể phải theo nguồn cổ điển có ghi rõ (theoi.com có bản dịch); điều gì do
   trò chơi thêm phải nói là của trò chơi; không gọi nội dung sáng tạo là thần thoại gốc.

**Thêm một bài khám phá**: `js/observatory/lessons.js`, mảng `LESSONS` (câu hỏi, cách làm, giải thích)
và một nhánh vẽ trong `draw()`. Mọi số liệu tính ra phải nói cách tính; sơ đồ phải ghi là minh hoạ.

## 4. Kiểm tra và nhìn

```bash
node tools/check.mjs sky     # 23 kiểm tra: tách biệt, bản lưu cũ, ba cơ chế, thử thách, tiếp tục sau tải lại,
                             # nhập tệp, không bao giờ lặn/không bao giờ mọc/mặt trời nửa đêm/đêm địa cực, khoảng ngày, kính
node tools/check.mjs acts    # thiên văn so với sự kiện thật (trăng tròn, xung đối Sao Mộc, vành Sao Thổ...)
```

Trong trình duyệt với `?debug=1` (chỉ trên localhost): `__av.atlas`, `__av.obsv`, `__av.scope`,
`__av.orrery()`. Ví dụ mở Đài thiên văn ở mục M13: `__av.obsv.open('sky', 'm13')`.

Thay đổi về hình phải được nhìn: chụp bằng `tools/drive.mjs` với `gpu: true` (xem các ví dụ trong
`tools/check.mjs`), ghi mức chất lượng, nơi, ngày giờ trong pull request.

## 5. Độ chính xác: nói đúng mức

- Không phải lịch thiên văn: sai số cỡ phút cung; Sao Mộc, Sao Thổ tới khoảng 10′.
- Ngày ngoài 1950–2050 bị từ chối.
- Chân trời là chân trời hình học; núi không được tính (màn hình có ghi).
- Đừng ghi "chính xác tuyệt đối"; số nào lấy từ đâu thì ghi nguồn ở đó.
- Không thêm cách nhìn Mặt Trời qua kính.
