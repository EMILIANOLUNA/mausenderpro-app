// Pantallas de Mis correos, Reclutamiento de hoy, Por vacante, Inteligencia e indicadores explicados. app.js le presta sus piezas en x.
import * as n from './nucleo.js';
import * as d from './datos.js';
import * as rp from './reportes.js';
import * as co from './correo.js';
import * as re_ from './reclutar.js';
import * as ia from './inteligencia.js';
import * as ay from './ayuda.js';
import * as au from './ausencias.js';
import { RH } from './textos.js';
const { txt, num, fmt, hoy, Aviso } = n;
const TONO = { 5: 'rojo', 4: 'naranja', 3: 'azul', 2: '', 1: '' };

export function nuevos(x) {
  const { h, etiqueta, vacio, formulario, elegir, confirmar, ir, pintar, hecho, abrir } = x, eq = () => x.eq(), fil = (k, v) => x.filtros()[k] ||= v, cima = () => x.pila().at(-1), edita = () => eq().puede('editar');
  const chips = (k, ops, si) => `<div class="pe">${ops.map(([v, t]) => `<button class="${v === si ? 'si' : ''}" data-a="filtro" data-k="${k}" data-v="${h(v)}">${h(t)}</button>`).join('')}</div>`;
  const kp = l => `<div class="kp">${l.map(([t, v, s, c]) => `<div class="t ${c || ''}"><span class="g p">${h(t)}</span><big>${h(v)}</big><span class="g p">${h(s)}</span></div>`).join('')}</div>`;
  const hace = f => { const k = n.dias(new Date(new Date(f).toDateString()), hoy()); return k <= 0 ? f.slice(11, 16) : k === 1 ? 'ayer' : `hace ${k} días`; };
  // descifrar la bandeja tarda un instante: se hace una vez por sincronizacion y despues se pinta
  let abriendo = false;
  const listos = () => { if (!eq().tiene('ventas') || co.listo(eq())) return true; if (!abriendo) { abriendo = true; co.abrir(eq()).finally(() => { abriendo = false; pintar(); }); } return false; };

  // ---- mis correos
  const MENU = [['contestar', 'Por contestar'], ['recordar', 'Sin respuesta'], ['pospuesto', 'Pospuestos'], ['', 'Todos']];
  function vBandeja() {
    if (!listos()) return { t: 'Mis correos', atras: 1, c: vacio('Abriendo tu bandeja...') };
    const f = fil('buzon', { f: 'contestar', n: 30 }), todas = co.conversaciones(eq()), de = v => v === 'contestar' ? co.porContestar(eq()) : v === 'recordar' ? todas.filter(c => c.estado === 'espera' && c.recordar) : v ? todas.filter(c => c.estado === v) : todas.filter(c => c.estado !== 'ruido'), l = de(f.f);
    const fila = c => `<button class="t" data-a="ir" data-v="conversacion" data-k="${h(c.id)}"><div class="x"><b>${h(c.nombre)}</b><span class="g p">${hace(c.f)}</span></div><div class="${TONO[c.urg]}"><b>${h(c.recordar && c.estado !== 'contestar' ? 'Hay que recordarle' : c.tipo ? co.info(c.tipo).n : 'Esperas respuesta')}</b></div><div class="s">${h(c.asunto)}</div></button>`;
    return { t: 'Mis correos', atras: 1, c: chips('buzon', MENU.map(([v, t]) => [v, v && de(v).length ? `${t} (${de(v).length})` : t]), f.f) + (l.slice(0, f.n).map(fila).join('') || (todas.length ? vacio('Nada aquí.') : vacio('Todavía no hay correos.', 'Los baja tu computadora: abre Mis correos allá y toca Revisar ahora. Después sincroniza.'))) + (l.length > f.n ? '<button class="b" data-a="masfilas" data-k="buzon">Ver más</button>' : '') + '<p class="g p">Tu computadora baja los correos y aquí los ves al sincronizar. Van cifrados y solo tú los abres.</p>' };
  }
  const conv = k => co.conversaciones(eq()).find(c => c.id === k || c.mensajes.some(m => m.k === k));
  function vConversacion({ k }) {
    if (!listos()) return { t: 'Correo', atras: 1, c: vacio('Abriendo...') };
    const c = conv(k); if (!c) return { t: 'Correo', atras: 1, c: vacio('Este correo ya no está.') };
    const y = co.contexto(eq(), c.correo, c.nombre), q = c.tipo ? co.info(c.tipo) : null, s = [y.empresa && y.empresa + (y.cliente ? ' (cliente)' : ''), y.crm && 'En Seguimiento: ' + txt(y.crm.Resultado), y.candidato && `Candidato para ${txt(y.candidato.Vacante)}: ${txt(y.candidato.Estatus)}`, y.facturas.length && `Debe ${rp.dinero(y.facturas.reduce((a, f) => a + num(f.Monto) - num(f['Monto pagado']), 0))} en ${y.facturas.length} factura(s)`, y.vacantes.length && `${y.vacantes.length} vacante(s) abierta(s) contigo`, y.cita && `Cita el ${txt(y.cita.Fecha)} a las ${txt(y.cita.Hora).slice(0, 5)}`].filter(Boolean);
    const msgs = [...c.mensajes].reverse().slice(0, 10).map(m => `<div class="t" style="${m.d === 's' ? 'margin-left:28px;' : 'margin-right:28px;'}white-space:pre-line;overflow-wrap:anywhere"><span class="g p">${m.d === 's' ? 'Tú' : h(m.n || m.c)} · ${fmt(new Date(m.f))} ${m.f.slice(11, 16)}</span>\n${h(co.nuevoTexto(m.x).slice(0, 2500))}${m.j ? `\n<span class="azul p">Archivos: ${h(m.j.join(', '))}. Ábrelos en tu computadora.</span>` : ''}</div>`).join('');
    return { t: 'Correo', atras: 1, c: `<div class="t"><h1>${h(c.asunto)}</h1><p class="s">${h(c.nombre)} · ${h(c.correo)}</p>${q ? `<b class="${TONO[c.urg]}">${h(q.n)}</b>` : ''}<div class="s">${s.map(h).join('<br>')}</div></div>${edita() && c.estado !== 'ruido' ? `<button class="b v" data-a="cocontestar">Contestar</button><div class="fila"><button class="b" data-a="codespues">Recordarme después</button><button class="b" data-a="coarchivar">${c.estado === 'archivado' ? 'Regresar' : 'Archivar'}</button></div>${eq().tiene('ventas') && !y.candidato && c.tipo !== 'candidato' ? `<div class="fila"><button class="b a" data-a="cotipificar">¿Cómo quedó? ${h(txt((y.crm || {}).Resultado) || 'Tipificar')}</button></div>` : ''}` : ''}${msgs}` };
  }

  // ---- reclutamiento
  const BOT = { citar: 'Citar', llego: 'Sí llegó', falto: 'No llegó', contratar: 'Contratar', no: 'Ya no sigue', garantia: 'Iniciar garantía', hable: 'Todo bien', salio: 'Se salió' };
  function vHoy() {
    const l = re_.hoyToca(eq()), p = re_.limpieza(eq()), f = fil('rehoy', { n: 20 });
    const lim = (k, t) => edita() && p[k].length ? `<button class="avisa" data-a="reponer" data-k="${k}"><b>Poner al día a ${p[k].length}</b><br><span class="p">${t}</span></button>` : '';
    return { t: 'Reclutar hoy', atras: 1, c: lim('cumplidas', 'Ya cumplieron su garantía.') + lim('cerrar', 'Llevan más de 15 días sin responder, o 30 si estaban en entrevista.') + (l.slice(0, f.n).map(y => { const c = y.c, i = c.SID; return `<div class="t"><button class="lim" data-a="ir" data-v="ficha" data-k="candidatos" data-s="${h(i)}"><b class="${TONO[y.urg]}">${h(y.que)}</b><br>${h(c.Nombre)}<div class="s">${h([c.Vacante, c.Empresa].map(txt).filter(Boolean).join(' · '))}<br>${h(y.porque)}</div></button><div class="fila en">${y.msg && n.tel(c.Telefono) ? `<button class="b v" data-a="rewhats" data-s="${i}">WhatsApp</button>` : ''}${edita() ? y.botones.map(b => `<button class="b" data-a="rehacer" data-s="${i}" data-v="${b}">${BOT[b]}</button>`).join('') : ''}</div></div>`; }).join('') || vacio('Nada pendiente por hoy.')) + (l.length > f.n ? '<button class="b" data-a="masfilas" data-k="rehoy">Ver más</button>' : '') };
  }
  const LUZ = { rojo: 'rojo', naranja: 'naranja', verde: 'verde' };
  const vVacantes = () => ({ t: 'Por vacante', atras: 1, c: '<p class="g p">Rojo: ya pasó tu meta de días. Lo que falta se calcula con tu historial.</p>' + (re_.vacantes(eq()).map(v => `<div class="t"><b>${h(v.puesto)}</b><div class="s">${h(v.empresa)}</div><div class="s">Contactados ${v.contacto} · en entrevista ${v.entrevista} · por cubrir ${v.faltan}</div><div class="${LUZ[v.color]}">${h(v.dice)}</div><button class="b" data-a="ir" data-v="sugeridos" data-k="${h(v.puesto)}" data-s="${h(v.empresa)}">Ver sugeridos</button></div>`).join('') || vacio('Sin vacantes abiertas.')) });
  function vSugeridos({ k, s }) {
    const l = re_.sugeridos(eq(), k, s, 20);
    return { t: 'Sugeridos', atras: 1, c: `<div class="t"><h1>${h(k)}</h1><p class="s">${h(s)}</p></div><p class="g p">Personas que ya conoces y no están en otro proceso. No usa edad, sexo ni estado civil.</p>${l.map(y => `<div class="t"><div class="x"><b>${h(y.c.Nombre)}</b>${etiqueta(y.puntos, y.puntos >= 60 ? 'verde' : 'naranja')}</div><div class="s">${h(y.porque)}</div>${edita() ? `<button class="b v" data-a="reinvitar" data-s="${y.c.SID}">Invitar por WhatsApp</button>` : ''}</div>`).join('') || vacio('Todavía no hay personas con ese puesto en tu base.')}` };
  }
  const cand = s => { const c = eq().fila('candidatos.xlsx', s); if (!c) throw new Aviso('Ese candidato ya no existe.'); return c; };
  function whats(c, k, cita, v, anota = true) {
    const m = re_.mensaje(eq(), k, c, cita, v); if (co.falta(m).length) throw new Aviso('Falta tu nombre o tu empresa. Escríbelos en Más, Mis datos.');
    abrir(re_.liga(c.Telefono, m));
    return anota && edita() ? eq().cambiar('candidatos.xlsx', c.SID, { 'Ultimo contacto': fmt(hoy()) }).then(() => pintar()) : null;
  }

  // ---- inteligencia
  const A_DONDE = { correos: ['bandeja'], agenda: ['lista', 'citas'], clientes: ['lista', 'clientes'], facturacion: ['lista', 'facturas'], almacen: ['almacen'], personal: ['organigrama'], avisos: ['avisosequipo'] }, COLOR = { [au.FALTA]: 'rojo', [au.SUSPENSION]: 'rojo', 'Falta justificada': 'naranja', Permiso: 'azul', Incapacidad: 'naranja', [au.RETARDO]: 'naranja', [au.VACACIONES]: 'verde' };
  function vInteligencia() {
    if (!listos()) return { t: 'Inteligencia', atras: 1, c: vacio('Leyendo tus datos...') };
    const e = eq(), o = [['Hoy', 'Hoy'], ...[['Dinero', 'facturacion'], ['Ventas', 'ventas'], ['Reclutamiento', 'rrhh']].filter(y => e.tiene(y[1])).map(y => [y[0], y[0]])], f = fil('ia', { f: 'Hoy' }); let c = '';
    if (f.f === 'Hoy') {
      const p = ia.prioridades(e), s = ia.hallazgos(e), t = { bien: 'verde', mal: 'rojo', ojo: 'naranja' };
      c = '<h2>Qué atender hoy</h2>' + (p.slice(0, 12).map(y => `<button class="t" data-a="iair" data-v="${h(y.ir[0])}" data-k="${h(y.ir[1])}"><b class="${TONO[y.urg]}">${h(y.que)}</b><div class="s">${h(y.area)}. ${h(y.porque)}</div></button>`).join('') || vacio('Nada urgente.')) + (s.length ? '<h2>Lo que conviene saber</h2>' + s.map(([y, q]) => `<div class="t"><span class="${t[q]}">●</span> ${h(y)}</div>`).join('') : '');
    } else if (f.f === 'Dinero') {
      const y = ia.cobranza(e); c = kp([['Te deben', rp.dinero(y.total), `${rp.dinero(y.vencido)} vencido`, y.vencido ? 'rojo' : 'verde'], ['En 30 días', rp.dinero(y.en30), 'Lo que se espera cobrar', 'azul'], ['En 60 días', rp.dinero(y.en60), 'Incluye los primeros 30', 'azul'], ['Quedaría', rp.dinero(y.queda30), 'En 30 días, menos tus gastos', y.queda30 >= 0 ? 'verde' : 'rojo']])
        + `<p class="g p">La fecha sale de cómo paga cada cliente, con ${y.casos} facturas cobradas.</p>` + y.facturas.slice(0, 40).map(z => `<div class="t"><div class="x"><b>${h(z.cliente)}</b><b>${rp.dinero(z.debe)}</b></div><div class="s">${h(z.folio)} · ${z.atraso ? `<span class="${z.atraso > 30 ? 'rojo' : 'naranja'}">${z.atraso} días vencida</span>` : 'al corriente'} · se espera el ${fmt(z.esperada)}</div></div>`).join('')
        + '<h2>Tus clientes</h2>' + ia.clientes(e).slice(0, 12).map(z => `<div class="t"><div class="x"><b>${h(z.cliente)}</b>${etiqueta(z.dormido ? 'Dejó de pedir' : z.baja ? `Bajó ${z.baja}%` : z.parte >= 35 ? 'Dependes mucho' : 'Bien', z.dormido ? 'rojo' : z.baja || z.parte >= 35 ? 'naranja' : 'verde')}</div><div class="s">${rp.dinero(z.anio)} en un año (${z.parte}%) · última factura hace ${z.sin} días</div></div>`).join('');
    } else if (f.f === 'Ventas') {
      const y = ia.ventas(e), m = y.horas[0]; c = kp([['Contactos', y.contactos.toLocaleString('en-US'), `${y.seguimiento} en seguimiento`, ''], ['Citas', String(y.citas), '', 'verde'], ['Ventas', String(y.ventas), '', 'azul'], ['Mejor hora', m && m.exito ? `${m.hora}:00` : 'Sin datos', m && m.exito ? `${m.tasa}% llega a cita o venta` : 'Hacen falta 30 envíos en una hora', '']])
        + '<h2>A quién escribirle hoy</h2>' + (y.calientes.slice(0, 25).map(z => `<div class="t"><div class="x"><b>${h(z.empresa || z.nombre || z.correo)}</b>${etiqueta(z.puntos, z.puntos >= 70 ? 'verde' : 'naranja')}</div><div class="s">${h(z.nombre)}<br>${h(z.porque)}</div>${edita() ? `<button class="b" data-a="iaescribir" data-k="${h(z.correo)}" data-v="${h(z.nombre)}">Escribir</button>` : ''}</div>`).join('') || vacio('Nadie en seguimiento por ahora.')) + [['Qué respuesta funciona', 'respuesta'], ['Qué tan rápido contestaste', 'rapidez']].map(([q, k]) => y.aprende[k].length ? `<h2>${q}</h2>` + y.aprende[k].slice(0, 5).map(z => `<div class="t"><div class="x"><span>${h(z.k)}</span><b>${z.tasa}%</b></div><div class="s">${z.exito} de ${z.casos} llegaron a cita o venta</div></div>`).join('') : '').join('');
    } else {
      const y = ia.reclutamiento(e), z = (v, u) => v === null ? 'Sin datos' : v + u; c = kp([['En proceso', String(y.activos), `${y.en_entrevista} en entrevista`, ''], ['Contrataciones esperadas', z(y.esperados, ''), 'De los que están en proceso', 'verde'], ['Llegan a entrevista', z(y.llega, '%'), 'De los contactados', 'azul'], ['Se contratan', z(y.contrata, '%'), 'De los entrevistados', 'azul']])
        + (y.motivos.length ? '<h2>Por qué los pierdes</h2>' + y.motivos.map(([a, k]) => `<div class="t"><div class="x"><span>${h(a)}</span><b>${k}</b></div><span class="bar"><i style="width:${100 * k / y.motivos[0][1]}%"></i></span></div>`).join('') : '') + '<button class="b a" data-a="ir" data-v="reclutarhoy">Ver qué hacer hoy</button><button class="b" data-a="ir" data-v="porvacante">Ver mis vacantes</button>';
    }
    return { t: 'Inteligencia', atras: 1, c: chips('ia', o, f.f) + c };
  }

  // ---- ausencias
  function vAusencias() {
    const e = eq(), z = hoy(), f = fil('aus', { n: 30 }), y = au.medir(e, new Date(z.getFullYear(), z.getMonth(), 1), z), a = au.medir(e, rp.mas(z, -364), z), m = d.metas(e), at = au.atencion(e), l = au.todas(e), hoyNo = [...au.enDia(e, z).values()].filter(q => txt(q.Tipo) !== au.RETARDO), P = v => v === null ? 'Sin datos' : v + '%';
    return { t: 'Ausencias', atras: 1, mas: edita() ? 'auanotar' : '', c: (edita() ? '<div class="fila"><button class="b v" data-a="ir" data-v="lista_hoy">Pasar lista de hoy</button></div>' : '') + kp([['Este mes', P(y.tasa), `Meta: máximo ${m.ausentismo}%`, d.semaforo('ausentismo', y.tasa, m)], ['En un año', P(a.tasa), `${a.perdidos} días perdidos`, d.semaforo('ausentismo', a.tasa, m)], ['Retardos del mes', String(y.retardos), `${y.minutos} minutos`, ''], ['Hoy no están', String(hoyNo.length), hoyNo.slice(0, 3).map(q => txt(q.Nombre).split(' ')[0]).join(', ') || 'Según lo anotado', '']])
      + (at.length ? '<h2>Con quién platicar</h2>' + at.map(q => `<div class="t"><b class="${q.nivel}">${h(q.nombre)}</b><div class="s">${h(q.dice)}</div></div>`).join('') : '') + '<h2>Todo lo anotado</h2>' + (l.slice(0, f.n).map(q => `<div class="t"><div class="x"><b>${h(q.Nombre)}</b>${etiqueta(txt(q.Tipo), COLOR[txt(q.Tipo)] || '')}</div><div class="s">${h([q.Departamento, txt(q.Desde) + (txt(q.Hasta) && txt(q.Hasta) !== txt(q.Desde) ? ' al ' + txt(q.Hasta) : ''), num(q.Minutos) ? num(q.Minutos) + ' min' : '', q.Notas].map(txt).filter(Boolean).join(' · '))}</div>${eq().puede('borrar') ? `<button class="b" data-a="auquitar" data-s="${q.SID}">Quitar</button>` : ''}</div>`).join('') || vacio('Todavía no hay ausencias.', 'Empieza con Pasar lista.')) + (l.length > f.n ? '<button class="b" data-a="masfilas" data-k="aus">Ver más</button>' : '') };
  }
  function vLista() {
    const e = eq(), z = hoy(), ya = au.enDia(e, z), m = fil('listahoy', {}), l = d.nodos(e).filter(q => txt(q.Tipo) === 'Persona').sort((p, q) => txt(p.Nombre).localeCompare(txt(q.Nombre))), k = Object.keys(m).length;
    return { t: 'Pasar lista', atras: 1, c: `<p class="g p">${au.DIAS[(z.getDay() + 6) % 7]} ${fmt(z)}. Todos aparecen como que vinieron. Toca solo a quien no.</p>` + (l.map(q => { const x_ = ya.get(q.Clave), v = m[q.Clave]; return x_ ? `<div class="t"><div class="x"><b>${h(q.Nombre)}</b>${etiqueta(txt(x_.Tipo), COLOR[txt(x_.Tipo)] || '')}</div></div>` : `<button class="t" data-a="aumarca" data-k="${h(q.Clave)}"><div class="x"><b>${h(q.Nombre)}</b>${etiqueta(v ? v[0] + (v[1] ? ` ${v[1]} min` : '') : 'Vino', v ? COLOR[v[0]] : 'verde')}</div></button>`; }).join('') || vacio('Primero agrega a tu gente en Organigrama.')) + (k ? `<button class="b v" data-a="auguardar">Guardar lista (${k} por anotar)</button>` : '') };
  }

  // ---- indicadores explicados
  const anio = () => { const z = hoy(); return [new Date(z.getFullYear(), z.getMonth(), z.getDate() - 364), z]; };
  function datosInd() { const [a, z] = anio(), y = rp.tablero(eq(), a, z); return { ...y.general, e: rp.embudo(rp.candidatos(eq(), a, z)), m: y.metas, nMeses: y.nMeses }; }
  const conU = (k, v) => v === null || v === undefined ? 'Sin datos' : v + RH[k].u;
  function vIndicadores() {
    const y = datosInd(), v = ay.valores(y), r = y.r;
    return { t: 'Indicadores', atras: 1, c: `<p class="g p">Últimos 12 meses. Verde: cumples. Naranja: cerca. Rojo: atención. Toca uno para ver qué significa y qué hacer.</p>${Object.keys(RH).map(k => `<button class="t" data-a="ir" data-v="indicador" data-k="${k}"><div class="x"><b>${RH[k].n}</b><span class="et ${d.semaforo(k, v[k], y.m)}">${conU(k, v[k])}</span></div><div class="s">${h(RH[k].que)} Meta: ${RH[k].baja ? 'máximo' : 'mínimo'} ${y.m[k]}${RH[k].u}</div></button>`).join('')}<div class="t"><b>Personal</b><div class="s">Empezaste con ${r.inicio}, entraron ${r.altas}, se fueron ${r.bajas} y ahora son ${r.fin}.</div></div>` };
  }
  function vIndicador({ k }) {
    const y = datosInd(), v = ay.valores(y)[k], i = RH[k], l = d.semaforo(k, v, y.m), p = fil('meta', {});
    const meta = p[k] ?? y.m[k], l2 = d.semaforo(k, v, { [k]: meta }), b = (t, s) => `<h2>${t}</h2><div class="t">${h(s)}</div>`;
    return { t: i.n, atras: 1, c: `<div class="t ${l}"><big>${conU(k, v)}</big><div class="s">Meta: ${i.baja ? 'máximo' : 'mínimo'} ${y.m[k]}${i.u}</div></div>${b('Qué mide', i.que)}${b('Para qué sirve', i.sirve)}${b('Cómo se calcula', i.cuenta)}${b('Ejemplo', i.ejemplo)}${b('Tus números', ay.falta(k, y))}${b('Qué hacer ahora', ay.queHacer(k, l))}<h2>¿Y si cambio la meta?</h2><div class="t"><div class="s">${h(i.meta)}</div><div class="fila"><button class="b" data-a="indmeta" data-v="-1" aria-label="Bajar">−</button><button class="b" disabled>${meta}${i.u}</button><button class="b" data-a="indmeta" data-v="1" aria-label="Subir">+</button></div><div class="${l2}">Con esa meta estarías ${{ verde: 'en verde', naranja: 'en naranja, cerca', rojo: 'en rojo', '': 'sin datos' }[l2]}. ${h(ay.falta(k, y, meta))}</div>${edita() && meta !== y.m[k] ? '<button class="b v" data-a="indguardar">Usar esta meta</button>' : ''}</div>` };
  }

  const cuando = async (t, valores) => { const hs = co.horarios(eq()), r = {}; const ok = await formulario(t, [['dia', 'Día', 'fecha', [], 1], ['hora', 'Hora, como 16:00', 'text', [], 1]], { dia: hs[0] ? fmt(hs[0][0]) : '', hora: hs[0] ? hs[0][1] : '10:00', ...valores }, 'Guardar cita', async v => { const m = v.hora.match(/^(\d{1,2}):(\d\d)$/); if (!m || +m[1] > 23 || +m[2] > 59) throw new Aviso('Escribe la hora así: 16:00'); if (n.deFecha(v.dia) < hoy()) throw new Aviso('Ese día ya pasó.'); Object.assign(r, { dia: v.dia, hora: v.hora.padStart(5, '0') }); return 1; }); return ok && r; };
  async function escribir(correo, asunto, sugs, alMandar) {
    const s = await elegir('¿Qué le contestas?', [...sugs.map((y, i) => ({ v: String(i), t: y.n, s: y.porque || y.x.replace(/\s+/g, ' ').slice(0, 90) })), { v: 'x', t: 'Escribirlo yo' }]); if (!s) return;
    let texto = s === 'x' ? '' : co.conFirma(eq(), sugs[+s].x);
    const ok = await formulario('Revisa tu mensaje', [['a', 'Asunto', 'text', [], 1], ['t', 'Mensaje', 'area', [], 1]], { a: asunto, t: texto }, 'Abrir mi app de correo', async v => { const f = co.falta(v.t); if (f.length) throw new Aviso('Te falta completar: ' + f.join(', ')); asunto = v.a; texto = v.t; return 1; });
    if (!ok) return;
    abrir(`mailto:${encodeURIComponent(correo).replace('%40', '@')}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto.replace(/\r?\n/g, '\r\n'))}`);
    if (!await confirmar('¿Ya lo mandaste?', `Se abrió tu app de correo con el mensaje para ${correo}. Mándalo y regresa aquí.`, 'Sí, ya lo mandé')) return;
    await alMandar(asunto);
  }
  const anotar = (correo, f, crear) => { const c = eq().filas('crm.xlsx').findLast(y => txt(y.Correo).toLowerCase() === correo), t = fmt(hoy()); return c ? eq().cambiar('crm.xlsx', c.SID, { ...f(c), Fecha: t }) : crear ? eq().agregar('crm.xlsx', { Correo: correo, Fecha: t, Manual: 'Sí', ...crear }) : null; };
  const nota_ = (c, t) => `${txt(c.Notas)} | ${fmt(hoy())}: ${t}`.replace(/^ \| /, '').slice(-1500);
  const A = {
    cocontestar: async () => { const c = conv(cima().k), re = /^re:/i.test(c.asunto) ? c.asunto : 'Re: ' + c.asunto; await escribir(c.correo, re, co.sugerencias(eq(), c), async a => { await co.marcar(eq(), c, 'r'); if (eq().tiene('ventas')) await anotar(c.correo, y => ({ Notas: nota_(y, 'Le contesté: ' + a) })); history.back(); hecho('Anotado como contestado'); }); },
    codespues: async () => { const v = await elegir('¿Cuándo te lo recuerdo?', [['1', 'Mañana'], ['3', 'En 3 días'], ['7', 'En una semana'], ['30', 'En un mes']].map(([a, t]) => ({ v: a, t }))); if (!v) return; await co.marcar(eq(), conv(cima().k), '', rp.mas(hoy(), +v)); history.back(); hecho('Listo, regresa ese día'); },
    coarchivar: async () => { const c = conv(cima().k), a = c.estado !== 'archivado'; await co.marcar(eq(), c, a ? 'a' : 'n'); history.back(); hecho(a ? 'Archivado' : 'De regreso en pendientes'); },
    cotipificar: async () => { const c = conv(cima().k), v = await elegir('¿Cómo quedó?', co.RESULTADOS.map(z => ({ v: z, t: z }))); if (!v) return; await co.tipificar(eq(), c, v); hecho(`Quedó como ${v}`); },
    cocrm: async () => { const c = conv(cima().k), q = co.info(c.tipo), y = co.contexto(eq(), c.correo, c.nombre), t = q.n + ', por correo'; await anotar(c.correo, z => ({ Notas: nota_(z, t), ...(txt(z.Resultado) === 'Venta cerrada' ? {} : { Resultado: q.crm }) }), { Empresa: y.empresa, Nombre: y.nombre, Resultado: q.crm, Notas: `${fmt(hoy())}: ${t}` }); hecho('Anotado en Seguimiento'); },
    rewhats: async ({ s }) => { const y = re_.hoyToca(eq()).find(z => z.c.SID === s); if (y) await whats(y.c, y.msg, y.cita); },
    reponer: async ({ k }) => { const l = re_.limpieza(eq())[k]; if (await confirmar(`¿Poner al día a ${l.length}?`, k === 'cerrar' ? 'Pasan a Ya no respondió. Puedes regresarlos uno por uno.' : 'Pasan a Garantía cumplida.', 'Sí, ponerlos al día')) { await eq().aplicar(l.map(c => re_.cambio(c, k === 'cerrar' ? 'Ya no respondio' : 'Garantia cumplida'))); hecho('Listo'); } },
    rehacer: async ({ s, v }) => {
      const c = cand(s), t = fmt(hoy()), U = { 'Ultimo contacto': t };
      if (v === 'citar') { const r = await cuando(`Citar a ${txt(c.Nombre)}`); if (!r) return; await eq().aplicar(re_.citar(eq(), c, r.dia, r.hora)); hecho('Quedó en tu Agenda'); if (n.tel(c.Telefono) && await confirmar('¿Le avisas por WhatsApp?', 'Se abre el chat con el mensaje escrito.', 'Sí, abrir WhatsApp')) await whats(cand(s), 'confirmar', [n.deFecha(r.dia), r.hora]); return; }
      if (v === 'no' || v === 'salio') { const m = await elegir(v === 'no' ? '¿Por qué ya no sigue?' : '¿Por qué se salió?', ['No le convino el sueldo', 'Le queda lejos', 'No le quedó el horario', 'Consiguió otro trabajo', 'No cumple el perfil', 'No contesta', 'Otro'].map(z => ({ v: z, t: z }))); if (!m) return; await eq().aplicar([re_.cambio(c, m === 'No contesta' ? 'Ya no respondio' : m === 'No cumple el perfil' ? 'Rechazado' : 'Descartado', { Notas: `${txt(c.Notas)}\nMotivo: ${m}`.trim(), ...(m === 'No cumple el perfil' ? { Apto: 'No' } : {}) })]); return hecho('Anotado'); }
      if (v === 'falto') { await eq().aplicar([re_.cambio(c, 'Contacto', { ...U, 'Acudio entrevista': 'No' })]); hecho('Anotado'); if (n.tel(c.Telefono) && await confirmar('¿Le ofreces otro horario?', 'Se abre WhatsApp con el mensaje escrito.', 'Sí, abrir WhatsApp')) await whats(cand(s), 'falto'); return; }
      await eq().aplicar([re_.cambio(c, { llego: txt(c.Estatus) === 'Contacto' ? 'Entrevista' : '', contratar: 'Contratado', garantia: 'En garantia', hable: '' }[v], { ...U, ...(v === 'llego' ? { 'Acudio entrevista': 'Si' } : {}) })]); hecho('Anotado');
    },
    reinvitar: async ({ s }) => { const { k, s: e } = cima(), c = cand(s), v = re_.vacantes(eq()).find(y => y.puesto === k && y.empresa === e); if (co.falta(re_.mensaje(eq(), 'invitar', c, null, v ? v.v : { Puesto: k })).length) throw new Aviso('Falta tu nombre o tu empresa. Escríbelos en Más, Mis datos.'); await eq().aplicar(re_.invitar(eq(), c, k, e || '')); await whats(c, 'invitar', null, v ? v.v : { Puesto: k }, false); hecho('Agregado a la vacante'); },
    iair: ({ v, k }) => { if (v === 'inteligencia') { fil('ia', {}).f = k; return pintar(); } if (k === 'Ausencias') return ir({ v: 'ausencias' }); if (v === 'reclutamiento') return ir({ v: k === 'Hoy' ? 'reclutarhoy' : 'porvacante' }); const [a, b] = A_DONDE[v] || ['reportes']; if (b && k) x.filtros()[b] = { q: k, f: 'Todos', n: 40 }; ir({ v: a, k: b || '' }); },
    iaescribir: async ({ k, v }) => { const e = eq(), y = co.contexto(e, k, v), s = co.sugerencias(e, { correo: k, nombre: v, tipo: '', otros: [], recordar: true, ultimo: { d: 's' }, mensajes: [] }); await escribir(k, y.empresa ? `Seguimiento, ${y.empresa}` : 'Seguimiento', s, async a => { await anotar(k, c => ({ Notas: nota_(c, 'Le escribí: ' + a), 'Seguimientos enviados': Math.trunc(num(c['Seguimientos enviados'])) + 1, 'Ultimo seguimiento': fmt(hoy()) })); hecho('Anotado en Seguimiento'); }); },
    aumarca: async ({ k }) => { const m = fil('listahoy', {}), v = await elegir('¿Qué pasó?', [['', 'Vino'], [au.FALTA, 'Faltó'], ['Permiso', 'Tiene permiso'], ['t10', 'Llegó 10 minutos tarde'], ['t15', 'Llegó 15 minutos tarde'], ['t30', 'Llegó 30 minutos tarde'], ['t60', 'Llegó una hora tarde']].map(([a, t]) => ({ v: a || 'vino', t }))); if (!v) return; if (v === 'vino') delete m[k]; else m[k] = v[0] === 't' ? [au.RETARDO, +v.slice(1)] : [v, 0]; pintar(); },
    auguardar: async () => { const m = fil('listahoy', {}), t = fmt(hoy()), r = Object.entries(m).map(([k, [q, w]]) => au.fila(eq(), k, q, t, t, w, '', 'Lista')); await eq().aplicar(r); for (const k in m) delete m[k]; history.back(); hecho(`${r.length} anotado(s)`); },
    auanotar: async () => { const l = d.nodos(eq()).filter(q => txt(q.Tipo) === 'Persona').sort((p, q) => txt(p.Nombre).localeCompare(txt(q.Nombre))), k = await elegir('¿Quién?', l.map(q => ({ v: q.Clave, t: txt(q.Nombre), s: txt(q.Puesto) }))); if (!k) return; const q = await elegir('¿Qué pasó?', au.TIPOS.map(z => ({ v: z, t: z }))); if (!q) return; const t = fmt(hoy());
      if (await formulario(q, [['desde', 'Desde', 'fecha', [], 1], ['hasta', 'Hasta', 'fecha', [], 1], ...(q === au.RETARDO || q === 'Permiso' ? [['minutos', q === au.RETARDO ? 'Minutos tarde' : 'Minutos, solo si fue por horas', 'number']] : []), ['notas', 'Notas']], { desde: t, hasta: t }, 'Guardar', v => eq().aplicar([au.fila(eq(), k, q, v.desde, v.hasta, v.minutos, txt(v.notas))]).then(() => 1))) hecho('Anotado'); },
    auquitar: async ({ s }) => { if (await confirmar('¿Quitar este registro?', 'Deja de contar en el ausentismo.', 'Sí, quitarlo')) { await eq().borrar(au.T, s); hecho('Quitado'); } },
    indmeta: ({ v }) => { const { k } = cima(), p = fil('meta', {}), a = p[k] ?? d.metas(eq())[k], q = k === 'rotacion' || k === 'ausentismo' ? .5 : RH[k].u === '%' ? 5 : 1; p[k] = Math.max(0, Math.min(RH[k].u === '%' ? 100 : 365, a + +v * q)); pintar(); },
    indguardar: async () => { const { k } = cima(); await eq().poner('datos/rrhh_metas.json', k, fil('meta', {})[k]); delete fil('meta', {})[k]; hecho('Meta guardada en todos tus equipos'); },
    misdatos: async () => { const p = co.perfil(eq()); if (await formulario('Mis datos', [['nombre', 'Tu nombre', 'text', [], 1], ['puesto', 'Tu puesto'], ['empresa', 'Tu empresa', 'text', [], 1], ['telefono', 'Teléfono para llamadas', 'tel'], ['horas', 'Horas en que das llamadas'], ['servicio', 'Qué ofreces', 'area']], p, 'Guardar', r => eq().poner('datos/correo_perfil.json', co.quien(eq()), Object.fromEntries(Object.entries({ ...p, ...r }).map(([k, v]) => [k, txt(v)]))).then(() => 1), '<p class="g p">Con esto se llenan los mensajes de WhatsApp y las respuestas de correo.</p>')) hecho('Guardado'); },
  };
  return { A, listos, V: { bandeja: vBandeja, conversacion: vConversacion, reclutarhoy: vHoy, porvacante: vVacantes, sugeridos: vSugeridos, inteligencia: vInteligencia, indicadores: vIndicadores, indicador: vIndicador, ausencias: vAusencias, lista_hoy: vLista } };
}
