# Nhà gỗ, lều và những việc nhỏ ở trại

Mã: `js/home/cabinroom.js` (căn phòng), `js/home/dwelling.js` (ngồi, nằm, nghỉ, bếp, trà trong nhà, trong
lều), `js/home/pastimes.js` (trà bên lửa, trang trí), `js/home/library.js` + `js/ui/shelfui.js` (kệ sách),
`js/home/story.js` (mạch truyện, Sổ hoa), `js/home/memories.js`, `js/app/notes.js`.

## Mạch truyện và việc ở trại

- "Một ngày ở trại" có hai mươi trang. Trang lật khi bạn làm đúng việc đó, theo thứ tự nào cũng được.
- Lửa trại cháy hết trong khoảng ba phút rồi tắt (`fire.level`). Thêm củi cần gỗ (`fire.wood`, tối đa 4,
  nhặt khi đi qua đống củi cạnh lều) và phải ở trong vòng 12 m.
- Hoa gặp ban ngày vào túi (`story.satchel`), về tới lều mới được ép vào sổ.
- Mọi việc để lại một dòng trong nhật ký trại (`story.log`, mã ngắn, `logText` viết ra chữ).
- **Bầu trời và mặt đất gắn với nhau**: `THREADS` trong `lore.js` nối mỗi chòm sao với một loài hoa. Sợi
  chỉ hiện khi hoa đã ép và chòm đã nhận ra hoặc đã dệt. Ban đêm, la bàn và thẻ truyện gợi ý một chòm sao
  (`starHint`).

## Vào nhà và nghỉ

- Hiên nhà gợi ý "Vào nhà · E": một khoảng tối ngắn (`enterCabin` → `enterRoom`). **Cửa không làm đồng hồ chạy.**
- **Nghỉ** là việc người chơi chọn: "Nghỉ tới…" (R hoặc nút nhỏ) từ giường hay túi ngủ mở `#restBox`.
  - Bốn lựa chọn: chợp mắt 1,5 giờ, bình minh 06:00, chiều tối 17:30, đêm 21:30.
  - Mỗi lựa chọn ghi giờ thức dậy, "hôm sau" nếu qua ngày, và mùa.
  - `WorldClock.restPlan(to)` / `restTo(plan)` là nơi duy nhất quyết định (xem
    [`time-and-seasons.md`](time-and-seasons.md)).
  - Rồi trang của ngày hiện ra (`#veil`, `REST_PAGES`). Lửa trại và bếp lò cháy bớt theo số giờ. Con vật
    trong phòng được đặt về chỗ hợp giờ (`animalsIndoors(sleepy, true)`, dưới màn che, không bao giờ cạnh bạn).
  - Nhật ký ghi `r:n` (nhà gỗ) hoặc `u:n` (lều). Bạn thức dậy ở đúng chỗ đã nằm.
- Nằm, ngồi, đọc không đổi nhịp của đồng hồ.

## Tư thế

- `life.poses` theo toạ độ thế giới, dựng từ khung của phòng và lều:
  - nhà gỗ: `bed` (nằm ngửa), `bedup` (tựa gối), `table`, `chair` (ghế bập bênh);
  - lều: `tsit`, `tlie`, `tread`.
- Mỗi tư thế có:
  - điểm mắt và hướng nhìn đầu tiên;
  - giới hạn nhìn (`poseLim`, kẹp mỗi khung trong `frame()`);
  - chỗ đứng dậy: trong nhà qua `room.confine`, trong lều thì ra ngoài cửa.
- Khi đang ngồi, `pastime.kind` là mã tư thế: một trạng thái, không có biến boolean riêng.
- `settle(id)` / `getUp(was, quiet)`. `quiet === 'now'` ra khỏi lều không có màn tối, dùng khi nhảy sang chỗ khác.
- Đổi tư thế tại chỗ (bed ↔ bedup, tsit ↔ tlie ↔ tread) giữ nguyên hướng nhìn. Khi đang ngồi không có
  camera trôi. Giảm chuyển động thì nhảy thẳng, ghế không đưa.
