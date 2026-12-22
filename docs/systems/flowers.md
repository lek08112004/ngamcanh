# Hoa, luống và vườn

Mã: `js/world/flora.js` (hình học hoa, loài, vườn, cây), `js/core/seasons.js` (`GROW`, `BED_PLAN`),
`js/shaders/tulip.js` (mọi loài hoa, thẻ hoa và lá).

## Mô hình

- **Tulip, hồng và hướng dương** có hai mô hình. Mô hình xa dùng ở mọi mức. Ở `medium`/`high`, trong
  vòng `LOD_NEAR` (7 m) thì thay bằng mô hình cận cảnh. Hai mô hình dùng chung bộ đệm instance; define
  `LOD_NEAR`/`LOD_FAR` làm mỗi vertex shader bỏ hoa của bên kia.
  - Tulip: sáu cánh khép thành chén.
  - Hồng: trồng thành bụi, nhiều cành mỗi gốc, cánh xếp xoắn ốc.
  - Hướng dương: đĩa hạt mang UV hướng tâm, shader vẽ hoa con thành 21 + 34 đường xoắn cắt nhau.
- `aInfo.x` là loại bộ phận: 0 lá/cuống, 1 cánh tulip, 2 đĩa hạt, 3 cánh hồng, 4 cánh tia (hướng dương,
  cúc), 5 đĩa vàng.
- Thuỷ tiên, anh túc, cánh bướm, cúc vàng, giọt tuyết (`daffodilGeo`, `poppyGeo`, `cosmosGeo`, `mumGeo`,
  `snowdropGeo`) mỗi loài một mô hình, không có bản cận cảnh. Muscari và thạch nam cũng vậy.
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
  - `walkBed` cũng phủ các loài thấp dưới vòng hồng và mọi chỗ đất trống của vườn ngoài vòng đó. Các lối
    đi, khối oải hương, ruộng hướng dương, cổng và gốc cây được chừa ra.
  - Mật độ `want = 16000 * scale`, khoảng chín cây một mét vuông ở `high`. Vòng hồng trồng 50/62/75 bụi
    theo mức.
- Luống ngoài mùa bị tắt hẳn (`mesh.visible` trong `applySeason`). Nhờ vậy mới trả được giá cho số hoa
  thêm. `group.userData.meshes[name]` liệt kê các mesh của mỗi luống.
  - Hướng dương chỉ có vào mùa hè.
  - Mùa đông vòng hồng được nhuộm thành hoa trà đỏ (`uTint`).
- `underTent()` (`world.js`) lọc các luống **sau khi** đã xếp, nên không có gì mọc trong lều mà mọi cây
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

## Cây và góc ghế

- Anh đào: `growCherry()` dựng cành rẽ nhánh thật. Thẻ hoa treo dọc cành và chuyển từ hoa sang lá theo
  `uLeaf`. Màu theo mùa lấy từ `CROWN` trong `main.js`.
- `benchNook()` trồng hỗn hợp bốn mùa quanh ghế, chừa mặt ghế, chân ghế và một lối vào hẹp. Có hai bụi
  tròn cắt tỉa (`gShrub`), cánh anh đào rơi trên đất và trên ghế mùa xuân (`gFallen`, một InstancedMesh
  với cánh vẽ trên canvas), và một đèn trên cột (`garden.userData.lantern`). Đèn là `PointLight` cho vật
  dựng, cộng `uLampLight` để đất, cỏ và hoa có cùng vũng sáng ấm, sáng từ chạng vạng.
