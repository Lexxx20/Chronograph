const cacheName = 'chronograph-thematic-v64';
const assets = ['./january-29-01.svg','./january-29-02.svg','./january-29-03.svg','./january-29-04.svg','./january-29-05.svg','./january-29-06.svg','./january-29-07.svg','./festival-04-16.svg','./festival-05-01.svg','./festival-05-09.svg','./festival-06-12.svg','./festival-07-08.svg','./festival-09-01.svg','./festival-10-05.svg','./festival-11-04.svg','./festival-12-12.svg','./festival-12-31.svg','./index.html','./android-bridge.js','./venice.jpg','./neva.jpg','./borodino.jpg','./moscow.jpg','./halloween.jpg','./marigolds.jpg','./christmas.svg','./march.svg','./victories.svg','./unity.svg','./style.css','./collections.css','./collections.js','./events.js','./facts.js','./extra-history.js','./story-history.js','./context-facts.js','./balance-facts.js','./reference-sources.js','./epoch-bank.js','./thematic-editions.js','./epoch-art.png','./ui-config.js','./result-card.js','./content-feed.js','./weekly-data.js','./weekly.js','./profile-transfer.js','./special-issues.js','./anniversaries.js','./app.js','./manifest.webmanifest','./hero.jpg','./all.jpg','./state.jpg','./war.jpg','./culture.jpg','./trivia.jpg','./discoveries.jpg','./people.jpg','./icon-192.png','./icon-512.png'];
self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('chronograph-') && key !== cacheName).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(event.request.mode === 'navigate'
    ? fetch(event.request).catch(() => caches.match('./index.html'))
    : caches.match(event.request).then(response => response || fetch(event.request)));
});
