# Thời tiết

Mã: `js/world/weather.js` (lớp `Weather`, không có mã vẽ), nơi đọc trong `applyDay()` của `js/main.js`,
`js/shaders/light.js` (`uWeather`), `js/shaders/weather.js` (mưa, tuyết rơi).

## Trạng thái

| Kiểu | Gió | Ghi chú |
|---|---|---|
| `clear` (quang) | 0,15 | |
| `cloudy` (nhiều mây) | 0,5 | |
| `fog` (sương mù) | 0 | |
| `rain` (mưa) | 0,65 | Mùa đông thành tuyết |
| `snow` (tuyết) | 0,35 | Ngoài mùa đông thành mưa |

- Mỗi kiểu kéo dài 240 tới 540 giây chơi, rồi kiểu kế tiếp được bốc theo tỉ lệ của mùa.
- Đổi kiểu thì chuyển dần trong 40 giây. Khi đồng hồ bị giữ thì thời tiết cũng đứng yên.
- `weather.wet` ngấm dần trong khoảng 90 giây mưa (`SOAK`) và khô trong khoảng 240 giây (`DRY`). Mùa đông
  không bao giờ ướt.
- `settings.weather`: `'auto'` hoặc `'clear'` ("Luôn quang đãng"). Đây là cài đặt của máy, nằm trong `DISPLAY`.
- Trong phòng chơi chung, kiểu thời tiết của chủ phòng được theo. Tin `w` mang `wx`, kiểm tra theo `KINDS`.
- `?debug=1&weather=<kiểu>` ghim thời tiết và nhảy ngay tới đó.

## Những gì đọc nó

- **Ánh sáng** (`applyDay`):
  - nắng trực tiếp nhân (1 − 0,78 × mây);
  - ánh trời ngả xám;
  - màu sương xám và tối đi dưới mây;
  - độ dày sương `base * (1 + 0.6 mây + 3.5 sương)`.
- **Núi**: `shared.uMist` cộng cùng độ dày sương đó, nên dãy núi và thung lũng mờ đi cùng nhau.
- **Trời**:
  - `uOvercast`: hạ ngưỡng mây, đáy mây xám, một màn xám; ban đêm che sao và cực quang.
  - `uMistSky`: phần trời thấp lấy màu sương, để đồi không bị cắt sắc trên nền xanh.
  - Sao nhân (1 − 0,9 × mây), cực quang nhân (1 − 0,85 × mây).
- **Mưa**: `createRain` trong `world.js`, `LineSegments`, số giọt 700/1500/2600 theo mức, quấn quanh người đi,
  `renderOrder` 6.
- **Tuyết rơi**: `uAmount` = trọng số mùa đông × `weather.snow`.
- Cả mưa lẫn tuyết bỏ qua hộp của lều (`SHELTER` trong `shaders/weather.js`, `uShelter`/`uShelterY`). Một
  vệt bị ẩn nếu một đầu ở trong, hoặc đuôi của nó đã xuyên qua mái. Nhà gỗ là lớp riêng nên không có mưa.
- **Âm thanh**: `audio.setRain` (nhiễu đã lọc và tiếng lộp độp) đi qua bộ lọc ngoài trời, nên trong nhà gỗ
  và lều đóng cửa nghe nhỏ và đục.
- **`uWeather`** là thành viên của `shared.light`, nên mọi shader include `lightGLSL` đều nhận được. Bốn
  thành phần: x ướt, y gió, z mây, w mưa. Mùa đông thì x và w bằng 0.
  - **Mặt đất** (`terrain.js`):
    - đất trống, sỏi, đá tối đi nhiều hơn thảm cỏ;
    - đất đã ngấm thì vũng nước đọng trên lối sỏi, lối lên đồi và một ít trong luống. Mặt vũng phản
      chiếu trời với pháp tuyến phẳng, tối hơn trời; khi đang mưa có vòng gợn của từng giọt, chỉ ở gần;
    - đá và sỏi ướt có ánh sát (chỉ ở gần, không thì đá xa thành màu bạc).
  - **Cỏ và hoa** đung đưa rộng hơn khi có gió, và các đợt gió lăn qua đồng cỏ (`windBend(..., wind)`).
  - **Bóng mây**: nhiều và đậm hơn theo độ phủ mây. Tốc độ cố định, vì nhân một thời gian chạy dài với một
    hệ số thay đổi sẽ làm mây chạy vụt đi.
  - **Nước** (`skyReflect`): phản chiếu màu xám của mây khi trời phủ mây.
- **Vật dựng** tối đi và bóng lên theo `uWetCover`, trong cùng đoạn mã với `snowy()`.

## Kiểm tra

- `node tests/run.mjs weather` kiểm tra các phần sau:
  - pha trộn, độ dài mỗi kiểu, mưa/tuyết theo mùa, "Luôn quang đãng";
  - nắng và sao dưới mây, trong nhà gỗ, tiếng mưa, chủ phòng;
  - gió theo kiểu, đất ngấm rồi khô, mùa đông không ướt, `uWeather` tới shader.
- `node tools/weathershots.mjs` chụp cùng các góc dưới từng kiểu thời tiết.
- Còn thiếu, xem [`../known-issues.md`](../known-issues.md).
