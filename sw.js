// Guarda la app en el celular para que abra sin internet. Nunca guarda datos ni respuestas de GitHub.
const VERSION = '2026.12.31.37-8e48da117f';
const ARCHIVOS = ['./', 'index.html', 'estilo.css', 'manifest.webmanifest', 'js/app.js', 'js/nucleo.js', 'js/bodega.js', 'js/sincronia.js', 'js/datos.js', 'js/reportes.js', 'js/contabilidad.js', 'js/oficial.js', 'js/extras.js', 'js/nuevos.js', 'js/correo.js', 'js/reclutar.js', 'js/inteligencia.js', 'js/ayuda.js', 'js/ausencias.js', 'js/textos.js', 'js/avisos.js', 'js/reloj.js', 'js/encuestas.js', 'js/equipo.js', 'js/oficina.js', 'js/cotizacion.js', 'js/legal.js', 'js/desarrollo.js', 'js/chat.js', 'js/empresas.js', 'js/tareas.js', 'js/fiscal.js', 'js/textos_fiscal.js', 'js/permisos.js', 'js/textos_oficina.js', 'js/libs.js', 'js/lector.js', 'js/lector_libs.js', 'js/lector.wasm', 'js/escaner_libs.js', 'iconos/180.png', 'iconos/192.png', 'iconos/512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'cambiar') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))));
});