- **Gợi ý việc** (`life.pick(place, x, z, yaw)`): trong tầm **và** đang quay mặt về phía đó (trong khoảng 75°;
  đèn treo thì chỉ cần đứng dưới).
  - Trong nhà, theo thứ tự: cửa (trong 1,3 m của `room.entry`), Choco dưới chân, giường, bàn, ghế bập bênh,
    bếp ("Thêm củi vào lò"), đèn ("Thắp/Tắt đèn dầu"), Bơ.
  - Ngoài trời: hiên nhà, cửa lều.
  - Khi đang ngồi, việc chính nằm trên `#actBtn` (E), các việc khác trên `#poseBar` (`poseExtras`, chỉ dựng
    lại khi chữ ký `poseSig` đổi; giá trị "dựng lại" là `null`).
  - `homeDo(act)` làm bất kỳ việc nào trong số đó.
- **Đứng dậy**: `#upBtn` ("Đứng dậy · Esc") hiện khi `seat.on` hoặc có việc đang làm. Bước đi cũng làm bạn đứng dậy.

## Trong nhà gỗ

- Tường gỗ tròn (một khối đùn quay vào trong), sàn ván, xà và kèo, bếp gang mở cửa với lửa shader, giường
  và chăn, bàn có sổ, nến và cốc, kệ, thảm vụn, ghế bập bênh, ổ của Bơ. Vân vẽ trên canvas.
- Đèn dầu treo ở xà giữa: một `PointLight` không bóng (`home.lamp`). Nến trên bàn sáng hay tắt như bạn để
  lại (`home.candle`).
- Bếp lò: `life.stove.level` từ 0,18 tới 1. Thêm một khúc củi cộng 0,42. Không bao giờ tắt, xuống tới than
  hồng trong khoảng bảy phút. Mức này quyết ngọn lửa, đèn lửa, đèn hắt và tiếng tí tách.
- Ghế bập bênh (`room.rock(a)`, `startChair`):
  - đưa quanh tâm cung của đế, kẽo kẹt ở hai đầu;
  - "Đọc sách bên lò · E" mở kệ sách ngay tại chỗ (`openBook(true, true)`);
  - không ngồi được nếu Choco đang ngủ trên ghế;
  - nhật ký `x:<mùa>` sau 20 giây.
- **Trà trong nhà** (từ ghế bập bênh), các bước:
  1. Pha trà, chọn một trong `TEAS`: chè xanh, trà hoa cúc, trà gừng mật ong (`home.tea`).
  2. Ấm trên bếp nóng dần (`heat`, nhanh hơn khi lò đượm), hơi bốc ở vòi.
  3. `ready`: "Rót trà" → `pour`, ấm nghiêng tại chỗ.
  4. `drink`: "Nhấp một ngụm".
  5. "Đặt cốc xuống".

  "Thôi pha trà", đứng dậy hay bỏ đi ở bất kỳ bước nào thì `tea.stop()` dựng ấm và đặt cốc về chỗ.
  Hơi nước là 12 sprite (6 ở `low`) trên lớp phòng.
- **Ghi chú** (ở bàn, `#notesBox`):
  - chỉ chữ thuần (`textContent`, bỏ ký tự điều khiển), 280 ký tự, tối đa 12, mới nhất lên đầu;
  - mỗi mục là `'thời gian base36|chữ'`; sửa tại chỗ; xoá hỏi lại một lần;
  - nằm trong bản lưu: có trong file sao lưu và bản trên mây nếu bật, không mã hoá riêng.
- **Sổ viết** ở bàn: xem [`interface.md`](interface.md).
- Cửa sổ là cảnh vẽ (xem [`rendering.md`](rendering.md)).

## Lều

- Lều nằm trên lớp của thung lũng, nên cửa mở nhìn ra thung lũng thật đúng giờ.
- Vách đầu trước có lỗ cửa thật. Từ ngoài nhìn vào, cửa vẽ (`camp.tent.door`, `uOpen` khi rèm buông) vẫn
  che lỗ đó, và được ẩn khi bạn ở trong.
- **Bên trong** có tấm đệm, túi ngủ (chần bông, canvas), gối, ba lô, sách, cốc và một đèn dưới nóc. Đèn
  là `camp.tentLight` sẵn có được dời vào trong, nên thung lũng không có thêm đèn.
