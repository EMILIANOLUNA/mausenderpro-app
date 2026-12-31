// Contabilidad para consultar: lee lo que calculo la computadora y arma el mismo calendario que datos/nomina.py. Aqui no se calcula nomina.
import { txt as t, num, deFecha, fmt, hoy, dias, sinAcentos } from './nucleo.js';
import { mas, red } from './reportes.js';
import { OFICIAL, ESTADOS, PERIODOS } from './oficial.js';

export const pesos = x => (x < 0 ? '-$' : '$') + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = x => { const y = Number(x || 0); return Math.sign(y) * Math.round((Math.abs(+y.toFixed(6)) + 1e-9) * 100) / 100 || 0; };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, F = (y, m, d) => new Date(y, m - 1, d);
const orden = v => { const x = t(v).replace(/\D/g, ''); return x ? +x : 1e9; }, menor = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const objeto = v => { if (v && typeof v === 'object' && !Array.isArray(v)) return v; try { const r = JSON.parse(t(v) || '{}'); return r && typeof r === 'object' && !Array.isArray(r) ? r : {}; } catch { return {}; } };
export const detalle = r => objeto(r.Detalle);
export const ajustes = eq => eq.json('datos/nomina_ajustes.json');
export const empresa = eq => ({ estado: 'Nuevo León', ...(ajustes(eq).empresa || {}) });
export const empleados = (eq, activos) => eq.filas('nomina_empleados.xlsx').filter(e => !activos || t(e.Estado) !== 'Baja').sort((a, b) => (t(a.Estado) === 'Baja') - (t(b.Estado) === 'Baja') || orden(a.Numero) - orden(b.Numero) || menor(t(a.Nombre).toLowerCase(), t(b.Nombre).toLowerCase()));
export const buscarEmpleados = (eq, q) => empleados(eq).filter(e => sinAcentos([e.Numero, e.Nombre, e.Puesto, e.Departamento].map(t).join(' ')).includes(sinAcentos(q)));
export const nominas = eq => eq.filas('nominas.xlsx').sort((a, b) => (deFecha(b.Pago) || 0) - (deFecha(a.Pago) || 0) || menor(t(b.Creada), t(a.Creada)));
export const recibos = (eq, k) => eq.filas('nomina_recibos.xlsx').filter(r => !k || t(r.Nomina) === k).sort((a, b) => orden(a.Numero) - orden(b.Numero) || menor(t(a.Nombre).toLowerCase(), t(b.Nombre).toLowerCase()));
export function prestamos(eq) {
  const cerradas = new Set(nominas(eq).filter(n => t(n.Estado) !== 'Borrador').map(n => t(n.Clave))), pagado = {};
  for (const r of recibos(eq)) if (cerradas.has(t(r.Nomina))) for (const x of detalle(r).deducciones || []) if (x.prestamo) pagado[x.prestamo] = (pagado[x.prestamo] || 0) + x.importe;
  return eq.filas('nomina_prestamos.xlsx').map(p => { const y = r2(pagado[t(p.Clave)]); return { ...p, Pagado: y, Saldo: r2(Math.max(0, num(p.Monto) - y)) }; });
}

