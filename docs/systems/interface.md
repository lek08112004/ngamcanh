# Giao diện: menu, sổ tay, bản đồ, album, sổ viết, phím

Mã: `js/ui/`, các file `css/`, khung trong `index.html`.

## Một kiểu chung

- Thung lũng, menu, sổ tay và Thuyền Mây dùng chung một kiểu: nền mực đêm, chữ màu kem, vàng đèn cho thứ bấm
  được hoặc đang chọn. Biến màu ở đầu `css/01-base.css` (`--ink`, `--glass`, `--accent`, `--accent-ink`,
  `--lift`) và `css/11-menu.css` (`--m-*`).
- Trong cảnh, HUD nhẹ: la bàn và thẻ truyện không có khung, chữ có bóng (`--lift`) để đọc được trên tuyết và trời
  sáng. Không dùng `backdrop-filter`: nó làm mờ lại cả khung hình 3D mỗi khung.
- Nút vàng đặc là việc chính của màn đó. Tiêu đề dùng chữ có chân, không viết hoa cả dòng. Chữ nhỏ nhất 12,5 px, trừ
  phím và thanh nhanh trên điện thoại.
- Menu hoặc sổ tay mở thì HUD ẩn.

## Menu (`menu.js`, `menucontent.js`)

- Một ngăn kéo cao hết màn hình ở bên phải. Dưới 720 px thì kín màn hình.
- **Tổng quan** mở đầu bằng bức tranh thung lũng lúc này (`vista.js`, SVG vẽ một lần khi mở): màu trời theo giờ, mặt
  trời hoặc trăng, màu đất và hoa theo mùa, đèn nhà gỗ và lửa khi trời tối. Cạnh đó là một gợi ý hợp giờ.
- **Các nhóm**: Tổng quan, Quanh trại, Câu cá, Bầu trời, Sổ tay, Tuỳ chỉnh. Tuỳ chỉnh có các nhóm con Thế
  giới, Hình ảnh, Âm thanh, Điều khiển, Hỗ trợ, Dữ liệu.
- **Tìm kiếm** trên `items()`: tên, nhóm, từ khoá, gõ không dấu được. Không bao giờ tìm trong chữ của sách.
- **Chân hộp thoại**: Chụp ảnh, Đi cùng bạn, chỗ lưu tiến trình.
- **Thanh nhanh** có năm `.q-btn`:
  - `#qTime`: popover "Giờ & mùa"; N vẫn tua giờ;
  - `#qJournal`;
  - `#qExplore` (X);
  - `#qFriends`;
  - `#qMore` (B): Tuỳ chỉnh.

  `#soundBtn` mở popover âm lượng (O tắt tiếng).
- **`#dock`** trong HTML là nơi các hàng cài đặt chờ. `createMenu` **dời** chúng (cùng phần tử, id và
  listener) vào các nhóm cài đặt. Hai popover tạm dời hàng giờ/mùa và hàng âm lượng vào chúng khi đang mở.
- **Nhóm nội dung** dựng lại mỗi khi hiện và bỏ đi khi rời. Không có việc gì chạy mỗi khung, cũng không có
  gì chạy khi menu đóng.
- **Khi menu mở**:
  - `body.menu-open` ẩn các gợi ý trong cảnh;
  - phím bị nuốt trừ Esc, X, B;
  - đi bộ bỏ qua đầu vào;
  - lớp phủ nhận chuột.
- **Esc** đóng lớp trên cùng trước rồi trả focus về chỗ cũ. Tab bị giữ bên trong.
- `settings.uiScale` (1 / 1,12 / 1,25) phóng các bảng (`--ui-zoom`), không bao giờ phóng canvas 3D.
- **Thứ tự Esc**:
  1. menu và popover, menu mèo;
  2. sổ tay, câu cá;
  3. bảng nghỉ, ghi chú, thẻ lần đầu, trang của ngày, chọn trà;
  4. "Nhìn quanh", sách;
  5. đứng dậy (hoặc ra khỏi lều);
  6. ra khỏi nhà gỗ.

## Sổ tay (`journalnav.js`)

