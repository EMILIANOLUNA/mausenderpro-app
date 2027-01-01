// Chat interno. Igual que datos/chat.py: lo del equipo a la vista, lo de un area con su llave y lo de dos personas solo para sus aparatos.
import * as n from './nucleo.js';
import * as b from './bodega.js';
import * as av from './avisos.js';
import { x25519, hmac, sha256 } from './libs.js';
import { simple, yo } from './legal.js';
import * as pm from './permisos.js';
import { CHAT } from './textos.js';
const { txt, Aviso, bytes, b64, d64, hex, deHex } = n;
export const T = 'datos/chat.json', LL = 'datos/chat_llaves.json', OR = 'datos/chat_grupos.json', TODOS = 'todos', LARGO = 2000;
export const AREAS = { ventas: 'Ventas', rrhh: 'Recursos Humanos', facturacion: 'Finanzas', almacen: 'Almacén', legal: 'Legal' };
const h16 = x => n.sha256hex(bytes(x)).slice(0, 16), sello = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 23); };
export const directa = (a, c) => 'd:' + h16([simple(a), simple(c)].sort().join('|')), marca = (conv, quien) => `v|${conv}|${h16('chat|' + simple(quien))}`;

const mia = async eq => hmac(sha256, await av.raiz(eq), bytes('chat|' + yo(eq))), deArea = (eq, a) => n.llaveAES(hmac(sha256, d64(eq.e.llaves[a]), bytes('chat|' + a)));
export async function presentar(eq) {
  if (!eq.puede('editar')) return; const k = hex(x25519.getPublicKey(await mia(eq))), x = eq.json(LL)[eq.cuenta.equipo];
  if (!x || x.k !== k || x.n !== yo(eq)) await eq.poner(LL, eq.cuenta.equipo, { n: yo(eq), k, f: sello() });
}
// quien ya no esta en la empresa («s|persona» en los grupos): no sale en la lista ni se le escribe
export const salio = (eq, q) => !!eq.json(OR)[`s|${h16('chat|' + simple(q))}`];
const aparatos = (eq, quien) => salio(eq, quien) ? [] : Object.entries(eq.json(LL)).filter(([, x]) => x && simple(x.n) === simple(quien) && /^[0-9a-f]{64}$/.test(x.k || ''));
export const gente = eq => { const r = {}; for (const x of Object.values(eq.json(LL))) if (x && x.n && simple(x.n) !== simple(yo(eq)) && !salio(eq, x.n)) r[simple(x.n)] ||= x.n; return Object.values(r).sort((a, z) => a.localeCompare(z)); };
// ---- grupos, areas propias, niveles y permisos
const MAXIMO = 60, es = (a, z) => simple(a) === simple(z), edita = eq => { if (!eq.puede('editar')) throw new Aviso('Tu cuenta es solo de consulta.'); };
export const dirige = eq => n.rolDe(eq.lic) === 'administrador';
export const grupos = (eq, todos = false) => Object.entries(eq.json(OR)).filter(([k, x]) => k.startsWith('g:') && x && x.n && (todos && dirige(eq) || (x.g || []).some(q => es(q, yo(eq))))).map(([id, x]) => ({ id, ...x })).sort((a, z) => (a.t !== 'area') - (z.t !== 'area') || a.n.localeCompare(z.n));
export const reglas = eq => { const x = eq.json(OR).reglas || {}; return { nivel: CHAT.NIVEL[x.nivel] ? x.nivel : 'libre', todos: CHAT.EN_TODOS[x.todos] ? x.todos : 'todos' }; };
const accesos = (eq, q) => pm.todos(eq).filter(d => es(d.nombre, q));
export function nivel(eq, q) { if (es(q, yo(eq))) return dirige(eq) ? 3 : n.rolDe(eq.lic) === 'lider' ? 2 : 1; const l = accesos(eq, q); return l.length ? Math.max(...l.map(d => ({ administrador: 3, lider: 2 })[d.rol] || 1)) : aparatos(eq, q).length ? 3 : 1; }
export const jefe = (eq, q) => es(q, yo(eq)) ? txt((eq.lic.permisos || {}).jefe) : accesos(eq, q).map(d => txt((d.permisos || {}).jefe)).find(Boolean) || '';
const cp = (de, para) => `p|${h16('chat|' + simple(de))}|${h16('chat|' + simple(para))}`;
export function freno(eq, para) {
  const r = reglas(eq).nivel, a = nivel(eq, yo(eq)), z = nivel(eq, para); if (r === 'libre' || z <= a || es(jefe(eq, yo(eq)), para) || r === 'direccion' && z < 3) return '';
  const p = eq.json(OR)[cp(yo(eq), para)] || {}; if (p.e === 's' || (eq._ch || []).some(m => m.t === directa(yo(eq), para) && !m.mio)) return '';
  const q = jefe(eq, yo(eq)) || 'el administrador'; return { p: `Ya pediste permiso. Falta que lo autorice ${q}.`, n: 'No se autorizó. Habla con tu jefe.' }[p.e] || `Está en un nivel más alto. Pide permiso y lo autoriza ${q}.`;
}
export const sePuedePedir = (eq, para) => !!freno(eq, para) && (eq.json(OR)[cp(yo(eq), para)] || {}).e !== 'p';
export async function pedir(eq, para, x) { edita(eq); if (!freno(eq, para)) throw new Aviso('Ya le puedes escribir.'); if (!txt(x).trim()) throw new Aviso('Di para qué necesitas escribirle.'); await eq.poner(OR, cp(yo(eq), para), { de: yo(eq), para, x: txt(x).trim().slice(0, 300), e: 'p', f: sello() }); }
export const permisos = eq => Object.entries(eq.json(OR)).filter(([k, x]) => k.startsWith('p|') && x && (dirige(eq) || es(jefe(eq, x.de), yo(eq)))).sort((a, z) => (a[1].e !== 'p') - (z[1].e !== 'p') || a[1].de.localeCompare(z[1].de));
export const porAutorizar = eq => permisos(eq).filter(([, x]) => x.e === 'p' && (es(jefe(eq, x.de), yo(eq)) || !jefe(eq, x.de) && dirige(eq)));
export async function autorizar(eq, k, si) { edita(eq); const x = permisos(eq).find(q => q[0] === k); if (!x) throw new Aviso('Eso lo autoriza su jefe directo o el administrador.'); if (si === null) await eq.quitar(OR, k); else await eq.poner(OR, k, { ...x[1], e: si ? 's' : 'n', quien: yo(eq), f: sello() }); }
export const mandaEn = (eq, x) => dirige(eq) || x.t === 'grupo' && es(x.de, yo(eq)) && eq.puede('editar');
export function posibles(eq) { const r = {}; for (const q of [yo(eq), ...gente(eq), ...pm.todos(eq).map(d => d.nombre), ...(eq.tiene('rrhh') ? eq.filas('organigrama.xlsx').filter(q => !txt(q.Baja) && txt(q.Tipo) === 'Persona').map(q => txt(q.Nombre)) : [])]) if (q) r[simple(q)] ||= q; return Object.values(r).sort((a, z) => a.localeCompare(z)); }
export async function guardarGrupo(eq, nombre, quienes, id = '') {
  edita(eq); const antes = id ? eq.json(OR)[id] : null, v = {}; if (id && !antes) throw new Aviso('Ese grupo ya no existe.'); if (antes && !mandaEn(eq, antes)) throw new Aviso('Lo cambia quien lo creó o el administrador.');
  nombre = txt(nombre).trim().replace(/\s+/g, ' ').slice(0, 60); if (!nombre) throw new Aviso('Ponle nombre.'); if (grupos(eq, true).some(x => es(x.n, nombre) && x.id !== id) || Object.values(AREAS).some(a => es(a, nombre)) && antes && antes.t === 'area') throw new Aviso('Ya hay uno con ese nombre.');
  const ajeno = antes && dirige(eq) && !es(antes.de, yo(eq)); for (const q of [...(ajeno || antes && antes.t === 'area' ? [] : [yo(eq)]), ...quienes].map(q => txt(q).trim().replace(/\s+/g, ' ')).filter(Boolean)) v[simple(q)] ||= q;
  const l = Object.values(v); if (l.length < (antes && antes.t === 'area' ? 1 : 2)) throw new Aviso('Elige al menos a una persona más.'); if (l.length > MAXIMO) throw new Aviso(`Caben ${MAXIMO} personas. Para algo más grande usa Todo el equipo.`);
  const ya = new Set((antes ? antes.g : []).map(simple)); for (const q of l) if (!ya.has(simple(q)) && !es(q, yo(eq)) && !dirige(eq)) { const no = freno(eq, q); if (no) throw new Aviso(`No puedes agregar a ${q}. ${no}`); }
  id ||= 'g:' + n.id(12); await eq.poner(OR, id, { n: nombre, t: antes ? antes.t : 'grupo', r: antes ? antes.r || '' : '', g: l, de: antes ? antes.de : yo(eq), f: sello() }); return id;
}
export async function quitarGrupo(eq, id) { if (!mandaEn(eq, eq.json(OR)[id] || {})) throw new Aviso('Lo quita quien lo creó o el administrador.'); await eq.quitar(OR, id); }
export async function salir(eq, id) { edita(eq); const x = eq.json(OR)[id]; if (!x || x.t === 'area') throw new Aviso('De un área te quita el administrador.'); await eq.poner(OR, id, { ...x, g: x.g.filter(q => !es(q, yo(eq))) }); }
export function expandir(eq, l) { const r = {}, por = Object.fromEntries(grupos(eq, true).map(x => [simple('Todos en ' + x.n), x.g])); for (const q of l) for (const y of por[simple(q)] || [q]) r[simple(y)] ||= y; return Object.values(r); }

