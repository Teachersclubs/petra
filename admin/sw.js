/* عامل الخدمة: يجعل التطبيق قابلاً للتثبيت ويفتح بلا اتصال (الشبكة أولاً ثم النسخة المحفوظة) */
const V = 'tce-admin-v1';
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(V).then(c => c.addAll(['./', 'index.html', 'admin.css', 'admin.js', '../js/cloud.js', '../js/cloud-config.js', 'manifest.webmanifest', 'icon-192.png']).catch(() => {})));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim().then(() => caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))))));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)).catch(() => {}); } return res; })
    .catch(() => caches.match(r).then(m => m || caches.match('index.html'))));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => (l.length ? l[0].focus() : self.clients.openWindow('./'))));
});
