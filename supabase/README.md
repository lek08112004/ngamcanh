# Cơ sở dữ liệu (Supabase)

Trang chạy được khi không có Supabase: mọi thứ được lưu trong trình duyệt trước. Supabase giữ một bản
sao của tiến trình. Có migration 2 thì người chơi còn đăng nhập được bằng mã gửi qua email, để dùng cùng
một tiến trình trên nhiều thiết bị. Phía trình duyệt xem ở [`../docs/systems/data.md`](../docs/systems/data.md).

Các bước dưới đây đổi dự án thật, nên phải dùng tài khoản của chủ dự án.

## Cấu trúc

```
supabase/
  migrations/
    20261114200352_saves_and_telemetry.sql    migration 1
    20261130193032_revisions_and_accounts.sql migration 2
  tests/
    rls_two_users.sql                         kiểm tra RLS với hai người dùng, rollback toàn bộ
```

Tên file theo quy ước của Supabase CLI (`<thời điểm>_<tên>.sql`), nên `supabase db push` chạy được nếu
sau này dùng CLI. Mỗi migration chạy hai lần vẫn an toàn và không xoá dữ liệu.

## Lược đồ

| Bảng / hàm | Cột | Quyền (RLS) |
|---|---|---|
| `saves` | `user_id` (khoá chính, tham chiếu `auth.users`), `doc` (jsonb), `updated_at`, `rev` (từ migration 2) | đọc, chèn, sửa dòng của mình; xoá dòng của mình (từ migration 2) |
| `telemetry` | `id`, `created_at`, `tier`, `avg_fps`, `gpu`, `day_night`, `season` | `anon` chỉ được chèn; không ai đọc được từ trang |
| `put_save(p_doc, p_rev)` | | chạy với quyền người gọi (security invoker), nên RLS vẫn quyết. Trả về phiên bản mới, hoặc −1 khi xung đột |

Giới hạn: một bản lưu tối đa 200 kB JSON. Một bản lưu thật chỉ vài kB.

## 1. Chạy migration

Vào SQL Editor → New query → dán → Run, lần lượt theo thứ tự:

| # | File | Làm gì |
|---|---|---|
| 1 | `migrations/20261114200352_saves_and_telemetry.sql` | Bảng `saves` (mỗi người một dòng, chỉ dòng của mình) và `telemetry` (chỉ chèn) |
| 2 | `migrations/20261130193032_revisions_and_accounts.sql` | `saves.rev`, giới hạn 200 kB, chính sách "xoá bản của mình", hàm `put_save(doc, rev)` |

Trước migration 1 phải bật đăng nhập ẩn danh trong dashboard: Authentication → Sign In / Providers →
Anonymous Sign-Ins.

Khi chưa chạy migration 2, trang vẫn chạy theo quy tắc cũ: bản có thời điểm tiến trình mới hơn thì thắng,
và việc tải lên tạm dừng khi bản trên mây mới hơn. Dòng trạng thái ghi "máy chủ chưa được nâng cấp".

**Gỡ migration 2** (chỉ khi cần; không mất gì, các dòng vẫn còn):

```sql
drop function if exists public.put_save(jsonb, bigint);
drop policy if exists "delete own save" on public.saves;
```

Cột `rev` để lại cũng được.

## 2. Kiểm tra chính sách với hai người dùng

Chạy `tests/rls_two_users.sql` trong SQL Editor. Script tạo hai người dùng giả trong một transaction, thử
mọi cách để một người đọc, sửa hay xoá bản lưu của người kia, in bảng `ok`/`FAIL`, rồi rollback toàn bộ.
Mọi dòng phải là `ok`. Đã chạy trên dự án thật sau migration 2 (22/12/2026): 12/12 `ok`.

Từ máy phát triển còn có `node tests/live/cloud-rls.mjs`. Script dùng hai danh tính ẩn danh thật và khoá
publishable, rồi kiểm tra:

- mỗi danh tính chỉ thấy và ghi dòng của mình;
- `anon` không thấy gì;
- có `put_save` hay chưa.

Từ migration 2, script tự xoá dòng thử của mình. Các lần chạy trước đó để lại trên dự án bốn dòng đánh dấu
`rls-check` cùng người dùng ẩn danh của chúng, vì khi đó chưa có chính sách xoá.

## 3. Đăng nhập bằng email (mã, không phải đường link)

Trang hỏi một mã 6 số (`signInWithOtp` rồi `verifyOtp({ type: 'email' })`), nên người chơi không rời trang
và không có URL chuyển hướng nào.

1. Authentication → Sign In / Providers → **Email**: bật. "Confirm email" để bật cũng được.
2. Authentication → Emails → mẫu **Magic Link**: đưa mã vào. Mẫu sẽ thành mã khi có `{{ .Token }}`. Ví dụ:
   ```html
   <p>Mã đăng nhập Aurora Vale của bạn: <b>{{ .Token }}</b></p>
   <p>Mã dùng được trong một giờ. Nếu bạn không yêu cầu, hãy bỏ qua thư này.</p>
   ```
   Làm tương tự với mẫu **Confirm signup** nếu đó là mẫu được gửi cho địa chỉ mới.
3. Thời hạn mã OTP (trong cài đặt Email provider): mặc định một giờ. Để 10–15 phút thì an toàn hơn mà vẫn
   thoải mái.
4. **Gửi email**: bộ gửi có sẵn của dự án chỉ để thử, bị giới hạn chặt (chỉ gửi tới địa chỉ của nhóm dự án
   và vài thư một giờ; xem câu chữ hiện tại trong dashboard). Với người chơi thật, cài SMTP riêng ở
   Authentication → Emails → SMTP settings.
5. Đăng nhập ẩn danh (khách) vẫn để bật.
6. URL Configuration: **Site URL** là `https://ngamcanh.pages.dev` (đã đặt). Luồng mã không chuyển hướng, nhưng
   mẫu email dùng Site URL cho đường link, nên đừng để `http://localhost:3000`. Khi làm trên máy, thêm
   `http://localhost:8765/**` và `http://127.0.0.1:8765/**` vào Redirect URLs.

## 4. Những gì chưa có

- **Xoá tài khoản** cần một hàm phía máy chủ giữ khoá service role (Edge Function). Trang không có hàm đó
  nên không có nút xoá tài khoản. Người chơi xoá được bản trên mây và tiến trình trên máy của mình. Tài
  khoản trống còn lại cho tới khi chủ dự án xoá ở Authentication → Users.
- Sách riêng của chủ dự án (`private/`) không nằm trên Supabase và không được đưa lên đó. Muốn có trình
  đọc được bảo vệ thì cần Storage riêng tư và một chính sách chỉ cho user id của chủ dự án đọc. Phần này
  chưa có, nên các sách đó chưa được công khai ở đâu cả.
- Không có khoá bí mật nào trong repo hay trên trang. `js/core/cloud.js` giữ khoá publishable, vốn được
  thiết kế cho trình duyệt; RLS mới là thứ bảo vệ dữ liệu.
