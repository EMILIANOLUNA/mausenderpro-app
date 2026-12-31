// Los mismos reportes que datos/reportes.py, para verlos en pantalla. prueba_celular.py compara cada cifra con la computadora.
// Cada reporte escribe en un Libro: indicadores, puntos, graficas y tablas. app.js lo pinta.
import { txt as t, num, nor, deFecha, fmt, hoy, dias, rolDe } from './nucleo.js';
import * as d from './datos.js';
import * as au from './ausencias.js';
import * as enc from './encuestas.js';

// ---- redondeo igual al de Python (los empates exactos van al par)
export function red(x, n = 0) {
  const p = 10 ** n;
  if (Number.isInteger(x * 2 ** (n + 1)) && Math.abs(x * p % 1) === .5) { const a = Math.trunc(x * p); return (a % 2 ? a + Math.sign(x) : a) / p; }
  return +x.toFixed(n);
}
const pct = (a, b) => b ? red(100 * a / b, 1) : null, g = v => String(+v.toPrecision(6)), miles = v => v.toLocaleString('en-US', { maximumFractionDigits: 0 });
export const dinero = n => { const a = Math.abs(n); return (n < 0 ? '-' : '') + '$' + (a < 1000 ? red(a, 2).toFixed(2) : miles(red(a))); };
const cuantos = (n, uno, varios) => `${miles(n)} ${n === 1 ? uno : varios}`;
const MES = 'ene feb mar abr may jun jul ago sep oct nov dic'.split(' ');
export const mas = (x, n) => new Date(x.getFullYear(), x.getMonth(), x.getDate() + n);
const mes1 = (x, n = 0) => new Date(x.getFullYear(), x.getMonth() + n, 1), nm = x => `${MES[x.getMonth()]} ${String(x.getFullYear()).slice(2)}`;
const en = (x, a, z) => !!(x && (!a || a <= x) && x <= z), menor = (a, b) => a < b ? -1 : a > b ? 1 : 0;
export const suma = (l, c = '_m') => red(l.reduce((s, x) => s + x[c], 0), 2);
const por = (l, clave, campo = '_m') => { const r = new Map(); for (const x of l) r.set(clave(x), (r.get(clave(x)) || 0) + x[campo]); return new Map([...r].map(([k, v]) => [k, red(v, 2)]).sort((a, b) => b[1] - a[1])); };
const top = (m, n = 8) => { const r = [...m]; return r.length <= n + 1 ? r : [...r.slice(0, n), ['Otros', red(r.slice(n).reduce((s, x) => s + x[1], 0), 2)]]; };
const contar = l => { const r = new Map(); for (const x of l) r.set(x, (r.get(x) || 0) + 1); return r; };
const grupos = (l, f) => { const r = new Map(); for (const x of l) { const k = f(x); if (!r.has(k)) r.set(k, []); r.get(k).push(x); } return r; };
const mayor = (l, f) => l.reduce((a, x) => a === null || f(x) > f(a) ? x : a, null);
const mesesDe = (hasta, n) => Array.from({ length: n }, (_, i) => mes1(hasta, i - n + 1));
function losMeses(desde, hasta, usados) {
  const u = usados.length ? new Date(Math.min(...usados)) : null, ini = u ? (desde && desde > u ? desde : u) : desde || hasta;
  return mesesDe(hasta, Math.max(1, Math.min(24, (hasta.getFullYear() - ini.getFullYear()) * 12 + hasta.getMonth() - ini.getMonth() + 1)));
}
const LUZ = { verde: 'verde', naranja: 'naranja', rojo: 'rojo', '': '' };

export class Libro {
  constructor() { this.p = []; }
  pon(q, x) { this.p.push({ q, ...x }); }
  indicadores(l) { this.pon('kpi', { l }); }                       // [nombre, valor, nota, color]
  puntos(l, titulo = 'Lo que hay que saber') { l = l.filter(Boolean); if (l.length) this.pon('puntos', { l, titulo }); }
  seccion(titulo) { this.pon('seccion', { titulo }); }
  grafica(titulo, nombres, series, dinero_ = false) { if (nombres.length && Object.values(series).some(s => s.some(Boolean))) this.pon('grafica', { titulo, nombres, series, dinero: dinero_ }); }
  hoja(titulo, columnas, filas, nota = '') { this.pon('hoja', { titulo, columnas, filas, nota }); }        // columnas: [nombre, tipo] tipo: $ % n d f
}

