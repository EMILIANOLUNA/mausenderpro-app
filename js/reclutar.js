// Que hacer hoy con cada candidato, como va cada vacante y a quien invitar. Igual que datos/reclutar.py.
import * as n from './nucleo.js';
import * as d from './datos.js';
import { red } from './reportes.js';
import { simple, perfil, diaTexto, horaTexto } from './correo.js';
import { WHATS } from './textos.js';
const { txt: t, num, deFecha, fmt, dias, hoy, tel } = n;
export const ACTIVAS = ['Contacto', 'Entrevista', 'Reagendado'], FUERA = ['Rechazado', 'Descartado', 'Ya no respondio'], CONTRATO = ['Contratado', 'En garantia', 'Garantia cumplida'], CERRAR = 15, HISTORIA = 20;
const PAPELES = ['INE', 'CURP', 'NSS / IMSS', 'RFC / Constancia fiscal', 'Comprobante de domicilio'], si = v => ['si', 'sí'].includes(t(v).toLowerCase()), menor = (a, b) => a < b ? -1 : a > b ? 1 : 0, g = v => String(+v.toPrecision(6));
export function entrevistas(eq) {
  const r = {};
  for (const c of eq.filas('citas.xlsx')) { const m = t(c.Notas).match(/Entrevista #(\w+)/), f = deFecha(c.Fecha); if (m && f && t(c.Estado) !== 'Cancelada' && (!r[m[1]] || f >= r[m[1]][0])) r[m[1]] = [f, t(c.Hora).slice(0, 5)]; }
  return r;
}
export function faltanPapeles(c) { const tiene = new Set((Array.isArray(c.Documentos) ? c.Documentos : []).map(x => x.tipo)); return PAPELES.filter(p => !tiene.has(p)).map(p => p.split(' / ')[0]); }
export const sin = c => { const f = deFecha(c['Ultimo contacto']) || deFecha(c['Fecha contacto']); return f ? Math.max(0, dias(f, hoy())) : 99; };
export const viva = c => ACTIVAS.includes(t(c.Estatus)) && sin(c) < (t(c.Estatus) === 'Contacto' ? CERRAR : CERRAR * 2);
const mas = (f, k) => new Date(f.getFullYear(), f.getMonth(), f.getDate() + k);
const finGarantia = c => { const i = deFecha(c['Fecha contratacion']); return deFecha(c['Fecha fin garantia']) || (i ? mas(i, Math.trunc(num(c['Dias garantia'], 30))) : null); };
export function accion(c, cita) {
  const e = t(c.Estatus), x = sin(c), h = hoy();
  if (ACTIVAS.includes(e) && !viva(c) && !(cita && cita[0] >= h)) return null;
  if (e === 'Contacto') {
    if (!t(c['Ultimo contacto']) && x <= 1) return [3, 'Escríbele por primera vez', 'Acaba de entrar', 'primero', ['citar']];
    if (x >= 7) return [2, 'Último intento', `${x} días sin responder`, 'ultimo', ['citar', 'no']];
    return x >= 2 ? [3, 'Dale seguimiento', `${x} días sin hablar con esta persona`, 'seguir', ['citar', 'no']] : null;
  }
  if (e === 'Entrevista' || e === 'Reagendado') {
    if (si(c['Acudio entrevista'])) return x >= 1 ? [4, 'Decide si lo contratas', 'Ya fue a entrevista', 'resultado', ['contratar', 'no']] : null;
    if (cita) {
      const k = dias(h, cita[0]);
      if (k < 0) return [5, '¿Llegó a su entrevista?', `Era ${k === -1 ? 'ayer' : 'el ' + fmt(cita[0]).slice(0, 5)} a las ${cita[1]}`, 'falto', ['llego', 'falto']];
      return k <= 1 ? [5, 'Confirma su entrevista', `Es ${k ? 'mañana' : 'hoy'} a las ${cita[1]}`, 'confirmar', k ? ['citar'] : ['llego', 'falto']] : null;
    }
    return [4, 'Ponle día a su entrevista', 'Está en entrevista, pero sin fecha en la Agenda', 'seguir', ['citar', 'llego', 'no']];
  }
  if (e === 'Contratado') {
    const f = faltanPapeles(c);
    if (f.length) return x >= 1 || !t(c['Ultimo contacto']) ? [3, 'Pídele sus documentos', 'Faltan: ' + f.join(', '), 'papeles', ['garantia']] : null;
    return [3, 'Inicia su garantía', 'Ya está contratado y con papeles', '', ['garantia']];
  }
  if (e === 'En garantia') {
    const i = deFecha(c['Fecha contratacion']), f = finGarantia(c); if (f && f <= h || !i) return null;
    const k = dias(i, h), u = deFecha(c['Ultimo contacto']) || i, m = Math.max(0, ...[7, 14, 21].filter(y => y <= k));
    if (m && dias(i, u) < m) return [4, 'Pregunta cómo va en su trabajo', `Día ${k} de garantía. Una llamada a tiempo evita una reposición`, 'garantia', ['hable', 'salio']];
  }
  return null;
}
export function hoyToca(eq) {
  const ci = entrevistas(eq), ab = new Set(eq.filas('vacantes.xlsx').filter(v => t(v.Estado) === 'Abierta').map(v => simple(v.Puesto) + '|' + simple(v.Empresa)));
  return eq.filas('candidatos.xlsx').map(c => { const cita = ci[t(c.ID)], a = accion(c, cita); return a && { c, urg: a[0], que: a[1], porque: a[2], msg: a[3], botones: a[4], cita, sin: sin(c), abierta: ab.has(simple(c.Vacante) + '|' + simple(c.Empresa)) }; }).filter(Boolean)
    .sort((a, z) => z.urg - a.urg || z.abierta - a.abierta || a.sin - z.sin || menor(t(a.c.Nombre), t(z.c.Nombre)));
}
export function limpieza(eq) {
  const ci = entrevistas(eq), r = { cerrar: [], cumplidas: [] }, h = hoy();
  for (const c of eq.filas('candidatos.xlsx')) { const e = t(c.Estatus), f = finGarantia(c), x = ci[t(c.ID)]; if (ACTIVAS.includes(e) && !viva(c) && !(x && x[0] >= h)) r.cerrar.push(c); else if (e === 'En garantia' && f && f <= h) r.cumplidas.push(c); }
  return r;
}
export function mensaje(eq, k, c, cita, v = {}) {
  const p = perfil(eq), i = deFecha(c['Fecha contratacion']), pr = t(c.Nombre).split(/\s+/)[0] || '', no = t(v.Notas).slice(0, 200);
  const x = { nombre: pr ? pr[0].toUpperCase() + pr.slice(1).toLowerCase() : '', yo: p.nombre || '[tu nombre]', empresa_mia: p.empresa || '[tu empresa]', vacante: t(v.Puesto) || t(c.Vacante) || 'la vacante', detalle: no ? no + ' ' : '', cuando: cita ? ` ${diaTexto(cita[0])} a las ${horaTexto(cita[1])}` : '', faltan: k === 'papeles' ? faltanPapeles(c).join(', ') : '', dias: i ? String(dias(i, hoy())) : 'varios' };
  return WHATS[k][1].replace(/\{(\w+)\}/g, (_, q) => x[q]).split(/\s+/).filter(Boolean).join(' ');
}
export const liga = (v, x) => tel(v) ? `https://wa.me/52${tel(v)}?text=${encodeURIComponent(x)}` : '';
// lo que cambia al mover de etapa: fechas, nota y garantia
export function cambio(c, etapa, campos = {}) {
  const h = fmt(hoy()), antes = t(c.Estatus), f = { ...campos };
  if (etapa && etapa !== antes) {
    f.Estatus = etapa;
    if (CONTRATO.includes(etapa) && !deFecha(c['Fecha contratacion'])) Object.assign(f, { 'Fecha contratacion': h, Apto: 'Si', 'Acudio entrevista': 'Si' });
    if (etapa === 'En garantia') { const k = Math.trunc(num(c['Dias garantia'], 30)); f['Dias garantia'] = String(k); f['Fecha fin garantia'] = fmt(mas(deFecha(f['Fecha contratacion'] || c['Fecha contratacion']), k)); }
    if (FUERA.includes(etapa)) f['Fecha rechazo'] = h;
    f.Notas = `${t(campos.Notas ?? c.Notas)}\n[${n.fmtHora(new Date())}] Etapa: ${antes} -> ${etapa}`.trim();
  }
  return { tabla: 'candidatos.xlsx', sid: c.SID, f };
}
export function citar(eq, c, dia, hora) {
  const marca = `Entrevista #${t(c.ID)}`, de = x => new RegExp(marca + '\\b').test(t(x.Notas)) && t(x.Estado) === 'Agendada';
  return [...eq.filas('citas.xlsx').filter(de).map(x => ({ tabla: 'citas.xlsx', sid: x.SID, f: { Estado: 'Cancelada' } })),
    { tabla: 'citas.xlsx', f: { Correo: t(c.Correo), Nombre: t(c.Nombre), Empresa: t(c.Empresa), Fecha: dia, Hora: hora, Duracion: '30', Notas: `${marca}: ${t(c.Vacante)}`, Estado: 'Agendada' } },
    cambio(c, ['Entrevista', 'Reagendado'].includes(t(c.Estatus)) ? 'Reagendado' : 'Entrevista', { 'Ultimo contacto': fmt(hoy()), 'Acudio entrevista': 'Pendiente' })];
}

// ---- vacantes
export function conversion(cs, p) { const f = cs.filter(c => !ACTIVAS.includes(t(c.Estatus)) && (p === undefined || simple(c.Vacante) === p)), k = f.filter(c => CONTRATO.includes(t(c.Estatus)) || deFecha(c['Fecha contratacion'])).length; return [f.length ? 100 * k / f.length : 0, f.length]; }
export function vacantes(eq) {
  const cs = eq.filas('candidatos.xlsx').map(c => ({ ...c, _v: simple(c.Vacante), _e: simple(c.Empresa) })), meta = d.metas(eq).cobertura, ab = eq.filas('vacantes.xlsx').filter(v => t(v.Estado) === 'Abierta'), sueltas = new Map();
  for (const c of cs) if (viva(c) && t(c.Vacante)) sueltas.set(c._v + '|' + c._e, c);
  for (const v of ab) sueltas.delete(simple(v.Puesto) + '|' + simple(v.Empresa));
  return [...ab, ...[...sueltas.values()].map(c => ({ Puesto: t(c.Vacante), Empresa: t(c.Empresa), Lugares: 1, Cubiertos: 0 }))].map(v => {
    const p = simple(v.Puesto), e = simple(v.Empresa), a = deFecha(v.Apertura), mios = cs.filter(c => c._v === p && c._e === e && (!a || !deFecha(c['Fecha contacto']) || deFecha(c['Fecha contacto']) >= mas(a, -7))), q = (...l) => mios.filter(c => l.includes(t(c.Estatus)) && (viva(c) || !ACTIVAS.includes(t(c.Estatus)))).length;
    let [conv, casos] = conversion(cs, p); if (casos < HISTORIA) [conv, casos] = conversion(cs);
    const proceso = mios.filter(viva).length, faltan = Math.max(0, Math.trunc(num(v.Lugares, 1)) - Math.trunc(num(v.Cubiertos))), hacen = conv && casos >= HISTORIA ? Math.ceil(faltan / (conv / 100) - 1e-9) : null, ds = a ? dias(a, hoy()) : null;
    const x = { v, puesto: t(v.Puesto), empresa: t(v.Empresa), faltan, dias: ds, proceso, contacto: q('Contacto'), entrevista: q('Entrevista', 'Reagendado'), contratados: q(...CONTRATO), total: mios.length, conv: red(conv, 1), hacen, buscar: hacen ? Math.max(0, hacen - proceso) : null, meta };
    x.color = ds !== null && ds > meta && faltan ? 'rojo' : faltan && (proceso === 0 || (x.buscar || 0) > 0) ? 'naranja' : 'verde';
    const pre = ds !== null && ds > meta ? `Lleva ${ds} días y tu meta es ${g(meta)}. ` : '';
    x.dice = !faltan ? 'Ya está cubierta. Ciérrala en Personal, Vacantes.' : pre + (!proceso ? 'No tiene candidatos en proceso. Empieza por los sugeridos.' : x.buscar === null ? 'Todavía no hay historial para calcular cuántos candidatos hacen falta.'
      : x.buscar ? `De cada 100 contactados contratas ${g(x.conv)}. Para ${faltan === 1 ? 'el lugar' : `los ${faltan} lugares`} que falta${faltan === 1 ? '' : 'n'} necesitas ${x.buscar} candidato${x.buscar === 1 ? '' : 's'} más.` : 'Tienes candidatos suficientes. Concéntrate en las entrevistas.');
    return x;
  }).sort((a, z) => ['rojo', 'naranja', 'verde'].indexOf(a.color) - ['rojo', 'naranja', 'verde'].indexOf(z.color) || (z.dias || 0) - (a.dias || 0) || menor(a.puesto, z.puesto));
}
export function sugeridos(eq, puesto, empresa = '', cuantos = 10) {
  const cs = eq.filas('candidatos.xlsx'), k = simple(puesto), pal = new Set(k.split(' ').filter(w => w.length > 3)), gente = new Map(), zonas = new Map(), v0 = new Date(1, 0, 1), f = c => deFecha(c['Fecha contacto']);
  for (const c of cs) {
    const p = tel(c.Telefono) || t(c.Correo).toLowerCase() || simple(c.Nombre); if (!gente.has(p)) gente.set(p, []); gente.get(p).push(c);
    if (simple(c.Vacante) === k && CONTRATO.includes(t(c.Estatus)) && t(c.Municipio)) { const z = t(c.Municipio).toLowerCase(); zonas.set(z, (zonas.get(z) || 0) + 1); }
  }
  const zona = [...zonas].sort((a, z) => z[1] - a[1]).map(x => x[0])[0] || '', r = [];
  for (let l of gente.values()) {
    l = [...l].sort((a, z) => (f(a) || v0) - (f(z) || v0)); const u = l.at(-1), est = l.map(c => t(c.Estatus));
    if (est.some(e => [...ACTIVAS, 'Contratado', 'En garantia'].includes(e)) || l.some(c => empresa && simple(c.Vacante) === k && simple(c.Empresa) === simple(empresa)) || !tel(u.Telefono)) continue;
    const mejor = Math.max(0, ...l.map(c => { const v = simple(c.Vacante); return v === k ? 50 : pal.size ? 30 * [...new Set(v.split(' '))].filter(w => pal.has(w)).length / pal.size : 0; })); if (!mejor) continue;
    const q = [mejor === 50 ? 'Ya buscó este puesto' : 'Buscó un puesto parecido']; let s = mejor;
    if (est.includes('Garantia cumplida')) { s += 20; q.push('cumplió su garantía'); }
    if (l.some(c => si(c['Acudio entrevista']))) { s += 10; q.push('sí llega a sus entrevistas'); }
    if (l.some(c => si(c.Apto))) { s += 10; q.push('salió apto'); }
    if (l.some(c => t(c.Apto).toLowerCase() === 'no')) s -= 35;
    if (est.at(-1) === 'Ya no respondio') s -= 10;
    if (zona && t(u.Municipio).toLowerCase() === zona) { s += 8; q.push(`vive en ${t(u.Municipio)}`); }
    const ds = dias(f(u) || new Date(2000, 0, 1), hoy()); s += ds <= 90 ? 12 : ds <= 365 ? 6 : 0; if (ds <= 90) q.push('hablaron hace poco');
    r.push({ c: u, puntos: red(Math.max(0, Math.min(100, s))), porque: q.join(', ') });
  }
  return r.sort((a, z) => z.puntos - a.puntos || menor(t(a.c.Nombre), t(z.c.Nombre))).slice(0, cuantos);
}
export function invitar(eq, c, puesto, empresa) {
  if (!empresa.trim()) throw new n.Aviso('Esa vacante no tiene empresa. Edítala primero.');
  const h = fmt(hoy()), f = Object.fromEntries(['Nombre', 'Edad', 'Municipio', 'Telefono', 'Correo', 'Estado civil', 'CV', 'Documentos', 'Reclutador'].filter(k => t(c[k])).map(k => [k, c[k]]));
  if (eq.filas('candidatos.xlsx').some(x => tel(x.Telefono) === tel(c.Telefono) && n.nor(x.Vacante) === n.nor(puesto) && n.nor(x.Empresa) === n.nor(empresa))) throw new n.Aviso('Ya está en esa vacante.');
  return [{ tabla: 'candidatos.xlsx', f: { ...f, Vacante: puesto, Empresa: empresa, 'Fecha contacto': h, 'Ultimo contacto': h, Estatus: 'Contacto', 'Acudio entrevista': 'Pendiente', Apto: 'Pendiente', 'Dias hasta resultado': 'Pendiente', Notas: `Invitado de nuevo. Antes: ${t(c.Vacante)}, ${t(c.Estatus)}` } }];
}
