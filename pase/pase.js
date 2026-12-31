// El pase del trabajador: un código que cambia cada 30 segundos, firmado con una llave que no se puede sacar de este teléfono.
// No manda nada a ningún lado. El reloj lo lee con su cámara: ver datos/reloj.py, leer_codigo.
import qrcode from './qr.js';

const app = document.querySelector('#app'), B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', te = new TextEncoder(), iOS = /iPhone|iPad|iPod/.test(navigator.userAgent), instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const b32 = x => { let r = '', v = 0, k = 0; for (const y of x) { v = v << 8 | y; k += 8; while (k >= 5) { r += B32[v >> k - 5 & 31]; k -= 5; } v &= (1 << k) - 1; } return k ? r + B32[v << 5 - k & 31] : r; };
const bd = new Promise((si, no) => { const r = indexedDB.open('mipase', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); });
const op = async (modo, f) => { const d = await bd; return new Promise((si, no) => { const t = d.transaction('k', modo), r = f(t.objectStore('k')); t.oncomplete = () => si(r.result); t.onerror = () => no(t.error); }); };
const leer = k => op('readonly', s => s.get(k)), poner = (k, v) => op('readwrite', s => s.put(v, k));
const pinta = h => { app.innerHTML = `<div class="centro">${h}</div>`; }, $ = s => app.querySelector(s);
const dibuja = t => { const q = qrcode(0, 'L'); q.addData(t, 'Alphanumeric'); q.make(); return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); };
const firma = async (d, m) => m + b32(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, d.llave.privateKey, te.encode(m))));
let vuelta = 0, libre = 0;

function instalar() {
  pinta(`<img class="logo" src="../iconos/192.png" alt=""><h1>Mi pase</h1><p class="g">Primero ponlo en tu pantalla de inicio, para que no se borre.</p>${iOS ? '<ol class="pasos"><li>Toca <b>Compartir</b>, el cuadro con la flecha hacia arriba.</li><li>Elige <b>Agregar a inicio</b> y toca <b>Agregar</b>.</li><li>Ciérralo y ábrelo desde tu pantalla de inicio.</li></ol>' : '<ol class="pasos"><li>Abre el menú del navegador, los tres puntos.</li><li>Elige <b>Agregar a pantalla de inicio</b>.</li><li>Ábrelo desde ahí.</li></ol>'}<button class="b" id="s">Seguir aquí</button>`);
  $('#s').onclick = () => numero();
}
function numero(aviso = '') {
  pinta(`<img class="logo" src="../iconos/192.png" alt=""><h1>¿Cuál es tu número?</h1><p class="g">Te lo dieron junto con tu PIN del reloj.</p><input class="n" id="n" inputmode="numeric" maxlength="6" aria-label="Tu número"><p class="rojo" id="m" style="min-height:22px">${aviso}</p><button class="b v" id="s">Seguir</button>`);
  $('#s').onclick = async () => {
    const v = $('#n').value.trim().replace(/^0+/, ''); if (!/^\d{1,6}$/.test(v)) { $('#m').textContent = 'Escribe solo tu número.'; return; }
    const llave = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
    await poner('pase', { numero: v.padStart(6, '0'), llave, listo: false, candado: null }); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    abre();
  };
}
async function alta(d) {
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', d.llave.publicKey)).slice(1);
  pinta(`<h1>Actívalo en el reloj</h1><ol class="pasos"><li>Muestra este código a la cámara del reloj, a unos 25 cm.</li><li>El reloj te saluda. Escribe ahí tu PIN.</li><li>Cuando diga <b>Pase activado</b>, toca el botón verde.</li></ol><div class="qr" id="qa" role="img" aria-label="Código de activación"></div><button class="b v" id="s">El reloj ya dijo: Pase activado</button><button class="b" id="o">Me equivoqué de número</button>`);
  const ma = dibuja(await firma(d, 'MA' + d.numero + b32(pub))); let par = 0;
  const turno = async () => { const z = $('#qa'); if (!z) return; z.innerHTML = par++ % 4 === 3 ? dibuja(await firma(d, 'MP' + d.numero + String(Math.floor(Date.now() / 30000)).padStart(8, '0'))) : ma; clearTimeout(vuelta); vuelta = setTimeout(turno, 1500); }; turno();
  $('#s').onclick = async () => { await poner('pase', { ...d, listo: true }); if (window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false)) candado({ ...d, listo: true }); else abre(); };
  $('#o').onclick = () => numero();
}
// Usa la huella o el rostro del telefono. Es un candado de este aparato: ni la empresa ni la app ven esos datos
function candado(d) {
  pinta('<h1>¿Protegerlo con tu huella o tu rostro?</h1><p class="g">Así nadie más puede usar tu pase. Es opcional. Tu huella y tu rostro nunca salen de tu teléfono: tu empresa no los recibe ni los guarda.</p><p class="rojo" id="m"></p><button class="b v" id="s">Sí, protegerlo</button><button class="b" id="o">Ahora no</button>');
  $('#s').onclick = async () => {
    try {
      const c = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Mi pase' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: `Pase ${+d.numero}`, displayName: `Pase ${+d.numero}` }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' } } });
      await poner('pase', { ...d, candado: new Uint8Array(c.rawId) }); libre = Date.now(); abre();
    } catch { $('#m').textContent = 'No se pudo. Intenta otra vez, o toca Ahora no.'; }
  };
  $('#o').onclick = () => abre();
}
async function libera(d) {
  if (!d.candado || Date.now() - libre < 60000) return true;
  try { await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: d.candado, transports: ['internal'] }], userVerification: 'required' } }); libre = Date.now(); return true; } catch { return false; }
}
function cerrado(d) { pinta('<h1>Tu pase está cerrado</h1><p class="g">Ábrelo con tu huella o tu rostro.</p><button class="b v" id="s">Abrir mi pase</button>'); $('#s').onclick = async () => { if (await libera(d)) muestra(d); }; }
async function muestra(d) {
  clearTimeout(vuelta);
  pinta(`<h1>Mi pase</h1><p class="g">Número ${+d.numero}. Muéstralo a la cámara del reloj.</p><div class="qr" id="q" role="img" aria-label="Código para checar"></div><div class="bar"><i id="b"></i></div><p class="g p" id="t" style="margin-top:8px"></p><button class="b" id="o" style="margin-top:20px">Cambiar de teléfono, de número o de candado</button>`);
  $('#o').onclick = () => { if (confirm('¿Empezar de nuevo? Tendrás que activar el pase otra vez en el reloj.')) numero(); };
  let antes = -1;
  const tic = async () => {
    if (!$('#q')) return;
    const a = Date.now() / 1000, v = Math.floor(a / 30), f = 30 - a % 30;
    if (v !== antes) { antes = v; $('#q').innerHTML = dibuja(await firma(d, 'MP' + d.numero + String(v).padStart(8, '0'))); }
    if (!$('#b')) return;
    $('#b').style.width = `${f / 30 * 100}%`; $('#t').textContent = `Cambia en ${Math.ceil(f)} segundos`; vuelta = setTimeout(tic, 500);
  };
  tic();
}
async function abre() {
  clearTimeout(vuelta); const d = await leer('pase');
  if (!d) return instalada ? numero() : instalar();
  if (!d.listo) return alta(d);
  if (d.candado && Date.now() - libre >= 60000) return cerrado(d);
  muestra(d);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) abre(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
abre().catch(() => { pinta('<h1>No se puede abrir</h1><p class="g">Este navegador no deja guardar tu pase. Si estás en navegación privada, sal de ella.</p>'); });
