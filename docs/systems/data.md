# Dữ liệu: bản lưu, IndexedDB, bản trên mây, tài khoản

Mã: `js/core/store.js`, `js/core/idb.js`, `js/core/cloud.js`, `js/boot.js`, `js/ui/account.js`. Cơ sở dữ liệu
phía máy chủ: [`../../supabase/`](../../supabase/README.md).

## Bản lưu (`store.js`)

- Một tài liệu JSON có phiên bản trong localStorage, dưới một khoá duy nhất. Lược đồ ở đầu file là danh
  sách duy nhất những gì được lưu.
  - Mỗi bảng là một object.
  - Kiểu của mỗi trường: `str(mặc định, độ dài)`, `num(mặc định, min, max)`, `bool`, `list(số mục, độ dài mục)`.
  - **Thêm trường nghĩa là thêm vào lược đồ.**
- Dữ liệu đọc vào luôn được làm sạch theo lược đồ. Các khoá cũ riêng lẻ được chuyển một lần. Tệp lạ bị từ chối.
- API: `store.get('bảng.trường')`, `store.set(...)`, `store.resetTable(name)`, `store.onChange`, `syncDoc()`
  (bản để tải lên: không có phiên, không có mức chất lượng), `adopt()`.
- `doc.t` là lúc tiến trình đổi lần cuối. Nó không đổi theo `cloud.*` hay mức chất lượng.
- **Cài đặt của máy** (`DISPLAY`): `priority`, `lens`, `bloom`, `sway`, `uiScale`, `music`, `weather`, phím,
  tốc độ kéo...
  - Không làm đổi `doc.t`.
  - Không lấy từ bản trên mây hay tệp nhập.
  - Còn nguyên sau khi xoá toàn bộ tiến trình.
- `tools/syntax.mjs` báo lỗi nếu module nào khác dùng `localStorage` trực tiếp.
- Sổ tay có ba nút: **Lưu ra file** (sao lưu, không kèm phiên đăng nhập), **Khôi phục từ file** và
  **Xoá tiến trình**.

## IndexedDB (`idb.js`)

| Kho | Chứa | Giới hạn |
|---|---|---|
| `backups` | Bản lưu cũ trước khi bị thay (xung đột, đổi tài khoản) | 5 bản |
| `photos` | Album: JPEG, ảnh nhỏ 320 px, ngày, mùa, buổi, nơi, chú thích, sao | 60 ảnh, từ chối khi gần hết hạn mức |
| `writings` | Sổ viết: tiêu đề và chữ | 50 bài × 20 000 ký tự |

Không kho nào được tải lên hay nằm trong file tiến trình. Album và Sổ viết có xuất/nhập riêng:

- định dạng `aurora-vale-writing` v1;
- album là JSON với ảnh dạng data URL;
- khi nhập: bỏ bản trùng, giữ giới hạn và hạn mức, và đếm những gì bị từ chối.

## Bản trên mây (`cloud.js`)

**Ngoại tuyến trước.** Trang chạy đầy đủ không cần Supabase.

1. **Lần đổi đầu tiên** sau khi bắt đầu chơi sẽ đăng nhập ẩn danh (`signInAnonymously`) và tải
   `store.syncDoc()` lên bảng `saves`.
2. **Nhịp tải lên**:
   - mỗi lần cách nhau ít nhất 60 giây (`GAP`), tính từ lần đổi *đầu tiên* của một đợt (đi bộ làm sổ hành
     trình đổi liên tục, nên một debounce khởi động lại sẽ không bao giờ chạy);
   - tải ngay khi `pagehide` hoặc khi tab bị ẩn;
   - thử lại lùi dần tới 5 phút.
3. **Phiên** của supabase-js được giữ qua một bộ chuyển lưu trữ vào `store` (`cloud.auth`, không bao giờ
   xuất ra).
4. **Lúc mở trang**, `boot.js` cho người đã từng đồng bộ tối đa 1,5 giây (chỉ khi có mạng) để lấy bản mới
   hơn trên mây **trước khi** `main.js` đọc bản lưu. Nếu bản đó tới muộn hơn, việc tải lên dừng lại và trang
   báo "tải lại trang".

