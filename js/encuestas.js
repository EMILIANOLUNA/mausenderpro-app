// Encuestas de clima (anonimas) y de salida. Igual que datos/encuestas.py, que explica como se cuida el anonimato.
import * as n from './nucleo.js';
import * as b from './bodega.js';
import * as av from './avisos.js';
import { ENCUESTAS } from './textos.js';
import { red } from './reportes.js';
const { txt, num, deFecha, fmt, hoy, Aviso, p2, deHex } = n;
export const { CLIMA, SALIDA, ESCALA, HACER } = ENCUESTAS;
export const DEF = 'datos/encuestas.json', RESP = 'datos/encuestas_respuestas.json', QUIEN = 'datos/encuestas_quien.json';
export const MINIMO = 5; const JUNTAS = 5, DIAS_COLA = 3, SIN = 'Sin departamento';
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, menor = (a, z) => a < z ? -1 : a > z ? 1 : 0;
export const deIso = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const limpia = (x, l = 300) => txt(x).split(/\s+/).join(' ').slice(0, l), tipo = p => p.t || 'e';

export const todas = eq => Object.entries(eq.json(DEF)).filter(([, x]) => x && x.t === 'clima').map(([id, x]) => ({ ...x, id })).sort((a, z) => menor(z.de + z.id, a.de + a.id));
export const abierta = eq => { const h = iso(hoy()); return todas(eq).find(x => x.e === 'abierta' && x.de <= h && h <= x.a); };
const soloRh = eq => { if (!eq.tiene('rrhh')) throw new Aviso('Las encuestas las maneja Recursos Humanos.'); if (!eq.puede('editar')) throw new Aviso('Tu cuenta es solo de consulta.'); };

export async function crearClima(eq, nombre, hasta) {
  soloRh(eq); const z = deFecha(hasta), h = iso(hoy());
  if (!limpia(nombre)) throw new Aviso('Ponle nombre, por ejemplo Clima laboral 2027.');
  if (!z || iso(z) < h) throw new Aviso('Elige hasta qué día se contesta, de hoy en adelante.');
  if (todas(eq).some(x => x.e === 'abierta' && x.a >= h)) throw new Aviso('Ya hay una encuesta abierta. Ciérrala antes de empezar otra.');
  await av.publicar(eq); const k = 'c' + n.id(11);
  await eq.poner(DEF, k, { t: 'clima', n: limpia(nombre, 80), de: h, a: iso(z), e: 'abierta', p: CLIMA, quien: txt(eq.lic.nombre) || 'Titular' }); return k;
}
export async function cerrar(eq, id) { soloRh(eq); const x = eq.json(DEF)[id], h = iso(hoy()); await eq.poner(DEF, id, { ...x, e: 'cerrada', a: x.a < h ? x.a : h }); await soltar(eq); }
export async function pedirSalida(eq, persona) {
  soloRh(eq); const k = 's' + persona, x = eq.json(DEF)[k]; if (x && x.e === 'hecha') throw new Aviso('Esa persona ya la contestó.');
  await av.publicar(eq); if (!x) await eq.poner(DEF, k, { t: 'salida', x: persona, de: iso(hoy()), e: 'pendiente' }); return k;
}

