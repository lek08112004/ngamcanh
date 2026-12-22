# Giới hạn đã biết và việc chưa làm

Danh sách thật lòng, để người làm tiếp không phải đoán. Việc gì xong rồi thì xoá khỏi đây và ghi vào
`CHANGELOG.md`.

## Việc chưa làm (theo thứ tự nên làm)

1. **Thiên văn, nửa sau** (người phụ trách phần thiên văn; xem [`astronomy-guide.md`](astronomy-guide.md)):
   - tuyến Argonaut và Ariadne (tìm nguồn trước);
   - chưa làm lại mô hình Hệ Mặt Trời (hiện chỉ mở được ở thời điểm của Đài);
   - sơ đồ nhật thực và nghịch hành trong bài khám phá còn đơn giản (có ghi);
   - chưa có nhạc cho trò chơi, chỉ có tiếng báo, và chưa ai nghe tiếng báo;
   - chơi bằng cảm ứng mới thử trong cửa sổ 1280 px, chưa thử trên điện thoại.
2. **Thời tiết, phần còn lại**:
   - hoa và lá cỏ chưa ướt, chưa có giọt nước đọng trên vật dựng, chưa có sấm chớp;
   - cỏ vẫn mọc xuyên qua vũng nước;
   - các đợt gió mới xem qua ảnh tĩnh, chưa xem khi đang chuyển động;
   - chưa đo riêng chi phí của mưa, vũng nước và gió theo từng mức;
   - tiếng mưa mới đo là có mức trên 0, chưa ai nghe.
3. **Tách nốt `main.js`**: camera và đi bộ, giao diện chỗ ngồi và tư thế, giao diện đi cùng bạn. Tách từng
   phần một, chạy toàn bộ kiểm thử giữa các lần.
4. **Trình đọc được bảo vệ cho sách riêng**: Storage riêng tư cộng chính sách cho user id của chủ dự án. Cho
   tới khi có, `private/` không được lên bất kỳ bản công khai nào.
5. **Việc cần chủ dự án làm**:
   - cài SMTP riêng rồi đặt mẫu Magic Link thành mã (xem [`../supabase/README.md`](../supabase/README.md)); chưa có
     SMTP thì bộ gửi có sẵn chỉ gửi tới địa chỉ của nhóm dự án, nên đăng nhập email chưa dùng được cho người chơi;
   - nghe vĩ cầm (`tools/labs/music-preview.html`) và tiếng mưa;
   - thử một phòng giữa hai mạng khác nhau;

## Đo đạc và thiết bị

- Máy duy nhất từng được đo là AMD Radeon 780M. Chưa đo trên điện thoại, card rời hay máy bàn yếu.
- Bố cục điện thoại mới xem trong Chrome headless (ảnh cắt từ cửa sổ khoảng 500 px), chưa xem trên điện
  thoại thật.
- Chưa ai xem trọn một vòng ngày và năm không can thiệp (64 phút). Đồng hồ mới được kiểm tra ở từng giờ
  riêng lẻ, trong hai giây chạy, và với nút tua tới đêm.
- Lần đầu tới vườn bằng dịch chuyển đôi khi khựng 200–400 ms. Cú khựng nằm trong driver, không phải JS,
  chương trình shader hay việc tải dữ liệu lên GPU. Chưa giải thích được.
- Thuyền Mây: mỗi lần mở mất vài giây vì phải dựng lại cảnh và shader (có màn che "Đang thả neo…").
- Thuyền Mây mới được chơi trên một card tích hợp (Radeon 780M) và một cửa sổ hẹp 500 px. Chưa thử trên điện
  thoại thật, card rời hay máy yếu; độ khó chưa có ai ngoài bộ kiểm thử chơi thử.
- Trong Thuyền Mây, dãy mây ở rìa trời nhìn xa hơi giống núi; người lái thuyền là hình đơn giản.

## Hình ảnh

- **Hoa**:
  - tulip, hồng và hướng dương nhìn được ở khoảng cách một sải tay, nhưng vẫn là mô hình dựng với bóng
    vẽ sẵn, không phải ảnh chụp;
  - cúc hoạ mi và oải hương không có mô hình cận cảnh; thạch nam hơi gai khi nhìn gần;
  - giọt tuyết trắng trên nền tuyết nên khó thấy; vài cánh hoa cánh bướm ngả nâu;
  - hoa trà là mô hình hồng nhuộm đỏ, "cúc hoạ mi" là mô hình cúc;
  - đĩa hướng dương là hoạ tiết xoắn ốc vẽ trên một vòm thấp, không có hoa con dựng thật;
  - anh đào là đám thẻ hoa, nhìn gần thì lộ; cành mùa đông còn thưa.
- **Cỏ**:
  - lớp lót dưới chân là màu phẳng, không động theo gió;
  - ở `low`, lá cỏ thật phía trên lớp lót vẫn thưa;
  - búi cỏ xa có răng cưa khi phóng to; vài lá mọc trên đá trơ;
  - bóng cỏ là ước lượng từ trường búi cỏ, nhìn thẳng xuống thấy thành vệt mềm.
- **Đá và núi**:
  - đá lộ giữa đồng cỏ là mảng vẽ, không phải hình khối, và còn viền bậc thang;
  - rừng trên núi phóng to vẫn chỉ là hạt, không thành cây.