**Ghi có phiên bản** (migration 2):

- `put_save(doc, rev)` chỉ ghi khi đúng phiên bản thấy lần cuối. Máy chủ quyết, không dựa vào đồng hồ máy.
- Xung đột thì dừng tải lên và mở `#syncConflict`, hiện số liệu và thời điểm của cả hai bản. Bản không được
  giữ được cất vào `backups` trước.
- Máy chủ chưa chạy migration 2 thì trang dùng quy tắc cũ (bản có `doc.t` mới hơn thắng) và báo "máy chủ
  chưa có bước nâng cấp 002".

**Trạng thái**: `local`, `busy`, `ok`, `offline`, `error` (lùi dần, dừng sau 8 lần), `conflict`, `signedout`,
`paused`, `newer`. Dòng "Dữ liệu" trong Tuỳ chỉnh hiện trạng thái này.

**Tắt**: `?debug=1` tắt bản trên mây trừ khi có `&cloud=1`. `?cloud=0` luôn tắt. `?cloud=mock` dùng Supabase
giả (`tests/mocks/supabase.js`, chỉ trên localhost).

## Tài khoản (`account.js`)

- **Đăng nhập** bằng email, tuỳ chọn, qua mã 6 số: `signInWithOtp` rồi `verifyOtp({ type: 'email' })`.
- **Khi đăng nhập**, tiến trình của khách đi theo:
  - tài khoản chưa có bản lưu thì nhận bản trên máy;
  - tài khoản đã có bản lưu, và máy cũng có tiến trình riêng, thì người chơi chọn giữ bản nào.
- **`cloud.owner`** cho biết tiến trình trên máy thuộc về ai:
  - phiên của một tài khoản kết thúc thì dừng tải lên, không bao giờ đổ vào một khách mới;
  - một tài khoản khác đăng nhập sau đó thì tiến trình của người trước được cất thành bản sao lưu, nên tài
    khoản A không bao giờ lọt sang tài khoản B.
- **Đăng xuất** hỏi: giữ tiến trình trên máy như của khách, hay xoá khỏi máy.
- **"Xoá bản trên mây"** xoá dòng của người dùng (cần chính sách xoá của migration 2).
- **Không có xoá tài khoản**: việc đó cần một hàm phía máy chủ giữ khoá service role, và giao diện có nói rõ.
- Email chỉ hiện dạng che bớt. Email không đi vào dòng hiệu năng hay tên phòng.
- **Giới hạn thật**: danh tính ẩn danh sống trong trình duyệt. Xoá dữ liệu trang là mất đường vào bản
  trên mây, và một máy khác là một người dùng khác, trừ khi đăng nhập.

## Dòng hiệu năng (`settings.telemetry`, **mặc định tắt**)

- **Khi nào gửi**: sau 60 giây chơi có đo đạc, gửi một dòng vào bảng `telemetry`.
- **Nội dung dòng**:
  - `tier`;
  - `avg_fps`: các cửa sổ mà `adaptQuality()` vốn đã đo, sau hai cửa sổ khởi động, bỏ qua lúc tab ẩn;
  - `gpu` (`WEBGL_debug_renderer_info`);
  - `day_night`, `season`.
- **Cách gửi**: qua một client supabase thứ hai không có phiên, với vai trò `anon`. Bảng chỉ cho vai trò
  này chèn; một client đã đăng nhập sẽ bị RLS từ chối.
- Mỗi lần ghé gửi một lần, thử tối đa ba lần.

## Kiểm tra

- `node tests/run.mjs account`, với Supabase giả, kiểm tra:
  - xung đột;
  - đăng nhập và đăng xuất;
  - tách biệt A/B;
  - máy chủ cũ;
  - ngoại tuyến;
  - xoá.
- `node tests/live/cloud-rls.mjs`, với máy chủ thật và hai danh tính ẩn danh thật, kiểm tra:
  - mỗi danh tính chỉ thấy và ghi dòng của mình;
  - `anon` không thấy gì;
  - `put_save` có mặt (migration 2) và luật phiên bản giữ đúng.
