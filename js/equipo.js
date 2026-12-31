// Pantallas de Avisos del equipo y del Reloj checador. app.js le presta sus piezas en x.
import * as n from './nucleo.js';
import * as b from './bodega.js';
import * as d from './datos.js';
import * as av from './avisos.js';
import * as rl from './reloj.js';
const { txt, fmt, hoy, p2, Aviso } = n;
const TONO = { 5: 'rojo', 4: 'naranja', 3: 'azul', 2: '' }, DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const hm = f => `${p2(f.getHours())}:${p2(f.getMinutes())}`;

export function equipo(x) {
  const { h, etiqueta, vacio, formulario, elegir, confirmar, nota, ir, pintar, hecho, falla, app } = x, eq = () => x.eq(), cima = () => x.pila().at(-1), edita = () => eq().puede('editar');

  // ---------------------------------------------------------------- avisos
  let abriendo = false;
  const listos = () => { if (av.listo(eq())) return true; if (!abriendo) { abriendo = true; av.cargar(eq()).catch(console.error).finally(() => { abriendo = false; pintar(); }); } return !!eq()._av; };
  const titulo = a => txt(a.titulo) || av.TIPOS[a.q].n + (a.persona ? `: ${a.persona}` : '');
  function vAvisos() {
    if (!listos()) return { t: 'Avisos del equipo', atras: 1, c: vacio('Abriendo los avisos...') };
    const l = av.lista(eq()), p = av.pendientes(eq()), otros = l.filter(a => !p.includes(a)).slice(0, 40);
    const fila = a => `<button class="t" data-a="ir" data-v="avisoequipo" data-k="${a.clave}"><div class="x"><b class="${TONO[av.TIPOS[a.q].urg]}">${h(titulo(a))}</b><span class="g p">${h(a.f.slice(8, 10) + '/' + a.f.slice(5, 7))}</span></div><div class="s">${h([a.mio ? 'Lo avisaste tú' : a.de, a.motivo, a.detalle].filter(Boolean).join(' · ').slice(0, 110))}</div></button>`;
    return { t: 'Avisos del equipo', atras: 1, mas: edita() ? 'avnuevo' : '', c: (edita() ? '<div class="fila"><button class="b a" data-a="avnuevo">Avisar algo</button></div>' : '') + (p.length ? '<h2>Por atender</h2>' + p.map(fila).join('') : vacio('No tienes avisos pendientes.', 'Aquí llega si alguien podría irse, si piden una baja, y los comunicados.')) + (otros.length ? '<h2>Anteriores</h2>' + otros.map(fila).join('') : '') };
  }
  function vAviso({ k }) {
    const a = av.lista(eq()).find(y => y.clave === k); if (!a) return { t: 'Aviso', atras: 1, c: vacio('Este aviso ya no está.') };
    if (a.nuevo) av.leer(eq(), a).catch(console.error);
    const dato = (t, v) => txt(v) ? `<div class="s">${t}: ${h(v)}</div>` : '';
    return { t: av.TIPOS[a.q].n, atras: 1, c: `<div class="t"><b class="${TONO[av.TIPOS[a.q].urg]}">${h(titulo(a))}</b><p style="margin:8px 0">${h(a.detalle)}</p>${dato('Motivo', a.motivo)}${dato('Fecha', a.fecha)}${dato('Avisó', `${a.mio ? 'Tú' : a.de}, ${a.f.slice(8, 10)}/${a.f.slice(5, 7)} a las ${a.f.slice(11, 16)}`)}</div>`
      + Object.entries(a.estados).map(([q, e]) => `<h2>${av.NOMBRE[q]}</h2><div class="t"><div class="x"><span>${h(av.TIPOS[a.q].pide[q] || '')}</span>${etiqueta(av.ESTADOS[e.e], { n: 'naranja', p: 'azul', a: 'verde', r: '' }[e.e])}</div>${e.por ? `<div class="s">${h(e.por)}${e.n ? ': ' + h(e.n) : ''}</div>` : ''}${a.tocan.includes(q) && edita() ? `<div class="fila"><button class="b" data-a="avestado" data-k="${q}" data-v="p">Lo estoy viendo</button><button class="b v" data-a="avestado" data-k="${q}" data-v="a">Ya quedó</button></div><button class="b" data-a="avestado" data-k="${q}" data-v="r">No procede</button>` : ''}</div>`).join('') };
  }
  const NUEVO = { riesgo: ['Alguien podría irse', 'Dice que busca otro trabajo, lo notas desanimado'], solicitud: ['Pedir una baja', 'Recursos Humanos decide y te contesta'], conducta: ['Falta o mala conducta', 'Para que Recursos Humanos la revise'], comunicado: ['Comunicado para todos', 'Un mensaje que ve todo el equipo'] };

  // ------------------------------------------------------------------ reloj
  let audio = null; const sonido = () => { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* sin sonido */ } };
  let quiosco = false, vivo = null;                     // quiosco: este aparato es un reloj. vivo: la pantalla abierta
  function vReloj() {
    const e = eq(), g = rl.gente(e), l = g.length ? rl.deHoy(e) : [], c = s => l.filter(y => y.estado === s).length, orden = ['No ha llegado', 'Trabajando', 'Ya salió', 'Por llegar', 'Descansa'], solo = !e.tiene('rrhh') && n.rolDe(e.lic) === 'colaborador';
    if (!g.length) return { t: 'Reloj checador', atras: 1, c: vacio('Todavía no hay nadie en el reloj.', 'En tu computadora: Reloj checador, crea un turno y agrega a tu gente. Después sincroniza aquí.') };
    return { t: 'Reloj checador', atras: 1, c: (edita() ? `<button class="b v" data-a="rlabrir">Usar este aparato como reloj</button><p class="g p" style="margin-top:8px">Déjalo fijo en la entrada y conectado a la corriente. Para salir se pide tu PIN.</p>` : '')
      + (solo ? '' : `<div class="kp">${[['Trabajando', c('Trabajando'), 'azul'], ['No han llegado', c('No ha llegado'), c('No ha llegado') ? 'naranja' : 'verde']].map(([t, v, k]) => `<div class="t ${k}"><span class="g p">${t}</span><big>${v}</big></div>`).join('')}</div>` + l.sort((p, q) => orden.indexOf(p.estado) - orden.indexOf(q.estado)).slice(0, 150).map(y => `<div class="t"><div class="x"><b>${h(y.x.Nombre)}</b>${etiqueta(y.estado, { 'Trabajando': 'azul', 'Ya salió': 'verde', 'No ha llegado': 'naranja' }[y.estado] || '')}</div>${y.m.length ? `<div class="s">Checó ${y.m.map(q => hm(q.f)).join(', ')}</div>` : ''}</div>`).join('') + '<p class="g p">Turnos, correcciones, horas extra y el registro para la autoridad se manejan en tu computadora.</p>') };
  }

  // La pantalla fija. Todo cabe sin desplazarse, en vertical u horizontal
  const TEC = '<div class="tec">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, 'Listo'].map(t => `<button class="${t === 'Listo' ? 'lis' : ''}" data-t="${t}"${t === '⌫' ? ' aria-label="Borrar"' : ''}>${t}</button>`).join('') + '</div>';
  async function abrirReloj() {
    const e = eq(), r = await rl.abrir(e), v = vivo = { modo: 'checar', x: null, num: '', pin: '', flujo: null, ocupado: false, vuelve: 0, cons: 0 };
    if (!e.json(rl.PUN)[r.id]) await rl.consolidar(e, 'Tableta').catch(console.error);
    app.innerHTML = `<div class="rl"><div class="rl1"><div class="g" id="rle">${h(rl.ajustes(e).empresa || e.e.nombre || '')}</div><div id="rlh"></div><div class="g" id="rld"></div><div class="rlv"><video playsinline muted autoplay></video><span class="p" id="rlc">Tu pase o credencial aquí</span></div></div><div class="rl2"><div id="rlt"></div><div class="fila"><button class="b" data-r="mios">Mis registros</button><button class="b" data-r="activar">Activar pase</button><button class="b" data-r="salir">Salir</button></div></div></div>`;
    const q = s => app.querySelector(s), tic = () => { if (vivo !== v) return; const a = new Date(); q('#rlh').textContent = hm(a); q('#rld').textContent = `${DIAS[a.getDay()]} ${a.getDate()} de ${MESES[a.getMonth()]} · ${p2(a.getSeconds())} s`; setTimeout(tic, 1000 - a % 1000); };
    const luego = s => { clearTimeout(v.vuelve); v.vuelve = setTimeout(() => vivo === v && inicio(), s * 1000); };
    const pedir = (t, s = '') => { q('#rlt').innerHTML = `<h1>${h(t)}</h1><div class="rln">${s === 'pin' ? '●'.repeat(v.pin.length) || '&nbsp;' : h(v.num) || '&nbsp;'}</div><p id="rlm" class="rojo"></p>${TEC}`; };
    const texto = () => v.x || v.fase === 'pin' ? pedir(v.x ? `Hola, ${txt(v.x.Nombre).split(' ')[0]}. Escribe tu PIN` : 'Escribe tu PIN', 'pin') : v.fase === 'codigo' ? (q('#rlt').innerHTML = `<h1>Muestra a la cámara el código de activación de tu teléfono</h1><p class="g">A unos 25 cm, de frente y sin reflejos. Si la pantalla brilla mucho, bájale el brillo.</p><p id="rlm" class="rojo"></p><button class="b" data-r="inicio">Cancelar</button>`) : pedir({ checar: 'Escribe tu número', mios: 'Mis registros: escribe tu número', activar: 'Activar pase: escribe tu número' }[v.modo]);
    const suena = bien => { try { const a = audio; if (!a) return; a.resume(); for (const [i, f] of (bien ? [880, 1320] : [240]).entries()) { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * .13; o.frequency.value = f; g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + (bien ? .16 : .4)); o.connect(g).connect(a.destination); o.start(t); o.stop(t + .5); } } catch { /* sin sonido */ } };
    const inicio = (modo = 'checar') => { clearTimeout(v.vuelve); Object.assign(v, { modo, x: null, num: '', pin: '', fase: 'numero', quien: null, medio: 'N' }); q('.rl').classList.remove('ver'); texto(); if (modo !== 'checar') luego(30); guarda(); };
    const mal = er => { if (!(er instanceof Aviso)) console.error(er); suena(false); const m = q('#rlm'); if (m) m.textContent = er instanceof Aviso ? er.message : 'Algo salió mal. Intenta otra vez.'; };
    const guarda = () => { clearTimeout(v.cons); v.cons = setTimeout(async () => { if (vivo === v && v.modo === 'checar' && !v.num) { try { if (await rl.consolidar(e)) x.programar(500); } catch (er) { console.error(er); } } }, 20000); };
    const grande = (t, s, p, c) => { suena(true); q('.rl').classList.remove('ver'); q('#rlt').innerHTML = `<div class="rlg ${c}"><big>${h(t)}</big><h1>${h(s)}</h1><p class="g">${h(p)}</p></div>`; luego(4); };
    const checa = async (y, medio) => { const c = await rl.checar(e, y, medio); grande(`${c.que} ${hm(c.hora)}`, txt(y.Nombre), c.tarde ? `Llegaste ${c.tarde} minutos después de tu hora.` : c.que === 'Entrada' ? 'Buen turno.' : 'Registrado. Hasta luego.', c.tarde ? 'naranja' : 'verde'); v.modo = 'checar'; v.num = ''; guarda(); };
    const mios = y => {
      const z = hoy(), ds = rl.dias(e, y, new Date(z.getFullYear(), z.getMonth(), z.getDate() - 14), z), so = e.filas(rl.SOL).filter(s => txt(s.Persona) === txt(y.Clave)).slice(-3); v.quien = y;
      q('#rlt').innerHTML = `<h1>${h(txt(y.Nombre))}</h1><div class="rll">${so.map(s => `<p class="naranja p">Pediste corregir el ${h(s.Fecha)}: ${h(txt(s.Estado).toLowerCase())}. ${h(s.Respuesta)}</p>`).join('')}${ds.map(k => `<div class="t"><b>${DIAS[k.dia.getDay()].slice(0, 3)} ${p2(k.dia.getDate())}/${p2(k.dia.getMonth() + 1)}</b> &nbsp; ${k.m.map(q_ => hm(q_.f)).join(', ')}</div>`).join('') || '<p class="g">Sin registros en 15 días.</p>'}</div><div class="fila"><button class="b a" data-r="corregir">Pedir corrección</button><button class="b" data-r="inicio">Listo</button></div>`; luego(45);
    };
    const listo = async () => {
      if (v.fase === 'numero') { if (!v.num) return; v.fase = 'pin'; texto(); luego(20); return; }
      const y = await rl.porPin(e, v.x ? v.x.Numero : v.num, v.pin);
      if (v.modo === 'mios') return mios(y); if (v.modo === 'activar') { v.quien = y; v.x = null; v.fase = 'codigo'; q('.rl').classList.add('ver'); texto(); luego(180); return; }
      await checa(y, v.x ? 'C' : 'N');
    };
    const solo = async f => { if (v.ocupado) return; v.ocupado = true; try { await f(); } catch (er) { mal(er); v.pin = ''; const c = q('.rln'); if (c && v.fase === 'pin') c.innerHTML = '&nbsp;'; } v.ocupado = false; };
    v.codigo = s => solo(async () => {
      if (v.modo === 'activar' && v.fase === 'codigo') { await rl.activarPase(e, v.quien, s); grande('Pase activado', txt(v.quien.Nombre), 'Desde ahora solo muestra tu teléfono.', 'verde'); x.programar(500); return; }
      if (v.fase === 'pin' || q('.rlg') || v.quien) return;
      const c = await rl.leerCodigo(e, s); if (c.que === 'alta') throw new Aviso('Ese es el código para activar. Toca Activar pase.');
      if (c.que === 'credencial') { v.x = c.x; v.fase = 'pin'; v.pin = ''; texto(); luego(20); return; }
      if (v.modo === 'mios') mios(c.x); else await checa(c.x, 'P');
    });
    app.firstChild.addEventListener('click', ev => { sonido();
      const t = ev.target.closest('[data-t]'), r_ = ev.target.closest('[data-r]');
      if (r_) { const a = r_.dataset.r; if (a === 'salir') return cerrar(true).then(() => x.bloquear()); if (a === 'corregir') return pideCorreccion(v.quien); return inicio(a === 'inicio' ? 'checar' : a); }
      if (!t || v.ocupado) return; const k = t.dataset.t, c = v.fase === 'pin' ? 'pin' : 'num';
      if (k === 'Listo') return solo(listo); v[c] = k === '⌫' ? v[c].slice(0, -1) : (v[c] + k).slice(0, 6); const o = q('.rln'); if (o) o.innerHTML = c === 'pin' ? '●'.repeat(v.pin.length) || '&nbsp;' : v.num || '&nbsp;';
    });
    async function pideCorreccion(y) { clearTimeout(v.vuelve); const ok = await formulario('¿Qué hay que corregir?', [['d', 'Día', 'fecha', [], 1], ['h', 'Hora correcta, si falta una checada'], ['q', 'Qué pasó', 'area', [], 1]], { d: fmt(hoy()) }, 'Enviar', f => rl.pedir(e, y, f.d, f.h, f.q).then(() => 1)); if (vivo !== v) return; if (ok) { grande('Solicitud enviada', txt(y.Nombre), 'La respuesta sale en Mis registros.', 'verde'); x.programar(500); } else inicio(); }
    inicio(); tic();
    try { v.luz = await navigator.wakeLock.request('screen'); } catch { /* sin permiso para dejar la pantalla prendida */ }
    try {
      v.flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1920 } }, audio: false });
      if (vivo !== v) { v.flujo.getTracks().forEach(t => t.stop()); return; }
      const vi = q('video'); vi.srcObject = v.flujo; await vi.play().catch(() => {}); let ult = '', cuando = 0, visto = 0;
      x.camara(vi, async s => { if (s === ult && Date.now() - cuando < 5000) return; ult = s; cuando = Date.now(); const c = q('.rlv'); c.classList.add('leyo'); setTimeout(() => c.classList.remove('leyo'), 700); await v.codigo(s); }, () => vivo === v, casi => { if (casi) visto = Date.now(); const c = q('#rlc'), t = Date.now() - visto < 1200 ? 'Ya lo veo. Muévelo despacio' : 'Tu pase o credencial aquí'; if (c && c.textContent !== t) c.textContent = t; });
    } catch { if (vivo === v) q('.rlv').innerHTML = '<span class="p">Sin cámara. Usa tu número y tu PIN.</span>'; }
  }
  async function cerrar(guardar) { const v = vivo; vivo = null; if (!v) return; clearTimeout(v.vuelve); clearTimeout(v.cons); if (v.flujo) v.flujo.getTracks().forEach(t => t.stop()); if (v.luz) v.luz.release().catch(() => {}); if (guardar) { try { await rl.consolidar(eq()); quiosco = false; await b.guardar(eq().k('quiosco'), false); } catch (e) { falla(e); } } }
  document.addEventListener('visibilitychange', async () => { if (!document.hidden && vivo && navigator.wakeLock) try { vivo.luz = await navigator.wakeLock.request('screen'); } catch { /* igual sigue */ } });

  const A = {
    avnuevo: async () => {
      const q = await elegir('¿Qué quieres avisar?', Object.entries(NUEVO).map(([v, [t, s]]) => ({ v, t, s }))); if (!q) return; const com = q === 'comunicado', ns = eq().tiene('rrhh') ? d.nodos(eq()).filter(y => txt(y.Tipo) === 'Persona').map(y => txt(y.Nombre)).sort() : []; let faltan = [];
      const cs = com ? [['titulo', 'Título'], ['detalle', 'Mensaje', 'area', [], 1]] : [['persona', '¿De quién se trata?', 'lista', ns, 1], ...(q === 'riesgo' ? [['motivo', 'Por qué', 'elige', ['Sueldo', 'Trato con su jefe', 'Horario', 'Transporte', 'Otra oferta', 'Familia', 'Otro']]] : []), ['detalle', 'Qué viste o qué pasó', 'area', [], q !== 'riesgo']];
      if (await formulario(NUEVO[q][0], cs, {}, 'Avisar', async r => { faltan = await av.reportar(eq(), q, r.persona, r.detalle, { titulo: r.titulo, motivo: r.motivo }); return 1; }, com ? '<p class="g p">Lo ve todo el equipo.</p>' : '<p class="g p">Va cerrado: solo lo abre el área que lo atiende.</p>')) { await av.cargar(eq()); hecho(faltan.length ? `Avisado. Falta que ${faltan.map(a => av.NOMBRE[a]).join(' y ')} abra esta versión.` : 'Avisado'); }
    },
    avestado: async ({ k, v }) => { const a = av.lista(eq()).find(y => y.clave === cima().k); let t = ''; if (v !== 'p') { const r = await formulario(v === 'a' ? 'Ya quedó' : 'No procede', [['t', 'Escribe qué se hizo. Lo lee quien avisó', 'area', [], v === 'r']], {}, 'Guardar', async y => y); if (!r) return; t = r.t; } await av.atender(eq(), a, k, v, t); await av.cargar(eq()); hecho('Guardado'); },
    rlabrir: async () => { sonido(); if (await confirmar('¿Usar este aparato como reloj?', 'La pantalla se queda fija para que tu gente cheque. Al salir te pide tu PIN.', 'Sí, abrir el reloj')) { quiosco = true; await b.guardar(eq().k('quiosco'), true); await abrirReloj(); } },
  };
  return {
    A, V: { avisosequipo: vAvisos, avisoequipo: vAviso, reloj: vReloj }, enReloj: () => !!vivo, kiosco: () => quiosco, pendientes: () => listos() ? av.pendientes(eq()).length : 0, primero: () => { const a = av.pendientes(eq())[0]; return a ? titulo(a) : ''; }, cerrar: () => { cerrar(false); }, leido: s => vivo && vivo.codigo(s),
    entrar: async () => { quiosco = await b.traer(eq().k('quiosco'), false); if (eq().puede('editar')) av.publicar(eq()).catch(console.error); if (quiosco && eq().tiene('reloj') && rl.gente(eq()).length) await abrirReloj(); },
    antes: async () => { if (eq().tiene('reloj') && !vivo && eq().puede('editar')) await rl.consolidar(eq()); },
  };
}
