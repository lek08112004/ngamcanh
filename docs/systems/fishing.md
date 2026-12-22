# Câu cá và Bách thư cá

Mã: `js/fishing/fishdata.js` (dữ liệu, nguồn, chỗ câu, `drawFish()`), `fishmodel.js` (mô hình),
`fishing.js` (cần, dây, phao, máy trạng thái), `fishui.js` (thẻ câu, đồng hồ căng dây, thẻ cá, ghi vào bản
lưu), `fishbook.js` (Bách thư cá), `js/world/fishcamp.js` (bến câu),
`js/fishing/grill.js` (nướng cá ở lửa trại).

## Danh sách cá và nguồn

- Trang Northern-nature của Đại học Oulu liệt kê 18 loài cá ở Enontekiö (68,4°B, dẫn Järvinen & Lahti 2004).
  Đó là 18 loài câu được trong thung lũng (`FISH`).
- Có thêm 8 hồ sơ tham khảo (`EXTRA`), mỗi hồ sơ nói vì sao loài đó không có ở đây: hai loài char Bắc Mỹ
  được thả ở Lapland, cá zander, cá vền, cá tench, cá diếc, cá chình, cá ốt-me.
- Kích thước, cân nặng, môi trường, tình trạng IUCN đọc từ trang tóm tắt FishBase của từng loài (11/2026).
  Lời văn là của dự án. FishBase nay xếp cá bống núi là *Alpinocottus poecilopus*.
- Bảng cắn câu, giờ, mùa và khoảng kích thước được bốc là **luật của trò chơi**, ghi "Trong Aurora Vale".

## Chỗ câu

- `SPOTS` tính từ `streamX/streamW`: ghềnh z −60, vực z −80, ao z −97. Người đứng trên bờ đông, cách nước 1,25 m.
- Mồi chỉ rơi được chỗ `isWater` (trong `streamW − 0.35`, z < −36), từ 1,6 m tới `reach`.
- Phao nằm ở `terrainH`, vì nước được vẽ trên mặt đất.
- Mùa đông câu qua lỗ băng ở vực và ao (`ice: true` trong `SPOTS`). Ghềnh chảy xiết, băng mỏng, không khoan được;
  trò chơi nói rõ vì sao.
- **Bến câu** (`fishcamp.js`):
  - sàn ván từ sau chỗ đứng 0,7 m ra quá mép nước, cọc ở chỗ sàn cao hơn bờ;
  - ghế xếp, hộp đồ câu mở với mồi giả, xô thiếc, cọc chữ Y gác cần dự phòng, vợt;
  - bến Ao lặng có thêm biển tên (canvas, phông Times New Roman vì Georgia không có dấu tiếng Việt) và đèn
    bão phát sáng từ chạng vạng (emissive, không phải đèn).

  Cỏ chừa sàn ra. Bến nằm trong `BLOCKS` và `CAT_BLOCKS`, có tuyết trên mặt mùa đông, không có bóng nắng
  (nằm ngoài bản đồ đã khớp).

## Mồi và cách câu

`BAITS` và `TAKES` trong `fishdata.js`. Mỗi loài có bốn hệ số: giun, thìa, ruồi, mồi nhử dưới băng; 0 là không bao
giờ cắn. Đây là luật của trò chơi, phỏng theo cách các loài này thường được câu. `drawFish(..., tech)` nhân hệ số
vào trọng số; dưới băng, cột băng thay cho trọng số mùa. Mồi chỉ đổi được lúc `aim` (nút trên thẻ câu, phím
`1` `2` `3`) và được nhớ ở `fish.bait`.

| Mồi | Lúc `wait` |
| --- | --- |
| Giun · phao | Phao rung khi cá rỉa, chìm hẳn thì giật. |
| Thìa xoay | Giữ `E` kéo thìa về 1,1 m/giây; cá chỉ đuổi khi thìa đang chạy và tự mắc câu. Kiểu Thủ công: nới tay trong 0,55 giây cá đớp thì tuột. Về tới bờ mà không có cá thì quăng lại. |
| Ruồi khô | Trôi theo dòng (`FLOW`: ghềnh 0,5, vực 0,28, ao 0,05 m/giây), hết 5 m thì thu về. Cửa sổ giật ngắn bằng 0,65 lần giun. |

## Câu băng

- `aim` chọn chỗ cách nơi đứng 2,4–4,5 m → `drill` (giữ `E` 3,2 giây, thả tay thì dừng) → `aim` ở miệng lỗ → `cast`
  thả mồi thẳng xuống. Người chơi ngồi cách lỗ 1,05 m (`sitByHole` trong `main.js`).
- Cần ngắn 0,75 m. Khi `hooked`, phao đứng yên ở miệng lỗ và `S.dist` là số mét dây dưới băng.
- Mỗi chỗ một lỗ, giữ tới khi băng tan (`setWinter`), không lưu qua lần tải lại. Khoan dở mà bỏ đi thì không còn lỗ.
- Mùa đổi giữa lúc đang câu (`checkIce`): cất cần, đưa người chơi về bờ và nói vì sao.

