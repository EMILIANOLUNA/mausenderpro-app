// Las mismas reglas que datos/licencia.py, sincronia.py y movimientos.py. Si algo cambia alla, cambia aqui.
import { ed25519, scryptAsync, sha1, sha256, hmac, zlibSync, unzlibSync } from './libs.js';

export const CLAVE_PUBLICA = '3d27e7f87c15102e6db1b6b337f62d08b5bf53d3a978da7f24636b6bd311ce73';
export const API = 'https://api.github.com';
const contacto = l => l.contacto || (l.cliente || l.de ? 'quien te vendió la app' : 'tu administrador');
export const AREAS = ['ventas', 'rrhh', 'facturacion', 'almacen', 'reloj', 'legal'];
export const NOMBRES = { ventas: 'Ventas', rrhh: 'Recursos Humanos', facturacion: 'Finanzas', almacen: 'Almacén', reloj: 'Reloj checador', general: 'General' };
export const ROLES = { administrador: 'Administrador', lider: 'Líder de área', colaborador: 'Colaborador', consulta: 'Solo consulta' };

export class Aviso extends Error {}

const te = new TextEncoder(), td = new TextDecoder();
export const bytes = t => te.encode(t);
export const texto = b => td.decode(b);
export const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
export const deHex = h => Uint8Array.from(h.match(/../g) || [], x => parseInt(x, 16));
export function b64(b) { let r = ''; for (let i = 0; i < b.length; i += 32768) r += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(r); }
export const d64 = t => Uint8Array.from(atob(String(t).replace(/\s/g, '')), c => c.charCodeAt(0));
export function junta(...p) { const r = new Uint8Array(p.reduce((a, x) => a + x.length, 0)); let i = 0; for (const x of p) { r.set(x, i); i += x.length; } return r; }
export const azar = n => crypto.getRandomValues(new Uint8Array(n));
export const id = n => hex(azar(Math.ceil(n / 2))).slice(0, n);
export const comprimir = b => zlibSync(b, { level: 6 });
export const descomprimir = b => unzlibSync(b);
export const sha256hex = b => hex(sha256(b));
export const shaGit = b => hex(sha1(junta(bytes(`blob ${b.length}\0`), b)));

// ---- cifrado
export async function llaveAES(crudo, exportable = false) { return crypto.subtle.importKey('raw', crudo, 'AES-GCM', exportable, ['encrypt', 'decrypt']); }
export async function cifrar(llave, datos, aad = '') { const n = azar(12); return junta(n, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: n, additionalData: bytes(aad) }, llave, datos))); }
export async function descifrar(llave, crudo, aad = '') { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: crudo.subarray(0, 12), additionalData: bytes(aad) }, llave, crudo.subarray(12))); }

const SYNC = bytes('MSSYNC01');
export async function sellar(llave, area, nombre, datos) { return junta(SYNC, await cifrar(llave, datos, `${area}|${nombre}`)); }
export async function abrir(llave, area, nombre, crudo) {
  if (texto(crudo.subarray(0, 8)) !== 'MSSYNC01') throw new Error('no es de la app');
  return descifrar(llave, crudo.subarray(8), `${area}|${nombre}`);
}
export const nombreAdjunto = (llaveCruda, ficha) => hex(hmac(sha256, llaveCruda, bytes(ficha))).slice(0, 40) + '.msb';

// ---- licencia
export function firmado(token, publica) {
  try {
    const [c, f] = String(token).split('.').map(d64);
    return ed25519.verify(f, c, deHex(publica)) ? JSON.parse(texto(c)) : null;
  } catch { return null; }
}
export function verificar(token, publica = CLAVE_PUBLICA) {
  token = String(token || '');
  if (!token.includes('|')) { const a = firmado(token, publica); return a && a.cambio ? null : a; }        // un cambio de permisos no es una licencia
  const i = token.indexOf('|'), c = firmado(token.slice(i + 1), publica);
  const h = c && c.cliente && c.delegado ? firmado(token.slice(0, i), c.delegado) : null;
  if (!h || h.cuenta !== c.cuenta || !h.maquina || !(h.lugar > 1 && h.lugar <= (c.lugares || 1))) return null;
  const r = { id: h.id, nombre: h.nombre, maestra: false, de: c.nombre, cuenta: c.cuenta, maquina: h.maquina, lugar: h.lugar, areas: [],
    modulos: c.modulos.filter(a => h.modulos.includes(a)), rol: h.rol || 'colaborador', permisos: h.permisos || {}, empresas: c.empresas || 1, contacto: c.contacto || '' };
  if (c.vence) r.vence = c.vence;
  return r;
}
// Con que llave firma el dueño de estos datos
export function publicaDe(token) { const d = firmado(String(token || '').split('|').at(-1), CLAVE_PUBLICA) || {}; return d.cliente ? d.delegado : CLAVE_PUBLICA; }
export async function abrirAcceso(crudo, codigo, avance) {
  if (texto(crudo.subarray(0, 8)) !== 'MSLIC001') throw new Aviso('Ese archivo no es un acceso de MauSenderPro. Busca el que termina en .mslic.');
  const k = await scryptAsync(bytes(String(codigo).replace(/\s+/g, '')), crudo.subarray(8, 24), { N: 2 ** 15, r: 8, p: 1, dkLen: 32, onProgress: avance });
  try { return JSON.parse(texto(await descifrar(await llaveAES(k), crudo.subarray(24), 'MSLIC001'))); }
  catch { throw new Aviso('El código o la contraseña no es correcta.'); }
}
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function codigoMaquina(ident) {
  let n = BigInt('0x' + hex(sha256(bytes('maquina|' + ident)).subarray(0, 16))), t = '';
  const L = BigInt(LETRAS.length);
  for (let i = 0; i < 11; i++) { t += LETRAS[Number(n % L)]; n /= L; }
  t += LETRAS[[...t].reduce((a, x, i) => a + (i + 2) * LETRAS.indexOf(x), 0) % LETRAS.length];
  return `${t.slice(0, 4)}-${t.slice(4, 8)}-${t.slice(8)}`;
}
// Las areas que se crearon despues del acceso: igual que llaves() en licencia.py
export function completar(l, llaves) {
  const r = { ...(llaves || {}) }, b3 = ['ventas', 'rrhh', 'facturacion'];
  if (l && (l.maestra || l.cliente) && b3.every(a => r[a])) { const raiz = junta(...b3.map(a => d64(r[a]))); for (const a of AREAS) r[a] ||= b64(hmac(sha256, raiz, bytes('area|' + a))); }
  return r;
}
export function areasDe(l) { return AREAS.filter(a => l.maestra || (l.modulos || l.areas || []).includes(a)); }
export function rolDe(l) { return l.maestra || l.cliente || l.rol === 'administrador' ? 'administrador' : l.rol || 'colaborador'; }
export function puedeCon(l, que) {
  if (rolDe(l) === 'administrador') return true;
  if (rolDe(l) === 'consulta') return que === 'exportar' && !!(l.permisos || {}).exportar;
  return (l.permisos || {})[que] ?? true;
}
export function problema(l, codigo, hoy = new Date()) {
  if (!l) return 'Esta licencia no fue emitida por la cuenta maestra.';
  if (l.maquina && l.maquina !== codigo) return `Este acceso es para otro equipo. Manda el código de este celular a ${l.de ? 'tu administrador' : contacto(l)}.`;
  if (l.vence && deFecha(l.vence) < new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) return `Tu licencia venció el ${l.vence}. Para renovarla escribe a ${contacto(l)}.`;
  return '';
}

