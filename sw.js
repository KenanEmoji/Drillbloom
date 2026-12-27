// Oflayn rejim: əvvəl şəbəkə (yeniləmə dərhal gəlsin), şəbəkə yoxdursa keş.
const CACHE = 'drillbloom-11';
const FILES = ['./', 'index.html', 'css/numbers.css', 'css/style.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/config.js', 'js/world.js', 'js/game.js', 'js/field.js', 'js/boss.js', 'js/lang.js', 'js/i18n.js', 'js/drill.js', 'js/icons.js', 'js/art.js', 'js/render.js', 'js/fieldview.js', 'js/bossview.js', 'js/guests.js', 'js/logo.js', 'js/menu.js', 'js/music.js', 'js/audio.js', 'js/scenes.js', 'js/ui.js', 'js/stage.js', 'js/guide.js', 'js/main.js'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('drillbloom-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
