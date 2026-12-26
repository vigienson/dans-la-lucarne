/* Dans la Lucarne : service worker (installation, ouverture sans réseau, mises à jour, notifications Web Push)
   Changer VERSION à chaque mise en ligne pour que les téléphones prennent la nouvelle version. */
const VERSION = 'lucarne-2026-12-26-v6.10.1';
const SHELL = ['./', './index.html', './config.js', './cards.js', './core.js', './screens.js', './recap.js', './livefx.js', './analyse.js', './people.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png', './icons/badge-96.png',
  './fonts/barlow-400.woff2', './fonts/barlow-500.woff2', './fonts/barlow-600.woff2', './fonts/barlow-700.woff2',
  './fonts/barlow-condensed-600.woff2', './fonts/barlow-condensed-700.woff2', './fonts/barlow-condensed-800.woff2', './fonts/barlow-condensed-800-italic.woff2', './fonts/barlow-condensed-900.woff2', './fonts/barlow-condensed-900-italic.woff2',
  './fonts/barlow-semi-condensed-600.woff2', './fonts/barlow-semi-condensed-700.woff2', './fonts/barlow-semi-condensed-800.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'paulfut-polices').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open('paulfut-polices').then(c => c.match(req).then(hit => hit ||
      fetch(req).then(r => { c.put(req, r.clone()); return r; }))));
    return;
  }
  if (url.origin !== location.origin) return; /* le script Google et Firebase ne sont jamais mis en cache */
  /* config.js : réseau d'abord (pour prendre tout de suite une nouvelle adresse ou config Firebase) */
  if (url.pathname.endsWith('/config.js')) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); } return r; })
      .catch(() => caches.match(req)));
    return;
  }
  /* le reste : copie gardée d'abord (ouverture instantanée) ; une nouvelle VERSION ci-dessus installe la mise à jour */
  e.respondWith(caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit ||
    fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; })
      .catch(() => req.mode === 'navigate' ? c.match('./index.html') : undefined))));
});

/* ---------- V5.0 : notifications push (réception, affichage et ouverture directe au bon écran) ---------- */
const VIB = {
  kickoff: [120, 60, 120],
  goal: [90, 50, 90, 50, 260],
  result: [140, 70, 280]
};
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { data: { title: 'Dans la Lucarne', body: e.data ? e.data.text() : '' } }; }
  const m = d.data || d.notification || d;
  const title = m.title || 'Dans la Lucarne';
  const url = m.url || '#home';
  const vib = VIB[m.vibrate] || VIB.kickoff;
  e.waitUntil(
    self.registration.showNotification(title, {
      body: m.body || '',
      icon: 'icons/icon-192.png',
      badge: 'icons/badge-96.png',
      vibrate: vib,
      tag: m.tag || undefined,
      renotify: !!m.tag,
      data: { url, kind: m.kind || '' }
    })
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .then(list => {
        list.forEach(c => { try { c.postMessage({ type: 'lucarne-push', kind: m.kind || '', url }); } catch (err) {} });
      })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const raw = (e.notification.data && e.notification.data.url) || '#home';
  const hash = raw.startsWith('#') ? raw : '#' + raw;
  const target = new URL('./' + hash, self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope)) {
          try { c.postMessage({ type: 'lucarne-open', hash }); } catch (err) { c.navigate(target).catch(() => {}); }
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
