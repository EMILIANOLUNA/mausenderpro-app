// Faltas, permisos, retardos e indicador de ausentismo. Igual que datos/ausencias.py; prueba_celular.py compara los dos.
import * as n from './nucleo.js';
import * as d from './datos.js';
import { festivos } from './contabilidad.js';
const { txt: t, num, deFecha, fmt, hoy, Aviso } = n;
export const T = 'asistencia.xlsx', FALTA = 'Falta sin permiso', RETARDO = 'Retardo', VACACIONES = 'Vacaciones', TIPOS = [FALTA, 'Falta justificada', 'Permiso', 'Incapacidad', RETARDO, VACACIONES], SUSPENSION = 'Suspensión';
export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const CON_PAGO = ['Falta justificada', 'Permiso', RETARDO, VACACIONES], JORNADA = 480, SIN = 'Sin departamento', r = (v, k = 2) => { const p = 10 ** k; return Math.round((v + Number.EPSILON) * p) / p; };
const mas = (x, k) => new Date(x.getFullYear(), x.getMonth(), x.getDate() + k), sem = x => (x.getDay() + 6) % 7, pct = (a, b) => b ? r(100 * a / b, 1) : null, menor = (a, b) => a < b ? -1 : a > b ? 1 : 0;

export const todas = eq => eq.filas(T).map(x => ({ ...x, _a: deFecha(x.Desde), _z: deFecha(x.Hasta) || deFecha(x.Desde) })).sort((x, y) => (y._a || 0) - (x._a || 0) || menor(t(y.Nombre), t(x.Nombre)));
export function laborables(a, z, porSemana) {
  const f = new Set(), l = [];
  for (let y = a.getFullYear(); y <= z.getFullYear(); y++) for (const x of festivos(y)) f.add(+x);
  for (let x = a; x <= z; x = mas(x, 1)) if (sem(x) < porSemana && !f.has(+x)) l.push(x);
  return l;
}
const entre = (lab, a, z) => lab.filter(x => x >= a && x <= z);
export function medir(eq, desde, hasta, dep, gente, filas) {
  gente ||= eq.filas('organigrama.xlsx').filter(x => t(x.Tipo) !== 'Vacante').map(x => ({ ...x, _i: deFecha(x.Ingreso), _b: deFecha(x.Baja) })); filas ||= todas(eq);
  const vacio = { tasa: null, programados: 0, perdidos: 0, eventos: 0, personas: 0, retardos: 0, minutos: 0, por_tipo: [], por_dia: [0, 0, 0, 0, 0, 0, 0], por_persona: new Map(), desde: null }, fs = filas.map(x => x._a).filter(Boolean);
  if (hasta > hoy()) hasta = hoy();
  if (!fs.length || hasta < desde) return vacio;
  const p = new Date(Math.min(...fs)), m1 = new Date(p.getFullYear(), p.getMonth(), 1); if (m1 > desde) desde = m1;
  if (desde > hasta) return vacio;
  const lab = laborables(desde, hasta, Math.trunc(d.metas(eq).dias_semana)), g = new Map(gente.filter(x => dep === undefined || (t(x.Departamento) || SIN) === dep).map(x => [t(x.Clave), x])); let prog = 0;
  const pos = (x, fin) => { let a = 0, b = lab.length; while (a < b) { const m = a + b >> 1; (fin ? lab[m] <= x : lab[m] < x) ? a = m + 1 : b = m; } return a; };
  for (const x of g.values()) prog += Math.max(0, pos(x._b && x._b < hasta ? x._b : hasta, 1) - pos(x._i && x._i > desde ? x._i : desde));
  const dias = new Map(), tipo = new Map(), dia = [0, 0, 0, 0, 0, 0, 0], per = new Map(), o = x => { const i = [...TIPOS, SUSPENSION].indexOf(t(x.Tipo)); return i < 0 ? 9 : i; }; let ev = 0, ret = 0, mins = 0;
  for (const x of [...filas].sort((a, z) => o(a) - o(z))) {
    const k = t(x.Persona), q = t(x.Tipo); if (!g.has(k) || !x._a || q === VACACIONES || x._z < desde || x._a > hasta) continue;
    const m = num(x.Minutos); let s = 0;
    for (let i = pos(x._a), f = pos(x._z, 1); i < f; i++) { const c = k + '|' + i, v = Math.min(m ? m / JORNADA : 1, 1 - (dias.get(c) || 0)); if (v > 0) { dias.set(c, (dias.get(c) || 0) + v); s += v; dia[sem(lab[i])] += v; } }
    ev++; tipo.set(q, (tipo.get(q) || 0) + s); const y = per.get(k) || { dias: 0, retardos: 0, faltas: 0 }; y.dias += s; if (q === RETARDO) { y.retardos++; ret++; mins += Math.trunc(m); } if (q === FALTA) y.faltas++; per.set(k, y);
  }
  const tot = [...per.values()].reduce((s, y) => s + y.dias, 0); for (const y of per.values()) y.dias = r(y.dias);
  return { tasa: pct(tot, prog), programados: prog, perdidos: r(tot), eventos: ev, personas: per.size, retardos: ret, minutos: mins, por_tipo: [...tipo].map(([k, v]) => [k, r(v)]).sort((a, z) => z[1] - a[1] || menor(a[0], z[0])), por_dia: dia.map(v => r(v)), por_persona: per, desde };
}
export function atencion(eq, h = hoy()) {
  const l30 = mas(h, -29), act = new Map(d.nodos(eq).filter(x => t(x.Tipo) === 'Persona').map(x => [x.Clave, x])), s = Math.trunc(d.metas(eq).dias_semana), lab = laborables(mas(h, -89), h, s), por = new Map(), out = [];
  for (const x of todas(eq)) { const k = t(x.Persona); if (!por.has(k)) por.set(k, []); por.get(k).push(x); }
  const ds = x => x._a ? entre(lab, x._a, x._z < h ? x._z : h) : [];
  for (const [k, l] of por) {
    if (!act.has(k)) continue;
    const de = q => l.filter(x => q.includes(t(x.Tipo))), f = new Set(de([FALTA]).flatMap(ds).filter(x => x >= l30).map(Number)).size, q = de([RETARDO]).filter(x => x._a && x._a >= l30 && x._a <= h).length, o = de([FALTA, 'Falta justificada', 'Permiso']).flatMap(ds), lu = o.filter(x => [0, s - 1].includes(sem(x))).length, nombre = t(act.get(k).Nombre), pon = (nivel, dice) => out.push({ persona: k, nombre, nivel, dice });
    if (f >= 3) pon('rojo', `${f} faltas sin permiso en 30 días.` + (f > 3 ? ' Con más de 3, la Ley Federal del Trabajo (art. 47) permite terminar la relación. Consúltalo con tu abogado antes.' : ' Habla con esta persona hoy.'));
    else if (q >= 4) pon('naranja', `${q} retardos en 30 días. Revisa si es el transporte o el horario.`);
    else if (o.length >= 4 && lu >= o.length * .75) pon('naranja', `${lu} de sus ${o.length} ausencias de los últimos 90 días fueron pegadas al descanso.`);
  }
  return out.sort((a, z) => (a.nivel !== 'rojo') - (z.nivel !== 'rojo') || menor(a.nombre, z.nombre));
}
export const enDia = (eq, x) => new Map(todas(eq).filter(y => y._a && y._a <= x && y._z >= x).reverse().map(y => [t(y.Persona), y]));
export function fila(eq, k, tipo, desde, hasta, minutos, notas = '', origen = 'Celular', pago = '') {
  const p = d.nodos(eq).find(x => x.Clave === k), a = deFecha(desde), z = deFecha(hasta) || a, m = Math.trunc(num(minutos));
  if (!p) throw new Aviso('Elige a la persona.');
  if (!a) throw new Aviso('Escribe desde qué día.');
  if (z < a) throw new Aviso('La fecha final es antes de la inicial.');
  if (n.dias(a, z) > 370) throw new Aviso('Son demasiados días. Anótalo por partes.');
  if (tipo === RETARDO && !(m > 0 && m <= JORNADA)) throw new Aviso('Escribe cuántos minutos llegó tarde.');
  if (m && +a !== +z) throw new Aviso('Los permisos por horas son de un solo día.');
  if (m < 0 || m > JORNADA) throw new Aviso('Escribe los minutos con número, hasta 480.');
  const ya = todas(eq).find(x => t(x.Persona) === k && t(x.Tipo) === tipo && x._a <= z && x._z >= a); if (ya) throw new Aviso(`${t(p.Nombre)} ya tiene ${tipo.toLowerCase()} anotado el ${t(ya.Desde)}.`);
  return { tabla: T, f: { Clave: d.clave(), Persona: k, Nombre: t(p.Nombre), Departamento: t(p.Departamento), Tipo: tipo, Desde: fmt(a), Hasta: fmt(z), Minutos: m || '', 'Con pago': pago || (CON_PAGO.includes(tipo) ? 'Sí' : 'No'), Notas: notas, Origen: origen } };
}