// ---- valores: igual que _txt, _n, _tel y _canon en Python
export function txt(v) {
  if (v === null || v === undefined || Number.isNaN(v)) return '';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'object') return v.$f ? fmt(new Date(v.$f)) : JSON.stringify(v);
  return String(v).trim();
}
export function jsonPy(v) {                    // json.dumps(ensure_ascii=False, sort_keys=True)
  if (Array.isArray(v)) return '[' + v.map(jsonPy).join(', ') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ': ' + jsonPy(v[k])).join(', ') + '}';
  return JSON.stringify(v ?? null);
}
export const canon = v => v && typeof v === 'object' ? jsonPy(v) : txt(v);
export const nor = v => txt(v).toLowerCase().split(/\s+/).filter(Boolean).join(' ');
export const sinAcentos = v => nor(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const tel = v => { const d = txt(v).replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : ''; };
export const num = (v, si = 0) => { const n = parseFloat(txt(v).replace(/[,$\s]/g, '')); return Number.isFinite(n) ? n : si; };
export const p2 = n => String(n).padStart(2, '0');
export const fmt = d => d ? `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}` : '';
export const fmtHora = d => `${fmt(d)} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
export function deFecha(v) {
  if (v && typeof v === 'object' && v.$f) v = v.$f;
  const t = txt(v);
  let m = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/), a;
  if (m) a = [+m[3], +m[2], +m[1]]; else if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})/))) a = [+m[1], +m[2], +m[3]]; else return null;
  const d = new Date(a[0], a[1] - 1, a[2]);
  return d.getMonth() === a[1] - 1 && d.getDate() === a[2] ? d : null;
}
export const hoy = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
export const dias = (a, b) => Math.round((b - a) / 864e5);
export const pesos = n => (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: Math.abs(n) < 1000 ? 2 : 0 });

// ---- registros: gana el cambio mas reciente, dato por dato
const hora = (r, c) => r.m[c] ?? r.t;
export const vivo = r => r.d === 0 || Math.max(r.t, ...Object.values(r.m)) > r.d;
export function unir(a, c) {
  const f = {}, m = {}, t = Math.min(a.t, c.t);
  for (const k of new Set([...Object.keys(a.f), ...Object.keys(c.f)])) {
    let deC;
    if (!(k in c.f)) deC = false; else if (!(k in a.f)) deC = true;
    else { const ta = hora(a, k), tc = hora(c, k); deC = tc !== ta ? tc > ta : canon(c.f[k]) > canon(a.f[k]); }
    const de = deC ? c : a, h = hora(de, k);
    f[k] = de.f[k];
    if (h !== t) m[k] = h;
  }
  return { t, p: Math.min(a.p, c.p), d: Math.max(a.d, c.d), f, m };
}

// ---- bitacora
export const huellaMov = (antes, m) => { const { h, ...x } = m; return sha256hex(bytes(antes + jsonPy(x))).slice(0, 24); };
// Hasta la version .21 la computadora escribia 5.0 cuando el segundo era exacto, y aqui se lee 5: se aceptan las dos formas
export const huellaBien = (antes, m) => { if (m.h === huellaMov(antes, m)) return true; if (!Number.isInteger(m.f)) return false; const { h, ...x } = m, t = jsonPy(x).replace(`"f": ${m.f},`, `"f": ${m.f}.0,`); return h === sha256hex(bytes(antes + t)).slice(0, 24); };
const CLAVES = ['Nombre', 'Folio', 'Codigo', 'Correo', 'Concepto', 'Descripcion', 'Cliente', 'Empresa', 'Puesto', 'Curso', 'Monto', 'Fecha', 'k', 'Clave'];
export const quienEs = f => CLAVES.filter(c => f[c] !== null && f[c] !== undefined && f[c] !== '' && typeof f[c] !== 'object').slice(0, 3).map(c => String(f[c])).join('  ·  ').slice(0, 160) || 'Registro sin nombre';
