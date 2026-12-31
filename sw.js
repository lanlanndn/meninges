/* Réseau d'abord, pour toujours avoir la dernière version ; copie locale si la connexion manque. */
const CACHE = 'meninges-1';
const FICHIERS = ['./', 'index.html', 'style.css', 'moteur.js', 'baratin.js', 'peintre.js', 'jeux.js', 'techniques.js', 'atelier.js', 'progres.js',
  'bilan.js', 'ecrans.js', 'installer.js', 'titre.woff2', 'texte.woff2', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png',
  /* L'œil du peintre */
  'tableaux/56031a44.webp', 'tableaux/205b7eb3.webp', 'tableaux/7f1f162a.webp', 'tableaux/725cbf1b.webp', 'tableaux/753f1967.webp',
  'tableaux/0c3c7cab.webp', 'tableaux/8e1f9fc0.webp', 'tableaux/41db3b06.webp', 'tableaux/8be42fa0.webp', 'tableaux/00c12378.webp',
  'tableaux/ee579541.webp', 'tableaux/f912a4ab.webp', 'tableaux/24bf7d9a.webp', 'tableaux/1f9e34ec.webp', 'tableaux/f7b1a396.webp',
  'tableaux/fd2537e9.webp', 'tableaux/415f8a3b.webp', 'tableaux/54253aa6.webp', 'tableaux/4c0db9a1.webp', 'tableaux/b2dabe67.webp',
  'tableaux/2b6550fe.webp', 'tableaux/ed08db2f.webp', 'tableaux/114d2311.webp', 'tableaux/87c192fa.webp', 'tableaux/5a85d4a7.webp',
  'tableaux/956b7a32.webp', 'tableaux/3b4f15f0.webp', 'tableaux/679640ad.webp', 'tableaux/1dea899c.webp', 'tableaux/d126c617.webp',
  'tableaux/b6019def.webp', 'tableaux/5a8041bb.webp', 'tableaux/6fd1ea67.webp', 'tableaux/2c2e3a6e.webp', 'tableaux/9f633e7b.webp',
  'tableaux/ce3c423d.webp', 'tableaux/5a99c067.webp', 'tableaux/59105fef.webp', 'tableaux/2d9df0f0.webp', 'tableaux/de959974.webp',
  'tableaux/9e39789e.webp', 'tableaux/4a4b75b9.webp', 'tableaux/f4065ff7.webp', 'tableaux/7ccb3337.webp', 'tableaux/59d7f70f.webp',
  'tableaux/634cb24e.webp', 'tableaux/d6091f73.webp', 'tableaux/369e6deb.webp', 'tableaux/bf7010da.webp', 'tableaux/191f39e3.webp',
  'tableaux/be7f7487.webp', 'tableaux/440bd604.webp', 'tableaux/2022c1eb.webp', 'tableaux/a4630261.webp', 'tableaux/8afe9359.webp',
  'tableaux/563be328.webp', 'tableaux/3fd04a32.webp', 'tableaux/2b5f50f7.webp', 'tableaux/1cf2d748.webp', 'tableaux/5cc8a86d.webp',
  'tableaux/2682c49c.webp', 'tableaux/7f0e259e.webp', 'tableaux/5588c90e.webp', 'tableaux/d2887a17.webp', 'tableaux/3713a977.webp',
  'tableaux/cd20699b.webp', 'tableaux/225bf49a.webp', 'tableaux/09960708.webp', 'tableaux/94fa04b9.webp', 'tableaux/2d7103b9.webp',
  'tableaux/ff53526d.webp', 'tableaux/dd4abf76.webp', 'tableaux/0ffcecb9.webp', 'tableaux/da0d2560.webp', 'tableaux/f12dcba4.webp',
  'tableaux/8a4b66ab.webp', 'tableaux/81e96574.webp', 'tableaux/23326c9e.webp', 'tableaux/6d4ccff8.webp', 'tableaux/04302b02.webp',
  'tableaux/a9ae3df5.webp', 'tableaux/850ee6d3.webp', 'tableaux/a7c57797.webp', 'tableaux/f733937b.webp', 'tableaux/56b4731f.webp',
  'tableaux/78424275.webp', 'tableaux/d08046a9.webp', 'tableaux/a71858e7.webp', 'tableaux/17b17252.webp', 'tableaux/06c0d710.webp',
  'tableaux/584122cb.webp', 'tableaux/074d2302.webp', 'tableaux/089de3ab.webp', 'tableaux/a8848ad2.webp', 'tableaux/5ff913b1.webp',
  'tableaux/0bdd8841.webp', 'tableaux/77b67c95.webp', 'tableaux/a6f90cc3.webp', 'tableaux/b62f4f57.webp', 'tableaux/446ba5e1.webp',
  'tableaux/0b8e4b80.webp', 'tableaux/71123000.webp', 'tableaux/041d469d.webp', 'tableaux/492e2d4d.webp', 'tableaux/d9bfd863.webp',
  'tableaux/3d0e90a7.webp', 'tableaux/b4f88afd.webp', 'tableaux/2a5d6400.webp', 'tableaux/37ba2317.webp', 'tableaux/76543b07.webp',
  'tableaux/59e82682.webp', 'tableaux/0dc272a9.webp', 'tableaux/b6af9156.webp', 'tableaux/d8122e47.webp', 'tableaux/b72cc95a.webp',
  'tableaux/2a3573f3.webp', 'tableaux/317492ed.webp', 'tableaux/a64522f6.webp', 'tableaux/dbc59a8a.webp', 'tableaux/5f75741c.webp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => {
      /* Un tableau qui manque n'empêche pas d'installer le reste : le jeu sait s'en passer. */
      const frais = f => new Request(f, { cache: 'reload' }), tableau = f => f.startsWith('tableaux/');
      return c.addAll(FICHIERS.filter(f => !tableau(f)).map(frais))
        .then(() => Promise.allSettled(FICHIERS.filter(tableau).map(f => c.add(frais(f)))));
    })
    .then(() => self.skipWaiting()));
});

/* L'adresse github.io est partagée avec d'autres projets : n'effacer que nos propres caches. */
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(noms => Promise.all(noms.filter(n => n.startsWith('meninges-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const rep = await fetch(r.url, { cache: 'no-cache' });
      if (rep.ok) e.waitUntil(cache.put(r.url, rep.clone()));
      return rep;
    } catch (err) {
      const copie = await cache.match(r, { ignoreSearch: true });
      if (copie) return copie;
      throw err;
    }
  })());
});
