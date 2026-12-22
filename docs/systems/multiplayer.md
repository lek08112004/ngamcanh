# Đi cùng bạn (phòng chơi chung)

Mã: `js/core/net.js` (giao thức v1), `js/app/party.js` (giao diện và bạn đồng hành). PeerJS chỉ được tải
khi người chơi bật "Đi cùng bạn".

Mục tiêu do chủ dự án đặt: **khoảng 500 người cùng lúc, chia thành nhiều phòng nhỏ** (tối đa 8 người mỗi
phòng), không phải 500 người một phòng.

## Giao thức

- Phòng là hình sao quanh chủ phòng. Chủ phòng chuyển tin của mọi người cho mọi người.
- **Bắt tay**: `hello` rồi `welcome`, trong vòng 5 giây, không thì đóng.
- **Chủ phòng có các quyền**:
  - khoá phòng;
  - mời một người ra (`kick`);
  - đóng phòng khi đã đủ 8 người;
  - quyết giờ trong ngày, sắc trời và kiểu thời tiết (`w`: `day`, `mood`, `wx`).
- **Danh sách người** có chủ phòng đứng đầu.
- **Kiểm tra mọi tin nhận về**: phiên bản, kích thước, cấu trúc, số hữu hạn, khoảng giá trị, và xô token
  (khoảng 15 vị trí và 1 sự kiện mỗi giây mỗi người).
- **Mất kết nối** thì thử lại hai lần rồi báo "phòng đã đóng". Không chuyển chủ phòng.
- **Chỉ gửi đi** tên, vị trí, hướng nhìn, vài cử chỉ (vẫy tay, thêm củi), và giờ cùng thời tiết của chủ
  phòng. Không có gì của bản lưu, ghi chú, sổ viết, ảnh hay tài khoản.
- Bạn đồng hành là hình capsule. Chuyển động được nội suy từ mười lần cập nhật mỗi giây.

## Đã kiểm tra những gì

| Kiểm tra | Cách làm | Kết quả |
|---|---|---|
| Luật giao thức (phiên bản, cấu trúc, kích thước, số hữu hạn, khoảng, tốc độ, `hello` trong 5 s, khoá, đầy, mời ra, chủ rời, hẹn giờ) | `npm run test:net`: `net.js` chạy trong Node với PeerJS giả, 8 người, mất 20 % tin, trễ 80 ms | 18/18 |
| Trình duyệt thật, WebRTC thật, máy môi giới PeerJS công cộng | `node tests/run.mjs party`: 3 trang game và 1 trang nhẹ, **cùng một máy** | 14/14 |
| Hai mạng khác nhau (Wi-Fi nhà ↔ dữ liệu di động) | chưa làm | |
| Nhiều phòng cùng lúc | chưa làm | |

Hai máy ngang hàng trên cùng một máy nối qua mạng loopback. Điều đó chứng minh mã và giao thức chạy được,
**không** chứng minh hai nhà khác nhau hay một điện thoại dùng dữ liệu di động sẽ nối được.

## Chi phí một phòng (ước tính từ giao thức)

- **Một tin vị trí** khoảng 57 byte dữ liệu ứng dụng.
  - Cộng các header: SCTP khoảng 28 B, DTLS khoảng 29 B, UDP/IP 28–48 B.
  - Cộng ACK của SCTP theo chiều ngược lại.
  - Làm tròn: **khoảng 200 B mỗi tin**.
  - Kênh vị trí không tin cậy (không gửi lại), nên mất tin không sinh thêm lần gửi.
- **Tốc độ**: mỗi người 10 tin vị trí mỗi giây; chủ phòng thêm tin về trời mỗi 2 giây.

| Ai, phòng đủ 8 người | Gửi | Nhận |
|---|---|---|
| Khách | khoảng 2 kB/s (16 kbit/s) | khoảng 14 kB/s (110 kbit/s) |
| Chủ phòng | khoảng 98 kB/s (0,8 Mbit/s) | khoảng 14 kB/s |

Lượng tải lên của chủ phòng tăng theo bình phương số người. Một đường truyền gia đình bình thường gánh được;
trên đường tải lên di động yếu, phòng 8 người có thể giật. Phòng 4–5 người chỉ tốn một phần tư tới một phần
ba con số đó.

## 500 người cùng lúc cần gì

1. **Máy môi giới PeerJS** (chỉ để giới thiệu hai bên). `0.peerjs.com` miễn phí, dùng chung, không cam
   kết sức chứa. Muốn 500 người thì tự chạy PeerServer (gói npm `peer`) và trỏ
   `new Peer({ host, port, path })` vào đó.
2. **TURN**, cho những mạng mà hai trình duyệt không nối thẳng được với nhau (NAT đối xứng, một số nhà mạng
   di động và mạng văn phòng).
   - Không có TURN thì một số người sẽ không vào được phòng.
   - Có TURN thì cặp đó được chuyển tiếp: khoảng 130 kbit/s mỗi khách, khoảng 1 Mbit/s mỗi chủ phòng.
   - Nếu 15 % trong 500 người phải chuyển tiếp: khoảng 10 Mbit/s, khoảng 3 TB một tháng khi dùng hết công suất.
   - **Chưa cài đặt.**
3. **Supabase** (bản lưu, không phải phòng). Mỗi người tải lên cách nhau ít nhất một phút, nên 500 người
   là khoảng 8 lần ghi mỗi giây, mỗi lần vài kB. Kiểm tra giới hạn gói miễn phí trước khi mời nhiều người.

## Thử hai mạng khác nhau (việc của chủ dự án)

1. Mở trang ở nơi cả hai người truy cập được: bản đã triển khai, hoặc một đường hầm tạm.
2. Người A: "Đi cùng bạn" → "Mở phòng mới", gửi mã 6 ký tự qua ứng dụng chat.
3. Người B ở **mạng khác** (ví dụ điện thoại dùng dữ liệu di động, tắt Wi-Fi): "Vào phòng".
4. Ghi lại:
   - có nối được không, mất bao lâu;
   - B có thấy A đi lại không;
   - tiếng vẫy tay có tới không.
5. A đóng tab: trong khoảng 10 giây, B phải báo "phòng đã đóng".
6. Đổi vai, B làm chủ phòng. Nếu một chiều không bao giờ nối được thì cặp đó cần TURN.

## Thử tải trên môi trường thử (không dùng máy môi giới công cộng, không dùng dự án production)

- PeerServer riêng trên máy thử, trình duyệt headless hoặc máy ngang hàng Node mở 60–70 phòng 8 người.
- Đo:
  - CPU và bộ nhớ của máy môi giới;
  - thời gian nối;
  - số tin mỗi giây của mỗi chủ phòng;
  - số tin bị mất.
- Không bao giờ chĩa bài thử như vậy vào `0.peerjs.com` hay dự án Supabase thật.
