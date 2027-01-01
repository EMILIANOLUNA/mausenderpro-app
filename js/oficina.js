// Pantallas de Cotizaciones, Legal, Documentos del equipo y Equipo asignado. app.js le presta sus piezas en x.
import * as n from './nucleo.js';
import * as d from './datos.js';
import * as ct from './cotizacion.js';
import * as le from './legal.js';
const { txt, num, deFecha, fmt, hoy, Aviso } = n;
const TONO = { Borrador: '', Enviada: 'azul', 'En negociación': 'naranja', Aceptada: 'verde', 'No aceptada': 'rojo' }, NOMC = { pago: 'Forma de pago', garantia: 'Garantía', sanciones: 'Si pagan tarde' };

export function oficina(x) {
  const { h, etiqueta, vacio, formulario, elegir, confirmar, nota, ir, pintar, hecho, entregar, pedirArchivo, foto, crudoDe } = x, eq = () => x.eq(), cima = () => x.pila().at(-1), edita = () => eq().puede('editar'), F = (k, si) => (x.filtros()[k] ||= si);
  const pes = (k, l, f) => `<div class="pe">${l.map(t => `<button class="${t === f ? 'si' : ''}" data-a="ofpes" data-k="${k}" data-v="${h(t)}">${h(t)}</button>`).join('')}</div>`;
  const cot = () => ct.una(eq(), cima().k);

  // ---------------------------------------------------------- cotizaciones
  function vLista() {
    const e = eq(), l = ct.todas(e), toca = new Set(ct.porSeguir(e).map(y => y.clave)), f = F('cotiz', { f: 'Todas' }).f, r = ct.resumen(l), v = l.filter(y => f === 'Todas' || y.estado === f).sort((a, z) => toca.has(z.clave) - toca.has(a.clave));
    return { t: 'Cotizaciones', atras: 1, mas: edita() ? 'cotnueva' : '', c: `<div class="kp"><div class="t naranja"><span class="g p">Abiertas</span><big>${r.abiertas}</big><span class="p">${ct.pesos(r.monto)}</span></div><div class="t verde"><span class="g p">Te aceptan</span><big>${r.tasa === null ? 'Sin datos' : r.tasa + '%'}</big><span class="p">${ct.pesos(r.ganado)}</span></div></div>
      ${edita() ? '<button class="b v" data-a="cotnueva">Nueva cotización</button>' : ''}<button class="b a" data-a="cotgeneral">Mandar la general</button><p class="g p">${ct.esApp(ct.formato(e)) ? 'La general es la propuesta completa de MauSenderPro. Eliges la variante del PDF.' : 'La general lleva tus tarifas por nivel, para cuando no piden algo específico.'}</p>` + pes('cotiz', ['Todas', ...ct.ESTADOS], f)
      + (v.slice(0, 80).map(y => `<button class="t" data-a="ir" data-v="cotizacion" data-k="${y.clave}"><div class="x"><b>${h(y.empresa)}</b>${etiqueta(toca.has(y.clave) ? 'Llámale hoy' : y.estado, toca.has(y.clave) ? 'naranja' : TONO[y.estado])}</div><div class="s">${h(y.folio)} · ${y.total ? ct.pesos(y.total) + ' · ' : ''}${h(y.renglones.map(q => q.puesto).join(', '))}</div></button>`).join('') || vacio('Todavía no hay cotizaciones.')) };
  }
  function vCot({ k }) {
    const e = eq(), y = ct.todas(e).find(q => q.clave === k); if (!y) return { t: 'Cotización', atras: 1, c: vacio('Esta cotización ya no existe.') };
    const b = (t, a, c = '', v = '') => `<button class="b ${c}" data-a="${a}" data-v="${v}">${t}</button>`;
    const ap = ct.esApp(ct.formato(e));
    return { t: y.folio, atras: 1, c: `<div class="t"><div class="x"><b>${h(y.empresa)}</b>${etiqueta(y.estado, TONO[y.estado])}</div><div class="s">${h([y.contacto, y.correo, y.telefono].filter(Boolean).join(' · '))}</div>${y.total ? `<p><b class="verde">${ct.pesos(y.total)} más IVA</b></p>` : ''}${y.enviada ? `<div class="s">Enviada el ${h(y.enviada)}${y.seguimiento ? `. Seguimiento: ${h(y.seguimiento)}` : ''}</div>` : ''}${y.motivo ? `<div class="s">Motivo: ${h(y.motivo)}</div>` : ''}</div>
      ${b('Mandar', 'cotmandar', 'v')}<div class="fila">${b('Ver PDF', 'cotpdf', 'a')}${edita() ? b('Cambiar estado', 'cotestado') : ''}</div>${edita() ? `<h2>${ap ? 'Apartados' : 'Vacantes'}</h2>${y.renglones.map((r, i) => { const c = ct.celdas(r); return `<button class="t" data-a="cotvac" data-v="${i}"><div class="x"><b>${h(c[0])}</b><span>${ct.monto(r) ? ct.pesos(ct.monto(r)) : ''}</span></div><div class="s">${ap ? 'Por 12 meses' : `${h(c[1])} · Garantía: ${h(c[2])}`}</div></button>`; }).join('')}${b(ap ? 'Cambiar apartados y precios' : 'Agregar vacante', 'cotvac', '', 'n')}${ap ? '<p class="g p">Los textos, los términos y las variantes del PDF se cambian en la computadora.</p>' : '<h2>Condiciones</h2>'}${(ap ? [] : Object.entries(NOMC)).map(([q, t]) => `<button class="t" data-a="cotcond" data-k="${q}"><div class="s">${t}</div><b>${h(ct.cual(e, q, y.textos))}</b></button>`).join('')}${b('Cambiar datos del cliente', 'cotdatos')}${b('Hacer una copia', 'cotcopia')}` : ''}${e.puede('borrar') ? b('Borrar', 'cotborrar', 'r') : ''}` };
  }
  const cobros = Object.entries(ct.COBROS).map(([v, t]) => ({ v, t })), VAC = [['puesto', 'Vacante', 'text', [], 1], ['personas', 'Cuántas personas', 'num'], ['sueldo', 'Sueldo mensual', 'num'], ['cobro', 'Cómo cobras', 'elige', cobros], ['valor', 'Cuánto: días, porcentaje o pesos', 'num', [], 1], ['garantia', 'Garantía, en días', 'num']];
  const clientes = () => [...new Set([...eq().filas('clientes.xlsx').map(c => txt(c.Nombre)), ...eq().filas('crm.xlsx').map(c => txt(c.Empresa))].filter(Boolean))].sort(), CLI = () => [['empresa', 'Empresa', 'lista', clientes(), 1], ['contacto', 'Persona a la que va dirigida'], ['correo', 'Correo', 'email'], ['telefono', 'Teléfono', 'tel']];
  const appCot = async y => {                       // la empresa que vende la app: se cotiza por apartado
    const f = ct.formato(eq()), hay = Object.fromEntries((y || {}).renglones?.map(r => [r.puesto, r.valor]) || []), as = f.areas;
    const r = await formulario(y ? 'Apartados y precios' : 'Nueva cotización', [...(y ? [] : CLI()), ...as.map((a, i) => ['a' + i, `${a[1]}: precio por un año. Vacío si no lo lleva`, 'num']), ['equipos', 'Equipos que incluye', 'num']], Object.fromEntries([...as.map((a, i) => ['a' + i, y ? hay[a[1]] ?? '' : a[2]]), ['equipos', (y && y.textos.equipos) || 1]]), 'Guardar', async q => {
      const d = { ...(y || {}), ...q, textos: { ...((y || {}).textos || {}), equipos: Math.max(1, Math.trunc(n.num(q.equipos, 1))) }, renglones: as.map((a, i) => ({ puesto: a[1], personas: 1, cobro: 'fijo', valor: n.num(q['a' + i]), garantia: '12 meses' })).filter(z => z.valor > 0) };
      return { k: await ct.guardar(eq(), d, y ? y.clave : '') };
    });
    if (r) { hecho('Guardada'); if (!y) ir({ v: 'cotizacion', k: r.k }); }
  };
  const guarda = async (y, cambio, aviso = 'Guardado') => { await ct.guardar(eq(), { ...y, ...cambio }, y.clave); hecho(aviso); };
  async function mensaje(y) {                       // elegir como decirlo y compartir el PDF
    const e = eq(), l = ct.mensajes(e, y), k = await elegir('¿Cómo se lo dices?', l.map(([t, s], i) => ({ t, s: s.split('\n\n')[1].slice(0, 90), v: String(i) }))); if (!k) return null;
    const r = await formulario('Tu mensaje', [['m', 'Lo puedes cambiar', 'area', [], 1]], { m: l[+k][1] }, 'Compartir', async q => q, '<p class="g p">El mensaje se copia. En tu app de correo, pégalo si no aparece solo. El PDF ya va adjunto.</p>'); if (!r) return null;
    try { await navigator.clipboard.writeText(r.m); } catch { /* el celular no dejo copiar */ }
    await entregar(ct.nombreArchivo(e, y), ct.pdf(e, y), 'application/pdf', r.m); return true;
  }

  // ----------------------------------------------------------------- legal
  const TABSL = ['Por atender', 'Lo básico', ...le.GRUPOS.filter(g => g !== le.SEG)], TABSS = ['Por atender', 'Lo básico', 'Documentos', 'Accidentes'];
  const vLegal = () => pantalla(false), vSeguridad = () => pantalla(true);
  function pantalla(seg) {
    const e = eq(), k = seg ? 'seguridad' : 'legal', TABS = seg ? TABSS : TABSL, f = F(k, { f: TABS[0] }).f, [l, r] = le.cumplimiento(e, hoy(), seg); let c = '';
    const doc = y => { const [t, s] = le.luz(y); return `<button class="t" data-a="ir" data-v="${k}doc" data-k="${y._t}" data-s="${y.SID}"><div class="x"><b>${h(y.Nombre)}</b>${etiqueta(s, t)}</div><div class="s">${h(y.Tipo)}${txt(y.Version) ? ` · Versión ${h(y.Version)}` : ' · Sin archivo'}</div></button>`; };
    const inc = y => { const q = le.horasStps(y), a = txt(y.Estado) !== 'Resuelto'; return `<button class="t" data-a="legalinc" data-k="${y._t}" data-s="${y.SID}"><div class="x"><b>${h(y.Tipo)}${txt(y.Nombre) ? ': ' + h(y.Nombre) : ''}</b>${etiqueta(!a ? 'Resuelto' : q !== null ? q > 0 ? `${q} h para la STPS` : 'Avisa hoy a la STPS' : 'Abierto', !a ? 'verde' : q !== null ? 'rojo' : 'naranja')}</div><div class="s">${h(y.Fecha)} · ${h(txt(y.Que).slice(0, 110))}</div></button>`; };
    if (f === 'Por atender') c = le.pendientes(e, hoy(), seg).map(p => `<button class="t" data-a="${p.tipo === 'doc' ? 'ir' : 'legalinc'}" data-v="${k}doc" data-k="${p.tabla}" data-s="${p.sid}"><div class="x"><b>${h(p.texto)}</b>${etiqueta(p.nota, p.luz)}</div></button>`).join('') || vacio('Nada pendiente.', 'Aquí sale lo vencido, por vencer o por firmar.');
    else if (f === 'Lo básico') c = `<div class="t"><b class="${r.pct >= 80 ? 'verde' : r.pct >= 40 ? 'naranja' : 'rojo'}" style="font-size:26px">${r.pct === null ? 'Sin datos' : r.pct + '%'}</b><div class="s">${r.bien} de ${r.total} al día. Es una guía, no sustituye a tu abogado.</div></div>` + [...new Set(l.map(y => y.g))].map(g => (seg ? '' : `<h2>${g}</h2>`) + l.filter(y => y.g === g).map(y => `<div class="t"><div class="x"><b>${h(y.n)}</b>${etiqueta(y.estado, y.luz)}</div><div class="s">${h(y.para)}</div><div class="s">${h(y.base)}</div>${y.faltan.length ? `<p class="s naranja">Faltan: ${h(y.faltan.slice(0, 5).join(', '))}${y.faltan.length > 5 ? ` y ${y.faltan.length - 5} más` : ''}</p>` : ''}</div>`).join('')).join('');
    else if (f === 'Accidentes') c = (edita() ? '<button class="b v" data-a="legalinc">Anotar</button>' : '') + (le.incidentes(e).slice(0, 80).map(inc).join('') || vacio('Nada anotado.', 'Anota también lo que casi pasa: así lo evitas.'));
    else c = le.documentos(e, seg ? '' : f, seg).slice(0, 120).map(doc).join('') || vacio('Todavía no hay documentos aquí.', `Se dan de alta en la computadora, en ${seg ? le.SEG : 'Legal'}.`);
    return { t: seg ? le.SEG : 'Legal', atras: 1, c: pes(k, TABS, f) + c };
  }
  const archivos = (l, ar) => le.lista(l).map(a => `<button class="b a" data-a="verdoc" data-ar="${ar}" data-p="${h(a.path)}" data-n="${h(a.nombre)}">Ver ${h(a.nombre)}</button>`).join('');
  const elDoc = ({ k, s }) => { const t = k || le.DOCS, y = eq().fila(t, s); return y && { ...y, _t: t }; };
  function vDoc({ k, s }) {
    const e = eq(), y = elDoc({ k, s }); if (!y) return { t: 'Documento', atras: 1, c: vacio('Este documento ya no existe.') };
    const [t, q] = le.luz(y), vs = le.versiones(e, txt(y.Clave)), da = (a, b) => txt(b) ? `<div class="s">${a}: ${h(b)}</div>` : '';
    return { t: 'Documento', atras: 1, c: `<div class="t"><div class="x"><b>${h(y.Nombre)}</b>${etiqueta(q, t)}</div>${da('Tipo', y.Tipo)}${da('Con', y.Parte)}${da('Desde', y.Inicio)}${da('Vence', y.Vence)}${da('Responsable', y.Responsable)}${da('Notas', y.Notas)}</div>${edita() ? `<button class="b v" data-a="legalver">${vs.length ? 'Subir versión nueva' : 'Subir el archivo'}</button>` : ''}<h2>Versiones</h2>${vs.map(v => `<div class="t"><b>Versión ${h(v.Version)}</b><div class="s">${h(v.Fecha)} · ${h(v.Quien)}${txt(v.Cambios) ? ' · ' + h(v.Cambios) : ''}</div>${archivos(v.Archivos, v._t === le.SVERS ? 'rrhh' : 'legal')}</div>`).join('') || vacio('Todavía sin archivo.')}` };
  }
  function vPub() {
    const e = eq(), falta = new Set(le.porLeer(e).map(y => y.SID)), l = le.publicados(e).sort((a, z) => falta.has(z.SID) - falta.has(a.SID));
    return { t: 'Documentos del equipo', atras: 1, c: l.map(y => `<div class="t"><div class="x"><b>${h(y.Nombre)}</b>${etiqueta(falta.has(y.SID) ? 'Te falta leerlo' : 'Ya lo leíste', falta.has(y.SID) ? 'naranja' : 'verde')}</div><div class="s">${h(y.Tipo)} · Versión ${h(y.Version)} del ${h(y.Fecha)}</div>${archivos(y.Archivos, 'general')}${falta.has(y.SID) ? `<button class="b v" data-a="pubLeido" data-s="${y.SID}">Ya lo leí</button>` : ''}</div>`).join('') || vacio('Todavía no hay documentos publicados.', 'Aquí llegan el reglamento, los manuales y las políticas de tu empresa.') };
  }

  // -------------------------------------------------------- equipo asignado
  function vEquipo() {
    const e = eq(), f = F('equipoa', { f: 'Todo' }).f, r = le.resumenEq(e), l = le.equipos(e).filter(y => f === 'Todo' || y.Estado === f), col = { Disponible: 'verde', Asignado: 'azul', 'En reparación': 'naranja', Perdido: 'rojo' };
    return { t: 'Equipo asignado', atras: 1, c: `<div class="kp"><div class="t azul"><span class="g p">Con alguien</span><big>${r.asignado}</big><span class="p">de ${r.total}</span></div><div class="t verde"><span class="g p">Disponibles</span><big>${r.disponible}</big><span class="p">Todo vale ${ct.pesos(r.valor)}</span></div></div>` + pes('equipoa', ['Todo', ...le.ESTADOS_EQ], f)
      + (l.slice(0, 150).map(y => `<button class="t" data-a="eqmover" data-s="${y.SID}"><div class="x"><b>${h(y.Descripcion)}</b>${etiqueta(y.Estado, col[y.Estado] || '')}</div><div class="s">${h([y.Tipo, y.Nombre && `Lo tiene ${txt(y.Nombre)} desde el ${txt(y.Desde)}`, y.Serie && `Serie ${txt(y.Serie)}`].filter(Boolean).join(' · '))}</div></button>`).join('') || vacio('Nada aquí.', 'Los aparatos se dan de alta en la computadora: Personal, Equipo.')) };
  }

  const A = {
    ofpes: ({ k, v }) => { x.filtros()[k] = { f: v }; pintar(true); },
    cotnueva: async () => { if (ct.esApp(ct.formato(eq()))) return appCot(null); const r = await formulario('Nueva cotización', [...CLI(), ...VAC], { personas: 1, cobro: 'dias', valor: 24, garantia: 60 }, 'Guardar', async q => ({ k: await ct.guardar(eq(), { ...q, renglones: [q] }) })); if (r) { hecho('Guardada'); ir({ v: 'cotizacion', k: r.k }); } },
    cotdatos: async () => { const y = cot(); await formulario('Datos del cliente', [...CLI(), ['vigencia', 'Vigencia en días', 'num'], ['notas', 'Notas que salen en el PDF', 'area']], { ...y, vigencia: y.vigencia || ct.formato(eq()).vigencia }, 'Guardar', async q => { await guarda(y, q); return 1; }); },
    cotvac: async ({ v }) => { if (ct.esApp(ct.formato(eq()))) return appCot(cot()); const y = cot(), i = v === 'n' ? -1 : +v; if (i >= 0 && y.renglones.length > 1) { const o = await elegir(y.renglones[i].puesto, [{ t: 'Cambiar', v: 'c' }, { t: 'Quitar', v: 'q' }]); if (!o) return; if (o === 'q') return guarda(y, { renglones: y.renglones.filter((_, j) => j !== i) }, 'Quitada'); }
      await formulario(i < 0 ? 'Agregar vacante' : 'Vacante', VAC, i < 0 ? { personas: 1, cobro: 'dias', valor: 24, garantia: 60 } : y.renglones[i], 'Guardar', async q => { const l = [...y.renglones]; if (i < 0) l.push(q); else l[i] = q; await guarda(y, { renglones: l }); return 1; }); },
    cotcond: async ({ k }) => { const y = cot(), e = eq(), v = await elegir(NOMC[k], Object.entries(ct.condiciones(e, k)).map(([t]) => ({ t, v: t })), ct.cual(e, k, y.textos)); if (v) await guarda(y, { textos: ct.aplicar(e, k, v, y.textos) }, 'Cambiado'); },
    cotpdf: async () => { const y = cot(), e = eq(); await entregar(ct.nombreArchivo(e, y), ct.pdf(e, y), 'application/pdf'); },
    cotgeneral: async () => { ct.pdf(eq()); const vs = ct.esApp(ct.formato(eq())) ? ct.variantes(ct.formato(eq())) : null, cual = vs ? await elegir('¿Qué variante del PDF?', Object.keys(vs).map(t => ({ t, v: t })), 'Completa') : ''; if (vs && !cual) return; const r = await formulario('¿Para quién es?', [['empresa', 'Empresa a la que va', 'lista', clientes()], ['contacto', 'Persona a la que va dirigida']], {}, 'Seguir', async q => q, '<p class="g p">Es opcional y sale en el PDF. Si lo dejas vacío, dice «Estimado cliente».</p>'); if (r) await mensaje(r.empresa || r.contacto || vs ? { general: true, empresa: r.empresa || '', contacto: r.contacto || '', textos: vs ? vs[cual] : {} } : null); },
    cotmandar: async () => { const y = cot(); if (await mensaje(y) && edita() && ['Borrador', 'Enviada'].includes(y.estado) && await confirmar('¿Ya la mandaste?', 'Queda como enviada y te recuerdo llamar en 3 días.', 'Sí, ya la mandé')) { await ct.marcar(eq(), y.clave, 'Enviada'); hecho('Queda como enviada'); } },
    cotestado: async () => { const y = cot(), v = await elegir('¿Cómo va?', ct.ESTADOS.map(t => ({ t, v: t })), y.estado); if (!v || v === y.estado) return;
      if (v === 'Aceptada') { if (!await confirmar('¡Aceptada!', 'Se guarda el cliente si no está, se abren sus vacantes y queda su contrato por firmar, según tus áreas.', 'Aceptar')) return; const r = await ct.aceptar(eq(), y.clave); return hecho(r.length ? r.join(', ') : 'Aceptada'); }
      let m = ''; if (v === 'No aceptada') { const r = await formulario('¿Por qué no?', [['m', 'Motivo, por ejemplo: precio']], {}, 'Guardar', async q => q); if (!r) return; m = r.m; } await ct.marcar(eq(), y.clave, v, m); hecho('Guardado'); },
    cotcopia: async () => { const y = cot(), k = await ct.guardar(eq(), y); hecho('Copia lista'); ir({ v: 'cotizacion', k }); },
    cotborrar: async () => { const y = cot(); if (await confirmar(`¿Borrar ${y.folio}?`, 'Se borra en todos tus equipos.', 'Sí, borrar', 1)) { await eq().borrar(ct.COT, y.sid); history.back(); hecho('Borrada'); } },
    legalver: async () => { const e = eq(), y = elDoc(cima()), seg = y._t === le.SDOCS, a = await pedirArchivo('image/*,.pdf,.doc,.docx'); if (!a) return; const r = await formulario('Versión nueva', [['c', '¿Qué cambió?']], {}, 'Guardar', async q => q); if (!r) return; nota('Guardando…'); const im = a.type.startsWith('image/'), ext = im ? 'jpg' : ((a.name.match(/\.(\w{1,8})$/) || [])[1] || 'pdf').toLowerCase(), path = await e.adjuntar(seg ? 'rrhh' : 'legal', seg ? 'seguridad_archivos' : 'legal_archivos', im ? await foto(a) : await crudoDe(a), ext); await le.nuevaVersion(e, y, path, im ? `${txt(y.Nombre)}.jpg` : a.name, r.c); hecho('Versión guardada'); },
    legalinc: async ({ s, k }) => { const e = eq(), tb = k || le.SINC, y = s ? e.fila(tb, s) : {}; if (s && !edita()) return; const g = e.tiene('rrhh') ? d.nodos(e).filter(q => txt(q.Tipo) === 'Persona') : [];
      if (await formulario(s ? txt(y.Tipo) : 'Anotar', [['Tipo', 'Qué fue', 'elige', le.TIPOS_INC], ['Que', 'Qué pasó o qué viste', 'area', [], 1], ['Fecha', 'Fecha', 'fecha', [], 1], ['Hora', 'Hora, por ejemplo 14:30'], ['Lugar', 'Dónde'], ['Nombre', 'Persona, si hubo', 'lista', g.map(q => txt(q.Nombre)).sort()], ['Accion', 'Qué se hará para que no se repita', 'area'], ['Responsable', 'Quién lo resuelve'], ['Compromiso', 'Para cuándo', 'fecha'], ['Aviso', 'Se avisó a STPS o IMSS el'], ['Estado', 'Situación', 'elige', ['Abierto', 'Resuelto']]], s ? y : { Tipo: le.TIPOS_INC[2], Fecha: fmt(hoy()), Estado: 'Abierto' }, 'Guardar', async q => {
        if (deFecha(q.Fecha) > hoy()) throw new Aviso('La fecha no puede ser futura.'); if (q.Hora && !/^([01]?\d|2[0-3]):[0-5]\d$/.test(q.Hora)) throw new Aviso('Escribe la hora así: 14:30.');
        if (q.Estado === 'Resuelto' && !q.Accion) throw new Aviso('Antes de cerrarlo, escribe qué se hizo para que no se repita.'); if (q.Estado === 'Resuelto' && q.Tipo === 'Accidente' && !q.Aviso) throw new Aviso('Falta anotar cuándo se avisó a la STPS o al IMSS.');
        const p = g.find(z => txt(z.Nombre) === q.Nombre), f = { ...q, Persona: p ? txt(p.Clave) : '' }; if (s) await e.cambiar(tb, s, f); else await e.agregar(le.SINC, { ...f, Clave: n.id(10), Quien: le.yo(e) }); return 1; }, '<p class="g p">Un accidente se avisa a la STPS en 72 horas. Avisar al IMSS también cuenta.</p>')) hecho('Guardado'); },
    pubLeido: async ({ s }) => { const e = eq(); await le.leer(e, e.fila(le.PUB, s)); hecho('Gracias'); },
    eqmover: async ({ s }) => { const e = eq(), y = le.equipos(e).find(q => q.SID === s); if (!edita()) return;
      if (y.Estado === 'Asignado') { if (await formulario(`Regresó: ${txt(y.Descripcion)}`, [['e', 'Cómo queda', 'elige', le.ESTADOS_EQ.filter(q => q !== 'Asignado')], ['c', 'Condición', 'elige', le.CONDICIONES], ['t', 'Detalle']], { e: 'Disponible', c: 'Bueno' }, 'Guardar', async q => { await le.regresar(e, y, q.e, q.c, q.t); return 1; })) hecho('Guardado'); }
      else if (y.Estado === 'Disponible') { if (await formulario(`Entregar: ${txt(y.Descripcion)}`, [['p', 'Quién lo recibe', 'lista', d.nodos(e).filter(q => txt(q.Tipo) === 'Persona').map(q => txt(q.Nombre)).sort(), 1], ['c', 'Condición', 'elige', le.CONDICIONES], ['t', 'Detalle']], { c: 'Bueno' }, 'Entregar', async q => { await le.entregar(e, y, q.p, q.c, q.t); return 1; }, '<p class="g p">La responsiva para firmar se imprime en la computadora.</p>')) hecho('Entregado'); }
      else nota('Cámbialo a disponible en la computadora para entregarlo.'); },
  };
  const pend = seg => eq().tiene(seg ? 'rrhh' : 'legal') ? le.pendientes(eq(), hoy(), seg) : [], cuenta = seg => q => pend(seg).filter(p => !q || p.luz === q).length, uno = seg => () => (pend(seg)[0] || {}).texto || '';
  return { A, V: { cotizaciones: vLista, cotizacion: vCot, legal: vLegal, legaldoc: vDoc, seguridad: vSeguridad, seguridaddoc: vDoc, documentos: vPub, equipoasignado: vEquipo }, seguir: () => ct.porSeguir(eq()).length, legal: cuenta(false), primero: uno(false), seguridad: cuenta(true), primeroSeg: uno(true), leer: () => le.porLeer(eq()).length,
    contratos: nombre => { const l = le.documentos(eq(), '', false).filter(y => txt(y.Tipo) === 'Contrato de cliente' && le.simple(y.Parte) === le.simple(nombre)); return `<h2>Contrato en Legal</h2>${l.map(y => { const [t, s] = le.luz(y); return `<button class="t" data-a="ir" data-v="legaldoc" data-k="${y._t}" data-s="${y.SID}"><div class="x"><b>${h(y.Nombre)}</b>${etiqueta(s, t)}</div></button>`; }).join('') || '<p class="g">Todavía no tiene.</p>'}`; } };
}
