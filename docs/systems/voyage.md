# Thuyền Mây (`js/voyage/`)

Trò chơi riêng của trang: lái một chiếc thuyền nhỏ trên biển mây, mang lửa từ đèn này sang đèn khác, nối đèn
thành đường và vòng sáng, thắp sáu ngọn đèn lớn, rồi đi theo dòng cuối cùng tới ngọn hải đăng đầu tiên. Trên
đường là mười tám trang sổ thất lạc của ông Kim. Không thua, không mất gì, không có đồng hồ đếm ngược.

Mở bằng phím `M`, nút "Ra khơi trên Thuyền Mây" ở màn chào, mục Bầu trời trong Khám phá, hoặc `?auto=play`.

## Tách khỏi thung lũng

- Khi `voyage.active`, `frame()` trong `main.js` dừng ngay sau khi đọc dt: đồng hồ, thời tiết, lửa, con vật và
  việc vẽ thung lũng đều không chạy. Phần nối là `js/app/skyplaces.js`.
- Phím chỉ đi tới game. `body.voyaging` ẩn mọi giao diện của thung lũng. Tiếng của thung lũng tắt
  (`audio.setAway`); game có bus âm thanh riêng.
- Game dùng chung renderer và WebGL context với thung lũng, nhưng dựng scene riêng và trả lại trạng thái
  renderer khi đóng. Mọi hình học, vật liệu và render target của game được huỷ khi đóng.
- Mã của game chỉ được tải khi mở lần đầu (`import()`), không làm trang mở chậm hơn.
- Game chỉ ghi ra ngoài bốn thứ: dòng nhật ký `v:<vùng>`, trang "Ra biển mây" của "Một ngày ở trại", kỷ niệm
  `sail`, và chòm vừa thêu (`game.woven`, mở chuyện của chòm đó trong Sổ tay).

## Cách chơi

| Phần | Luật |
|---|---|
| Lái | Thuyền tự chạy theo gió và sóng mây. Đổ dốc thì nhanh, leo dốc thì chậm; đi xuôi một đường sáng thì gió luôn xuôi |
| Lượn | Giữ `Space` và bẻ lái để nén đà, thả ra để vọt tới. Nén đủ thì nhảy lên; giữ `Space` trên không để lướt |
| Đèn | Tới gần rồi `E`. Đèn mới tự nối với tối đa ba ngọn đang sáng gần nhất trong tầm, nếu không bị cột đá cao chắn và không cắt đường đã có |
| Vòng sáng | Ba ngọn nối đủ với nhau. Vì đường không cắt nhau, thứ tự thắp quyết định khép được vòng nào. Giữ `E` để tắt một ngọn rồi nối lại |
| Đèn lớn | Bắt lửa khi có một chuỗi đèn nối từ bến tới gần nó. Thắp xong thì vùng kế tiếp mở |
| Dầu sao | Vòng sáng và giỏ trôi cho 1 giọt, đèn lớn cho 3. Dùng để nâng thuyền, nhuộm buồm, thêu chòm sao |
| Nhịp chơi | *Thư thả*: buồm tự chỉnh, đèn mũi không hao. *Thuỷ thủ*: chỉnh buồm bằng `W` `S`, đèn mũi hao dần, đèn đôi giữ lửa ngắn hơn |

Bảy vùng, mỗi vùng thêm một thứ:

1. Vịnh Sương Sớm: đèn và đường sáng.
2. Quần đảo Chuông Gió: chuông đổi hướng gió quanh nó, cột khí ấm nâng thuyền bay lên.
3. Rừng Cột Đá: cột cao chắn đường sáng; lướt sát đá để lấy đà.
4. Hồ Gương: đèn sinh đôi, ngọn này chỉ giữ được lửa khi ngọn kia cũng sáng.
5. Vực Gió Xoáy: cơn bão quay chậm giữa vực.
6. Biển Cực Quang: dòng sáng chở thuyền đi nhanh hơn.
7. Chuyến đêm cuối: một dòng duy nhất, tới ngọn hải đăng đầu tiên.

`tests/rules/voyage.mjs` đi qua **mọi** trạng thái có thể của từng vùng (52 tới 1664) và chứng minh: thắp theo thứ
tự nào thì đèn lớn cũng thắp được; mọi vòng được đếm đều khép được; tổng dầu sao (77) đủ mua hết xưởng (73).

## Các module