export function para(eq, persona) {
  if (!eq.puede('editar') || !eq.json(av.PUB).rrhh) return null; const s = eq.json(DEF)['s' + persona], c = abierta(eq);
  if (s && s.e === 'pendiente') return { id: 's' + persona, tipo: 'salida', nombre: 'Encuesta de salida', preguntas: SALIDA };
  return c && !eq.json(QUIEN)[`${c.id}|${persona}`] ? { id: c.id, tipo: 'clima', nombre: c.n, preguntas: c.p } : null;
}
function revisa(ps, r) {
  const d = {}, no = () => { throw new Aviso('Esa respuesta no es válida.'); };
  for (const p of ps) {
    let v = r[p.k]; const q = tipo(p); if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
    if (q === 'e' || q === 'n') { v = +v; if (!Number.isInteger(v) || (q === 'e' ? v < 1 || v > 5 : v < 0 || v > 10)) no(); } else if (q === 'v') v = v.filter(x => p.o.includes(x)); else if (q === 'o') { if (!p.o.includes(v)) no(); } else v = txt(v).slice(0, 600);
    d[p.k] = v;
  }
  return d;
}
export async function contestar(eq, id, respuestas, persona = '', depto = '') {
  if (!eq.puede('editar')) throw new Aviso('Esta cuenta es solo de consulta.');
  const x = eq.json(DEF)[id], pub = eq.json(av.PUB).rrhh; if (!x) throw new Aviso('Esa encuesta ya no existe.'); if (!pub) throw new Aviso('Falta que Recursos Humanos abra esta versión de la app.');
  const ps = x.t === 'salida' ? SALIDA : x.p, r = revisa(ps, respuestas); if (Object.keys(r).length * 2 < ps.filter(p => tipo(p) !== 'x').length) throw new Aviso('Contesta al menos la mitad de las preguntas.');
  const k = n.hex(n.azar(8)), sella = async d => ({ ...await av.cerrar(d, { rrhh: deHex(pub) }, k), e: id });
  if (x.t === 'salida') { if (x.e === 'hecha') throw new Aviso('Esta encuesta ya se contestó.'); await eq.poner(RESP, k, await sella({ r, x: x.x, f: iso(hoy()) })); await eq.poner(DEF, id, { ...x, e: 'hecha' }); return; }
  if ((abierta(eq) || {}).id !== id) throw new Aviso('Esa encuesta ya se cerró.');
  if (persona) { if (eq.json(QUIEN)[`${id}|${persona}`]) throw new Aviso('Ya contestaste esta encuesta. Gracias.'); await eq.poner(QUIEN, `${id}|${persona}`, 1); }
  const c = await b.traer(eq.k('encuestas_cola'), {}); c[k] = { x: await sella({ r, d: limpia(depto, 80) }), d: iso(hoy()) };
  await b.guardar(eq.k('encuestas_cola'), Object.fromEntries(Object.entries(c).sort((p, q) => menor(p[0], q[0])))); await soltar(eq);
}
export async function soltar(eq) {
  const c = await b.traer(eq.k('encuestas_cola'), {}), ab = (abierta(eq) || {}).id, por = {}, sale = [], h = hoy(); for (const [k, v] of Object.entries(c)) (por[v.x.e] ||= []).push(k);
  for (const [e, l] of Object.entries(por)) if (e !== ab || l.length >= JUNTAS || l.some(k => (h - deIso(c[k].d)) / 864e5 >= DIAS_COLA - .1)) sale.push(...l);
  if (!sale.length) return 0;
  for (let i = sale.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [sale[i], sale[j]] = [sale[j], sale[i]]; }
  await eq.aplicar(sale.map(k => ({ tabla: RESP, nuevo: eq.sidJson(RESP, k), f: { k, v: c[k].x } }))); for (const k of sale) delete c[k]; await b.guardar(eq.k('encuestas_cola'), c); return sale.length;
}

