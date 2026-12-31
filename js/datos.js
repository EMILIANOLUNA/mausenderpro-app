// Cuentas y reglas de cada modulo. Las mismas que datos/almacen.py, personal.py y las pantallas de la computadora.
import { txt, num, nor, deFecha, fmt, fmtHora, hoy, dias, id, Aviso } from './nucleo.js';

export const ETAPAS = ['Contacto', 'Entrevista', 'Reagendado', 'Contratado', 'En garantia', 'Garantia cumplida', 'Rechazado', 'Descartado', 'Ya no respondio'];
export const RESULTADOS = ['Cita agendada', 'Venta cerrada', 'Seguimiento pendiente', 'Sin respuesta', 'No interesado'];
export const ESTADOS_FACTURA = ['Enviada', 'Pendiente de cobro', 'Pago parcial', 'Cobrada', 'Cancelada', 'Sustituida'];
export const CATEGORIAS = { 'Nómina / Sueldos': ['Reclutadores', 'Administrativo', 'Dirección', 'Otro'], 'Operación': ['Renta', 'Servicios (luz/agua/internet)', 'Papelería', 'Equipo', 'Otro'],
  'Publicidad y Marketing': ['Redes sociales', 'Google Ads', 'Diseño', 'Impresos', 'Otro'], 'Otros gastos variables': ['Viáticos', 'Comisiones', 'Imprevistos', 'Otro'] };
export const TIPOS_DOC = ['CV', 'INE', 'CURP', 'RFC / Constancia fiscal', 'NSS / IMSS', 'Acta de nacimiento', 'Comprobante de domicilio', 'Comprobante de estudios', 'Cartas de recomendación', 'Licencia de conducir', 'Contrato', 'Otro'];
const CONTRATO = ['Contratado', 'En garantia', 'Garantia cumplida'], AVANZO = ['Entrevista', 'Reagendado', ...CONTRATO];
const ABIERTAS = ['Enviada', 'Pendiente de cobro', 'Pago parcial'];
const r1 = x => { const y = Math.round((x + Number.EPSILON) * 10) / 10; return y; };
export const porcentaje = (a, b) => b ? r1(100 * a / b) : null;

// ---- finanzas
export const pendiente = f => ABIERTAS.includes(txt(f.Estado)) ? Math.max(num(f.Monto) - num(f['Monto pagado']), 0) : 0;
export const atraso = f => { const v = deFecha(f['Fecha vencimiento']); return pendiente(f) && v ? Math.max(0, dias(v, hoy())) : 0; };
export const estadoFactura = f => atraso(f) ? 'Vencida' : txt(f.Estado);
export function finanzas(eq, desde, hasta) {
  const en = d => d && d >= desde && d <= hasta, fs = eq.filas('facturas.xlsx'), gs = eq.filas('gastos_operativos.xlsx');
  const ingresos = fs.filter(f => txt(f.Estado) === 'Cobrada' && en(deFecha(f['Fecha cobro']))).reduce((a, f) => a + num(f.Monto), 0);
  const gastos = gs.filter(g => en(deFecha(g.Fecha))).reduce((a, g) => a + num(g.Monto), 0);
  return { ingresos, gastos, utilidad: ingresos - gastos, porCobrar: fs.reduce((a, f) => a + pendiente(f), 0), vencido: fs.filter(atraso).reduce((a, f) => a + pendiente(f), 0), vencidas: fs.filter(atraso).length };
}
const historial = (f, t) => [txt(f.Historial), `[${fmtHora(new Date())}] ${t}`].filter(Boolean).join('\n');
export function cambioEstado(f, estado) {
  const h = fmt(new Date()), c = { Estado: estado, Historial: historial(f, `Estado cambiado: ${txt(f.Estado)} → ${estado}`) };
  if (estado === 'Cobrada') { c['Fecha cobro'] = h; c['Monto pagado'] = f.Monto; }
  if (estado === 'Cancelada') c['Fecha cancelacion'] = h;
  if (['Enviada', 'Pendiente de cobro'].includes(estado)) { c['Fecha cobro'] = ''; c['Fecha cancelacion'] = ''; }
  return c;
}
export function abono(f, monto) {
  monto = num(monto);
  const falta = pendiente(f);
  if (!(monto > 0)) throw new Aviso('Escribe cuánto te pagaron.');
  if (monto > falta + .005) throw new Aviso(`Solo falta cobrar ${falta}. Revisa la cantidad.`);
  if (monto >= falta - .005) return cambioEstado(f, 'Cobrada');
  return { Estado: 'Pago parcial', 'Monto pagado': Math.round((num(f['Monto pagado']) + monto) * 100) / 100, Historial: historial(f, `Pago parcial de ${monto}`) };
}

