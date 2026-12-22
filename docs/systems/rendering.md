# Dựng hình

Mã: `js/main.js` (renderer, chuỗi hậu kỳ, `applyDay`), `js/world/world.js`, `js/shaders/*`, `js/world/movers.js`.
Hoa có tài liệu riêng: [`flowers.md`](flowers.md).

## Shader

| File | Dùng cho |
|---|---|
| `common` | Nhiễu |
| `sky`, `milkyway`, `aurora` | Bầu trời, Ngân Hà, cực quang |
| `terrain` | Mặt đất. Kèm `curvesGLSL`: bản GLSL của `terrainH` và các hàm đồng cỏ dùng chung |
| `water` | Phản chiếu trời trên nước (`skyReflect`, mờ xám dưới mây) |
| `grass` | Cỏ |
| `tulip` | Mọi loài hoa, thẻ hoa và lá |
| `mountains` | Núi |
| `light` | Bản đồ nắng tĩnh, bóng mây, bóng vật di chuyển, `uWeather` |
| `fire` | Lửa |
| `post` | Màu cuối, xoá phông, quầng sáng |
| `weather` | Mưa và tuyết rơi, vùng che (`SHELTER`) |

## Núi

`createMountains` và `bakeMountainMap` dựng một vòng lưới núi và một bản đồ nướng một lần lúc tải trang:

- `rg`: pháp tuyến mượt;
- `b`: chỗ trũng (che sáng);
- `a`: thấy nắng hay không, tìm bằng cách đi về phía mặt trời trên trường độ cao.

Shader không bao giờ dùng pháp tuyến đỉnh. Vân đá là bump mapping theo đạo hàm màn hình; các tầng nhiễu
mờ đi khi nhỏ hơn một điểm ảnh. Trên chân đồi nhìn nghiêng, nhiễu sống núi và tán rừng mờ sớm hơn phần
còn lại (theo `px`), và bản đồ nướng được đọc bằng B-spline bậc ba (`mapSmooth`, khi `MTN_Q > 0`). Vỉa đá
thay đổi theo khối núi: ba góc nghiêng, trộn bằng một nhiễu chậm. Trên vách có rãnh nước chạy dọc (`chute`), gờ
đá mang cỏ (`ledge`), và dưới chân vách là bãi đá vụn (`scree`). Các rãnh dùng hai lưới nhiễu đặt lệch nhau
(`vnoise3b`): một lưới thì vách lộ ra các ô vuông.

## Đồng cỏ

- `meadowColor()`, `rockMask()` và `tulipBed()` nằm trong `curvesGLSL`, dùng cho **cả** shader mặt đất và
  vertex shader của cỏ, nên lá cỏ và mặt đất cùng màu.
- Cỏ là ba ô lặp lồng nhau đi theo người: lớp mịn ở gần, lớp chính, lớp thưa ở xa. Hàm dựng là
  `createGrass(shared, rng, layers, cabin, roofCount, msaa)`. `shared.uGrassFar` cho mặt đất biết lá cỏ
  thật tới đâu.
- Mỗi instance là một **thẻ rộng bằng bốn lá**. Fragment shader cắt ra ba lá mảnh, hoặc hai lá và một
  cuống hạt, trên từng điểm ảnh. Có MSAA thì dùng alpha-to-coverage (`A2C`), không thì cắt cứng.
- **Lớp lót dưới chân** (`under` trong shader mặt đất): ở gần và khi nhìn xuống, mặt đất được vẽ như một
  lớp mầm ngắn (một mầm mỗi ô, ba cỡ ô, góc và độ dài ngẫu nhiên), nên mắt thấy cỏ giữa các lá chứ không
  thấy đất trơ. Mức nào cũng có; chỉ điểm ảnh gần và nhìn xuống mới tốn.
- **Bóng cỏ** (`medium`/`high`): mặt đất dưới thảm cỏ bị che theo trường búi cỏ lệch về phía mặt trời,
  chia vệt theo hướng nắng (`TERRAIN_Q > 0`). Phần dưới mỗi lá bị che bởi búi phía mặt trời (`GRASS_SELF`).
  Lá cỏ không có trong bản đồ bóng.
