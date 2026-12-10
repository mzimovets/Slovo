const base = new URL('./', self.location);
const PREFIX = `slovo:${base.pathname}:`;
const SHELL_CACHE = PREFIX + '4';
const TEXT_CACHE = PREFIX + 'texts-1';
const LEGACY_CACHE = PREFIX + '1';
const url = file => new URL(file,base).href;
const shell = [
  'index.html','styles.css?v=4','app.js?v=4','curl.js?v=4','manifest.webmanifest?v=4','data/catalog.json?v=4',
  'assets/fonts.css','assets/favicon.ico','assets/favicon-32.png','assets/apple-touch-icon.png',
  'assets/icon-192.png','assets/icon-512.png','assets/icon-maskable-512.png',
  'assets/hero-ui.js?v=4','assets/hero-ui.css?v=4','assets/cover-ornament.webp',
  'assets/binding-grain.png','assets/pattern-1.webp','assets/pattern-3.webp','assets/reader-corner.webp','assets/olive-flourish.png',
  'assets/cormorant/font.css',
  ...['cyrillic','cyrillic-ext','latin'].flatMap(subset =>
    ['normal','italic'].map(style => `assets/cormorant/${subset}-${style}.woff2`)),
  ...['golos-normal','literata-normal','literata-italic'].flatMap(font =>
    ['latin','cyrillic','cyrillic-ext'].map(subset => `assets/${font}-${subset}.woff2`))
];
const isText = request =>
  request.url.startsWith(url('data/')) && new URL(request.url).pathname !== new URL(url('data/catalog.json')).pathname;

self.addEventListener('install',event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(shell.map(file => new Request(url(file),{cache:'reload'})));
    const catalog = await (await cache.match(url('data/catalog.json?v=4'))).json();
    const covers = catalog.map(book => `assets/${book.art}.webp`);
    await cache.addAll(covers.map(file => new Request(url(file),{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    if (keys.includes(LEGACY_CACHE)) {
      try {
        const [legacy,texts] = await Promise.all([caches.open(LEGACY_CACHE),caches.open(TEXT_CACHE)]);
        for (const request of (await legacy.keys()).filter(isText)) {
          const response = await legacy.match(request);
          if (!response) continue;
          if (!await texts.match(request)) await texts.put(request,response);
          await legacy.delete(request);
        }
        await caches.delete(LEGACY_CACHE);
      } catch {
        // Previously downloaded copies remain usable if migrating the cache is interrupted.
      }
    }
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== TEXT_CACHE &&
      key !== LEGACY_CACHE && key !== SHELL_CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(base.href)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.match(url('index.html'),{cacheName:SHELL_CACHE})) || Response.error()));
    return;
  }
  event.respondWith((async () => {
    const text = isText(request);
    const cache = await caches.open(text ? TEXT_CACHE : SHELL_CACHE);
    const cached = (await cache.match(request)) || (text && await caches.match(request,{cacheName:LEGACY_CACHE}));
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') await cache.put(request,response.clone()).catch(() => {});
    return response;
  })());
});
async function download(ids,port) {
  const cache = await caches.open(TEXT_CACHE);
  const files = [...new Set(ids.filter(id => typeof id === 'string' && /^[a-z\d]+$/i.test(id)))].flatMap(id => [
    url(`data/${id}.json`),url(`data/${id}-notes.json`)
  ]);
  let next = 0, finished = 0, failures = 0;
  async function worker() {
    while (next < files.length) {
      const file = files[next++];
      try {
        if (!await cache.match(file)) await cache.add(file);
        finished++;
        port.postMessage({type:'progress',finished,total:files.length});
      } catch {
        failures++;
      }
    }
  }
  await Promise.all(Array.from({length:6},worker));
  port.postMessage({type:failures ? 'error' : 'done'});
}
self.addEventListener('message',event => {
  const {type,books} = event.data || {};
  const port = event.ports[0];
  if (type !== 'download' || !Array.isArray(books) || !port) return;
  event.waitUntil(download(books,port).catch(() => port.postMessage({type:'error'})));
});
