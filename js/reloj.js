// Reloj checador en tableta o celular. Mismo formato de codigos y renglones que datos/reloj.py; prueba_celular.py los cruza.
import * as n from './nucleo.js';
import * as b from './bodega.js';
import { ed25519 } from './libs.js';
import { RELOJ } from './textos.js';
import { nivel } from './permisos.js';
const { txt, num, deFecha, fmt, Aviso, bytes, hex, b64, p2 } = n;
export const GEN = 'reloj_gente.xlsx', TUR = 'turnos.xlsx', SOL = 'reloj_solicitudes.xlsx', AJ = 'datos/reloj_ajustes.json', PUN = 'datos/reloj_puntos.json', AUT = 'datos/reloj_autorizados.json';
export const { RANGOS, ACCIONES } = RELOJ;
const CAMPOS = ['previa', 'punto', 'n', 'persona', 'momento', 'tipo', 'medio', 'corrige', 'motivo', 'quien', 'aviso'], VENTANA = 30, B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const tablaDe = m => `datos/checadas_${m.slice(0, 4)}.json`;

export function b32(x) { let r = '', v = 0, k = 0; for (const y of x) { v = v << 8 | y; k += 8; while (k >= 5) { r += B32[v >> k - 5 & 31]; k -= 5; } v &= (1 << k) - 1; } return k ? r + B32[v << 5 - k & 31] : r; }
export function d32(s) { const r = []; let v = 0, k = 0; for (const c of s) { const i = B32.indexOf(c); if (i < 0) throw new Error('b32'); v = v << 5 | i; k += 5; if (k >= 8) { r.push(v >> k - 8 & 255); k -= 8; } v &= (1 << k) - 1; } return Uint8Array.from(r); }
export async function hashPin(pin, clave) { const k = await crypto.subtle.importKey('raw', bytes(pin), 'PBKDF2', false, ['deriveBits']); return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes('reloj|' + clave), iterations: 100000 }, k, 256))); }
async function verifica(pub, mensaje, firma) { try { const k = await crypto.subtle.importKey('raw', n.junta(Uint8Array.of(4), d32(pub)), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, firma, bytes(mensaje)); } catch { return false; } }
const igual = (a, z) => { let r = a.length ^ z.length; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ (z.charCodeAt(i) || 0); return r === 0; };

const hoy0 = () => n.hoy();
export const gente = eq => eq.filas(GEN).filter(x => !deFecha(x.Hasta) || deFecha(x.Hasta) >= hoy0()).sort((a, z) => txt(a.Nombre).localeCompare(txt(z.Nombre)));
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const ajustes = eq => eq.json(AJ);

// ---- quien puede que, y que aparatos son reloj. Igual que datos/reloj.py
export const perfil = eq => { const r = n.rolDe(eq.lic); const q = r !== 'colaborador' ? r : eq.tiene('rrhh') ? 'rh' : 'reloj'; return ['lider', 'rh'].includes(q) && nivel(eq.lic, 'reloj') === 'ver' ? 'consulta' : q; };
export const puede = (eq, que) => ACCIONES[que][1].includes(perfil(eq));
const exige = (eq, que) => { if (!puede(eq, que)) throw new Aviso(`Tu rango no permite esto: ${ACCIONES[que][0].toLowerCase()}. Pídelo a tu líder o al administrador.`); };
export function conPermiso(eq, k = eq._rl && eq._rl.id) { const a = eq.json(AUT); return k in a ? !!a[k].si : !Object.keys(a).length && num((eq.json(PUN)[k] || {}).n) > 0; }
export async function autorizar(eq, k, si, nombre) {
  exige(eq, 'aparatos'); const a = eq.json(AUT), ps = eq.json(PUN), d = new Date(), cuando = sello(d), r = { quien: txt(eq.lic.nombre) || 'Titular', cuando };
  if (!Object.keys(a).length) for (const [q, v] of Object.entries(ps)) if (q !== k && num(v.n) > 0) await eq.poner(AUT, q, { ...r, si: true });     // la primera vez, los que ya se usaban se quedan
  await eq.poner(AUT, k, si ? { ...r, si: true } : { ...r, si: false, hasta: cuando }); if (txt(nombre) && ps[k]) await eq.poner(PUN, k, { ...ps[k], nombre: txt(nombre) });
}
export async function nombrar(eq, nombre, pide) { const r = await abrir(eq), p = eq.json(PUN)[r.id] || {}; await eq.poner(PUN, r.id, { ...p, nombre: txt(nombre) || 'Tableta', desde: p.desde || fmt(hoy0()), publica: r.pub, ...(pide ? { pide: fmt(hoy0()) } : {}) }); }
export function aparatos(eq) {
  const a = eq.json(AUT), yo = eq._rl && eq._rl.id, usados = new Set(partes(eq, eq._rl || { diario: {} }).filter(x => x.tipo === 'Checada').map(x => x.punto)), o = ['pide', 'si', 'no'];
  return Object.entries(eq.json(PUN)).filter(([k, x]) => k in a || x.pide || usados.has(k)).map(([k, x]) => ({ clave: k, nombre: txt(x.nombre) || 'Reloj', estado: conPermiso(eq, k) ? 'si' : k in a ? 'no' : 'pide', n: num(x.n), este: k === yo })).sort((p, q) => o.indexOf(p.estado) - o.indexOf(q.estado) || p.nombre.localeCompare(q.nombre));
}
const vale = (x, a, hay) => { if (x.tipo !== 'Checada' || !hay) return true; const v = a[x.punto]; return !!v && (!!v.si || !!v.hasta && new Date(x.momento.split('>')[0]) <= new Date(v.hasta)); };
export const esSalida = async (eq, pin) => { const h = txt(ajustes(eq).salida); return !!h && igual(await hashPin(txt(pin), 'salida'), h); };
const sello = d => { const o = -d.getTimezoneOffset(), s = o < 0 ? '-' : '+'; return `${iso(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}${s}${p2(Math.trunc(Math.abs(o) / 60))}:${p2(Math.abs(o) % 60)}`; };

