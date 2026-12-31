const CACHE = 'easydeals-v48';
const SHELL = ['./', 'index.html', 'buyers.html', 'onboard.html', 'ui.css', 'ui.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'assets/home-banner.jpg'];

// 'reload' skips the browser's HTTP cache, so a new version never stores an old page.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const stamp = r => r.headers.get('etag') || r.headers.get('last-modified') || '';

// Saved copy opens at once (like an app). The live copy is checked in the background,
// saved, and if it is different the open page is told, so a fix reaches the team on the same open.
// Offline: the saved copy is used.
// Supabase / CDN requests (other origins) are never touched, so data is always live.
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const isPage = req.mode === 'navigate' || /\.html?$|\/$/.test(url.pathname);
  const key = isPage ? url.origin + url.pathname : req; // onboard.html?lead=1 and ?lead=2 are the same page
  const saved = caches.open(CACHE).then(c => c.match(key));
  const net = saved.then(async hit => {
    const res = await fetch(req, isPage ? { cache: 'no-cache' } : undefined);
    if (res.ok) {
      await caches.open(CACHE).then(c => c.put(key, res.clone()));
      if (isPage && hit && stamp(hit) !== stamp(res)) {
        const page = await self.clients.get(e.resultingClientId || e.clientId);
        if (page) page.postMessage('page-updated');
      }
    }
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(saved.then(hit => hit || net.catch(async err => {
    const home = isPage && await caches.match('index.html');
    if (home) return home;
    throw err;
  })));
});
