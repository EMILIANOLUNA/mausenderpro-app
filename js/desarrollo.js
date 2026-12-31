// Presupuesto anual, capacitacion, examenes, onboarding, compensacion e intranet. Repite lo que usa de datos/presupuesto.py,
// capacitacion.py, onboarding.py, compensacion.py e intranet.py; prueba_celular.py compara cifra por cifra.
import * as n from './nucleo.js';
import * as d from './datos.js';
import * as av from './avisos.js';
import { sumarMeses, simple, yo } from './legal.js';
import { DESARROLLO } from './textos_oficina.js';
const { txt, num, deFecha, fmt, hoy, p2, Aviso } = n;
export const { MESES, INGRESOS, DE_LEY, PASOS, MINIMO, TIPOS, MOTIVOS, REACCIONES, OBLIGA } = DESARROLLO;
export const PRE = 'presupuesto_anual.xlsx', GAS = 'gastos_operativos.xlsx', CUR = 'cursos.xlsx', CAP = 'capacitaciones.xlsx', RES = 'examenes_resultados.xlsx', PUN = 'puntos.xlsx', SUC = 'sucesion.xlsx', ABI = 'datos/examenes_abiertos.json', RESP = 'datos/examenes_respuestas.json',
  GRU = 'onboarding_grupos.xlsx', GEN = 'onboarding_gente.xlsx', TAB = 'tabulador.xlsx', BEN = 'beneficios.xlsx', MURO = 'intranet.xlsx', VIS = 'intranet_vistos.xlsx';
const DIA = 864e5, c2 = x => Math.round((x + Number.EPSILON) * 100) / 100, pct = (a, z) => z ? Math.round(1000 * a / z) / 10 : null, suma = l => c2(l.reduce((s, x) => s + x, 0)), iso = f => `${f.getFullYear()}-${p2(f.getMonth() + 1)}-${p2(f.getDate())}`, mas = (f, k) => new Date(f.getFullYear(), f.getMonth(), f.getDate() + k);
const jsn = (v, si) => { if (v && typeof v === 'object') return v; try { return JSON.parse(txt(v)) ?? si; } catch { return si; } };
export const personas = eq => d.nodos(eq).filter(x => txt(x.Tipo) === 'Persona');

