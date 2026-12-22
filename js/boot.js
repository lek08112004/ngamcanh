// The page's entry point. A visitor who has synced before gets one short look at their cloud
// copy (cloud.js, at most 1.5 s, only when online) before the game reads the save; then the game
// itself is loaded. Without the network, or for a first visit, this costs nothing.
// Once the valley is on screen, the offline copy is kept up to date (js/core/offline.js, sw.js).
import { boot } from './core/cloud.js';
import { registerOffline } from './core/offline.js';

const say = document.getElementById('loaderStep');
if (say && navigator.onLine) say.textContent = 'Xem bản lưu trên mây';
await boot(1500);
if (say && navigator.onLine) say.textContent = 'Đang tải mã nguồn';
try {
  await import('./main.js');
} catch (e) {
  console.error(e);
  window.__bootFail(navigator.onLine
    ? 'Không tải được thư viện đồ hoạ. Hãy kiểm tra kết nối mạng rồi tải lại trang.'
    : 'Đang ngoại tuyến và máy này chưa có bản lưu của trang. Hãy mở trang một lần khi có mạng.');
}
registerOffline();