// ---- finanzas
export function finanzas(eq, desde, hasta) {
  const fs = eq.filas('facturas.xlsx').map(f => ({ ...f, _m: num(f.Monto), _p: num(f['Monto pagado']), _e: deFecha(f['Fecha emision']), _v: deFecha(f['Fecha vencimiento']), _c: deFecha(f['Fecha cobro']), _s: t(f.Estado), _k: t(f.Cliente) || 'Sin cliente' }));
  const gs = eq.filas('gastos_operativos.xlsx').map(x => ({ ...x, _m: num(x.Monto), _f: deFecha(x.Fecha), _k: t(x['Cliente vinculado']), _t: t(x.Categoria) || 'Sin categoría' }));
  const abiertas = fs.filter(f => ['Enviada', 'Pendiente de cobro', 'Pago parcial'].includes(f._s)).map(f => ({ ...f, _d: Math.max(f._m - f._p, 0), _a: f._v ? Math.max(0, dias(f._v, hoy())) : null })).filter(f => f._d > 0);
  return { ingresos: fs.filter(f => f._s === 'Cobrada' && en(f._c, desde, hasta)), gastos: gs.filter(x => en(x._f, desde, hasta)), emitidas: fs.filter(f => !['Cancelada', 'Sustituida'].includes(f._s) && en(f._e, desde, hasta)), abiertas, todosGastos: gs };
}
const antes = (a, z) => { if (!a) return null; const f = mas(a, -1); return [mas(f, -dias(a, z)), f]; };
const cambio = (x, y) => { if (!y) return ''; const p = pct(x - y, Math.abs(y)); return p ? `${p > 0 ? 'Subió' : 'Bajó'} ${g(Math.abs(p))}% contra el periodo anterior` : 'Igual que el periodo anterior'; };
const CUBETAS = [['Por vencer', a => a === 0], ['1 a 30 días', a => a !== null && a >= 1 && a <= 30], ['31 a 60 días', a => a !== null && a >= 31 && a <= 60], ['61 a 90 días', a => a !== null && a >= 61 && a <= 90], ['Más de 90 días', a => a !== null && a > 90], ['Sin fecha', a => a === null]];
function resultados(w, eq, a, z, x) {
  const ing = suma(x.ingresos), gas = suma(x.gastos), ut = red(ing - gas, 2), an = antes(a, z), v = an && finanzas(eq, ...an), vi = v ? suma(v.ingresos) : null, vg = v ? suma(v.gastos) : null, margen = pct(ut, ing), ven = suma(x.abiertas.filter(f => f._a), '_d');
  w.indicadores([['Ingresos cobrados', dinero(ing), cambio(ing, vi), 'azul'], ['Gastos', dinero(gas), cambio(gas, vg), 'naranja'], ['Utilidad', dinero(ut), cambio(ut, v ? vi - vg : null), ut >= 0 ? 'verde' : 'rojo'],
    ['Margen', margen === null ? 'Sin datos' : `${g(margen)}%`, 'De cada $100 cobrados, lo que queda', margen === null ? '' : margen >= 20 ? 'verde' : margen >= 0 ? 'naranja' : 'rojo'], ['Facturado', dinero(suma(x.emitidas)), `${x.emitidas.length} facturas emitidas en el periodo`, ''],
    ['Por cobrar', dinero(suma(x.abiertas, '_d')), 'Todo lo pendiente al día de hoy', ''], ['Vencido', dinero(ven), 'Ya pasó su fecha de pago', ven ? 'rojo' : 'verde'], ['Clientes que pagaron', miles(new Set(x.ingresos.map(f => f._k)).size), 'En el periodo', '']]);
  return [ing, gas, ut];
}
function mensual(x, a, z) {
  const ms = losMeses(a, z, [...x.ingresos.map(f => f._c), ...x.gastos.map(y => y._f)]), i = {}, q = {};
  for (const f of x.ingresos) i[+mes1(f._c)] = (i[+mes1(f._c)] || 0) + f._m;
  for (const y of x.gastos) q[+mes1(y._f)] = (q[+mes1(y._f)] || 0) + y._m;
  return [ms, ms.map(m => red(i[+m] || 0, 2)), ms.map(m => red(q[+m] || 0, 2))];
}
const hojaMes = (w, ms, i, q) => w.hoja('Por mes', [['Mes'], ['Ingresos', '$'], ['Gastos', '$'], ['Utilidad', '$'], ['Margen', '%']], ms.map((m, j) => [nm(m), i[j], q[j], red(i[j] - q[j], 2), pct(i[j] - q[j], i[j])]));
function repFinanzas(w, eq, a, z) {
  const x = finanzas(eq, a, z), [ing, gas, ut] = resultados(w, eq, a, z, x), [ms, i, q] = mensual(x, a, z), cat = por(x.gastos, y => y._t), cli = por(x.ingresos, y => y._k), [c1] = cat, [k1] = cli;
  const peor = ms.length > 1 ? ms.map((m, j) => [m, i[j], q[j]]).reduce((s, y) => y[1] - y[2] < s[1] - s[2] ? y : s) : null;
  w.puntos([ing || gas ? `${ut >= 0 ? 'Ganaste' : 'Perdiste'} ${dinero(Math.abs(ut))}: entraron ${dinero(ing)} y salieron ${dinero(gas)}.` : 'No hay ingresos ni gastos en este periodo.', gas ? `Tu gasto más grande es ${c1[0]}: ${dinero(c1[1])}, el ${g(pct(c1[1], gas))}% del total.` : '',
    ing ? `${k1[0]} es el cliente que más pagó: ${dinero(k1[1])}, el ${g(pct(k1[1], ing))}% de tus ingresos.` : '', peor && (ing || gas) ? `Tu mes más bajo fue ${nm(peor[0])}, con ${dinero(Math.abs(peor[1] - peor[2]))} de ${peor[1] >= peor[2] ? 'utilidad' : 'pérdida'}.` : '']);
  w.grafica('Ingresos y gastos por mes', ms.map(nm), { Ingresos: i, Gastos: q }, true);
  w.grafica('En qué se gasta', top(cat, 6).map(y => y[0]), { Gastos: top(cat, 6).map(y => y[1]) }, true);
  w.grafica('Clientes que más pagaron', top(cli, 7).map(y => y[0]), { Ingresos: top(cli, 7).map(y => y[1]) }, true);
  hojaMes(w, ms, i, q);
  w.hoja('Gastos por categoría', [['Categoría'], ['Gastos', '$'], ['Parte del total', '%'], ['Registros', 'n']], [...cat].map(([k, v]) => [k, v, pct(v, gas), x.gastos.filter(y => y._t === k).length]));
}
function repCobranza(w, eq, a, z) {
  const ab = finanzas(eq, a, z).abiertas, tot = suma(ab, '_d'), ven = ab.filter(f => f._a), cub = CUBETAS.map(([n, ok]) => [n, ab.filter(f => ok(f._a))]), cli = por(ab, f => f._k, '_d'), viejo = mayor(ven, f => f._a), [k1] = cli;
  w.indicadores([['Por cobrar', dinero(tot), `${ab.length} facturas`, 'azul'], ['Vencido', dinero(suma(ven, '_d')), `${ven.length} facturas`, ven.length ? 'rojo' : 'verde'], ['Parte vencida', `${g(pct(suma(ven, '_d'), tot) || 0)}%`, 'Del total por cobrar', ''],
    ['Atraso promedio', ven.length ? `${red(ven.reduce((s, f) => s + f._a, 0) / ven.length)} días` : '0 días', 'De las facturas vencidas', '']]);
  w.puntos([k1 ? `${k1[0]} es quien más debe: ${dinero(k1[1])}.` : 'Nadie te debe. Todo está cobrado.', viejo ? `La más atrasada es la factura ${t(viejo.Folio)} de ${viejo._k}: ${viejo._a} días y ${dinero(viejo._d)}.` : '',
    cub[4][1].length ? `${cuantos(cub[4][1].length, 'factura tiene', 'facturas tienen')} más de 90 días de atraso. Empieza por ahí: es lo más difícil de cobrar.` : '', cub[5][1].length ? `${cuantos(cub[5][1].length, 'factura no tiene', 'facturas no tienen')} fecha de vencimiento. Ponla para saber cuándo cobrar.` : '']);
  w.grafica('Cuánto te deben según su atraso', cub.map(c => c[0]), { 'Por cobrar': cub.map(c => suma(c[1], '_d')) }, true);
  w.grafica('Quién te debe más', top(cli, 7).map(y => y[0]), { 'Por cobrar': top(cli, 7).map(y => y[1]) }, true);
  w.hoja('Por cliente', [['Cliente'], ...CUBETAS.map(c => [c[0], '$']), ['Total', '$']], [...cli].map(([k, v]) => [k, ...CUBETAS.map(([, ok]) => suma(ab.filter(f => f._k === k && ok(f._a)), '_d')), v]));
  w.hoja('Facturas por cobrar', [['Folio'], ['Cliente'], ['Concepto'], ['Emitida', 'f'], ['Vence', 'f'], ['Días de atraso', 'n'], ['Monto', '$'], ['Pagado', '$'], ['Pendiente', '$']], [...ab].sort((x, y) => (y._a || 0) - (x._a || 0)).map(f => [t(f.Folio), f._k, t(f.Concepto), f._e, f._v, f._a, f._m, f._p, f._d]));
}
function repRentabilidad(w, eq, a, z) {
  const x = finanzas(eq, a, z), i = por(x.ingresos, y => y._k), q = por(x.gastos.filter(y => y._k), y => y._k);
  const fs = [...new Set([...i.keys(), ...q.keys()])].map(c => { const p = i.get(c) || 0, r = q.get(c) || 0; return [c, p, r, red(p - r, 2), pct(p - r, p)]; }).sort((p, r) => r[3] - p[3]), sin = suma(x.gastos.filter(y => !y._k)), malos = fs.filter(f => f[3] < 0);
  w.indicadores([['Clientes con movimiento', String(fs.length), '', 'azul'], ['Utilidad directa', dinero(fs.reduce((s, f) => s + f[3], 0)), 'Cobrado menos gastos de cada cliente', 'verde'], ['Clientes con pérdida', String(malos.length), 'Cuestan más de lo que pagan', malos.length ? 'rojo' : 'verde'], ['Gastos sin cliente', dinero(sin), 'Renta, sueldos y otros generales', 'naranja']]);
  w.puntos([fs.length && fs[0][3] > 0 ? `${fs[0][0]} es tu cliente más rentable: te dejó ${dinero(fs[0][3])}.` : '', malos.length ? `${malos.at(-1)[0]} te costó ${dinero(-malos.at(-1)[3])} más de lo que pagó.` : '', sin ? `${dinero(sin)} de gastos no están ligados a un cliente. Si ligas los que correspondan, este reporte será más exacto.` : '']);
  w.grafica('Ingresos y gastos por cliente', fs.slice(0, 10).map(f => f[0]), { Ingresos: fs.slice(0, 10).map(f => f[1]), Gastos: fs.slice(0, 10).map(f => f[2]) }, true);
  w.hoja('Rentabilidad por cliente', [['Cliente'], ['Ingresos', '$'], ['Gastos ligados', '$'], ['Utilidad', '$'], ['Margen', '%']], fs);
  w.hoja('Presupuesto y gasto real', [['Presupuesto'], ['Empresa'], ['Categoría'], ['Estado'], ['Presupuestado', '$'], ['Gastado', '$'], ['Disponible', '$'], ['Usado', '%']], eq.filas('presupuestos.xlsx').map(p => {
    const pa = deFecha(p['Periodo inicio']), pz = deFecha(p['Periodo fin']), emp = t(p.Empresa), cat = t(p.Categoria), m = num(p['Monto presupuestado']);
    const real = suma(x.todosGastos.filter(y => (!emp || y._k === emp) && (!cat || y._t === cat) && (!pa || y._f && y._f >= pa) && (!pz || y._f && y._f <= pz)));
    return [t(p.Nombre), emp, cat, t(p.Estado), m, real, red(m - real, 2), pct(real, m)];
  }), 'El gasto se cuenta solo dentro de las fechas de cada presupuesto.');
}

