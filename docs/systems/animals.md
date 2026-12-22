# Con vật và người tuyết

Mã: `js/animals/`. Nối trong `js/main.js` gần `BLOCKS`.

## Da liền và bộ lông (`sculpt.js`, `fur.js`)

- Thân Bơ và Choco được tả bằng các khối đơn giản (`cone`, `egg`) gắn vào xương, chỗ gặp nhau thì tan vào nhau.
  `sculpt()` tìm bề mặt chung trên một lưới (surface nets) rồi kéo đỉnh về đúng bề mặt. Kết quả là **một lớp da
  liền**, không lộ mối ghép ở vai, cổ, má. Mỗi đỉnh lấy xương và màu từ các khối gần nó nhất.
- `ear()` thêm tai (một phiến lá khum, có lưng và lòng), `dress()` dựng da và các lớp vỏ lông, `onSkin()` tìm điểm
  trên da để đặt mắt, mũi, miệng.
- `furShell()` là lông nhìn gần: vẽ lại lớp da vài lần, mỗi lần xa hơn một chút, chỉ giữ tiết diện sợi lông. Sợi băm
  theo vị trí lúc nghỉ nên không trôi khi con vật cử động. `furK` là độ dài lông ở từng chỗ.
- Tất cả tính một lần lúc tải trang.

## Bơ, chú chó corgi (`corgi.js`)

- **Thân**: một lớp da trên các khớp cũ, màu đỏ trắng theo vị trí (`coat()`), mép hai màu lởm chởm như lông thật.
  Tai to dựng đứng, mắt, mũi, đường miệng và vòng cổ đặt trên da. Lớp vỏ lông: 8 ở `high`, 4 ở `medium`, dài tối đa
  12,5 mm, hiện trong vòng 4,5 m.
- **Dáng đi**: mỗi chân có chu kỳ đứng/vung. Bước đi bốn nhịp (chân sau trái, trước trái, sau phải, trước
  phải) chuyển dần sang chạy nước kiệu chéo khi nhanh lên. Thân nhấp hai lần mỗi sải, đầu bù lại, đầu gối
  gập khi vung.
- **Trạng thái**:
  - `idle` (nhìn quanh, đánh hơi), `walk`;
  - `come`: chạy lại khi bạn tới trong 9 m, hoặc thỉnh thoảng;
  - `sit`;
  - `follow`: đi theo một đoạn nếu bạn bỏ đi lúc nó đang ngồi cạnh;
  - `lie`, `sleep`, `happy` (được vuốt ve).
- **Chỗ ở**: nhà của nó ở giữa lửa và nhà gỗ, bán kính 7 m. Ban đêm nằm cạnh lửa (`DOG_FIRE`), hoặc trên
  hiên nếu lửa tắt. Bạn vào nhà gỗ thì nó vào theo, ban đêm ngủ trên ổ.
- **Vuốt ve**: "Vuốt ve corgi · E" trong vòng 2 m. Nó nhảy lên, vẫy đuôi, có tiếng sủa và thở tổng hợp
  (`audio.bark`), và nhật ký ghi dòng `c:<mùa>`.
- Ở `low`, tư thế tính ở nửa tốc độ khung và không có `sheen`, không có lông.
- Móc kiểm thử: `?room=1`, `?dog=run`, `__av.corgi.walkTo/hold/free`.

## Choco, con mèo vện

### Thân (`cat.js`)

- **Một `SkinnedMesh`**, da liền trên 34 xương:
  - hai xương sống, ngực và hông, nên lưng cong lại khi ngồi;
  - chân ba khớp, đuôi chín xương.
  - Ở mỗi khớp, da chia đôi cho hai xương nên uốn liền một khối.
- **Bộ lông** là màu đỉnh, tất cả trong `coat()`:
  - mèo mướp xám nâu, vằn nâu đen dọc sườn, một đường dọc sống lưng;
  - chân và đuôi có khoanh, vạch mặt nạ trên đỉnh đầu và má;
  - yếm, bụng, mõm và bàn chân nhạt màu.

  Màu đỉnh chỉ hiện vằn ở chỗ có đỉnh, nên lưới da của nó mịn hơn (4,2 mm; `low` 6,5 mm).
- **Lông tơ**, chỉ ở `medium`/`high`:
  - lớp vỏ lông: 6 lớp ở `high`, 3 lớp ở `medium`, dài tối đa 6,2 mm, chỉ hiện trong vòng 2,6 m / 1,8 m;
  - `furK` theo từng đỉnh cho mỗi phần độ dài lông riêng (tai không có lông);
  - fragment của lớp vỏ bỏ qua NaN.
