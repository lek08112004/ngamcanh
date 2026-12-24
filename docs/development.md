# Phát triển

Cách chạy, kiểm thử, các công cụ và những chỗ hay vấp. Quy trình nhánh và pull request nằm ở
[`../CONTRIBUTING.md`](../CONTRIBUTING.md).

## Chuẩn bị

- Node.js 22 trở lên, Git, Google Chrome.
- `npm ci` chỉ cài công cụ phát triển (ESLint). Bản thân trang không có dependency nào.

```bash
npm run serve          # node tools/serve.mjs: http://127.0.0.1:8765
```

Mở <http://127.0.0.1:8765/>. ES module không chạy qua `file://`. Trình duyệt giữ module rất lâu:
sau khi sửa, bấm **Ctrl+F5**.

## Kiểm tra nhanh (không cần trình duyệt; CI chạy đúng các lệnh này)

```bash
npm run guard          # không lộ private/, khoá bí mật, file media; GitHub Action được ghim SHA
npm run syntax         # mọi module parse được, mọi import trỏ đúng file và đúng tên, chỉ store.js đụng localStorage;
                       # số module trên #loader và danh sách PRECACHE của sw.js khớp với thư mục
npm run lint           # ESLint: tên chưa khai báo, mã không tới được, eval
npm run test:net       # giao thức phòng "Đi cùng bạn" trong Node, với PeerJS giả
```

## Kiểm thử trình duyệt

Chạy máy chủ ở cổng 8765, rồi:

```bash
node tests/run.mjs <bộ>          # hoặc: npm test -- <bộ>
BASE=http://127.0.0.1:8767 node tests/run.mjs walk   # chạy với một bản khác của cây mã
```

| Bộ | Kiểm tra |
|---|---|
| `walk` | Bấm phím thật: đi, lách ngang, chạy, vướng tảng đá |
| `story` | Các trang của "Một ngày ở trại" lật khi làm đúng việc; Bấc và Mầm |
| `cat` | Choco: bảng tên hiện/ẩn, phản ứng, từ chối, giới hạn độ thân, lưu trữ, cửa nhà |
| `world` | Bản lưu, pha trà, ghế bập bênh, trang trí, góc ngắm, thang chất lượng, dựng sẵn shader, mất WebGL |
| `fishing` | Ba kiểu mồi, câu băng, giữ cá và giỏ cá, nướng ở lửa trại, băng tan giữa chừng |
| `acts` | Dữ liệu cá, thiên văn so với sự kiện thật, các trạng thái câu cá, kính, mô hình, thần thoại |
| `menu` | Mọi nút cũ nằm trong menu và chạy, thế giới không nhận phím, focus, Tab, tìm kiếm |
| `home` | Nhà gỗ và lều: việc được gợi ý ở đâu, nằm đọc, một dấu trang, pha trà từng bước, ghi chú, nghỉ |
| `account` | Tài khoản và bản trên mây với Supabase giả: xung đột, đăng nhập/xuất, tách A/B, ngoại tuyến |
| `music` | Vĩ cầm dựng ngoại tuyến (mức, cắt đỉnh, nghỉ, im lặng), chế độ, âm lượng, ẩn tab |
| `map` | Bản đồ: điểm đúng chỗ, nhãn không chồng, chọn nơi, phím, màn hẹp |
| `album` | Ảnh: chụp, ảnh nhỏ không trắng, chú thích, sao, xoá hai lần, giới hạn 60 |
| `controls` | Đổi phím, hoán đổi, phím cố định bị từ chối, tốc độ kéo, đảo trục |
| `writing` | Sổ viết: tự lưu, chữ thuần, tải lại, đổi tên, xoá, giới hạn |
| `weather` | Chuyển dần, giữ đủ lâu, tuyết mùa đông, luôn quang đãng, nắng và sao dưới mây, trong nhà, tiếng mưa, chủ phòng, gió, đất ướt rồi khô |
| `trail` | Đi bộ thật lên đồi đông: từng chặng, tấm thẻ, nhật ký một lần, Esc, mùa đông |
| `lantern` | Thả đèn trời: ba lý do chưa thả được, đèn bay và mắt nhìn theo, điều ước trong bản lưu và sổ tay, giới hạn 12 |
| `cinema` | Phim ngắn: cắt cảnh, chồng mờ, đổi mùa, trả lại đúng như cũ, quay video, cảnh mở đầu một lần; bộ giữ nhịp khung hình |
| `ui` | Màn chuyển cảnh, nút trong lều, nằm, sàn lều, bảng giờ, ánh sáng lúc mặt trời thấp, bến câu |
| `voyage` | Thuyền Mây từ bản lưu cũ tới trang cuối: tách biệt, lái, đèn, xưởng, tải lại, bản lưu bị sửa (card thật) |
| `rules` | Giống `npm run test:rules`: luật Thuyền Mây, trong Node |
| `sky` | Đài thiên văn: tách biệt khỏi thung lũng, trời địa cực, khoảng ngày, kính |
| `offline` | Màn tải về 100 %, service worker (chỉ khi `?sw=1` trên localhost), mở lại khi máy chủ đã tắt |
| `net` | Giống `npm run test:net` |
| `party` | Hai trình duyệt gặp nhau qua máy môi giới PeerJS công cộng (cần mạng) |
| `audio` | Mức và phổ của từng lớp âm thanh, dựng ngoại tuyến |
| `fps [query]` | Số khung hình trên card đồ hoạ thật, kèm tên renderer |

