// Tareas con porcentaje de avance. Repite datos/tareas.py; prueba_celular.py compara tarea por tarea.
import * as n from './nucleo.js';
import * as d from './datos.js';
import { simple, yo } from './legal.js';
import { gente, grupos, expandir } from './chat.js';
import { TAREAS } from './textos.js';
const { txt, num, deFecha, fmt, Aviso } = n;
export const TAR = 'tareas.xlsx', { MIDE, PRIORIDAD, PASOS_GRUPO } = TAREAS;
const lee = v => { try { const r = JSON.parse(txt(v) || '[]'); return Array.isArray(r) ? r : []; } catch { return []; } }, pct = (a, de) => de ? Math.max(0, Math.min(100, Math.trunc(100 * a / de))) : 0;
const dirige = eq => ['administrador', 'lider'].includes(n.rolDe(eq.lic));
export const puedeAsignar = eq => eq.puede('editar') && (eq.tiene('rrhh') || dirige(eq)), esMia = (eq, x) => simple(x.Nombre) === simple(yo(eq));
export const manda = (eq, x) => eq.puede('editar') && (simple(x.Quien) === simple(yo(eq)) || n.rolDe(eq.lic) === 'administrador');
export const pasos = x => lee(x.Pasos).filter(p => p && txt(p.t)).map(p => ({ t: txt(p.t), h: !!p.h }));