// ------------------------------------------------------------ presupuesto
export const planEntre = (plan, anio, a, z) => { let r = 0; for (let m = 0; m < 12; m++) { const u = new Date(anio, m + 1, 0).getDate(); for (let q = 1; q <= u; q++) { const f = new Date(anio, m, q); if (f >= a && f <= z) r += plan[m] / u; } } return c2(r); };
export const luz = (p, avisar = 80) => p === null ? '' : p > 100 ? 'rojo' : p >= avisar ? 'naranja' : 'verde';
export function presupuesto(eq, anio, h = hoy()) {
  const todas = eq.filas(PRE).filter(x => txt(x.Periodo) === String(anio)).map(x => ({ ...x, plan: Array.from({ length: 12 }, (_, i) => num(x['M' + (i + 1)])) })), ps = todas.filter(x => txt(x.Categoria) !== INGRESOS), claves = new Set(ps.map(x => txt(x.Clave))), por = {}, k2 = (c, s) => txt(c) + '|' + txt(s);
  const gs = eq.filas(GAS).map(g => ({ ...g, _f: deFecha(g.Fecha), _m: num(g.Monto) })).filter(g => g._f && g._f.getFullYear() === anio);
  for (const g of gs) {
    let k = txt(g.Partida);
    if (!claves.has(k)) { let c = ps.filter(p => txt(p.Subcategoria) && k2(p.Categoria, p.Subcategoria) === k2(g.Categoria, g.Subcategoria)); if (!c.length) c = ps.filter(p => !txt(p.Subcategoria) && txt(p.Categoria) === txt(g.Categoria)); if (c.length > 1) c = c.filter(p => p.plan[g._f.getMonth()]); k = c.length === 1 ? txt(c[0].Clave) : ''; }
    (por[k] ||= []).push(g);
  }
  const actual = anio === h.getFullYear(), m = h.getMonth(), lunes = mas(h, -((h.getDay() + 6) % 7)), dom = mas(lunes, 6), en = g => g._f >= lunes && g._f <= dom, corte = h < new Date(anio, 0, 1) ? new Date(anio, 0, 1) : h.getFullYear() > anio ? new Date(anio, 11, 31) : h;
  const r = ps.map(p => {
    const l = por[txt(p.Clave)] || [], real = Array.from({ length: 12 }, (_, i) => suma(l.filter(g => g._f.getMonth() === i).map(g => g._m))), total = suma(p.plan), gastado = suma(real), usado = pct(gastado, total), avisar = num(p.Avisar) || 80;
    const x = { sid: p.SID, clave: txt(p.Clave), nombre: txt(p.Nombre), cat: txt(p.Categoria), sub: txt(p.Subcategoria), area: txt(p.Area), control: txt(p.Control) || 'Mes', avisar, plan: p.plan, real, total, gastado, queda: c2(total - gastado), usado, debia: planEntre(p.plan, anio, new Date(anio, 0, 1), corte) };
    if (actual) { x.mes = { plan: p.plan[m], real: real[m], usado: pct(real[m], p.plan[m]) }; x.semana = { plan: planEntre(p.plan, anio, lunes, dom), real: suma(l.filter(en).map(g => g._m)) }; }
    x.luz = luz(usado, anio >= h.getFullYear() ? avisar : 101); return x;
  }), sin = (por[''] || []).sort((a, z) => z._m - a._m), s = c => suma(r.map(x => x[c]));
  const T = { plan: s('total'), sin: suma(sin.map(g => g._m)), debia: s('debia') }; T.gastado = c2(s('gastado') + T.sin); T.queda = c2(T.plan - T.gastado); T.usado = pct(T.gastado, T.plan);
  if (actual) for (const q of ['mes', 'semana']) { const a = suma(r.map(x => x[q].plan)), z = c2(suma(r.map(x => x[q].real)) + suma(sin.filter(g => q === 'mes' ? g._f.getMonth() === m : en(g)).map(g => g._m))); T[q] = { plan: a, real: z, usado: pct(z, a) }; }
  const ing = todas.filter(x => txt(x.Categoria) === INGRESOS), cob = eq.filas('facturas.xlsx').filter(f => txt(f.Estado) === 'Cobrada' && deFecha(f['Fecha cobro']) && deFecha(f['Fecha cobro']).getFullYear() === anio);
  return { anio, hay: todas.length, renglones: r, sin, total: T, ingresos: { plan: suma(ing.flatMap(x => x.plan)), real: suma(cob.map(f => num(f.Monto))) }, avisos: actual ? avisosDe(r, h) : [] };
}
const P = x => '$' + (Number.isInteger(x) ? x.toLocaleString('en-US') : x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
function avisosDe(l, h) {
  const mes = MESES[h.getMonth()].toLowerCase(), f = new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate() - h.getDate(), dias = !f ? 'hoy termina el mes' : f === 1 ? 'falta 1 día' : `faltan ${f} días`, r = [];
  for (const x of l) {
    const m = x.mes, s = x.semana, no = x.control === 'Año'; let c = 'naranja', q;
    if (x.gastado > x.total) [c, q] = ['rojo', `Ya se pasó del año por ${P(-x.queda)}.`];
    else if (!no && m.plan && m.real > m.plan) [c, q] = ['rojo', `Se pasó en ${mes} por ${P(c2(m.real - m.plan))}: gastaste ${P(m.real)} de ${P(m.plan)}.`];
    else if (!no && !m.plan && m.real) q = `Gastaste ${P(m.real)} en ${mes} y no había nada planeado ese mes.`;
    else if (x.control === 'Semana' && s.plan && s.real > s.plan) q = `Esta semana gastaste ${P(s.real)} y tocaban ${P(s.plan)}.`;
    else if (!no && m.plan && m.usado >= x.avisar && f > 3) q = `Llevas ${m.usado}% de ${mes} y ${dias}.`;
    else if (x.usado !== null && x.usado >= x.avisar && x.debia < x.gastado) q = `Llevas ${x.usado}% de todo el año y quedan ${P(x.queda)}.`;
    else continue;
    r.push({ luz: c, clave: x.clave, nombre: x.nombre, texto: q });
  }
  return r.sort((a, z) => (a.luz !== 'rojo') - (z.luz !== 'rojo') || (a.nombre.toLowerCase() < z.nombre.toLowerCase() ? -1 : 1));
}

// ----------------------------------------------------------- capacitacion
export const para = x => { const q = jsn(x.Para, {}); return { d: q.d || [], p: q.p || [] }; }, leToca = (q, p) => !q.d.length && !q.p.length || q.d.includes(txt(p.Departamento)) || q.p.includes(txt(p.Puesto));
export const termino = x => deFecha(x.Termino) || deFecha(x.Fecha);
export function situacion(c, l, h = hoy()) {
  const v = Math.trunc(num(c.Vigencia)), he = l.filter(x => txt(x.Estado) === 'Completado' && termino(x)).map(termino).sort((a, z) => z - a)[0], pe = l.filter(x => txt(x.Estado) !== 'Completado').map(x => deFecha(x.Fecha)).filter(Boolean).sort((a, z) => a - z), hay = l.some(x => txt(x.Estado) !== 'Completado');
  if (he && (!v || sumarMeses(he, v) >= h)) { const z = v ? sumarMeses(he, v) : null; return z && Math.round((z - h) / DIA) <= 30 && !hay ? ['naranja', `Se repite antes del ${fmt(z)}`] : ['verde', z ? `Hasta el ${fmt(z)}` : 'Terminado']; }
  if (hay) return pe[0] ? pe[0] < h ? ['rojo', `Se pasó el ${fmt(pe[0])}`] : ['naranja', `Para el ${fmt(pe[0])}`] : ['naranja', 'Pendiente'];
  return he ? ['rojo', `Venció el ${fmt(sumarMeses(he, v))}`] : ['rojo', 'Sin asignar'];
}
export function puntos(eq) { const r = {}; for (const x of eq.filas(PUN)) r[txt(x.Persona)] = (r[txt(x.Persona)] || 0) + Math.trunc(num(x.Puntos)); return r; }
export function avance(eq, h = hoy()) {
  const cs = eq.filas(CUR).filter(c => txt(c.Activo) !== 'No' && txt(c.Tipo) === OBLIGA).sort((a, z) => txt(a.Nombre).toLowerCase() < txt(z.Nombre).toLowerCase() ? -1 : 1), t = puntos(eq), por = {}; for (const x of eq.filas(CAP)) (por[txt(x.Persona) + '|' + txt(x.Curso).toLowerCase()] ||= []).push(x);
  return personas(eq).map(p => {
    const l = cs.filter(c => leToca(para(c), p)).map(c => [txt(c.Nombre), ...situacion(c, por[txt(p.Clave) + '|' + txt(c.Nombre).toLowerCase()] || [], h)]), bien = l.filter(x => x[1] === 'verde' || x[2].startsWith('Se repite')).length;
    return { clave: txt(p.Clave), nombre: txt(p.Nombre), puesto: txt(p.Puesto), departamento: txt(p.Departamento), total: l.length, bien, pct: l.length ? Math.round(100 * bien / l.length) : null, faltan: l.filter(x => x[1] !== 'verde'), puntos: t[txt(p.Clave)] || 0 };
  }).sort((a, z) => (a.pct ?? 101) - (z.pct ?? 101) || (a.nombre.toLowerCase() < z.nombre.toLowerCase() ? -1 : 1));
}
export function examenesDe(eq, persona, h = hoy()) {
  const a = eq.json(ABI), hy = iso(h);
  return Object.entries(a).filter(([k, x]) => !k.includes('|') && x && x.e === 'a' && x.a >= hy && x.x.includes(persona)).map(([k, x]) => { const v = Object.entries(a).filter(([q]) => q.startsWith(`${k}|${persona}|`)).map(q => q[1]); return { id: k, tipo: 'examen', nombre: x.n, preguntas: x.p, minimo: x.m, quedan: v.includes('si') ? 0 : x.i - v.length }; }).filter(x => x.quedan > 0);
}
export const hayExamenes = eq => Object.entries(eq.json(ABI)).some(([k, x]) => !k.includes('|') && x && x.e === 'a' && x.a >= iso(hoy()));
export async function contestarExamen(eq, id, persona, r) {        // se califica al llegar a una computadora de Recursos Humanos
  const x = examenesDe(eq, persona).find(q => q.id === id), pub = eq.json(av.PUB).rrhh; if (!x) throw new Aviso('Ese examen ya se cerró, o ya usaste tus intentos.'); if (!pub) throw new Aviso('Falta que Recursos Humanos abra esta versión de la app.');
  const ok = Object.fromEntries(x.preguntas.filter(p => p.o.includes(r[p.k])).map(p => [p.k, r[p.k]])); if (!Object.keys(ok).length) throw new Aviso('Contesta al menos una pregunta.');
  const k = n.id(16), c = await av.cerrar({ x: id, p: persona, r: ok, f: iso(hoy()) }, { rrhh: n.deHex(pub) }, k); await eq.poner(RESP, k, { ...c, e: id }); await eq.poner(ABI, `${id}|${persona}|${k}`, 'va');
}

// ------------------------------------------------------------- onboarding
export const grupos = eq => eq.filas(GRU).sort((a, z) => (txt(a.Estado) === 'Cerrado') - (txt(z.Estado) === 'Cerrado') || (deFecha(z.Inicio) || 0) - (deFecha(a.Inicio) || 0));
export const deGrupo = (eq, k) => eq.filas(GEN).filter(x => txt(x.Grupo) === k).sort((a, z) => txt(a.Nombre).localeCompare(txt(z.Nombre), 'es'));
export function diasDe(g) { const a = deFecha(g.Inicio), z = deFecha(g.Fin) || a, r = []; for (let f = a; f && f <= z; f = mas(f, 1)) if (f.getDay() || +a === +z) r.push(f); return r; }
export const pasosDe = g => { const l = jsn(g.Pasos, []); return l.length ? l : PASOS; }, hechos = x => jsn(x.Pasos, []), lista = x => jsn(x.Asistencia, {});
export const asistio = (x, g) => { const a = lista(x), q = diasDe(g).map(iso).filter(k => k in a); return q.length ? Math.round(100 * q.reduce((s, k) => s + a[k], 0) / q.length) : null; };
export function falta(x, g) { const r = [], a = asistio(x, g), h = hechos(x), f = pasosDe(g).filter(p => !h.includes(p) && !p.includes('30 días')); if (a === null) r.push('no se ha pasado lista'); else if (a < MINIMO) r.push(`asistió ${a}% y el mínimo es ${MINIMO}%`); if (f.length) r.push(`falta ${f[0].toLowerCase()}${f.length > 1 ? ` y ${f.length - 1} más` : ''}`); return r; }
export const pasarLista = (eq, g, f, vinieron) => eq.aplicar(deGrupo(eq, txt(g.Clave)).filter(x => txt(x.Estado) === 'En curso').map(x => ({ tabla: GEN, sid: x.SID, f: { Asistencia: JSON.stringify({ ...lista(x), [iso(f)]: vinieron.has(x.SID) ? 1 : 0 }) } })));
export const graduar = (eq, x, g) => { const f = falta(x, g); return eq.cambiar(GEN, x.SID, { Estado: 'Graduado', Graduado: fmt(hoy()), Motivo: f.length ? 'Se graduó aunque ' + f.join(', ') : '' }); };

// ----------------------------------------------------------- compensacion
export function beneficios(eq) {
  const m = eq.filas(BEN), ley = new Set(DE_LEY.map(q => q.k));
  return [...DE_LEY.map(q => ({ nombre: q.n, forma: 'dias', cantidad: Math.max(q.min, num((m.find(x => txt(x.Clave) === q.k) || {}).Cantidad)), para: { d: [], p: [] } })), ...m.filter(x => !ley.has(txt(x.Clave))).map(x => ({ nombre: txt(x.Nombre), que: txt(x.Que), forma: txt(x.Forma) || 'mes', cantidad: num(x.Cantidad), para: para(x) }))];
}
export function paquete(eq, x) {
  const s = num(x.Medio), p = { Departamento: x.Departamento, Puesto: x.Puesto }, al = b => c2({ mes: b.cantidad * 12, año: b.cantidad, dias: s / 30 * b.cantidad, pct: s * 12 * b.cantidad / 100 }[b.forma] || 0);
  const l = [['Sueldo', c2(s * 12)], ...(num(x.Bono) ? [['Bono', num(x.Bono)]] : []), ...beneficios(eq).filter(b => leToca(b.para, p)).map(b => [b.nombre, al(b)])], t = suma(l.map(q => q[1])); return { partes: l, anio: t, mes: c2(t / 12) };
}

// --------------------------------------------------------------- intranet
const hora = v => { const m = txt(v).match(/(\d{1,2}:\d{2})/), f = deFecha(v); if (!f) return 0; const [a, z] = (m ? m[1] : '0:00').split(':').map(Number); return +new Date(f.getFullYear(), f.getMonth(), f.getDate(), a, z); };
export const puedePublicar = (eq, tipo) => eq.puede('editar') && (tipo === 'Reconocimiento' || eq.tiene('rrhh') || ['administrador', 'lider'].includes(n.rolDe(eq.lic)));
export function muro(eq, h = hoy(), depto = null) {
  const viejos = av.lista(eq).filter(a => a.q === 'comunicado').map(a => ({ Clave: 'a' + a.clave, Tipo: 'Comunicado', Titulo: txt(a.titulo) || 'Comunicado', Texto: a.detalle, Fecha: n.fmtHora(new Date(a.f)), Quien: a.de, viejo: true }));
  return [...eq.filas(MURO), ...viejos].map((x, i) => [x, hora(x.Fecha), i]).filter(([x]) => (!deFecha(x.Hasta) || deFecha(x.Hasta) >= h) && (depto === null || !txt(x.Para) || txt(x.Para) === depto)).sort((a, z) => (txt(a[0].Fijo) !== 'Sí') - (txt(z[0].Fijo) !== 'Sí') || z[1] - a[1] || z[2] - a[2]).map(q => q[0]);
}
const claveVisto = (pub, nombre) => 'v' + n.sha256hex(n.bytes(`${pub}|${simple(nombre)}`)).slice(0, 15);
export async function visto(eq, pub, reaccion = '') {
  const k = claveVisto(pub, yo(eq)), y = eq.filas(VIS).find(x => txt(x.Clave) === k);
  if (!y) await eq.agregar(VIS, { Clave: k, Publicacion: pub, Nombre: yo(eq), Fecha: n.fmtHora(new Date()), Reaccion: reaccion }); else if (reaccion) await eq.cambiar(VIS, y.SID, { Reaccion: reaccion });
}
export const miReaccion = (eq, pub) => { const y = eq.filas(VIS).find(x => txt(x.Clave) === claveVisto(pub, yo(eq))); return y ? txt(y.Reaccion) : null; };
export const reacciones = (eq, pub) => { const l = eq.filas(VIS).filter(x => txt(x.Publicacion) === pub), r = {}; for (const x of l) if (txt(x.Reaccion)) r[txt(x.Reaccion)] = (r[txt(x.Reaccion)] || 0) + 1; return [l.length, r]; };
export const porVer = eq => { const q = simple(yo(eq)), h = hoy(), yoP = eq.tiene('rrhh') ? d.nodos(eq).find(x => simple(x.Nombre) === q) : null, dep = yoP ? txt(yoP.Departamento) : null, ya = new Set(eq.filas(VIS).filter(x => simple(x.Nombre) === q).map(x => txt(x.Publicacion))); return muro(eq).filter(x => !x.viejo && !ya.has(txt(x.Clave)) && simple(x.Quien) !== q && (!txt(x.Para) || dep === null || txt(x.Para) === dep) && (h - hora(x.Fecha)) / DIA <= 30); };
export async function publicar(eq, tipo, r, fotos = []) {
  if (!puedePublicar(eq, tipo)) throw new Aviso('Eso lo publica Recursos Humanos o un líder. Tú puedes publicar reconocimientos.'); const p = r.persona ? personas(eq).find(x => txt(x.Nombre) === r.persona) : null, rec = tipo === 'Reconocimiento';
  if (rec && !r.persona) throw new Aviso('Di a quién reconoces.'); const t = r.titulo || (rec ? `${r.persona}: ${r.motivo.toLowerCase()}` : tipo === 'Bienvenida' && r.persona ? `Bienvenida, ${r.persona}` : ''); if (!t || !r.texto && tipo !== 'Bienvenida') throw new Aviso('Escribe el título y el mensaje.');
  const k = n.id(10); await eq.agregar(MURO, { Clave: k, Tipo: tipo, Titulo: t.slice(0, 140), Texto: r.texto || '', Persona: p ? txt(p.Clave) : '', Nombre: r.persona || '', Motivo: rec ? r.motivo : '', Fecha: n.fmtHora(new Date()), Quien: yo(eq), Archivos: fotos }); await visto(eq, k); return k;
}

// ================================================================ pantallas
export function desarrollo(x) {
  const { h, etiqueta, vacio, formulario, elegir, confirmar, hecho, pintar } = x, eq = () => x.eq(), cima = () => x.pila().at(-1), edita = () => eq().puede('editar'), $ = v => '$' + v.toLocaleString('es-MX', { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(v) ? 0 : 2 }), por = v => v === null ? 'Sin datos' : `${v}%`;
  const barra = (v, c = '') => `<div class="bar"><i style="width:${Math.min(100, Math.max(0, v || 0))}%${c ? `;background:var(--${c})` : ''}"></i></div>`, kp = l => `<div class="kp">${l.map(([t, v, s, c]) => `<div class="t ${c || ''}"><span class="g p">${h(t)}</span><big>${h(v)}</big><span class="g p">${h(s)}</span></div>`).join('')}</div>`;
  const F = (k, def) => (x.filtros()[k] ||= { f: def }).f, pes = (k, l) => `<div class="pe">${l.map(v => `<button class="${v === F(k, l[0]) ? 'si' : ''}" data-a="filtro" data-k="${k}" data-v="${h(v)}">${h(v)}</button>`).join('')}</div>`;

  function vPresupuesto() {
    const e = eq(), a = hoy().getFullYear(), l = [String(a), String(a + 1)], y = +F('presupuesto', l[0]), r = presupuesto(e, y), T = r.total; if (!r.hay) return { t: 'Presupuesto anual', atras: 1, c: pes('presupuesto', l) + vacio(`Todavía no hay presupuesto de ${y}.`, 'Se hace en tu computadora: Estado de Resultados, Presupuesto anual.') };
    const cats = {}; for (const q of r.renglones) { const c = cats[q.cat] ||= [0, 0]; c[0] += q.total; c[1] += q.gastado; }
    return { t: 'Presupuesto anual', atras: 1, c: pes('presupuesto', l) + kp([['Presupuesto', $(T.plan), `${r.renglones.length} partidas`], ['Gastado', $(T.gastado), `${por(T.usado)} del año`, luz(T.usado)], ...(T.mes ? [['Este mes', por(T.mes.usado), `${$(T.mes.real)} de ${$(T.mes.plan)}`, luz(T.mes.usado)], ['Esta semana', por(T.semana.usado), `${$(T.semana.real)} de ${$(T.semana.plan)}`]] : []), ['Queda', $(T.queda), 'Para el resto del año', T.queda < 0 ? 'rojo' : 'verde'], ['Cobrado', $(r.ingresos.real), `de ${$(r.ingresos.plan)} planeados`]])
      + `<h2>Avisos</h2>${r.avisos.map(q => `<div class="t"><div class="x"><b>${h(q.nombre)}</b>${etiqueta(q.luz === 'rojo' ? 'Se pasó' : 'Cuidado', q.luz)}</div><div class="s">${h(q.texto)}</div></div>`).join('') || '<p class="g">Nada se ha pasado ni va por pasarse.</p>'}${r.sin.length ? `<div class="t"><b class="naranja">${r.sin.length} gastos sin partida</b><div class="s">Suman ${$(T.sin)}. Acomódalos en tu computadora.</div></div>` : ''}`
      + '<h2>Por categoría</h2>' + Object.entries(cats).sort((p, q) => q[1][0] - p[1][0]).map(([c, [p, g]]) => { const u = pct(g, p); return `<div class="t"><div class="x"><b>${h(c)}</b>${etiqueta(por(u), luz(u))}</div><div class="s">${$(c2(g))} de ${$(c2(p))}</div>${barra(u, luz(u))}</div>`; }).join('')
      + '<h2>Partidas</h2>' + r.renglones.sort((p, q) => q.total - p.total).slice(0, 80).map(q => `<div class="t"><div class="x"><b>${h(q.nombre)}</b>${etiqueta(por(q.usado), q.luz)}</div><div class="s">${$(q.gastado)} de ${$(q.total)}${q.mes && (q.mes.plan || q.mes.real) ? ` · este mes ${$(q.mes.real)} de ${$(q.mes.plan)}` : ''}</div>${barra(q.usado, q.luz)}</div>`).join('') };
  }

  function vAvance() {
    const e = eq(), T = ['Avance', 'Exámenes', 'Puntos', 'Sucesión'].filter(t => x.abre('capacitacion', t)), f = F('avance', T[0]); let c = '';
    if (f === 'Avance') { const l = avance(e), t = l.reduce((s, q) => s + q.total, 0), b = l.reduce((s, q) => s + q.bien, 0), v = pct(b, t); c = kp([['Obligatorios al día', t ? `${Math.round(100 * b / t)}%` : 'Sin datos', `${b} de ${t} cursos`, v === null ? '' : v >= 80 ? 'verde' : 'naranja'], ['Personas al día', String(l.filter(q => q.pct === 100).length), `de ${l.length}`]]) + l.slice(0, 120).map(q => { const k = q.faltan.some(z => z[1] === 'rojo') ? 'rojo' : q.faltan.length ? 'naranja' : 'verde'; return `<div class="t"><div class="x"><b>${h(q.nombre)}</b>${q.total ? etiqueta(`${q.bien} de ${q.total}`, k) : ''}</div><div class="s">${h([q.puesto, `${q.puntos} puntos`].filter(Boolean).join(' · '))}</div>${q.faltan.slice(0, 3).map(z => `<div class="p ${z[1]}">${h(z[0])}: ${h(z[2].toLowerCase())}</div>`).join('')}</div>`; }).join(''); }
    else if (f === 'Exámenes') c = '<p class="g p">Se contestan en el reloj checador o en tu computadora.</p>' + (e.filas(RES).sort((a, z) => (deFecha(z.Fecha) || 0) - (deFecha(a.Fecha) || 0)).slice(0, 100).map(r => `<div class="t"><div class="x"><b>${h(r.Nombre)}</b>${etiqueta(`${num(r.Calificacion)}`, txt(r.Aprobado) === 'Sí' ? 'verde' : 'rojo')}</div><div class="s">${h(r['Nombre del examen'])} · ${h(r.Fecha)}</div></div>`).join('') || vacio('Todavía no hay calificaciones.'));
    else if (f === 'Puntos') { const l = avance(e).filter(q => q.puntos).sort((a, z) => z.puntos - a.puntos), t = l.length ? l[0].puntos : 1; c = l.map((q, i) => `<div class="t"><div class="x"><b>${i + 1}. ${h(q.nombre)}</b>${etiqueta(`${q.puntos} puntos`, 'verde')}</div>${barra(100 * q.puntos / t)}</div>`).join('') || vacio('Todavía no hay puntos.', 'Se suman al terminar cursos, aprobar exámenes o recibir reconocimientos.'); }
    else { const g = {}; for (const s of e.filas(SUC)) (g[txt(s.Puesto)] ||= []).push(s); c = Object.keys(g).sort().map(p => `<h2>${h(p)}</h2>` + g[p].map(s => `<div class="t"><div class="x"><b>${h(s.Nombre)}</b>${etiqueta(txt(s.Listo), txt(s.Listo).startsWith('Ya') ? 'verde' : 'naranja')}</div>${txt(s.Falta) ? `<div class="s">Le falta: ${h(s.Falta)}</div>` : ''}</div>`).join('')).join('') || vacio('Todavía no hay plan de sucesión.', 'Se hace en tu computadora, en Capacitación.'); }
    return { t: 'Avance y ascensos', atras: 1, c: pes('avance', T) + c };
  }

  function vOnboarding() {
    const e = eq(); return { t: 'Onboarding', atras: 1, c: grupos(e).slice(0, 60).map(g => { const l = deGrupo(e, txt(g.Clave)), c = s => l.filter(q => txt(q.Estado) === s).length; return `<button class="t" data-a="ir" data-v="onbgrupo" data-s="${g.SID}"><div class="x"><b>${h(g.Nombre)}</b>${etiqueta(txt(g.Estado), txt(g.Estado) === 'Abierto' ? 'verde' : '')}</div><div class="s">${h(g.Inicio)} al ${h(g.Fin)} · ${l.length} personas, ${c('Graduado')} graduadas, ${c('En curso')} en curso</div></button>`; }).join('') || vacio('Todavía no hay grupos.', 'Se crean en tu computadora, en Onboarding.') };
  }
  function vGrupo({ s }) {
    const e = eq(), g = e.fila(GRU, s); if (!g) return { t: 'Grupo', atras: 1, c: vacio('Este grupo ya no existe.') }; const l = deGrupo(e, txt(g.Clave)), vivo = txt(g.Estado) !== 'Cerrado' && edita();
    return { t: txt(g.Nombre), atras: 1, c: `<p class="g p">Del ${h(g.Inicio)} al ${h(g.Fin)}${txt(g.Responsable) ? ` · lo lleva ${h(g.Responsable)}` : ''}</p>${vivo && l.some(q => txt(q.Estado) === 'En curso') ? '<button class="b v" data-a="onblista" style="margin-bottom:12px">Pasar lista</button>' : ''}` + (l.map(q => { const cur = txt(q.Estado) === 'En curso', f = cur ? falta(q, g) : []; return `<${cur && vivo ? 'button' : 'div'} class="t" data-a="onbpersona" data-s="${q.SID}"><div class="x"><b>${h(q.Nombre)}</b>${etiqueta(txt(q.Estado), { Graduado: 'verde', 'No terminó': 'rojo' }[txt(q.Estado)] || 'naranja')}</div><div class="s">${h([q.Puesto, `asistencia ${por(asistio(q, g))}`, `${hechos(q).length} de ${pasosDe(g).length} pasos`, txt(q.Entregado) ? 'con kit' : 'sin kit'].map(txt).filter(Boolean).join(' · '))}</div>${cur ? `<div class="p ${f.length ? 'naranja' : 'verde'}">${f.length ? h('Todavía no se gradúa: ' + f.join(', ')) : 'Ya se puede graduar.'}</div>` : txt(q.Motivo) ? `<div class="s">${h(q.Motivo)}</div>` : ''}</${cur && vivo ? 'button' : 'div'}>`; }).join('') || vacio('Nadie en la lista.')) };
  }

  function vTabulador() {
    const e = eq(), l = e.filas(TAB).sort((a, z) => num(z.Medio) - num(a.Medio)), bs = beneficios(e), cu = b => ({ mes: `${$(b.cantidad)} al mes`, año: `${$(b.cantidad)} al año`, dias: `${b.cantidad} ${b.cantidad === 1 ? 'día' : 'días'} de sueldo`, pct: `${b.cantidad}% del sueldo` }[b.forma] || 'Sin costo');
    return { t: 'Compensación', atras: 1, c: (l.map(q => { const p = paquete(e, q); return `<div class="t"><div class="x"><b>${h(q.Puesto)}</b>${etiqueta(`${$(num(q.Minimo))} a ${$(num(q.Maximo))}`, 'azul')}</div><div class="s">Paquete completo: ${$(p.mes)} al mes, ${$(p.anio)} al año</div></div>`; }).join('') || vacio('Todavía no hay tabulador.', 'Se hace en tu computadora, en Compensación.')) + `<h2>Beneficios</h2>${bs.map(b => `<div class="t"><div class="x"><b>${h(b.nombre)}</b>${etiqueta(cu(b), 'verde')}</div>${b.que ? `<div class="s">${h(b.que)}</div>` : ''}</div>`).join('')}` };
  }

  let abriendo = false;
  const listo = () => { if (av.listo(eq())) return true; if (!abriendo) { abriendo = true; av.cargar(eq()).catch(console.error).finally(() => { abriendo = false; pintar(); }); } return !!eq()._av; };
  function vIntranet() {
    if (!listo()) return { t: 'Intranet', atras: 1, c: vacio('Abriendo...') }; const e = eq(), l = muro(e).slice(0, 60), nue = new Set(porVer(e).map(q => txt(q.Clave)));
    if (nue.size) setTimeout(async () => { for (const q of l) if (nue.has(txt(q.Clave)) && txt(q.Acuse) !== 'Sí') await visto(e, txt(q.Clave)).catch(console.error); }, 1500);
    return { t: 'Intranet', atras: 1, mas: puedePublicar(e, 'Reconocimiento') ? 'intpublicar' : '', c: (puedePublicar(e, 'Reconocimiento') ? '<div class="fila"><button class="b a" data-a="intreconocer">Reconocer a alguien</button></div>' : '') + (l.map(q => {
      const k = txt(q.Clave), [cu, re] = reacciones(e, k), mia = miReaccion(e, k); return `<div class="t"${txt(q.Tipo) === 'Reconocimiento' ? ' style="border:1px solid var(--naranja)"' : ''}><div class="x"><b style="font-size:17px">${(TIPOS[txt(q.Tipo)] || ['📢'])[0]} ${h(q.Titulo)}</b>${etiqueta(nue.has(k) ? 'Nuevo' : txt(q.Fijo) === 'Sí' ? 'Fijo' : '', 'naranja')}</div><p style="margin:6px 0;white-space:pre-line;overflow-wrap:anywhere">${h(q.Texto)}</p>${(Array.isArray(q.Archivos) ? q.Archivos : []).slice(0, 3).map(a => /\.(jpe?g|png|webp)$/i.test(a.path) ? `<div class="fotos"><img data-foto="${h(a.path)}" data-ar="general" alt="Foto de la publicación"></div>` : `<button class="b a" data-a="verdoc" data-ar="general" data-p="${h(a.path)}" data-n="${h(a.nombre)}">Ver ${h(a.nombre)}</button>`).join('')}<div class="s">${h([q.Quien, q.Fecha, txt(q.Para) && 'Para ' + txt(q.Para)].map(txt).filter(Boolean).join(' · '))}</div>`
        + (q.viejo ? '' : `<div class="fila" style="margin-top:8px">${REACCIONES.map(r => `<button class="b ${mia === r ? 'a' : ''}" data-a="intreac" data-k="${k}" data-v="${r}" aria-label="Reaccionar ${r}">${r} ${re[r] || ''}</button>`).join('')}</div>${txt(q.Acuse) === 'Sí' && mia === null ? `<button class="b v" data-a="intreac" data-k="${k}" data-v="">Ya lo leí</button>` : ''}<div class="s">Lo ${cu === 1 ? 'vio' : 'vieron'} ${cu}</div>`) + '</div>'; }).join('') || vacio('Todavía no hay nada publicado.', 'Empieza reconociendo un buen trabajo.')) };
  }

  const nombres = () => eq().tiene('rrhh') ? personas(eq()).map(q => txt(q.Nombre)).sort() : [];
  const subir = async a => { if (!a) return []; const im = a.type.startsWith('image/'), ext = im ? 'jpg' : ((a.name.match(/\.(\w{1,8})$/) || [])[1] || 'pdf').toLowerCase(); return [{ nombre: a.name, path: await eq().adjuntar('general', 'intranet_archivos', im ? await x.foto(a) : await x.crudoDe(a), ext) }]; };
  const A = {
    intreac: async ({ k, v }) => { await visto(eq(), k, v); hecho(v ? 'Listo' : 'Gracias'); },
    intreconocer: async () => { if (await formulario('Reconocer a alguien', [['persona', '¿A quién?', 'lista', nombres(), 1], ['motivo', '¿Por qué?', 'elige', MOTIVOS, 1], ['texto', '¿Qué hizo? Cuéntalo con un ejemplo', 'area', [], 1]], { motivo: MOTIVOS[0] }, 'Publicar', async r => { await publicar(eq(), 'Reconocimiento', r); return 1; }, '<p class="g p">Lo ve todo el equipo.</p>')) hecho('Publicado'); },
    intpublicar: async () => {
      const t = await elegir('¿Qué quieres publicar?', Object.entries(TIPOS).filter(([k]) => puedePublicar(eq(), k)).map(([k, [i, s]]) => ({ v: k, t: k, s, i }))); if (!t) return; if (t === 'Reconocimiento') return A.intreconocer();
      const con = await confirmar('¿Lleva foto?', 'Puedes agregar una foto o un documento.', 'Sí, elegir'), a = con ? await x.pedirArchivo('image/*,.pdf') : null;
      if (await formulario(t, [...(t === 'Bienvenida' ? [['persona', '¿A quién?', 'lista', nombres()]] : []), ['titulo', 'Título', 'text', [], t !== 'Bienvenida'], ['texto', 'Mensaje', 'area', [], t !== 'Bienvenida']], {}, 'Publicar', async r => { await publicar(eq(), t, r, await subir(a)); return 1; }, '<p class="g p">Lo ve todo el equipo. No pongas sueldos, sanciones ni datos personales.</p>')) hecho('Publicado');
    },
    onblista: async () => {
      const e = eq(), g = e.fila(GRU, cima().s), l = deGrupo(e, txt(g.Clave)).filter(q => txt(q.Estado) === 'En curso'), ds = diasDe(g).filter(f => f <= hoy()); if (!ds.length) throw new Aviso('El grupo todavía no empieza.'); const ya = new Set(l.flatMap(q => Object.keys(lista(q)))), f0 = ds.find(f => !ya.has(iso(f))) || ds.at(-1);
      if (await formulario('Pasar lista', [['f', 'Día', 'elige', ds.map(fmt)], ...l.map(q => [q.SID, txt(q.Nombre), 'check'])], { f: fmt(f0), ...Object.fromEntries(l.map(q => [q.SID, (lista(q)[iso(f0)] ?? 1) === 1])) }, 'Guardar', async r => { await pasarLista(e, g, deFecha(r.f), new Set(l.filter(q => r[q.SID]).map(q => q.SID))); return 1; }, '<p class="g p">Todos salen marcados. Quita solo a quien faltó.</p>')) hecho('Lista guardada');
    },
    onbpersona: async ({ s }) => {
      const e = eq(), g = e.fila(GRU, cima().s), q = e.fila(GEN, s), ps = pasosDe(g); if (!edita()) return; const v = await elegir(txt(q.Nombre), [{ v: 'p', t: 'Marcar sus pasos', s: `${hechos(q).length} de ${ps.length} listos` }, { v: 'g', t: 'Graduar' }, { v: 'n', t: 'No terminó' }]); if (!v) return;
      if (v === 'p') { if (await formulario('Lo que ya quedó', ps.map((p, i) => ['p' + i, p, 'check']), Object.fromEntries(ps.map((p, i) => ['p' + i, hechos(q).includes(p)])), 'Guardar', async r => { await e.cambiar(GEN, s, { Pasos: JSON.stringify(ps.filter((_, i) => r['p' + i])) }); return 1; })) hecho('Guardado'); }
      else if (v === 'g') { const f = falta(q, g); if (!f.length || await confirmar('Todavía le falta algo', `${f.join(', ')}. Si lo gradúas, queda anotado.`, 'Graduar de todos modos')) { await graduar(e, q, g); hecho('Graduado'); } }
      else if (await formulario('¿Por qué no terminó?', [['m', 'Motivo', 'text', [], 1]], {}, 'Guardar', async r => { await e.cambiar(GEN, s, { Estado: 'No terminó', Graduado: '', Motivo: r.m }); return 1; })) hecho('Guardado');
    },
  };
  return { A, V: { presupuesto: vPresupuesto, avance: vAvance, onboarding: vOnboarding, onbgrupo: vGrupo, compensacion: vTabulador, intranet: vIntranet }, nuevo: () => porVer(eq()).length, rojos: () => eq().filas(PRE).length ? presupuesto(eq(), hoy().getFullYear()).avisos.filter(a => a.luz === 'rojo') : [] };
}