| File | Làm gì |
|---|---|
| `voyage.js` | Nối mọi phần: thắp/tắt đèn, bước mô phỏng 60 lần/giây, camera, phím, chuột, cảm ứng, mở và đóng |
| `rules.js` | Luật đèn, đường, vòng, dầu sao. Thuần, chạy được trong Node |
| `data.js` | Bảy vùng: đá, đèn, gió, ánh sáng, dòng chảy |
| `sail.js` | Mặt mây bằng số (`cloudH`), gió và chuyển động của thuyền. Thuần |
| `world.js` | Đá, cây, đèn, đường sáng, giỏ, trang sổ, cá voi mây |
| `boat.js` | Thuyền, buồm, người lái, tấm buồm vẽ trên canvas |
| `view.js` | Chuỗi vẽ và mức chất lượng của game |
| `light.js` | Ánh sáng từng vùng |
| `gaze.js` | Ngắm cảnh: đêm của từng vùng, góc máy, đèn trời |
| `sound.js` | Gió, tiếng nước mây, chuông, nhạc dày lên theo số đèn đang sáng |
| `ui.js` | Lúc lái, bến thuyền, xưởng, sổ, cài đặt |
| `workshop.js` | "Vẽ hình thêu": chòm sao tưởng tượng của người chơi, xuất và nhập tệp |
| `figures.js` | Danh sách hình thêu được: mười một chòm thật và hình tự vẽ |
| `progress.js` | Nơi duy nhất đọc và ghi bản lưu của game |
| `story.js` | Mười tám trang sổ, lời mở đầu và lời kết |
| `../shaders/voyage.js` | GLSL: biển mây, đá, buồm, trời, sương, phát sáng |

`cloudH` có hai bản, trong `sail.js` và trong `shaders/voyage.js`. **Phải sửa cả hai**, không thì thuyền không nằm
trên đám mây được vẽ.

## Hình

- Vật rắn vẽ trước vào một ảnh có độ sâu. Biển mây được dò tia trên một mặt cao độ ở nửa độ phân giải rồi ghép vào
  theo độ sâu, nên mây ôm chân đá và mạn thuyền. Sau cùng là vật phát sáng, quầng sáng, đường cong phim.
- Ba mức `low`, `medium`, `high` theo mức chất lượng của trang. Trong lúc chơi, tỉ lệ ảnh tự giảm tới 0,6 khi khung
  hình chậm và tăng lại khi dư sức.
- "Chuyển động: Nhẹ" (mặc định khi hệ điều hành đặt giảm chuyển động): khung hình không nghiêng, góc nhìn không mở
  rộng, sóng thấp hơn.

## Ngắm cảnh

Thắp xong đèn lớn, game dừng lại cho ngắm: trời chuyển đêm trong sáu giây, máy quay rời thuyền ra đèn lớn rồi lùi ra
toàn cảnh chuỗi đèn, đèn trời bay lên từ mọi ngọn đang sáng. Không có giờ: trang sổ (hoặc trang cuối) chỉ mở khi người
chơi bấm. Bất cứ lúc nào đã có một ngọn đèn sáng, phím `V` hoặc nút "Ngắm" cũng mở được.

- Ba góc (Toàn cảnh, Đèn lớn, Trên thuyền); mỗi góc tự chọn hướng ít bị đá che nhất. Kéo để xoay, lăn chuột hoặc chụm
  hai ngón để tới gần. Các nút mờ đi sau sáu giây, `H` ẩn hẳn.
- "Chụp ảnh" (`P`) cất vào album của thung lũng, ghi tên vùng.
- Đêm chỉ là ánh sáng trên hình, không đổi luật hay bản lưu. Chuyến đêm cuối thì ngược lại: trời hửng sáng.
- "Chuyển động: Nhẹ": máy quay chuyển thẳng tới góc mới, không tự xoay, ít đèn trời hơn.

## Truyện

Truyện là của dự án, viết tiếp từ "Sự tích thung lũng Aurora" (ông Kim thợ may, bà Hạt gieo mùa). Không mượn thần
thoại hay nhân vật của ai. Thần thoại Hy Lạp có nguồn vẫn nằm trong Sổ tay, xem [`sky.md`](sky.md).

## Bản lưu (`voyage` trong `store.js`)

- Đèn, đường, vòng, trang, giỏ lưu dạng `'vùng:thứ'`; `great` là các vùng đã thắp đèn lớn; `ups`, `dyes`, `sail`,
  `sewn`, `wear`, `works` là xưởng; `region` và `pos` là chỗ thuyền đang đậu.
- `progress.js` kiểm tra mọi thứ đọc lên: đèn không có thật, đường tới đèn đang tắt, vòng không thể có và vùng chưa
  mở đều bị bỏ. Dầu sao luôn được tính lại từ những gì đã làm, không lưu.
- Bản lưu có Thiên đồ (trò dệt sao trước đây) được chuyển sang khi nạp (`bringForward`): chòm đã dệt thành hình thêu
  có sẵn, tác phẩm trong xưởng, âm lượng và nhịp chơi được giữ. Tệp xuất từ xưởng cũ vẫn nhập được.

## Kiểm tra

- `node tests/run.mjs rules`: luật, trong Node, dưới một giây.
- `node tests/run.mjs voyage`: chơi thật trên card đồ hoạ thật từ bản lưu cũ tới trang cuối, khoảng một phút.
- `tools/labs/voyage-lab.html`: chạy riêng game với bản lưu tạm (`?q=`), `lab.d` là các móc gỡ lỗi.
