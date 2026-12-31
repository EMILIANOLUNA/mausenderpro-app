// Que ve y que puede cada quien. Igual que datos/puestos.py y datos/accesos.py; prueba_celular.py los compara.
import * as n from './nucleo.js';
import { PERMISOS } from './textos.js';
export const ARCHIVO = 'datos/accesos.json', { SECCIONES, DE_TABLA, CON_DATOS, RESUMEN, HEREDA, APARATO } = PERMISOS;
const ORDEN = { no: 0, ver: 1, cambiar: 2, todo: 3 }, PIDE = { editar: 2, borrar: 3 };
const min = l => l.reduce((a, x) => ORDEN[x] < ORDEN[a] ? x : a);

export function heredar(p) {                    // un acceso de antes de las pantallas nuevas: lo mismo que en Personal
  p = p || {}; if ((p.v ?? 1) < 3 && APARATO.every(k => (p.sin || []).includes(k))) p = { ...p, sin: [...new Set([...p.sin, 'chat', 'tareas'])].sort() };
  if ((p.v ?? 1) >= 2 || !((p.sin || []).length || Object.keys(p.det || {}).length || Object.keys(p.sec || {}).length)) return p;
  const sin = new Set(p.sin || []), det = { ...(p.det || {}) }, no = Object.entries((p.sec || {}).personal || {}).filter(x => x[1] === 'no').map(x => x[0]);
  for (const [k, padre] of Object.entries(HEREDA)) if (sin.has(padre) || k === 'compensacion' && no.length || k === 'capacitacion' && no.includes('Capacitación')) sin.add(k); else if (det[padre]) det[k] ??= det[padre];
  return { ...p, sin: [...sin].sort(), det, v: 3 };
}
const per = l => heredar(l.permisos);

export function ve(l, p) {
  if (n.rolDe(l) === 'administrador') return true;
  const q = per(l), sin = new Set(q.sin || []), sec = q.sec || {}, tapa = new Set([...sin, ...Object.keys(sec).filter(k => Object.values(sec[k]).includes('no'))]);
  if (sin.has(p) || RESUMEN.includes(p) && CON_DATOS.some(x => tapa.has(x))) return false;
  const m = SECCIONES[p]; return !m || m.some(s => (sec[p] || {})[s] !== 'no');
}
export function nivel(l, p, s) {
  const rol = n.rolDe(l), q = per(l); if (rol === 'administrador') return 'todo'; if (!ve(l, p)) return 'no';
  return min([rol === 'consulta' ? 'ver' : q.borrar ?? true ? 'todo' : 'cambiar', (q.det || {})[p] || 'todo', s && ((q.sec || {})[p] || {})[s] || 'todo']);
}
export function deja(l, que, p, s) {
  if (n.rolDe(l) === 'administrador') return true;
  return que === 'exportar' ? n.puedeCon(l, que) && !(per(l).exp || []).includes(p) : ORDEN[nivel(l, p, s)] >= PIDE[que];
}
// Las pantallas del celular juntan varias pestañas de la computadora: con una escondida, aqui no se abre
const JUNTAS = new Set(['legal', 'seguridad', 'contabilidad', 'estadisticas', 'inteligencia']);
export const abre = (l, p, s) => nivel(l, p, s) !== 'no' && (s || !JUNTAS.has(p) || n.rolDe(l) === 'administrador' || !Object.values((per(l).sec || {})[p] || {}).includes('no'));
export function dejaTabla(l, que, tabla, [p, s] = []) {
  const suyas = DE_TABLA[tabla]; if (p && deja(l, que, p, s)) return true;
  return !suyas || !suyas.includes(p) && suyas.some(x => deja(l, que, x));
}

// ---- cambios que firmo el dueño, y quien reporta a quien
const guardados = new Map();
function abrir(token, publica) { const k = publica + token; if (!guardados.has(k)) { const d = publica ? n.firmado(token, publica) : null; guardados.set(k, d && d.cambio ? d : null); } return guardados.get(k); }
export function todos(eq) { const p = n.publicaDe(eq.cuenta.licencia); return Object.entries(eq.json(ARCHIVO)).map(([i, t]) => [i, typeof t === 'string' ? abrir(t, p) : null]).filter(([i, d]) => d && d.cambio === i).map(x => x[1]); }
export function ultimo(eq) {                    // el que llego o el que ya estaba guardado: borrarlo no lo regresa
  const p = n.publicaDe(eq.cuenta.licencia), i = eq.lic0.id; let r = null;
  for (const t of [eq.json(ARCHIVO)[i], eq.i.cambio]) { const d = typeof t === 'string' ? abrir(t, p) : null; if (d && d.cambio === i && (!r || d.f > r.d.f)) r = { t, d }; }
  return r;
}
export function con(l, d) {
  const r = { ...l, permisos: d.permisos || {} }; if (n.ROLES[d.rol] && (d.rol !== 'administrador' || l.rol === 'administrador')) r.rol = d.rol;
  if (d.areas) for (const k of ['areas', 'modulos']) if ((r[k] || []).length) r[k] = r[k].filter(a => d.areas.includes(a));
  return r;
}
const nom = x => String(x || '').toLowerCase().split(/\s+/).filter(Boolean).join(' ');
export function equipoDe(eq, nombre) {
  const j = todos(eq).filter(d => (d.permisos || {}).jefe).map(d => [nom(d.nombre), nom(d.permisos.jefe)]), r = new Set(); let nuevos = new Set([nom(nombre)]);
  while (nuevos.size) { nuevos = new Set(j.filter(([p, q]) => nuevos.has(q) && !r.has(p)).map(x => x[0])); for (const p of nuevos) r.add(p); }
  return r.size ? u => r.has(nom(u)) : null;
}
