// Contabilidad, reportes, estadisticas, correos del dia, plantillas, capacitacion y bajas. app.js le presta sus piezas en x.
import * as av from './avisos.js';
import * as n from './nucleo.js';
import * as d from './datos.js';
import * as rp from './reportes.js';
import * as ct from './contabilidad.js';
const { txt, num, deFecha, fmt, Aviso } = n;
export const PREDETERMINADA = 'Mensaje predeterminado';
const CORREO = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-zA-Z]{2,}/g;

export function extras(x) {
  const { h, etiqueta, vacio, formulario, elegir, confirmar, nota, ir, pintar, hecho, unicos, abrir } = x, eq = () => x.eq(), fil = (k, v) => x.filtros()[k] ||= v, cima = () => x.pila().at(-1);
  const chips = (k, ops, si) => `<div class="pe">${ops.map(o => `<button class="${o === si ? 'si' : ''}" data-a="filtro" data-k="${k}" data-v="${h(o)}">${h(o)}</button>`).join('')}</div>`;
  const dato = (a, b) => txt(b) ? `<dt>${h(a)}</dt><dd>${h(b)}</dd>` : '', tarjeta = (v, k, t, s, e = '', c = '') => `<button class="t" data-a="ir" data-v="${v}" data-k="${h(k)}"><div class="x"><b>${h(t)}</b>${etiqueta(e, c)}</div><div class="s">${h(s)}</div></button>`;

  // ---- pintar un Libro
  const valor = (v, t) => v === null || v === undefined || v === '' ? '' : t === '$' ? rp.dinero(v) : t === '%' ? `${v}%` : t === 'f' ? fmt(v) : typeof v === 'number' ? v.toLocaleString('en-US') : txt(v);
  const cuadros = l => `<div class="kp">${l.map(([t, v, s, c]) => `<div class="t ${c}"><span class="g p">${h(t)}</span><big>${h(v)}</big><span class="g p">${h(s)}</span></div>`).join('')}</div>`;
  function grafica({ titulo, nombres, series, dinero }) {
    const s = Object.entries(series), max = Math.max(...s.flatMap(y => y[1].map(Math.abs))) || 1, col = ['var(--azul)', 'var(--naranja)'];
    return `<h2>${h(titulo)}</h2><div class="t gr">${s.length > 1 ? `<p class="p">${s.map(([k], i) => `<i style="background:${col[i]}"></i>${h(k)}`).join(' &nbsp; ')}</p>` : ''}${nombres.map((nm, j) => `<div class="g1"><div class="x"><span>${h(nm)}</span>${s.length === 1 ? `<b>${dinero ? rp.dinero(s[0][1][j]) : s[0][1][j].toLocaleString('en-US')}</b>` : ''}</div>${s.map(([k, v], i) => `<div class="g2"><span class="bar"><i style="width:${Math.max(v[j] ? 1 : 0, 100 * Math.abs(v[j]) / max)}%;background:${col[i]}"></i></span>${s.length > 1 ? `<b>${dinero ? rp.dinero(v[j]) : v[j].toLocaleString('en-US')}</b>` : ''}</div>`).join('')}</div>`).join('')}</div>`;
  }
  function hojaDe({ titulo, columnas, filas, nota: s }) {
    const todo = fil('hojas', {}), k = titulo, l = todo[k] ? filas : filas.slice(0, 15);
    return `<h2>${h(titulo)}</h2>${s ? `<p class="g p">${h(s)}</p>` : ''}${filas.length ? `<div class="tb"><table><thead><tr>${columnas.map(([c, t]) => `<th class="${t && t !== 'f' ? 'd' : ''}">${h(c)}</th>`).join('')}</tr></thead><tbody>${l.map(f => `<tr>${f.map((v, i) => `<td class="${columnas[i][1] && columnas[i][1] !== 'f' ? 'd' : ''}${typeof v === 'number' && v < 0 ? ' rojo' : ''}">${h(valor(v, columnas[i][1]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${filas.length > l.length ? `<button class="b" data-a="hojatoda" data-k="${h(k)}">Ver los ${filas.length.toLocaleString('en-US')}</button>` : ''}` : '<p class="g">Sin datos en este periodo.</p>'}`;
  }
  const libro = p => p.map(y => y.q === 'kpi' ? cuadros(y.l) : y.q === 'puntos' ? `<div class="t"><b>${h(y.titulo)}</b><ul class="pu">${y.l.map(z => `<li>${h(z)}</li>`).join('')}</ul></div>` : y.q === 'seccion' ? `<h2>${h(y.titulo)}</h2>` : y.q === 'grafica' ? grafica(y) : hojaDe(y)).join('');

  // ---- reportes
  const periodo = () => fil('rep', { f: 'Este año', n: 1 }).f;
  function vReportes() { return { t: 'Reportes', atras: 1, c: `<p class="g p">Las mismas cifras que en tu computadora. Para el Excel con todo el detalle, bájalo allá.</p>${rp.disponibles(eq()).map(k => { const [i, t, , s] = rp.REPORTES[k]; return `<button class="t per" data-a="ir" data-v="reporte" data-k="${k}"><span style="font-size:24px">${i}</span><div><b>${t}</b><div class="s">${s}</div></div></button>`; }).join('')}` }; }
  function vReporte({ k }) {
    if (!rp.disponibles(eq()).includes(k)) return { t: 'Reporte', atras: 1, c: vacio('Tu licencia no incluye esa área.') };
    if (['clima', 'salidas'].includes(k) && !x.encListo()) return { t: rp.REPORTES[k][1], atras: 1, c: vacio('Abriendo las encuestas...') };
    const [a, z] = rp.rango(periodo());
    return { t: rp.REPORTES[k][1], atras: 1, c: chips('rep', rp.PERIODOS, periodo()) + `<p class="g p">${a ? `Del ${fmt(a)} al ${fmt(z)}` : `Todo, hasta el ${fmt(z)}`}</p>` + libro(rp.crear(eq(), k, a, z)) };
  }
  function vEstadisticas() {
    const o = [['Envíos', 'ventas'], ['Ventas', 'ventas'], ['Reclutamiento', 'rrhh'], ['Facturación', 'facturacion']].filter(y => eq().tiene(y[1])).map(y => y[0]), f = fil('est', { f: o[0] });
    return { t: 'Estadísticas', atras: 1, c: chips('est', o, f.f) + '<p class="g p">De todo tu historial.</p>' + (f.f ? libro(rp.estadisticas(eq(), f.f)) : vacio('Tu licencia no incluye estas áreas.')) };
  }

  // ---- contabilidad, para consultar
  const CHIP = { Borrador: 'naranja', Cerrada: 'azul', Pagada: 'verde' };
  const filaCal = c => `<div class="t"><div class="x"><b>${h(c.titulo)}</b>${etiqueta(c.hecho ? 'Hecho' : c.faltan < 0 ? 'Venció' : c.faltan === 0 ? 'Hoy' : c.faltan === 1 ? 'Mañana' : `En ${c.faltan} días`, c.hecho ? '' : c.faltan < 0 ? 'rojo' : c.faltan <= 5 ? 'naranja' : 'verde')}</div>${c.monto ? `<big>${ct.pesos(c.monto)}</big>` : ''}<div class="s">${fmt(c.fecha)} · ${h(c.detalle)}</div>${eq().puede('editar') ? `<button class="b" data-a="calhecho" data-k="${h(c.id)}" data-v="${c.hecho ? 'no' : 'si'}">${c.hecho ? 'Desmarcar' : 'Ya quedó'}</button>` : ''}</div>`;
  const pendientes = cuantos => ct.calendario(eq(), cuantos).filter(c => !c.hecho && !/^(aniv|minimo)/.test(c.id));
  const filaNom = y => tarjeta('nomina', txt(y.Clave), `${txt(y.Folio)} · ${ct.pesos(num(y.Neto))}`, `${txt(y.Tipo)} del ${txt(y.Inicio)} al ${txt(y.Fin)} · ${num(y.Personas)} persona(s)`, txt(y.Estado), CHIP[txt(y.Estado)]);
  const cuatro = s => cuadros([['Ganan', ct.pesos(s.bruto), '', ''], ['Descuentos', ct.pesos(s.descuentos), 'ISR, IMSS y otros', 'naranja'], ['Les pagas', ct.pesos(s.neto), '', 'verde'], ['Te cuesta en total', ct.pesos(s.costo), 'Con IMSS e impuestos', '']]);
  function vContabilidad() {
    const f = fil('cont', { f: 'Resumen', q: '', n: 40 }), e = eq(), ns = ct.nominas(e), gente = ct.empleados(e, true); let c = '';
    if (f.f === 'Resumen') {
      const p = pendientes(30), u = ns.find(y => txt(y.Tipo) === 'Ordinaria'), sp = ct.prestamos(e).reduce((s, y) => s + y.Saldo, 0);
      c = !ns.length && !gente.length ? vacio('Todavía no hay nómina.', 'Empieza en tu computadora, en Contabilidad, con la guía paso a paso.') : cuadros([['Empleados activos', String(gente.length), '', 'azul'], ['Préstamos por cobrar', ct.pesos(sp), 'Se descuentan solos', sp ? 'naranja' : 'verde']]) + (u ? `<h2>Tu última nómina: ${h(u.Folio)}</h2>${cuatro(ct.totalNomina(e, txt(u.Clave)))}` : '') + `<h2>Lo que viene</h2>${p.slice(0, 5).map(filaCal).join('') || '<p class="g">Nada pendiente en 30 días.</p>'}`;
    } else if (f.f === 'Nóminas') c = ns.slice(0, f.n).map(filaNom).join('') + (ns.length > f.n ? '<button class="b" data-a="masfilas" data-k="cont">Ver más</button>' : '') || vacio('Todavía no hay nóminas.');
    else if (f.f === 'Empleados') { const l = ct.buscarEmpleados(e, f.q || ''); c = `<input class="busca" type="search" placeholder="Nombre, número o puesto" value="${h(f.q)}" data-busca="cont" autocomplete="off"><div id="lista">${l.slice(0, f.n).map(y => tarjeta('empleado', txt(y.Clave), txt(y.Nombre), [txt(y.Numero), txt(y.Puesto), txt(y.Periodicidad)].filter(Boolean).join(' · '), txt(y.Estado) === 'Baja' ? 'Baja' : `${ct.pesos(num(y['Salario diario']))} al día`)).join('') || vacio('No hay empleados aquí.')}${l.length > f.n ? '<button class="b" data-a="masfilas" data-k="cont">Ver más</button>' : ''}</div>`; }
    else if (f.f === 'Préstamos') c = ct.prestamos(e).sort((a, z) => z.Saldo - a.Saldo).map(p => `<div class="t"><div class="x"><b>${h(p.Nombre)}</b>${etiqueta(p.Saldo ? `Debe ${ct.pesos(p.Saldo)}` : 'Pagado', p.Saldo ? 'naranja' : 'verde')}</div><div class="s">${h(p.Concepto)} · prestaste ${ct.pesos(num(p.Monto))} · ya pagó ${ct.pesos(p.Pagado)} · se descuentan ${ct.pesos(num(p.Descuento))} por nómina</div><span class="bar"><i style="width:${Math.min(100, 100 * p.Pagado / (num(p.Monto) || 1))}%"></i></span></div>`).join('') || vacio('No hay préstamos.');
    else { const l = ct.calendario(e, 90); c = '<p class="g p">Los próximos 90 días. Los montos salen de las nóminas que ya cerraste. Son una guía: confirma con tu contador.</p>' + (l.length ? l.map(filaCal).join('') : d.fechasImpuestos().map(x.filaImp).join('')); }
    return { t: 'Contabilidad', atras: 1, c: chips('cont', ['Resumen', 'Nóminas', 'Empleados', 'Préstamos', 'Calendario'], f.f) + c + (f.f === 'Calendario' ? '' : '<p class="g p" style="margin-top:14px">Aquí consultas. La nómina se calcula y se cierra en tu computadora.</p>') };
  }
  function vNomina({ k }) {
    const y = ct.nominas(eq()).find(z => txt(z.Clave) === k); if (!y) return { t: 'Nómina', atras: 1, c: vacio('Esta nómina ya no existe.') };
    return { t: txt(y.Folio), atras: 1, c: `<div class="t"><div class="x"><h1>${h(y.Tipo)}</h1>${etiqueta(txt(y.Estado), CHIP[txt(y.Estado)])}</div><p class="s" style="margin:6px 0 0">Del ${h(y.Inicio)} al ${h(y.Fin)} · pago ${h(y.Pago)}</p></div>${cuatro(ct.totalNomina(eq(), k))}<h2>Recibos</h2>${ct.recibos(eq(), k).map(r => `<button class="t" data-a="ir" data-v="recibo" data-k="${h(k)}" data-s="${h(r.Empleado)}"><div class="x"><b>${h(r.Nombre)}</b><b>${ct.pesos(num(r.Neto))}</b></div><div class="s">Gana ${ct.pesos(num(r.Percepciones))} · descuentos ${ct.pesos(num(r.Deducciones))}</div></button>`).join('')}` };
  }
  function vRecibo({ k, s }) {
    const r = ct.recibos(eq(), k).find(y => txt(y.Empleado) === s); if (!r) return { t: 'Recibo', atras: 1, c: vacio('Este recibo ya no existe.') };
    const e = ct.detalle(r), l = (t, z, c) => z && z.length ? `<h2>${t}</h2><div class="t"><dl class="dat">${z.map(y => `<dt>${h(y.concepto)}</dt><dd class="${c}">${ct.pesos(y.importe)}</dd>`).join('')}</dl></div>` : '';
    return { t: 'Recibo', atras: 1, c: `<div class="t"><h1>${h(r.Nombre)}</h1><p class="s">Pago ${h(r.Pago)}</p><big class="verde">${ct.pesos(num(r.Neto))}</big><div class="s">Lo que recibe</div></div>${l('Gana', [...(e.percepciones || []), ...(e.otros || [])], '')}${l('Se le descuenta', e.deducciones, 'naranja')}<h2>Para la empresa</h2><div class="t"><dl class="dat">${dato('Días pagados', e.dias)}${dato('Faltas', e.faltas || '')}<dt>Costo total</dt><dd>${ct.pesos(num(r['Costo empresa']))}</dd></dl></div>` };
  }
  function vEmpleado({ k }) {
    const y = ct.empleados(eq()).find(z => txt(z.Clave) === k); if (!y) return { t: 'Empleado', atras: 1, c: vacio('Ya no está en la nómina.') };
    const t = n.tel(y.Telefono), rs = ct.recibos(eq()).filter(r => txt(r.Empleado) === k).sort((a, z) => (deFecha(z.Pago) || 0) - (deFecha(a.Pago) || 0)).slice(0, 12), ps = ct.prestamos(eq()).filter(p => txt(p.Empleado) === k && p.Saldo);
    return { t: 'Empleado', atras: 1, c: `<div class="t"><h1>${h(y.Nombre)}</h1><p class="s">${h([y.Puesto, y.Departamento].map(txt).filter(Boolean).join(' · '))}</p>${etiqueta(txt(y.Estado), txt(y.Estado) === 'Baja' ? 'rojo' : 'verde')}</div>${t ? `<div class="fila"><button class="b" data-a="abrir" data-v="tel:+52${t}">📞 Llamar</button><button class="b" data-a="abrir" data-v="https://wa.me/52${t}">💬 WhatsApp</button></div>` : ''}
      <h2>Datos</h2><div class="t"><dl class="dat">${dato('Número', y.Numero)}<dt>Salario diario</dt><dd>${ct.pesos(num(y['Salario diario']))}</dd>${dato('Se le paga', y.Periodicidad)}${dato('Ingreso', y.Ingreso)}${dato('Fecha de baja', y['Fecha de baja'])}${['RFC', 'CURP', 'NSS', 'Banco', 'CLABE'].map(c => dato(c, y[c])).join('')}${dato('Correo', y.Correo)}</dl></div>${ps.map(p => `<div class="t"><b>Debe ${ct.pesos(p.Saldo)}</b><div class="s">${h(p.Concepto)}</div></div>`).join('')}
      <h2>Últimos recibos</h2>${rs.map(r => `<button class="t" data-a="ir" data-v="recibo" data-k="${h(r.Nomina)}" data-s="${h(k)}"><div class="x"><span>${h(r.Pago)}</span><b>${ct.pesos(num(r.Neto))}</b></div></button>`).join('') || '<p class="g">Sin recibos.</p>'}` };
  }

  // ---- correos del dia y plantillas
  const plantillas = () => Object.entries(eq().json('plantillas.json')).map(([k, v]) => ({ k, asunto: txt((v || {}).asunto), cuerpo: String((v || {}).cuerpo || '') }));
  const activa = l => { const e = eq().json('datos/plantilla_activa.json').nombre, ok = k => l.find(p => p.k === k && p.cuerpo.trim()); return (ok(e) || ok(PREDETERMINADA) || l.find(p => p.cuerpo.trim()) || l[0] || {}).k; };
  const malos = () => new Set([...eq().filas('rebotes_detectados.xlsx'), ...eq().filas('depuracion_manual.xlsx')].map(y => txt(y.Correo).toLowerCase()));
  function vCorreos() {
    const f = fil('dia', { f: 'Pendientes', n: 40 }), l = eq().filas('correos_dia.xlsx').reverse(), si = y => txt(y.Enviado) === 'Sí', v = l.filter(y => f.f === 'Enviados' ? si(y) : !si(y)), m = malos();
    return { t: 'Correos del día', atras: 1, mas: eq().puede('editar') ? 'diamas' : '', c: chips('dia', ['Pendientes', 'Enviados'], f.f) + `<p class="g p">${f.f === 'Pendientes' ? 'Uno por uno, desde la app de correo de tu celular. Para mandar muchos de golpe, usa la computadora.' : `${v.length.toLocaleString('en-US')} enviados`}</p>${v.slice(0, f.n).map(y => `<div class="t"><div class="x"><b>${h(y.Correo)}</b>${m.has(txt(y.Correo).toLowerCase()) ? etiqueta('Rebotó', 'rojo') : ''}</div><div class="s">${si(y) ? `Enviado ${h(y['Fecha envio'])}` : `Agregado ${h(y['Fecha registro'])}`}${txt(y['Motivo error']) ? ` · ${h(y['Motivo error'])}` : ''}</div>${!si(y) && eq().puede('editar') ? `<div class="fila"><button class="b a" data-a="diaenviar" data-s="${y.SID}">✉️ Escribir</button>${eq().puede('borrar') ? `<button class="b" data-a="diaborrar" data-s="${y.SID}">Quitar</button>` : ''}</div>` : ''}</div>`).join('') || vacio(f.f === 'Pendientes' ? 'No hay correos pendientes.' : 'Todavía no hay enviados.', f.f === 'Pendientes' ? 'Agrégalos con el botón +.' : '')}${v.length > f.n ? '<button class="b" data-a="masfilas" data-k="dia">Ver más</button>' : ''}` };
  }
  function vPlantillas() {
    const l = plantillas(), a = activa(l);
    return { t: 'Plantillas', atras: 1, mas: eq().puede('editar') ? 'plnueva' : '', c: `<p class="g p">La marcada se usa en todos los envíos, también en tu computadora.</p>${l.map(p => tarjeta('plantilla', p.k, p.k, p.asunto || 'Sin asunto', p.k === a ? 'En uso' : p.cuerpo.trim() ? '' : 'Vacía', p.k === a ? 'verde' : 'naranja')).join('') || vacio('Todavía no hay plantillas.')}` };
  }
  function vPlantilla({ k }) {
    const l = plantillas(), p = l.find(y => y.k === k); if (!p) return { t: 'Plantilla', atras: 1, c: vacio('Esta plantilla ya no existe.') };
    const e = eq().puede('editar');
    return { t: 'Plantilla', atras: 1, c: `<div class="t"><div class="x"><h1>${h(k)}</h1>${activa(l) === k ? etiqueta('En uso', 'verde') : ''}</div></div><h2>Asunto</h2><div class="t">${h(p.asunto) || '<span class="g">Sin asunto</span>'}</div><h2>Mensaje</h2><div class="t" style="white-space:pre-line;overflow-wrap:anywhere">${h(p.cuerpo) || '<span class="g">Está vacía</span>'}</div>${e ? `<button class="b" data-a="pleditar">Editar</button>${activa(l) !== k ? '<button class="b a" data-a="plusar">Usar en todos los módulos</button>' : ''}` : ''}${eq().puede('borrar') && k !== PREDETERMINADA && l.length > 1 ? '<button class="b r" data-a="plborrar">Borrar</button>' : ''}` };
  }
  const camposPl = [['asunto', 'Asunto'], ['cuerpo', 'Mensaje', 'area', [], 1]];

  // ---- capacitacion y bajas
  const cursos = () => { const r = new Map(); for (const c of eq().filas('capacitaciones.xlsx')) { const k = txt(c.Curso); if (!r.has(k)) r.set(k, []); r.get(k).push(c); } return [...r].sort((a, z) => a[0].localeCompare(z[0])); }, listo = c => txt(c.Estado) === 'Completado';
  const vCapacitacion = () => ({ t: 'Capacitación', atras: 1, mas: eq().puede('editar') ? 'capasignar' : '', c: cursos().map(([k, l]) => { const c = l.filter(listo).length; return `<button class="t" data-a="ir" data-v="curso" data-k="${h(k)}"><div class="x"><b>${h(k)}</b>${etiqueta(`${c} de ${l.length}`, c === l.length ? 'verde' : 'naranja')}</div><span class="bar"><i style="width:${100 * c / l.length}%"></i></span></button>`; }).join('') || vacio('Todavía no hay cursos.', 'Asigna el primero con el botón +.') });
  function vCurso({ k }) {
    const l = (cursos().find(y => y[0] === k) || [0, []])[1].sort((a, z) => listo(a) - listo(z) || txt(a.Nombre).localeCompare(txt(z.Nombre)));
    return { t: 'Curso', atras: 1, c: `<div class="t"><h1>${h(k)}</h1><p class="s">${l.length ? `${num(l[0].Horas)} horas` : ''}</p></div><p class="g p">Toca a la persona cuando lo termine.</p>${l.map(c => `<button class="t" ${eq().puede('editar') ? `data-a="capmarcar" data-s="${c.SID}"` : ''}><div class="x"><b>${listo(c) ? '✅' : '⬜'} ${h(c.Nombre)}</b>${etiqueta(txt(c.Estado), listo(c) ? 'verde' : 'naranja')}</div><div class="s">${h([c.Departamento, c.Fecha].map(txt).filter(Boolean).join(' · '))}</div></button>`).join('') || vacio('Nadie tiene este curso.')}` };
  }
  function vBajas() {
    const l = eq().filas('organigrama.xlsx').filter(y => txt(y.Baja)).sort((a, z) => (deFecha(z.Baja) || 0) - (deFecha(a.Baja) || 0));
    return { t: 'Bajas', atras: 1, c: `<p class="g p">Para dar de baja a alguien, ábrelo en el Organigrama.</p>${l.map(y => { const i = deFecha(y.Ingreso), z = deFecha(y.Baja); return `<div class="t"><div class="x"><b>${h(y.Nombre)}</b>${etiqueta(txt(y['Tipo de baja']))}</div><div class="s">${h([y.Puesto, y.Departamento].map(txt).filter(Boolean).join(' · '))}<br>Salió el ${h(y.Baja)}${i && z ? ` · estuvo ${rp.red(n.dias(i, z) / 30.4375, 1)} meses` : ''}${txt(y.Motivo) ? `<br>${h(y.Motivo)}` : ''}</div>${eq().puede('editar') ? `<button class="b" data-a="reingresar" data-s="${y.SID}">Regresó a trabajar</button>` : ''}</div>`; }).join('') || vacio('No hay bajas registradas.')}` };
  }

  const A = {
    hojatoda: ({ k }) => { fil('hojas', {})[k] = true; pintar(); },
    calhecho: async ({ k, v }) => { await eq().poner('datos/nomina_ajustes.json', 'hecho:' + k, v === 'si' ? fmt(new Date()) : null); hecho(v === 'si' ? 'Listo. Ya no te lo recuerda.' : 'Desmarcado'); },
    diamas: async () => {
      let r;
      if (await formulario('Agregar correos', [['x', 'Escribe o pega los correos', 'area', [], 1]], {}, 'Agregar', async ({ x: t }) => {
        const l = [...new Map((t.match(CORREO) || []).map(c => [c.toLowerCase(), c])).values()], hay = new Set([...eq().filas('correos_dia.xlsx').map(y => txt(y.Correo).toLowerCase()), ...eq().filas('destinatarios.xlsx').map(y => txt(y['Correo Destino']).toLowerCase())]), si = l.filter(c => !hay.has(c.toLowerCase()));
        if (!l.length) throw new Aviso('No encontré ningún correo en ese texto.');
        if (!si.length) throw new Aviso('Esos correos ya estaban en tus listas.');
        await eq().aplicar(si.map(c => ({ tabla: 'correos_dia.xlsx', f: { Correo: c, 'Fecha registro': n.fmtHora(new Date()), Enviado: 'No' } }))); r = [si.length, l.length - si.length]; return 1;
      })) hecho(`${r[0]} agregado(s)${r[1] ? `. ${r[1]} ya estaban` : ''}`);
    },
    diaenviar: async ({ s }) => {
      const y = eq().fila('correos_dia.xlsx', s), c = txt(y.Correo), l = plantillas().filter(p => p.cuerpo.trim()), a = activa(plantillas());
      if (malos().has(c.toLowerCase()) && !await confirmar('Este correo ya rebotó', 'Está en tu lista de rebotes o depurados. Escribirle otra vez puede afectar tu cuenta de correo.', 'Escribir de todos modos', 1)) return;
      if (!l.length) throw new Aviso('Primero escribe una plantilla, en Más, Plantillas.');
      const k = l.length === 1 ? l[0].k : await elegir('¿Qué mensaje mandas?', [...l].sort((p, q) => (q.k === a) - (p.k === a)).map(p => ({ v: p.k, t: p.k, s: p.k === a ? `En uso · ${p.asunto}` : p.asunto })), a); if (!k) return;
      const p = l.find(z => z.k === k);
      abrir(`mailto:${encodeURIComponent(c).replace('%40', '@')}?subject=${encodeURIComponent(p.asunto)}&body=${encodeURIComponent(p.cuerpo.replace(/\r?\n/g, '\r\n'))}`);
      if (!await confirmar('¿Ya lo mandaste?', `Se abrió tu app de correo con el mensaje para ${c}. Mándalo y regresa aquí.`, 'Sí, ya lo mandé')) return;
      const t = new Date();
      await eq().aplicar([{ tabla: 'correos_dia.xlsx', sid: s, f: { Enviado: 'Sí', 'Fecha envio': n.fmtHora(t), 'Motivo error': '' } }, { tabla: 'log_envios.xlsx', f: { Correo: c, Estado: '✅ Enviado (celular)', Hora: t.toTimeString().slice(0, 8), Fecha: n.fmtHora(t) } }]);
      hecho('Anotado como enviado');
    },
    diaborrar: async ({ s }) => { if (await confirmar('¿Quitar este correo?', 'Se quita de tus pendientes en todos tus equipos.', 'Sí, quitar', 1)) { await eq().borrar('correos_dia.xlsx', s); hecho('Quitado'); } },
    plnueva: async () => { const r = await formulario('Nueva plantilla', [['k', 'Nombre', 'text', [], 1], ...camposPl], {}, 'Guardar', async ({ k, ...v }) => { if (plantillas().some(p => n.nor(p.k) === n.nor(k))) throw new Aviso('Ya existe una plantilla con ese nombre.'); await eq().poner('plantillas.json', k, v); }); if (r) hecho('Plantilla guardada'); },
    pleditar: async () => { const k = cima().k, p = plantillas().find(y => y.k === k); if (await formulario(k, camposPl, p, 'Guardar', r => eq().poner('plantillas.json', k, r).then(() => 1))) hecho('Plantilla guardada'); },
    plusar: async () => { const { k } = cima(); if (!(plantillas().find(p => p.k === k) || { cuerpo: '' }).cuerpo.trim()) throw new Aviso('Está vacía. Escribe el mensaje primero.'); await eq().poner('datos/plantilla_activa.json', 'nombre', k); hecho('Ya es la que se usa en todos los módulos'); },
    plborrar: async () => { const { k } = cima(); if (await confirmar(`¿Borrar ${k}?`, 'Se borra en todos tus equipos.', 'Sí, borrar', 1)) { await eq().quitar('plantillas.json', k); history.back(); nota('Borrada'); } },
    capasignar: async () => {
      const g = d.nodos(eq()).filter(y => txt(y.Tipo) === 'Persona'); if (!g.length) throw new Aviso('Primero agrega personas en el Organigrama.');
      let c = 0;
      if (await formulario('Asignar un curso', [['curso', 'Curso', 'lista', unicos(eq().filas('capacitaciones.xlsx').map(y => y.Curso)), 1], ['fecha', 'Fecha', 'fecha', [], 1], ['horas', 'Cuántas horas dura', 'num', [], 1], ['todos', 'Para todas las personas', 'check'], ...g.map(y => ['p_' + y.Clave, `${txt(y.Nombre)}${txt(y.Departamento) ? ` · ${txt(y.Departamento)}` : ''}`, 'check'])], { fecha: fmt(new Date()) }, 'Asignar', async r => {
        const curso = r.curso.split(/\s+/).join(' '), tienen = new Set(eq().filas('capacitaciones.xlsx').filter(y => txt(y.Curso).toLowerCase() === curso.toLowerCase()).map(y => txt(y.Persona))), l = g.filter(y => r.todos || r['p_' + y.Clave]), si = l.filter(y => !tienen.has(y.Clave));
        if (!l.length) throw new Aviso('Marca al menos a una persona.');
        if (!(num(r.horas) > 0 && num(r.horas) <= 2000)) throw new Aviso('Escribe cuántas horas dura, con número.');
        if (!si.length) throw new Aviso('Esas personas ya tienen ese curso.');
        await eq().aplicar(si.map(y => ({ tabla: 'capacitaciones.xlsx', f: { Clave: d.clave(), Curso: curso, Persona: y.Clave, Nombre: txt(y.Nombre), Departamento: txt(y.Departamento), Fecha: r.fecha, Horas: num(r.horas), Estado: 'Pendiente' } }))); c = si.length; return 1;
      })) hecho(`Curso asignado a ${c} persona(s)`);
    },
    capmarcar: async ({ s }) => { const c = eq().fila('capacitaciones.xlsx', s); await eq().cambiar('capacitaciones.xlsx', s, { Estado: listo(c) ? 'Pendiente' : 'Completado', Termino: listo(c) ? '' : fmt(new Date()) }); hecho(listo(c) ? 'Quedó pendiente' : 'Completado'); },
    darbaja: async () => { const { k } = cima(), p = d.nodos(eq()).find(y => y.Clave === k); if (await formulario(`Dar de baja a ${txt(p.Nombre)}`, [['fecha', 'Último día', 'fecha', [], 1], ['tipo', 'Por qué se va', 'elige', d.TIPOS_BAJA], ['motivo', 'Detalle (opcional)', 'area'], ['vacante', 'Dejar su puesto como vacante', 'check']], { fecha: fmt(new Date()), tipo: 'Renuncia', vacante: true }, 'Dar de baja', async r => { await eq().aplicar(d.baja(eq(), k, r)); await av.reportar(eq(), 'baja', txt(p.Nombre), r.motivo, { para: ['facturacion'], clave: av.claveBaja(txt(p.Nombre), r.fecha, 'facturacion'), fecha: r.fecha, motivo: r.tipo }).catch(() => { /* Contabilidad todavia no abre esta version */ }); return 1; }, '<p class="g p">No se borra: queda en Bajas y cuenta en tus indicadores. En Contabilidad, su finiquito se hace en la computadora.</p>')) { history.back(); hecho('Baja registrada'); } },
    reingresar: async ({ s }) => { if (await confirmar('¿Regresó a trabajar?', 'Vuelve al organigrama, hasta arriba. Acomódalo con quien corresponda.', 'Sí, regresó')) { await eq().cambiar('organigrama.xlsx', s, { Baja: '', 'Tipo de baja': '', Motivo: '' }); hecho('Ya está de regreso'); } },
  };
  return { A, pendientes, filaCal, V: { reportes: vReportes, reporte: vReporte, estadisticas: vEstadisticas, contabilidad: vContabilidad, nomina: vNomina, recibo: vRecibo, empleado: vEmpleado, correos: vCorreos, plantillas: vPlantillas, plantilla: vPlantilla, capacitacion: vCapacitacion, curso: vCurso, bajas: vBajas } };
}