- **Mắt và mặt**:
  - mống mắt vẽ sẵn; đồng tử là khe ban ngày, tròn ban đêm (`ctx.light`);
  - giác mạc cộng sáng và một đốm long lanh;
  - mí mắt chớp, chớp chậm với bạn, nhắm khi ngủ;
  - mũi, miệng, ria (đường, sáng theo `ctx.light`);
  - tai tự giật và cụp xuống khi chó chạy ngang.
- **Tư thế**:
  - đứng, ngồi (đuôi quấn chân), nằm ổ bánh mì, ngủ;
  - vươn vai, liếm chân;
  - cúi (uống, ngửi), rình, vồ, cào, nhào bột;
  - xoay vòng trước khi nằm, cọ quanh chân bạn;
  - ngáp (xương `jaw`), nghiêng đầu.
- **Lái** (`steer`/`move`):
  - vòng qua chướng ngại theo cùng một phía;
  - đi đường vòng khi không gần thêm;
  - `cat.blocked` sau hai lần vòng thất bại.
  - `ctx.safe` giữ nó ra khỏi suối chưa đóng băng.
  - Tuyến đường là danh sách điểm (`cat.follow`); đường ra ghế đọc sách đi lối sỏi dưới cổng hồng
    (`benchRoute`).
  - Nó không nhảy.
  - Nó tránh `CAT_BLOCKS`: `BLOCKS`, hai khúc gỗ ngồi (`CAMP_SEATS`), trụ cào và bát nước của nó.

### Đầu óc (`catmind.js`)

- `createMind(cat, env)` nghĩ ở nhịp cố định 8 lần một giây với số ngẫu nhiên riêng có hạt giống
  (`?debug=1&seed=N`), nên hành vi không phụ thuộc tốc độ khung.
- Mỗi hành vi là một generator. `mind.lock` đánh dấu đoạn không gì tự phát được cắt ngang.
- Nhu cầu chỉ làm nặng nhẹ các lựa chọn: năng lượng, chơi, bầu bạn, khát, và `tol` (lúc này nó muốn được
  chạm tới đâu).
- **Thứ tự ưu tiên** trong `urgent()`:
  1. chỗ không an toàn;
  2. chó chạy tới (`yield`);
  3. việc đã nhận;
  4. bạn đang đọc ở ghế;
  5. đêm yên bên bạn;
  6. ban đêm;
  7. xa nhà;
  8. bạn quay lại, đi theo bạn, cuộn len (chỉ sau `min` của hành vi đang làm).

  Ngoài ra `choose()` chấm điểm các hành vi trong `B`, giảm điểm hai hành vi vừa chọn, rồi bốc theo trọng
  số. `mind.reason` nói vì sao (`__av.catMind.debug()`).
- **Một ngày**:
  - sáng: ngáp, vươn vai, cào trụ, phơi nắng ở chỗ trống cố định;
  - trưa hè, hoặc cả ngày mùa đông: ngủ trong chòi;
  - chiều: đi lang thang;
  - chạng vạng: tìm Bơ;
  - đêm: ngủ cạnh Bơ bên lửa. Mùa đông thì trên rơm của Bấc. Lửa tắt thì về chòi, chỉ chọn lại khi lửa đã
    đổi trạng thái 20 giây.
- **Bạn và nó**:
  - Cạnh nó, "Choco · E" mở `#catMenu` với sáu việc (1–6): vuốt ve, chìa tay làm quen, gọi, chớp mắt
    chậm, lăn cuộn len, ngồi cùng.
  - Cách 2,4–14 m, trong tầm nhìn và không bị che: "Gọi Choco · E".
  - `mind.can(kind)` làm mờ nút kèm lý do. `mind.offer(kind)` trả về câu hiện ra.
  - Vuốt ve dùng hết `tol`: thấp thì nó quay đầu, phẩy đuôi; hai lần trong 40 giây thì nó bỏ đi (`avoid`).
  - Đang ngủ thì không bị đánh thức.
- **Độ thân và kỷ niệm**:
  - `cat.bond` từ 0 tới 100. Mỗi kiểu việc tính ít đi khi lặp lại (giảm nửa mỗi 4 phút), không quá 6 điểm
    mỗi 10 phút, và không bao giờ giảm.
  - Mức 12 và 45 đổi khoảng cách, lời chào, việc đi theo, chớp mắt chậm và đêm ngủ cạnh bạn. Chúng không
    bao giờ quyết chuyện bạn có được vuốt ve hay không.
  - Bảy khoảnh khắc (`MARKS`) ghi một lần mỗi cái, kèm dòng nhật ký `q:<id>`.
  - Thói quen (`HABITS`) chỉ được ghi khi bạn thấy tận mắt.