export function medir(eq, x) {
  const m = txt(x.Mide) || 'mano', liga = txt(x.Liga), meta = Math.trunc(num(x.Meta)), F = t => eq.filas(t);
  if (m === 'pasos') { const p = pasos(x); return pct(p.filter(q => q.h).length, p.length); }
  if (m === 'mano' || !MIDE[m] || !eq.tiene(MIDE[m][0])) return null;
  const suyo = c => q => simple(q[c]) === simple(x.Nombre), desde = (l, c, y = () => true) => { const a = deFecha(x.Inicio) || 0, z = deFecha(x.Terminada) || 9e15; return l.filter(q => { const f = deFecha(q[c]); return f && a <= f && f <= z && y(q); }).length; };
  if (m === 'vacante') { const v = F('vacantes.xlsx').find(q => txt(q.Clave) === liga); return !v ? null : txt(v.Estado) === 'Cubierta' ? 100 : pct(num(v.Cubiertos), num(v.Lugares, 1)); }
  if (m === 'candidatos') return pct(desde(F('candidatos.xlsx'), 'Fecha contacto', suyo('Reclutador')), meta);
  if (m === 'contratados') return pct(desde(F('candidatos.xlsx'), 'Fecha contratacion', suyo('Reclutador')), meta);
  if (m === 'curso') return txt(x.Persona) && F('capacitaciones.xlsx').some(q => txt(q.Persona) === txt(x.Persona) && simple(q.Curso) === simple(liga) && txt(q.Estado) === 'Completado') ? 100 : 0;
  if (m === 'grupo') { const g = F('onboarding_grupos.xlsx').find(q => txt(q.Clave) === liga); if (!g) return null; if (txt(g.Estado) === 'Cerrado') return 100; const l = F('onboarding_gente.xlsx').filter(q => txt(q.Grupo) === liga && txt(q.Estado) !== 'No terminó'), k = (lee(g.Pasos).length ? lee(g.Pasos) : PASOS_GRUPO).length; return pct(l.reduce((s, q) => s + (txt(q.Estado) === 'Graduado' ? k : Math.min(k, lee(q.Pasos).length)), 0), k * l.length); }
  if (m === 'cotizaciones') return pct(desde(F('cotizaciones.xlsx').filter(suyo('Quien')), 'Enviada'), meta);
  if (m === 'ventas') return pct(desde(F('cotizaciones.xlsx').filter(suyo('Quien')), 'Fecha', q => txt(q.Estado) === 'Aceptada'), meta);
  if (m === 'contactos') return pct(desde(F('crm.xlsx'), 'Fecha'), meta);
  if (m === 'factura') { const f = F('facturas.xlsx').find(q => txt(q.Folio) === liga); return !f ? null : ['Cobrada', 'Pagada'].includes(txt(f.Estado)) ? 100 : pct(num(f['Monto pagado']), num(f.Monto)); }
  if (m === 'contrato') { const f = [...F('legal_documentos.xlsx'), ...F('seguridad_documentos.xlsx')].find(q => txt(q.Clave) === liga); return !f ? null : { 'Por hacer': 10, 'En revisión': 40, 'Por firmar': 70 }[txt(f.Estado)] ?? 100; }
  return null;
}
export function opciones(eq, m) {
  const F = t => eq.filas(t), o = (l, k, t) => l.map(q => ({ v: txt(q[k]), t: t(q) }));
  if (m === 'vacante') return o(F('vacantes.xlsx').filter(q => txt(q.Estado) === 'Abierta'), 'Clave', q => `${txt(q.Puesto)}, ${txt(q.Empresa) || txt(q.Departamento)} (${Math.trunc(num(q.Cubiertos))} de ${Math.trunc(num(q.Lugares, 1))})`);
  if (m === 'curso') return o(F('cursos.xlsx').filter(q => txt(q.Activo) !== 'No'), 'Nombre', q => txt(q.Nombre));
  if (m === 'grupo') return o(F('onboarding_grupos.xlsx').filter(q => txt(q.Estado) !== 'Cerrado'), 'Clave', q => txt(q.Nombre));
  if (m === 'factura') return o(F('facturas.xlsx').filter(q => txt(q.Folio) && !['Cobrada', 'Pagada', 'Cancelada'].includes(txt(q.Estado))), 'Folio', q => `${txt(q.Folio)}, ${txt(q.Cliente)}, ${n.pesos(num(q.Monto))}`);
  if (m === 'contrato') return o(F('legal_documentos.xlsx').filter(q => ['Por hacer', 'En revisión', 'Por firmar'].includes(txt(q.Estado))), 'Clave', q => txt(q.Nombre));
  return [];
}
export function ver(eq, x, hoy = n.hoy()) {
  const est = txt(x.Estado), v = est === 'Abierta' ? medir(eq, x) : null, a = v === null ? Math.trunc(num(x.Avance)) : v, lim = deFecha(x.Limite), ini = deFecha(x.Inicio) || hoy, dias = lim ? n.dias(hoy, lim) : null; let luz, dice;
  if (est !== 'Abierta') [luz, dice] = est === 'Terminada' ? ['verde', `Terminada el ${txt(x.Terminada)}`] : ['', 'Cancelada'];
  else if (a >= 100) [luz, dice] = ['verde', 'Lista: falta darla por terminada'];
  else if (dias === null) [luz, dice] = ['azul', 'Sin fecha'];
  else if (dias < 0) [luz, dice] = ['rojo', `Se pasó por ${-dias} ${dias === -1 ? 'día' : 'días'}`];
  else { const e = lim > ini ? 100 * n.dias(ini, hoy) / Math.max(1, n.dias(ini, lim)) : 0; luz = dias <= 1 && a < 80 ? 'rojo' : a + 15 < e || dias <= 2 ? 'naranja' : 'azul'; dice = !dias ? 'Es para hoy' : `${dias === 1 ? 'Queda' : 'Quedan'} ${dias} ${dias === 1 ? 'día' : 'días'}` + (a + 15 < e ? '. Va atrasada' : ''); }
  return { ...x, avance: est === 'Terminada' ? 100 : a, sola: !['mano', 'pasos'].includes(txt(x.Mide) || 'mano'), medida: v !== null, luz, dice, dias, mia: esMia(eq, x) };
}
export function lista(eq, estado = 'Abierta', hoy = n.hoy()) {
  const o = { rojo: 0, naranja: 1, azul: 2, '': 3, verde: 4 };
  return eq.filas(TAR).filter(x => (!estado || txt(x.Estado) === estado) && (esMia(eq, x) || simple(x.Quien) === simple(yo(eq)) || eq.tiene('rrhh') || dirige(eq))).map(x => ver(eq, x, hoy))
    .sort((a, z) => o[a.luz] - o[z.luz] || (txt(a.Prioridad) !== 'Alta') - (txt(z.Prioridad) !== 'Alta') || (a.dias ?? 9999) - (z.dias ?? 9999) || txt(a.Titulo).toLowerCase().localeCompare(txt(z.Titulo).toLowerCase()));
}
export const porHacer = eq => lista(eq).filter(x => x.mia);
const toca = (eq, x) => { if (!eq.puede('editar')) throw new Aviso('Tu cuenta es solo de consulta.'); if (!x) throw new Aviso('Esa tarea ya no existe.'); if (!esMia(eq, x) && !manda(eq, x)) throw new Aviso('Esa tarea es de otra persona.'); if (txt(x.Estado) !== 'Abierta') throw new Aviso('Esa tarea ya está cerrada.'); };
export async function guardar(eq, r) {
  const para = [...new Set(expandir(eq, r.para).map(q => txt(q)).filter(Boolean))], m = r.mide || 'mano'; if (!txt(r.titulo)) throw new Aviso('Escribe qué hay que hacer.'); if (!para.length) throw new Aviso('Elige para quién es.');
  if (!puedeAsignar(eq) && para.some(q => simple(q) !== simple(yo(eq)))) throw new Aviso('A otras personas les asigna su líder, Recursos Humanos o el administrador. Puedes ponerte tareas a ti.');
  if (r.limite && deFecha(r.limite) < n.hoy()) throw new Aviso('La fecha en que se termina ya pasó.'); if (MIDE[m][2] && !r.liga) throw new Aviso(MIDE[m][2]); const meta = Math.trunc(num(r.meta)); if (MIDE[m][3] && !(meta >= 1 && meta <= 1e5)) throw new Aviso('Escribe cuántos son la meta, con número.');
  const ps = m === 'pasos' ? txt(r.pasos).split('\n').map(q => q.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 40).map(t => ({ t: t.slice(0, 160), h: false })) : []; if (m === 'pasos' && !ps.length) throw new Aviso('Escribe los pasos, uno en cada renglón.');
  const org = eq.tiene('rrhh') ? eq.filas('organigrama.xlsx').filter(q => !txt(q.Baja) && txt(q.Tipo) === 'Persona') : [], cs = para.map(q => { const p = org.find(y => simple(y.Nombre) === simple(q)); if (m === 'curso' && !p) throw new Aviso('Para medir un curso, la persona debe estar en el organigrama.'); return { tabla: TAR, f: { Clave: n.id(10), Titulo: txt(r.titulo).slice(0, 140), Detalle: txt(r.detalle).slice(0, 2000), Persona: p ? txt(p.Clave) : '', Nombre: p ? txt(p.Nombre) : q, Prioridad: r.prioridad || 'Normal', Inicio: fmt(n.hoy()), Limite: r.limite || '', Mide: m, Liga: r.liga || '', Meta: MIDE[m][3] ? meta : '', Pasos: ps.length ? JSON.stringify(ps) : '', Avance: 0, Estado: 'Abierta', Quien: yo(eq), Fecha: fmt(n.hoy()) } }; });
  await eq.aplicar(cs); return cs.map(c => c.f.Clave);
}
export async function avanzar(eq, x, v, c) { toca(eq, x); if ((txt(x.Mide) || 'mano') !== 'mano') throw new Aviso('El avance de esta tarea sale solo.'); await eq.cambiar(TAR, x.SID, { Avance: Math.max(0, Math.min(100, Math.trunc(num(v)))), Medido: fmt(n.hoy()), ...(c !== undefined ? { Comentario: c } : {}) }); }
export async function marcar(eq, x, i, si) { toca(eq, x); const p = pasos(x); if (!p[i]) throw new Aviso('Ese paso ya no existe.'); p[i].h = si; await eq.cambiar(TAR, x.SID, { Pasos: JSON.stringify(p), Avance: pct(p.filter(q => q.h).length, p.length), Medido: fmt(n.hoy()) }); }
export async function terminar(eq, x, c) { toca(eq, x); const a = ver(eq, x); if (a.sola && a.avance < 100 && !manda(eq, x)) throw new Aviso(`Va en ${a.avance}%. Se da por terminada al llegar a 100%, o la cierra quien te la asignó.`); await eq.cambiar(TAR, x.SID, { Estado: 'Terminada', Avance: a.sola ? a.avance : 100, Terminada: fmt(n.hoy()), Comentario: txt(c) || txt(x.Comentario) }); }

