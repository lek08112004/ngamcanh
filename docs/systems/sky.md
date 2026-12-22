# Bầu trời, kính, Thiên đồ và Đài thiên văn

Hướng dẫn cho người làm phần này: [`../astronomy-guide.md`](../astronomy-guide.md).

## Hai bầu trời

| | Bầu trời của thung lũng | Bầu trời tính toán |
|---|---|---|
| Mã | `shaders/sky.js`, `milkyway.js`, `aurora.js`, `sky/game.js`, `app/skylabels.js` | `sky/astro.js` |
| Là gì | Phong cảnh: sao ngẫu nhiên, các chòm được sắp cho vừa khung nhìn | Vị trí thật cho một nơi và một lúc |
| Dùng cho | Nền thung lũng, lớp hình chòm sao (C), "nhận ra chòm sao" trong mạch truyện | Kính, sổ quan sát, mô hình Hệ Mặt Trời, Đài thiên văn |

Hình dạng từng chòm đúng theo xích kinh/xích vĩ (`sky/constellations.js`, sao J2000 và đường nối), nhưng
vị trí giữa các chòm trên trời thung lũng là sắp đặt.

## Bầu trời tính toán (`astro.js`)

- Người quan sát mặc định ở 68,4°B 23,6°Đ. Mỗi mùa có một đêm (`SKY_NIGHTS`: 20/3/2026, 24/8/2026,
  25/10/2026, 16/1/2027); giờ của đồng hồ thung lũng được coi là giờ địa phương.
- **Phương pháp**:
  - GMST (IAU 1982);
  - Mặt Trời và Mặt Trăng theo công thức độ chính xác thấp của Astronomical Almanac (khoảng 0,01° và 0,3°);
  - hành tinh theo Standish (JPL), bảng 1;
  - vệ tinh Sao Mộc theo Meeus chương 44 (chỉ toạ độ x);
  - độ nghiêng vành Sao Thổ theo Meeus chương 45;
  - tuế sai theo Meeus chương 21 (`precess`), khúc xạ theo Saemundsson (`refraction`);
  - Mặt Trăng tính toạ độ tâm trạm (topocentric) theo độ cao.
- Ngày hỗ trợ: 1950–2050. Ngày ngoài khoảng bị từ chối, không ngoại suy.
- `nightOf` lấy mẫu mỗi 10 phút từ trưa tới trưa. Trạng thái là mọc/lặn, luôn trên trời, hoặc không bao
  giờ mọc, kèm giờ tối nhất.
- Chân trời là chân trời hình học; núi không được tính, màn hình nào cũng ghi vậy.
- Không phải lịch thiên văn. Sai số cỡ phút cung với hành tinh trong, tới khoảng 10′ với Sao Mộc và Sao Thổ.
- **Đã đối chiếu** (`tests/run.mjs acts`):
  - trăng tròn và trăng non ngày 3 và 18/1/2026;
  - Sao Mộc xung đối 10/1/2026;
  - vành Sao Thổ nằm ngang 23/3/2025;
  - Antares không bao giờ mọc ở 68,4°B.

### 25 mục tiêu

- Mặt Trăng.
- Hành tinh: Sao Kim, Sao Hoả, Sao Mộc (bốn vệ tinh Galileo), Sao Thổ, Sao Thiên Vương.
- Sao: Vega; sao đôi Albireo, Mizar–Alcor, Polaris và bạn đồng hành, ε Lyrae.
- Cụm sao mở: Tua Rua, Cụm sao đôi Perseus, M44.
- Cụm sao cầu: M13, M3.
- Tinh vân: M42, M57, M27, M1.
- Thiên hà: M31, M33, M81, M82, M51.

Mỗi mục có vị trí, kích thước và cấp sao kèm nguồn (infobox Wikipedia), những gì một kính nhỏ cho thấy, và
những gì là minh hoạ: sao nền, thành viên cụm, hình tinh vân, hướng thiên hà khi nguồn không ghi góc vị trí.
Chữ nằm trong `sky/skyinfo.js`.

## Kính thiên văn (`telescope.js`)