- **Rèm**: buông xuống hoặc vén lên (`home.flap`). Đèn lều có nút bật/tắt (`lanternOn`).
- Ban ngày vải phát sáng theo ánh sáng xuyên qua (`emissiveMap` trên `camp.canvasMat`).
- **Âm thanh**: `audio.setShelter` nhận `'out'`, `'cabin'`, `'tent'` hoặc `'tentShut'` (đục).
- **Sàn theo dốc**: `tent.ground(x, z)` (`world.js`) là mặt đất trong khung của lều. Mép vải, chân vách,
  cửa vẽ, cọc, tấm trải sàn và mọi thứ trên sàn (`onFloor`) đều theo nó; nóc lều giữ thẳng. Mắt khi nằm
  cao 0,46 m, nhìn xuống nhiều nhất 12°.
- Lần đầu ngồi hay nằm có một thẻ hướng dẫn (`#homeTip`), hiện một lần (`me.firsts` `'homehelp'`).

## Trà bên lửa (`pastimes.js`)

- Ghế đẩu cách lửa 2,8 m về phía nam, giữa hai khúc gỗ ngồi. Có khay với ấm đất và hai chén, ấm nước trên
  hòn đá phẳng.
- "Ngồi pha trà · E", rồi:
  1. Ấm chỉ nóng khi lửa đang cháy: 7 giây, tiếng reo cao dần.
  2. Rót: 2,4 giây (`audio.pour`).
  3. Chén bốc khói khoảng 90 giây rồi nguội.
  4. "Nhấp một ngụm · E" (`pastimes.sip(at, eye)`): chén nâng tới 42 cm trước mắt và nghiêng về phía
     bạn. Bốn ngụm là cạn (`'empty'` → trạng thái `cool`).
  5. "Pha một ấm nữa".
- Nhật ký `h:<mùa>` mỗi mùa một lần. Hơi nước là 18 sprite dùng lại.

## Kệ sách

`library.js` có bảy cuốn, chia ba loại. Quy tắc bản quyền quyết định mỗi loại được chứa gì.

