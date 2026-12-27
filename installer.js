/* Jeu hors ligne et installation en application. Sans effet quand on ouvre index.html en file://. */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