- **Cỏ xa** (`farS`): ngoài tầm lá cỏ thật, chỗ tra màu bị một nhiễu mịn hơn làm lệch để mép các mảng gãy vụn, thêm
  búi cỏ và những đám bụi thấp.
- Cỏ trong vườn được cắt ngắn; lối sỏi không có cỏ.
- Cỏ không mọc trong hình chữ nhật của lều và trên sàn các bến câu.

## Vật dựng và ánh sáng

- Nhà gỗ, lều, đá, hàng rào, bạn đồng hành dùng `MeshStandardMaterial`, chiếu bằng đèn three.js. `applyDay`
  khớp các đèn đó với uniform của shader. three chia cho π, nên `sunLight.intensity = 9.1` và
  `hemi.intensity = π`. **Đổi `SUN`, `DAY_AMB` hay các đèn thì đổi cả hai bên**, không thì nhà gỗ và cỏ lệch màu.
- Lúc mặt trời thấp, trại nằm trong bóng núi và chỉ nhận ánh trời. Ánh trời được tăng khi mặt trời thấp
  (`amb *= 1 + 1.3 k d`, buổi trưa không đổi).
- Mắt thích nghi (`eyeAdapt`): ban ngày trong bóng râm hay dưới mây dày, độ phơi sáng tăng tới +45 %,
  chuyển dần trong khoảng 1,6 giây. Ban đêm, trong nhà gỗ và trong lều thì không.
- Ban ngày lửa trại chỉ sáng bằng một nửa (`uDay` trong shader lửa), không thì quầng sáng biến nó thành cột sáng.

## Bóng

- **Bản đồ nắng tĩnh**: camera bóng được **khớp** lại ở mỗi lần vẽ (`fitSunShadow` trong `main.js`).
  - Nó bao quanh `SHADOW_BOXES` nhìn từ mặt trời: nhà gỗ, trại và các luống cạnh đó; vườn và lối đi; lên
    tới tán anh đào.
  - Cạnh dài từ khoảng 26 m (nắng sớm) tới khoảng 100 m (trưa).
  - Near/far giữ 60/400, vì `light.js` giả định độ sâu 340 m. `normalBias` theo cỡ texel.
  - Cỡ camera đổi theo bậc 4 m có trễ, tâm đặt trên lưới texel, nên cỡ texel đứng yên lâu.
- `sunShadowSoft`:
  1. tìm vật đổ bóng (5 lần lấy mẫu; ngoài nắng trống thì dừng ở đó);
  2. lọc bằng tám lần đọc song tuyến, bán kính lớn dần theo khoảng cách từ vật đổ bóng tới điểm
     (1,1 tới 5 texel): nét ở chân cuống hoa, mềm dưới tán cây.
  - Bán kính hẹp nhất tăng theo 1/sin(độ cao mặt trời): 1,1 texel buổi trưa, tới 3,4 lúc gần hoàng hôn.
- Vật dựng dùng `PCFSoftShadowMap`. Chỗ khuất nắng, ánh trời hơi ngả lam (`shadeSky`) để bóng không xám phẳng.
- **Vật di chuyển** (`movers.js`): chó, mèo và bạn đồng hành đổ bóng vào một bản đồ độ sâu trực giao riêng.
  - Bản đồ rộng 22 m, 1024 điểm ở `high` và 768 ở `medium`, quanh người xem, vẽ lại mỗi khung chỉ với
    các mesh đó.
  - `moverShadow()` trong `light.js` nhân nó vào bóng nắng (dùng bốn lần đọc song tuyến), nên mặt đất, cỏ
    và hoa nhận được.
  - Các vật này **không** nằm trong bản đồ tĩnh. Vật dựng (ghế, đá) không nhận bóng này.
  - Mức `low` không có phần này.
  - Vertex shader của cỏ và hoa dùng `sunShadowLite` (một lần đọc thay vì bốn).
- **Tán cây và bụi cắt tỉa đổ bóng**: `cards()` trong `flora.js` gán cho mỗi mesh thẻ một vật liệu độ sâu
  (`cardFragment` với `DEPTH_ONLY`), nên tán anh đào đổ bóng loang lổ.
- Mức `low` không có bản đồ bóng. Bóng dưới hàng tulip được vẽ sẵn trong shader mặt đất (`rowShade`).

## Ống kính, hậu kỳ, dựng sẵn