const conocidos = eq => b.traer(eq.k('chat_conocidos'), {});
export const confirmar = async (eq, quien) => b.guardar(eq.k('chat_conocidos'), { ...await conocidos(eq), [simple(quien)]: aparatos(eq, quien).map(x => x[1].k) });
export async function aparatoNuevo(eq, quien) { const a = (await conocidos(eq))[simple(quien)]; return !!a && a.length > 0 && aparatos(eq, quien).some(x => !a.includes(x[1].k)); }

async function abrir(eq, x, k) {
  if (x.t === TODOS) return JSON.parse(n.texto(d64(x.c)));
  if (x.t.startsWith('a:')) return AREAS[x.t.slice(2)] && eq.tiene(x.t.slice(2)) ? JSON.parse(n.texto(await n.descifrar(await deArea(eq, x.t.slice(2)), d64(x.c), k))) : null;
  const v = (x.s || {})[eq.cuenta.equipo]; return v ? av.destapar(await mia(eq), d64(v), x.c, k) : null;
}
// Abrirlos tarda un instante: se hace al sincronizar y se guarda en eq._ch hasta que cambie la tabla
export const listo = eq => eq._ch && eq._chDe === eq.recs(T);
export async function cargar(eq) {
  const de = eq.recs(T), memo = eq._chMemo ||= new Map(), r = [];
  for (const [k, x] of Object.entries(eq.json(T))) {
    if (k.includes('|') || !x || !x.c || !x.t) continue; const i = k + x.c; let c = memo.get(i);
    if (c === undefined) { try { c = await abrir(eq, x, k); } catch { c = null; } memo.set(i, c); }
    if (c && c.de && c.x) r.push({ ...c, clave: k, f: x.f || '', t: x.t, mio: simple(c.de) === simple(yo(eq)) });
  }
  eq._ch = r.sort((a, z) => a.f < z.f || a.f === z.f && a.clave < z.clave ? -1 : 1); eq._chDe = de; return eq._ch;
}
const SECCIONES = [['Equipo', ['equipo']], ['Personas', ['persona']], ['Grupos', ['grupo']], ['Áreas', ['propia', 'area']]], SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export function secciones(eq, cs, busca = '') {
  const q = simple(busca); if (q) { const dicen = new Set((eq._ch || []).filter(m => simple(m.x).includes(q)).map(m => m.t)); cs = cs.filter(x => simple(x.nombre).includes(q) || dicen.has(x.id)); }
  return [['Sin leer', cs.filter(x => x.nuevos)], ...SECCIONES.map(([t, ts]) => [t, cs.filter(x => !x.nuevos && ts.includes(x.tipo))])].filter(x => x[1].length);
}
export function dia(f) { const d = new Date(+f.slice(0, 4), f.slice(5, 7) - 1, +f.slice(8, 10)), a = new Date(), k = Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - d) / 864e5); return k <= 0 ? 'Hoy' : k === 1 ? 'Ayer' : `${SEMANA[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`; }
export function conversaciones(eq) {
  const d = eq.json(T), por = {}; for (const m of eq._ch || []) (por[m.t] ||= []).push(m);
  const r = [{ id: TODOS, nombre: 'Todo el equipo', tipo: 'equipo' }, ...Object.entries(AREAS).filter(([a]) => eq.tiene(a)).map(([a, nombre]) => ({ id: 'a:' + a, nombre, tipo: 'area' })), ...grupos(eq).map(x => ({ id: x.id, nombre: x.n, tipo: x.t === 'area' ? 'propia' : 'grupo' }))], ns = Object.fromEntries(gente(eq).map(q => [directa(yo(eq), q), q]));
  for (const [c, l] of Object.entries(por)) if (c.startsWith('d:')) ns[c] ||= l.at(-1).mio ? l.at(-1).a : l.at(-1).de;
  r.push(...Object.entries(ns).filter(x => x[1]).map(([id, nombre]) => ({ id, nombre, tipo: 'persona' })));
  for (const x of r) { const l = por[x.id] || [], v = (d[marca(x.id, yo(eq))] || {}).f || ''; x.ultimo = l.at(-1) || null; x.nuevos = l.filter(m => !m.mio && m.f > v).length; }
  const o = { equipo: 0, area: 1, propia: 2, grupo: 3, persona: 4 }; return [...r.filter(x => x.ultimo).sort((a, z) => a.ultimo.f < z.ultimo.f ? 1 : -1), ...r.filter(x => !x.ultimo).sort((a, z) => o[a.tipo] - o[z.tipo] || a.nombre.localeCompare(z.nombre))];
}
export function mensajes(eq, conv, cuantos = 100) {
  const l = (eq._ch || []).filter(m => m.t === conv).slice(-cuantos); if (!conv.startsWith('d:') || !l.length) return l;
  const v = (eq.json(T)[marca(conv, l[0].mio ? l[0].a : l[0].de)] || {}).f || ''; return l.map(m => ({ ...m, visto: m.mio && m.f <= v }));
}
export const sinLeer = eq => conversaciones(eq).reduce((s, x) => s + x.nuevos, 0);
export async function mandar(eq, texto, conv = TODOS, para = '') {
  texto = txt(texto).trim(); if (!texto) throw new Aviso('Escribe un mensaje.'); if (texto.length > LARGO) throw new Aviso('El mensaje es muy largo. Lo más son 2,000 letras.');
  await presentar(eq); const clave = n.id(12), datos = { de: yo(eq), x: texto, ...(para ? { a: para } : {}) }; let c;
  if (para) {
    if (simple(para) === simple(yo(eq))) throw new Aviso('Elige a otra persona.');
    if (salio(eq, para)) throw new Aviso(`${para} ya no está en la empresa. Puedes leer lo que platicaron, no escribirle.`);
    const l = aparatos(eq, para); if (!l.length) throw new Aviso(`${para} todavía no abre esta versión de la app. En cuanto la abra le podrás escribir.`);
    if (freno(eq, para)) throw new Aviso(freno(eq, para));
    conv = directa(yo(eq), para); await confirmar(eq, para); c = await av.cerrar(datos, Object.fromEntries([...l, ...aparatos(eq, yo(eq))].map(([e, x]) => [e, deHex(x.k)])), clave);
  } else if (conv.startsWith('g:')) {
    const g = grupos(eq).find(x => x.id === conv); if (!g) throw new Aviso('Ya no estás en ese grupo.');
    c = await av.cerrar(datos, Object.fromEntries([...g.g, yo(eq)].flatMap(q => aparatos(eq, q)).map(([e, x]) => [e, deHex(x.k)])), clave);
  } else if (conv === TODOS && reglas(eq).todos === 'lideres' && nivel(eq, yo(eq)) < 2) throw new Aviso('En Todo el equipo solo escriben los líderes y dirección.');
  else if (conv.startsWith('a:')) { if (!AREAS[conv.slice(2)] || !eq.tiene(conv.slice(2))) throw new Aviso('Esa conversación es de otra área.'); c = { c: b64(await n.cifrar(await deArea(eq, conv.slice(2)), bytes(JSON.stringify(datos)), clave)) }; } else c = { c: b64(bytes(JSON.stringify(datos))) };
  await eq.poner(T, clave, { f: sello(), t: conv, ...c }); await cargar(eq); return clave;
}
export async function leer(eq, conv) {
  const u = (eq._ch || []).filter(m => m.t === conv && !m.mio).at(-1), k = marca(conv, yo(eq)); if (!u || !eq.puede('editar') || ((eq.json(T)[k] || {}).f || '') >= u.f) return false;
  await eq.poner(T, k, { f: u.f }); await cargar(eq); return true;
}
export async function borrar(eq, clave) { const m = (eq._ch || []).find(x => x.clave === clave); if (!m || !m.mio) throw new Aviso('Solo borra un mensaje quien lo escribió.'); await sinTexto(eq, [clave]); }
// Primero se vacia el contenido, para que no quede en ningun equipo; el renglon vacio lo quita la computadora al dia siguiente
async function sinTexto(eq, claves) { const d = eq.json(T); for (const k of claves) await eq.poner(T, k, { f: d[k].f, t: '', c: '', z: sello() }); await cargar(eq); return claves.length; }
export const conservada = (eq, conv) => !!eq.json(OR)['c|' + conv];
export async function conservar(eq, conv, si = true) { edita(eq); if (si) await eq.poner(OR, 'c|' + conv, { quien: yo(eq), f: sello() }); else await eq.quitar(OR, 'c|' + conv); }
export function noPuedeVaciar(eq, conv) { if (!eq.puede('borrar')) return 'Tu cuenta no puede borrar. Pídelo a tu administrador.'; const g = conv.startsWith('g:') ? eq.json(OR)[conv] : null; return conv.startsWith('d:') || dirige(eq) || g && mandaEn(eq, g) ? '' : 'Toda la conversación la borra quien creó el grupo o el administrador. Tú puedes borrar tus mensajes uno por uno.'; }
export async function vaciar(eq, conv) { const no = noPuedeVaciar(eq, conv); if (no) throw new Aviso(no); const r = await sinTexto(eq, Object.entries(eq.json(T)).filter(([k, x]) => !k.includes('|') && x && x.c && x.t === conv).map(x => x[0])); if (conservada(eq, conv)) await conservar(eq, conv, false); return r; }
export async function retirar(eq, nombre, modo = 'conservar') {
  if (!dirige(eq) && !eq.tiene('rrhh')) throw new Aviso('Lo hace el administrador o Recursos Humanos.'); edita(eq); if (es(nombre, yo(eq))) throw new Aviso('No te puedes quitar tú.'); if (modo === 'borrar' && !eq.puede('borrar')) throw new Aviso('Tu cuenta no puede borrar. Pídelo a tu administrador.');
  const ll = eq.json(LL), d = eq.json(T), con = new Set([yo(eq), ...Object.values(ll).filter(x => x && x.n).map(x => x.n)].filter(q => !es(q, nombre)).map(q => directa(nombre, q))), hay = Object.entries(d).filter(([k, x]) => !k.includes('|') && x && x.c); let n_ = 0;
  if (modo === 'borrar') { const suyos = new Set((eq._ch || []).filter(m => es(m.de, nombre)).map(m => m.clave)); n_ = await sinTexto(eq, hay.filter(([k, x]) => con.has(x.t) || suyos.has(k)).map(x => x[0])); for (const c of con) if (conservada(eq, c)) await conservar(eq, c, false); }
  else if (modo === 'conservar') for (const c of new Set(hay.map(x => x[1].t).filter(c => con.has(c)))) await conservar(eq, c);
  for (const [k, x] of Object.entries(eq.json(OR))) if (k.startsWith('g:') && x && (x.g || []).some(q => es(q, nombre))) await eq.poner(OR, k, { ...x, g: x.g.filter(q => !es(q, nombre)), r: es(x.r, nombre) ? '' : x.r || '', de: es(x.de, nombre) ? yo(eq) : x.de }); else if (k.startsWith('p|') && x && (es(x.de, nombre) || es(x.para, nombre))) await eq.quitar(OR, k);
  await eq.poner(OR, `s|${h16('chat|' + simple(nombre))}`, { n: modo === 'borrar' ? '' : nombre, quien: yo(eq), f: sello() }); for (const [k, x] of Object.entries(ll)) if (x && es(x.n, nombre)) await eq.quitar(LL, k); return n_;
}