// ---- calendario
export function festivos(y) {
  const lunes = (m, n) => { const d = F(y, m, 1); return mas(d, (8 - d.getDay()) % 7 + 7 * (n - 1)); };
  return new Set([F(y, 1, 1), lunes(2, 1), lunes(3, 3), F(y, 5, 1), F(y, 9, 16), lunes(11, 3), F(y, 12, 25), ...(y % 6 === 2024 % 6 ? [F(y, 10, 1)] : [])].map(Number));
}
const habil = d => d.getDay() % 6 !== 0 && !festivos(d.getFullYear()).has(+d);
const siguienteHabil = d => { while (!habil(d)) d = mas(d, 1); return d; };
const masHabiles = (d, n) => { while (n) { d = mas(d, 1); n -= habil(d); } return d; };
function vigente(eq, dia) {                      // de lo oficial, corregido con lo que se guardo en Impuestos
  const pr = Object.fromEntries(Object.entries(ajustes(eq)).filter(([k]) => k.startsWith('impuestos:')).map(([k, v]) => [k.slice(10), v])), ks = [...new Set([...Object.keys(OFICIAL), ...Object.keys(pr)])].sort(), v = ks.filter(k => k <= iso(dia)), p = { minimo: 0, pendientes: [] };
  for (const k of v.length ? v : ks.slice(0, 1)) { if (OFICIAL[k]) Object.assign(p, OFICIAL[k]); if (pr[k]) { if ('minimo' in pr[k]) p.minimo = pr[k].minimo; p.pendientes = pr[k].pendientes || []; } p.k = k; }
  return { ...p, pendientes: [...p.pendientes, ...(dia.getFullYear() > +p.k.slice(0, 4) ? ['Faltan los valores de este año.'] : [])] };
}
const porConfirmar = (eq, dia) => { const p = vigente(eq, dia); return p.pendientes.length > 0 || !(p.k.slice(0, 4) === String(dia.getFullYear()) && (dia.getMonth() < 1 || p.k.slice(5) >= '02-01')); };
const vacaciones = n => n <= 0 ? 0 : n <= 5 ? 10 + 2 * n : 22 + 2 * Math.floor((n - 6) / 5);
export function totalesMes(y, m, rs, ns) {
  const k = new Set(ns.filter(n => { const p = deFecha(n.Pago); return t(n.Estado) !== 'Borrador' && p && p.getFullYear() === y && p.getMonth() === m - 1; }).map(n => t(n.Clave))), a = { isr: 0, imss: 0, rcv: 0, infonavit: 0, isn: 0, creditos: 0 };
  for (const r of rs) {
    if (!k.has(t(r.Nomina))) continue;
    const d = detalle(r), p = d.patron || {}, c = 'Cesantía y vejez', rcv = (p.Retiro || 0) + (p[c] || 0) + ((d.obrero || {})[c] || 0);
    a.isr += d.isr || 0; a.isn += d.isn || 0; a.rcv += rcv; a.imss += (d.imss_patron || 0) + (d.imss || 0) - rcv; a.infonavit += d.infonavit_patron || 0;
    a.creditos += (d.deducciones || []).filter(x => x.clave === '010').reduce((s, x) => s + x.importe, 0);
  }
  return Object.fromEntries(Object.entries(a).map(([x, v]) => [x, r2(v)]));
}
function sugerir(eq, per, h) {
  const fines = nominas(eq).filter(n => t(n.Tipo) === 'Ordinaria' && t(n.Periodicidad) === per).map(n => deFecha(n.Fin)).filter(Boolean), ult = d => new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const ini = fines.length ? mas(new Date(Math.max(...fines)), 1) : per === 'Mensual' ? new Date(h.getFullYear(), h.getMonth(), 1) : per === 'Quincenal' ? new Date(h.getFullYear(), h.getMonth(), h.getDate() <= 15 ? 1 : 16) : mas(h, -((h.getDay() + 6) % 7));
  const fin = per === 'Mensual' ? ult(ini) : per === 'Quincenal' ? ini.getDate() <= 15 ? new Date(ini.getFullYear(), ini.getMonth(), 15) : ult(ini) : mas(ini, PERIODOS[per] - 1);
  let pago = fin; while (!habil(pago)) pago = mas(pago, -1);
  return [ini, fin, pago];
}
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export function calendario(eq, cuantos = 60, h = hoy()) {
  const hasta = mas(h, cuantos), res = [], aj = ajustes(eq), cia = empresa(eq), rs = recibos(eq), ns = nominas(eq), gente = empleados(eq, true);
  if (!gente.length && !ns.length) return [];
  const pon = (id, d, titulo, texto, monto) => { if (d >= mas(h, -30) && d <= hasta) { const hecho = !!aj['hecho:' + id]; if (d >= mas(h, -5) || !hecho) res.push({ id, fecha: d, titulo, detalle: texto, monto: monto || null, hecho, faltan: dias(h, d) }); } };
  let y = h.getFullYear(), m = h.getMonth();
  if (!m) { y--; m = 12; }
  for (let i = 0; i < Math.floor(cuantos / 28) + 2; i++) {
    const [ay, am] = m > 1 ? [y, m - 1] : [y - 1, 12], k = `${ay}-${String(am).padStart(2, '0')}`, tot = totalesMes(ay, am, rs, ns), d17 = siguienteHabil(F(y, m, 17)), de = `de ${MESES[am - 1]} de ${ay}`;
    if (Object.values(tot).some(Boolean) || !ns.length) {
      pon('isr' + k, d17, `Pagar al SAT el ISR retenido ${de}`, 'Se declara en el portal del SAT. Según tu RFC puedes tener de 1 a 5 días hábiles más.', tot.isr);
      pon('imss' + k, d17, `Pagar cuotas del IMSS ${de}`, 'Se pagan con el SUA o el SIPARE.', tot.imss);
      const est = ESTADOS[cia.estado] || [3, 17];
      pon('isn' + k, siguienteHabil(F(y, m, est[1])), `Pagar el impuesto estatal sobre nómina ${de}`, `${cia.estado}: ${num(cia.isn) || est[0]} % de la nómina.`, tot.isn);
      if (am % 2 === 0) { const o = totalesMes(ay, am - 1, rs, ns); pon('rcv' + k, d17, `Pagar retiro, cesantía e Infonavit (${MESES[am - 2]} y ${MESES[am - 1]})`, 'Es cada dos meses. Incluye los créditos Infonavit descontados.', r2([tot, o].reduce((s, x) => s + x.rcv + x.infonavit + x.creditos, 0))); }
    }
    if (m % 2 === 1) pon(`sbc${y}-${String(m).padStart(2, '0')}`, masHabiles(F(y, m, 0), 5), 'Avisar al IMSS los salarios variables', 'Solo si pagaste comisiones, bonos u horas extra triples en los dos meses anteriores.');
    if (m < 12) m++; else { y++; m = 1; }
  }
  for (const a of [h.getFullYear(), h.getFullYear() + 1]) {
    pon(`minimo${a}`, F(a, 1, 1), 'Entra el nuevo salario mínimo', `General: ${pesos(vigente(eq, F(a, 1, 1)).minimo)}. Revisa quién quedó abajo y sus horas de trabajo por semana.`);
    for (const [id, d, titulo, x] of [[`valores${a}`, F(a, 1, 2), `Actualizar los impuestos de ${a}`, 'Cambian el salario mínimo, el subsidio, la cesantía y a veces la tabla de ISR.'], [`uma${a}`, F(a, 2, 1), `Actualizar la UMA ${a}`, 'Cambian la UMA y el subsidio. El INEGI la publica en enero.']]) pon(id, d, titulo, x + (porConfirmar(eq, d) ? ' En Impuestos toca Actualizar impuestos.' : ' Ya está al día en la app.'));
    pon(`riesgo${a}`, F(a, 2, 28), 'Presentar la prima de riesgo de trabajo al IMSS', 'Después actualiza la prima en Empresa. Rige desde marzo.');
    pon(`ptu${a}`, F(a, 5, 30), 'Pagar el reparto de utilidades (PTU)', 'Hasta el 30 de mayo si eres empresa; hasta el 29 de junio si eres persona física.');
    pon(`agui${a}`, F(a, 12, 19), 'Pagar el aguinaldo', 'La ley pide pagarlo antes del 20 de diciembre.');
    for (const e of gente) { const x = deFecha(e.Ingreso); if (x && a > x.getFullYear()) pon(`aniv${t(e.Clave)}${a}`, new Date(a, x.getMonth(), x.getDate()), `${t(e.Nombre)} cumple ${a - x.getFullYear()} año(s) en la empresa`, `Le tocan ${vacaciones(a - x.getFullYear()) + num(e['Vacaciones extra'])} días de vacaciones. Avisa al IMSS su nuevo salario en 5 días hábiles.`); }
  }
  for (const n of ns) {
    const d = deFecha(n.Pago), k = t(n.Clave); if (!d) continue;
    if (t(n.Estado) !== 'Pagada') pon('pago' + k, d, `Pagar la nómina ${t(n.Folio)}`, `${t(n.Tipo)} del ${t(n.Inicio)} al ${t(n.Fin)}. Está en ${t(n.Estado).toLowerCase()}.`, num(n.Neto));
    if (t(n.Estado) !== 'Borrador') { const c = gente.length, z = [[50, 3], [100, 5], [300, 7], [500, 9], [1e9, 11]].find(x => c <= x[0])[1]; pon('timbre' + k, masHabiles(d, z), `Timbrar los recibos de la nómina ${t(n.Folio)}`, `El SAT da ${z} días hábiles después del pago si tienes ${c} empleado(s).`); }
  }
  for (const per of new Set(gente.map(e => t(e.Periodicidad)).filter(x => PERIODOS[x]))) { const [i, f, p] = sugerir(eq, per, h); pon(`sigue${per}${iso(p)}`, p, `Toca nómina ${per.toLowerCase()}`, `Del ${fmt(i)} al ${fmt(f)}. Todavía no la haces.`); }
  return res.sort((a, b) => a.hecho - b.hecho || a.fecha - b.fecha);
}
export const totalNomina = (eq, k) => { const ds = recibos(eq, k).map(detalle); return Object.fromEntries(['bruto', 'descuentos', 'neto', 'isr', 'imss', 'costo'].map(c => [c, r2(ds.reduce((s, x) => s + (x[c] || 0), 0))])); };
export { red };