// ---- reclutamiento
export function cambioEtapa(c, etapa) {
  const h = new Date(), r = { Estatus: etapa, Notas: [txt(c.Notas), `[${fmtHora(h)}] Etapa: ${txt(c.Estatus)} -> ${etapa}`].filter(Boolean).join('\n') };
  if (etapa === 'Contratado') { r['Fecha contratacion'] = fmt(h); r.Apto = 'Si'; }
  if (etapa === 'En garantia') {
    const base = deFecha(c['Fecha contratacion']) || hoy(), d = Math.trunc(num(c['Dias garantia'], 30)) || 30, fin = new Date(base);
    fin.setDate(fin.getDate() + d);
    Object.assign(r, { 'Fecha contratacion': fmt(base), 'Dias garantia': String(d), 'Fecha fin garantia': fmt(fin), Apto: 'Si' });
  }
  if (['Rechazado', 'Descartado', 'Ya no respondio'].includes(etapa)) r['Fecha rechazo'] = fmt(h);
  if (etapa === 'Reagendado') r['Ultimo contacto'] = fmt(h);
  return r;
}
export function embudo(fs) {
  const si = f => ['si', 'sí'].includes(nor(f['Acudio entrevista'])), e = f => txt(f.Estatus);
  const entrevistas = fs.filter(f => CONTRATO.includes(e(f)) || si(f)).length, citados = fs.filter(f => AVANZO.includes(e(f)) || si(f) || nor(f['Acudio entrevista']) === 'no').length;
  const contr = fs.filter(f => CONTRATO.includes(e(f)) || deFecha(f['Fecha contratacion'])), cumplen = contr.filter(f => e(f) === 'Garantia cumplida').length, salieron = contr.filter(f => !CONTRATO.includes(e(f))).length;
  return { contactos: fs.length, citados, entrevistas, contratados: contr.length, efectividad: porcentaje(contr.length, entrevistas), garantia: porcentaje(cumplen, cumplen + salieron) };
}
export const efectividad = (eq, a, z) => embudo(eq.filas('candidatos.xlsx').filter(f => { const d = deFecha(f['Fecha contacto']); return d && d >= a && d <= z; }));