- Các bộ chạy theo thời gian thực. Bộ nào cũng kiểm tra console không có lỗi.
- Chạy từng bộ một. `GPU=1` cho mọi bộ dùng card thật thay vì GL phần mềm: nhẹ CPU hơn nhiều.
- `fps` hỏi Chrome headless dùng card thật và in tên renderer. Nếu dòng đó là SwiftShader thì con số vô nghĩa.
- `party` chỉ chứng minh hai trình duyệt **trên cùng một máy** kết nối được.
- `audio` và `music` đo đạc. Chưa ai nghe kết quả: tin nó về cắt đỉnh và cân bằng, không tin về chuyện
  tiếng chim có giống tiếng chim không.
- Kiểm thử với máy chủ thật: `node tests/live/cloud-rls.mjs` (hai danh tính ẩn danh thật, khoá publishable).

## Công cụ

| Lệnh | Làm gì |
|---|---|
| `bash tools/shot.sh out.png "auto=zen&time=day&q=high" 1920,1080` | Chụp ảnh qua Chrome headless (thời gian ảo, GL phần mềm) |
| `node tools/weathershots.mjs` | Chụp cùng các góc dưới từng kiểu thời tiết, card thật (`ONLY=`, `KINDS=`) |
| `node tools/perf/perf.mjs 3` | Thời gian khung của chín cảnh, xen kẽ bản cũ (:8766) và bản mới (:8765) |
| `node tools/perf/hitch.mjs` | Khựng khi làm một việc lần đầu (vào nhà, mùa đông...) |
| `node tools/perf/costs.mjs` | Chi phí từng phần hình: tắt từng phần rồi đo |
| `tools/labs/fish-lab.html` | Mọi mô hình cá đặt cạnh nhau (`?only=id,id&yaw=&pitch=`) |
| `tools/labs/voyage-lab.html` | Chạy riêng Thuyền Mây với bản lưu tạm (`?q=`) |
| `tools/labs/music-preview.html` | Nghe thử vĩ cầm (`?measure=1` để đo) |
| `tools/labs/audio-probe.html` | Dựng mọi lớp âm thanh ngoại tuyến và in mức, phổ |

`tools/lib/browser.mjs` lái Chrome qua DevTools protocol (giữ phím, bấm nút, đọc console); các bộ
kiểm thử và công cụ đo đều dùng nó.

Về `shot.sh`: Chrome headless dùng thời gian ảo và GL phần mềm, nên tự chọn mức `low`; hãy truyền
`q=high`. Chỉ vài khung được vẽ trước khi chụp, nên thứ gì chuyển dần theo thời gian phải nhảy ngay ở
mấy khung đầu, không thì ảnh chụp sai. Cửa sổ không hẹp hơn khoảng 500 px được, nên ảnh "điện thoại"
là cắt ra, không phải bố cục thật.

## Công cụ gỡ lỗi trong trang

`?debug=1` mở `window.__av` và mọi móc kiểm thử. Chỉ chạy trên localhost, 127.0.0.1 và [::1]
(`main.js` và `cloud.js` bỏ nó ở nơi khác), nên thử từ điện thoại qua mạng LAN sẽ không có móc.
`?debug=1` tắt bản trên mây trừ khi có `&cloud=1`; `?cloud=0` luôn tắt; `?cloud=mock` dùng Supabase giả.

## Tham số địa chỉ

