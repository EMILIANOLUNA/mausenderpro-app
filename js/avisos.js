// Avisos entre areas. Igual que datos/avisos.py: van cerrados y solo los abre el area a la que le tocan y quien los escribio.
import * as n from './nucleo.js';
import * as b from './bodega.js';
import { x25519, hmac, sha256 } from './libs.js';
import { AVISOS as TIPOS } from './textos.js';
const { txt, Aviso, bytes, b64, d64, hex, deHex, junta } = n;
export { TIPOS };
export const T = 'datos/novedades.json', PUB = 'datos/llaves_avisos.json', NOMBRE = { rrhh: 'Recursos Humanos', facturacion: 'Contabilidad', todos: 'Todos' };
export const ESTADOS = { n: 'Nuevo', p: 'En proceso', a: 'Atendido', r: 'No procede' };
const AREAS = ['rrhh', 'facturacion'], yo = eq => txt(eq.lic.nombre) || 'Titular', sello = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 19); };

export async function raiz(eq) {                       // lo mio: solo lo abre este celular
  if (eq._yo) return eq._yo;
  let r = await b.traer(eq.k('avisos_yo')); if (!r) await b.guardar(eq.k('avisos_yo'), r = b64(n.azar(32)));
  return eq._yo = d64(r);
}
const privada = async (eq, quien) => quien === 'yo' ? hmac(sha256, await raiz(eq), bytes('aviso|yo|' + yo(eq))) : hmac(sha256, d64(eq.e.llaves[quien]), bytes('aviso|' + quien));
const llave = async (s, e, p) => n.llaveAES(hmac(sha256, s, junta(e, p)));
export async function cerrar(datos, para, clave) {
  const k = n.azar(32), r = { c: b64(await n.cifrar(await n.llaveAES(k), bytes(JSON.stringify(datos)), clave)), s: {} };
  for (const [quien, pub] of Object.entries(para)) { const e = n.azar(32), ep = x25519.getPublicKey(e); r.s[quien] = b64(junta(ep, await n.cifrar(await llave(x25519.getSharedSecret(e, pub), ep, pub), k, clave))); }
  return r;
}
export async function destapar(p, v, c, clave) {     // p: mi llave privada; v: la llave del contenido, cerrada para mi
  const ep = v.subarray(0, 32), k = await n.descifrar(await llave(x25519.getSharedSecret(p, ep), ep, x25519.getPublicKey(p)), v.subarray(32), clave); return JSON.parse(n.texto(await n.descifrar(await n.llaveAES(k), d64(c), clave)));
}
export async function abrir(eq, x, clave) {
  for (const quien of Object.keys(x.s || {}).sort((a, z) => (a === 'yo') - (z === 'yo'))) {
    if (quien !== 'yo' && !eq.tiene(quien)) continue;
    try { return await destapar(await privada(eq, quien), d64(x.s[quien]), x.c, clave); } catch { /* no es para mi */ }
  }
  return null;
}
// el mismo que pone bajas.py, para que la baja no se avise dos veces
export const claveBaja = (nombre, cuando, area) => 'b' + n.sha256hex(bytes(`${n.sinAcentos(nombre).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).join(' ')}|${cuando}|${area}`)).slice(0, 11);
export async function publicar(eq) {
  const d = eq.json(PUB); if (!eq.puede('editar')) return;
  for (const a of AREAS) if (eq.tiene(a)) { const p = hex(x25519.getPublicKey(await privada(eq, a))); if (d[a] !== p) await eq.poner(PUB, a, p); }
}