// ---- resultados. Abrir las respuestas tarda: se hace antes y se guarda en eq._enc
export const listo = eq => !!eq._enc && eq._encDe === eq.recs(RESP);
export async function cargar(eq) {
  if (!eq.tiene('rrhh')) return; const de = eq.recs(RESP), memo = eq._encMemo ||= new Map(), r = [];
  for (const [k, x] of Object.entries(eq.json(RESP))) { let d = memo.get(k); if (!d) { d = await av.abrir(eq, x, k); if (!d) continue; memo.set(k, d); } r.push({ ...d, e: x.e }); }
  eq._enc = r; eq._encDe = de;
}
const pct = (a, z) => z ? red(100 * a / z, 1) : null, resp = (eq, k) => (eq._enc || []).filter(x => !k || x.e === k);
export const enps = l => l.length ? red(100 * (l.filter(x => x >= 9).length - l.filter(x => x <= 6).length) / l.length) + 0 : null;
export const color = v => v === null || v === undefined ? '' : v >= 75 ? 'verde' : v >= 60 ? 'naranja' : 'rojo';
const favor = (rs, ps) => { const l = rs.flatMap(x => ps.filter(p => p.k in x.r).map(p => x.r[p.k])); return pct(l.filter(v => v >= 4).length, l.length); };
const nums = rs => rs.filter(y => 'enps' in y.r).map(y => y.r.enps);
export function resultado(eq, id) {
  const x = eq.json(DEF)[id], rs = resp(eq, id), c = rs.length, quien = Object.keys(eq.json(QUIEN)).filter(q => q.startsWith(id + '|')).length;
  const r = { id, nombre: x.n, de: x.de, a: x.a, estado: (abierta(eq) || {}).id === id ? 'abierta' : 'cerrada', n: c, contestaron: Math.max(c, quien), gente: eq.filas('organigrama.xlsx').filter(p => !deFecha(p.Baja) && txt(p.Tipo) !== 'Vacante').length, faltan: Math.max(0, MINIMO - c) };
  if (c < MINIMO) return r;
  const ps = x.p.filter(p => tipo(p) === 'e'), temas = [...new Set(ps.map(p => p.d))], de = d => ps.filter(p => p.d === d), por = new Map(); for (const y of rs) { const d = y.d || SIN; por.set(d, [...(por.get(d) || []), y]); }
  const ver = new Map([...por].filter(([, l]) => l.length >= MINIMO)), fuera = () => c - [...ver.values()].reduce((s, l) => s + l.length, 0);
  while (ver.size && fuera() > 0 && fuera() < MINIMO) ver.delete([...ver].sort((p, q) => p[1].length - q[1].length || menor(p[0], q[0]))[0][0]);
  Object.assign(r, { general: favor(rs, ps), enps: enps(nums(rs)), temas: temas.map(d => [d, favor(rs, de(d))]), preguntas: ps.map(p => ({ d: p.d, q: p.q, favor: favor(rs, [p]), n: rs.filter(y => p.k in y.r).length, cuenta: [1, 2, 3, 4, 5].map(v => rs.filter(y => y.r[p.k] === v).length) })),
    deptos: [...ver].sort((p, q) => menor(p[0], q[0])).map(([d, l]) => [d, { n: l.length, general: favor(l, ps), enps: enps(nums(l)), temas: temas.map(q => favor(l, de(q))) }]), ocultos: fuera(), comentarios: x.p.filter(p => p.t === 'x').map(p => [p.q, rs.filter(y => p.k in y.r).map(y => y.r[p.k]).sort(menor)]) });
  const antes = todas(eq).find(y => y.id !== id && (y.de < x.de || y.de === x.de && y.id < id));
  if (antes) { const ra = resp(eq, antes.id), pa = antes.p.filter(p => tipo(p) === 'e'); if (ra.length >= MINIMO) r.antes = { nombre: antes.n, general: favor(ra, pa), temas: Object.fromEntries(temas.map(d => [d, favor(ra, pa.filter(p => p.d === d))])) }; }
  return r;
}
export const participacion = r => r.gente ? pct(r.contestaron, r.gente) : null;
export const consejos = r => (r.temas || []).filter(([, v]) => v !== null && v < 75).sort((a, z) => a[1] - z[1] || menor(a[0], z[0])).slice(0, 3).map(([d, v]) => [d, v, HACER[d] || '']);
export function salidas(eq, desde, hasta) {
  const gente = new Map(eq.filas('organigrama.xlsx').map(x => [txt(x.Clave), x]));
  return resp(eq).filter(y => 'x' in y).map(y => { const p = gente.get(y.x) || {}, f = deIso(y.f), i = deFecha(p.Ingreso), z = deFecha(p.Baja) || f; return { nombre: txt(p.Nombre) || 'Ya no está en Personal', puesto: txt(p.Puesto), departamento: txt(p.Departamento) || SIN, fecha: f, meses: i ? red(Math.round((z - i) / 864e5) / 30.4375, 1) : null, r: y.r }; }).filter(x => (!desde || x.fecha >= desde) && (!hasta || x.fecha <= hasta)).sort((a, z) => z.fecha - a.fecha || menor(z.nombre, a.nombre));
}
export function resumen(l) {
  const cuenta = v => { const m = new Map(); for (const x of v) m.set(x, (m.get(x) || 0) + 1); return [...m].sort((a, z) => z[1] - a[1] || menor(a[0], z[0])); }, ev = l.filter(x => x.r.evi).map(x => x.r.evi), vo = l.filter(x => x.r.vol).map(x => x.r.vol);
  return { n: l.length, motivos: cuenta(l.filter(x => x.r.mot).map(x => x.r.mot)), otros: cuenta(l.flatMap(x => x.r.otr || [])), deptos: cuenta(l.map(x => x.departamento)), evitables: pct(ev.filter(v => v !== 'No').length, ev.length), volverian: pct(vo.filter(v => v === 'Sí').length, vo.length), enps: enps(nums(l)), temas: SALIDA.filter(p => tipo(p) === 'e').map(p => [p.d, favor(l, [p])]) };
}