// ---- personal
export function nodos(eq) {
  const r = eq.filas('organigrama.xlsx').filter(x => !txt(x.Baja)).map(x => ({ ...x, Clave: txt(x.Clave), Jefe: txt(x.Jefe) })), claves = new Set(r.map(x => x.Clave));
  for (const x of r) if (!claves.has(x.Jefe) || x.Jefe === x.Clave) x.Jefe = '';
  const jefe = Object.fromEntries(r.map(x => [x.Clave, x.Jefe]));
  for (const x of r) { const v = new Set(); let i = x.Clave; while (i && !v.has(i)) { v.add(i); i = jefe[i]; } if (i) jefe[i] = ''; }
  for (const x of r) x.Jefe = jefe[x.Clave];
  return r.sort((x, y) => num(x.Orden, 9999) - num(y.Orden, 9999) || nor(x.Nombre).localeCompare(nor(y.Nombre)));
}
export function debajo(clave, ns) { const r = new Set(), cola = [clave]; while (cola.length) { const c = cola.pop(); for (const x of ns) if (x.Jefe === c && !r.has(x.Clave)) { r.add(x.Clave); cola.push(x.Clave); } } return r; }
export function metas(eq) { return { rotacion: 3, cobertura: 20, cumplimiento: 90, efectividad: 30, garantia: 85, capacitacion: 80, temprana: 20, ausentismo: 3, dias_semana: 6, ...Object.fromEntries(Object.entries(eq.json('datos/rrhh_metas.json')).map(([k, v]) => [k, num(v)])) }; }
export function semaforo(que, v, m) {
  if (v === null || v === undefined) return '';
  const meta = m[que];
  return ['rotacion', 'cobertura', 'temprana', 'ausentismo'].includes(que) ? (v <= meta ? 'verde' : v <= meta * 1.25 ? 'naranja' : 'rojo') : v >= meta ? 'verde' : v >= meta * .8 ? 'naranja' : 'rojo';
}
export function rotacion(eq, a, z) {
  const g = eq.filas('organigrama.xlsx').filter(x => txt(x.Tipo) !== 'Vacante').map(x => ({ i: deFecha(x.Ingreso), b: deFecha(x.Baja) }));
  const activos = d => g.filter(x => (!x.i || x.i <= d) && (!x.b || x.b > d)).length, antes = new Date(a); antes.setDate(antes.getDate() - 1);
  const ini = activos(antes), fin = activos(z), bajas = g.filter(x => x.b && x.b >= a && x.b <= z), con = bajas.filter(x => x.i), tempranas = con.filter(x => dias(x.i, x.b) < 90).length, prom = (ini + fin) / 2;
  const total = prom ? porcentaje(bajas.length, prom) : bajas.length ? null : 0;
  return { inicio: ini, fin, altas: g.filter(x => x.i && x.i >= a && x.i <= z).length, bajas: bajas.length, rotacion: total, temprana: porcentaje(tempranas, con.length) };
}
export function cobertura(eq, a, z, meta) {
  const vs = eq.filas('vacantes.xlsx').map(v => ({ ...v, a: deFecha(v.Apertura), c: deFecha(v.Cierre), l: Math.trunc(num(v.Lugares, 1)), n: Math.trunc(num(v.Cubiertos)) })).filter(v => v.a && v.a <= z && (!v.c || v.c >= a) && txt(v.Estado) !== 'Cancelada');
  const cer = vs.filter(v => txt(v.Estado) === 'Cubierta' && v.c && v.c >= a && v.c <= z).map(v => dias(v.a, v.c)), ab = vs.filter(v => txt(v.Estado) === 'Abierta');
  return { dias: cer.length ? r1(cer.reduce((x, y) => x + y, 0) / cer.length) : null, abiertas: ab.length, cumplimiento: porcentaje(vs.reduce((x, v) => x + v.n, 0), vs.reduce((x, v) => x + v.l, 0)), atrasadas: ab.filter(v => dias(v.a, hoy()) > meta).length };
}
export function capacitacion(eq, a, z) {
  const gente = new Set(nodos(eq).filter(x => txt(x.Tipo) === 'Persona').map(x => x.Clave)), cs = eq.filas('capacitaciones.xlsx').filter(c => { const d = deFecha(c.Fecha); return gente.has(txt(c.Persona)) && (!d || d >= a && d <= z); });
  const h = cs.filter(c => txt(c.Estado) === 'Completado').length;
  return { asignados: cs.length, completados: h, porcentaje: porcentaje(h, cs.length) };
}
export function cubrir(eq, v, nombre) {
  const h = fmt(new Date()), l = Math.trunc(num(v.Lugares, 1)), c = Math.trunc(num(v.Cubiertos)) + 1, r = [{ tabla: 'vacantes.xlsx', sid: v.SID, f: { Cubiertos: c, Estado: c >= l ? 'Cubierta' : 'Abierta', Cierre: c >= l ? h : '' } }];
  const nodo = nodos(eq).find(x => x.Clave === txt(v.Nodo) && txt(x.Tipo) === 'Vacante');
  if (nodo && nombre.trim()) r.push({ tabla: 'organigrama.xlsx', sid: nodo.SID, f: { Tipo: 'Persona', Nombre: nombre.trim(), Ingreso: h } });
  return r;
}
export const clave = () => id(10);
export const TIPOS_BAJA = ['Renuncia', 'Despido', 'Fin de contrato', 'Abandono', 'Jubilación', 'Otro'];
export function baja(eq, k, { fecha, tipo, motivo, vacante }) {       // igual que dar_de_baja en personal.py
  const ns = nodos(eq), p = ns.find(x => x.Clave === k), f = deFecha(fecha), i = p && deFecha(p.Ingreso), T = 'organigrama.xlsx', r = [];
  if (!p || txt(p.Tipo) === 'Vacante') throw new Aviso('Esa persona ya está dada de baja.');
  if (!f) throw new Aviso('Escribe la fecha de baja.');
  if (i && f < i) throw new Aviso('La baja no puede ser antes del ingreso.');
  if (f > hoy()) throw new Aviso('La fecha de baja no puede ser futura.');
  let jefe = p.Jefe;
  if (vacante) {
    const nodo = clave(), Puesto = txt(p.Puesto) || 'Puesto por cubrir', Departamento = txt(p.Departamento);
    r.push({ tabla: T, f: { Clave: nodo, Tipo: 'Vacante', Puesto, Departamento, Jefe: jefe, Orden: p.Orden } }, { tabla: 'vacantes.xlsx', f: { Clave: clave(), Puesto, Departamento, Lugares: 1, Cubiertos: 0, Apertura: fecha, Estado: 'Abierta', Nodo: nodo } });
    jefe = nodo;
  }
  for (const x of ns) if (x.Jefe === k) r.push({ tabla: T, sid: x.SID, f: { Jefe: jefe } });
  return [...r, { tabla: T, sid: p.SID, f: { Baja: fecha, 'Tipo de baja': tipo, Motivo: txt(motivo), Jefe: '' } }];
}

