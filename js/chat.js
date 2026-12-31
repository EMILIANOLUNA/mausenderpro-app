// Chat interno. Igual que datos/chat.py: lo del equipo a la vista, lo de un area con su llave y lo de dos personas solo para sus aparatos.
import * as n from './nucleo.js';
import * as b from './bodega.js';
import * as av from './avisos.js';
import { x25519, hmac, sha256 } from './libs.js';
import { simple, yo } from './legal.js';
const { txt, Aviso, bytes, b64, d64, hex, deHex } = n;
export const T = 'datos/chat.json', LL = 'datos/chat_llaves.json', TODOS = 'todos', LARGO = 2000;
export const AREAS = { ventas: 'Ventas', rrhh: 'Recursos Humanos', facturacion: 'Finanzas', almacen: 'Almacén', reloj: 'Reloj checador', legal: 'Legal' };
const h16 = x => n.sha256hex(bytes(x)).slice(0, 16), sello = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 23); };
export const directa = (a, c) => 'd:' + h16([simple(a), simple(c)].sort().join('|')), marca = (conv, quien) => `v|${conv}|${h16('chat|' + simple(quien))}`;

const mia = async eq => hmac(sha256, await av.raiz(eq), bytes('chat|' + yo(eq))), deArea = (eq, a) => n.llaveAES(hmac(sha256, d64(eq.e.llaves[a]), bytes('chat|' + a)));
export async function presentar(eq) {
  if (!eq.puede('editar')) return; const k = hex(x25519.getPublicKey(await mia(eq))), x = eq.json(LL)[eq.cuenta.equipo];
  if (!x || x.k !== k || x.n !== yo(eq)) await eq.poner(LL, eq.cuenta.equipo, { n: yo(eq), k, f: sello() });
}
const aparatos = (eq, quien) => Object.entries(eq.json(LL)).filter(([, x]) => x && simple(x.n) === simple(quien) && /^[0-9a-f]{64}$/.test(x.k || ''));
export const gente = eq => { const r = {}; for (const x of Object.values(eq.json(LL))) if (x && x.n && simple(x.n) !== simple(yo(eq))) r[simple(x.n)] ||= x.n; return Object.values(r).sort((a, z) => a.localeCompare(z)); };
const conocidos = eq => b.traer(eq.k('chat_conocidos'), {});
export const confirmar = async (eq, quien) => b.guardar(eq.k('chat_conocidos'), { ...await conocidos(eq), [simple(quien)]: aparatos(eq, quien).map(x => x[1].k) });
export async function aparatoNuevo(eq, quien) { const a = (await conocidos(eq))[simple(quien)]; return !!a && a.length > 0 && aparatos(eq, quien).some(x => !a.includes(x[1].k)); }

async function abrir(eq, x, k) {
  if (x.t === TODOS) return JSON.parse(n.texto(d64(x.c)));
  if (x.t.startsWith('a:')) return eq.tiene(x.t.slice(2)) ? JSON.parse(n.texto(await n.descifrar(await deArea(eq, x.t.slice(2)), d64(x.c), k))) : null;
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
export function conversaciones(eq) {
  const d = eq.json(T), por = {}; for (const m of eq._ch || []) (por[m.t] ||= []).push(m);
  const r = [{ id: TODOS, nombre: 'Todo el equipo', tipo: 'equipo' }, ...Object.entries(AREAS).filter(([a]) => eq.tiene(a)).map(([a, nombre]) => ({ id: 'a:' + a, nombre, tipo: 'area' }))], ns = Object.fromEntries(gente(eq).map(q => [directa(yo(eq), q), q]));
  for (const [c, l] of Object.entries(por)) if (c.startsWith('d:')) ns[c] ||= l.at(-1).mio ? l.at(-1).a : l.at(-1).de;
  r.push(...Object.entries(ns).filter(x => x[1]).map(([id, nombre]) => ({ id, nombre, tipo: 'persona' })));
  for (const x of r) { const l = por[x.id] || [], v = (d[marca(x.id, yo(eq))] || {}).f || ''; x.ultimo = l.at(-1) || null; x.nuevos = l.filter(m => !m.mio && m.f > v).length; }
  const o = { equipo: 0, area: 1, persona: 2 }; return [...r.filter(x => x.ultimo).sort((a, z) => a.ultimo.f < z.ultimo.f ? 1 : -1), ...r.filter(x => !x.ultimo).sort((a, z) => o[a.tipo] - o[z.tipo] || a.nombre.localeCompare(z.nombre))];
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
    const l = aparatos(eq, para); if (!l.length) throw new Aviso(`${para} todavía no abre esta versión de la app. En cuanto la abra le podrás escribir.`);
    conv = directa(yo(eq), para); await confirmar(eq, para); c = await av.cerrar(datos, Object.fromEntries([...l, ...aparatos(eq, yo(eq))].map(([e, x]) => [e, deHex(x.k)])), clave);
  } else if (conv.startsWith('a:')) { if (!eq.tiene(conv.slice(2))) throw new Aviso('Esa conversación es de otra área.'); c = { c: b64(await n.cifrar(await deArea(eq, conv.slice(2)), bytes(JSON.stringify(datos)), clave)) }; } else c = { c: b64(bytes(JSON.stringify(datos))) };
  await eq.poner(T, clave, { f: sello(), t: conv, ...c }); await cargar(eq); return clave;
}
export async function leer(eq, conv) {
  const u = (eq._ch || []).filter(m => m.t === conv && !m.mio).at(-1), k = marca(conv, yo(eq)); if (!u || !eq.puede('editar') || ((eq.json(T)[k] || {}).f || '') >= u.f) return false;
  await eq.poner(T, k, { f: u.f }); await cargar(eq); return true;
}
export async function borrar(eq, clave) { const m = (eq._ch || []).find(x => x.clave === clave); if (!m || !m.mio) throw new Aviso('Solo borra un mensaje quien lo escribió.'); await eq.quitar(T, clave); await cargar(eq); }

