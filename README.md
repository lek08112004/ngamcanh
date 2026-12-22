# Aurora Vale — Đêm cắm trại dưới cực quang

Một chuyến cắm trại yên bình ở phương Bắc, chạy hoàn toàn trong trình duyệt.

- **Buổi sáng**: sườn đồi là những luống hoa theo mùa dưới nắng sớm.
- **Ban đêm**: Ngân Hà hiện ra và cực quang kéo màn.

Bạn đi bộ tự do giữa lều và lửa trại, nhà gỗ (vào được bên trong), vườn hoa bốn mùa, dòng sông có cầu gỗ
và những ngọn đồi. Quanh trại có Bơ, chú chó corgi, và Choco, con mèo vện. Bạn có thể câu cá, ngắm sao qua
kính thiên văn, đọc sách dưới gốc anh đào, pha trà bên lửa, hay rủ bạn bè vào đi cùng. Không có thua,
không có giờ phải về.

**Bản đang chạy:** <https://ngamcanh.pages.dev>

## Đặc điểm kỹ thuật

- **100% tĩnh**: HTML, CSS và ES module, không có bước build, triển khai nguyên trạng.
- **Không có file ảnh hay âm thanh**: mọi hình được vẽ bằng shader và hình học thủ tục, mọi âm thanh được
  tổng hợp bằng Web Audio.
- **Thư viện ngoài** chỉ có three.js 0.160.0 (qua import map), PeerJS (chỉ khi bật "Đi cùng bạn") và
  supabase-js (chỉ khi đồng bộ).
- **Ngoại tuyến trước**: tiến trình lưu trong trình duyệt. Bản sao trên Supabase được bảo vệ bằng Row
  Level Security, và trang chạy đầy đủ khi không có mạng.

## Chạy trên máy

ES module không chạy qua `file://`, nên cần một máy chủ tĩnh:

```bash
npm run serve        # hoặc: python -m http.server 8765 --bind 127.0.0.1
```

Mở <http://127.0.0.1:8765/>. Kiểm thử và công cụ phát triển: [`docs/development.md`](docs/development.md).

## Cấu trúc

```
index.html        khung trang, import map, HUD, các hộp thoại
css/              giao diện, mỗi phần một file, nạp theo số thứ tự
js/
  boot.js         điểm vào: xem nhanh bản trên mây rồi nạp main.js
  main.js         nối mọi phần, renderer, camera, vòng lặp khung hình
  core/           bản lưu, bản trên mây, IndexedDB, toạ độ, đồng hồ, phím, phòng chơi chung
  world/          địa hình, cây cỏ, sông và cầu, bến câu, thời tiết, lối lên đồi
  home/           nhà gỗ, lều, pha trà, kệ sách, mạch truyện, kỷ niệm
  animals/        Bơ, Choco, người tuyết
  fishing/        dữ liệu cá, mô hình cá, cần câu, Bách thư cá
  sky/            bầu trời tính toán, kính thiên văn, Hệ Mặt Trời, chòm sao, thần thoại
  atlas/          Thiên đồ (trò chơi sao)
  observatory/    Đài thiên văn
  ui/             menu, sổ tay, bản đồ, album, sổ viết, tài khoản, bảng phím
  audio/          âm thanh tổng hợp, vĩ cầm
  app/            các phần tách khỏi main.js
  shaders/        GLSL
supabase/         migration SQL, kiểm tra RLS
tests/            kiểm thử trình duyệt, giao thức phòng, Supabase giả
tools/            kiểm tra bảo mật và cú pháp, chụp ảnh, đo hiệu năng, trang thử nghiệm
docs/             tài liệu
```

## Tài liệu

| | |
|---|---|
| [`docs/README.md`](docs/README.md) | Mục lục tài liệu |
| [`docs/gameplay.md`](docs/gameplay.md) | Hướng dẫn chơi và phím |
| [`docs/architecture.md`](docs/architecture.md) | Kiến trúc và quy ước |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Cách làm chung: nhánh, pull request, kiểm tra |
| [`SECURITY.md`](SECURITY.md) | Báo lỗ hổng, dữ liệu, CI/CD |
| [`CHANGELOG.md`](CHANGELOG.md) | Các đợt thay đổi |

## Triển khai

GitHub Actions (`.github/workflows/deploy.yml`) tự triển khai:

- merge vào `main` thì lên bản chính thức;
- push lên `develop`, `release/*` hay `sprint/*` thì lên bản xem thử `https://<tên-nhánh>.ngamcanh.pages.dev`.

Gói tải lên là bản xuất sạch của commit (`git archive`), không có công cụ, kiểm thử hay tài liệu, và được
`tools/guard.mjs` kiểm tra trước. Đừng chạy `wrangler pages deploy .` từ thư mục làm việc: lệnh đó sẽ tải
lên cả những file không thuộc repo.

## Quyền riêng tư

- Không cookie theo dõi, không phân tích truy cập.
- Bản sao trên mây gắn với một danh tính ẩn danh; mỗi người chỉ đọc và ghi được dòng của mình.
- Ảnh và Sổ viết không rời khỏi máy.
- Dòng hiệu năng chỉ được gửi khi bạn tự bật.
- "Đi cùng bạn" chỉ chạy khi bạn mở hoặc vào phòng, và người cùng phòng có thể biết địa chỉ IP của nhau.

Chi tiết: [`docs/gameplay.md`](docs/gameplay.md#dữ-liệu-và-quyền-riêng-tư).