// ---- este aparato
export async function abrir(eq) {
  if (eq._rl) return eq._rl;
  let priv = await b.traer(eq.k('reloj_llave')); if (!priv) await b.guardar(eq.k('reloj_llave'), priv = b64(n.azar(32)));
  priv = n.d64(priv); const pub = ed25519.getPublicKey(priv), id = n.sha256hex(pub).slice(0, 8), r = { priv, pub: hex(pub), id, diario: await b.traer(eq.k('reloj_diario'), {}), n: 0, h: '', m: '' };
  for (const x of partes(eq, r)) if (x.punto === id && +x.n > r.n) { r.n = +x.n; r.h = x.huella; r.m = x.momento; }
  const p = eq.json(PUN)[id]; if (p && +(p.n || 0) > r.n) { r.n = +p.n; r.h = p.huella || ''; r.m = p.momento || ''; }
  return eq._rl = r;
}
const separa = (k, v) => { const p = String(v).split('|'), x = { clave: k, huella: p[11] || '' }; CAMPOS.forEach((c, i) => { x[c] = p[i] || ''; }); return x; };
function partes(eq, r = eq._rl) {
  const a = new Date().getFullYear(), l = [], ya = new Set();
  for (const y of [a - 1, a]) { const t = `datos/checadas_${y}.json`; for (const f of eq.filas(t)) { ya.add(f.k); l.push((f._p ||= separa(f.k, f.v))); } }
  for (const [k, v] of Object.entries(r.diario)) if (!ya.has(k)) l.push(separa(k, v));
  return l;
}
export async function anotar(eq, persona, tipo, medio, ahora = new Date()) {
  if (!eq.puede('editar')) throw new Aviso('Esta cuenta es solo de consulta: no puede registrar checadas.');
  const r = await abrir(eq), m = sello(ahora);
  const aviso = r.m && ahora < new Date(r.m.split('>')[0]) - 12e4 ? 'La hora del aparato se atrasó' : '', cuerpo = [r.h, r.id, r.n + 1, persona, m, tipo, medio, '', '', '', aviso].join('|'), huella = n.sha256hex(bytes(cuerpo)), v = `${cuerpo}|${huella}|${b64(ed25519.sign(bytes(huella), r.priv))}`, k = `${r.id}-${String(r.n + 1).padStart(7, '0')}`;
  r.diario[k] = v; r.n++; r.h = huella; r.m = m;
  try { await b.guardar(eq.k('reloj_diario'), r.diario); } catch (e) { delete r.diario[k]; eq._rl = null; throw e; }
  return k;
}
// Pasa lo recien checado a la tabla que se sincroniza. Aparte, porque esa tabla crece y guardarla tarda
export async function consolidar(eq, nombre) {
  const r = await abrir(eq), ks = Object.keys(r.diario), pt = eq.json(PUN)[r.id]; if (!ks.length && !nombre) return 0;
  const sid = (t, k) => 's' + n.sha256hex(bytes(`${t}|${k}|0`)).slice(0, 20), cs = ks.map(k => { const t = tablaDe(r.diario[k].split('|')[4]); return { tabla: t, nuevo: sid(t, k), f: { k, v: r.diario[k] } }; });
  const v = { ...(pt || {}), nombre: nombre || (pt && pt.nombre) || 'Tableta', desde: (pt && pt.desde) || fmt(hoy0()), publica: r.pub, n: r.n, huella: r.h, momento: r.m };
  cs.push(pt ? { tabla: PUN, sid: eq.sidJson(PUN, r.id), f: { k: r.id, v }, revive: true } : { tabla: PUN, nuevo: sid(PUN, r.id), f: { k: r.id, v } });
  await eq.aplicar(cs); for (const k of ks) delete r.diario[k]; await b.guardar(eq.k('reloj_diario'), r.diario); return ks.length;
}

