// Aurora Vale's service worker: the valley opens without a network once it has been opened online.
//   - this site's own files: from the network first (never yesterday's code while online), the copy
//     kept here only when the network fails;
//   - the pinned libraries on unpkg.com and esm.sh: from the copy first (their URLs carry a version and
//     never change), the network only the first time;
//   - everything else (Supabase, the PeerJS broker) is left alone, and private/ is never kept.
// PRECACHE lists every file of the site; tools/syntax.mjs fails if it drifts from the folders.
// Registered by js/core/offline.js. Changing this file (the list included) installs a fresh copy.

const CACHE = 'aurora-vale-1';
const CDN = ['https://unpkg.com/', 'https://esm.sh/'];

const PRECACHE = [
  './',
  'css/01-base.css',
  'css/02-hud.css',
  'css/03-journal.css',
  'css/04-wayfinding.css',
  'css/05-story.css',
  'css/06-camp.css',
  'css/07-book.css',
  'css/08-cat-fishing.css',
  'css/09-sky-tools.css',
  'css/10-small-screens.css',
  'css/11-menu.css',
  'css/12-home.css',
  'css/13-panels.css',
  'css/14-voyage.css',
  'css/15-observatory.css',
  'css/16-cinema.css',
  'js/animals/cat.js',
  'js/animals/catmind.js',
  'js/animals/catprops.js',
  'js/animals/corgi.js',
  'js/animals/fur.js',
  'js/animals/sculpt.js',
  'js/animals/nametag.js',
  'js/animals/snowman.js',
  'js/app/collision.js',
  'js/app/compass.js',
  'js/app/meteors.js',
  'js/app/notes.js',
  'js/app/pacer.js',
  'js/app/party.js',
  'js/app/quality.js',
  'js/app/screening.js',
  'js/app/skylabels.js',
  'js/app/skyplaces.js',
  'js/app/stroll.js',
  'js/audio/audio.js',
  'js/audio/music.js',
  'js/boot.js',
  'js/cinema/cinema.js',
  'js/cinema/films.js',
  'js/core/cloud.js',
  'js/core/controls.js',
  'js/core/idb.js',
  'js/core/layout.js',
  'js/core/loading.js',
  'js/core/net.js',
  'js/core/offline.js',
  'js/core/seasons.js',
  'js/core/store.js',
  'js/fishing/fishbook.js',
  'js/fishing/fishdata.js',
  'js/fishing/fishing.js',
  'js/fishing/fishmodel.js',
  'js/fishing/fishui.js',
  'js/fishing/grill.js',
  'js/home/cabinroom.js',
  'js/home/dwelling.js',
  'js/home/library.js',
  'js/home/memories.js',
  'js/home/pastimes.js',
  'js/home/skylantern.js',
  'js/home/story.js',
  'js/main.js',
  'js/observatory/lessons.js',
  'js/observatory/observatory.js',
  'js/observatory/space3d.js',
  'js/shaders/aurora.js',
  'js/shaders/common.js',
  'js/shaders/fire.js',
  'js/shaders/forest.js',
  'js/shaders/grass.js',
  'js/shaders/light.js',
  'js/shaders/milkyway.js',
  'js/shaders/mountains.js',
  'js/shaders/post.js',
  'js/shaders/sky.js',
  'js/shaders/terrain.js',
  'js/shaders/tulip.js',
  'js/shaders/voyage.js',
  'js/shaders/water.js',
  'js/shaders/weather.js',
  'js/sky/astro.js',
  'js/sky/constellations.js',
  'js/sky/figures.js',
  'js/sky/lore.js',
  'js/sky/myths.js',
  'js/sky/orrery.js',
  'js/sky/plates.js',
  'js/sky/skybook.js',
  'js/sky/skyinfo.js',
  'js/sky/telescope.js',
  'js/ui/account.js',
  'js/ui/album.js',
  'js/ui/controlsui.js',
  'js/ui/journalnav.js',
  'js/ui/map.js',
  'js/ui/menu.js',
  'js/ui/menucontent.js',
  'js/ui/shelfui.js',
  'js/ui/vista.js',
  'js/ui/writing.js',
  'js/voyage/boat.js',
  'js/voyage/data.js',
  'js/voyage/figures.js',
  'js/voyage/gaze.js',
  'js/voyage/light.js',
  'js/voyage/progress.js',
  'js/voyage/rules.js',
  'js/voyage/sail.js',
  'js/voyage/sound.js',
  'js/voyage/story.js',
  'js/voyage/ui.js',
  'js/voyage/view.js',
  'js/voyage/voyage.js',
  'js/voyage/workshop.js',
  'js/voyage/world.js',
  'js/world/fishcamp.js',
  'js/world/flora.js',
  'js/world/forest.js',
  'js/world/movers.js',
  'js/world/river.js',
  'js/world/trail.js',
  'js/world/weather.js',
  'js/world/world.js',
];

const mine = (url) => url.origin === self.location.origin;
const scope = new URL(self.registration.scope);
const keepable = (url) => (mine(url)
  ? url.pathname.startsWith(scope.pathname) && !/\/(private|tests|tools)\//.test(url.pathname)
  : CDN.some((p) => url.href.startsWith(p)));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('aurora-vale-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// the page sends what this visit loaded (the CDN files above all): keep the ones not kept yet
self.addEventListener('message', (event) => {
  if (event.origin !== self.location.origin) return;
  const d = event.data;
  if (!d || d.type !== 'keep' || !Array.isArray(d.urls)) return;
  event.waitUntil(caches.open(CACHE).then(async (c) => {
    for (const u of d.urls.slice(0, 400)) {
      let url;
      try { url = new URL(u); } catch { continue; }
      if (!keepable(url) || /\.(png|jpe?g|webp|gif|mp3|ogg|wav)$/i.test(url.pathname)) continue;
      if (await c.match(url.href)) continue;
      try { const r = await fetch(url.href, { mode: mine(url) ? 'same-origin' : 'cors' }); if (r.ok) await c.put(url.href, r); } catch { /* offline again: next time */ }
    }
  }));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (!keepable(url)) return;
  if (!mine(url)) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return r;
    })));
    return;
  }
  event.respondWith(fetch(req).then((r) => {
    if (r.ok && !r.redirected) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req.mode === 'navigate' ? './' : req, copy)); }
    return r;
  }).catch(async () => (await caches.match(req, { ignoreSearch: req.mode === 'navigate' }))
    || (req.mode === 'navigate' && await caches.match('./'))
    || Response.error()));
});