| Tham số | Tác dụng |
|---|---|
| `auto=view\|zen\|play` | Bỏ màn chào (`play` mở Thuyền Mây) |
| `time=day\|dusk\|night`, `hour=0..24`, `season=spring\|summer\|autumn\|winter` | Ghim đồng hồ (đồng hồ đứng yên) |
| `q=low\|medium\|high` | Mức chất lượng |
| `x`, `z`, `eye`, `yaw`, `pitch`, `fov` | Đứng ở bất kỳ đâu (mét, độ) |
| `spot=hill\|fire\|lie\|tulip\|garden\|bench` | Một chỗ ngồi |
| `mood=emerald\|rose\|ice\|storm\|still`, `t`, `sky` | Sắc trời, thời điểm cực quang, góc xoay bầu trời |
| `cons=1`, `focus=<id chòm sao>`, `open=journal` | Lớp chòm sao, mở sổ tay |
| `lens=0` | Tắt xoá phông |
| `weather=<kiểu>` | Ghim thời tiết (cần `debug=1`) |
| `sw=1` / `sw=0` | Bật service worker trên localhost / tắt ở mọi nơi (xem [`systems/offline.md`](systems/offline.md)) |
| `ghost=N` | N bạn đồng hành giả, không dùng mạng |
| `room=1`, `dog=run`, `seed=N`, `acts=0` | Bắt đầu trong nhà gỗ; Bơ chạy liên tục; hạt giống của Choco; ẩn kính và đồ câu |

## Những chỗ hay vấp

- **`terrainH` có hai bản**: JS trong `world/world.js`, GLSL trong `shaders/terrain.js`. Sửa cả hai. Tương tự
  `streamX`/`streamW` và `bedWarp`. `tulipBed()` trong GLSL phản chiếu các luống trong `createBeds`.
- GLSL ES 3.00 giữ nhiều từ hơn bạn nghĩ: `patch`, `sample`, `filter`, `input`, `output`, `flat`, `smooth`...
  Không dùng làm tên biến.
- Shader là template literal: **không có dấu backtick trong comment GLSL**.
- Nhiễu trong shader phải mờ về giá trị trung bình trước khi ô của nó nhỏ hơn khoảng 2 điểm ảnh (`AA(f)`
  ở mặt đất, `wpx` ở nước, `px` ở núi). Làm vậy cho mọi thứ mới.
- Không nhân toạ độ nhiễu với một hướng đọc từ texture: pháp tuyến 8 bit nhân với toạ độ hàng trăm mét
  cho ra nhiễu khối.
- Uniform `shared` trong `main.js` là *object dùng chung*. Vật liệu trải `...shared.aurora` và
  `...shared.light`. Shader mới include `auroraGLSL` hay `lightGLSL` phải nhận các nhóm đó, không thì đọc ra 0.
  Vật liệu include `curvesGLSL` **phải** có `uSeason`, không thì đồng cỏ đen thui.
- `shadowMap.autoUpdate` là false. Thêm vật đổ bóng thì đặt `renderer.shadowMap.needsUpdate = true`.
  Vật đổ bóng mới phải nằm trong `SHADOW_BOXES`. Mesh có mảng vật liệu chỉ đổ bóng nếu vật liệu đầu là standard.
- Vật mới biết đi phải vào `movers.roots` (không đặt `castShadow` cho bản đồ nắng). Vật mới trong nhà gỗ
  phải ở `ROOM_LAYER`.
- Cỏ **không** đổ vào bản đồ bóng; bóng cỏ được tính riêng.
- Hoa: thuộc tính hình học là `position`, `normal`, `aInfo` (loại, độ mở), `aUv`. `aUv.x == 0` nghĩa là
  không cắt viền (cuống, đĩa). Thứ gì dời khỏi trục cuống bằng `g.transform` vẫn uốn theo chiều cao mô
  hình, nhưng `aInfo.y` co giãn quanh trục mô hình, nên giữ `open: 0` cho đầu hoa đã dời.
- Tia lấy nét giả định cây cao 0,55 m, 1,95 m trong ruộng hướng dương (một hình chữ nhật cứng trong
  `main.js`). Dời ruộng thì dời cả hình đó.
- Hướng bắc là −Z. Yaw tính bằng độ, dương là quay phải. 1 đơn vị = 1 mét.
- Phím W A S D để đi, nên tắt tiếng là `O`, không phải `S`.
- Đặt tên class bật/tắt chung chung dễ trùng: `.quick` từng trùng với thanh nhanh và đẩy màn chuyển cảnh lệch
  nửa màn hình. Thêm tiền tố theo phần (`.veil-quick`).
- Ký hiệu "dựng lại" cho một danh sách nút phải khác chuỗi rỗng: `''` cũng là chữ ký của "không có nút".
- Repo được checkout với chuyển CRLF; script ghi LF vẫn được, git chuẩn hoá khi commit.