- Mô hình 3D đặt trên đồi phía nam (`SCOPE` ở (−2, 104)). Thị trường là Canvas2D toàn màn hình (`.scope`).
  Khi kính mở, thung lũng không được vẽ và đồng hồ bị giữ.
- **Ba dụng cụ** (`INSTRUMENTS`), mỗi cái một mục đích chứ không phải hơn kém nhau:
  - khúc xạ 90 mm f/10, có kính tìm 6×30 và thị kính 25/10/6 mm;
  - ống nhòm 10×50;
  - phản xạ 200 mm f/6.
- **Công thức**:
  - độ phóng đại F/f;
  - thị trường thật 52°/độ phóng đại;
  - sao mờ nhất khoảng 2 + 5·log10(D) dưới trời tối;
  - giới hạn phân giải 116/D″ (Dawes), không bao giờ tốt hơn seeing (0,8–4″, người chơi chỉnh);
  - trời sáng (chạng vạng, trăng) nâng nền và che vật mờ.
- **Cách vẽ**:
  - Một điểm ảnh màn hình ứng với vài phút cung của thị trường biểu kiến. Vì vậy cặp sao mà dụng cụ tách
    được thì được vẽ cách nhau ít nhất 7 px, và dòng dưới khung nói rõ điều đó.
  - Hành tinh chỉ là một chấm thì có quầng chói.
  - Sao Kim và Sao Thuỷ có pha theo hình học nhật tâm.
  - Mặt Trăng có biển và các miệng hố có tên đặt theo toạ độ trên Mặt Trăng, chiếu sáng theo góc pha.
- **Hai chế độ**: Hỗ trợ (tự quay và lấy nét) và Tự ngắm (giữ độ lệch nét riêng cho mỗi thị kính).
- Ảnh đứng thẳng, không lật gương. "Minh hoạ tăng cường" mới thêm màu cho tinh vân và có ghi nhãn.
- **Ghi nhận quan sát**: `sky.obs`, `sky.first`, nhật ký `o:<id>`, mỗi mục một lần. Điều kiện:
  - giữ ở giữa khung 2 giây, nét, trên 2° độ cao;
  - đủ tối: Mặt Trời dưới −6°, hoặc dưới −0,8° với Mặt Trăng và hành tinh.

  Chế độ tăng cường được ghi riêng (`enh`) và không bao giờ tính là đã thấy bằng mắt.
- **Không có cách nào nhìn Mặt Trời.**

## Mô hình Hệ Mặt Trời (`orrery.js`)

- Cảnh và camera riêng, vẽ bằng renderer của trang thay cho thung lũng.
- Ngày riêng: bắt đầu ở đêm của mùa, chạy 1 ngày/giây, chỉnh được ±1 năm/giây. Đồng hồ thung lũng bị giữ.
- Hai cách xem:
  - "Dễ quan sát": cỡ phóng to, khoảng cách nén, đều có ghi;
  - "Tỷ lệ thực": 1 AU = 100 đơn vị.
- Trục Trái Đất cố định hướng về thiên cực. Dòng thông tin cho vĩ độ điểm dưới Mặt Trời và cho biết ở
  68,4°B Mặt Trời có lặn không. Bề mặt Trái Đất là minh hoạ, có ghi.
- `openAt(jd, onClose)` mở ở một thời điểm cho trước.

## Thiên đồ (`js/atlas/`) và Đài thiên văn (`js/observatory/`)

Đây là hai **nơi riêng**. Không nơi nào đổi trời, đồng hồ, mùa, thời tiết hay lửa của thung lũng.

| | Thung lũng | Thiên đồ | Đài thiên văn |
|---|---|---|---|
| Vẽ bằng | Cảnh WebGL | Canvas 2D riêng | DOM và canvas 2D; kính (2D) và mô hình (cảnh riêng) |
| Thời gian | `WorldClock` | Không có | Thời điểm mô phỏng riêng (`obs.jd`), nơi và dụng cụ (`obs.*`) |
| Lưu ở | `settings`, `story`, … | `atlas.*`; chương đã chơi `sky.myth`, đã đọc `sky.read` | `obs.*`; quan sát bằng mắt `sky.obs` |
| Ghi vào thung lũng | | Một dòng nhật ký mỗi chương đã chơi (`y:<tuyến><n>`) | Một dòng mỗi lần quan sát đầu (`o:<id>`) |

