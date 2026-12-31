// SAT en el celular: facturas, compras, borradores y ¿Qué te pasó? Repite saldo() y sumas() de datos/cfdi.py; prueba_celular.py compara. Timbrar y mandar al SAT va en la computadora.
import * as n from './nucleo.js';
import { REGIMENES, USOS, USOS_REG, IVAS, GASTOS, CASOS_SAT, CLAVES_SAT, METODOS, TIPOS_CFDI, SOCIEDAD } from './textos_fiscal.js';
const { txt, num, Aviso } = n;
export const EMI = 'cfdi_emitidos.xlsx', REC = 'cfdi_recibidos.xlsx', PAG = 'cfdi_pagos.xlsx', AJ = 'datos/fiscal.json';
const VIVA = ['Vigente', 'Cancelación en espera'], r2 = v => { const x = num(v), s = x < 0 ? -1 : 1; return s * Math.round((Math.abs(x) + 1e-9) * 100) / 100; };
export const datos = x => { try { return JSON.parse(txt(x.Datos) || '{}'); } catch { return {}; } };
export function saldos(eq) {                      // {UUID: lo que falta por cobrar}
  const p = {}, no = {}, r = {}, l = eq.filas(EMI);
  for (const x of eq.filas(PAG)) if (txt(x.Estado) !== 'Cancelada') p[txt(x.Documento)] = (p[txt(x.Documento)] || 0) + r2(x.Importe);
  for (const x of l) if (txt(x.Tipo) === 'E' && VIVA.includes(txt(x.Estado))) for (const u of (datos(x).relacion || {}).uuids || []) no[u] = (no[u] || 0) + r2(x.Total);
  for (const x of l) { const u = txt(x.UUID); r[x.SID] = txt(x.Tipo) !== 'I' || !VIVA.includes(txt(x.Estado)) || txt(x.Cobrada) ? 0 : Math.max(0, r2(r2(x.Total) - (p[u] || 0) - (no[u] || 0))); }
  return r;
}
export const pagadaCon = (eq, x) => eq.filas(PAG).filter(p => txt(p.Documento) === txt(x.UUID || x.Clave) && txt(p.Estado) !== 'Cancelada');
export function sumas(l) {
  let s = 0, i = 0; for (const c of l) { const q = r2(num(c.cantidad || 1) * num(c.precio)); s += q; i += r2(q * num((IVAS[c.iva || 'IVA 16%'] || [])[1])); }
  return { subtotal: r2(s), iva: r2(i), total: r2(s + i) };
}
export const razon = v => txt(v).toUpperCase().replace(/\s+/g, ' ').replace(new RegExp(SOCIEDAD), '').trim();
export function clientes(eq) { const r = {}; for (const x of [...eq.filas(EMI)].sort((a, z) => txt(z.Fecha).localeCompare(txt(a.Fecha)))) { const c = datos(x).cliente; if (c && c.rfc && !r[c.rfc]) r[c.rfc] = c; } return r; }
export async function borrador(eq, q) {           // queda sin folio: se lo pone la computadora al terminarla
  const rfc = txt(q.rfc).toUpperCase().replace(/[\s-]/g, ''), reg = txt(q.regimen);
  if (!/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(rfc)) throw new Aviso('Revisa el RFC: son 12 letras y números si es empresa, 13 si es persona.');
  if (!/^\d{5}$/.test(txt(q.cp))) throw new Aviso('El código postal son 5 números, los de su constancia.');
  if (!(num(q.precio) > 0)) throw new Aviso('Escribe el precio, sin IVA.');
  const c = [{ descripcion: txt(q.descripcion), cantidad: num(q.cantidad) || 1, precio: num(q.precio), clave: txt(q.clave), unidad: 'E48', iva: q.iva || 'IVA 16%', ret_iva: 'No retiene IVA', ret_isr: 'No retiene ISR', descuento: '', codigo: '' }], s = sumas(c);
  const d = { tipo: 'I', cliente: { rfc, nombre: razon(q.nombre), cp: txt(q.cp), regimen: reg }, uso: (USOS_REG[reg] || []).includes(q.uso) ? q.uso : 'S01', metodo: q.metodo, forma: q.metodo === 'PPD' ? '99' : '03', moneda: 'MXN', conceptos: c }, a = new Date(), z = v => String(v).padStart(2, '0');
  return eq.agregar(EMI, { Clave: n.id(10), Tipo: 'I', Serie: '', Folio: '', Fecha: `${a.getFullYear()}-${z(a.getMonth() + 1)}-${z(a.getDate())}T${z(a.getHours())}:${z(a.getMinutes())}:00`, Cliente: d.cliente.nombre, RFC: rfc, Subtotal: s.subtotal, IVA: s.iva, Retenciones: 0, Total: s.total, Moneda: 'MXN', Metodo: q.metodo, Estado: 'Borrador', Datos: JSON.stringify(d), Quien: txt(eq.lic.nombre) });
}
export async function xml(x) { const s = new Blob([Uint8Array.from(atob(txt(x.XML)), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate')); return new Response(s).text(); }

export function fiscal(x) {
  const { h, etiqueta, vacio, formulario, elegir, confirmar, nota, ir, pintar, hecho, entregar } = x, eq = () => x.eq(), edita = () => eq().puede('editar'), F = () => (x.filtros().sat ||= { f: 'Facturas', s: 'Todas', q: '' });
  const pes = v => '$' + num(v).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), dia = v => txt(v).slice(0, 10).split('-').reverse().join('/'), COL = { Vigente: 'verde', Cancelada: 'rojo', Borrador: '', 'Falta timbrar': 'naranja', 'Cancelación en espera': 'naranja' };
  const tira = (l, f, k) => `<div class="pe">${l.map(t => `<button class="${t === f ? 'si' : ''}" data-a="satpes" data-k="${k}" data-v="${h(t)}">${h(t)}</button>`).join('')}</div>`;
  const TABS = { Facturas: 'Facturas', Compras: 'Lo que me facturan', '¿Qué te pasó?': 'Inicio' };
  function vSat() {
    const e = eq(), ve = Object.keys(TABS).filter(k => x.abre('fiscal', TABS[k])), g = F(); if (!ve.includes(g.f)) g.f = ve[0]; let c = '';
    if (g.f === 'Facturas') {
      const s = saldos(e), l = e.filas(EMI), debe = Object.values(s).reduce((a, v) => a + v, 0), mes = `${n.hoy().getFullYear()}-${String(n.hoy().getMonth() + 1).padStart(2, '0')}`, P = { 'Por cobrar': y => s[y.SID] > 0, 'Sin timbrar': y => ['Borrador', 'Falta timbrar'].includes(txt(y.Estado)), Canceladas: y => txt(y.Estado) === 'Cancelada' }[g.s] || (() => true);
      const v = l.filter(P).sort((a, z) => txt(z.Fecha).localeCompare(txt(a.Fecha)));
      c = `<div class="kp"><div class="t naranja"><span class="g p">Te deben</span><big>${pes(debe)}</big><span class="p">${Object.values(s).filter(q => q > 0).length} facturas</span></div><div class="t verde"><span class="g p">Facturaste este mes</span><big>${pes(l.filter(y => txt(y.Tipo) === 'I' && VIVA.includes(txt(y.Estado)) && txt(y.Fecha).startsWith(mes)).reduce((a, y) => a + num(y.Total), 0))}</big></div></div>${edita() ? '<button class="b v" data-a="satnueva">Preparar una factura</button><p class="g p">Queda como borrador. Se timbra en la computadora.</p>' : ''}` + tira(['Todas', 'Por cobrar', 'Sin timbrar', 'Canceladas'], g.s, 's')
        + (v.slice(0, 100).map(y => `<button class="t" data-a="ir" data-v="satfactura" data-s="${y.SID}"><div class="x"><b>${h(y.Cliente || 'Sin cliente')}</b>${etiqueta(s[y.SID] > 0 ? 'Te debe ' + pes(s[y.SID]) : txt(y.Estado), s[y.SID] > 0 ? 'naranja' : COL[txt(y.Estado)])}</div><div class="s">${h(TIPOS_CFDI[txt(y.Tipo)] || '')} ${h(txt(y.Serie) + txt(y.Folio))} · ${dia(y.Fecha)} · ${pes(y.Total)}</div></button>`).join('') || vacio('Nada aquí.', 'Las facturas se timbran o se cargan en la computadora, en SAT.'));
    } else if (g.f === 'Compras') {
      const v = e.filas(REC).filter(y => txt(y.Tipo) !== 'P').sort((a, z) => txt(z.Fecha).localeCompare(txt(a.Fecha)));
      c = '<p class="g p">Lo que te facturaron. Toca una para decir qué fue: así sale bien tu contabilidad.</p>' + (v.slice(0, 120).map(y => `<button class="t" data-a="satque" data-s="${y.SID}"><div class="x"><b>${h(y.Proveedor)}</b>${etiqueta(txt(y.Estado) === 'Cancelada' ? 'Cancelada' : txt(y.Pagada) || pagadaCon(e, y).length ? 'Pagada' : 'Sin pagar', txt(y.Estado) === 'Cancelada' ? 'rojo' : txt(y.Pagada) || pagadaCon(e, y).length ? 'verde' : 'naranja')}</div><div class="s">${dia(y.Fecha)} · ${pes(y.Total)} · ${h(GASTOS[txt(y.Cuenta)] || 'Otro gasto')}</div><div class="s">${h(txt(y.Concepto).slice(0, 90))}</div></button>`).join('') || vacio('Todavía no hay compras.', 'En la computadora: SAT, Cargar XML.'));
    } else c = '<p class="g p">Busca tu caso y te digo qué hacer.</p>' + CASOS_SAT.map((q, i) => (i && CASOS_SAT[i - 1].g === q.g ? '' : `<h2>${h(q.g)}</h2>`) + `<details class="t"><summary><b>${h(q.p)}</b></summary><ol style="padding-left:20px;margin:8px 0">${q.h.map(s => `<li style="margin:6px 0">${h(s)}</li>`).join('')}</ol></details>`).join('');
    return { t: 'SAT', atras: 1, c: tira(ve, g.f, 'f') + c };
  }
  function vFactura({ s }) {
    const e = eq(), y = e.fila(EMI, s); if (!y) return { t: 'Factura', atras: 1, c: vacio('Esta factura ya no existe.') };
    const q = saldos(e)[s], d = datos(y), da = (a, b) => txt(b) ? `<div class="s">${a}: ${h(b)}</div>` : '', borra = ['Borrador', 'Falta timbrar'].includes(txt(y.Estado));
    return { t: `${TIPOS_CFDI[txt(y.Tipo)] || 'Factura'} ${txt(y.Serie)}${txt(y.Folio)}`, atras: 1, c: `<div class="t"><div class="x"><b>${h(y.Cliente)}</b>${etiqueta(y.Estado, COL[txt(y.Estado)])}</div><p><b class="verde">${pes(y.Total)}</b></p>${da('RFC', y.RFC)}${da('Fecha', dia(y.Fecha))}${da('Folio fiscal', y.UUID)}${da('Cómo paga', METODOS[txt(y.Metodo)])}${q > 0 ? da('Te debe', pes(q)) : ''}</div>
      ${(d.conceptos || []).map(c => `<div class="t"><b>${h(c.descripcion)}</b><div class="s">${h(c.cantidad)} × ${pes(c.precio)} · ${h(c.iva)}</div></div>`).join('')}${pagadaCon(e, y).map(p => `<div class="t"><b class="verde">Pagó ${pes(p.Importe)}</b><div class="s">${dia(p.Fecha)}</div></div>`).join('')}
      ${txt(y.XML) ? '<button class="b a" data-a="satxml">Mandar el XML</button>' : ''}${q > 0 && txt(y.Metodo) === 'PPD' ? '<p class="g p">Cuando te pague, haz su recibo en la computadora: Me pagó.</p>' : ''}${borra ? `<p class="g p">Falta timbrarla en la computadora: SAT, Facturas.</p>${eq().puede('borrar') ? '<button class="b r" data-a="satborrar">Borrar</button>' : ''}` : ''}` };
  }
  const cima = () => x.pila().at(-1), op = o => Object.entries(o).map(([v, t]) => ({ v, t }));
  const A = {
    satpes: ({ k, v }) => { F()[k] = v; pintar(true); },
    satnueva: async () => {
      const e = eq(), cs = clientes(e), k = Object.keys(cs).length ? await elegir('¿A quién?', [{ t: 'Cliente nuevo', v: 'n' }, ...Object.entries(cs).filter(([r]) => !['XAXX010101000', 'XEXX010101000'].includes(r)).map(([r, c]) => ({ t: c.nombre, s: r, v: r }))]) : 'n'; if (!k) return; const c = cs[k] || {};
      const r = await formulario('Preparar factura', [['rfc', 'RFC', 'text', [], 1], ['nombre', 'Nombre, como en su constancia', 'text', [], 1], ['cp', 'Código postal de su constancia', 'text', [], 1], ['regimen', 'Su régimen fiscal', 'elige', op(REGIMENES)], ['uso', 'Para qué la usará', 'elige', op(USOS)], ['descripcion', 'Qué vendiste', 'text', [], 1], ['clave', 'Clave del SAT', 'elige', op(CLAVES_SAT)], ['cantidad', 'Cantidad', 'num'], ['precio', 'Precio sin IVA', 'num', [], 1], ['iva', 'IVA', 'elige', Object.keys(IVAS)], ['metodo', '¿Cuándo te paga?', 'elige', op(METODOS)]],
        { regimen: '601', uso: 'G03', clave: '80111700', cantidad: 1, iva: 'IVA 16%', metodo: 'PUE', ...c }, 'Guardar borrador', async q => ({ s: await borrador(e, q) }), '<p class="g p">Copia los datos de su Constancia de Situación Fiscal.</p>');
      if (r) { hecho('Guardada. Falta timbrarla'); ir({ v: 'satfactura', s: r.s }); }
    },
    satque: async ({ s }) => { const e = eq(), y = e.fila(REC, s); if (!edita()) return; const v = await elegir(`¿Qué fue? ${txt(y.Proveedor)}`, op(GASTOS), txt(y.Cuenta)); if (!v) return; await e.cambiar(REC, s, { Cuenta: v }); await e.poner(AJ, 'proveedor|' + txt(y.RFC), v); hecho('Guardado'); },
    satxml: async () => { const y = eq().fila(EMI, cima().s); await entregar(`${txt(y.Serie)}${txt(y.Folio)} ${txt(y.Cliente)}`.replace(/[^\wÀ-ÿ ._-]/g, '').trim() + '.xml', new TextEncoder().encode(await xml(y)), 'application/xml'); },
    satborrar: async () => { if (await confirmar('¿Borrar este borrador?', 'No pasa nada: nunca se mandó al SAT.', 'Sí, borrar', 1)) { await eq().borrar(EMI, cima().s); history.back(); hecho('Borrado'); } },
  };
  return { A, V: { sat: vSat, satfactura: vFactura } };
}