- **Lấy nét tự động**:
  - Điểm nét là chỗ tia nhìn chạm mặt đất hay hoa (`focusHit`). Ống kính khép khẩu khi chủ thể ở gần, và
    chỉ làm mờ những gì gần hơn điểm nét.
  - Điểm nét mới chỉ được nhận khi giữ yên 0,3 giây (hoặc cách điểm cũ dưới khoảng 25 %), rồi đi theo
    log khoảng cách, nhanh nhất khoảng e^1,6 mỗi giây.
  - Khi khẩu độ gần bằng 0, bước xoá phông bị bỏ khỏi chuỗi.
- **Màu cuối**: tone mapping ACES (hằng số của three) và mã hoá sRGB nằm trong chính `FinalShader`
  (`TONE_AND_OUTPUT`). `OutputPass` của three vẫn trong chuỗi nhưng tắt. Kết quả khớp với chuỗi hai bước,
  lệch nhiều nhất 1/255 (`__av.mergeOutput(false)` để so). Độ phơi sáng được chép từ
  `renderer.toneMappingExposure` mỗi khung. **Đổi tone mapping thì đổi cả `post.js`.**
- **Dựng sẵn shader** (`warmShaders`): three dựng chương trình khi vật liệu được vẽ lần đầu.
  - 600 ms sau khung đầu, trang dựng ở nền bằng `renderer.compileAsync` cho cả hai lớp (thung lũng và
    nhà gỗ), cùng đèn, sương, và **có render target gắn vào**. Biên dịch không có render target thì sẽ
    phải dựng lại.
  - Chương trình độ sâu của đèn bếp lò (cube shadow) và của vật di chuyển cần một lần vẽ phòng ngoài
    màn hình và một lần `movers.render(..., force)`. Lần đó khựng 0,2 tới 0,9 giây khoảng 2 giây sau khi
    tải, lúc thẻ giới thiệu còn trên màn hình.
  - `__av.warm()` cho biết bước này mất bao lâu.
  - Vật gì có vật liệu riêng thì nên có mặt trong cảnh ngay lúc tải (ẩn cũng được).
- **Mất ngữ cảnh WebGL**: trang hiện `#glLost` và tự tải lại khi ngữ cảnh trở lại. three không tự dựng
  lại được cảnh này (bản đồ nướng, render target).

## Nhà gỗ

Bên ngoài (`createCabin`): mỗi cây gỗ là một khối tròn nhô khỏi tường 4 cm, gộp thành một mesh. Đất dốc lên 0,9 m từ
giữa nhà tới mép hiên, nên sàn nhà cao hơn đất ở giữa nhà `CABIN_LIFT` (1,13 m) để cả sàn hiên nằm trên mặt đất;
phía sau lộ móng đá. Có thùng nước mưa ở góc và một ghế ván cạnh cửa.

`home/cabinroom.js`. Mọi mesh **và đèn** trong phòng ở `ROOM_LAYER` (1). `enterRoom` chuyển
`camera.layers` sang lớp đó, nên ở ngoài phòng không tốn gì và ở trong không vẽ gì của thung lũng, kể cả
bước bóng nắng.

Ánh sáng trong phòng:

- `PointLight` của bếp lò, đèn duy nhất đổ bóng. Cube map vẽ lại mỗi khung thứ ba khi bạn ở trong, vị
  trí rung theo ngọn lửa.
- Một đèn hắt không bóng và một đèn ấm yếu sau bếp (`stoveFill`).
- Nến ban đêm, một đèn spot mỗi cửa sổ ban ngày, một đèn bán cầu, đèn dầu treo.

Cửa sổ là cảnh vẽ (trời, sống núi, đồng cỏ tô theo giờ), không phải thung lũng thật.

## Sông

- `streamW` (trong `world.js` và `shaders/terrain.js`, hai bản) rộng 4,5 tới 7,5 m mỗi bên. Ao lặng rộng
  thêm `8 * exp(-((z + 95) / 18)^2)`.
- `terrainH` cho một đáy phẳng rộng bằng sông (`max(2, 0.75 * streamW)`, cả hai bản).
- Nước được vẽ trên mặt đất (không có mặt nước riêng). Ánh lấp lánh ban đêm là những chấm mềm tròn theo
  ô, nhấp nháy.