// ---- contestar: una pregunta a la vez, a pantalla completa. Devuelve las respuestas o null si la dejo
export function preguntar(enc, h, tocar = () => {}) {
  return new Promise(si => {
    const e = document.createElement('div'), ps = enc.preguntas, r = {}; let i = -1; e.className = 'enc'; document.body.append(e);
    const fin = v => { clearTimeout(e._t); e.remove(); si(v); }, guarda = () => { const a = e.querySelector('textarea'); if (a) r[ps[i].k] = a.value.trim(); };
    const ver = () => {
      tocar(); clearTimeout(e._t); e._t = setTimeout(() => fin(null), 9e4);
      if (i < 0) { e.innerHTML = `<div><h1>${h(enc.nombre)}</h1><p class="g">${ps.length} preguntas, unos ${Math.max(1, Math.round(ps.length / 9))} minutos.</p><p>${enc.tipo === 'examen' ? `Lleva tu nombre. Para aprobar necesitas ${enc.minimo} de 100 y te ${enc.quedan === 1 ? 'queda 1 intento' : `quedan ${enc.quedan} intentos`}. Si sales antes de terminar, no se gasta.` : enc.tipo === 'clima' ? 'Es anónima: tu nombre no se guarda con tus respuestas. Los resultados se ven por grupo, nunca de una sola persona. No escribas nombres en los comentarios.' : 'Lleva tu nombre y solo la lee Recursos Humanos. Nos ayuda a mejorar. Puedes saltar lo que no quieras contestar.'}</p><button class="b v" data-e="sig">Empezar</button><button class="b" data-e="no">Ahora no</button></div>`; return; }
      const p = ps[i], q = tipo(p), ya = r[p.k];
      e.innerHTML = `<div><div class="bar"><i style="width:${100 * i / ps.length}%"></i></div><p class="g p">${i + 1} de ${ps.length}</p><h1>${h(p.q)}</h1>` + (q === 'e' ? `<div class="e5">${ESCALA.map((t, j) => `<button class="c${j + 1}" data-v="${j + 1}">${t}</button>`).join('')}</div>` : q === 'n' ? `<div class="e11">${Array.from({ length: 11 }, (_, j) => `<button class="c${j <= 6 ? 1 : j <= 8 ? 3 : 5}" data-v="${j}">${j}</button>`).join('')}</div><p class="g p">0 es nada y 10 es muchísimo</p>` : q === 'x' ? `<textarea rows="4" maxlength="600">${h(ya || '')}</textarea>` : `<div class="eo">${p.o.map(o => `<button class="${(ya || []).includes(o) && q === 'v' ? 'si' : ''}" data-v="${h(o)}">${h(o)}</button>`).join('')}</div>`)
        + `<div class="fila">${i ? '<button class="b" data-e="atr">Regresar</button>' : ''}<button class="b ${'vx'.includes(q) ? 'v' : ''}" data-e="${'vx'.includes(q) ? 'sig' : 'sal'}">${'vx'.includes(q) ? i === ps.length - 1 ? 'Terminar' : 'Siguiente' : 'Saltar'}</button></div><button class="b n" data-e="no">Salir sin guardar</button></div>`;
    };
    const sig = () => { if (i === ps.length - 1) fin(r); else { i++; ver(); } };
    e.addEventListener('input', () => { tocar(); clearTimeout(e._t); e._t = setTimeout(() => fin(null), 9e4); });
    e.addEventListener('click', ev => {
      ev.stopPropagation(); const v = ev.target.closest('[data-v]'), a = ev.target.closest('[data-e]');
      if (v) { const p = ps[i], q = tipo(p), x = p.o ? p.o[[...v.parentNode.children].indexOf(v)] : +v.dataset.v; if (q === 'v') { const l = r[p.k] || []; r[p.k] = l.includes(x) ? l.filter(y => y !== x) : [...l, x]; ver(); } else { r[p.k] = x; sig(); } }
      else if (a) { guarda(); const o = a.dataset.e; if (o === 'no') fin(null); else if (o === 'atr') { i--; ver(); } else { if (o === 'sal') delete r[ps[i].k]; sig(); } }
    });
    ver();
  });
}