// ---- reclutamiento
const CONTRATO = ['Contratado', 'En garantia', 'Garantia cumplida'], AVANZO = ['Entrevista', 'Reagendado', ...CONTRATO];
export function embudo(fs) {
  const e = f => t(f.Estatus), v = f => t(f['Acudio entrevista']).toLowerCase(), entrevistas = fs.filter(f => CONTRATO.includes(e(f)) || ['si', 'sí'].includes(v(f))).length, citados = fs.filter(f => AVANZO.includes(e(f)) || ['si', 'sí', 'no'].includes(v(f))).length;
  const c = fs.filter(f => CONTRATO.includes(e(f)) || deFecha(f['Fecha contratacion'])), ds = c.filter(f => deFecha(f['Fecha contratacion'])).map(f => dias(deFecha(f['Fecha contacto']), deFecha(f['Fecha contratacion']))).filter(x => x >= 0), garantia = c.filter(f => e(f) === 'Garantia cumplida').length, salieron = c.filter(f => !CONTRATO.includes(e(f))).length;
  return { contactos: fs.length, citados, entrevistas, contratados: c.length, garantia, salieron, efectividad: pct(c.length, entrevistas), conversion: pct(c.length, fs.length), asistencia: pct(entrevistas, citados), garantiaPct: pct(garantia, garantia + salieron), dias: ds.length ? red(ds.reduce((x, y) => x + y, 0) / ds.length, 1) : null };
}
export const candidatos = (eq, a, z) => eq.filas('candidatos.xlsx').map(c => ({ ...c, _f: deFecha(c['Fecha contacto']), _h: deFecha(c['Fecha contratacion']), _s: t(c.Estatus) })).filter(c => en(c._f, a, z));
const embudos = (cs, campo) => [...grupos(cs, c => t(c[campo]) || 'Sin asignar')].map(([k, v]) => [k, embudo(v)]).sort((x, y) => y[1].contratados - x[1].contratados || y[1].contactos - x[1].contactos);
const P = (v, u = '%') => v === null || v === undefined ? 'Sin datos' : `${g(v)}${u}`;
function repReclutamiento(w, eq, a, z) {
  const cs = candidatos(eq, a, z), m = d.metas(eq), e = embudo(cs), rec = embudos(cs, 'Reclutador'), vac = embudos(cs, 'Vacante'), emp = embudos(cs, 'Empresa'), luz = (q, v) => LUZ[d.semaforo(q, v, m)];
  w.indicadores([['Contactados', miles(e.contactos), 'Candidatos del periodo', 'azul'], ['Entrevistados', miles(e.entrevistas), `Asistió el ${P(e.asistencia)} de los citados`, ''], ['Contratados', miles(e.contratados), `${P(e.conversion)} de los contactados`, ''], ['Efectividad', P(e.efectividad), `Contratados de los entrevistados. Meta ${g(m.efectividad)}%`, luz('efectividad', e.efectividad)],
    ['Garantía cumplida', P(e.garantiaPct), `Meta ${g(m.garantia)}%`, luz('garantia', e.garantiaPct)], ['Salieron antes', String(e.salieron), 'Contratados que ya no están', ''], ['Días para contratar', P(e.dias, ''), 'Desde el primer contacto', ''], ['Reclutadores', String(rec.filter(r => r[0] !== 'Sin asignar').length), 'Con candidatos en el periodo', '']]);
  const mejor = mayor(rec.filter(([k, v]) => k !== 'Sin asignar' && v.entrevistas >= 5 && v.efectividad), x => x[1].efectividad), dif = mayor(vac.filter(x => !x[1].contratados), x => x[1].contactos), sin = rec.find(x => x[0] === 'Sin asignar');
  w.puntos([e.conversion !== null ? `De cada 100 candidatos contactados se contratan ${g(e.conversion)}.` : 'No hay candidatos en este periodo.', mejor ? `${mejor[0]} tiene la mejor efectividad: ${g(mejor[1].efectividad)}% con ${mejor[1].entrevistas} entrevistas.` : '',
    dif && dif[1].contactos >= 5 ? `La vacante más difícil es ${dif[0]}: ${dif[1].contactos} contactados y ningún contrato.` : '', sin ? `${cuantos(sin[1].contactos, 'candidato no tiene', 'candidatos no tienen')} reclutador asignado.` : '']);
  w.grafica('Del contacto a la garantía', ['Contactados', 'Citados', 'Entrevistados', 'Contratados', 'Garantía cumplida'], { Candidatos: [e.contactos, e.citados, e.entrevistas, e.contratados, e.garantia] });
  const et = contar(cs.map(c => c._s || 'Sin etapa')), ets = [...d.ETAPAS, 'Sin etapa'].filter(x => et.get(x));
  w.grafica('En qué etapa están', ets, { Candidatos: ets.map(x => et.get(x)) });
  const ms = losMeses(a, z, cs.map(c => c._f)), con = contar(cs.map(c => +mes1(c._f))), hechos = contar(cs.filter(c => c._h).map(c => +mes1(c._h)));
  w.grafica('Contactados y contratados por mes', ms.map(nm), { Contactados: ms.map(x => con.get(+x) || 0), Contratados: ms.map(x => hechos.get(+x) || 0) });
  for (const [n, x, l] of [['Por reclutador', 'Reclutador', rec], ['Por vacante', 'Vacante', vac], ['Por cliente', 'Cliente', emp]]) w.hoja(n, [[x], ['Contactados', 'n'], ['Entrevistados', 'n'], ['Contratados', 'n'], ['Efectividad', '%'], ['Garantía cumplida', '%'], ['Días para contratar', 'd']], l.map(([k, v]) => [k, v.contactos, v.entrevistas, v.contratados, v.efectividad, v.garantiaPct, v.dias]));
}

