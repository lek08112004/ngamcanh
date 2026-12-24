# Kiến trúc

Aurora Vale là một trang tĩnh: HTML, CSS và ES module, không có bước build. Mọi hình ảnh và âm thanh
được tạo bằng mã. Trang chỉ dùng ba thư viện ngoài và một máy chủ (Supabase), và vẫn chạy đủ khi
không có mạng.

## Ràng buộc cứng

- **100% tĩnh**, không build, triển khai nguyên trạng. Máy chủ duy nhất là dự án Supabase của chủ trang.
  Không có nó trang vẫn chạy đầy đủ (lưu trên máy trước).
- **Không có file ảnh hay âm thanh.** Hình là GLSL, hình học thủ tục, vân vẽ trên canvas hoặc
  `DataTexture` tạo lúc tải trang. Âm thanh là Web Audio.
- **Thư viện ngoài** chỉ có ba thứ, đều đã được chủ dự án duyệt:
  - three.js 0.160.0, bản minified qua import map từ unpkg;
  - PeerJS từ esm.sh, chỉ tải khi người chơi bật "Đi cùng bạn";
  - supabase-js 2.45.4 từ esm.sh, chỉ tải khi cần đồng bộ hoặc gửi dòng hiệu năng.

  Muốn thêm thư viện nào khác: hỏi trước.
- **Chạy được trên máy yếu.** Mọi thứ mới phải hợp với ba mức `low / medium / high`
  (xem [`performance.md`](performance.md)) và có đường lui ở `low`.

## Định hướng sản phẩm

- Trải nghiệm chính là cắm trại và ngắm sao. Trò chơi riêng (Thuyền Mây) tách hẳn khỏi thung lũng.
- Ưu tiên độ chân thực của hoa, núi, nhà gỗ, lều và ánh sáng. Những thứ chủ dự án không chấp nhận:
  khối đa giác lộ mặt, màu phẳng, nhiễu hạt ("vỡ ảnh"). Hoa là chỗ bị soi kỹ nhất: dựng theo cấu tạo
  của cây thật và kiểm tra cận cảnh, không chỉ toàn cảnh.
- Có mạch truyện và việc để làm, giao diện đẹp. Không có thua, không có gì bị phạt hay mất đi.
- Nội dung thiên văn, cá, thần thoại phải có nguồn. Phần do trò chơi sáng tạo phải nói là sáng tạo.

## Thư mục

| Thư mục | Chứa | Quy tắc |
|---|---|---|
| `index.html` | Khung trang, import map, HUD, các hộp thoại | |
| `css/` | Mỗi phần giao diện một file, nạp theo số thứ tự | xem [`../css/README.md`](../css/README.md) |
| `js/boot.js` | Điểm vào: xem nhanh bản trên mây rồi nạp `main.js` | |
| `js/main.js` | Nối mọi phần, renderer, camera và đi bộ, sáng/đêm, vòng lặp khung hình | không thêm file nào khác vào `js/` |
| `js/core/` | Bản lưu, bản trên mây, IndexedDB, toạ độ, đồng hồ, phím, phòng chơi chung | không vẽ gì, không đụng DOM ngoài phần của mình |
| `js/world/` | Địa hình, cây cỏ, sông và cầu, bến câu, thời tiết, bóng vật di chuyển, lối lên đồi | chính thung lũng |
| `js/home/` | Trong nhà gỗ, ngồi/nằm/nghỉ, pha trà và trang trí, sách trên kệ, mạch truyện, kỷ niệm | đời sống ở trại |
| `js/animals/` | Bơ, Choco (thân, đầu óc, đồ dùng, bảng tên), người tuyết | |
| `js/fishing/` | Dữ liệu cá, mô hình, cần câu, thẻ câu, Bách thư cá | |
| `js/sky/` | Bầu trời tính toán, mục tiêu, kính, mô hình Hệ Mặt Trời, hình chòm sao, thần thoại | động cơ thiên văn |
| `js/cinema/` | Phim ngắn | nối với thung lũng qua `js/app/screening.js`, xem [`systems/cinema.md`](systems/cinema.md) |
| `js/voyage/` | Thuyền Mây | nơi riêng, tải khi mở, xem [`systems/voyage.md`](systems/voyage.md) |
| `js/observatory/` | Đài thiên văn | nơi riêng |
| `js/ui/` | Menu, tab sổ tay, kệ sách, tài khoản, album, sổ viết, bản đồ, bảng phím | hộp thoại và bảng |
| `js/audio/` | Bộ tổng hợp âm thanh và vĩ cầm | |
| `js/app/` | Các phần tách khỏi `main.js`, mỗi file một hàm `createX(ctx)` | chỉ `main.js` import các file này |
| `js/shaders/` | GLSL viết dưới dạng template string | |
| `supabase/` | Migration SQL, kiểm thử RLS, hướng dẫn cấu hình | xem [`../supabase/README.md`](../supabase/README.md) |
| `tests/` | Bộ kiểm thử trình duyệt, kiểm thử giao thức phòng, giả lập Supabase | không triển khai |
| `tools/` | Chụp ảnh, đo hiệu năng, kiểm tra cú pháp và bảo mật, trang thử nghiệm | không triển khai |
| `docs/` | Tài liệu | |

