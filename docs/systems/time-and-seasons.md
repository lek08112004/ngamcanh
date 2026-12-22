# Thời gian, mùa và mùa đông

Mã: `js/core/seasons.js` (lịch và đồng hồ, không có mã vẽ), `applyDay()` và `applySeason()` trong `js/main.js`.

## Một con số cho thời gian

- `WorldClock.hour` (0..24) là nguồn duy nhất.
  - `skyAt(hour)` cho `day` và `dusk`, lấy từ bảng `SKY_KEYS`.
  - `sunAt(hour)` cho hướng mặt trời: mọc ở đông, qua phía nam, lặn ở tây bắc.
  - `partAt(hour)` cho tên buổi: Bình minh, Buổi sáng, Buổi trưa, Buổi chiều, Hoàng hôn, Ban đêm.
- **Mặc định đồng hồ tự chạy**, bắt đầu từ giờ thật trên máy người chơi.
  - Một ngày đêm dài `DAY_SECONDS` (16 phút), mỗi bình minh sang mùa mới.
  - Giao diện có một thanh trượt `#timeSlider`, nút chạy/dừng `#autoDay` (lưu ở `settings.flow`) và nút
    đồng hồ `#qTime`. Phím N tua tới buổi kế tiếp trong `PHASES` (sáng, hoàng hôn, đêm) qua `clock.setPhase`.
- `?time=`, `?hour=` hoặc `?season=` trên địa chỉ ghim đồng hồ. Thuyền Mây và Đài thiên văn giữ đồng hồ (`clock.hold`).
- `applyDay()` biến đồng hồ thành mọi giá trị ánh sáng, sương và trời mỗi khung hình, rồi gọi `applySeason()`.
- `clock.weights` là tỉ lệ pha trộn bốn mùa (tổng bằng 1). Shader thấy mùa qua `uniform vec4 uSeason`
  (khai báo trong `curvesGLSL`) và hoàng hôn qua `uDusk` (trong `auroraGLSL`).
- **Nghỉ** là việc người chơi chọn, không tự xảy ra: `WorldClock.restPlan(to)` và `restTo(plan)` (xem
  [`home.md`](home.md)). Thời gian chỉ tiến, nhiều nhất 24 giờ. Mùa chỉ đổi khi đồng hồ đang tự chạy và
  giấc nghỉ đi qua một bình minh, mỗi lần một mùa.

## Đường bóng núi

- Khi mặt trời thấp, mỗi chỗ trong thung lũng thấy hoặc không thấy mặt trời qua đỉnh núi phía có mặt trời
  (`sunReachAt` trong `shaders/light.js`, dùng trong `sunShadow`/`sunShadowSoft`).
- `ridgeFor()` trong `main.js` đi từ trại theo hướng mặt trời trên `terrainH + mountainRise`, giữ đỉnh
  thấy cao nhất (`uRidge`: độ cao và khoảng cách, lưu đệm theo từng một phần ba độ).
- Shader so độ cao mặt trời với đỉnh đó nhìn từ điểm đang vẽ, nên bóng râm bò dần qua thung lũng từ phía
  có mặt trời thay vì tắt đồng loạt.
- `uSunFlat.w` bật chế độ này ở `medium`/`high`. Mức `low` dùng một hệ số chung `uSunReach`.
- Đèn mặt trời của three.js nhận giá trị tại chỗ người xem. Đỉnh núi được đo từ trại: càng xa trại về
  phía đông hay tây thì đường bóng càng gần đúng.
- Đỉnh `uRidge` trượt dần tới giá trị mới chứ không nhảy.

## Bình minh khác hoàng hôn

- `uMorn` (trong `shared.aurora`, bằng 1 trước trưa) đổi bảng màu lúc mặt trời thấp:
  - `DAWN_SUN/AMB/FOG` trong `main.js`;
  - bảng màu bình minh của trời (`daySky`) và của bóng phản chiếu trên nước.
- Núi có ba bản đồ thấy-nắng nướng sẵn, trộn theo `uDusk` và `uMorn`:
  - `uMtnMap.a` cho mặt trời 9:00;
  - `uMtnDusk.r` cho mặt trời 17:36;
  - `uMtnDusk.g` cho mặt trời 6:24.

## Bản đồ bóng theo mặt trời

- Bản đồ bóng được vẽ lại khi mặt trời đã đi một phần hai mươi độ hoặc khi mùa đang đổi (`shadowSettle`
  trong `applyDay`, nhiều nhất mỗi khung thứ hai). Khi thời gian chạy, việc này xảy ra khoảng tám lần một
  giây, mỗi bước nhỏ tới mức không thấy.
- Vật liệu độ sâu của vật đổ bóng giữ gió đứng yên (`uTime` bằng 0), nếu không tán cây và bông hoa sẽ
  lệch một cơn gió khác ở mỗi lần vẽ và bóng sẽ nhấp nháy.
- Trong nhà gỗ, bóng của bếp lò vẽ lại mỗi khung.

## Mùa đông

- **Tuyết trên vật dựng**: `snowy()` trong `main.js` thêm vài dòng vào mọi `MeshStandardMaterial` ngoài
  trời.
  - Bề mặt quay lên trời thành trắng, mép rách theo nhiễu, mức tuyết theo `uSnowCover` (trọng số mùa đông).
  - Mã này nối sau `onBeforeCompile` sẵn có của vật liệu và có `customProgramCacheKey` riêng.
  - Cùng chỗ đó làm vật ướt khi mưa (`uWetCover`, xem [`weather.md`](weather.md)).
- **Suối đóng băng**: nhánh nước của shader mặt đất có màu băng xám lam, vết nứt, tuyết dồn về bờ, ánh mờ
  đứng yên. Giữa mùa đông nước chảy không được tính nữa. Suối im tiếng và đi lên được (`wetAt` trả false).
- **Thực vật**: luống trồng ngoài mùa bị tắt hẳn (`mesh.visible`). Vòng hồng được nhuộm thành hoa trà đỏ
  (`uTint`). Xem [`flowers.md`](flowers.md).
- **Người tuyết** chỉ hiện khi trọng số mùa đông trên 0,5 (xem [`animals.md`](animals.md)).