// ---- quien es
const mal = new Map(), usados = new Map();
export async function porPin(eq, numero, pin) {
  numero = txt(numero).replace(/^0+/, ''); const m = mal.get(numero) || { n: 0, h: 0 };
  if (m.n >= 5 && Date.now() < m.h) throw new Aviso('Demasiados intentos. Espera un minuto.');
  const x = gente(eq).find(y => txt(y.Numero) === numero);
  if (!x || !igual(await hashPin(txt(pin), txt(x.Clave)), txt(x.Pin))) { mal.set(numero, { n: Date.now() < m.h ? m.n + 1 : 1, h: Date.now() + 6e4 }); throw new Aviso('El número o el PIN no son correctos.'); }
  mal.delete(numero); return x;
}
export async function leerCodigo(eq, texto, ahora = Date.now()) {       // {que: 'pase' | 'credencial' | 'alta', x, pub}
  const s = String(texto).toUpperCase().replace(/[^A-Z0-9]/g, ''), m = s.match(/^(M[PCA])(\d{6})(.+)$/); if (!m) throw new Aviso('Ese código no es de este reloj.');
  const x = gente(eq).find(y => txt(y.Numero) === m[2].replace(/^0+/, '')); if (!x) throw new Aviso('Ese número no está en el reloj.');
  if (m[1] === 'MC') { if (!igual(m[3], txt(x.Credencial))) throw new Aviso('Esa credencial ya no sirve. Pide otra.'); return { que: 'credencial', x }; }
  const roto = new Aviso('No se leyó bien el código. Acércalo otra vez.'); let f;
  if (m[1] === 'MA') { const pub = m[3].slice(0, 103); try { f = d32(m[3].slice(103)); if (m[3].length !== 206 || d32(pub).length !== 64) throw roto; } catch { throw roto; } if (!await verifica(pub, s.slice(0, 111), f)) throw roto; return { que: 'alta', x, pub }; }
  const ms = m[3].slice(0, 8); try { f = d32(m[3].slice(8)); } catch { throw roto; } if (!/^\d{8}$/.test(ms) || m[3].length !== 111) throw roto;
  if (!txt(x.Pase)) throw Object.assign(new Aviso('Este pase no está activado. Toca Activar pase.'), { sinActivar: 1 });
  if (!await verifica(txt(x.Pase), s.slice(0, 16), f)) throw Object.assign(new Aviso('Este pase ya no es válido. En tu teléfono abre Mi pase, toca Cambiar de teléfono y actívalo otra vez.'), { sinActivar: 1 });
  if (Math.abs(+ms - Math.floor(ahora / 1000 / VENTANA)) > 2) throw new Aviso('El código ya venció. Muestra el que tienes ahora. Si sigue igual, revisa la hora de tu teléfono.');
  if (usados.get(x.Clave) === ms) throw Object.assign(new Aviso('Ese código ya se usó. Espera al siguiente, tarda 30 segundos.'), { usado: 1 });
  usados.set(x.Clave, ms); return { que: 'pase', x };
}
export async function activarPase(eq, x, texto) {
  if (/^MP/i.test(String(texto).trim())) throw new Aviso('Ese es el pase, y falta activarlo. En tu teléfono, abajo del código, toca Cambiar de teléfono, y escribe tu número.');
  const r = await leerCodigo(eq, texto); if (r.que !== 'alta' || r.x.Clave !== x.Clave) throw new Aviso('En tu teléfono escribe el mismo número y muestra el código de activación.');
  await eq.cambiar(GEN, x.SID, { Pase: r.pub });
}

