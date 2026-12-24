# Hoa, luống và vườn

Mã: `js/world/flora.js` (hình học hoa, loài, vườn, cây), `js/core/seasons.js` (`GROW`, `BED_PLAN`),
`js/shaders/tulip.js` (mọi loài hoa, thẻ hoa và lá).

## Mô hình

- **Tulip, hồng, hướng dương, oải hương, cúc hoạ mi, anh túc, cánh bướm và cúc vàng** có hai mô hình. Mô hình xa dùng ở mọi mức. Ở `medium`/`high`, trong
  tầm `flowerLod` của mức hình ảnh (Cao 7 m, Vừa 4,5 m, Nhẹ không có) thì thay bằng mô hình cận cảnh. Hai mô hình dùng chung bộ đệm instance; define
  `LOD_NEAR`/`LOD_FAR` làm mỗi vertex shader bỏ hoa của bên kia.
  - Tulip: sáu cánh khép thành chén.
  - Hồng: trồng thành bụi, nhiều cành mỗi gốc, cánh xếp xoắn ốc.
  - Hướng dương: đĩa hạt mang UV hướng tâm, shader vẽ hoa con thành 21 + 34 đường xoắn cắt nhau.
- `aInfo.x` là loại bộ phận: 0 lá/cuống, 1 cánh tulip, 2 đĩa hạt, 3 cánh hồng, 4 cánh tia (hướng dương,
  cúc), 5 đĩa vàng, 6 cánh anh túc, 7 cánh cánh bướm. Phần lẻ (0 tới 0,4) là số riêng của từng cánh: mỗi
  cánh có tuổi, vết màu loang và độ nhăn khác nhau. Viền cánh nằm ở một chỗ (`outlineAt`), dùng chung cho màu và bóng.
- Thuỷ tiên, giọt tuyết (`daffodilGeo`, `snowdropGeo`), muscari và thạch nam mỗi loài một mô hình, không có bản
  cận cảnh.
- `Geo.ruffle()` làm mép cánh lượn sóng.
- **Cuống cong**: `Geo.tube` có nhiều vòng. Vertex shader uốn mỗi cây theo `bend * y²` (gió cộng độ nghiêng
  riêng) và nghiêng thứ mọc trên cuống theo độ dốc tại chiều cao đó, nên bông hoa trên cuống nghiêng nhìn
  theo hướng nghiêng. `Geo.petal` đặt mỗi cánh và lá hơi lệch góc và cỡ.
- **Bề mặt**:
  - `gloss` thay đổi theo điểm ảnh: lốm đốm, rãnh gân, mép mỏng mờ, đĩa mờ, lá gần như mờ. Nó quyết cả
    độ rộng lẫn độ mạnh của ánh nắng.
  - Có phản chiếu trời yếu ở góc sát.
  - Ánh sáng xuyên qua cánh đậm màu hơn ánh hắt lại, và mạnh nhất khi nhìn về phía mặt trời.
- Viền cánh được cắt theo từng điểm ảnh từ `aUv`.
- Bướm là điểm vẽ trong `butterflyFragment`.

## Luống theo mùa

- `GROW` trong `seasons.js` cho biết mỗi luống mọc tới đâu ở mỗi mùa. Tên luống phải khớp khoá của `GROW`.
  Mỗi luống do `plant()` trong `flora.js` tạo ra và có `{uGrow, uTint}` ở `group.userData.grow[name]`.
- **Luống trước trại** là những dải uốn lượn (`bedWarp`, có bản GLSL trong `terrain.js`), trồng thành từng đám:
  - `BED_PLAN` và `bedFlowerAt(season, x, z)` cho một loài viền thấp chạy đứt quãng;
  - các loài cao hơn mọc theo mảng, chọn theo đất ẩm (`bedWet`, xuống phía suối) hay đất khô (lên phía trại);
  - `patchTone` cho một màu chung cho mỗi đám.

  Mỗi mùa có các loài:
  - xuân: tulip, thuỷ tiên, muscari;
  - hạ: oải hương, anh túc, cánh bướm;
  - thu: cúc vàng, cúc hoạ mi, cánh bướm;
  - đông: thạch nam, giọt tuyết.

  Bụi cắt tỉa (thẻ lá) và đá nhỏ nằm giữa các luống. `flowerHere()` trong `main.js` dùng cùng các hàm
  này, nên Sổ hoa khớp với cái đang trồng.