`node tools/syntax.mjs` báo lỗi nếu một import trỏ tới file không có hoặc xin một tên mà file đó không
export. Nhờ vậy, chuyển file mà sót import thì biết ngay, chưa cần mở trang.

## Ai làm gì

| Mảng | Module |
|---|---|
| Khởi động | `boot.js` (xem nhanh bản trên mây), `main.js` (nối mọi phần, vòng lặp khung hình) |
| Tách từ `main.js` | `app/party.js` (đi cùng bạn), `compass.js`, `skylabels.js`, `collision.js`, `stroll.js` (dạo vườn), `notes.js`, `skyplaces.js` (thung lũng nhường chỗ cho Thuyền Mây và Đài thiên văn), `quality.js` (mức chất lượng), `meteors.js` |
| Đồng hồ và thế giới | `core/seasons.js` (`WorldClock`), `world/weather.js`, `core/layout.js` (toạ độ), `world/world.js` (địa hình, suối, trại, lều) |
| Hình | `main.js` (renderer, chuỗi hậu kỳ), `shaders/*`, `world/flora.js`, `world/forest.js`, `world/world.js`, `home/cabinroom.js`, `world/movers.js` |
| Camera và di chuyển | `main.js` (đi bộ, chỗ ngồi, tư thế, lấy nét), `core/controls.js` (phím, tốc độ kéo, đảo trục) |
| Việc để làm | `home/dwelling.js`, `home/pastimes.js`, `fishing/*`, `world/fishcamp.js`, `sky/telescope.js`, `sky/orrery.js`, `home/library.js` + `ui/shelfui.js`, `world/trail.js` |
| Nhân vật | `animals/corgi.js`, `animals/sculpt.js` + `fur.js`, `animals/cat.js` + `catmind.js` + `catprops.js` + `nametag.js`, `animals/snowman.js` |
| Giao diện | `ui/menu.js` + `ui/menucontent.js`, `ui/journalnav.js`, `sky/skybook.js`, `ui/map.js`, `ui/album.js`, `ui/writing.js`, `ui/account.js`, `ui/controlsui.js`, `home/memories.js` |
| Âm thanh | `audio/audio.js` (master, bus thiên nhiên, bus nhạc), `audio/music.js` (vĩ cầm, bộ xếp câu nhạc) |
| Lưu giữ | `core/store.js` (bản lưu), `core/idb.js` (IndexedDB), `core/cloud.js` (bản trên Supabase, tài khoản) |
| Chơi chung | `core/net.js` (phòng WebRTC, giao thức v1) |
| Nơi riêng | `voyage/` (Thuyền Mây), `observatory/` (Đài thiên văn). Khi một nơi đang mở, vòng khung hình của thung lũng dừng ngay đầu |

`main.js` vẫn là file lớn nhất (khoảng 4200 dòng). Phần mới đều nằm trong module riêng và được nối
từ `main.js` qua một object ngữ cảnh nhỏ. Các phần cũ (camera, đi bộ, chỗ ngồi, giao diện đi cùng bạn)
đang được tách dần, mỗi lần tách chạy lại toàn bộ kiểm thử.

## Dữ liệu nằm ở đâu

| Dữ liệu | Nơi lưu | Có rời khỏi máy không |
|---|---|---|
| Tiến trình (hoa, cá, bầu trời, độ thân với Choco, ghi chú, nhật ký) | `core/store.js` → localStorage, một tài liệu JSON có lược đồ | bản trên mây (Supabase, dòng của mình, RLS) nếu bật; file sao lưu |
| Cài đặt của máy (chất lượng, phím, âm lượng, cỡ chữ, thời tiết) | `core/store.js`, các trường `DISPLAY` | không bao giờ |
| Phiên đăng nhập | `core/store.js`, `cloud.*` | không bao giờ xuất hay tải lên |
| Bản lưu cũ trước khi bị thay | IndexedDB `backups` (giữ năm bản) | chỉ khi tải về |
| Ảnh | IndexedDB `photos` | chỉ khi tải về hoặc xuất |
| Sổ viết | IndexedDB `writings` | chỉ khi tải về hoặc xuất |