// ---- su dia
export function turnoEn(eq, x, dia) {
  const d = iso(dia); let k = ''; for (const q of txt(x.Turnos).split(';').filter(y => y.includes('=')).sort()) { const [f, c] = q.split('='); if (f <= d || !k) k = c; }
  const t = eq.filas(TUR).find(y => txt(y.Clave) === k); if (!t) return null; const min = v => { const [a, z] = txt(v).split(':').map(Number); return a * 60 + z; }, e = min(t.Entrada), s = min(t.Salida);
  return { nombre: txt(t.Nombre), e, s: s <= e ? s + 1440 : s, tol: num(t.Tolerancia), dias: txt(t.Dias) };
}
export function dias(eq, x, ini, fin) {          // [{dia, h: turno, m: [{f: hora, clave}]}] El dia cambia cuatro horas antes de la entrada
  const a = eq.json(AUT), hay = Object.keys(a).length > 0, ls = partes(eq).filter(y => vale(y, a, hay)), nulas = new Set(ls.filter(y => y.tipo === 'Anulada').map(y => y.corrige)), r = new Map();
  for (const y of ls) {
    if (y.persona !== txt(x.Clave) || y.tipo === 'Anulada' || nulas.has(y.clave)) continue;
    const f = new Date(y.momento.split('>').at(-1).slice(0, 19)); let d = new Date(f.getFullYear(), f.getMonth(), f.getDate());
    for (let i = 0; i < 2; i++) { const h = turnoEn(eq, x, d); if (f >= new Date(+d + ((h ? h.e : 480) - 240) * 6e4) || i) break; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1); }
    if (d >= ini && d <= fin) (r.get(+d) || r.set(+d, []).get(+d)).push({ f, clave: y.clave });
  }
  return [...r].map(([d, m]) => ({ dia: new Date(d), h: turnoEn(eq, x, new Date(d)), m: m.sort((a, z) => a.f - z.f || (a.clave < z.clave ? -1 : 1)) })).sort((a, z) => z.dia - a.dia);
}
export async function checar(eq, x, medio, ahora = new Date()) {
  await abrir(eq); if (!conPermiso(eq)) throw new Aviso('Este aparato no tiene permiso para registrar. Pídelo a tu encargado.');
  const h = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()), a = new Date(h.getFullYear(), h.getMonth(), h.getDate() - 1), ult = Math.max(0, ...dias(eq, x, a, h).flatMap(d => d.m.map(q => +q.f)));
  if (ult && ahora - ult >= 0 && ahora - ult < 6e4) throw new Aviso(`Ya quedó registrado a las ${p2(new Date(ult).getHours())}:${p2(new Date(ult).getMinutes())}.`);
  const k = await anotar(eq, txt(x.Clave), 'Checada', medio, ahora), d = dias(eq, x, a, h).find(y => y.m.some(q => q.clave === k)), i = d ? d.m.findIndex(q => q.clave === k) : 0;
  const toca = d && d.h && d.h.dias.includes(String((d.dia.getDay() + 6) % 7)), t = toca && i === 0 ? Math.floor((ahora - ahora % 6e4 - (+d.dia + d.h.e * 6e4)) / 6e4) : 0;
  return { x, que: i % 2 ? 'Salida' : 'Entrada', hora: ahora, tarde: toca && t > d.h.tol ? t : 0, clave: k };
}
export async function pedir(eq, x, dia, hora, que) {
  const m = txt(hora).match(/^(\d{1,2}):(\d\d)$/); if (!deFecha(dia) || deFecha(dia) > hoy0()) throw new Aviso('Elige el día.'); if (txt(hora) && (!m || +m[1] > 23 || +m[2] > 59)) throw new Aviso('Escribe la hora como 08:00 o 17:30.'); if (txt(que).length < 5) throw new Aviso('Escribe qué pasó.');
  await eq.agregar(SOL, { Clave: n.id(10), Persona: txt(x.Clave), Nombre: txt(x.Nombre), Fecha: dia, Hora: m ? `${p2(m[1])}:${m[2]}` : '', Pide: txt(que), Creada: fmt(hoy0()), Estado: 'Abierta' });
}
export function deHoy(eq) {                      // para ver quien esta: [{x, estado, m}]
  const h = hoy0(), a = new Date(h.getFullYear(), h.getMonth(), h.getDate() - 1);
  return gente(eq).map(x => { const ds = dias(eq, x, a, h), d = ds.find(y => +y.dia === +h) || ds.find(y => y.m.length % 2 && y.h && Date.now() < +y.dia + (y.h.s + 240) * 6e4), t = turnoEn(eq, x, h), toca = t && t.dias.includes(String((h.getDay() + 6) % 7)); return { x, m: d ? d.m : [], estado: d ? d.m.length % 2 ? 'Trabajando' : 'Ya salió' : !toca ? 'Descansa' : Date.now() > +h + (t.e + t.tol) * 6e4 ? 'No ha llegado' : 'Por llegar' }; });
}