// ================================================================ pantallas
export function tareas(x) {
  const { h, etiqueta, vacio, formulario, elegir, confirmar, hecho } = x, eq = () => x.eq(), cima = () => x.pila().at(-1), una = s => eq().fila(TAR, s), F = def => (x.filtros().tareas ||= { f: def }).f;
  const barra = (v, c) => `<div class="bar"><i style="width:${v}%;background:var(--${c === 'verde' ? 'verde2' : c === 'azul' || !c ? 'cielo' : c})"></i></div>`;
  const fila = (q, quien) => `<button class="t" data-a="ir" data-v="tarea" data-s="${q.SID}"><div class="x"><b>${txt(q.Prioridad) === 'Alta' && txt(q.Estado) === 'Abierta' ? '❗ ' : ''}${h(q.Titulo)}</b>${etiqueta(`${q.avance}%`, q.luz)}</div><div class="s">${h([quien && `Para ${txt(q.Nombre)}`, q.dice].filter(Boolean).join(' · '))}</div>${barra(q.avance, q.luz)}</button>`;
  function vTareas() {
    const T = ['Mis tareas', 'Del equipo', 'Terminadas'], f = F(T[0]), l = f === T[2] ? lista(eq(), '').filter(q => txt(q.Estado) !== 'Abierta').sort((a, z) => (deFecha(z.Terminada) || 0) - (deFecha(a.Terminada) || 0)) : lista(eq()).filter(q => q.mia === (f === T[0]));
    return { t: 'Tareas', atras: 1, mas: eq().puede('editar') ? 'tareanueva' : '', c: `<div class="pe">${T.map(v => `<button class="${v === f ? 'si' : ''}" data-a="filtro" data-k="tareas" data-v="${v}">${v}</button>`).join('')}</div>` + (l.slice(0, 80).map(q => fila(q, f !== T[0])).join('') || (f === T[0] ? vacio('No tienes tareas pendientes.', 'Cuando alguien te asigne una sale aquí. Con + puedes crear otra.') : vacio('Nada por aquí todavía.'))) };
  }
  function vTarea({ s }) {
    const y = una(s); if (!y) return { t: 'Tarea', atras: 1, c: vacio('Esta tarea ya no existe.') }; const q = ver(eq(), y), ab = txt(q.Estado) === 'Abierta', m = txt(q.Mide) || 'mano', edita = eq().puede('editar') && (q.mia || manda(eq(), q));
    return { t: 'Tarea', atras: 1, c: `<div class="t"><h1>${h(q.Titulo)}</h1><p class="s" style="margin:6px 0">${h([`Para ${txt(q.Nombre)}`, txt(q.Quien) && `La puso ${txt(q.Quien)}`, txt(q.Limite) && `Para el ${txt(q.Limite)}`].filter(Boolean).join(' · '))}</p>${txt(q.Detalle) ? `<p style="white-space:pre-line;overflow-wrap:anywhere">${h(q.Detalle)}</p>` : ''}<p class="${q.luz}"><b>${q.avance}% · ${h(q.dice)}</b></p>${barra(q.avance, q.luz)}${txt(q.Comentario) ? `<p class="s">Nota: ${h(q.Comentario)}</p>` : ''}</div>`
      + (m === 'pasos' ? `<h2>Pasos</h2>${pasos(q).map((p, i) => `<button class="t" ${edita && ab ? `data-a="tareapaso" data-k="${i}"` : 'disabled'} aria-pressed="${p.h}">${p.h ? '✅' : '⬜'} ${h(p.t)}</button>`).join('')}` : q.sola ? `<p class="g p">Se mide sola: ${h(MIDE[m][1][0].toLowerCase() + MIDE[m][1].slice(1))}.${ab && !q.medida ? ` Es el último avance conocido${txt(q.Medido) ? `, del ${h(q.Medido)}` : ''}.` : ''}</p>` : '')
      + (edita && ab ? (m === 'mano' ? `<h2>¿Cuánto llevas?</h2><div class="fila">${[25, 50, 75].map(v => `<button class="b ${q.avance === v ? 'a' : ''}" data-a="tareaavance" data-v="${v}">${v}%</button>`).join('')}<button class="b" data-a="tareaotro">Otro</button></div>` : '') + (!q.sola || q.avance >= 100 || manda(eq(), q) ? '<button class="b v" data-a="tareafin">Terminar</button>' : '') : '') + (edita && !ab ? '<button class="b" data-a="tareaabre">Abrir otra vez</button>' : '') + (manda(eq(), q) && eq().puede('borrar') ? '<button class="b r" data-a="tareaborra">Borrar</button>' : '') };
  }
  const A = {
    tareanueva: async () => {
      const e = eq(), mide = await elegir('¿Cómo se mide el avance?', Object.entries(MIDE).filter(([, v]) => !v[0] || e.tiene(v[0])).map(([v, z]) => ({ v, t: z[1] }))); if (!mide) return; const ops = MIDE[mide][2] ? opciones(e, mide) : []; if (MIDE[mide][2] && !ops.length) throw new Aviso('Todavía no hay ninguna abierta para elegir.');
      const otros = puedeAsignar(e), ns = [...new Set([yo(e), ...(e.tiene('rrhh') ? d.nodos(e).filter(q => txt(q.Tipo) === 'Persona').map(q => txt(q.Nombre)).sort() : []), ...gente(e), ...(otros ? grupos(e, true).map(g => 'Todos en ' + g.n) : [])])];
      if (await formulario('Nueva tarea', [['titulo', '¿Qué hay que hacer?', 'text', [], 1], ['detalle', 'Detalles, si hacen falta', 'area'], ...(otros ? [['para', '¿Para quién?', 'lista', ns, 1]] : []), ['limite', '¿Para cuándo?', 'fecha'], ['prioridad', 'Prioridad', 'elige', PRIORIDAD], ...(ops.length ? [['liga', MIDE[mide][2], 'elige', ops, 1]] : []), ...(MIDE[mide][3] ? [['meta', '¿Cuántos son la meta?', 'num', [], 1]] : []), ...(mide === 'pasos' ? [['pasos', 'Pasos, uno en cada renglón', 'area', [], 1]] : [])],
        { para: yo(e), prioridad: PRIORIDAD[0], liga: ops.length ? ops[0].v : '' }, 'Asignar', async r => { await guardar(e, { ...r, para: [r.para || yo(e)], mide }); return 1; }, '<p class="g p">No pongas sueldos, sanciones ni enfermedades.</p>')) hecho('Tarea asignada');
    },
    tareapaso: async ({ k }) => { const y = una(cima().s); await marcar(eq(), y, +k, !pasos(y)[+k].h); hecho('Guardado'); },
    tareaavance: async ({ v }) => { await avanzar(eq(), una(cima().s), v); hecho('Guardado'); },
    tareaotro: async () => { const y = una(cima().s); if (await formulario('¿Cuánto llevas?', [['v', 'De 0 a 100', 'num', [], 1], ['c', 'Nota, si quieres', 'area']], { v: ver(eq(), y).avance, c: y.Comentario }, 'Guardar', async r => { await avanzar(eq(), y, r.v, r.c); return 1; })) hecho('Guardado'); },
    tareafin: async () => { const y = una(cima().s), q = ver(eq(), y); if (q.sola && q.avance < 100 && !await confirmar('¿Terminarla así?', `La app mide ${q.avance}%.`, 'Sí, terminar')) return; if (await formulario('Terminar', [['c', '¿Cómo quedó? Es opcional', 'area']], { c: y.Comentario }, 'Terminar', async r => { await terminar(eq(), y, r.c); return 1; })) hecho('Terminada'); },
    tareaabre: async () => { await eq().cambiar(TAR, cima().s, { Estado: 'Abierta', Terminada: '' }); hecho('Abierta otra vez'); },
    tareaborra: async () => { const s = cima().s; if (await confirmar('¿Borrar esta tarea?', 'Se quita para todos.', 'Sí, borrar', 1)) { await eq().borrar(TAR, s); history.back(); hecho('Borrada'); } },
  };
  return { A, V: { tareas: vTareas, tarea: vTarea }, pendientes: () => porHacer(eq()) };
}