let tono = null;
export function sonar() {
  try {
    tono ||= new (window.AudioContext || window.webkitAudioContext)(); tono.resume(); const t = tono.currentTime;
    for (const [hz, a] of [[880, 0], [1320, .12]]) { const o = tono.createOscillator(), g = tono.createGain(); o.frequency.value = hz; g.gain.setValueAtTime(.0001, t + a); g.gain.exponentialRampToValueAtTime(.25, t + a + .02); g.gain.exponentialRampToValueAtTime(.0001, t + a + .3); o.connect(g).connect(tono.destination); o.start(t + a); o.stop(t + a + .32); }
  } catch { /* sin sonido */ }
  try { navigator.vibrate && navigator.vibrate(80); } catch { /* no vibra */ }
}
// ================================================================ pantallas
export function chat(x) {
  const { h, etiqueta, vacio, formulario, elegir, confirmar: segura, hecho, pintar, programar, app, falla } = x, eq = () => x.eq(), cima = () => x.pila().at(-1), IC = { equipo: '👥', area: '🏷', propia: '🏷', grupo: '🔒', persona: '👤' }, borrador = {};
  let abriendo = false, reloj = 0, vueltas = 0; const lista = () => { if (listo(eq())) return true; if (!abriendo) { abriendo = true; cargar(eq()).catch(console.error).finally(() => { abriendo = false; pintar(); }); } return !!eq()._ch; };
  const cuando = f => f.slice(0, 10) === sello().slice(0, 10) ? f.slice(11, 16) : `${f.slice(8, 10)}/${f.slice(5, 7)} ${f.slice(11, 16)}`;
  let busca = ''; const buscador = () => `<input type="search" data-chatbusca placeholder="Buscar persona o mensaje" value="${h(busca)}" style="margin-bottom:8px">`, unaFila = q => `<button class="t per" data-a="ir" data-v="platica" data-k="${h(q.id)}" data-s="${h(q.tipo === 'persona' ? q.nombre : '')}"><span style="font-size:24px">${IC[q.tipo]}</span><div><div class="x"><b>${h(q.nombre)}</b>${etiqueta(q.nuevos ? `${q.nuevos} ${q.nuevos === 1 ? 'nuevo' : 'nuevos'}` : '', 'naranja')}</div><div class="s">${q.ultimo ? h(`${q.ultimo.mio ? 'Tú: ' : ''}${q.ultimo.x.slice(0, 60)}`) : { equipo: 'Lo lee todo el que usa la app', area: 'Solo quienes tienen esta área', propia: 'Solo la gente del área', grupo: 'Solo sus integrantes', persona: freno(eq(), q.nombre) ? 'Necesitas permiso' : 'Solo ustedes dos' }[q.tipo]}</div></div></button>`;
  const filas = () => secciones(eq(), conversaciones(eq()), busca).map(([t, l]) => `<h2${t === 'Sin leer' ? ' class="naranja"' : ''}>${t}</h2>` + l.map(unaFila).join('')).join('') || vacio('Nada con ese nombre o texto.');
  document.addEventListener('input', e => { if (e.target.matches('[data-chatbusca]')) { busca = e.target.value; const z = app.querySelector('#chl'); if (z) z.innerHTML = filas(); } });
  function vChat() {
    if (!lista()) return { t: 'Chat interno', atras: 1, c: vacio('Abriendo...') };
    const pa = porAutorizar(eq()); return { t: 'Chat interno', atras: 1, mas: eq().puede('editar') ? 'chatgrupo' : '', c: pa.map(([k, y]) => `<div class="t"><b class="naranja">${h(y.de)} quiere escribirle a ${h(y.para)}</b><div class="s">${h(y.x)}</div><div class="fila"><button class="b v" data-a="chatautoriza" data-k="${h(k)}" data-v="1">Autorizar</button><button class="b" data-a="chatautoriza" data-k="${h(k)}" data-v="">No</button></div></div>`).join('') + buscador() + `<div id="chl">${filas()}</div>`
      + '<p class="g p">Con + haces un grupo privado. Las personas salen cuando abren esta versión de la app una vez. Los mensajes tardan de unos segundos a un par de minutos y se borran solos a los 90 días.</p>' };
  }
  const globos = conv => { let de = '', d = ''; return mensajes(eq(), conv, 80).map(m => { let raya = ''; if (dia(m.f) !== d) { d = dia(m.f); de = ''; raya = `<p class="g p" style="text-align:center;margin:12px 0 4px"><b>${d}</b></p>`; } const nom = !m.mio && m.de !== de && !conv.startsWith('d:'); de = m.de; return raya + `<${m.mio ? 'button data-a="chatborrar" data-k="' + m.clave + '"' : 'div'} class="gl ${m.mio ? 'mio' : ''}">${nom ? `<b class="naranja">${h(m.de)}</b>` : ''}<span>${h(m.x)}</span><small>${m.f.slice(11, 16)}${m.visto ? ' · Visto' : ''}</small></${m.mio ? 'button' : 'div'}>`; }).join('') || vacio('Todavía no hay mensajes.', 'Escribe el primero.'); };
  function vPlatica({ k, s }) {
    if (!lista()) return { t: s || 'Chat', atras: 1, c: vacio('Abriendo...') };
    const q = conversaciones(eq()).find(y => y.id === k), nombre = q ? q.nombre : s; setTimeout(() => { abajo(); vigila(k); }, 0);
    return { t: nombre || 'Chat', atras: 1, der: (k.startsWith('g:') ? '<button class="ic" data-a="chatinfo" aria-label="Quiénes están">👥</button>' : '') + '<button class="ic" data-a="chatopciones" aria-label="Opciones">⋯</button>', c: `<p class="g p">${k === TODOS ? 'Lo lee todo el que usa la app.' : k.startsWith('a:') ? `Solo lo leen quienes tienen ${h(nombre)}.` : k.startsWith('g:') ? deGrupo(k) : 'Solo lo leen ustedes dos.'} No mandes contraseñas ni tarjetas.${conservada(eq(), k) ? ' <b class="verde">★ Se conserva.</b>' : ''}</p><div id="globos">${globos(k)}</div>` + (k.startsWith('d:') && nombre && freno(eq(), nombre) ? `<div class="t"><p>${h(freno(eq(), nombre))}</p>${eq().puede('editar') && sePuedePedir(eq(), nombre) ? '<button class="b a" data-a="chatpedir">Pedir permiso</button>' : ''}</div>` : eq().puede('editar') ? `<div class="escribe"><textarea data-escribe="${h(k)}" rows="1" maxlength="2000" placeholder="Escribe un mensaje" aria-label="Mensaje">${h(borrador[k] || '')}</textarea><button class="b v" data-a="chatmandar">Enviar</button></div>` : '<p class="g p">Tu cuenta es solo de consulta.</p>') };
  }
  const deGrupo = k => { const g = grupos(eq()).find(q => q.id === k); return g ? `Solo lo leen: ${h(g.g.slice(0, 8).join(', '))}${g.g.length > 8 ? ` y ${g.g.length - 8} más` : ''}.` : 'Ya no estás en este grupo.'; };
  const fichaGrupo = async (g = {}) => { const e = eq(), l = posibles(e).filter(q => !es(q, yo(e))), ya = (g.g || []).filter(q => !es(q, yo(e))), todos = [...new Set([...ya, ...l])]; return formulario(g.id ? 'Cambiar' : 'Grupo nuevo', [['n', 'Nombre', 'text', [], 1], ...todos.slice(0, 80).map((q, i) => ['g' + i, q, 'check'])], { n: g.n, ...Object.fromEntries(todos.map((q, i) => ['g' + i, ya.includes(q)])) }, 'Guardar', async r => { await guardarGrupo(e, r.n, [...(g.t === 'area' && g.g.some(q => es(q, yo(e))) ? [yo(e)] : []), ...todos.filter((_, i) => r['g' + i])], g.id); return 1; }, '<p class="g p">Solo lo leen quienes agregues, desde este momento.</p>'); };
  const abajo = () => scrollTo(0, document.body.scrollHeight);
  // mientras la platica esta abierta: revisa si llego algo sin tocar lo que se esta escribiendo, y pide lo nuevo cada 15 segundos
  function vigila(conv) {
    clearInterval(reloj); vueltas = 0; const ver = async () => {
      const c = cima(); if (!c || c.v !== 'platica' || c.k !== conv || !app.querySelector('#globos')) { clearInterval(reloj); return; }
      if (document.hidden) return; if (!listo(eq())) await cargar(eq()); const g = app.querySelector('#globos'), t = globos(conv); if (g && g.dataset.v !== t) { const fin = innerHeight + scrollY > document.body.scrollHeight - 120, antes = g.dataset.v; g.dataset.v = t; if (antes !== undefined) { g.innerHTML = t; if (fin) abajo(); } }
      if (await leer(eq(), conv)) programar(2500); else if (++vueltas % 5 === 0) programar(0);
    }; ver().catch(console.error); reloj = setInterval(() => ver().catch(console.error), 3000);
  }
  app.addEventListener('input', e => { const k = e.target.dataset.escribe; if (k) { borrador[k] = e.target.value; e.target.style.height = 'auto'; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px'; } });
  // suena y avisa una vez por cada tanda que llega; al abrir la app, lo de antes no suena
  let ultimo = null;
  function llego(l) {
    const m = (l || []).filter(x => !x.mio).at(-1), f = m ? m.f : '', c = cima(); if (ultimo !== null && f > ultimo && eq().cuenta.equipo === deQuien) { if (localStorage.getItem('chat_mudo') !== '1') sonar(); if (!c || !['platica', 'chat'].includes(c.v)) x.nota(`💬 ${m.de.split(' ')[0]}: ${m.x.slice(0, 60)}`); }
    deQuien = eq().cuenta.equipo; ultimo = ultimo === null || f > ultimo ? f : ultimo;
  }
  let deQuien = '';
  const A = {
    chatmandar: async () => {
      const { k, s } = cima(), c = app.querySelector('[data-escribe]'), t = c.value; if (!t.trim()) return;
      if (s && await aparatoNuevo(eq(), s) && !await segura('Es un aparato nuevo', `${s} empezó a usar el chat en otro aparato. Si tienes duda de que sea suyo, pregúntale por teléfono.`, 'Enviar')) return;
      await mandar(eq(), t, k, s || ''); borrador[k] = ''; c.value = ''; c.style.height = 'auto'; const g = app.querySelector('#globos'); g.innerHTML = g.dataset.v = globos(k); abajo(); programar(200);
    },
    chatgrupo: async () => { if (await fichaGrupo()) hecho('Grupo creado'); },
    chatautoriza: async ({ k, v }) => { await autorizar(eq(), k, !!v); hecho(v ? 'Autorizado' : 'No autorizado'); },
    chatpedir: async () => { const q = cima().s; if (await formulario(`Escribirle a ${q}`, [['x', '¿Para qué necesitas escribirle?', 'area', [], 1]], {}, 'Pedir permiso', async r => { await pedir(eq(), q, r.x); return 1; })) hecho('Permiso pedido'); },
    chatinfo: async () => {
      const e = eq(), k = cima().k, g = grupos(e).find(q => q.id === k); if (!g) return; const v = await elegir(g.n, [...(mandaEn(e, g) ? [{ v: 'c', t: 'Cambiar nombre o gente' }, { v: 'q', t: 'Quitarlo', s: 'Nadie podrá abrir esos mensajes' }] : []), ...(g.t === 'grupo' ? [{ v: 's', t: 'Salir del grupo' }] : []), { v: '', t: 'Quiénes están', s: g.g.join(', ') }]);
      if (v === 'c') { if (await fichaGrupo(g)) hecho('Guardado'); } else if (v === 'q' && await segura('¿Quitarlo?', 'Nadie podrá abrir esos mensajes.', 'Sí, quitar', 1)) { await quitarGrupo(e, k); history.back(); hecho('Quitado'); } else if (v === 's' && await segura('¿Salir del grupo?', 'Dejas de ver sus mensajes.', 'Salir', 1)) { await salir(e, k); history.back(); hecho('Listo'); }
    },
    chatopciones: async () => {
      const e = eq(), { k, s } = cima(), no = noPuedeVaciar(e, k), si = conservada(e, k), suena = localStorage.getItem('chat_mudo') !== '1';
      const v = await elegir('Opciones', [...(e.puede('editar') ? [{ v: 'c', t: si ? 'Dejar de conservar' : '★ Conservar', s: si ? 'Se borrará sola a los 90 días' : 'No se borra a los 90 días' }] : []), { v: 's', t: suena ? 'Quitar el sonido' : 'Poner sonido', s: 'Solo en este celular' }, ...(no ? [] : [{ v: 'b', t: 'Borrar toda la conversación', s: 'Para todos, en todos sus equipos' }]), ...(s && k.startsWith('d:') && !salio(e, s) && e.puede('editar') && (dirige(e) || e.tiene('rrhh')) ? [{ v: 'f', t: `${s} ya no está en la empresa`, s: 'Sale de la lista y de los grupos' }] : [])]);
      if (v === 'c') { await conservar(e, k, !si); hecho(si ? 'Se borrará a los 90 días' : 'Se conserva'); pintar(); } else if (v === 's') { localStorage.setItem('chat_mudo', suena ? '1' : ''); if (!suena) sonar(); hecho(suena ? 'Sin sonido' : 'Con sonido'); }
      else if (v === 'b' && await segura('¿Borrar toda la conversación?', 'Se quita para todos. No se puede recuperar. Los respaldos que ya hiciste guardan lo de ese día.', 'Sí, borrar', 1)) { await vaciar(e, k); hecho('Borrada'); pintar(); }
      else if (v === 'f') { const m = await elegir('¿Qué hacemos con lo que platicó?', [{ v: 'conservar', t: 'Conservarlo' }, { v: 'normal', t: 'Que se borre en 90 días' }, { v: 'borrar', t: 'Borrarlo todo' }]); if (m && (m !== 'borrar' || await segura('¿Borrar todo su chat?', `Lo que ${s} escribió y lo que le escribieron. No se puede recuperar.`, 'Sí, borrar', 1))) { await retirar(e, s, m); history.back(); hecho('Listo. Cancela también su acceso en tu computadora.'); } }
    },
    chatborrar: async ({ k }) => { if (!eq().puede('borrar')) return; if (await segura('¿Borrar este mensaje?', 'Se quita para todos y no se puede recuperar.', 'Borrar', 1)) { await borrar(eq(), k); hecho('Borrado'); } },
  };
  return { A, V: { chat: vChat, platica: vPlatica }, nuevo: () => eq()._ch ? sinLeer(eq()) + porAutorizar(eq()).length : 0, antes: async () => { try { await presentar(eq()); } catch (e) { if (!(e instanceof Aviso)) console.error(e); } }, despues: () => cargar(eq()).then(llego).catch(console.error) };
}
