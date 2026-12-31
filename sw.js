/* Réseau d'abord, pour toujours avoir la dernière version ; copie locale si la connexion manque. */
const CACHE = 'meninges-1';
const FICHIERS = ['./', 'index.html', 'style.css', 'moteur.js', 'baratin.js', 'jeux.js', 'techniques.js', 'atelier.js', 'progres.js',
  'bilan.js', 'ecrans.js', 'installer.js', 'titre.woff2', 'texte.woff2', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' }))))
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