- **Cửa nhà**:
  - Mèo theo bạn vào nhà chỉ khi nó ở trong vòng 16 m của hiên. `cat.inside` là chỗ riêng của nó: khác
    chỗ với bạn thì nó bị ẩn và không gợi ý gì.
  - Cửa thắng mèo khi tranh phím E.

### Đồ dùng (`catprops.js`) và bảng tên (`nametag.js`)

- Bên hông nhà gỗ cạnh hiên có chòi có rơm, trụ cào bằng dây thừng và bát nước. Giữa mùa đông bát đóng
  băng, nó không uống ở đó.
- Trong nhà có giỏ mây dưới kệ (`room.catBed`; `room.confine(x, z, r, pet)` chỉ cho mèo bước vào) và một
  chỗ dưới cửa sổ cuối (`room.catWindow`).
- Cuộn len (`createToy`) là một mesh dùng lại:
  - lăn từ chân bạn về phía mèo, có ma sát và nảy, dây buộc 3,2 m;
  - cất đi 7 giây sau một ván, hoặc sau 45 giây không ai chạm.
- **Bảng tên** `#catTag` là lớp HTML: chữ sắc, không tốn lệnh vẽ, không có trong ảnh chụp.
  - Bám trên xương đầu và chuyển dần.
  - Mờ theo khoảng cách (7–13 m), mép màn hình và việc bị che. Việc bị che được kiểm tra 4 lần một giây
    với mặt đất, tường nhà gỗ, lều và đá (`catHiddenFromYou`).
  - Dòng thứ hai (`mind.status()`) chỉ hiện trong vòng 3,2 m hoặc khi menu mở.
- **Âm thanh**:
  - một tiếng rừ rừ một lúc (`audio.purrStop`);
  - tiếng chào nhiều nhất mỗi 30 giây;
  - `audio.tap` khi vồ trúng cuộn len.

  Chỉ trong 9 m và cùng chỗ với bạn.

### Nhìn thấy nó khi làm việc với nó

Menu mở trong vòng 2,4 m, nơi con mèo nằm dưới tầm mắt. Vì vậy, mở menu, mỗi việc, ngồi cùng và vuốt ve
Bơ đều đặt `view.yawT/pitchT` về phía con vật (`aimAt`). Menu làm bạn cúi xuống 1,3 m (`CROUCH_EYE`).
Khi menu mở hoặc đang ngồi cùng, góc nhìn theo nó ngoài một vùng chết (`followCat`). Kéo chuột thì góc
nhìn được để yên 2,5 giây.

## Người tuyết (`snowman.js`)

- **Bấc** là một nhân vật gốc của dự án. Không được mượn tên, dáng hay lời thoại của nhân vật phim nào.
  - Thân là ba khối tuyết gồ ghề (màu đỉnh, bump map vẽ trên canvas ở `medium`/`high`). Mắt và miệng
    bằng sỏi, mũi cà rốt, tay cành cây, khăn đan (canvas), mũ là chậu đất nung úp ngược.
  - Đứng sau đống lửa ở (2,2; −6,6), có một vòng tuyết nén thấp và ổ rơm (`SNOW_REST`).
  - `setWinter(w)` cho hiện khi trọng số mùa đông trên 0,5, lớn dần theo tuyết, và bật/tắt các mục của
    nó trong `BLOCKS` (bán kính −9 là tắt).
  - Đứng yên, nên nằm trong bản đồ nắng tĩnh, **không** ở `movers.roots`.
  - Đêm mùa đông, `petRest(animal)` đưa ổ rơm của nó cho chó và mèo thay cho chỗ cạnh lửa.
    `snowman.entry(x, z)` dẫn con vật vòng qua đầu bờ tuyết.
  - "Chào Bấc · E": một trong sáu câu, tiếng chuông nhỏ, dòng nhật ký `s:<mùa>`.
- **Mầm** (`benchSnow` trong `main.js`):
  - cùng hàm dựng, cỡ 0,68, `bank: false`;
  - đứng cạnh ghế đọc sách, chỉ có mùa đông, năm câu riêng;
  - "Chào Mầm · E" (`snow2`), dòng nhật ký `n:<mùa>`.

## Kiểm tra

- `node tests/run.mjs cat` có 28 trường hợp:
  - bảng tên ở gần, ở xa, sau lưng, sau nhà, khi Thiền, khi tắt;
  - vuốt ve được nhận, bị từ chối, rồi nó bỏ đi;
  - trần độ thân; lời chào ghi một lần; đang ngủ không bị đánh thức;
  - cuộn len; ra khỏi suối; cửa nhà hai chiều; đường ra ghế; bản lưu cũ.
- `story` kiểm tra Bấc và Mầm.