- `classic` (Walden; Suy tưởng theo bản tiếng Anh của George Long, 1862): tác giả mất đã lâu, thuộc phạm vi
  công cộng.
  - Mỗi trích dẫn **nguyên văn**, chép từ bản Project Gutenberg ghi trong `src` (Walden #205, Long #15877)
    và đối chiếu từng chữ.
  - Phần tiếng Việt là bản chuyển ý của dự án, ghi "chuyển ý". Không bao giờ trình bày như một bản dịch đã xuất bản.
  - Chỉ thêm trích dẫn sau khi đã đối chiếu với văn bản gốc.
- `notes` ("Ghi chú bên lửa trại"): sách còn bản quyền (Kahneman, Sagan, Hawking, Carson). Chỉ có tên sách,
  tác giả thật và cảm nhận của một người khách hư cấu. **Không bao giờ** chép, dịch hay tóm tắt sát nội dung.
- `vale`: sách của thung lũng, viết riêng cho trang. Gồm sổ hoa của bà Vân, sổ trời của ông Khải, nhật ký
  trại của người chơi, và "Sự tích thung lũng Aurora".
  - Sách được dựng từ những gì đã làm (`build(ctx)`), nên lớn dần. Trang khoá nói cách mở.
  - "Sự tích" là **truyện gốc** của dự án, không mượn, kể lại hay phỏng theo thần thoại có thật nào.
  - Chín trang, mở theo tiến trình: ép hoa, gặp chòm sao, thêu chòm sao, nghỉ ở nhà gỗ, tìm sợi chỉ.
  - Đất thung lũng đổi thì giữ truyện cho khớp.
- Dàn trang (`shelfui.js`): hai tầng, bốn nhóm có bảng đồng. Gáy sách vẽ một lần trên canvas (`spineArt`).
  Trang sách có tiêu đề chạy, chữ hoa đầu chương, số trang, mục lục cho sách có từ 4 đề mục.
  - `--lamp` là mức đèn ghế (`benchLamp`).
  - Đọc ở đâu cũng chung một dấu trang (`read.at`, `read.book`).
  - "Nhìn quanh" (`body.book-peek`) cất trang để nhìn quanh. "Đọc tập trung" (`body.read-focus`) làm tối cảnh.
- Ghế dưới anh đào (`GARDEN_BENCH`): tựa lưng vào gốc anh đào, nhìn về phía tây qua cổng hồng.

## Thung lũng của bạn và trang trí

- Bảng `me`:
  - `me.valley`: tên thung lũng, 32 ký tự, bỏ `<`, `>` và ký tự điều khiển. Hiện ở tiêu đề tab.
  - `me.views`: tối đa sáu góc ngắm `'x,z,yaw,pitch,eye'`. Phím K hoặc nút, chỉ ngoài trời; tới đó qua một
    màn tối ngắn `#hop`.
  - `me.decor`: `'chỗ:kiểu'`.
  - `me.firsts`: những "lần đầu".
- Trang trí:
  - hiên nhà: cờ vải, hoặc đèn lồng giấy đỏ sáng từ chạng vạng;
  - trước lều: thảm dệt, hoặc hai chậu hoa;
  - trong nhà gỗ (`HOME_DECOR`): hoa văn chăn, màu kính đèn, men cốc, chậu cây trên bậu cửa sổ.

  Đồ trang trí đổ bóng nắng (nằm trong `SHADOW_BOXES`) và không có tuyết.
- "Đặt lại phần riêng" (`store.resetTable('me')`) chỉ xoá bảng đó. "Đặt lại trang trí" (`#decorReset`) chỉ
  xoá trang trí.
- **Kỷ niệm** (`memories.js`, `#memoryList`) chỉ đọc. Dựng từ `me.firsts`, `cat.marks`, `fish.first`,
  `sky.first`, `trek.found`; không lưu thêm gì.

## Thả đèn trời (`skylantern.js`)

- Mở từ menu (Tổng quan, Quanh trại, tìm "den troi"). `wishWhyNot()` trong `main.js` nói lý do khi chưa thả được: đang ở
  trong nhà hoặc lều, trời còn sáng (`uDay > 0,45`), đang mưa. Ban ngày thẻ trong menu mời tua tới đêm.
- `#wishBox` nhận một điều ước tối đa 80 ký tự, để trống cũng được.
- Đèn căng giấy 3,2 giây trước mặt bạn, bay lên và trôi theo hướng nhìn, nhanh hơn khi có gió. Mắt nhìn theo 24 giây;
  bước đi, kéo chuột hoặc bật giảm chuyển động thì thôi.
- Từ giây thứ năm, 36 / 72 / 100 ngọn (low / medium / high) bay lên khắp thung lũng. Đó là cảnh, không phải người thật.
  Mỗi ngọn sống 105 giây. Trời đầy thì phải đợi mới thả thêm.
- Hai lượt vẽ cho tất cả (`InstancedMesh` giấy và `Points` quầng sáng). Trời không có đèn thì không tính, không vẽ.
- Lưu: `me.wishes` (`'giờ base36|mùa|chữ'`, 12 điều mới nhất, chữ thuần), nhật ký `i:<mùa>` mỗi mùa một lần,
  `me.firsts` `lantern`. Điều ước đọc lại và xoá được ở Sổ tay, Thung lũng của bạn. Nó đi theo bản sao lưu và bản
  trên mây như phần còn lại của tiến trình.

## Lối lên đồi đông (`js/world/trail.js`)

- Các chặng:
  1. đầu lối (−2, −22);
  2. cầu gỗ (z −44), rồi bên kia cầu;
  3. sườn đồi (62, −52);
  4. đỉnh (118, −58).
- La bàn dẫn (`setGuide`), bạn tự đi.
- Trên đỉnh, `#trailCard` nói thấy gì: trại, nhà gỗ, vườn, ao, theo hướng và khoảng cách thật. Ban ngày nói
  mặt trời ở phía nào, ban đêm nói chòm sao đêm nay (`starHint`).
- Nhật ký `e:<mùa>` mỗi mùa một lần.
- Cầu gỗ (`world/river.js`): `groundAt(x, z)` trong `main.js` lấy cái cao hơn giữa mặt đất và
  `river.heightAt`; tay vịn là tường. Ở ghềnh có đá với vòng bọt xoay.
- **Tường** (`WALLS` trong `main.js`, đoạn thẳng `[ax, az, bx, bz, r]`): hàng rào (`FENCE_RUNS`), hai khúc gỗ
  ngồi, ghế vườn, tay vịn cầu. Chỉ chặn người đi; con vật có danh sách riêng.