// Abrirlos tarda un instante: se hace al sincronizar y se guarda en eq._av hasta que cambie la tabla
export const listo = eq => eq._av && eq._avDe === eq.recs(T);
export async function cargar(eq) {
  const de = eq.recs(T), d = eq.json(T), vistos = new Set(await b.traer(eq.k('avisos_vistos'), [])), r = [], memo = eq._avMemo ||= new Map();
  for (const [k, x] of Object.entries(d)) {
    if (k.includes('|') || !x || typeof x !== 'object') continue;
    const i = k + x.c; let c = memo.get(i);
    if (c === undefined) { try { c = x.p[0] === 'todos' ? JSON.parse(n.texto(d64(x.c))) : await abrir(eq, x, k); } catch { c = null; } memo.set(i, c); }
    if (!c || !TIPOS[c.q]) continue;
    const est = {}; for (const a of x.p) if (a !== 'todos') { est[a] = { ...(d[`${k}|${a}`] || { e: 'n' }) }; if (est[a].c) est[a].n = ((await abrir(eq, est[a], `${k}|${a}`)) || {}).t || ''; }
    const mias = Object.keys(est).filter(a => eq.tiene(a)), mio = c.de === yo(eq), a = { ...c, clave: k, f: x.f, para: x.p, estados: est, tocan: mias.filter(q => 'np'.includes(est[q].e)), mio };
    a.marcas = x.p[0] === 'todos' ? [k] : mio && !mias.length ? Object.entries(est).filter(([, e]) => 'ar'.includes(e.e)).map(([q, e]) => `${k}|${q}|${e.e}`) : [];
    a.abierto = Object.values(est).some(e => 'np'.includes(e.e)); a.nuevo = a.marcas.some(m => !vistos.has(m)) && !(x.p[0] === 'todos' && mio); r.push(a);
  }
  eq._av = r.sort((p, q) => p.f < q.f ? 1 : -1); eq._avDe = de; return eq._av;
}
export const lista = eq => eq._av || [], pendientes = eq => lista(eq).filter(a => a.tocan.length || a.nuevo);
export async function leer(eq, a) { if (!a.marcas.length) return; await b.guardar(eq.k('avisos_vistos'), [...new Set([...await b.traer(eq.k('avisos_vistos'), []), ...a.marcas])]); a.nuevo = false; }

export async function reportar(eq, tipo, persona, detalle, mas = {}) {
  persona = txt(persona).split(/\s+/).join(' '); detalle = txt(detalle);
  if (tipo !== 'comunicado' && !persona) throw new Aviso('Escribe de quién se trata.');
  if (['solicitud', 'conducta'].includes(tipo) && !detalle) throw new Aviso('Explica qué pasó. Recursos Humanos lo necesita para decidir.');
  if (tipo === 'comunicado' && !detalle) throw new Aviso('Escribe el comunicado.');
  const { para, clave = n.id(12), ...resto } = mas, x = { f: sello(), p: para || TIPOS[tipo].para }, datos = { q: tipo, de: yo(eq), persona, detalle: detalle.slice(0, 4000), ...Object.fromEntries(Object.entries(resto).filter(([, v]) => v !== '' && v !== null && v !== undefined)) };
  let faltan = [];
  if (x.p[0] === 'todos') x.c = b64(bytes(JSON.stringify(datos)));
  else {
    await publicar(eq); const pub = eq.json(PUB); faltan = x.p.filter(a => !pub[a]);
    if (faltan.length === x.p.length) throw new Aviso(`No hay a quién avisarle: nadie de ${faltan.map(a => NOMBRE[a]).join(' ni de ')} ha abierto esta versión de la app.`);
    x.p = x.p.filter(a => pub[a]); const y = x25519.getPublicKey(await privada(eq, 'yo'));
    Object.assign(x, await cerrar(datos, { ...Object.fromEntries(x.p.map(a => [a, deHex(pub[a])])), yo: y }, clave), { y: hex(y) });
  }
  await eq.poner(T, clave, x); return faltan;
}
export async function atender(eq, a, area, estado, nota = '') {
  if (!eq.tiene(area)) throw new Aviso('Eso le toca a otra área.');
  const x = eq.json(T)[a.clave]; if (!x) throw new Aviso('Ese aviso ya no existe.');
  const r = { e: estado, por: yo(eq), f: sello() }, k = `${a.clave}|${area}`;
  if (txt(nota)) Object.assign(r, await cerrar({ t: txt(nota).slice(0, 1000) }, { [area]: x25519.getPublicKey(await privada(eq, area)), ...(x.y ? { yo: deHex(x.y) } : {}) }, k));
  await eq.poner(T, k, r);
}
