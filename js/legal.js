// Legal, documentos del equipo y equipo asignado. Repite datos/legal.py y datos/equipo.py; prueba_celular.py compara.
import * as n from './nucleo.js';
import * as d from './datos.js';
import { BASICOS, TIPOS, GRUPOS, TIPOS_INC } from './textos_oficina.js';
const { txt, num, deFecha, fmt, hoy, Aviso } = n;
export { BASICOS, TIPOS, GRUPOS, TIPOS_INC };
export const DOCS = 'legal_documentos.xlsx', VERS = 'legal_versiones.xlsx', INC = 'legal_incidentes.xlsx', PUB = 'documentos_equipo.xlsx', ACU = 'documentos_leidos.xlsx', AJ = 'datos/legal_ajustes.json', SDOCS = 'seguridad_documentos.xlsx', SVERS = 'seguridad_versiones.xlsx', SINC = 'seguridad_incidentes.xlsx', SAJ = 'datos/seguridad_ajustes.json', SEG = 'Seguridad e higiene', EQ = 'equipo_asignado.xlsx', HIS = 'equipo_historial.xlsx';
const POR = Object.fromEntries(BASICOS.map(x => [x.k, x])), DIA = 864e5, dias = (a, z) => Math.round((Date.UTC(z.getFullYear(), z.getMonth(), z.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DIA);
export const simple = v => n.sinAcentos(txt(v)).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).join(' '), yo = eq => txt(eq.lic.nombre) || 'Titular';
export const lista = v => Array.isArray(v) ? v : [];
export function sumarMeses(f, k) { const m = f.getMonth() + k, u = new Date(f.getFullYear(), m + 1, 0).getDate(); return new Date(f.getFullYear(), m, Math.min(f.getDate(), u)); }
export const avisar = x => { const m = (POR[txt(x.Basico)] || {}).meses || 0; return m === 1 ? 7 : m === 3 ? 15 : (TIPOS[txt(x.Tipo)] || ['', 30])[1]; };
export function luz(x, h = hoy()) {
  const v = deFecha(x.Vence), e = txt(x.Estado); if (e === 'Terminado') return ['', 'Terminado']; if (e !== 'Vigente') return ['naranja', e]; const q = v ? dias(h, v) : 0;
  if (v && q < 0) return ['rojo', `Venció el ${fmt(v)}`]; if (v && q <= avisar(x)) return ['naranja', q ? `Vence en ${q} días` : 'Vence hoy']; return ['verde', v ? `Vigente hasta el ${fmt(v)}` : 'Vigente'];
}
const ORDEN = { rojo: 0, naranja: 1, verde: 2, '': 3 };
export const grupoDe = x => (TIPOS[txt(x.Tipo)] || TIPOS.Otro)[0];
export const esSeg = x => grupoDe(x) === SEG;
// Seguridad e higiene vive en Recursos Humanos. Lo que siga en Legal lo muda la computadora; mientras, se lee de los dos lados sin repetir
const juntas = (eq, l) => { const m = new Map(); for (const q of l) for (const x of eq.filas(q)) m.set(txt(x.Clave), { ...x, _t: q }); return [...m.values()]; };
export const documentos = (eq, g = '', seg = null) => juntas(eq, [DOCS, SDOCS]).filter(x => (seg === null || esSeg(x) === seg) && (!g || grupoDe(x) === g)).sort((a, z) => ORDEN[luz(a)[0]] - ORDEN[luz(z)[0]] || (deFecha(a.Vence) || 9e15) - (deFecha(z.Vence) || 9e15) || txt(a.Nombre).localeCompare(txt(z.Nombre), 'es'));
export const versiones = (eq, k) => juntas(eq, [VERS, SVERS]).filter(x => txt(x.Documento) === k).sort((a, z) => num(z.Version) - num(a.Version));
export async function nuevaVersion(eq, x, path, nombre, cambios = '') {
  const v = Math.trunc(num(x.Version)) + 1, m = (POR[txt(x.Basico)] || {}).meses || 0, h = hoy(), ve = deFecha(x.Vence), f = { Estado: 'Vigente', Inicio: fmt(h), Vence: m ? fmt(sumarMeses(h, m)) : ve && ve > h ? fmt(ve) : '', Version: String(v), Actualizado: fmt(h) };
  await eq.aplicar([{ tabla: x._t || DOCS, sid: x.SID, f }, { tabla: x._t === SDOCS ? SVERS : VERS, f: { Clave: n.id(10), Documento: txt(x.Clave), Version: String(v), Fecha: fmt(h), Cambios: cambios || (v === 1 ? 'Primera versión' : ''), Archivos: [{ nombre, path }], Quien: yo(eq) } }]);
}
const personas = eq => d.nodos(eq).filter(x => txt(x.Tipo) === 'Persona');
export function cumplimiento(eq, h = hoy(), seg = false) {
  const no = eq.json(seg ? SAJ : AJ), docs = documentos(eq, '', seg), gente = eq.tiene('rrhh') ? personas(eq) : null, vive = x => txt(x.Estado) === 'Vigente' && !(deFecha(x.Vence) && dias(h, deFecha(x.Vence)) < 0), r = [];
  for (const q of BASICOS.filter(x => (x.g === SEG) === seg)) {
    if (no[q.k] === 'no' || q.desde > 1 && gente && gente.length < q.desde) { r.push({ ...q, luz: '', estado: no[q.k] === 'no' ? 'No aplica' : `Desde ${q.desde} personas`, faltan: [] }); continue; }
    if (['contratos', 'clientes'].includes(q.k)) {
      const tengo = new Set(docs.filter(x => txt(x.Tipo) === q.t && vive(x)).map(x => simple(x.Parte))), todos = q.k === 'contratos' ? gente && gente.map(x => txt(x.Nombre)) : eq.tiene('ventas') ? eq.filas('clientes.xlsx').filter(x => txt(x.Nombre) && !['Inactivo', 'Baja', 'Prospecto'].includes(txt(x.Estado))).map(x => txt(x.Nombre)) : null;
      if (todos) { const f = todos.filter(x => !tengo.has(simple(x))); r.push({ ...q, luz: !todos.length ? '' : !f.length ? 'verde' : f.length === todos.length ? 'rojo' : 'naranja', estado: todos.length ? `${todos.length - f.length} de ${todos.length}` : 'Sin datos', faltan: f }); continue; }
    }
    const ds = docs.filter(x => txt(x.Basico) === q.k && txt(x.Estado) !== 'Terminado'), vivos = ds.filter(vive), mayor = (l, si) => l.reduce((a, z) => (deFecha(z.Vence) || si) > (deFecha(a.Vence) || si) ? z : a), x = vivos.length ? mayor(vivos, 9e15) : ds.length ? mayor(ds, 0) : null, [c, t] = x ? luz(x, h) : ['rojo', 'Falta'];
    r.push({ ...q, luz: c, estado: t, doc: x && txt(x.Clave), faltan: [] });
  }
  const c = r.filter(x => x.luz), bien = c.filter(x => x.luz === 'verde' || x.estado.startsWith('Vence ')).length;
  return [r, { total: c.length, bien, pct: c.length ? Math.round(100 * bien / c.length) : null }];
}
export const incidentes = eq => juntas(eq, [INC, SINC]).sort((a, z) => (txt(a.Estado) === 'Resuelto') - (txt(z.Estado) === 'Resuelto') || (deFecha(z.Fecha) || 0) - (deFecha(a.Fecha) || 0));
export function horasStps(x, ahora = new Date()) {
  if (txt(x.Tipo) !== 'Accidente' || txt(x.Aviso)) return null; const f = deFecha(x.Fecha); if (!f) return null; const [a, b] = (txt(x.Hora) || '0:00').split(':').map(Number);
  return Math.floor((+new Date(f.getFullYear(), f.getMonth(), f.getDate(), a || 0, b || 0) + 72 * 36e5 - ahora) / 36e5);
}
export function pendientes(eq, h = hoy(), seg = false) {
  const r = documentos(eq, '', seg).map(x => [x, luz(x, h)]).filter(([, l]) => ['rojo', 'naranja'].includes(l[0])).map(([x, l]) => ({ tipo: 'doc', sid: x.SID, tabla: x._t, texto: txt(x.Nombre), nota: l[1], luz: l[0] }));
  for (const x of seg ? incidentes(eq) : []) {
    if (txt(x.Estado) === 'Resuelto') continue; const q = horasStps(x), f = deFecha(x.Compromiso), t = txt(x.Accion) || txt(x.Que).slice(0, 60);
    if (q !== null) r.push({ tipo: 'inc', sid: x.SID, tabla: x._t, texto: `Avisar a la STPS: ${txt(x.Nombre) || txt(x.Lugar) || 'accidente'}`, nota: q > 0 ? `Quedan ${q} horas` : 'Ya pasaron las 72 horas. Hazlo hoy', luz: 'rojo' });
    else if (f && dias(h, f) < 0) r.push({ tipo: 'inc', sid: x.SID, tabla: x._t, texto: t, nota: `Debía quedar el ${fmt(f)}`, luz: 'rojo' });
    else if (!f || dias(h, f) <= 7) r.push({ tipo: 'inc', sid: x.SID, tabla: x._t, texto: t, nota: f ? `Para el ${fmt(f)}` : 'Sin fecha de solución', luz: 'naranja' });
  }
  return r.sort((a, z) => (a.luz !== 'rojo') - (z.luz !== 'rojo'));
}
export const publicados = eq => eq.filas(PUB);
export function porLeer(eq) { const y = simple(yo(eq)), ya = new Set(eq.filas(ACU).filter(x => simple(x.Nombre) === y).map(x => `${txt(x.Documento)}|${txt(x.Version)}`)); return publicados(eq).filter(x => txt(x.Acuse) && !ya.has(`${txt(x.Clave)}|${txt(x.Version)}`)); }
export const leer = (eq, x) => eq.agregar(ACU, { Clave: n.id(10), Documento: txt(x.Clave), Version: txt(x.Version), Nombre: yo(eq), Fecha: n.fmtHora(new Date()), Como: 'En el celular', Quien: yo(eq) });

// ---- equipo asignado
export const ESTADOS_EQ = ['Disponible', 'Asignado', 'En reparación', 'Perdido', 'Fuera de uso'], CONDICIONES = ['Nuevo', 'Bueno', 'Con detalles', 'Dañado'];
export const equipos = eq => eq.filas(EQ).map(x => ({ ...x, Estado: txt(x.Estado) || (txt(x.Persona) ? 'Asignado' : 'Disponible') })).sort((a, z) => ESTADOS_EQ.indexOf(a.Estado) - ESTADOS_EQ.indexOf(z.Estado) || txt(a.Nombre).localeCompare(txt(z.Nombre), 'es'));
export const resumenEq = eq => { const l = equipos(eq).filter(x => x.Estado !== 'Fuera de uso'), c = e => l.filter(x => x.Estado === e).length; return { total: l.length, asignado: c('Asignado'), disponible: c('Disponible'), perdido: c('Perdido'), valor: Math.round(l.reduce((a, x) => a + num(x.Valor), 0) * 100) / 100 }; };
// Si el equipo salio del Almacen, ahi tambien se anota el prestamo y el regreso
const almacen = async (eq, x, tipo, persona, referencia = 'Equipo asignado') => { if (txt(x.Producto) && eq.tiene('almacen')) await eq.aplicar(d.mover(eq, { clave: txt(x.Producto), tipo, cantidad: 1, almacen: txt(x.Almacen), persona, referencia })); };
export async function entregar(eq, x, nombre, condicion = 'Bueno', detalle = '') {
  const p = personas(eq).find(y => txt(y.Nombre) === txt(nombre)); if (!p) throw new Aviso('Elige a alguien de la lista.'); if (x.Estado !== 'Disponible') throw new Aviso('Ese equipo no está disponible.');
  await almacen(eq, x, 'Préstamo', txt(p.Nombre));
  await eq.aplicar([{ tabla: EQ, sid: x.SID, f: { Estado: 'Asignado', Persona: txt(p.Clave), Nombre: txt(p.Nombre), Departamento: txt(p.Departamento), Desde: fmt(hoy()) } }, { tabla: HIS, f: { Clave: n.id(10), Equipo: txt(x.Clave), Que: 'Entrega', Persona: txt(p.Clave), Nombre: txt(p.Nombre), Fecha: fmt(hoy()), Condicion: condicion, Detalle: detalle, Quien: yo(eq) } }]);
}
export async function regresar(eq, x, estado = 'Disponible', condicion = 'Bueno', detalle = '') {
  await almacen(eq, x, 'Regreso de préstamo', txt(x.Nombre)); if (['Perdido', 'Fuera de uso'].includes(estado)) await almacen(eq, x, 'Salida por ajuste o merma', '', `${estado}. Lo tenía ${txt(x.Nombre)}`);
  await eq.aplicar([{ tabla: EQ, sid: x.SID, f: { Estado: estado, Persona: '', Nombre: '', Departamento: '', Desde: '' } }, { tabla: HIS, f: { Clave: n.id(10), Equipo: txt(x.Clave), Que: estado === 'Perdido' ? 'Lo perdió' : 'Regreso', Persona: txt(x.Persona), Nombre: txt(x.Nombre), Fecha: fmt(hoy()), Condicion: condicion, Detalle: detalle, Quien: yo(eq) } }]);
}

export { ve } from './permisos.js';
