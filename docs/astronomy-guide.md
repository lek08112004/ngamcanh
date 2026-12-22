# Hướng dẫn làm phần thiên văn

Dành cho người làm Thiên đồ (trò chơi sao), Đài thiên văn, kính thiên văn và mô hình Hệ Mặt Trời. Phương
pháp, nguồn và phạm vi chính xác: [`systems/sky.md`](systems/sky.md). Quy trình nhánh và kiểm tra:
[`../CONTRIBUTING.md`](../CONTRIBUTING.md).

## 1. Quy tắc quan trọng nhất: tách khỏi thung lũng

Thiên đồ và Đài thiên văn là hai "nơi riêng". Khi một trong hai đang mở:

- vòng khung hình của thung lũng (`frame()` trong `js/main.js`) dừng ngay đầu, không chạy, không vẽ;
- khi đóng, đồng hồ khung hình được đọc lại, nên thung lũng không chạy bù;
- phím chỉ đi tới nơi đang mở, và nhạc thung lũng nhỏ lại.

Cả hai **không bao giờ** được đổi giờ, mùa, thời tiết, lửa hay bầu trời của thung lũng. Phần nối giữa hai
bên nằm trong [`js/app/skyplaces.js`](../js/app/skyplaces.js).

`node tests/run.mjs sky` chơi khoảng 25 giây rồi so giờ, mùa, thời tiết và mức lửa. Nếu bạn vô tình đụng
vào thung lũng, nó sẽ báo.

Có hai bầu trời khác nhau:

- Bầu trời *của thung lũng* (`js/shaders/sky.js`, `js/sky/game.js`) là phong cảnh. Các chòm được sắp cho
  đẹp, không đúng vị trí thật.
- Bầu trời *tính toán* (`js/sky/astro.js`) mới dùng cho kính và Đài thiên văn.

## 2. Bản đồ mã

| File | Làm gì |
|---|---|
| `js/sky/astro.js` | Phần tính toán (xem danh sách dưới bảng) |
| `js/sky/skyinfo.js` | Chữ cho từng mục tiêu: `TARGET_INFO[id] = { eye, fact, src, draw }` (qua kính thấy gì, sự thật, nguồn, phần nào là minh hoạ) |
| `js/sky/constellations.js` | Hình các chòm sao (sao J2000 và đường nối), dùng chung cho lớp phủ chòm sao, Thiên đồ và kính |
| `js/sky/telescope.js` | Kính trên đồi (3D) và thị trường kính (Canvas2D): `INSTRUMENTS`, `viewsOf`, cách vẽ từng loại vật thể (`drawTarget`), lấy nét, seeing, ghi sổ quan sát (`record`) |
| `js/sky/orrery.js` | Mô hình Hệ Mặt Trời (cảnh three.js riêng), `openAt(jd, onClose)` |
| `js/observatory/observatory.js` | Đài thiên văn: thanh nơi/giờ, bầu trời quan sát, kính, sổ quan sát, Hệ Mặt Trời, chòm sao trong không gian, bài khám phá |
| `js/observatory/space3d.js` | Chòm sao ở khoảng cách đo được (`DIST`, có sai số khi nguồn ghi) |
| `js/observatory/lessons.js` | Sáu bài khám phá |
| `js/atlas/data.js` | Dữ liệu Thiên đồ: các chòm để dệt (`WEAVES`), các tuyến thần thoại (`LINES`) cùng hồ sơ nguồn và các chương |
| `js/atlas/atlas.js` | Các màn hình và ba cơ chế chơi, gợi ý ba mức, hoàn tác, lưu giữa chương |
| `js/atlas/art.js` | Bản khắc kiểu gốm hình đen (canvas) |
| `js/atlas/workshop.js` | Xưởng thiên đồ: tác phẩm của người chơi, xuất/nhập, kiểm tra tệp |
| `js/sky/myths.js`, `js/sky/skybook.js` | Thẻ chương thần thoại và tab Bầu trời trong sổ tay |
| `js/app/skyplaces.js` | Mở/đóng hai nơi và cách thung lũng tạm dừng |
| `css/14-atlas.css`, `css/15-observatory.css` | Giao diện của Thiên đồ và Đài thiên văn |

`js/sky/astro.js` có:

- GMST, Mặt Trời và Mặt Trăng, hành tinh (Standish);
- tuế sai (`precess`), khúc xạ (`refraction`), `horizon`, `locateAt`;
- `nightOf`, `calendar`, `planetPhase`;
- 25 mục tiêu (`TARGETS`), nơi quan sát mẫu (`PLACES`), khoảng ngày 1950–2050.

**Lưu trữ** (`js/core/store.js`):

- `atlas.*`: chế độ, chương đang dở `atlas.cur`, tác phẩm `atlas.works`;
- `obs.*`: nơi, giờ, kính, seeing, kế hoạch, sổ `obs.log`;
- `sky.*`: đã thấy, chương đã chơi, chương đã đọc.

Muốn thêm trường mới thì khai báo trong lược đồ ở đầu `core/store.js`.

## 3. Việc hay làm

**Thêm một mục tiêu quan sát**

1. Trong `js/sky/astro.js`, thêm vào mảng `TARGETS`:
   `{ id, vi, kind, group, ra (giờ, J2000), dec (độ), mag, size (phút cung) ... }`.
   `kind` là một trong `moon | planet | double | quad | star | cluster | globular | nebula | galaxy`.
2. Trong `js/sky/skyinfo.js`, thêm `TARGET_INFO[id]`: `eye`, `fact`, `src` (nguồn thật, có đường dẫn),
   `draw` (phần minh hoạ).
3. Nếu là kiểu vật thể mới, thêm cách vẽ vào `drawTarget` của `js/sky/telescope.js`.
4. Chạy `node tests/run.mjs sky` và `acts`, rồi nhìn qua kính với cả ba dụng cụ (xem mục 4).

**Thêm một chương thần thoại**

1. Trong `js/atlas/data.js`, thêm vào `LINES[...].chapters`: `{ cons, title, art, steps, tale, play, sky, obs }`.
   `steps` là các bước chơi:
   - `{ kind: 'weave', cons }`;
   - `{ kind: 'route', from, to, reach, shroud, stars }`;
   - `{ kind: 'memory', rounds, noReplay }`.
2. Hồ sơ của tuyến (`file`) gồm:
   - `follows`: theo nguồn nào;
   - `variants`: các dị bản, không gộp;
   - `game`: phần trò chơi sáng tạo;
   - `sky`: thiên văn;
   - `src`: nguồn, có đường dẫn.
3. Quy tắc nội dung:
   - chuyện kể phải theo nguồn cổ điển có ghi rõ (theoi.com có bản dịch);
   - điều gì trò chơi thêm vào phải nói là của trò chơi;
   - không gọi nội dung sáng tạo là thần thoại gốc.

**Thêm một bài khám phá**

Thêm vào mảng `LESSONS` trong `js/observatory/lessons.js` (câu hỏi, cách làm, giải thích), và một nhánh
vẽ trong `draw()`. Số liệu tính ra phải nói cách tính. Sơ đồ phải ghi là minh hoạ.

## 4. Kiểm tra và nhìn

```bash
node tests/run.mjs sky     # 23 trường hợp: tách biệt, bản lưu cũ, ba cơ chế, thử thách, tiếp tục sau tải lại,
                           # nhập tệp, trời địa cực, khoảng ngày, kính
node tests/run.mjs acts    # thiên văn so với sự kiện thật (trăng tròn, xung đối Sao Mộc, vành Sao Thổ...)
```

Trong trình duyệt, với `?debug=1` (chỉ trên localhost), có `__av.atlas`, `__av.obsv`, `__av.scope` và
`__av.orrery()`. Ví dụ, mở Đài thiên văn ở mục M13: `__av.obsv.open('sky', 'm13')`.

Thay đổi về hình thì phải nhìn tận mắt: chụp bằng `tools/lib/browser.mjs` với `gpu: true` (xem các ví dụ
trong `tests/e2e/`). Trong pull request, ghi mức chất lượng, nơi quan sát và ngày giờ.

## 5. Độ chính xác: nói đúng mức

- Đây không phải lịch thiên văn. Sai số cỡ phút cung; Sao Mộc và Sao Thổ tới khoảng 10′.
- Ngày ngoài khoảng 1950–2050 bị từ chối.
- Chân trời là chân trời hình học. Núi không được tính, và màn hình có ghi điều đó.
- Đừng viết "chính xác tuyệt đối". Số nào lấy từ đâu thì ghi nguồn ngay ở đó.
- Không thêm cách nhìn Mặt Trời qua kính.
