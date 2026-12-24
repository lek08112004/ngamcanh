# Lộ trình

**Kết luận.** Thung lũng đã đủ việc để làm. Chỗ yếu là đường vào: lần đầu phải chờ lâu trước một vòng tròn quay, và điện
thoại luôn nhận mức hình thấp nhất. Vì vậy làm đẹp lúc chờ, nâng điện thoại, rồi mới thêm cảnh.

## Việc theo thứ tự

Điểm = Rung động + Tầm với + Vừa sức + An toàn, mỗi mục từ 1 tới 5, là phán đoán chứ không phải số đo. Lỗi và việc chậm
máy đứng trước tính năng mới, dù điểm thấp hơn.

| # | Việc | Vì ai | Điểm | Phụ thuộc | Xong khi |
|---|---|---|---|---|---|
| 1 | **Thung lũng hiện dần**: tranh thay vòng quay, dựng shader trước hình đầu | Khách mới | 17 | Không | Đạt mục "Chứng minh" của kịch bản bên dưới |
| 2 | **Bộ kiểm thử `phone`**: 390×844, cảm ứng | Điện thoại | 14 | Không | Nút không chồng, không tràn ngang |
| 3 | **Điện thoại nét hơn**: tỉ lệ điểm ảnh 1,5, tự về 1 khi chậm | Điện thoại khá | 14 | 2 | Máy thật nét hơn, không nóng sau 10 phút |
| 4 | **Mạng chập chờn vẫn mở nhanh**: quá 3 giây thì dùng bản đã lưu | Người quay lại | 13 | Không | Đạt với máy chủ treo, không trộn mã cũ và mới |
| 5 | **Lời chào người quay lại**: nhắc một việc còn dở, dẫn tới đó | Người quay lại | 16 | 1 | Không đếm ngày vắng |
| 6 | **Cầu vồng sau mưa** khi mặt trời thấp | Mọi người | 16 | Không | Có ở cả ba mức; `medium` chậm thêm dưới 2 % |
| 7 | **Nhiều cách nhìn và nghe**: phím xoay góc nhìn, công tắc giảm chuyển động, chữ thay tiếng, phóng to trang | Người khuyết tật, say chuyển động | 12 | Không | Tới vườn chỉ bằng bàn phím |
| 8 | **Đối chiếu nguồn** chuyện hoa và chòm sao | Người đọc kỹ | 13 | Không | Mỗi chuyện có nguồn hoặc bị bỏ |
| 9 | **Tách `main.js`**: đi bộ và camera trước | Người làm tiếp | 6 | 3, 7 | Kiểm thử đạt, tốc độ không đổi |

## Kịch bản việc 1: Thung lũng hiện dần

**Một câu.** "Mở trang đã thấy tranh một thung lũng đúng giờ chỗ mình, rồi bức tranh thành thật."

**Phân cảnh**

- Mở: tranh SVG đúng giờ và mùa phủ màn hình, mới có trời và đất, dưới là thanh tiến độ.
- Cao trào: mỗi bước dựng thật thêm một mảng: núi, cỏ, hoa, nhà gỗ và lều, cuối cùng là lửa và đèn cửa sổ.
- Lắng xuống: tranh tan trong 1,2 giây vào cảnh 3D cùng giờ, rồi chữ màn chào hiện.
- Không có tiếng, vì trình duyệt chỉ cho phát sau lần bấm đầu.

**Chỗ nối**

- `js/ui/vista.js`: chia tranh thành nhóm có tên; tranh ở menu không đổi.
- `js/boot.js`: vẽ tranh trước khi tải `main.js`, theo `settings.season` và `?hour=`, `?time=`, `?season=`.
- `js/core/loading.js`: `step()` bật nhóm tương ứng.
- `index.html`, `css/01-base.css`: chỗ đặt tranh trong `#loader`.
- `js/main.js`: gọi `compileAsync` cho cảnh ngoài trời trước `frame()`, dùng chung phần chuẩn bị với `warmShaders`.
- `store.js`: không thêm trường.

**Đường lui**

- `low`: cùng bức tranh SVG tĩnh. Màn hình hẹp: cắt hai bên tranh. Giảm chuyển động: các mảng hiện ngay, không tan.
- Mất mạng: tranh lấy từ bản đã lưu; giữ nút "Tải lại trang". Không có `compileAsync`: chạy như hiện nay.

**Chứng minh**

- Đo trước khi sửa, hồ sơ Chrome trống, ba lần mỗi mức.
- Bộ mới `tests/e2e/load.mjs`: tranh có trước cảnh 3D, đúng giờ và mùa, giảm chuyển động, lỗi CDN. Chạy lại `offline`.
- Đạt khi tranh hiện trong 1 giây sau khi trang về máy và hình 3D đầu tiên không muộn hơn trước. Có nhanh hơn không thì
  chưa kiểm chứng.

**Không làm.** Không gộp file, không bớt chi tiết, không đổi lời màn chào.

## Chỉ chủ dự án làm được

- Thử trên điện thoại thật.
- Nghe vĩ cầm, mưa, câu cá, tiếng mèo, Thuyền Mây.
- Cài SMTP; thử một phòng giữa hai mạng.
- Nhờ người đọc soát tiếng Việt.
- Quyết định có cho một ảnh xem trước khi chia sẻ liên kết không.
- Duyệt phát hành.

## Đã loại

- **Điểm danh, chuỗi ngày, thông báo**: ép quay lại.
- **Hoa, đá quét từ ảnh thật**: cần file ảnh.
- **Gộp mã bằng bundler**: trái luật không build.
- **Luôn mở từ bản đã lưu**: chạy mã cũ.
- **Điện thoại lên hẳn `medium`**: dễ nóng, chưa có số đo.
- **Tay cầm, phòng 500 người**: ít người gặp.
