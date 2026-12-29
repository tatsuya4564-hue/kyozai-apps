/* 教材アプリ service worker
   ・このサイトのページは「ネット優先」：開くたびに最新版を取りに行き、つながらないときだけ保存しておいた版を出す
   ・外部の部品（PDF作成ライブラリ・フォント）は保存した物を使い、裏で新しくする
   VERSION は build で自動で書きかわる */
const VERSION = '2026-12-29-moved2';
const CACHE = 'kyozai-' + VERSION;
const CORE = ['./', './manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png', './apps/eigo-map/', './apps/sansu-sugaku-map/', './apps/sansu-map/', './apps/rika-map/', './apps/kanji-goku/', './apps/kanji50/', './apps/chikyugi/', './apps/benkyokku/', './apps/juken-print/', './apps/kondan/', './apps/kondan-renshu/'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        if (res.ok) { const c = await caches.open(CACHE); c.put(req, res.clone()); }
        return res;
      } catch (err) {
        const hit = await caches.match(req, { ignoreSearch: true });
        if (hit) return hit;
        if (req.mode === 'navigate') return (await caches.match(new URL('./', self.registration.scope).href)) || Response.error();
        throw err;
      }
    })());
    return;
  }
  if (/^(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(url.hostname)) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req);
      const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })());
  }
});
