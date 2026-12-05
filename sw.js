/* Service worker: giúp app mở được khi mất mạng. Đổi VERSION mỗi lần cập nhật app. */
const VERSION = 'thexinh-v1.6.5';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'mascots.js', 'banks.js', 'ocr.js', 'config.js', 'supabase-2.118.0.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'm-heo.png', 'm-meo.png', 'm-coc.png', 'm-rong.png', 'm-kilan.png', 'm-cao.png', 'm-koi.png', 'm-gau.png', 'm-tho.png', 'm-gi.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('thexinh') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('supabase.co')) return; // dữ liệu luôn lấy trực tiếp
  if (url.origin === location.origin) {
    // file của app: lấy bản mới nếu có mạng, mất mạng thì dùng bản đã lưu
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => { const cp = res.clone(); caches.open(VERSION).then(c => c.put(req, cp)); return res; })
      .catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
    return;
  }
  if (url.hostname.includes('fonts.g')) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { const cp = res.clone(); caches.open(VERSION).then(c => c.put(req, cp)); return res; })));
  }
});
