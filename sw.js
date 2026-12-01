/* PRISMA Zumbi · modo offline
   Coloque este arquivo na MESMA pasta do index.html (no GitHub, ao lado dele).
   Guarda o jogo e o three.js no aparelho para abrir sem internet. */
const CACHE = 'pz-offline-v1';
const THREE = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
const HOSTS = ['cdnjs.cloudflare.com'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all([
      c.add(new Request('index.html', { cache: 'reload' })).catch(() => {}),
      c.add(new Request('./', { cache: 'reload' })).catch(() => {}),
      fetch(THREE, { mode: 'no-cors' }).then(r => c.put(THREE, r)).catch(() => {})
    ]);
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k !== CACHE && k.startsWith('pz-offline')).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Página do jogo: tenta a internet (pega versão nova); sem internet usa a guardada
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 4000);
        const r = await fetch(req, { signal: ctl.signal });
        clearTimeout(t);
        if (r && r.ok) { const c = await caches.open(CACHE); c.put('index.html', r.clone()).catch(() => {}); }
        return r;
      } catch (err) {
        return (await caches.match(req, { ignoreSearch: true })) ||
               (await caches.match('index.html')) ||
               (await caches.match('./')) ||
               new Response('Sem internet e o jogo ainda não foi baixado.', { status: 503 });
      }
    })());
    return;
  }

  // three.js (e outros arquivos estáticos do cdnjs): usa o guardado primeiro
  if (HOSTS.includes(url.hostname)) {
    e.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      try {
        const r = await fetch(req);
        const c = await caches.open(CACHE);
        c.put(req, r.clone()).catch(() => {});
        return r;
      } catch (err) { return Response.error(); }
    })());
  }
  // Firebase, ranking, co-op etc. NÃO são guardados: sem internet o jogo cai no modo offline normal.
});
