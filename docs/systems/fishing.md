# Câu cá và Bách thư cá

Mã: `js/fishing/fishdata.js` (dữ liệu, nguồn, chỗ câu, `drawFish()`), `fishmodel.js` (mô hình),
`fishing.js` (cần, dây, phao, máy trạng thái), `fishui.js` (thẻ câu, đồng hồ căng dây, thẻ cá, ghi vào bản
lưu), `fishbook.js` (Bách thư cá), `js/world/fishcamp.js` (bến câu).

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
- Mùa đông nước đóng băng, không câu được; nút nói rõ vì sao.
- **Bến câu** (`fishcamp.js`):
  - sàn ván từ sau chỗ đứng 0,7 m ra quá mép nước, cọc ở chỗ sàn cao hơn bờ;
  - ghế xếp, hộp đồ câu mở với mồi giả, xô thiếc, cọc chữ Y gác cần dự phòng, vợt;
  - bến Ao lặng có thêm biển tên (canvas, phông Times New Roman vì Georgia không có dấu tiếng Việt) và đèn
    bão phát sáng từ chạng vạng (emissive, không phải đèn).

  Cỏ chừa sàn ra. Bến nằm trong `BLOCKS` và `CAT_BLOCKS`, có tuyết trên mặt mùa đông, không có bóng nắng
  (nằm ngoài bản đồ đã khớp).

## Máy trạng thái (`fishing.js`)

```
off → aim → cast → wait → hooked → landed → release → aim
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

`fish`: `{ seen, first, best, count, mode }`. Bản lưu cũ nạp với các trường này rỗng.