Chi tiết: [`systems/data.md`](systems/data.md). Thư mục `private/` không bao giờ được commit hay triển khai.

## Quy ước

- Mỗi trạng thái có một nguồn duy nhất: đồng hồ (`WorldClock`), bản lưu (`store`), phím (`controls`),
  chỗ đang ngồi (`pastime.kind`), phiên bản trên máy chủ (`cloud.rev`).
- Chữ người dùng nhập (tên, chú thích, ghi chú, bài viết) chỉ được đặt bằng `textContent` hoặc vào ô
  nhập. Không bao giờ đọc như HTML.
- Mọi dữ liệu từ mạng đều được kiểm tra: phiên bản, kích thước, cấu trúc, số hữu hạn, khoảng giá trị, tốc độ.
- Lỗi được báo bằng tiếng Việt ở chỗ người chơi xử lý được. Không nuốt lỗi khi việc đó làm mất dữ liệu
  (lưu thất bại thì nói rõ và giữ nguyên chữ trên màn hình).
- Hộp thoại (bản đồ, album, sổ viết, xung đột bản lưu) giữ Tab bên trong, đóng bằng Esc, trả focus về
  chỗ cũ. Khi hộp thoại mở, thế giới không nhận phím.
- Vật mới trong nhà gỗ phải ở `ROOM_LAYER`. Vật mới đổ bóng phải nằm trong `SHADOW_BOXES`. Vật liệu mới
  nên có mặt trong cảnh ngay lúc tải để bước dựng sẵn shader với tới.
- Comment nói *làm gì* và *vì sao*, bằng tiếng Anh. Giao diện bằng tiếng Việt.
- Module mới tách từ `main.js` là một hàm `createX(ctx)`. Những gì nó cần từ thung lũng đi vào qua `ctx`,
  đọc lười (getter) nếu thứ đó được định nghĩa sau trong `main.js`.

## Thêm một việc để làm

1. Một module cho trạng thái và đồ vật của nó (`createX(ctx)`), không truy vấn DOM ngoài phần của mình.
2. Nếu phải ngồi hay nằm: một tư thế trong `home/dwelling.js` (mắt, hướng nhìn, giới hạn, chỗ đứng dậy)
   và một nhánh trong `homeDo`. Nút hành động và `#poseBar` tự nhận.
3. Nếu cần lưu: một trường trong lược đồ của `core/store.js`, hoặc IndexedDB nếu dữ liệu lớn hay chỉ thuộc máy này.
4. Một mục trong menu (`ui/menucontent.js`: thẻ và mục tìm kiếm) và một dòng trong hướng dẫn chơi.
5. Một bộ kiểm thử trong `tests/e2e/` làm việc đó như người chơi, huỷ ở từng bước và kiểm tra console.

## Những quyết định nên biết

- **Đăng nhập bằng mã gửi qua email, không bằng đường link** (`signInWithOtp` + `verifyOtp({ type: 'email' })`):
  người chơi ở yên trên trang, không có URL chuyển hướng để cấu hình sai. Khách vẫn là người dùng ẩn danh.
- **Phiên bản trên máy chủ, không dựa vào đồng hồ máy**: `put_save(doc, rev)` chỉ ghi khi đúng phiên bản
  thấy lần cuối. Xung đột được đưa cho người chơi chọn, bản không giữ được cất vào bản sao lưu.
- **Vĩ cầm là âm tổng hợp**, ghi rõ như vậy, không bật mặc định.
- **Phòng là hình sao quanh chủ phòng**, tối đa tám người. Chủ phòng quyết giờ, sắc trời và thời tiết.
  Không chuyển chủ phòng: chủ rời đi thì phòng đóng và trang nói rõ.
- **Thời tiết là một trạng thái** (`world/weather.js`) được ánh sáng, sương, trời, mưa, tuyết, âm thanh và
  shader đọc. Trong phòng chỉ có kiểu thời tiết của chủ phòng được gửi đi. Thời tiết không bao giờ gây hại,
  và "Luôn quang đãng" tắt nó đi.