- Khi `atlas.active || obsv.active`, `frame()` trong `main.js` dừng ngay sau khi đọc dt. Đồng hồ, thời
  tiết, lửa, con vật và việc vẽ đều không chạy. Khi đóng, `leavePlace()` đọc lại đồng hồ khung nên không
  có gì chạy bù. Phần nối nằm trong `js/app/skyplaces.js`.
- Phím chỉ đi tới nơi đang mở. Nhạc thung lũng nhỏ lại. Âm báo của Thiên đồ đi bus riêng (`audio.gameCue`,
  mức `atlas.vol`).
- Mở nơi này thì đóng nơi kia, menu, sổ tay, kính và mô hình. Getter là `.active`. Một object có cả
  `get open()` lẫn `open()` từng làm mất getter, khiến thung lũng tưởng trò chơi luôn mở.
- Trò dệt sao cũ trên trời thung lũng (chế độ `play`) không bao giờ được vào nữa. Phím M, nút ở màn chào,
  `?auto=play` và menu đều mở Thiên đồ. Bản lưu cũ được giữ: `game.woven` tính là đã dệt, các chương trong
  `sky.myth` vẫn là đã chơi.

### Thiên đồ

- Bản đồ sao 2D phép chiếu gnomonic, phía đông ở bên trái. Sao J2000; sao nền giả có ghi là minh hoạ.
- **Ba cơ chế chơi**:
  - *dệt*: chọn hai sao; có sợi chỉ nếu chúng được nối;
  - *tìm đường* (`routeGraph`): BFS trong tầm `reach` độ, sao bị che không đi qua được; thử thách cho tối
    đa ngắn nhất + 1 bước; chương Algol dùng tầm 12,5°;
  - *ghi nhớ* (`memorySeq`, có hạt giống): chuỗi trên năm sao của Lyra, hiện bằng chữ Hy Lạp, ánh sáng và
    một nốt nhạc, không bao giờ chỉ bằng âm thanh. Thử thách ở chương Orpheus 2: không phát lại.
- Hai chế độ: Thư giãn (không đồng hồ, không đếm) và Thử thách (luật công bằng, không mất gì).
- Mỗi bước có gợi ý ba mức, hoàn tác và làm lại. Bước đang dở được lưu (`atlas.cur`, JSON, 1200 ký tự).
- Chương sau mở khi chương trước đã chơi. Chuyện kể đọc được ngay từ đầu.
- **Bản khắc** (`art.js`): đĩa đất nung, hình đen kiểu gốm (`drawEmblem` của skybook với một bảng màu, thêm
  đàn lia, con rùa, người ngoảnh lại, đàn lia giữa các sao), viền meander đồng.
- **Xưởng** (`workshop.js`):
  - giới hạn 20 tác phẩm, 40 sao, 60 đường, tên 40 ký tự, chuyện 500 ký tự, chữ thuần;
  - `importWorks` kiểm tra tệp nhập.
- Tiêu đề dùng phông "Noto Serif", "Times New Roman"; Georgia không có dấu tiếng Việt.

### Các tuyến thần thoại và nguồn (đọc trên theoi.com hoặc Wikipedia, 11/2026)

- **Perseus và Andromeda** (5 chương):
  - theo Apollodorus, *Library* 2.4.3 (bản Frazer), so với Ovid, *Metamorphoses* 4.663–5.249, và Hyginus,
    *De Astronomia* 2.9–2.12 cho các hình;
  - dị bản được nêu: con quái chết thế nào (bằng gươm ở Ovid, hoá đá ở nguồn khác);
  - chương tìm đường (Algol tới Alpheratz) là phần phỏng theo của trò chơi.
