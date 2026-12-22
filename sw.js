// 讓「看我說」離線也能開。策略：先給快取、同時背景更新（stale-while-revalidate）。
// 使用情境常在訊號差的地方，所以寧可先秀舊版也不要等網路；改了 index.html 後，使用者會在「下一次」開啟時看到新版。
// 只有在預載清單（PRECACHE）改變時才需要調高 CACHE 版本號。
const PREFIX = 'kan-wo-shuo-';
const CACHE = PREFIX + 'v2';
const PRECACHE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      // 同一個網域（*.github.io）可能還有別的專案，只清自己的舊快取
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === self.location.origin;
  const fontFile = url.hostname === 'fonts.gstatic.com';
  if (!own && !fontFile && url.hostname !== 'fonts.googleapis.com') return;

  // 自己的檔案不分查詢字串，都存成同一份：從 ./?from=… 進來也會更新到首頁。
  // Google Fonts 的查詢字串就是內容（字型、粗細），一定要分開
  const key = own ? url.origin + url.pathname : req;
  const cacheP = caches.open(CACHE);

  const work = cacheP.then((cache) => cache.match(key)).then((cached) => {
    // 字型檔的網址帶版本，內容不會變：有快取就不用再抓
    if (cached && fontFile) return { cached };
    const network = fetch(req);
    const saved = network.then((res) => {
      // 字型 CSS 已經加 crossorigin；舊版留下的 opaque（status 0）回應一樣收進快取
      if (!res.ok && res.type !== 'opaque') return;
      const copy = res.clone();
      return cacheP.then((cache) => cache.put(key, copy));
    });
    // 失敗（離線、空間不足）就算了；背景更新要等它寫完快取，否則瀏覽器可能提早結束 service worker
    return { cached, network, saved: saved.catch(() => {}) };
  });
  e.waitUntil(work.then((w) => w.saved));

  e.respondWith(work.then(async ({ cached, network }) => {
    if (cached) return cached;
    try {
      return await network;
    } catch (err) {
      // 離線又沒快取到這個網址（例如帶了不同路徑）：導覽時退回首頁
      if (req.mode === 'navigate') {
        const home = await (await cacheP).match('./');
        if (home) return home;
      }
      throw err;
    }
  }));
});