// ---- personal
const SIN = 'Sin departamento', dep = x => t(x.Departamento) || SIN;
function rotacion(gente, a, z, dp) {
  const l = gente.filter(x => dp === undefined || dep(x) === dp), act = q => l.filter(x => (!x._i || x._i <= q) && (!x._b || x._b > q)).length, ini = act(mas(a, -1)), fin = act(z), b = l.filter(x => x._b && x._b >= a && x._b <= z), con = b.filter(x => x._i), tempranas = con.filter(x => dias(x._i, x._b) < 90).length, prom = (ini + fin) / 2;
  return { inicio: ini, con: con.length, fin, altas: l.filter(x => x._i && x._i >= a && x._i <= z).length, bajas: b.length, rotacion: prom ? pct(b.length, prom) : b.length ? null : 0, tempranas, temprana: pct(tempranas, con.length), motivos: [...contar(b.map(x => t(x['Tipo de baja']) || 'Sin motivo'))].sort((x, y) => y[1] - x[1]) };
}
function cobertura(eq, a, z, meta, dp) {
  const vs = eq.filas('vacantes.xlsx').filter(v => dp === undefined || dep(v) === dp).map(v => ({ ...v, _a: deFecha(v.Apertura), _c: deFecha(v.Cierre), _l: Math.trunc(num(v.Lugares, 1)), _n: Math.trunc(num(v.Cubiertos)) })).filter(v => v._a && v._a <= z && (!v._c || v._c >= a) && t(v.Estado) !== 'Cancelada');
  const c = vs.filter(v => t(v.Estado) === 'Cubierta' && v._c && v._c >= a && v._c <= z).map(v => dias(v._a, v._c)), ab = vs.filter(v => t(v.Estado) === 'Abierta'), lugares = vs.reduce((s, v) => s + v._l, 0), cubiertos = vs.reduce((s, v) => s + v._n, 0);
  return { dias: c.length ? red(c.reduce((x, y) => x + y, 0) / c.length, 1) : null, cerradas: c.length, abiertas: ab.length, lugares, cubiertos, cumplimiento: pct(cubiertos, lugares), atrasadas: ab.map(v => ({ Puesto: t(v.Puesto), dias: dias(v._a, hoy()), a: +v._a })).sort((x, y) => y.a - x.a).filter(v => v.dias > meta).sort((x, y) => y.dias - x.dias) };
}
function capacitacion(eq, ns, a, z, dp) {
  const p = new Set(ns.filter(x => t(x.Tipo) === 'Persona' && (dp === undefined || dep(x) === dp)).map(x => x.Clave)), cs = eq.filas('capacitaciones.xlsx').filter(c => p.has(t(c.Persona)) && (!deFecha(c.Fecha) || en(deFecha(c.Fecha), a, z))), h = cs.filter(c => t(c.Estado) === 'Completado'), horas = h.reduce((s, c) => s + num(c.Horas), 0);
  return { asignados: cs.length, completados: h.length, porcentaje: pct(h.length, cs.length), horasPersona: p.size ? red(horas / p.size, 1) : 0 };
}
export function tablero(eq, a, z) {
  const gente = eq.filas('organigrama.xlsx').filter(x => t(x.Tipo) !== 'Vacante').map(x => ({ ...x, _i: deFecha(x.Ingreso), _b: deFecha(x.Baja) })), ns = d.nodos(eq), faltas = au.todas(eq), m = d.metas(eq), n = Math.max(1, dias(a, z) / 30.4375);
  const deptos = [...new Set([...gente.map(dep), ...eq.filas('vacantes.xlsx').filter(v => t(v.Estado) !== 'Cancelada').map(dep)])].sort((x, y) => (x === SIN) - (y === SIN) || menor(x.toLowerCase(), y.toLowerCase()));
  const uno = dp => { const r = rotacion(gente, a, z, dp); r.mensual = r.rotacion === null ? null : red(r.rotacion / n, 1); return { r, c: cobertura(eq, a, z, m.cobertura, dp), k: capacitacion(eq, ns, a, z, dp), u: au.medir(eq, a, z, dp, gente, faltas) }; };
  return { general: uno(), departamentos: deptos.map(x => [x, uno(x)]), metas: m, nMeses: n, meses: mesesDe(z, 12).map((x, i) => ({ mes: x, ...rotacion(gente, x, i === 11 && mas(mes1(x, 1), -1) > z ? z : mas(mes1(x, 1), -1)) })) };
}
function repPersonal(w, eq, desde, z) {
  const ing = eq.filas('organigrama.xlsx').map(x => deFecha(x.Ingreso)).filter(Boolean), a = desde || new Date(Math.min(...ing, new Date(z.getFullYear(), 0, 1))), x = tablero(eq, a, z), { r, c, k } = x.general, m = x.metas, luz = (q, v) => LUZ[d.semaforo(q, v, m)];
  w.indicadores([['Personas', String(r.fin), `Entraron ${r.altas} y se fueron ${r.bajas}`, 'azul'], ['Rotación mensual', P(r.mensual), `Meta: máximo ${g(m.rotacion)}%`, luz('rotacion', r.mensual)], ['Rotación del periodo', P(r.rotacion), 'Bajas entre el promedio de personal', ''], ['Se van antes de 90 días', P(r.temprana), `Meta: máximo ${g(m.temprana)}% de las bajas`, luz('temprana', r.temprana)],
    ['Tiempo de cobertura', P(c.dias, ' días'), `Meta: máximo ${g(m.cobertura)} días`, luz('cobertura', c.dias)], ['Vacantes cubiertas', P(c.cumplimiento), `${c.cubiertos} de ${c.lugares} lugares`, luz('cumplimiento', c.cumplimiento)], ['Capacitación', P(k.porcentaje), `${k.completados} de ${k.asignados} cursos completados`, luz('capacitacion', k.porcentaje)], ['Ausentismo', P(x.general.u.tasa), `Meta: máximo ${g(m.ausentismo)}%`, luz('ausentismo', x.general.u.tasa)]]);
  const peor = mayor(x.departamentos.filter(y => y[1].r.bajas), y => y[1].r.rotacion || 0);
  w.puntos([peor ? `${peor[0]} es el departamento con más rotación: ${peor[1].r.bajas} bajas, ${P(peor[1].r.rotacion)} de su personal.` : 'No hubo bajas en el periodo.', r.motivos.length ? `El motivo más común para irse es: ${r.motivos[0][0].toLowerCase()} (${r.motivos[0][1]} de ${r.bajas}).` : '',
    r.tempranas ? `${r.tempranas} de las bajas fueron antes de 90 días. Revisa la selección y los primeros días de trabajo.` : '', c.atrasadas.length ? `${cuantos(c.atrasadas.length, 'vacante ya pasó', 'vacantes ya pasaron')} la meta de ${g(m.cobertura)} días. La más atrasada: ${c.atrasadas[0].Puesto}, ${c.atrasadas[0].dias} días.` : '']);
  w.grafica('Rotación de los últimos 12 meses (%)', x.meses.map(y => nm(y.mes)), { 'Rotación': x.meses.map(y => y.rotacion || 0) });
  w.grafica('Entradas y salidas', x.meses.map(y => nm(y.mes)), { Entraron: x.meses.map(y => y.altas), Salieron: x.meses.map(y => y.bajas) });
  w.grafica('Por qué se van', r.motivos.map(y => y[0]), { Bajas: r.motivos.map(y => y[1]) });
  const cd = x.departamentos.filter(y => y[1].k.porcentaje !== null);
  w.grafica('Capacitación por departamento (%)', cd.map(y => y[0]), { 'Capacitación': cd.map(y => y[1].k.porcentaje) });
  w.hoja('Indicadores', [['Departamento'], ['Personas', 'n'], ['Entraron', 'n'], ['Bajas', 'n'], ['Rotación del periodo', '%'], ['Rotación mensual', '%'], ['Días de cobertura', 'd'], ['Vacantes cubiertas', '%'], ['Capacitación', '%'], ['Horas por persona', 'd'], ['Ausentismo', '%']], [['General', x.general], ...x.departamentos].map(([n, y]) => [n, y.r.fin, y.r.altas, y.r.bajas, y.r.rotacion, y.r.mensual, y.c.dias, y.c.cumplimiento, y.k.porcentaje, y.k.horasPersona, y.u.tasa]));
}
function repAusentismo(w, eq, desde, z) {
  const gente = eq.filas('organigrama.xlsx').filter(x => t(x.Tipo) !== 'Vacante').map(x => ({ ...x, _i: deFecha(x.Ingreso), _b: deFecha(x.Baja) })), fs = au.todas(eq), m = d.metas(eq), a = desde || new Date(Math.min(...fs.map(x => x._a).filter(Boolean), mes1(z)));
  const y = au.medir(eq, a, z, undefined, gente, fs), act = gente.filter(x => !x._b), sin = (y.por_tipo.find(x => x[0] === au.FALTA) || [0, 0])[1], tope = z < hoy() ? z : hoy();
  w.indicadores([['Ausentismo', y.tasa === null ? 'Sin datos' : g(y.tasa) + '%', `Meta: máximo ${g(m.ausentismo)}%`, LUZ[d.semaforo('ausentismo', y.tasa, m)]], ['Días perdidos', g(y.perdidos), `de ${miles(y.programados)} días de trabajo`, ''], ['Faltas sin permiso', g(sin), 'Días que nadie autorizó', sin ? 'rojo' : 'verde'], ['Retardos', String(y.retardos), `${miles(y.minutos)} minutos`, ''],
    ['Personas con ausencias', String(y.personas), `de ${act.length} activas`, ''], ['Sin fallar', String(act.filter(x => !y.por_persona.has(t(x.Clave))).length), 'Personas activas sin ausencias', 'verde']]);
  const por = [...new Set(gente.map(dep))].sort((p, q) => menor(p.toLowerCase(), q.toLowerCase())).map(k => [k, au.medir(eq, a, z, k, gente, fs)]).filter(x => x[1].programados), peor = mayor(por.filter(x => x[1].tasa), x => x[1].tasa), i = y.por_dia.indexOf(Math.max(...y.por_dia)), at = au.atencion(eq, tope), s = Math.trunc(m.dias_semana);
  w.puntos([peor ? `${peor[0]} es el departamento con más ausentismo: ${g(peor[1].tasa)}%.` : 'No hay ausencias en el periodo.', y.perdidos ? `El día que más se falta es ${au.DIAS[i].toLowerCase()}, con ${g(y.por_dia[i])} días perdidos.` : '', y.perdidos ? `La causa principal es: ${y.por_tipo[0][0].toLowerCase()}, ${g(y.por_tipo[0][1])} días.` : '',
    at.length ? `Conviene platicar con ${cuantos(at.length, 'persona', 'personas')}: ${at.slice(0, 4).map(x => x.nombre).join(', ')}.` : '', y.desde && y.desde > a ? `Se mide desde el ${fmt(y.desde)}, el mes del primer registro.` : '']);
  w.grafica('Ausentismo de los últimos 12 meses (%)', mesesDe(tope, 12).map(nm), { Ausentismo: mesesDe(tope, 12).map(x => { const f = mas(mes1(x, 1), -1); return au.medir(eq, x, f > tope ? tope : f, undefined, gente, fs).tasa || 0; }) }, true);
  w.grafica('Por qué faltan', y.por_tipo.map(x => x[0]), { 'Días': y.por_tipo.map(x => x[1]) });
  w.grafica('Qué día se falta más', au.DIAS.slice(0, s), { 'Días': y.por_dia.slice(0, s) });
  const nom = new Map(gente.map(x => [t(x.Clave), x]));
  w.hoja('Por persona', [['Nombre'], ['Puesto'], ['Departamento'], ['Días perdidos', 'd'], ['Veces sin permiso', 'n'], ['Retardos', 'n']], [...y.por_persona].map(([k, v]) => [t(nom.get(k).Nombre), t(nom.get(k).Puesto), t(nom.get(k).Departamento), v.dias, v.faltas, v.retardos]).sort((p, q) => q[3] - p[3] || menor(p[0], q[0])));
  if (at.length) w.hoja('Con quién platicar', [['Nombre'], ['Motivo']], at.map(x => [x.nombre, x.dice]));
}
const PC = v => v === null || v === undefined ? 'Sin datos' : `${g(v)}%`, signo = v => (v >= 0 ? '+' : '') + v;
function repClima(w, eq, desde, z) {
  const l = enc.todas(eq).filter(x => enc.deIso(x.de) <= z && (!desde || enc.deIso(x.a) >= desde)), rs = l.map(x => enc.resultado(eq, x.id)), r = rs.find(x => !x.faltan);
  if (!r) { w.puntos([rs.length ? `${rs[0].nombre}: contestaron ${rs[0].contestaron}. Se muestra con al menos ${enc.MINIMO} respuestas, para que nadie sepa quién dijo qué.` : 'No hay encuestas de clima en estas fechas.']); return; }
  const p = enc.participacion(r), a = r.antes, luz = v => enc.color(v);
  w.indicadores([['Clima laboral', PC(r.general), 'Respuestas de acuerdo. Meta: 75%', luz(r.general)], ['Participación', PC(p), `${r.contestaron} de ${r.gente} personas`, p === null ? '' : p >= 70 ? 'verde' : 'naranja'], ['Recomendarían trabajar aquí', r.enps === null ? 'Sin datos' : signo(r.enps), 'De -100 a 100. Arriba de 0 es bueno', r.enps === null ? '' : r.enps > 0 ? 'verde' : 'rojo'],
    ['Contra la anterior', a ? signo((r.general - a.general).toFixed(1)) : 'Sin datos', a ? a.nombre : 'Es la primera', !a ? '' : r.general >= a.general ? 'verde' : 'rojo']]);
  const mejor = mayor(r.temas, x => x[1] === null ? -1 : x[1]);
  w.puntos([`Lo mejor calificado es ${mejor[0].toLowerCase()}, con ${PC(mejor[1])}.`, ...enc.consejos(r).map(([c, v, q]) => `${c}, ${PC(v)}: ${q}`), r.ocultos ? `${r.ocultos} respuestas son de áreas con menos de ${enc.MINIMO} o se juntaron para cuidar el anonimato. Cuentan en el total.` : '', 'Esta encuesta no sustituye los cuestionarios de la NOM-035.']);
  w.grafica('De acuerdo por tema (%)', r.temas.map(x => x[0]), { 'De acuerdo': r.temas.map(x => x[1] || 0) }, true);
  const his = rs.filter(x => !x.faltan).reverse(); w.grafica('Cómo ha cambiado (%)', his.map(x => x.nombre), { Clima: his.map(x => x.general || 0) });
  w.hoja('Preguntas', [['Tema'], ['Pregunta'], ['Respuestas', 'n'], ['De acuerdo', '%'], ...enc.ESCALA.map(x => [x, 'n'])], r.preguntas.map(x => [x.d, x.q, x.n, x.favor, ...x.cuenta]));
  if (r.deptos.length) w.hoja('Por departamento', [['Departamento'], ['Respuestas', 'n'], ...r.temas.map(x => [x[0], '%'])], r.deptos.map(([c, x]) => [c, x.n, ...x.temas]));
  w.hoja('Comentarios', [['Pregunta'], ['Comentario']], r.comentarios.flatMap(([q, cs]) => cs.map(c => [q, c])));
}
function repSalidas(w, eq, desde, z) {
  const l = enc.salidas(eq, desde, z), m = enc.resumen(l), bajas = eq.filas('organigrama.xlsx').filter(x => t(x.Tipo) !== 'Vacante' && en(deFecha(x.Baja), desde, z)).length;
  w.indicadores([['Encuestas contestadas', String(m.n), `Hubo ${cuantos(bajas, 'baja', 'bajas')} en estas fechas`, ''], ['Se pudo evitar', PC(m.evitables), 'Dijeron sí o tal vez', m.evitables === null ? '' : m.evitables >= 50 ? 'rojo' : 'naranja'], ['Volverían', PC(m.volverian), 'Dijeron que sí', ''], ['Recomendarían trabajar aquí', m.enps === null ? 'Sin datos' : signo(m.enps), 'De -100 a 100. Arriba de 0 es bueno', m.enps === null ? '' : m.enps > 0 ? 'verde' : 'rojo']]);
  const mot = m.motivos[0], bajo = m.temas.filter(x => x[1] !== null).sort((a, b) => a[1] - b[1] || menor(a[0], b[0]))[0];
  w.puntos([mot ? `La razón principal para irse es: ${mot[0].toLowerCase()} (${mot[1]} de ${m.n}).` : 'Nadie ha contestado en estas fechas.', bajo ? `Lo peor calificado es ${bajo[0].toLowerCase()}: ${PC(bajo[1])} de acuerdo.` : '', bajo ? enc.HACER[bajo[0]] || '' : '']);
  w.grafica('Razón principal', m.motivos.map(x => x[0]), { Personas: m.motivos.map(x => x[1]) }, true); w.grafica('Qué más influyó', m.otros.map(x => x[0]), { Personas: m.otros.map(x => x[1]) }); w.grafica('De qué departamento', m.deptos.map(x => x[0]), { Personas: m.deptos.map(x => x[1]) });
  const esc = enc.SALIDA.filter(p => !p.t), libre = enc.SALIDA.filter(p => p.t === 'x');
  w.hoja('Una por una', [['Nombre'], ['Puesto'], ['Departamento'], ['Contestó', 'f'], ['Meses', 'd'], ['Razón principal'], ['Qué más influyó'], ['Se pudo evitar'], ['Volvería'], ['Recomienda', 'n'], ...esc.map(p => [p.d, 'n']), ...libre.map(p => [p.q])], l.map(x => [x.nombre, x.puesto, x.departamento, x.fecha, x.meses, x.r.mot ?? null, (x.r.otr || []).join(', '), x.r.evi ?? null, x.r.vol ?? null, x.r.enps ?? null, ...esc.map(p => x.r[p.k] ?? null), ...libre.map(p => x.r[p.k] || '')]));
}
function repCosto(w, eq, a, z) {
  const x = finanzas(eq, a, z), cs = candidatos(eq, a, z), gas = suma(x.gastos), n = cs.length, ok = c => CONTRATO.includes(c._s) || !!c._h, con = cs.filter(ok).length, pc = por(x.gastos.filter(y => y._k), y => y._k), emp = grupos(cs, c => t(c.Empresa) || 'Sin cliente');
  const general = red(gas - [...emp.keys()].reduce((s, k) => s + (pc.get(k) || 0), 0), 2), filas = [], vac = [];
  for (const [k, l] of emp) {
    const p = pc.get(k) || 0, q = red(p + general * l.length / n, 2), h = l.filter(ok).length, v = grupos(l, c => t(c.Vacante) || 'Sin vacante');
    filas.push([k, red(p, 2), red(q - p, 2), q, l.length, h, red(q / l.length, 2), h ? red(q / h, 2) : null]);
    for (const y of [...v.keys()].sort(menor)) { const c = v.get(y), e = c.filter(ok).length, gv = red(q * c.length / l.length, 2); vac.push([k, y, gv, c.length, e, red(gv / c.length, 2), e ? red(gv / e, 2) : null]); }
  }
  filas.sort((p, q) => q[3] - p[3]);
  w.indicadores([['Gastos del periodo', dinero(gas), '', 'naranja'], ['Candidatos', miles(n), 'Contactados en el periodo', 'azul'], ['Costo por candidato', n ? dinero(gas / n) : 'Sin datos', '', ''], ['Costo por contratación', con ? dinero(gas / con) : 'Sin datos', `${con} contratados`, '']]);
  const caro = mayor(filas.filter(f => f[7]), f => f[7]), nada = filas.filter(f => !f[5] && f[4] >= 5);
  w.puntos([con && gas ? `Contratar a una persona te cuesta en promedio ${dinero(gas / con)}.` : 'Faltan gastos o contrataciones en el periodo para calcular el costo.', caro && filas.length > 1 ? `El cliente más caro de cubrir es ${caro[0]}: ${dinero(caro[7])} por contratación.` : '', nada.length ? `${nada[0][0]} lleva ${nada[0][4]} candidatos y ninguna contratación: ${dinero(nada[0][3])} gastados.` : '', 'Los gastos sin cliente se reparten según cuántos candidatos atendió cada uno.']);
  const y = filas.filter(f => f[7]).slice(0, 10), fin = [['Costo por candidato', '$'], ['Costo por contratación', '$']];
  w.grafica('Costo por contratación de cada cliente', y.map(f => f[0]), { Costo: y.map(f => f[7]) }, true);
  w.hoja('Por cliente', [['Cliente'], ['Gastos ligados', '$'], ['Parte de generales', '$'], ['Gasto total', '$'], ['Candidatos', 'n'], ['Contratados', 'n'], ...fin], filas);
  w.hoja('Por vacante', [['Cliente'], ['Vacante'], ['Gasto', '$'], ['Candidatos', 'n'], ['Contratados', 'n'], ...fin], vac);
}

