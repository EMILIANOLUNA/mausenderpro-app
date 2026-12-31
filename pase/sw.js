// El pase abre sin internet. No guarda datos: la llave vive en el teléfono, en su propio almacén.
const VERSION = 'pase-2026.12.31.27-85dea0d800', ARCHIVOS = ['./', 'index.html', 'pase.js', 'qr.js', 'manifest.webmanifest', '../estilo.css', '../iconos/180.png', '../iconos/192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('pase-') && x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method === 'GET' && u.origin === location.origin) e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
