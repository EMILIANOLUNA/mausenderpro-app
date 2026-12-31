// Que atender primero, que se espera y por que. Igual que datos/inteligencia.py; prueba_celular.py compara los dos.
import * as av from './avisos.js';
import * as n from './nucleo.js';
import * as d from './datos.js';
import * as rp from './reportes.js';
import * as re_ from './reclutar.js';
import * as co from './correo.js';
import * as au from './ausencias.js';
const { txt: t, num, deFecha, dias, hoy } = n, { red, dinero, mas } = rp;
const pl = (k, a, b) => `${k.toLocaleString('en-US')} ${k === 1 ? a : b}`, menor = (a, b) => a < b ? -1 : a > b ? 1 : 0, g = v => String(+v.toPrecision(6));
const mediana = l => { const s = [...l].sort((a, z) => a - z), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const FIN = new Date(2999, 0, 1), EXITO = ['Cita agendada', 'Venta cerrada'], INTERES = new Set(['cierre', 'cita', 'precio', 'vacante', 'informes'].map(k => co.info(k).n));

export function cobranza(eq) {
  const h = hoy(), x = rp.finanzas(eq, null, FIN), at = new Map();
  for (const f of x.ingresos) if (f._c && f._v) { if (!at.has(f._k)) at.set(f._k, []); at.get(f._k).push(dias(f._v, f._c)); }
  const todos = [...at.values()].flat(), general = todos.length ? mediana(todos) : 0;
  const r = x.abiertas.map(f => {
    const p = at.get(f._k) || [], a = p.length >= 3 ? mediana(p) : general, base = f._v || mas(f._e || h, 30), tarde = dias(base, h); let e = mas(base, red(Math.max(0, a)));
    if (e < h) e = mas(h, Math.max(7, red(tarde / 2)));
    return { cliente: f._k, folio: t(f.Folio), debe: f._d, atraso: Math.max(0, tarde), esperada: e, costumbre: red(a), propio: p.length >= 3 };
  }).sort((a, z) => z.atraso - a.atraso || z.debe - a.debe);
  const sm = l => red(l.reduce((s, y) => s + y, 0), 2), en = k => sm(r.filter(y => y.esperada <= mas(h, k)).map(y => y.debe)), seis = mas(h, -182), tr = f => f > seis && f <= h;
  const ing = x.ingresos.filter(f => tr(f._c)).reduce((s, f) => s + f._m, 0) / 6, gas = x.gastos.filter(y => tr(y._f)).reduce((s, y) => s + y._m, 0) / 6;
  return { facturas: r, total: sm(r.map(y => y.debe)), vencido: sm(r.filter(y => y.atraso > 0).map(y => y.debe)), en30: en(30), en60: en(60), ingreso_mes: red(ing, 2), gasto_mes: red(gas, 2), queda30: red(en(30) - gas, 2), casos: todos.length, costumbre: red(general) };
}
export function clientes(eq) {
  const h = hoy(), por = new Map();
  for (const f of rp.finanzas(eq, null, FIN).emitidas) if (f._e && f._e <= h) { if (!por.has(f._k)) por.set(f._k, []); por.get(f._k).push(f); }
  const sm = (l, a, z) => l.filter(f => f._e > mas(h, -z) && f._e <= mas(h, -a)).reduce((s, f) => s + f._m, 0), anio = new Map([...por].map(([k, l]) => [k, sm(l, 0, 365)])), total = [...anio.values()].reduce((a, b) => a + b, 0);
  return [...por].map(([k, l]) => {
    const fs = [...new Set(l.map(f => +f._e))].sort((a, z) => a - z).map(x => new Date(x)), cada = fs.length >= 4 ? mediana(fs.slice(1).map((z, i) => dias(fs[i], z))) : null, sin = dias(fs.at(-1), h), u = sm(l, 0, 90), p = sm(l, 90, 180);
    return { cliente: k, anio: red(anio.get(k), 2), parte: total ? red(100 * anio.get(k) / total, 1) : 0, cada: cada ? red(cada) : null, sin, dormido: !!(cada && sin > Math.max(30, cada * 2)), baja: p && u < p * .6 && p >= total * .03 ? red(100 * (p - u) / p) : 0 };
  }).sort((a, z) => z.anio - a.anio || menor(a.cliente, z.cliente));
}
const piso = (e, k, z = 1.28) => { const p = e / k; return red(100 * Math.max(0, (p + z * z / (2 * k) - z * Math.sqrt(p * (1 - p) / k + z * z / (4 * k * k))) / (1 + z * z / k)), 2); };
// lo que se aprende de las tipificaciones: igual que datos/tipificaciones.py
export function aprende(eq) {
  const por = new Map();
  for (const f of eq.filas('tipificaciones.xlsx')) { const k = t(f.Correo).toLowerCase(), c = por.get(k) || { p: '', r: '', h: null, fin: '' }; c.p = t(f.Pedia) || c.p; c.r = t(f.Respuesta) || c.r; if (t(f.Horas)) c.h = num(f.Horas); c.fin = t(f.Resultado); por.set(k, c); }
  const junta = q => { const m = new Map(); for (const c of por.values()) { const k = q(c); if (!k) continue; const y = m.get(k) || [0, 0]; y[0]++; if (EXITO.includes(c.fin)) y[1]++; m.set(k, y); } return [...m].filter(([, y]) => y[0] >= 5).map(([k, [a, e]]) => ({ k, casos: a, exito: e, tasa: red(100 * e / a, 1), piso: piso(e, a) })).sort((a, z) => z.piso - a.piso || menor(a.k, z.k)); };
  return { contactos: por.size, pedia: junta(c => c.p), respuesta: junta(c => c.r), rapidez: junta(c => c.h === null ? '' : c.h < 4 ? 'En menos de 4 horas' : c.h < 24 ? 'El mismo día' : 'Después de un día') };
}
export function ventas(eq) {
  const pidio = new Map(); for (const f of eq.filas('tipificaciones.xlsx')) if (t(f.Pedia)) pidio.set(t(f.Correo).toLowerCase(), t(f.Pedia));
  const h = hoy(), crm = eq.filas('crm.xlsx'), citas = new Set(eq.filas('citas.xlsx').filter(c => t(c.Estado) !== 'Cancelada' && deFecha(c.Fecha) >= h).map(c => t(c.Correo).toLowerCase())), cal = [], q = c => t(c.Resultado), m = c => t(c.Correo).toLowerCase();
  for (const c of crm) {
    if (!['Seguimiento pendiente', 'Cita agendada'].includes(q(c)) || !m(c) || citas.has(m(c))) continue;
    const u = [deFecha(c.Fecha), deFecha(c['Ultimo seguimiento'])].filter(Boolean).sort((a, z) => z - a)[0], k = Math.trunc(num(c['Seguimientos enviados'])), ds = u ? dias(u, h) : 60, ci = q(c) === 'Cita agendada';
    const p = (ci ? 60 : 45) + (ds >= 3 && ds <= 14 ? 25 : ds <= 30 ? 15 : ds <= 60 ? 0 : ds <= 120 ? -15 : -30) - 12 * Math.max(0, k - 2) + (INTERES.has(pidio.get(m(c))) ? 12 : 0);
    if (ds < 3 || p < 25) continue;
    cal.push({ correo: m(c), nombre: t(c.Nombre), empresa: t(c.Empresa), puntos: Math.max(0, Math.min(100, p)), porque: (ci ? 'Tuvo cita y no hay otra en la Agenda' : 'Quedó en seguimiento') + `, hace ${pl(ds, 'día', 'días')}` + (k >= 2 ? `. Ya le insististe ${k} veces` : '') + (INTERES.has(pidio.get(m(c))) ? `. En su correo: ${pidio.get(m(c)).toLowerCase()}` : ''), dias: ds });
  }
  cal.sort((a, z) => z.puntos - a.puntos || a.dias - z.dias || menor(a.correo, z.correo));
  const ex = new Set(crm.filter(c => EXITO.includes(q(c))).map(m)), hs = new Map(), ps = new Map(), sube = (r, k, e) => { const y = r.get(k) || [0, 0]; y[0]++; if (e) y[1]++; r.set(k, y); };
  for (const x of eq.filas('log_envios.xlsx')) { const z = t(x.Hora).split(':')[0]; if (/^\d+$/.test(z) && +z < 24 && !t(x.Estado).includes('❌')) sube(hs, +z, ex.has(m(x))); }
  for (const c of crm) if (t(c['Plantilla usada'])) sube(ps, t(c['Plantilla usada']), EXITO.includes(q(c)));
  const cu = k => crm.filter(c => q(c) === k).length;
  return { calientes: cal, horas: [...hs].filter(([, y]) => y[0] >= 30).map(([k, [a, e]]) => ({ hora: k, envios: a, exito: e, tasa: red(100 * e / a, 1), piso: piso(e, a) })).sort((a, z) => z.piso - a.piso || z.envios - a.envios || a.hora - z.hora),
    plantillas: [...ps].filter(([, y]) => y[0] >= 5).map(([k, [a, e]]) => ({ plantilla: k, usos: a, exito: e, tasa: red(100 * e / a, 1), piso: piso(e, a) })).sort((a, z) => z.piso - a.piso || menor(a.plantilla, z.plantilla)),
    contactos: crm.length, citas: cu('Cita agendada'), ventas: cu('Venta cerrada'), seguimiento: cu('Seguimiento pendiente'), no: cu('No interesado'), envios: [...hs.values()].reduce((s, y) => s + y[0], 0), aprende: aprende(eq) };
}
export function reclutamiento(eq) {
  const cs = eq.filas('candidatos.xlsx'), fin = cs.filter(c => !re_.ACTIVAS.includes(t(c.Estatus))), con = c => re_.CONTRATO.includes(t(c.Estatus)) || !!deFecha(c['Fecha contratacion']), k = fin.filter(con).length, e = fin.filter(c => con(c) || ['si', 'sí'].includes(t(c['Acudio entrevista']).toLowerCase())).length, a = cs.filter(re_.viva), en = a.filter(c => t(c.Estatus) !== 'Contacto').length, mot = new Map();
  for (const c of cs) for (const l of t(c.Notas).split('\n')) if (l.startsWith('Motivo: ')) { const m = l.slice(8).trim(); mot.set(m, (mot.get(m) || 0) + 1); }
  return { activos: a.length, en_entrevista: en, esperados: fin.length >= 20 && e ? red((a.length - en) * k / fin.length + en * k / e, 1) : null, casos: fin.length, llega: fin.length ? red(100 * e / fin.length, 1) : null, contrata: e ? red(100 * k / e, 1) : null,
    motivos: [...mot].sort((x, z) => z[1] - x[1] || menor(x[0], z[0])).slice(0, 5), vacantes: re_.vacantes(eq), hoy: re_.hoyToca(eq).length };
}
export function prioridades(eq) {
  const h = hoy(), r = [], pon = (area, urg, que, porque, ir, pesos = 0) => r.push({ area, urg, que, porque, ir, dinero: red(pesos, 2) });
  const cs = eq.filas('citas.xlsx').filter(c => +(deFecha(c.Fecha) || 0) === +h && t(c.Estado) !== 'Cancelada').sort((a, z) => menor(t(a.Hora), t(z.Hora)));
  if (cs.length) pon('Agenda', 5, `Tienes ${pl(cs.length, 'cita', 'citas')} hoy`, cs.slice(0, 3).map(c => `${t(c.Hora).slice(0, 5)} ${t(c.Nombre) || t(c.Empresa)}`).join(', '), ['agenda', '']);
  for (const a of av.lista(eq).filter(y => y.tocan.length && ['baja', 'solicitud', 'riesgo', 'conducta'].includes(y.q)).slice(0, 4)) { const i = av.TIPOS[a.q]; pon(av.NOMBRE[a.tocan[0]], i.urg, `${i.n}: ${a.persona}`, i.pide[a.tocan[0]], ['avisos', '']); }
  if (eq.tiene('ventas')) {
    const u = co.porContestar(eq).filter(c => c.urg >= 5), top = ventas(eq).calientes.filter(c => c.puntos >= 60);
    if (u.length) pon('Ventas', 5, `Contesta ${pl(u.length, 'correo importante', 'correos importantes')}`, u.slice(0, 3).map(c => `${c.nombre}: ${co.info(c.tipo).n.toLowerCase()}`).join(', '), ['correos', '']);
    if (top.length) pon('Ventas', 4, `Escríbele a ${pl(top.length, 'contacto con interés', 'contactos con interés')}`, top.slice(0, 3).map(c => c.empresa || c.nombre || c.correo).join(', ') + '. Pasaron entre 3 y 30 días, que es cuando conviene insistir.', ['inteligencia', 'Ventas']);
  }
  if (eq.tiene('facturacion')) {
    const c = cobranza(eq), mal = new Map();
    for (const x of c.facturas) if (x.atraso > 0) { const z = mal.get(x.cliente) || [0, 0, 0]; mal.set(x.cliente, [z[0] + x.debe, Math.max(z[1], x.atraso), z[2] + 1]); }
    for (const [k, [debe, atraso, cu]] of [...mal].sort((a, z) => z[1][0] * Math.min(z[1][1], 90) - a[1][0] * Math.min(a[1][1], 90) || menor(a[0], z[0])).slice(0, 3)) pon('Finanzas', atraso > 30 ? 5 : 4, `Cobra a ${k}: ${dinero(debe)}`, `${pl(cu, 'factura vencida', 'facturas vencidas')}, la más vieja de ${pl(atraso, 'día', 'días')}.`, ['facturacion', k], debe);
    if (c.casos >= 10 && c.gasto_mes && c.queda30 < 0) pon('Finanzas', 5, `Podrían faltarte ${dinero(-c.queda30)} en 30 días`, `Se espera cobrar ${dinero(c.en30)} y gastas ${dinero(c.gasto_mes)} al mes en promedio.`, ['inteligencia', 'Dinero'], -c.queda30);
    const v = eq.tiene('ventas');
    for (const x of clientes(eq)) if (x.dormido) pon(v ? 'Ventas' : 'Finanzas', 3, `${x.cliente} dejó de pedirte`, `Facturaba cada ${x.cada} días y lleva ${x.sin}. En el año sumó ${dinero(x.anio)}.`, [v ? 'clientes' : 'facturacion', x.cliente], x.anio);
  }
  if (eq.tiene('rrhh')) {
    const x = reclutamiento(eq);
    for (const v of x.vacantes.filter(v => v.color === 'rojo').slice(0, 3)) pon('Recursos Humanos', 4, `Vacante atrasada: ${v.puesto}` + (v.empresa ? ` para ${v.empresa}` : ''), v.dice, ['reclutamiento', 'Por vacante']);
    if (x.hoy) pon('Recursos Humanos', 3, `${pl(x.hoy, 'candidato espera', 'candidatos esperan')} tu siguiente paso`, 'Mensajes, entrevistas por confirmar y decisiones, ya en orden.', ['reclutamiento', 'Hoy']);
    for (const v of au.atencion(eq).filter(v => v.nivel === 'rojo').slice(0, 2)) pon('Recursos Humanos', 4, `Platica con ${v.nombre}`, v.dice, ['personal', 'Ausencias']);
    const ge = eq.filas('organigrama.xlsx').filter(z => { const i = deFecha(z.Ingreso); return t(z.Tipo) !== 'Vacante' && !deFecha(z.Baja) && i && dias(i, h) >= 60 && dias(i, h) < 90; });
    if (ge.length) pon('Recursos Humanos', 2, `${pl(ge.length, 'persona está', 'personas están')} por cumplir 90 días`, ge.slice(0, 3).map(z => t(z.Nombre)).join(', ') + '. Es cuando más gente se va: platica con cada una.', ['personal', 'Organigrama']);
  }
  if (eq.tiene('almacen')) { const b = d.almacen(eq).productos.filter(p => p.bajo); if (b.length) pon('Almacén', 3, `${pl(b.length, 'producto', 'productos')} por resurtir`, b.slice(0, 3).map(p => t(p.Nombre)).join(', '), ['almacen', '']); }
  return r.sort((a, z) => z.urg - a.urg || z.dinero - a.dinero || menor(a.area, z.area) || menor(a.que, z.que));
}
export function hallazgos(eq) {
  const h = hoy(), r = [];
  if (eq.tiene('facturacion')) {
    const cl = clientes(eq), c = cobranza(eq);
    if (cl.length > 1 && cl[0].parte >= 35) r.push([`${cl[0].cliente} es ${g(cl[0].parte)}% de lo que facturaste en un año. Si se va, pierdes ${dinero(cl[0].anio / 12)} al mes. Busca otro cliente grande.`, 'ojo']);
    for (const x of cl) if (x.baja && !x.dormido) r.push([`${x.cliente} bajó ${x.baja}% en los últimos 90 días. Pregúntale qué cambió antes de que se vaya.`, 'mal']);
    if (c.casos >= 10) r.push([`Tus clientes te pagan ${c.costumbre <= 0 ? 'a tiempo' : pl(c.costumbre, 'día', 'días') + ' después de vencer'}, en general. Sale de ${c.casos} facturas cobradas.`, c.costumbre <= 5 ? 'bien' : 'ojo']);
  }
  if (eq.tiene('ventas')) {
    const v = ventas(eq), m = v.horas[0], p = v.plantillas[0];
    if (m && m.exito) r.push([`Tu mejor hora para enviar es a las ${m.hora}:00: ${g(m.tasa)}% de esos correos terminó en cita o venta, contra ${g(red(100 * v.horas.reduce((s, x) => s + x.exito, 0) / v.horas.reduce((s, x) => s + x.envios, 0), 1))}% en general.`, 'bien']);
    if (v.plantillas.length > 1 && p.exito) r.push([`La plantilla ${p.plantilla} es la que mejor te funciona: ${p.exito} de ${p.usos} llegaron a cita o venta.`, 'bien']);
    const q = v.aprende, b = q.respuesta[0], a1 = q.rapidez.find(x => x.k === 'En menos de 4 horas'), z1 = q.rapidez.find(x => x.k === 'Después de un día');
    if (b && b.exito) r.push([`Contestar con ${b.k} es lo que mejor te funciona: ${b.exito} de ${b.casos} llegaron a cita o venta.`, 'bien']);
    if (a1 && z1 && a1.tasa > z1.tasa) r.push([`Contestar en menos de 4 horas te da ${g(a1.tasa)}% de citas o ventas. Después de un día baja a ${g(z1.tasa)}%.`, 'bien']);
  }
  if (eq.tiene('rrhh')) {
    const x = reclutamiento(eq);
    if (x.casos >= 20 && x.contrata !== null) {
      if (x.llega < 40) r.push([`De cada 100 candidatos solo ${g(x.llega)} llegan a entrevista. Confirmar un día antes por WhatsApp es lo que más ayuda.`, 'mal']);
      else if (x.contrata < 30) r.push([`De cada 100 entrevistados contratas ${g(x.contrata)}. Filtra sueldo, horario y distancia antes de citar.`, 'mal']);
    }
    if (x.motivos.length && x.motivos[0][1] >= 3) r.push([`El motivo más común para perder candidatos es: ${x.motivos[0][0].toLowerCase()} (${x.motivos[0][1]} casos).`, 'ojo']);
    const y = rp.tablero(eq, mas(h, -364), h), q = y.general.r;
    if (q.temprana !== null && q.con >= 5 && q.temprana > y.metas.temprana) r.push([`${g(q.temprana)}% de tus bajas ocurrió antes de 90 días. Revisa la selección y la primera semana.`, 'mal']);
    const p = y.departamentos.filter(z => z[1].r.bajas >= 2).sort((a, z) => z[1].r.bajas - a[1].r.bajas || menor(z[0], a[0]))[0];
    if (p && p[1].r.bajas >= q.bajas / 2) r.push([`${p[0]} concentra ${p[1].r.bajas} de las ${q.bajas} bajas del año. Empieza por ahí.`, 'mal']);
    const f = au.medir(eq, mas(h, -89), h);
    if (f.tasa !== null && f.perdidos >= 5) r.push([`Tu ausentismo de los últimos 90 días es ${g(f.tasa)}% y tu meta es ${g(y.metas.ausentismo)}%. El día que más se falta es ${au.DIAS[f.por_dia.indexOf(Math.max(...f.por_dia))].toLowerCase()}.`, f.tasa <= y.metas.ausentismo ? 'bien' : 'mal']);
  }
  return r;
}