// ---- ventas y almacen
const crmDe = eq => eq.filas('crm.xlsx').map(c => ({ ...c, _f: deFecha(c.Fecha), _r: t(c.Resultado) || 'Sin resultado' }));
function repVentas(w, eq, a, z) {
  const crm = crmDe(eq), ev = eq.filas('log_envios.xlsx').map(x => deFecha(x.Fecha)).filter(x => en(x, a, z)), cs = crm.filter(c => en(c._f, a, z)), cli = eq.filas('clientes.xlsx'), r = contar(cs.map(c => c._r)), citas = r.get('Cita agendada') || 0, ventas = r.get('Venta cerrada') || 0, seg = crm.filter(c => c._r === 'Seguimiento pendiente');
  w.indicadores([['Correos enviados', miles(ev.length), 'En el periodo', 'azul'], ['Contactos con resultado', miles(cs.length), `${P(pct(cs.length, ev.length))} de los enviados`, ''], ['Citas', String(citas), `${P(pct(citas, cs.length))} de los contactos`, ''], ['Ventas', String(ventas), `${P(pct(ventas, cs.length))} de los contactos`, 'verde'],
    ['Seguimientos pendientes', String(seg.length), 'Al día de hoy', seg.length ? 'naranja' : 'verde'], ['Clientes activos', String(cli.filter(c => t(c.Estado) === 'Activo').length), `${cli.length} en total`, '']]);
  const viejos = seg.filter(c => c._f && dias(c._f, hoy()) > 15);
  w.puntos([ventas && ev.length ? `Por cada venta necesitaste ${miles(red(ev.length / ventas))} correos.` : '', viejos.length ? `${cuantos(viejos.length, 'seguimiento lleva', 'seguimientos llevan')} más de 15 días esperando. Son ventas que se pueden enfriar.` : '', r.get('No interesado') ? `${r.get('No interesado')} contactos dijeron que no les interesa.` : '', cs.length || ev.length ? '' : 'No hay envíos ni resultados en este periodo.']);
  const ms = losMeses(a, z, [...ev, ...cs.map(c => c._f)]), ce = contar(ev.map(x => +mes1(x))), cc = contar(cs.filter(c => c._r === 'Cita agendada').map(c => +mes1(c._f))), cv = contar(cs.filter(c => c._r === 'Venta cerrada').map(c => +mes1(c._f))), rs = [...r].slice(0, 8);
  w.grafica('Correos enviados por mes', ms.map(nm), { Correos: ms.map(m => ce.get(+m) || 0) });
  w.grafica('Resultado de los contactos', rs.map(x => x[0]), { Contactos: rs.map(x => x[1]) });
  w.grafica('Citas y ventas por mes', ms.map(nm), { Citas: ms.map(m => cc.get(+m) || 0), Ventas: ms.map(m => cv.get(+m) || 0) });
  w.hoja('Seguimientos pendientes', [['Empresa'], ['Contacto'], ['Correo'], ['Resultado'], ['Fecha', 'f'], ['Seguimientos', 'n'], ['Notas']], [...seg].sort((x, y) => (x._f || 0) - (y._f || 0)).map(c => [t(c.Empresa), t(c.Nombre), t(c.Correo), c._r, c._f, Math.trunc(num(c['Seguimientos enviados'])), t(c.Notas)]), 'Del más antiguo al más reciente. Empieza por los de arriba.');
}
const existencias = eq => { const al = d.almacen(eq); return { ps: al.productos.map(p => ({ ...p, _e: p.total, _v: red(p.total * num(p.Costo), 2) })), pr: al.prestados }; };
function repAlmacen(w, eq, a, z) {
  const { ps, pr } = existencias(eq), mv = eq.filas('inventario_movimientos.xlsx').filter(m => en(deFecha(m.Fecha), a, z)).reverse(), baj = ps.filter(p => p.bajo), val = suma(ps, '_v'), alto = mayor(ps, p => p._v);
  w.indicadores([['Productos', String(ps.length), `${miles(red(ps.reduce((s, p) => s + p._e, 0)))} piezas`, 'azul'], ['Valor del almacén', dinero(val), 'Piezas por su costo', 'verde'], ['Por resurtir', String(baj.length), 'En su mínimo o agotados', baj.length ? 'rojo' : 'verde'], ['Prestado', String(pr.length), 'Sin regresar', pr.length ? 'naranja' : 'verde']]);
  w.puntos([baj.length ? `Hay que resurtir: ${baj.slice(0, 5).map(p => t(p.Nombre)).join(', ')}${baj.length > 5 ? ' y más' : ''}.` : 'Nada por resurtir.', alto && alto._v ? `Donde más dinero tienes es en ${t(alto.Nombre)}: ${dinero(alto._v)}.` : '']);
  const cat = por(ps, p => t(p.Categoria) || 'Sin categoría', '_v'), tp = [...contar(mv.map(m => t(m.Tipo)))].slice(0, 8);
  w.grafica('Valor por categoría', top(cat, 7).map(x => x[0]), { Valor: top(cat, 7).map(x => x[1]) }, true);
  w.grafica('Movimientos del periodo', tp.map(x => x[0]), { Movimientos: tp.map(x => x[1]) });
  w.hoja('Existencias', [['Código'], ['Producto'], ['Categoría'], ['Existencia', 'n'], ['Mínimo', 'n'], ['Costo', '$'], ['Precio', '$'], ['Valor', '$']], ps.map(p => [t(p.Codigo), t(p.Nombre), t(p.Categoria), p._e, num(p.Minimo), num(p.Costo), num(p.Precio), p._v]));
}
function repDireccion(w, eq, a, z) {
  const m = d.metas(eq), cuida = []; let x;
  if (eq.tiene('facturacion')) {
    x = finanzas(eq, a, z); w.seccion('Finanzas');
    const [, , ut] = resultados(w, eq, a, z, x), m90 = x.abiertas.filter(f => f._a && f._a > 90);
    cuida.push(ut < 0 ? 'La empresa gastó más de lo que cobró en el periodo.' : '', m90.length ? `Hay ${dinero(suma(m90, '_d'))} con más de 90 días sin cobrar.` : '');
  }
  if (eq.tiene('rrhh')) {
    const { r, c, k } = tablero(eq, a || new Date(z.getFullYear(), 0, 1), z).general, e = embudo(candidatos(eq, a || new Date(1950, 0, 1), z));
    w.seccion('Recursos Humanos');
    w.indicadores([['Rotación mensual', 'rotacion', r.mensual, '%', `${r.fin} personas, ${r.bajas} bajas`], ['Tiempo de cobertura', 'cobertura', c.dias, ' días', `${c.abiertas} vacantes abiertas`], ['Efectividad', 'efectividad', e.efectividad, '%', `${e.contratados} contratados`], ['Capacitación', 'capacitacion', k.porcentaje, '%', 'Cursos completados']].map(([n, q, v, u, s]) => [n, P(v, u), s, LUZ[d.semaforo(q, v, m)]]));
    cuida.push(d.semaforo('rotacion', r.mensual, m) === 'rojo' ? `La rotación mensual (${P(r.mensual)}) está arriba de la meta de ${g(m.rotacion)}%.` : '', c.atrasadas.length ? `${cuantos(c.atrasadas.length, 'vacante ya pasó', 'vacantes ya pasaron')} la meta de ${g(m.cobertura)} días.` : '');
  }
  if (eq.tiene('ventas')) {
    const crm = crmDe(eq), cs = crm.filter(c => en(c._f, a, z)), n = q => String(cs.filter(c => c._r === q).length), seg = crm.filter(c => c._r === 'Seguimiento pendiente' && c._f && dias(c._f, hoy()) > 15).length;
    w.seccion('Ventas');
    w.indicadores([['Correos enviados', miles(eq.filas('log_envios.xlsx').filter(y => en(deFecha(y.Fecha), a, z)).length), '', 'azul'], ['Contactos con resultado', miles(cs.length), '', ''], ['Citas', n('Cita agendada'), '', ''], ['Ventas', n('Venta cerrada'), '', 'verde']]);
    cuida.push(seg ? `${cuantos(seg, 'seguimiento de venta lleva', 'seguimientos de venta llevan')} más de 15 días esperando.` : '');
  }
  if (eq.tiene('almacen')) {
    const { ps, pr } = existencias(eq), baj = ps.filter(p => p.bajo).length;
    w.seccion('Almacén');
    w.indicadores([['Productos', String(ps.length), '', 'azul'], ['Valor', dinero(ps.reduce((s, p) => s + p._e * num(p.Costo), 0)), '', ''], ['Por resurtir', String(baj), '', baj ? 'rojo' : 'verde'], ['Prestado', String(pr.length), '', '']]);
    cuida.push(baj ? `${cuantos(baj, 'producto está', 'productos están')} en su mínimo o agotados.` : '');
  }
  w.puntos(cuida.some(Boolean) ? cuida : ['Todo está dentro de lo esperado.'], 'Pon atención en esto');
  if (x) { const [ms, i, q] = mensual(x, a, z); w.grafica('Ingresos y gastos por mes', ms.map(nm), { Ingresos: i, Gastos: q }, true); hojaMes(w, ms, i, q); }
}
function repMovimientos(w, eq, a, z) {
  const que = { alta: 'Agregó', cambio: 'Cambió', borrado: 'Borró', recuperado: 'Recuperó', alterado: 'Alerta' }, ms = eq.movimientos().filter(m => { const x = new Date(m.f * 1000); return en(new Date(x.getFullYear(), x.getMonth(), x.getDate()), a, z); }), n = contar(ms.map(m => m.a)), quien = [...contar(ms.map(m => m.u))].sort((x, y) => y[1] - x[1]), graves = ms.filter(m => m.nivel === 'alto');
  w.indicadores([['Movimientos', miles(ms.length), `${quien.length} personas`, 'azul'], ['Cambios', String(n.get('cambio') || 0), '', ''], ['Borrados', String(n.get('borrado') || 0), '', n.get('borrado') ? 'rojo' : 'verde'], ['Graves', String(graves.length), 'Finanzas, cuentas o muchos a la vez', 'rojo']]);
  const gr = [...contar(graves.map(m => m.u))].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([x, c]) => `${x}: ${c} avisos graves.`);
  w.puntos(gr.length ? gr : ['Sin avisos graves en el periodo.']);
  w.grafica('Movimientos por persona', quien.slice(0, 8).map(x => x[0]), { Movimientos: quien.slice(0, 8).map(x => x[1]) });
  w.grafica('Qué se hizo', [...n.keys()].map(x => que[x]), { Movimientos: [...n.values()] });
}

