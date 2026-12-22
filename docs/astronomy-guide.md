# Hướng dẫn làm phần thiên văn

Dành cho người làm Đài thiên văn, kính thiên văn, mô hình Hệ Mặt Trời và thần thoại trong Sổ tay. Trò chơi
Thuyền Mây có tài liệu riêng: [`systems/voyage.md`](systems/voyage.md). Phương pháp, nguồn và phạm vi chính xác: [`systems/sky.md`](systems/sky.md). Quy trình nhánh và kiểm tra:
[`../CONTRIBUTING.md`](../CONTRIBUTING.md).

## 1. Quy tắc quan trọng nhất: tách khỏi thung lũng

Đài thiên văn và Thuyền Mây là hai "nơi riêng". Khi một trong hai đang mở:

- vòng khung hình của thung lũng (`frame()` trong `js/main.js`) dừng ngay đầu, không chạy, không vẽ;
- khi đóng, đồng hồ khung hình được đọc lại, nên thung lũng không chạy bù;
- phím chỉ đi tới nơi đang mở, và nhạc thung lũng nhỏ lại.

Cả hai **không bao giờ** được đổi giờ, mùa, thời tiết, lửa hay bầu trời của thung lũng. Phần nối giữa hai
bên nằm trong [`js/app/skyplaces.js`](../js/app/skyplaces.js).

`node tests/run.mjs sky` và `voyage` so giờ, mùa và thời tiết trước và sau. Nếu bạn vô tình đụng vào thung lũng,
chúng sẽ báo.

Có hai bầu trời khác nhau:

- Bầu trời *của thung lũng* (`js/shaders/sky.js`, `js/sky/figures.js`) là phong cảnh. Các chòm được sắp cho
  đẹp, không đúng vị trí thật.
- Bầu trời *tính toán* (`js/sky/astro.js`) mới dùng cho kính và Đài thiên văn.

## 2. Bản đồ mã

| File | Làm gì |
|---|---|
| `js/sky/astro.js` | Phần tính toán (xem danh sách dưới bảng) |
| `js/sky/skyinfo.js` | Chữ cho từng mục tiêu: `TARGET_INFO[id] = { eye, fact, src, draw }` (qua kính thấy gì, sự thật, nguồn, phần nào là minh hoạ) |
| `js/sky/constellations.js` | Hình các chòm sao (sao J2000 và đường nối), dùng chung cho lớp phủ chòm sao, bản khắc, hình thêu trên buồm và kính |
| `js/sky/telescope.js` | Kính trên đồi (3D) và thị trường kính (Canvas2D): `INSTRUMENTS`, `viewsOf`, cách vẽ từng loại vật thể (`drawTarget`), lấy nét, seeing, ghi sổ quan sát (`record`) |
| `js/sky/orrery.js` | Mô hình Hệ Mặt Trời (cảnh three.js riêng), `openAt(jd, onClose)` |
| `js/observatory/observatory.js` | Đài thiên văn: thanh nơi/giờ, bầu trời quan sát, kính, sổ quan sát, Hệ Mặt Trời, chòm sao trong không gian, bài khám phá |
| `js/observatory/space3d.js` | Chòm sao ở khoảng cách đo được (`DIST`, có sai số khi nguồn ghi) |
| `js/observatory/lessons.js` | Sáu bài khám phá |
| `js/sky/myths.js` | Ba tuyến thần thoại (`MYTH_LINES`): chuyện kể, bầu trời thật, nguồn |
| `js/sky/skybook.js` | Tab Bầu trời trong Sổ tay: sổ quan sát và các chương thần thoại |
| `js/sky/plates.js` | Bản khắc của từng chương (canvas) |
| `js/app/skyplaces.js` | Mở/đóng hai nơi và cách thung lũng tạm dừng |
| `css/09-sky-tools.css`, `css/15-observatory.css` | Giao diện của kính, tab Bầu trời và Đài thiên văn |

`js/sky/astro.js` có:

- GMST, Mặt Trời và Mặt Trăng, hành tinh (Standish);
- tuế sai (`precess`), khúc xạ (`refraction`), `horizon`, `locateAt`;
- `nightOf`, `calendar`, `planetPhase`;
- 25 mục tiêu (`TARGETS`), nơi quan sát mẫu (`PLACES`), khoảng ngày 1950–2050.

**Lưu trữ** (`js/core/store.js`):

- `obs.*`: nơi, giờ, kính, seeing, kế hoạch, sổ `obs.log`;
- `sky.*`: đã thấy, chương đã đọc.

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

1. Trong `js/sky/myths.js`, thêm vào `chapters` của tuyến: `{ cons, title, emblem, lead, tale, sky, skysrc, obs }`.
   `cons` là id chòm sao, `emblem` là tên cảnh vẽ trong `plates.js`, `obs` là các mục tiêu quan sát liên quan.
2. Tuyến mới có thêm `lead`, `variant` (theo bản nào, các bản khác nói gì), `ending` và `src` (nguồn, có đường dẫn).
3. Quy tắc nội dung:
   - chuyện kể phải theo nguồn cổ điển có ghi rõ (theoi.com có bản dịch);
   - điều gì trang thêm vào phải nói là của trang;
   - không gọi nội dung sáng tạo là thần thoại gốc.

**Thêm một bài khám phá**

Thêm vào mảng `LESSONS` trong `js/observatory/lessons.js` (câu hỏi, cách làm, giải thích), và một nhánh
vẽ trong `draw()`. Số liệu tính ra phải nói cách tính. Sơ đồ phải ghi là minh hoạ.

## 4. Kiểm tra và nhìn

```bash
node tests/run.mjs sky     # tách biệt, trời địa cực, khoảng ngày, kính mở từ Đài
node tests/run.mjs acts    # thiên văn so với sự kiện thật (trăng tròn, xung đối Sao Mộc, vành Sao Thổ...)
```

Trong trình duyệt, với `?debug=1` (chỉ trên localhost), có `__av.obsv`, `__av.scope` và
`__av.orrery()`. Ví dụ, mở Đài thiên văn ở mục M13: `__av.obsv.open('sky', 'm13')`.

Thay đổi về hình thì phải nhìn tận mắt: chụp bằng `tools/lib/browser.mjs` với `gpu: true` (xem các ví dụ
trong `tests/e2e/`). Trong pull request, ghi mức chất lượng, nơi quan sát và ngày giờ.

## 5. Độ chính xác: nói đúng mức

- Đây không phải lịch thiên văn. Sai số cỡ phút cung; Sao Mộc và Sao Thổ tới khoảng 10′.
- Ngày ngoài khoảng 1950–2050 bị từ chối.
- Chân trời là chân trời hình học. Núi không được tính, và màn hình có ghi điều đó.
- Đừng viết "chính xác tuyệt đối". Số nào lấy từ đâu thì ghi nguồn ngay ở đó.
- Không thêm cách nhìn Mặt Trời qua kính.