// ---- fechas de impuestos: las que valen para cualquier empresa. Los montos los da la computadora, en Contabilidad
export function fechasImpuestos(h = hoy(), cuantos = 60) {
  const r = [], fin = new Date(h), ini = new Date(h); fin.setDate(fin.getDate() + cuantos); ini.setDate(ini.getDate() - 3);
  const habil = x => { while ([0, 6].includes(x.getDay()) || x.getDay() === 1 && [2, 10].includes(x.getMonth()) && x.getDate() > 14 && x.getDate() < 22) x.setDate(x.getDate() + 1); return x; };
  const M = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  for (let i = -1; i < 15; i++) { const x = new Date(h.getFullYear(), h.getMonth() + i, 17), m = (x.getMonth() + 11) % 12; r.push([habil(x), `Pagar ISR retenido e IMSS de ${M[m]}`, m % 2 ? `También toca retiro, cesantía e Infonavit de ${M[m - 1]} y ${M[m]}.` : 'Se declara en el SAT y se paga con el SUA o el SIPARE.']); }
  for (const a of [h.getFullYear(), h.getFullYear() + 1]) r.push([new Date(a, 0, 2), `Actualizar los impuestos de ${a}`, 'En tu computadora: Contabilidad, Impuestos, Actualizar impuestos.'], [new Date(a, 1, 1), `Actualizar la UMA ${a}`, 'En tu computadora: Contabilidad, Impuestos, Actualizar impuestos.'], [new Date(a, 1, 28), 'Presentar la prima de riesgo de trabajo al IMSS', 'Rige desde marzo.'], [new Date(a, 4, 30), 'Pagar el reparto de utilidades (PTU)', 'Hasta el 29 de junio si eres persona física.'], [new Date(a, 11, 19), 'Pagar el aguinaldo', 'La ley pide pagarlo antes del 20 de diciembre.']);
  return r.filter(x => x[0] >= ini && x[0] <= fin).sort((x, y) => x[0] - y[0]).map(([fecha, titulo, detalle]) => ({ fecha, titulo, detalle, faltan: dias(h, fecha) }));
}

// ---- almacen
export const TIPOS_MOV = { 'Entrada por compra': 'Compraste más piezas', 'Entrada por ajuste': 'Apareció algo que no estaba anotado', 'Salida por venta': 'Vendiste o entregaste', 'Salida por ajuste o merma': 'Se rompió, se perdió o se gastó',
  Traspaso: 'Pasa de un almacén a otro', 'Préstamo': 'Alguien se lo lleva y lo va a regresar', 'Regreso de préstamo': 'Alguien devolvió lo prestado', 'Conteo físico': 'Contaste y quieres poner la cantidad real' };
