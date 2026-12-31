// Que falta para llegar a cada meta. Igual que datos/personal_ayuda.py.
import { RH } from './textos.js';
import { red } from './reportes.js';
const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`, g = v => String(+v.toPrecision(6)), techo = (m, n) => Math.ceil(m / 100 * n - 1e-6), piso = x => Math.floor(x + 1e-6);

// x: { r, c, k } de reportes.tablero().general, e: embudo, m: metas, nMeses
export const valores = ({ r, c, k, e, u }) => ({ rotacion: r.mensual, cobertura: c.dias, cumplimiento: c.cumplimiento, efectividad: e.efectividad, garantia: e.garantiaPct, capacitacion: k.porcentaje, temprana: r.temprana, ausentismo: u.tasa });
export function falta(q, { r, c, k, e, u, m, nMeses }, meta) {
  meta ??= m[q]; let n, f;
  if (q === 'rotacion') {
    const prom = (r.inicio + r.fin) / 2;
    if (!prom) return 'Falta agregar a tu gente en el organigrama.';
    if (!r.bajas) return 'No tuviste bajas en el periodo.';
    return `Tuviste ${pl(r.bajas, 'baja', 'bajas')}. Para cumplir, el máximo era ${piso(meta / 100 * prom * nMeses)}. Cada baja que evites baja el indicador ${red(100 / prom / nMeses, 1).toFixed(1)} puntos.`;
  }
  if (q === 'temprana') return r.con ? `${r.tempranas} de ${r.con} bajas fueron antes de 90 días. Para cumplir, el máximo era ${piso(meta / 100 * r.con)}.` : 'No hay bajas con fecha de ingreso en el periodo.';
  if (q === 'cobertura') {
    n = c.cerradas; if (!n) return 'Cubre tu primera vacante para empezar a medir.';
    const x = Math.floor(meta * (n + 1) - c.dias * n), r2 = Math.max(1, red(meta / 2));
    return `Llevas ${pl(n, 'vacante cubierta', 'vacantes cubiertas')} en promedio de ${g(c.dias)} días. ` + (c.dias <= meta ? 'Vas dentro de la meta.' : x < 1 ? `Si la siguiente la cubres en ${r2} días, el promedio queda en ${red((c.dias * n + r2) / (n + 1), 1).toFixed(1)}.` : `Con cubrir la siguiente en ${x} días o menos, cumples.`);
  }
  if (q === 'cumplimiento') { f = techo(meta, c.lugares) - c.cubiertos; return !c.lugares ? 'Falta registrar vacantes.' : `Te pidieron ${c.lugares} y cubriste ${c.cubiertos}. ` + (f <= 0 ? 'Ya cumples.' : `Con ${pl(f, 'lugar más', 'lugares más')} llegas a la meta.`); }
  if (q === 'efectividad') { n = e.entrevistas; f = techo(meta, n) - e.contratados; return !n ? 'Falta marcar quién acudió a entrevista.' : `De ${pl(n, 'entrevistado', 'entrevistados')} contrataste a ${e.contratados}. ` + (f <= 0 ? 'Ya cumples.' : `Con las mismas entrevistas necesitabas ${pl(f, 'contratación más', 'contrataciones más')}.`); }
  if (q === 'garantia') { n = e.garantia + e.salieron; f = techo(meta, n) - e.garantia; return !n ? 'Todavía no termina ninguna garantía.' : `De ${pl(n, 'garantía terminada', 'garantías terminadas')}, ${e.garantia} se cumplieron. ` + (f <= 0 ? 'Ya cumples.' : `Para cumplir hacía falta conservar a ${pl(f, 'persona más', 'personas más')}.`); }
  if (q === 'ausentismo') return u.tasa === null ? 'Falta anotar ausencias. Empieza hoy con Pasar lista.' : `Se perdieron ${g(u.perdidos)} de ${u.programados.toLocaleString('en-US')} días de trabajo. ` + (u.tasa <= meta ? 'Vas dentro de la meta.' : `Para cumplir, el máximo era ${piso(meta / 100 * u.programados).toLocaleString('en-US')}.`);
  n = k.asignados; f = techo(meta, n) - k.completados;
  return !n ? 'Falta asignar cursos.' : `Van ${k.completados} de ${n} cursos. ` + (f <= 0 ? 'Ya cumples.' : `Con ${pl(f, 'curso más', 'cursos más')} llegas a la meta.`);
}
export const queHacer = (q, color) => color === 'verde' ? RH[q].bien : color ? RH[q].mal : 'Todavía no hay datos. ' + RH[q].cuenta;
