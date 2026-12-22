# Âm thanh

Mã: `js/audio/audio.js` (bộ trộn và mọi lớp âm thanh), `js/audio/music.js` (vĩ cầm tổng hợp, bộ xếp câu nhạc).
Không có file âm thanh: mọi thứ được dựng bằng Web Audio.

## Bộ trộn

- **Hai mức do người chơi chỉnh**:
  - nhạc (`musicBus`): nền dịu, chuông, vĩ cầm;
  - thung lũng (`ambBus`): gió, suối, chim, lửa, mưa.
- Tiếng báo của trò chơi, bước chân và câu cá đi thẳng vào master.
- Nhạc lùi xuống 35 % khi có một dòng thoại đang hiện, và khi ở Đài thiên văn (`setDuck`).
- Trong Thuyền Mây, mọi tiếng của thung lũng tắt (`setAway`); game có bus và âm lượng riêng
  (`js/voyage/sound.js`).
- **Chỗ trú** (`audio.setShelter`: `'out'`, `'cabin'`, `'tent'`, `'tentShut'`) và `audio.setIndoor` cho tiếng
  ngoài trời (gió, suối, chim, mưa) qua một bộ lọc thông thấp, nên trong nhà nghe như qua tường.
- **AudioContext** chỉ khởi động sau lần chạm đầu tiên, theo chính sách trình duyệt. Trong dùng thật, đó là
  nút ở màn chào.
- **Các lớp**:
  - gió, lửa (tí tách theo mức lửa), nền dịu, chuông, chim, bước chân, suối, mưa;
  - sủa và thở của Bơ (`bark`), rừ rừ và tiếng chào của Choco;
  - lật trang (`page`), rót trà (`pour`), ấm reo (`teaK`: cái to hơn giữa ấm ngoài trời và ấm trên bếp lò).

## Vĩ cầm (`music.js`)

- **Cách dựng tiếng**:
  - một sóng tuần hoàn: hài âm khoảng 1/n^1,08, các hài lẻ thấp được nâng, phần trên bị cắt dần;
  - ba đỉnh thân đàn: 280, 480, 2900 Hz;
  - nhiễu vĩ qua bộ lọc dải;
  - rung 5,6 Hz, vào sau tiếng bật;
  - luyến trong một câu.
- **Câu nhạc** viết sẵn (sáu dáng trên hợp âm của nền dịu), xếp lịch trên đồng hồ AudioContext trước 1,2 giây.
  Mỗi lần nghỉ dài 3–10 phách. Sau khi tab bị ẩn, nhạc bắt đầu lại từ hiện tại, không phát bù.
- **Chế độ** (`settings.music`, cài đặt của máy): vĩ cầm một mình, vĩ cầm và nền dịu, nền dịu và chuông
  (mặc định, tiếng cũ), chỉ thiên nhiên.
- **Đo ngoại tuyến** (`tools/labs/music-preview.html?measure`): đỉnh −8,6 dBFS, không cắt đỉnh, không NaN,
  im lặng sau câu cuối.
- **Chưa ai nghe thử.** Giao diện ghi là "violin tổng hợp", và nó không phải mặc định.

## Kiểm tra

- `node tests/run.mjs music` dựng vĩ cầm ngoại tuyến và kiểm tra:
  - mức, cắt đỉnh, các quãng nghỉ, im lặng;
  - các chế độ, các mức âm lượng;
  - tab bị ẩn, tắt tiếng, nhạc nhỏ lại khi câu cá.
- `node tests/run.mjs audio` đo mức và phổ của từng lớp (`tools/labs/audio-probe.html`).
- Các bộ này đo được cắt đỉnh và cân bằng giữa các lớp. Chúng không nói được tiếng có hay không.