- **Orion và Bọ Cạp** (2 chương):
  - theo Hyginus 2.26 và 2.34 (Đất sai con bọ cạp);
  - dị bản nêu riêng, không gộp: Ovid, *Fasti* 5.493–544 (Orion chết khi che cho Leto); Aratus,
    *Phaenomena* 634–646 (Artemis sai bọ cạp).
- **Orpheus và cây đàn lia** (3 chương):
  - Cây đàn: *Homeric Hymn to Hermes* (bản Evelyn-White).
  - Xuống âm phủ: Apollodorus 1.3.2 (không ngoảnh lại "cho tới khi về tới nhà") và Ovid, *Metamorphoses*
    10 ("nếu chàng đưa mắt nhìn nàng"). Cả hai được nêu như hai bản khác nhau.
  - Cái chết: Ovid, *Metamorphoses* 11; Apollodorus nói là các Maenad, chôn ở Pieria.
  - Đàn lia lên trời: theo trang Wikipedia *Lyra*, trang này dẫn Ridpath, *Star Tales*. **Chưa đối chiếu
    với văn bản gốc**; trò chơi có nói. Hyginus 2.7 và Eratosthenes, *Catasterismi* 24 chưa đọc được
    (trang lỗi).
  - Cơ chế ghi nhớ và luật "không ngoảnh lại" ở chế độ thử thách là của trò chơi, có ghi.
- Chưa làm: Ariadne và Corona Borealis, chuyến đi Argonaut.

Thẻ chương (`sky/myths.js`, `sky/skybook.js`) có hai tab, Chuyện kể và Bầu trời thật. Chuyện kể ghi nguồn
cổ điển; sự thật thiên văn ghi trang Wikipedia.

### Đài thiên văn

- Thanh nơi/giờ:
  - nơi mẫu (`PLACES`) hoặc toạ độ nhập tay;
  - chênh lệch UTC cố định (không có giờ mùa hè), không định vị;
  - ngày giờ trong 1950–2050.
- **Tab Bầu trời quan sát**: biểu đồ toàn trời, danh sách 25 mục tiêu có bộ lọc, độ cao lúc này, giờ tốt
  nhất trong đêm, biểu đồ độ cao, lý do chưa thấy.
- **Kính**: `enterSim({ jd, obs, equip, target, onExit })`.
- **Sổ quan sát**: `obs.log`, mỗi dòng `'id|utcISO|lat,lon|dụng cụ|thị kính|chế độ|ghi chú'`.
- **Hệ Mặt Trời**: mở mô hình ở thời điểm của Đài.
- **Chòm sao trong không gian** (`space3d.js`): Orion, Bắc Đẩu, Cassiopeia và Lyra ở khoảng cách đo được.
  Sao có số đo kèm sai số (Betelgeuse, Alnitak, Alnilam, Mintaka, γ Cas, Vega) được vẽ thanh sai số. Thang
  log có ghi nhãn khi bật.
- **Sáu bài khám phá** (`lessons.js`): ngày và đêm; mùa; pha Mặt Trăng; vì sao không phải trăng non nào
  cũng có nhật thực (chỉ hình học); chuyển động nghịch hành (quỹ đạo tròn, tỉ lệ chu kỳ và bán kính thật);
  phối cảnh (mở chế độ 3D).

## Lưu trữ

- `sky`: `{ obs, first, myth, read, scope, weave }`.
- `atlas`: `{ mode, sound, vol, intro, done, cur, works }`.
- `obs`: `{ place, lat, lon, tz, jd, equip, seeing, plan, log }`.

Bản lưu cũ nạp được với các trường này rỗng.

## Kiểm tra

- `node tests/run.mjs sky` có 23 trường hợp:
  - tách biệt: khoảng 25 giây chơi rồi so giờ, mùa, thời tiết, mức lửa;
  - bản lưu cũ, ba cơ chế, luật thử thách, tiếp tục sau tải lại, phím, nhập tệp;
  - luôn trên trời, không bao giờ mọc, mặt trời nửa đêm, đêm địa cực;
  - khoảng ngày, kính đi và về, sổ tăng cường.
- `node tests/run.mjs acts` đối chiếu thiên văn với sự kiện thật.