## Giữ cá và nướng

- `keepWhy(id, cm)`: rỗng là giữ được, không thì là lý do phải thả. Cỡ tối thiểu ở `KEEP_MIN`. Cá hồi con, cá hồi
  Bắc Cực và các loài nhỏ luôn được thả.
- Giỏ (`fish.creel`, `'id:cm'`) chứa `CREEL_MAX` = 2 con.
- `grill.js`: que cắm phía đông đống lửa (`GRILL`). `first` → `turn` → `second` → `done`, mỗi mặt 18 giây ở lửa vừa.
  Lửa tắt thì ngừng chín, cá đã chín vẫn gỡ ra ăn được. Để quá lâu chỉ cháy cạnh. Cá chỉ rời giỏ khi ăn, nên tải lại trang giữa chừng không mất cá.
- Nhật ký `g:<loài>` một lần mỗi loài; `me.firsts` có `grill` và `ice`.

## Máy trạng thái (`fishing.js`)

```
off → aim → cast → wait → hooked → landed → release | keep → aim
      aim → drill → aim          (câu băng)
```

- `wait`: 0–3 lần rỉa, rồi cắn câu với một cửa sổ để giật: 2,6 giây ở Thư giãn, 1,5 giây ở Thủ công.
- `hooked`: cá chạy và nghỉ, dây căng. Thư giãn nới cuộn khi cá chạy và giới hạn độ căng ở 0,86. Thủ công
  mất cá khi căng quá 1,0 trong 1,1 giây, hoặc chùng 6 giây.
- `landed`: cá được cầm trước camera, cá càng nhỏ càng gần.
- `release`: thả về nước, bơi đi, rồi bị xoá.
- `leave()` ở bất kỳ trạng thái nào: thu dây rồi `off`. Bỏ đi thì `end()` ngay.
- Cá được bốc (`drawFish`) lúc cắn câu và **chỉ được ghi khi `landed`** (`record` trong `fishui.js`):
  - `fish.seen`, `fish.first` (`'id|chỗ|mùa|buổi|cm'`, một lần), `fish.best`, `fish.count`;
  - nhật ký `a:<id>` một lần.
- Thu dây là giữ E hoặc giữ nút (`reel(true/false)`), không phải bấm liên tục. Nút giữ trạng thái giữ khi
  ngón tay trượt ra (pointer capture).

## Mô hình cá (`fishmodel.js`)

- Mười họ thân, mỗi họ có mặt cắt và cách xếp vây riêng; có mắt, râu, gai cá gai.
- Lớp da vẽ trên canvas 1024×512 mỗi loài, quấn theo uv (u dọc thân, v quanh thân).
  - Vảy thật: lưới vỏ sò chồng nhau, cỡ theo họ (`SCALE`), vẽ từ đuôi lên trong bump map để mỗi vảy đè vảy
    sau. Đầu không có vảy.
  - Mép nắp mang nổi với màu đỏ của mang, có lỗ mũi.
  - Lưng sẫm bụng sáng, ánh sườn ở cá bạc, lốm đốm mịn.
  - Cá da trơn (cá tuyết sông, chình, cá bống, cá gai) có vân nhăn mềm thay vì vảy.
- Vật liệu thân là `MeshPhysicalMaterial`: clear coat (lớp nhớt), vảy nổi, ánh ngũ sắc màng mỏng ở cá bạc.
- Vây: màng trong mờ mỏng dần ra mép giữa các tia sẫm hơn, tia rẽ đôi gần mép, mép sờn.
- Mắt: viền, mống sợi, đồng tử, đốm ướt, clear coat.
- Bơi: sóng chạy dọc thân trong vertex shader theo họ (`SWIM`). Cá đang cầm quẫy rồi nằm yên; giảm chuyển
  động thì cá đứng yên.
- Lưu đệm theo loài (hình học và texture). Xem tất cả ở `tools/labs/fish-lab.html`.

## Bách thư cá (`fishbook.js`)

- Ảnh nhỏ và mô hình loài được vẽ bằng chính renderer của trang vào một render target ngoài màn hình rồi
  đọc lại (`readRenderTargetPixels`) vào canvas. Không có ngữ cảnh WebGL thứ hai.
- Mô hình vẽ lại nhiều nhất khoảng 30 lần một giây, chỉ khi đang hiện, và dừng khi đổi tab hay trang.
- Cá trong thung lũng chưa câu được hiện là bản phác sepia (bộ lọc CSS). Mọi chữ đọc được ngay từ đầu.
- Bộ lọc, ô tìm, nút "xoá bộ lọc" khi không có kết quả; giữ vị trí cuộn; nói rõ phạm vi của tình trạng IUCN.

## Lưu trữ

`fish`: `{ seen, first, best, count, mode, bait, creel }`. Bản lưu cũ nạp với các trường này rỗng.