export const REPORTES = {
  direccion: ['🧭', 'Resumen para dirección', '', 'Lo más importante de todas tus áreas, y en qué poner atención.', repDireccion],
  finanzas: ['📈', 'Estado de resultados', 'facturacion', 'Ingresos, gastos y utilidad por mes.', repFinanzas],
  cobranza: ['💰', 'Cobranza', 'facturacion', 'Quién te debe, cuánto y con cuánto atraso.', repCobranza],
  rentabilidad: ['👔', 'Rentabilidad y presupuestos', 'facturacion', 'Cuánto te deja cada cliente.', repRentabilidad],
  costo: ['🎯', 'Costo por contratación', 'facturacion+rrhh', 'Cuánto te cuesta cada candidato y cada contratación.', repCosto],
  personal: ['👥', 'Indicadores de Recursos Humanos', 'rrhh', 'Rotación, cobertura, capacitación y ausentismo por departamento.', repPersonal],
  ausentismo: ['🕘', 'Ausentismo', 'rrhh', 'Faltas, permisos, incapacidades y retardos: por qué, qué día y quién.', repAusentismo],
  clima: ['🙂', 'Clima laboral', 'rrhh', 'Qué opina tu gente por tema y departamento, sin nombres.', repClima],
  salidas: ['🚪', 'Encuestas de salida', 'rrhh', 'Por qué se va la gente y si se pudo evitar.', repSalidas],
  reclutamiento: ['👤', 'Efectividad de reclutamiento', 'rrhh', 'Del contacto a la garantía.', repReclutamiento],
  ventas: ['📤', 'Ventas y seguimiento', 'ventas', 'Correos, citas, ventas y seguimientos que urgen.', repVentas],
  almacen: ['📦', 'Almacén', 'almacen', 'Existencias, valor y lo que hay que resurtir.', repAlmacen],
  movimientos: ['🛡', 'Movimientos y seguridad', '', 'Quién agregó, cambió o borró.', repMovimientos],
};
export const disponibles = eq => Object.keys(REPORTES).filter(k => REPORTES[k][2].split('+').filter(Boolean).every(a => eq.tiene(a)));
export const PERIODOS = ['Este mes', 'Mes anterior', 'Últimos 3 meses', 'Este año', 'Año anterior', 'Todo'];
export function rango(p, h = hoy()) {
  const y = h.getFullYear();
  return { 'Este mes': [mes1(h), h], 'Mes anterior': [mes1(h, -1), mas(mes1(h), -1)], 'Últimos 3 meses': [mes1(h, -2), h], 'Este año': [new Date(y, 0, 1), h], 'Año anterior': [new Date(y - 1, 0, 1), new Date(y - 1, 11, 31)], Todo: [null, h] }[p];
}
export function crear(eq, k, a, z) { const w = new Libro(); REPORTES[k][4](w, eq, a, z); return w.p; }

