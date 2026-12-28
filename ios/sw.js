// Haelt die App und das Spiel auf dem Geraet, damit beides ohne Internet startet.
// Die Spieldatei selbst holt und erneuert index.html.
const APP = 'bm-ios-app', GAME = 'bm-ios-spiel';
const FILES = ['./', 'ios.js', 'font.css', 'latin.woff2', 'latin-ext.woff2', 'manifest.webmanifest', 'icon-180.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(APP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), scope = self.registration.scope;
  if (e.request.method !== 'GET' || !url.href.startsWith(scope)) return;
  const name = url.href.slice(scope.length).split(/[?#]/)[0];
  if (name === 'spiel.html') {
    e.respondWith(caches.open(GAME).then(c => c.match('spiel.html')).then(r => r || Response.redirect(scope)));
    return;
  }
  const key = name === '' || name === 'index.html' ? './' : name;
  if (!FILES.includes(key)) return;
  // Sofort aus dem Speicher, im Hintergrund erneuern: Aenderungen an der App gelten ab dem naechsten Start.
  const fresh = fetch(new Request(url.href, { cache: 'no-cache' })).then(async r => {
    if (r.ok) await (await caches.open(APP)).put(key, r.clone());
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.open(APP).then(c => c.match(key)).then(r => r || fresh));
});