- **Mùa đông**:
  - tuyết trên vật dựng là màu theo góc bề mặt, không có độ dày;
  - chó, bạn đồng hành, hoa và cành anh đào không mang tuyết;
  - vết nứt trên băng có thể trông như đường ghép hình.
- **Hoàng hôn**: đường bóng núi vượt qua thung lũng khá nhanh (khoảng 16:40 tới 17:20 trên đồng hồ, chừng
  40 giây thật), và chưa được so với thực tế. Bình minh mới được đánh giá qua hai ảnh chụp.
- **Bóng**:
  - bóng chó, mèo và bạn đồng hành rơi lên đất, cỏ và hoa, nhưng không lên ghế, đá hay nhà gỗ;
  - ngoài trời, con chó không tự đổ bóng lên chính nó.
- **Nhà gỗ**:
  - cửa sổ là cảnh vẽ, không phải thung lũng thật;
  - lửa bếp là một tấm phẳng dùng shader;
  - góc sau bếp ban đêm được nâng sáng bằng một đèn ấm yếu, chưa so với thực tế.
- Nhà gỗ và lều đã chi tiết hơn nhiều nhưng vẫn là khối đơn giản. Cột biển chỉ đường, ghế và thanh rào là
  hộp trơn.
- Trên mặt nước vẽ trên mặt đất, phao và cá thả ra nằm trên một mặt phẳng, không có khúc xạ. Thìa xoay vì
  thế chạy trên mặt nước, không chìm được.
- Câu băng: lỗ băng là một đĩa nước sẫm nằm trên mặt băng, không có chiều sâu. Cá nướng chỉ đổi màu, da không
  phồng hay nứt. Bảng loài thích mồi nào, cỡ giữ lại là luật của trò chơi, không phải luật câu cá thật.
- Lần mở đầu tiên trên một trình duyệt mới, mức `high` mất khoảng 28 giây tới hình đầu tiên (đo trên Radeon 780M,
  Chrome headless, hồ sơ trống): phần lớn là biên dịch shader. Những lần sau trình duyệt đã lưu lại.

## Con vật và nhân vật

- **Choco**:
  - là mô hình thủ tục cẩn thận, không phải mèo quét 3D. Nhìn gần, chân là ống trơn và lông là lớp nhung ngắn;
  - không có IK bàn chân trên dốc; vằn mềm mép, mặt nạ chỉ là vài đường;
  - không nhảy. Chỗ "có nắng" là chỗ cố định, không tính theo nắng thật;
  - tư thế nhào bột, rình, cào, uống, ngáp mới xem qua ảnh tĩnh; xoay vòng và vồ chỉ xem qua nhật ký trạng thái.
- **Bơ**:
  - nhìn ở vài mét thì dễ thương, nhìn sát thì lộ capsule;
  - tư thế ngồi và nằm là gần đúng;
  - có thể đi xuyên qua bạn đồng hành.
- **Bấc**:
  - đứng yên hoàn toàn: không chớp mắt, không vẫy tay;
  - dưới ánh lửa tuyết ngả cam hồng;
  - ổ rơm là một đĩa phẳng; bờ tuyết là bốn ụ.
- Bạn đồng hành là hình capsule. "Dạo vườn" đi theo điểm cố định, không tránh bạn đồng hành.

## Nội dung

- Chuyện về hoa (`story.js`) và chuyện chòm sao (`lore.js`) viết từ kiến thức phổ thông, **chưa đối chiếu
  với nguồn**. Khi đọc lại đã sửa hai chỗ: độ sáng của Rigel và tỉ lệ khoảng cách của Deneb.
- Tiếng Việt trong các bản chuyển ý, hồ sơ cá, chuyện thần thoại và dữ kiện bầu trời chưa có người thạo
  đọc soát.
- Bảng cắn câu là luật trò chơi, không phải sinh học.
- Sao nền mờ, thành viên cụm sao, hình tinh vân và miệng hố nhỏ trong kính là minh hoạ (giao diện có ghi).
  Đêm mùa hè ở 68,4°B chỉ là chạng vạng. Chân trời trong kính phẳng ở 2°.

## Mạng và tài khoản

- Chưa ai thử WebRTC thật giữa hai mạng khác nhau. Chưa có máy chủ TURN, nên một số mạng sẽ không nối được.
- Danh tính ẩn danh sống trong trình duyệt: xoá dữ liệu trang là mất đường vào bản trên mây.
- Chưa có xoá tài khoản (cần hàm phía máy chủ).
- Migration 2 và bài kiểm tra RLS đã chạy trên dự án thật (12/12 `ok`; `tests/live/cloud-rls.mjs` qua). Luồng
  đăng nhập email mới chỉ được kiểm tra với Supabase giả (`tests/mocks/supabase.js`): chưa có SMTP riêng.
- Chưa có tay cầm chơi game.

## Âm thanh

Chưa ai nghe các tiếng sau: vĩ cầm, tiếng mưa, tiếng câu cá, tiếng và nhạc của Thuyền Mây, tiếng mèo. Bộ đo chỉ nói
được về cắt đỉnh và cân bằng, không nói được tiếng nghe có hay không.