// ---- estadisticas: iguales a modulos/estadisticas.py
export function estadisticas(eq, que) {
  const w = new Libro();
  if (que === 'Envíos') {
    const l = eq.filas('log_envios.xlsx'), e = l.map(x => t(x.Estado)), ok = e.filter(x => x.includes('✅')).length;
    w.indicadores([['Total procesados', miles(l.length), '', 'azul'], ['Exitosos', miles(ok), '', 'verde'], ['Fallidos', miles(e.filter(x => x.includes('❌')).length), '', 'rojo'], ['Manuales', miles(e.filter(x => /manual/i.test(x)).length), '', ''], ['Tasa de entrega', l.length ? `${red(ok / l.length * 100)}%` : '0%', '', 'verde']]);
    w.hoja('Últimos 50 envíos', [['Correo'], ['Estado'], ['Hora']], l.slice(-50).reverse().map(x => [t(x.Correo), t(x.Estado), t(x.Hora)]));
  }
  if (que === 'Ventas') {
    const l = crmDe(eq), n = q => l.filter(c => c._r === q).length, ci = n('Cita agendada'), ve = n('Venta cerrada'), ex = l.filter(c => ['Cita agendada', 'Venta cerrada'].includes(c._r)), nums = ex.map(c => t(c['Correos enviados'])).filter(Boolean).map(x => num(x, NaN)).filter(Number.isFinite);
    w.indicadores([['Citas', String(ci), '', 'verde'], ['Ventas', String(ve), '', 'azul'], ['Seguimiento', String(n('Seguimiento pendiente')), '', 'naranja'], ['No interesado', String(n('No interesado')), '', 'rojo'], ['Manuales', String(l.filter(c => t(c.Manual) === 'Sí').length), '', ''], ['Conversión', l.length ? `${red((ci + ve) / l.length * 100)}%` : '0%', 'Citas y ventas de todos los contactos', 'verde']]);
    if (nums.length) { w.seccion('Correos hasta lograr cita o venta'); w.indicadores([['Promedio', String(red(nums.reduce((a, z) => a + z, 0) / nums.length, 1)), '', 'azul'], ['Mínimo', String(Math.trunc(Math.min(...nums))), '', 'verde'], ['Máximo', String(Math.trunc(Math.max(...nums))), '', 'naranja']]); }
    const pl = [...contar(ex.map(c => t(c['Plantilla usada'])).filter(Boolean))].sort((a, z) => z[1] - a[1]);
    if (pl.length) w.hoja('Plantillas que mejor funcionan', [['Plantilla'], ['Resultados', 'n']], pl);
    w.hoja('Citas y ventas por mes', [['Mes'], ['Citas', 'n'], ['Ventas', 'n']], [...grupos(ex.filter(c => c._f), c => +mes1(c._f))].sort((a, z) => z[0] - a[0]).map(([m, x]) => [nm(new Date(m)), x.filter(c => c._r === 'Cita agendada').length, x.filter(c => c._r === 'Venta cerrada').length]));
  }
  if (que === 'Reclutamiento') {
    const l = eq.filas('candidatos.xlsx'), e = l.map(c => t(c.Estatus)), n = q => e.filter(x => q.includes(x)).length, co = n(CONTRATO), de = n(['Rechazado', 'Descartado', 'Ya no respondio']), cu = c => [...contar(l.map(x => t(x[c])).filter(Boolean))].sort((a, z) => z[1] - a[1]);
    w.indicadores([['Total', miles(l.length), '', ''], ['Contratados', miles(co), '', 'verde'], ['Descartados', miles(de), '', 'rojo'], ['Reagendados', miles(n(['Reagendado'])), '', ''], ['En proceso', miles(l.length - co - de), '', 'azul'], ['Entrevistas realizadas', miles(l.filter(c => t(c['Acudio entrevista']) === 'Si').length), '', 'azul'], ['Tasa de contratación', `${l.length ? red(co / l.length * 100, 1) : 0}%`, '', 'verde']]);
    w.hoja('Candidatos por reclutador', [['Reclutador'], ['Candidatos', 'n']], cu('Reclutador'));
    w.hoja('Candidatos por vacante (las 10 con más)', [['Vacante'], ['Candidatos', 'n']], cu('Vacante').slice(0, 10));
  }
  if (que === 'Facturación') {
    const l = eq.filas('facturas.xlsx'), de = (...q) => l.filter(f => q.includes(t(f.Estado))), $ = (...q) => dinero(de(...q).reduce((s, f) => s + num(f.Monto), 0));
    w.indicadores([['Total de facturas', miles(l.length), '', ''], ['Cobrado', $('Cobrada'), `${de('Cobrada').length} facturas`, 'verde'], ['Por cobrar', $('Enviada', 'Pendiente de cobro'), `${de('Enviada', 'Pendiente de cobro').length} facturas`, 'naranja'], ['Cancelado', $('Cancelada'), `${de('Cancelada').length} facturas`, 'rojo']]);
    w.hoja('Facturación mensual', [['Mes'], ['Total', 'n'], ['Cobradas', 'n'], ['Canceladas', 'n']], [...grupos(l.filter(f => deFecha(f['Fecha emision'])), f => +mes1(deFecha(f['Fecha emision'])))].sort((a, z) => z[0] - a[0]).map(([m, x]) => [nm(new Date(m)), x.length, x.filter(f => t(f.Estado) === 'Cobrada').length, x.filter(f => t(f.Estado) === 'Cancelada').length]));
  }
  return w.p;
}