- Mở ra thì nhận focus, giữ Tab bên trong; các phím đi lại và hành động của thung lũng không chạy phía sau.
- **Các tab** (ARIA tabs, dùng được bằng phím): Hành trình, Bách thư cá, Bầu trời, Thung lũng của bạn,
  Hướng dẫn, Dữ liệu.
- `openJournal(true, 'guide' | 'sky' | 'fish:<id>' | <id chòm sao>)` mở đúng tab. Đóng thì trả focus về
  chỗ đã mở.
- **Hướng dẫn chơi** (`#guideSec`) có sáu nhóm thu gọn được, mở bằng phím `?`.
  - Mọi `<kbd data-act>` và các câu như "bấm E", "(E)", "· E", "W A S D" được viết lại theo phím thật
    (`withKeys` trong `controls.js`, `syncKbd` trong `ui/controlsui.js`).
  - Thông báo, thẻ truyện, nút hành động, thẻ và kết quả tìm của menu đi qua cùng hàm đó.

## Bản đồ (`map.js`, phím L)

- SVG theo mét thế giới, bắc ở trên. Nước vẽ từ `streamX/streamW`. Nhà gỗ và lều xoay đúng hướng.
- **Các điểm**: vườn và lối đi, lửa, 8 cột mốc ("?" nếu chưa tới), chỗ câu, kính, ghế trà, ghế đọc sách,
  cửa lều. Bạn là mũi tên.
- Bộ lọc, hai cách xem. Nhãn bị chồng thì ẩn, hiện khi rê chuột hoặc focus.
- Chọn một điểm chỉ gọi `setGuide` (la bàn dẫn đường); bản đồ không dịch chuyển bạn.
- Là hộp thoại: Tab bên trong, Esc, trả focus. Không có gì chạy khi đóng.

## Album (`album.js`, phím P)

- Chỉ chụp canvas WebGL (không có HUD).
  - JPEG và ảnh nhỏ 320 px lấy trong cùng một task với khung hình; để sau thì bộ đệm đã trắng.
  - Mỗi ảnh ghi ngày, mùa, buổi, nơi.
- Chú thích (chữ thuần, 140 ký tự), sao yêu thích, lọc theo sao, tải về, xoá (hỏi hai lần).
- Tối đa 60 ảnh. Gần hết hạn mức trình duyệt thì từ chối và tải ảnh về thay vào đó.
- Chỉ ở IndexedDB, không bao giờ tải lên, không nằm trong bản sao lưu tiến trình (album có nói rõ).

## Sổ viết (`writing.js`)

- Mở ở bàn trong nhà gỗ hoặc từ menu.
- Tiêu đề và chữ. Tự lưu 0,8 giây sau khi gõ và khi đóng hoặc ẩn trang; hiện "Đã lưu lúc …".
- Lưu thất bại thì giữ chữ trên màn hình và báo rõ.
- Đổi tên, xoá (hỏi hai lần), tải về `.txt`. Giới hạn 50 bài × 20 000 ký tự.
- Chỉ ở IndexedDB.

## Phím (`core/controls.js`, `ui/controlsui.js`)

- Mỗi việc đổi được phím. Phím đang dùng thì hai việc đổi chỗ cho nhau, và trang nói việc nào đã sang đâu.
- Esc, mũi tên, chữ số, `?`, Enter, Tab, Backspace là phím cố định.
- Tốc độ kéo 40–250 %, đảo trục dọc. Là cài đặt của máy. Có nút "Khôi phục".
- `main.js` đọc phím qua `translate()`, trả về phím mặc định của việc được gán. Một phím mặc định đã bị
  nhường đi thì không làm gì.
- `controlsui.js` dựng bảng phím, thanh tốc độ kéo, nút đảo trục, danh sách phím trong hướng dẫn
  (`#guideKeys`), và đồng bộ `<kbd>`. `createControlsUI({ onKeysChanged, afterSync })` trả về
  `{ box, syncKbd, renderGuideKeys }`.
- Chưa có tay cầm chơi game.

## Kệ sách và trang sách

Xem [`home.md`](home.md) mục Kệ sách. Giao diện nằm trong `ui/shelfui.js`, kiểu nằm trong `css/07-book.css`.
