// Mis correos en el celular: lee lo que bajo la computadora, lo ordena y sugiere respuestas. Igual que datos/correo.py.
// El celular no entra a tu correo: contestar abre tu app de correo con el mensaje escrito.
import * as n from './nucleo.js';
import { hmac, sha256 } from './libs.js';
import { CORREO, RUIDO, RESPUESTAS } from './textos.js';
const { txt: t, num, deFecha, dias, hoy, p2 } = n;
const DIAS_B = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' '), FESTIVOS = ['1/1', '5/1', '9/16', '12/25'], ESPERA = 3;
const GRATIS = new Set(['gmail.com', 'hotmail.com', 'outlook.com', 'yahoo.com', 'yahoo.com.mx', 'live.com', 'live.com.mx', 'icloud.com', 'prodigy.net.mx', 'outlook.es', 'hotmail.es', 'msn.com', 'me.com']);
export const info = q => CORREO[q] || CORREO.otro;
export const plano = x => String(x ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const simple = x => plano(t(x)).replace(/[^a-z0-9ñ ]/g, ' ').split(/\s+/).filter(w => w && !['sa', 'cv', 'de', 's', 'a', 'c', 'v', 'rl', 'sapi', 'sc'].includes(w)).join(' ');
export const quien = eq => n.rolDe(eq.lic) === 'administrador' ? 'titular' : t(eq.lic.nombre);

const CITA = /^\s*(>.*|_{8,}|-{2,} ?(mensaje original|original message|mensaje reenviado|forwarded message).*|(el|on) .{6,140}(escribi[oó]|wrote):?\s*)$/im;
export const nuevoTexto = x => { const m = x.match(CITA), y = (m ? x.slice(0, m.index) : x).trim(); return y || x.trim(); };

// ---- cifrado propio de la bandeja
const llaves = new WeakMap(), abiertos = new WeakMap(), dia = x => new Date(x.getFullYear(), x.getMonth(), x.getDate());
async function llave(eq) {
  if (!llaves.has(eq)) {
    const as = n.areasDe(eq.lic), raiz = n.junta(...['ventas', 'rrhh', 'facturacion', 'general'].filter(a => eq.e.llaves[a] && (a === 'general' || as.includes(a))).map(a => n.d64(eq.e.llaves[a])));
    llaves.set(eq, await n.llaveAES(hmac(sha256, raiz, n.bytes('correo|' + quien(eq)))));
  }
  return llaves.get(eq);
}
export async function cargar(eq) {
  const k = await llave(eq), antes = abiertos.get(eq) || new Map(), r = new Map();
  for (const f of eq.filas('datos/correos.json')) {
    if (!f.v || typeof f.v !== 'string') continue;
    const y = antes.get(f.k);
    if (y && y.v === f.v) { r.set(f.k, y); continue; }
    try { r.set(f.k, { v: f.v, m: JSON.parse(n.texto(n.descomprimir(await n.descifrar(k, n.d64(f.v), f.k)))) }); } catch { /* es de otra persona del equipo */ }
  }
  abiertos.set(eq, r);
}
export const listo = eq => { const r = abiertos.get(eq); return !!r && eq.filas('datos/correos.json').every(f => !f.v || !r.has(f.k) || r.get(f.k).v === f.v) && r.n === eq.filas('datos/correos.json').length; };
export async function abrir(eq) { await cargar(eq); abiertos.get(eq).n = eq.filas('datos/correos.json').length; }
async function guardar(eq, cambios) {
  const k = await llave(eq);
  await eq.aplicar(await Promise.all(Object.entries(cambios).map(async ([i, m]) => ({ tabla: 'datos/correos.json', sid: eq.sidJson('datos/correos.json', i), f: { k: i, v: n.b64(await n.cifrar(k, n.comprimir(n.bytes(JSON.stringify(m))), i)) } }))));
  await abrir(eq);
}

// ---- conversaciones
const asunto = a => plano(a).replace(/^(\s*(re|rv|fw|fwd|respuesta|reenviado) ?: *)+/, '').trim();
export function conversaciones(eq, ahora = new Date()) {
  const g = new Map(), h = `${ahora.getFullYear()}-${p2(ahora.getMonth() + 1)}-${p2(ahora.getDate())}`;
  for (const [k, { m }] of abiertos.get(eq) || []) { const c = k.split('-')[0] + '\0' + m.c + '\0' + asunto(m.a); if (!g.has(c)) g.set(c, []); g.get(c).push({ ...m, k }); }
  return [...g.values()].map(l => {
    l.sort((a, z) => a.f < z.f ? -1 : a.f > z.f ? 1 : 0);
    const u = l.at(-1), en = l.filter(m => m.d === 'e'), e = en.at(-1), d = Math.floor((ahora - new Date(u.f)) / 864e5), p = u.p || '';
    const c = { id: u.k, correo: u.c, nombre: (en.findLast(m => m.n) || {}).n || u.n || u.c.split('@')[0], asunto: l[0].a || 'Sin asunto', mensajes: l, ultimo: u, f: u.f, dias: d, tipo: e ? e.ti : '', otros: e ? e.m || [] : [], urg: e ? info(e.ti).urg : 2 };
    c.estado = e && RUIDO.includes(e.ti) && u.d === 'e' ? 'ruido' : u.e === 'a' ? 'archivado' : p && p > h ? 'pospuesto' : u.d === 'e' ? (u.e === 'n' || p ? 'contestar' : 'espera') : !en.length && d > 21 ? 'archivado' : 'espera';
    c.recordar = c.estado === 'espera' && d >= ESPERA || !!p && c.estado === 'contestar' && u.d === 's';
    c.orden = c.urg * 10 + Math.min(d, 7) * 2;
    return c;
  }).sort((a, z) => a.f > z.f ? -1 : a.f < z.f ? 1 : 0);
}
export const porContestar = eq => conversaciones(eq).filter(c => c.estado === 'contestar').sort((a, z) => z.orden - a.orden);
export function marcar(eq, c, estado, posponer) {
  const { k, ...m } = c.ultimo;
  if (estado) { m.e = estado; delete m.p; m.v = 1; }
  if (posponer) m.p = `${posponer.getFullYear()}-${p2(posponer.getMonth() + 1)}-${p2(posponer.getDate())}`;
  return guardar(eq, { [k]: m });
}

// ---- lo que ya se sabe de esa persona
export function contexto(eq, correo, nombre = '') {
  correo = correo.toLowerCase(); const dom = correo.split('@').at(-1), igual = f => t(f.Correo).toLowerCase() === correo;
  const crm = eq.tiene('ventas') ? eq.filas('crm.xlsx').findLast(igual) : null, cl = eq.tiene('ventas') ? eq.filas('clientes.xlsx') : [], cand = eq.tiene('rrhh') ? eq.filas('candidatos.xlsx').findLast(igual) : null;
  const cliente = cl.find(c => igual(c) || t(c.Contactos).toLowerCase().includes(correo)) || (GRATIS.has(dom) ? null : cl.find(c => (t(c.Correo) + t(c.Contactos)).toLowerCase().includes('@' + dom)));
  const empresa = t((cliente || {}).Nombre) || t((crm || {}).Empresa) || t((cand || {}).Empresa), e = simple(empresa);
  if (!nombre || nombre.includes('@') || nombre.toLowerCase() === correo.split('@')[0]) nombre = t((crm || {}).Nombre) || t((cand || {}).Nombre);
  return { correo, nombre, empresa, crm, cliente, candidato: cand,
    facturas: e && !cand && eq.tiene('facturacion') ? eq.filas('facturas.xlsx').filter(f => simple(f.Cliente) === e && ['Enviada', 'Pendiente de cobro', 'Pago parcial'].includes(t(f.Estado))) : [],
    vacantes: e && !cand && eq.tiene('rrhh') ? eq.filas('vacantes.xlsx').filter(v => simple(v.Empresa) === e && t(v.Estado) === 'Abierta') : [],
    cita: eq.filas('citas.xlsx').filter(c => igual(c) && !['Cancelada', 'Realizada'].includes(t(c.Estado)) && deFecha(c.Fecha) >= hoy()).sort((a, z) => deFecha(a.Fecha) - deFecha(z.Fecha))[0] || null };
}

// ---- respuestas
const DE_MAU = { nombre: 'Mau', puesto: 'Director de Operaciones', empresa: 'Job Hunting', servicio: 'En Job Hunting ayudamos a empresas a encontrar talento para puestos operativos, técnicos y de liderazgo. Presentamos candidatos ya evaluados y con garantía, para que usted contrate en menos tiempo.' };
export function perfil(eq) {
  const d = eq.tiene('ventas') ? eq.json('datos/correo_perfil.json')[quien(eq)] : null;
  return { nombre: '', puesto: '', empresa: '', telefono: '', servicio: '', horas: '10:00, 12:00, 16:00', ...(eq.lic.maestra && !d && !eq.e.id ? DE_MAU : {}), ...(d || {}) };
}
export const diaTexto = x => { const d = dias(hoy(), dia(x)); return (d === 0 ? 'hoy ' : d === 1 ? 'mañana ' : 'el ') + `${DIAS_B[x.getDay()]} ${x.getDate()} de ${MESES[x.getMonth()]}`; };
export const horaTexto = h => { const [a, m] = h.split(':').map(Number); return `${a % 12 || 12}:${p2(m)} ${a < 12 ? 'am' : 'pm'}`; };
export function horarios(eq) {
  let hs = (perfil(eq).horas.match(/\b\d{1,2}:\d\d\b/g) || []).filter(h => +h.split(':')[0] < 24); if (!hs.length) hs = ['10:00', '16:00'];
  const oc = new Set(eq.filas('citas.xlsx').filter(c => t(c.Estado) !== 'Cancelada').map(c => t(c.Fecha) + '|' + t(c.Hora).slice(0, 5).padStart(5, '0'))), r = [];
  for (let i = 1; i < 22 && r.length < 2; i++) {
    const h0 = hoy(), d = new Date(h0.getFullYear(), h0.getMonth(), h0.getDate() + i);
    if ([0, 6].includes(d.getDay()) || FESTIVOS.includes(`${d.getMonth() + 1}/${d.getDate()}`)) continue;
    const h = (r.length ? [...hs].reverse() : hs).find(x => !oc.has(n.fmt(d) + '|' + x.padStart(5, '0'))); if (h) r.push([d, h.padStart(5, '0')]);
  }
  return r;
}
export function primer(x) { const p = (x || '').replace(/\b(lic|ing|dr|dra|arq|mtro|mtra|c\.?p|sr|sra)\b\.?/gi, ' ').replace(/"/g, '').split(/\s+/).filter(Boolean)[0] || ''; return /^\p{L}+$/u.test(p) ? p[0].toUpperCase() + p.slice(1).toLowerCase() : ''; }
const pesos2 = v => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function rellenar(eq, x, c) {
  const p = perfil(eq), cs = c.vacantes.length ? eq.filas('candidatos.xlsx') : [];
  const av = c.vacantes.slice(0, 5).map(v => { const m = cs.filter(y => simple(y.Vacante) === simple(v.Puesto) && simple(y.Empresa) === simple(v.Empresa)); return `- ${t(v.Puesto)}: ${m.length} candidatos contactados, ${m.filter(y => ['Entrevista', 'Reagendado'].includes(t(y.Estatus))).length} en entrevista, ${Math.trunc(num(v.Cubiertos))} de ${Math.trunc(num(v.Lugares, 1))} lugares cubiertos`; }).join('\n');
  const d = { nombre: primer(c.nombre), con_empresa: c.empresa ? ` para ${c.empresa}` : '', horarios: horarios(eq).map(([a, h]) => `${diaTexto(a)} a las ${horaTexto(h)}`).join(' o ') || '[pon un horario]', telefono: p.telefono || '[tu teléfono]', servicio: p.servicio || '[explica tu servicio]',
    facturas: c.facturas.slice(0, 10).map(f => `- Factura ${t(f.Folio) || 'sin folio'}: ${pesos2(num(f.Monto) - num(f['Monto pagado']))}, vence el ${t(f['Fecha vencimiento']) || 'sin fecha'}`).join('\n') || '[escribe las facturas pendientes]', avance: av || '[escribe el avance]', en_vacante: c.candidato && t(c.candidato.Vacante) ? ` en el puesto de ${t(c.candidato.Vacante)}` : '', cuando: '' };
  if (!d.nombre) x = x.replaceAll('Hola {nombre}:', 'Buen día:').replaceAll('Hola {nombre}', 'Buen día');
  return x.replace(/\{(\w+)\}/g, (a, k) => d[k] ?? a).trim() + '\n\nSaludos,';
}
// Tu app de correo no pone la imagen de la firma: desde el celular va escrita
export const conFirma = (eq, x) => { const p = perfil(eq), f = [p.nombre, [p.puesto, p.empresa].filter(Boolean).join(' | '), p.telefono].filter(Boolean).join('\n'); return f && x.trim().endsWith('Saludos,') ? `${x.trim()}\n${f}` : x; };
// Como quedo ese contacto. Lo mismo que correo.tipificar en la computadora
export const RESULTADOS = ['Cita agendada', 'Venta cerrada', 'Seguimiento pendiente', 'Sin respuesta', 'No interesado'];
export function tipificar(eq, c, resultado) {
  const y = contexto(eq, c.correo, c.nombre), h = n.fmt(hoy()), antes = t((y.crm || {}).Resultado), nota = `${h}: Tipificado como ${resultado} desde el celular`, r = []; let horas = '';
  for (let i = 1; i < c.mensajes.length; i++) if (c.mensajes[i - 1].d === 'e' && c.mensajes[i].d === 's') { horas = Math.round((new Date(c.mensajes[i].f) - new Date(c.mensajes[i - 1].f)) / 36e4) / 10; break; }
  r.push(y.crm ? { tabla: 'crm.xlsx', sid: y.crm.SID, f: { Resultado: resultado, Fecha: h, Notas: `${t(y.crm.Notas)} | ${nota}`.replace(/^ \| /, '').slice(-1500) } } : { tabla: 'crm.xlsx', f: { Correo: c.correo, Empresa: y.empresa, Nombre: y.nombre, Resultado: resultado, Fecha: h, Notas: nota, Manual: 'Sí' } });
  if (antes !== resultado) { const s = (c.mensajes.findLast(m => m.d === 's' && m.s) || {}).s || '', [ti, i] = s.split(':'), mia = eq.json('datos/respuestas_guardadas.json')[s], x = new Date(); r.push({ tabla: 'tipificaciones.xlsx', f: { Clave: n.id(12), Fecha: h, Hora: `${p2(x.getHours())}:${p2(x.getMinutes())}`, Correo: c.correo, Empresa: y.empresa, Antes: antes, Resultado: resultado, Pedia: c.tipo ? info(c.tipo).n : '', Respuesta: (mia || {}).n || ((RESPUESTAS[ti] || [])[+i] || [''])[0], Horas: horas, Origen: 'Celular' } }); }
  return eq.aplicar(r);
}
const PIDE_ALGO = /\b(sueldo|salario|(vacantes?|puestos?|perfil(es)?) (de|para)|\d+ (personas|vacantes|ayudantes|operadores|operarios|tecnicos|choferes|auxiliares|guardias|vendedores))\b/;
export function sugerencias(eq, c) {
  const x = contexto(eq, c.correo, c.nombre), mias = eq.json('datos/respuestas_guardadas.json'), r = [], us = k => (mias['@' + k] || {}).u || 0;
  const tipos = c.recordar && c.ultimo.d === 's' ? ['recordar'] : [RESPUESTAS[c.tipo] ? c.tipo : 'otro', ...c.otros.filter(y => RESPUESTAS[y])];
  tipos.forEach((ti, o) => {
    for (const [k, m] of Object.entries(mias)) if (m.x && m.t === ti) r.push({ k, n: m.n, x: rellenar(eq, m.x, x), p: 60 - o * 40 + (m.u || 0), porque: 'Es tuya' });
    RESPUESTAS[ti].forEach(([nom, y], i) => {
      const k = `${ti}:${i}`; let p = 40 - i * 5 - o * 40 + Math.min(us(k) * 3, 30), q = '';
      if (nom === 'Confirmar su horario') p = -99;                  // el dia que propuso lo reconoce la computadora
      if (nom === 'Avance de su vacante') x.vacantes.length ? (p += 25, q = 'Tiene una vacante abierta contigo') : p = -99;
      if (nom === 'Mandar estado de cuenta') x.facturas.length ? (p += 15, q = 'Tiene facturas pendientes') : p = -99;
      const ult = c.mensajes.filter(m => m.d === 'e').pop();
      if (['Mandar cotización general', 'Mandar propuesta'].includes(nom) && ult) { const es = !!x.vacantes.length || PIDE_ALGO.test(plano(ult.x)); if (es === (nom === 'Mandar propuesta')) { p += es ? 15 : 30; q = es ? 'Pide algo específico' : 'Lleva tu PDF de tarifas'; } }
      if (nom === 'Último intento' && c.mensajes.filter(m => m.d === 's').length >= 2) p += 10;
      if (p > -50) r.push({ k, n: nom, x: rellenar(eq, y, x), p, porque: q || (us(k) >= 3 ? 'La que más usas' : '') });
    });
  });
  return r.sort((a, z) => z.p - a.p).slice(0, 5);
}
export const falta = x => x.match(/\[[^\]\n]{3,60}\]/g) || [];
