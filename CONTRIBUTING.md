# Làm chung với Aurora Vale

Hướng dẫn cho người cùng phát triển: cách chia nhánh, cách gửi thay đổi, những quy tắc không được phá,
và cách kiểm tra trước khi gửi. Ai làm phần thiên văn (Đài thiên văn, kính, bầu trời) đọc thêm
[`docs/astronomy-guide.md`](docs/astronomy-guide.md).

## 1. Chuẩn bị máy

- Node.js 22 trở lên, Git, Google Chrome (các bộ kiểm tra lái Chrome không giao diện).
- Lấy mã và cài công cụ phát triển (trang web **không** có dependency; `node_modules` chỉ là ESLint):

```bash
git clone https://github.com/lek08112004/ngamcanh.git
cd ngamcanh
npm ci
git switch develop
```

- Chạy thử: `npm run serve` rồi mở http://127.0.0.1:8765/ (thêm `?debug=1` để có công cụ kiểm tra `window.__av`).
  Trình duyệt giữ module rất lâu: sau khi sửa, bấm **Ctrl+F5**.

## 2. Các nhánh

| Nhánh | Dùng để | Triển khai |
|---|---|---|
| `main` | bản chính thức, chỉ nhận merge từ `develop` hoặc `release/*` qua pull request | tự động lên https://ngamcanh.pages.dev (qua môi trường `production`, có thể đặt người duyệt) |
| `develop` | nhánh tích hợp, mọi tính năng merge vào đây trước | bản xem thử `https://develop.ngamcanh.pages.dev` |
| `feature/<tên>` | một tính năng hoặc một sửa lỗi, tách từ `develop` | không (CI chạy kiểm tra trên pull request) |
| `sprint/<số>` | gom việc của một đợt (tuỳ chọn) | bản xem thử theo tên nhánh |
| `release/<phiên bản>` | chốt một bản trước khi lên `main` | bản xem thử theo tên nhánh |
| `hotfix/<tên>` | sửa gấp từ `main`, merge lại cả `main` và `develop` | không |

Quy trình thường ngày:

```bash
git switch develop && git pull
git switch -c feature/kinh-thien-van-them-muc-tieu
# ... sửa, chạy kiểm tra (mục 4) ...
git add -A && git commit -m "Telescope: add M8 and M20 with sources"
git push -u origin feature/kinh-thien-van-them-muc-tieu
```

Rồi mở pull request **vào `develop`** trên GitHub. Không push thẳng lên `main` hay `develop`.

## 3. Commit và pull request

- Mỗi commit một việc, câu đầu ngắn bằng tiếng Anh nói nó làm gì.
- Pull request: điền mẫu có sẵn (làm gì, đã kiểm tra gì, đã nhìn/nghe gì, giới hạn còn lại).
- Không đưa vào repo: thư mục `private/`, file `.env`, khoá bí mật (đặc biệt khoá `service_role`
  của Supabase), file ảnh/âm thanh/video, sách điện tử. `tools/guard.mjs` và CI sẽ chặn.

## 4. Kiểm tra trước khi gửi

Nhanh (không cần trình duyệt, CI cũng chạy đúng các lệnh này):

```bash
npm run verify            # gộp cả bốn lệnh dưới đây
npm run guard             # không lộ private/, khoá bí mật, file media; action được ghim SHA
npm run syntax            # mọi module parse được, mọi import đúng file và đúng tên; chỉ store.js đụng localStorage
npm run lint              # ESLint: tên chưa khai báo, mã không tới được, eval (phải sạch, không cảnh báo)
npm run test:rules        # luật Thuyền Mây: vùng nào cũng đi hết được
npm run test:net          # giao thức phòng "Đi cùng bạn"
```

Đầy đủ (cần Chrome và máy chủ đang chạy ở cổng 8765), chạy bộ liên quan tới phần mình sửa:

```bash
node tests/run.mjs voyage      # Thuyền Mây, chơi từ đầu tới cuối
node tests/run.mjs sky         # Đài thiên văn, sự tách biệt khỏi thung lũng
node tests/run.mjs acts        # dữ liệu cá, thiên văn so với sự kiện thật, kính, mô hình, thần thoại
node tests/run.mjs walk        # đi bộ, va chạm
node tests/run.mjs             # in danh sách mọi bộ; bảng mô tả ở docs/development.md
```

Bộ kiểm thử mới: một file `tests/e2e/<tên>.mjs` export một hàm `default async`, dùng `check`, `launch`,
`BASE` từ `tests/lib/harness.mjs`. `tests/run.mjs` tự nhận file mới.

Bộ kiểm tra qua không có nghĩa là trải nghiệm đã tốt: với thay đổi về hình, hãy chụp và nhìn
(`tools/shot.sh`, hoặc `tools/lib/browser.mjs` với `gpu: true`), và ghi rõ trong pull request mình đã nhìn gì.

## 5. Những quy tắc không được phá

- Trang tĩnh 100%: HTML/CSS/ES module, **không có bước build**, triển khai nguyên trạng.
- Không file ảnh/âm thanh: mọi thứ vẽ bằng code (GLSL, canvas, Web Audio).
- Thư viện ngoài chỉ có three.js 0.160.0, PeerJS (chỉ khi bật "Đi cùng bạn"), supabase-js 2.45.4.
  Muốn thêm thư viện cho trang: hỏi chủ dự án trước.
- Chạy được trên máy yếu: mọi thứ mới phải có giá trị cho các mức `low / medium / high` (`js/app/quality.js`).
- Lưu trữ chỉ qua `js/core/store.js` (thêm trường mới vào schema ở đầu file).
- Nội dung thiên văn và thần thoại phải có nguồn; phần do trò chơi sáng tạo phải ghi là sáng tạo.
- Mọi chữ trên giao diện là tiếng Việt.
- `docs/development.md` có mục "Những chỗ hay vấp": đọc trước khi sửa shader hay địa hình
  (`terrainH`, `streamX/streamW`, `bedWarp` có hai bản JS và GLSL, phải sửa cả hai).
- Ngôn ngữ: tài liệu viết tiếng Việt; mã, comment, tên biến và commit viết tiếng Anh; chữ trên giao diện
  tiếng Việt. Thay đổi một hệ thống thì sửa tài liệu của hệ thống đó trong `docs/systems/` và thêm một
  dòng vào `CHANGELOG.md`.

## 6. Bản đồ mã

- `js/main.js`: dựng cảnh và vòng lặp khung hình của thung lũng (đang được tách dần ra `js/app/`).
- `js/app/`: các phần đã tách khỏi main.js, mỗi file một hàm `createX(ctx)`.
- `js/observatory/`, `js/sky/`: phần thiên văn.
- `tests/`: kiểm thử. `tools/`: công cụ. `supabase/`: cơ sở dữ liệu.
- Kiến trúc: [`docs/architecture.md`](docs/architecture.md). Mục lục tài liệu: [`docs/README.md`](docs/README.md).

## 7. Bảo mật

Phát hiện lỗ hổng hay lộ khoá: đọc [`SECURITY.md`](SECURITY.md), đừng mở issue công khai.