// ================================================================ pantallas
export function chat(x) {
  const { h, etiqueta, vacio, elegir, confirmar: segura, hecho, pintar, programar, app, falla } = x, eq = () => x.eq(), cima = () => x.pila().at(-1), IC = { equipo: '👥', area: '🏷', persona: '👤' }, borrador = {};
  let abriendo = false, reloj = 0, vueltas = 0; const lista = () => { if (listo(eq())) return true; if (!abriendo) { abriendo = true; cargar(eq()).catch(console.error).finally(() => { abriendo = false; pintar(); }); } return !!eq()._ch; };
  const cuando = f => f.slice(0, 10) === sello().slice(0, 10) ? f.slice(11, 16) : `${f.slice(8, 10)}/${f.slice(5, 7)} ${f.slice(11, 16)}`;
  function vChat() {
    if (!lista()) return { t: 'Chat interno', atras: 1, c: vacio('Abriendo...') };
    return { t: 'Chat interno', atras: 1, c: conversaciones(eq()).map(q => `<button class="t per" data-a="ir" data-v="platica" data-k="${h(q.id)}" data-s="${h(q.tipo === 'persona' ? q.nombre : '')}"><span style="font-size:24px">${IC[q.tipo]}</span><div><div class="x"><b>${h(q.nombre)}</b>${etiqueta(q.nuevos ? `${q.nuevos} ${q.nuevos === 1 ? 'nuevo' : 'nuevos'}` : '', 'naranja')}</div><div class="s">${q.ultimo ? h(`${q.ultimo.mio ? 'Tú: ' : ''}${q.ultimo.x.slice(0, 60)}`) : { equipo: 'Lo lee todo el que usa la app', area: 'Solo quienes tienen esta área', persona: 'Solo ustedes dos' }[q.tipo]}</div></div></button>`).join('')
      + '<p class="g p">Las personas salen cuando abren esta versión de la app una vez. Los mensajes tardan de unos segundos a un par de minutos y se borran solos a los 90 días.</p>' };
  }
  const globos = conv => { let de = ''; return mensajes(eq(), conv, 80).map(m => { const nom = !m.mio && m.de !== de && !conv.startsWith('d:'); de = m.de; return `<${m.mio ? 'button data-a="chatborrar" data-k="' + m.clave + '"' : 'div'} class="gl ${m.mio ? 'mio' : ''}">${nom ? `<b class="naranja">${h(m.de)}</b>` : ''}<span>${h(m.x)}</span><small>${cuando(m.f)}${m.visto ? ' · Visto' : ''}</small></${m.mio ? 'button' : 'div'}>`; }).join('') || vacio('Todavía no hay mensajes.', 'Escribe el primero.'); };
  function vPlatica({ k, s }) {
    if (!lista()) return { t: s || 'Chat', atras: 1, c: vacio('Abriendo...') };
    const q = conversaciones(eq()).find(y => y.id === k), nombre = q ? q.nombre : s; setTimeout(() => { abajo(); vigila(k); }, 0);
    return { t: nombre || 'Chat', atras: 1, c: `<p class="g p">${k === TODOS ? 'Lo lee todo el que usa la app.' : k.startsWith('a:') ? `Solo lo leen quienes tienen ${h(nombre)}.` : 'Solo lo leen ustedes dos.'} No mandes contraseñas ni tarjetas.</p><div id="globos">${globos(k)}</div>` + (eq().puede('editar') ? `<div class="escribe"><textarea data-escribe="${h(k)}" rows="1" maxlength="2000" placeholder="Escribe un mensaje" aria-label="Mensaje">${h(borrador[k] || '')}</textarea><button class="b v" data-a="chatmandar">Enviar</button></div>` : '<p class="g p">Tu cuenta es solo de consulta.</p>') };
  }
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
  const A = {
    chatmandar: async () => {
      const { k, s } = cima(), c = app.querySelector('[data-escribe]'), t = c.value; if (!t.trim()) return;
      if (s && await aparatoNuevo(eq(), s) && !await segura('Es un aparato nuevo', `${s} empezó a usar el chat en otro aparato. Si tienes duda de que sea suyo, pregúntale por teléfono.`, 'Enviar')) return;
      await mandar(eq(), t, k, s || ''); borrador[k] = ''; c.value = ''; c.style.height = 'auto'; const g = app.querySelector('#globos'); g.innerHTML = g.dataset.v = globos(k); abajo(); programar(200);
    },
    chatborrar: async ({ k }) => { if (!eq().puede('borrar')) return; if (await segura('¿Borrar este mensaje?', 'Se quita para todos. Si alguien ya lo leyó, no se le olvida.', 'Borrar', 1)) { await borrar(eq(), k); hecho('Borrado'); } },
  };
  return { A, V: { chat: vChat, platica: vPlatica }, nuevo: () => eq()._ch ? sinLeer(eq()) : 0, antes: async () => { try { await presentar(eq()); } catch (e) { if (!(e instanceof Aviso)) console.error(e); } }, despues: () => cargar(eq()).catch(console.error) };
}