const bonito = x => Math.round(x * 1000) / 1000;
export function almacen(eq) {
  const ps = eq.filas('inventario.xlsx'), als = eq.filas('almacenes.xlsx').sort((a, b) => nor(a.Nombre).localeCompare(nor(b.Nombre)));
  const cp = new Set(ps.map(p => txt(p.Clave))), pc = Object.fromEntries(ps.map(p => [nor(p.Codigo), txt(p.Clave)])), ca = new Set(als.map(a => txt(a.Clave))), an = Object.fromEntries(als.map(a => [nor(a.Nombre), txt(a.Clave)]));
  const ex = {}, pre = {};
  for (const m of eq.filas('inventario_movimientos.xlsx')) {
    const p = cp.has(txt(m.Clave)) ? txt(m.Clave) : pc[nor(m.Codigo)] || txt(m.Clave), a = ca.has(txt(m.Almacen)) ? txt(m.Almacen) : an[nor(m['Nombre almacen'])] || txt(m.Almacen), q = num(m.Cantidad);
    (ex[p] ||= {})[a] = ((ex[p] || {})[a] || 0) + q;
    if (['Préstamo', 'Regreso de préstamo'].includes(txt(m.Tipo))) { const k = `${p}|${a}|${nor(m.Persona)}`; (pre[k] ||= { clave: p, almacen: a, persona: txt(m.Persona), producto: txt(m.Producto), nombreAlmacen: txt(m['Nombre almacen']), piezas: 0, desde: txt(m.Fecha) }).piezas -= q; }
  }
  const productos = ps.map(p => {
    const por = Object.fromEntries(Object.entries(ex[txt(p.Clave)] || {}).filter(([, x]) => Math.abs(x) > 1e-9).map(([a, x]) => [a, bonito(x)])), total = bonito(Object.values(por).reduce((x, y) => x + y, 0)), min = num(p.Minimo);
    return { ...p, Clave: txt(p.Clave), total, por, bajo: min > 0 && total <= min };
  }).sort((a, b) => nor(a.Nombre).localeCompare(nor(b.Nombre)));
  return { productos, almacenes: als, prestados: Object.values(pre).filter(x => x.piezas > 1e-9).map(x => ({ ...x, piezas: bonito(x.piezas) })) };
}
export function mover(eq, d) {
  const al = almacen(eq), p = al.productos.find(x => x.Clave === d.clave), nombres = Object.fromEntries(al.almacenes.map(a => [txt(a.Clave), txt(a.Nombre)])), q = num(d.cantidad, NaN), persona = txt(d.persona);
  if (!p) throw new Aviso('Ese producto ya no existe.');
  if (!nombres[d.almacen]) throw new Aviso('Elige el almacén.');
  if (!TIPOS_MOV[d.tipo]) throw new Aviso('Elige qué pasó.');
  if (!(q >= 0) || q === 0 && d.tipo !== 'Conteo físico') throw new Aviso('Escribe cuántas piezas, con número.');
  const hay = p.por[d.almacen] || 0;
  if (['Salida por venta', 'Salida por ajuste o merma', 'Traspaso', 'Préstamo'].includes(d.tipo) && q > hay + 1e-9) throw new Aviso(`No alcanza: en ${nombres[d.almacen]} hay ${hay} y pides ${q}.`);
  if (['Préstamo', 'Regreso de préstamo'].includes(d.tipo) && !persona) throw new Aviso('Escribe el nombre de la persona.');
  if (d.tipo === 'Regreso de préstamo') { const x = al.prestados.find(x => x.clave === d.clave && x.almacen === d.almacen && nor(x.persona) === nor(persona)); if (!x || q > x.piezas + 1e-9) throw new Aviso(`${persona} tiene prestadas ${x ? x.piezas : 0} piezas de este almacén.`); }
  if (d.tipo === 'Traspaso' && (!nombres[d.destino] || d.destino === d.almacen)) throw new Aviso('Elige otro almacén de destino.');
  const compra = d.tipo === 'Entrada por compra' && num(d.costo) > 0, costo = compra ? num(d.costo) : num(p.Costo);
  const fila = (a, c, ref = txt(d.referencia)) => ({ tabla: 'inventario_movimientos.xlsx', f: { Mov: id(32), Fecha: fmtHora(new Date()), Clave: p.Clave, Codigo: p.Codigo, Producto: p.Nombre, Almacen: a, 'Nombre almacen': nombres[a], Tipo: d.tipo, Cantidad: bonito(c), 'Costo unitario': costo, Persona: persona, Referencia: ref, Notas: txt(d.notas), Usuario: eq.lic.nombre } });
  const r = d.tipo === 'Traspaso' ? [fila(d.almacen, -q, `Hacia ${nombres[d.destino]}. ${txt(d.referencia)}`.trim()), fila(d.destino, q, `Desde ${nombres[d.almacen]}. ${txt(d.referencia)}`.trim())]
    : [fila(d.almacen, d.tipo === 'Conteo físico' ? q - hay : ['Entrada por compra', 'Entrada por ajuste', 'Regreso de préstamo'].includes(d.tipo) ? q : -q)];
  if (compra) { const t = Math.max(p.total, 0); r.push({ tabla: 'inventario.xlsx', sid: p.SID, f: { Costo: Math.round((t * num(p.Costo) + q * costo) / (t + q) * 1e4) / 1e4 } }); }
  return r;
}
export function nuevoCodigo(categoria) { const L = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', x = crypto.getRandomValues(new Uint8Array(6)); return (nor(categoria).normalize('NFD').replace(/[^a-z0-9]/g, '').toUpperCase().slice(0, 3) || 'ART') + '-' + Array.from(x, y => L[y % L.length]).join(''); }