- **Lối hoa** (`walkBed`/`walkFlowerAt`): luống sâu hai bên lối từ trại tới cổng hồng, một vòng cung trước
  cổng, một thảm quanh mỗi cây anh đào. Mỗi chỗ có hoa cho **mọi** mùa (các luống `g*` trong `GROW`).
  - **Ba tầng** tính từ mép vào (`WALK_PLAN`): viền thấp trồng sát vai nhau, tầng giữa, rồi loài cao phía sau.
    Một tầng có hai loài thì đổi loài theo mảng dài. Mỗi mảng gần như một màu (`patchTone` ở tần số thấp).
  - Ngoài vòng hồng là các luống cong theo vòng, xen dải cỏ cắt ngắn (`LAWN_IN`, `BED_WIDE`, `LAWN_WIDE`). Luống
    thấp ở hai mép và cao ở giữa.
  - Hàng rào cây thấp (`hedges`, luống `gHedge`) chạy sau lưng các luống dọc lối, có chỗ hở để bước qua. Nó
    không chặn người đi.
  - `walkBed` cũng phủ các loài thấp dưới vòng hồng và mọi chỗ đất trống của vườn ngoài vòng đó. Các lối
    đi, khối oải hương, ruộng hướng dương, cổng và gốc cây được chừa ra.
  - Mật độ `want = 16000 * scale`, khoảng chín cây một mét vuông ở `high`. Vòng hồng trồng 50/62/75 bụi
    theo mức.
- Luống ngoài mùa bị tắt hẳn (`mesh.visible` trong `applySeason`). Nhờ vậy mới trả được giá cho số hoa
  thêm. `group.userData.meshes[name]` liệt kê các mesh của mỗi luống.
  - Hướng dương chỉ có vào mùa hè.
  - Mùa đông vòng hồng được nhuộm thành hoa trà đỏ (`uTint`).
- `underTent()` (`world.js`) lọc các luống **sau khi** đã xếp và trước khi dựng mesh, nên không có gì mọc trong lều mà mọi cây
  khác vẫn ở nguyên chỗ.

## Ô trồng và bóng

- `plots()` cắt mỗi luống thành ô 12 m (mô hình cận cảnh: 5 m). Mỗi ô là một mesh có bounding sphere và
  `frustumCulled`, nên ô ngoài khung nhìn hay ngoài camera bóng không bao giờ được gửi tới GPU. Ô cận cảnh
  chỉ hiện khi người xem ở gần (`userData.near`, kiểm tra trong `applySeason`).
- Chi phí hoa gần như toàn bộ là việc **vertex**. Đã thử `THREE.BatchedMesh` với
  `perObjectFrustumCulled`: không nhanh hơn instanced mesh và cần một bản mô hình cho mỗi cây trong bộ
  nhớ, nên không dùng.
- Mỗi luống có mesh xa `castShadow` và vật liệu độ sâu riêng (`flowerDepthFragment`, cùng cách cắt viền,
  cùng `uGrow`), nên hoa có trong bản đồ nắng. Hoa đọc bản đồ tại đỉnh của chính nó, lệch về phía mặt trời.
- Gió: `windBend(..., wind)` trong `tulip.js` (biên độ và các đợt gió theo `uWeather.y`). Vật liệu đổ bóng
  truyền 0, đứng yên.

## Rừng quanh thung lũng

`js/world/forest.js`, `js/shaders/forest.js`. Vân sam và bạch dương, một mô hình mỗi loài, 110/260/420 cây theo
mức. Mọc dày dần về phía chân núi. `gladness()` chừa trại, vườn, sông, các lối đi, các đồi ngắm và khoảng nhìn về
phía bắc. Cành vân sam và lá bạch dương được cắt theo điểm ảnh; bạch dương vàng vào mùa thu và trụi lá mùa đông,
tuyết đọng trên cành vân sam. Bản đồ nắng không tới đây, nên mỗi cây có một mảng bóng mềm trải theo địa hình
(không có ở `low`). Gốc cây chặn người đi (`forest.trunks` trong `BLOCKS`).

## Cây và góc ghế

- Anh đào: `growCherry()` dựng cành rẽ nhánh thật. Thẻ hoa treo dọc cành và chuyển từ hoa sang lá theo
  `uLeaf`. Màu theo mùa lấy từ `CROWN` trong `main.js`.
- `benchNook()` trồng hỗn hợp bốn mùa quanh ghế, chừa mặt ghế, chân ghế và một lối vào hẹp. Có hai bụi
  tròn cắt tỉa (`gShrub`), cánh anh đào rơi trên đất và trên ghế mùa xuân (`gFallen`, một InstancedMesh
  với cánh vẽ trên canvas), và một đèn trên cột (`garden.userData.lantern`). Đèn là `PointLight` cho vật
  dựng, cộng `uLampLight` để đất, cỏ và hoa có cùng vũng sáng ấm, sáng từ chạng vạng.
