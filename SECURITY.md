# Bảo mật

## Báo lỗ hổng

Đừng mở issue công khai. Dùng **Security → Report a vulnerability** (GitHub private vulnerability
reporting) của repo này, mô tả cách tái hiện và ảnh hưởng. Chủ dự án sẽ trả lời ở đó.

## Những gì trang dùng và giữ

- Trang tĩnh trên Cloudflare Pages; máy chủ duy nhất là một dự án Supabase.
- Trình duyệt chỉ có **publishable/anon key** của Supabase (được thiết kế để công khai). Mọi bảng đều
  bật Row Level Security: mỗi người chỉ đọc/ghi được dòng của mình (`supabase/migrations/`,
  kiểm tra bằng `supabase/tests/rls_two_users.sql`). Khoá `service_role` **không bao giờ** nằm trong repo, trong trang hay trong CI.
- Tiến trình chơi nằm ở localStorage và, nếu người chơi bật, một bản trên Supabase. Sổ viết, album ảnh
  và bản sao lưu chỉ nằm trong IndexedDB của trình duyệt, không gửi đi đâu.
- Dữ liệu từ người khác trong phòng "Đi cùng bạn" (WebRTC) được kiểm tra kiểu, kích thước, giới hạn
  tốc độ (`js/core/net.js`); không có gì của bản lưu, ghi chú, ảnh hay tài khoản đi qua phòng.
- Chữ người dùng nhập (tên, ghi chú, tác phẩm trong Xưởng thiên đồ, tệp nhập) chỉ được đặt bằng
  `textContent`, không bao giờ như HTML; tệp nhập được kiểm tra cấu trúc và giới hạn.

## CI/CD

- Mọi GitHub Action được ghim vào commit SHA đầy đủ; Dependabot đề xuất cập nhật.
- Workflow chạy với token chỉ đọc (`permissions: contents: read`), không dùng `pull_request_target`,
  checkout không giữ thông tin đăng nhập (`persist-credentials: false`).
- Mỗi pull request: kiểm tra `tools/guard.mjs` (không có `private/`, khoá bí mật, file media, action chưa
  ghim), quét bí mật toàn bộ lịch sử (gitleaks), xem xét dependency, CodeQL.
- Triển khai chỉ chạy khi push lên `main`, `develop`, `release/*`, `sprint/*`, không bao giờ từ pull
  request. Token Cloudflare nằm trong **Environment secrets** (`production`, `preview`), chỉ có quyền
  "Cloudflare Pages: Edit". Gói triển khai là `git archive` của commit (chỉ file được theo dõi),
  bỏ công cụ phát triển, và được `tools/guard.mjs` kiểm tra lại trước khi tải lên.

## Thiết lập nên bật trên GitHub (chủ repo)

- Ruleset cho `main` và `develop`: bắt buộc pull request, ít nhất 1 người duyệt, các kiểm tra `ci` phải qua,
  cấm force-push và xoá nhánh.
- Settings → Code security: bật secret scanning, push protection, Dependabot alerts, private vulnerability reporting.
- Environments → `production`: required reviewers (chủ dự án), chỉ cho nhánh `main`.
