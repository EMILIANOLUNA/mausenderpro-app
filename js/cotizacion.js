// Cotizaciones. Repite datos/cotizaciones.py: cuentas, condiciones y el acomodo del PDF. prueba_celular.py compara los dos.
import * as n from './nucleo.js';
import { FORMATO, COBROS, CONDICIONES, MENSAJES, ANCHOS } from './textos_oficina.js';
const { txt, num, deFecha, fmt, hoy, Aviso } = n;
export { COBROS };
export const COT = 'cotizaciones.xlsx', BASE = 'datos/cotizacion_base.json', ESTADOS = ['Borrador', 'Enviada', 'En negociación', 'Aceptada', 'No aceptada'], ABIERTAS = ESTADOS.slice(1, 3), SEGUIR = 3;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const mas = (d, k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k);
const simple = v => n.sinAcentos(txt(v)).toLowerCase().trim(), lee = (v, si) => { try { const r = JSON.parse(txt(v)); return Array.isArray(r) === Array.isArray(si) && r && typeof r === 'object' ? r : si; } catch { return si; } };

// Aqui solo va un formato en blanco: esta pagina es publica. El de cada empresa llega cifrado por la sincronizacion
export function formato(eq) {
  const m = txt(eq.e.nombre) || 'Mi empresa', f = JSON.parse(JSON.stringify(FORMATO).replaceAll('{empresa}', m).replaceAll('{EMPRESA}', m.toUpperCase()));
  return { ...f, ...Object.fromEntries(Object.entries(eq.json(BASE)).filter(([k]) => k in FORMATO)) };
}

// ---- cuentas
const miles = (x, d) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const pesos = x => { x = Math.round((+x + 1e-9) * 100) / 100; return '$' + (Math.abs(x - Math.round(x)) < .005 || x >= 1000 ? miles(x, 0) : miles(x, 2)); };
const personas = r => Math.max(1, Math.trunc(num(r.personas, 1)));
export function monto(r) { const v = num(r.valor), s = num(r.sueldo); return r.cobro === 'fijo' ? v || null : s && v ? r.cobro === 'dias' ? s / 30 * v : s * v / 100 : null; }
export function total(rs) { const ms = rs.map(monto); return !ms.length || ms.includes(null) ? null : ms.reduce((a, m, i) => a + m * personas(rs[i]), 0); }
export function celdas(r) {
  const k = personas(r), m = monto(r), s = num(r.sueldo), v = String(num(r.valor)), g = txt(r.garantia);
  return [txt(r.puesto) + (k > 1 ? ` (${k})` : ''), { fijo: `${pesos(num(r.valor))} por persona`, dias: `${v} días de salario`, porcentaje: `${v}% del sueldo mensual` }[r.cobro || 'dias'], /^\d+$/.test(g) ? `${g} días` : g || 'Sin garantía',
    r.cobro !== 'fijo' ? s && m ? `Sueldo ${pesos(s)}: ${pesos(m)}` : m ? `${pesos(m)} por persona` : 'Por definir' : s ? `Sueldo ${pesos(s)}` : 'Tarifa fija por persona'];
}

// ---- acomodo del documento: mismas medidas que paginas() en Python
const K = .576271, AZ = 39.6, IZ = 28.81, DE = 553.21, CENTRO = 291, ROJO = '8B0000', ROJO2 = '6B0000', TINTA = '222222', SUAVE = 'FFF8E7', FIN = 760, T = 8.07, CH = 6.92;
export const ancho = (s, f, tam, esp = 0) => { const a = ANCHOS[f === 'b' ? 'b' : 'n']; let r = 0; for (const c of s) r += a[c] ?? 556; return r * tam / 1000 + esp * [...s].length; };
function renglones(texto, f, tam, w, sangria = 0) {
  const palabras = []; let junta = [];
  String(texto).split('**').forEach((p, i) => { const k = i % 2 ? 'b' : f; for (const q of p.match(/\s+|\S+/g) || []) if (/^\s/.test(q)) { if (junta.length) palabras.push(junta); junta = []; palabras.push([[k, ' ']]); } else junta.push([k, q]); });
  if (junta.length) palabras.push(junta);
  const r = []; let linea = [], largo = 0, tope = w;
  for (const p of palabras) {
    const x = p.reduce((a, [k, q]) => a + ancho(q, k, tam), 0);
    if (p[0][1] === ' ') { if (linea.length) { linea.push(...p); largo += x; } continue; }
    if (linea.length && largo + x > tope) { r.push(linea); linea = []; largo = 0; tope = w - sangria; }
    linea.push(...p); largo += x;
  }
  if (linea.length) r.push(linea);
  for (const l of r) while (l.length && l.at(-1)[1] === ' ') l.pop();
  return r.length ? r : [[]];
}
const r2 = x => Math.round(x * 100) / 100;
class Hoja {
  constructor() { this.p = [[]]; this.y = 0; }
  r(x, y, w, h, c) { this.p.at(-1).push(['r', r2(x), r2(y), r2(w), r2(h), c]); }
  s(x, arriba, texto, tam, f = 'n', c = TINTA, esp = 0, centro = null) { if (centro !== null) x = centro - ancho(texto, f, tam, esp) / 2; if (texto) this.p.at(-1).push(['t', r2(x), r2(arriba + tam * .905), tam, f, c, texto, esp]); }
  linea(x, arriba, l, tam, c, centro = null) {
    if (centro !== null) x = centro - l.reduce((a, [k, q]) => a + ancho(q, k, tam), 0) / 2;
    for (let i = 0; i < l.length;) { let j = i, q = ''; while (j < l.length && l[j][0] === l[i][0]) q += l[j++][1]; if (q.trim()) this.s(x, arriba, q, tam, l[i][0], c); x += ancho(q, l[i][0], tam); i = j; }
  }
  parrafo(x, arriba, texto, tam, w, alto, f = 'n', c = TINTA, sangria = 0, centro = null) { renglones(texto, f, tam, w, sangria).forEach((l, i) => { this.linea(x + (i ? sangria : 0), arriba, l, tam, c, centro); arriba += alto; }); return arriba; }
  cabe(alto) { if (this.y + alto > FIN) { this.p.push([]); this.y = 40; } }
}
export function paginas(f, para = null) {             // para: la cotización, o { general, empresa, contacto } para la general a nombre de alguien
  const cot = para && para.general ? null : para;
  const h = new Hoja(), c = f.color, a = f.acento, rs = (cot || {}).renglones || [], tx = (cot || {}).textos || {}, lleno = v => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length), v = k => lleno(tx[k]) ? tx[k] : f[k], franja = 1010 * K;
  h.r(0, AZ, franja, 78 * K, c); h.r(0, AZ + 78 * K, franja, 46 * K, a); h.r(0, AZ + 124 * K, franja, 37 * K, 'F5F5F5'); h.r(0, AZ + 159 * K, franja, 2 * K, a);
  h.s(0, 48.14, f.marca, 15.56, 'b', 'FFFFFF', 1.73, CENTRO); h.s(0, 69.33, f.lema, T, 'b', a, 1.73, CENTRO);
  const titulo = tx.titulo ? v('titulo') : !cot ? f.titulo : 'Propuesta Comercial — ' + (rs.length === 1 ? txt(rs[0].puesto) : `${rs.length} vacantes`), sub = (para || {}).empresa || f.subtitulo || '';
  let tam = 12.1; while (ancho(titulo, 'b', tam) > 540 && tam > 7) tam = r2(tam - .3);
  h.s(0, 91 + (12.1 - tam) / 2, titulo, tam, 'b', 'FFFFFF', 0, CENTRO);
  tam = 9.22; while (ancho(sub, 'b', tam) > 540 && tam > 6) tam = r2(tam - .3);
  h.s(0, 116.1 + (9.22 - tam) / 2, sub, tam, 'b', c, 0, CENTRO);
  if (cot) { const x = cot.folio ? `${cot.folio}   ${cot.fecha}` : cot.fecha || ''; h.s(DE - ancho(x, 'n', T), 139.4, x, T, 'n', '666666'); }
  h.s(IZ, 139.14, tx.saludo ? tx.saludo : para && txt(para.contacto) ? `Estimado(a) ${txt(para.contacto)}:` : f.saludo, 8.64, 'b');
  h.y = h.parrafo(IZ, 154.6, v('intro'), T, 524.4, 10.4);
  const seccion = (nombre, minimo) => { h.cabe(minimo); h.s(IZ, h.y, nombre, 10.37, 'b', c); h.r(IZ, h.y + 15.05, 910 * K, K, a); h.y += 20.5; };
  h.y += 8.2; seccion(cot ? 'Tarifas por vacante' : 'Tarifas por nivel de puesto', 90);
  const cols = [[50, 247], [297, 238], [535, 108], [643, 317]], nombres = [cot ? 'Vacante' : 'Nivel', 'Costo por persona contratada', 'Garantía', cot ? 'Aprox. con su sueldo mensual' : 'Aprox. con sueldo mensual de referencia'];
  const cabeza = () => { cols.forEach(([x, w], i) => { h.r(x * K, h.y - .8, w * K, 36 * K, c); h.s(x * K + 6.9, h.y + 5.3, nombres[i], T, 'b', 'FFFFFF'); }); h.y += 36 * K - .8; };
  cabeza();
  for (const fila of cot ? rs.map(celdas) : f.niveles.map(x => x.slice(0, 4))) {
    const partes = fila.map((q, i) => renglones(q, i < 2 ? 'b' : 'n', T, cols[i][1] * K - 13.8)), alto = 38.99 * K + (Math.max(...partes.map(p => p.length)) - 1) * 10.4;
    if (h.y + alto > FIN) { h.p.push([]); h.y = 40; cabeza(); }
    h.r(cols[1][0] * K, h.y, cols[1][1] * K, alto, SUAVE);
    cols.forEach(([x, w], i) => { partes[i].forEach((l, j) => h.linea(x * K + 6.9, h.y + 6.65 + j * 10.4, l, T, i ? TINTA : c)); h.r(x * K, h.y + alto - K, w * K, K, 'DCDCDC'); });
    h.y += alto;
  }
  h.y = h.parrafo(IZ, h.y + 4.3, cot ? v('nota_especifica') : v('nota'), CH, 524.4, 9.27, 'i', '555555');
  const m = cot ? total(rs) : null, k = rs.reduce((q, r) => q + personas(r), 0);
  if (m && (k > 1 || rs.length > 1)) h.y = h.parrafo(IZ, h.y + 3, `**Inversión estimada por las ${k} personas: ${pesos(m)} más IVA.**`, T, 524.4, 10.4);
  if (cot && txt(cot.notas)) for (const q of txt(cot.notas).split('\n')) h.y = h.parrafo(IZ, h.y + 3, q, T, 524.4, 10.4);
  h.y += 8.3; seccion('Garantía de Reemplazo', 110);
  let y0 = h.y; const ys = [];
  for (const [x, tit, l, marca, col, fu] of [[IZ, 'La garantía cubre al cliente en caso de:', v('cubre'), '✔', c, 'n'], [CENTRO, 'La garantía NO aplica cuando:', v('no_cubre'), '✖', ROJO, 'b']]) {
    h.s(x, y0, tit, T, 'b'); let y = y0 + 13.75;
    for (const q of l) { h.s(x, y + .3, marca, 7.4, 'z', col); renglones(q, fu, T, 254.6, 1.4).forEach((ln, i) => { h.linea(x + (i ? 10.4 : 9), y, ln, T, fu === 'n' ? TINTA : ROJO); y += 10.45; }); y += 2.7; }
    ys.push(y);
  }
  h.y = h.parrafo(IZ, Math.max(...ys) + 4.2, v('reposicion'), T, 524.4, 10.4) + 8.2;
  seccion('Facturación y Pago', 100); y0 = h.y; let y = h.y;
  for (const q of v('pago')) { h.s(IZ, y, '•', T); renglones(q, 'n', T, 254.5, 3).forEach((ln, i) => { h.linea(IZ + (i ? 8.1 : 5.05), y, ln, T, TINTA); y += 10.4; }); y += 2.85; }
  let y1 = y0 - .4; const w1 = 141, w2 = 121.2;
  [['Exceder fecha de pago sin aviso', 'Sanción'], ...v('sanciones').map(x => x.slice(0, 2))].forEach(([p, q], i) => {
    const pp = renglones(p, i ? 'n' : 'b', 7.49, w1 - 11), pq = renglones(q, i ? 'n' : 'b', 7.49, w2 - 11), alto = 17.29 + (Math.max(pp.length, pq.length) - 1) * 9.4;
    h.r(CENTRO, y1, w1 + w2, alto, !i ? ROJO2 : i % 2 ? 'FFFFFF' : 'FFF0F0'); if (i) h.r(CENTRO, y1 + alto - K, w1 + w2, K, 'E8E8E8');
    for (const [x, l] of [[CENTRO + 5.8, pp], [CENTRO + w1 + 5.7, pq]]) l.forEach((ln, j) => h.linea(x, y1 + 4.4 + j * 9.4, ln, 7.49, i ? TINTA : 'FFFFFF'));
    y1 += alto;
  });
  h.y = Math.max(y, y1) + 10.4; h.cabe(98);
  if (txt(f.aviso)) { h.r(IZ, h.y, 910 * K, 38 * K, a); h.r(IZ + K, h.y + K, 908 * K, 36 * K, SUAVE); h.s(0, h.y + 6.7, f.aviso, T, 'b', c, 0, CENTRO); h.y += 26.8; }
  const d = Math.max(1, Math.trunc(num((cot || {}).vigencia || f.vigencia, 30)));
  h.y = h.parrafo(0, h.y, `**Vigencia de esta propuesta:** ${d} días naturales a partir de la fecha de emisión. Precios y condiciones sujetos a revisión al vencimiento de dicho plazo.`, CH, 524.4, 9.27, 'n', '666666', 0, CENTRO);
  for (const [x, w, l] of [[IZ, 241.4, [f.firma, f.firma2]], [311.6, 241.6, ['Firma de aceptación', (para && txt(para.contacto) ? `**${txt(para.contacto)}** — ` : '') + ((para || {}).empresa || 'Responsable de RH del cliente')]]]) { h.r(x, h.y + 6.3, w, .75, '333333'); l.forEach((q, j) => h.parrafo(0, h.y + 21.3 + j * 10.4, q, T, w, 10.4, 'n', TINTA, 0, x + w / 2)); }
  h.y += 45.9; h.r(IZ, h.y, 910 * K, 2 * K, a); h.s(0, h.y + 4.8, f.pie, CH, 'n', '888888', 0, CENTRO);
  return h.p;
}

// ---- PDF escrito a mano: solo rectangulos y texto, con las letras que ya trae todo lector
const CP = { '€': 128, '‚': 130, 'ƒ': 131, '„': 132, '…': 133, '†': 134, '‡': 135, 'ˆ': 136, '‰': 137, 'Š': 138, '‹': 139, 'Œ': 140, 'Ž': 142, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '˜': 152, '™': 153, 'š': 154, '›': 155, 'œ': 156, 'ž': 158, 'Ÿ': 159, '✔': 52, '✖': 54 };
const cadena = s => '(' + [...s].map(c => CP[c] ?? (c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63)).map(k => k > 126 || k < 32 || '()\\'.includes(String.fromCharCode(k)) ? '\\' + k.toString(8).padStart(3, '0') : String.fromCharCode(k)).join('') + ')';
const color = x => [0, 2, 4].map(i => (parseInt(x.slice(i, i + 2), 16) / 255).toFixed(4)).join(' ') + ' rg';
export function pdf(eq, cot = null) {
  const f = formato(eq); if ((!cot || cot.general) && f.niveles.some(x => x.slice(1, 4).includes('Por definir'))) throw new Aviso('Faltan tus tarifas. En la computadora abre Cotizaciones, Cotización general, Editar formato. Después sincroniza aquí.');
  const hojas = paginas(f, cot), o = [], F = { n: 'F1', b: 'F2', i: 'F3', z: 'F4' };
  o[1] = '<</Type/Catalog/Pages 2 0 R>>'; o[2] = `<</Type/Pages/Count ${hojas.length}/Kids[${hojas.map((_, i) => `${7 + i * 2} 0 R`).join(' ')}]>>`;
  ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'ZapfDingbats'].forEach((x, i) => { o[3 + i] = `<</Type/Font/Subtype/Type1/BaseFont/${x}${i < 3 ? '/Encoding/WinAnsiEncoding' : ''}>>`; });
  hojas.forEach((p, i) => {
    const l = p.map(x => x[0] === 'r' ? `${color(x[5])} ${x[1]} ${r2(792 - x[2] - x[4])} ${x[3]} ${x[4]} re f` : `BT /${F[x[4]]} ${x[3]} Tf ${color(x[5])} ${x[7]} Tc ${x[1]} ${r2(792 - x[2])} Td ${cadena(x[6])} Tj ET`);
    if (hojas.length > 1) { const s = `Página ${i + 1} de ${hojas.length}`; l.push(`BT /F1 ${CH} Tf ${color('888888')} 0 Tc ${r2(CENTRO - ancho(s, 'n', CH) / 2)} 20 Td ${cadena(s)} Tj ET`); }
    const s = l.join('\n'); o[7 + i * 2] = `<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 3 0 R/F2 4 0 R/F3 5 0 R/F4 6 0 R>>>>/Contents ${8 + i * 2} 0 R>>`; o[8 + i * 2] = `<</Length ${s.length}>>\nstream\n${s}\nendstream`;
  });
  let s = '%PDF-1.4\n'; const pos = []; for (let i = 1; i < o.length; i++) { pos[i] = s.length; s += `${i} 0 obj\n${o[i]}\nendobj\n`; }
  const x = s.length; s += `xref\n0 ${o.length}\n0000000000 65535 f \n` + pos.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${o.length}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return Uint8Array.from(s, c => c.charCodeAt(0));
}

// ---- guardadas
export function abrir(x) {
  const d = deFecha(x.Fecha) || hoy(), tx = lee(x.Textos, {});
  return { clave: txt(x.Clave), sid: x.SID, folio: txt(x.Folio), creada: txt(x.Fecha), fecha: `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`, empresa: txt(x.Empresa), contacto: txt(x.Contacto), correo: txt(x.Correo), telefono: txt(x.Telefono), renglones: lee(x.Renglones, []), textos: tx, vigencia: tx.vigencia,
    notas: txt(x.Notas), total: num(x.Total) || null, estado: txt(x.Estado) || 'Borrador', enviada: txt(x.Enviada), seguimiento: txt(x.Seguimiento), motivo: txt(x.Motivo) };
}
export const todas = eq => eq.filas(COT).map(abrir).sort((a, z) => (deFecha(z.creada) || 0) - (deFecha(a.creada) || 0) || (z.folio > a.folio ? 1 : -1));
export const una = (eq, k) => { const x = todas(eq).find(y => y.clave === k); if (!x) throw new Aviso('Esa cotización ya no existe.'); return x; };
export const porSeguir = (eq, h = hoy()) => todas(eq).filter(x => ABIERTAS.includes(x.estado) && +(deFecha(x.seguimiento) || h) <= +h);
export function resumen(l) { const c = l.filter(x => ['Aceptada', 'No aceptada'].includes(x.estado)), s = q => q.reduce((a, x) => a + (x.total || 0), 0), ab = l.filter(x => ABIERTAS.includes(x.estado)), ac = l.filter(x => x.estado === 'Aceptada'); return { abiertas: ab.length, monto: s(ab), aceptadas: ac.length, ganado: s(ac), tasa: c.length ? Math.round(1000 * ac.length / c.length) / 10 : null }; }
export function revisar(d) {
  if (!txt(d.empresa)) throw new Aviso('Escribe para qué empresa es.');
  const rs = (d.renglones || []).filter(r => txt(r.puesto)).map(r => {
    const q = { puesto: txt(r.puesto).split(/\s+/).join(' ').slice(0, 90), personas: personas(r), sueldo: r2(num(r.sueldo)), cobro: COBROS[r.cobro] ? r.cobro : 'dias', valor: r2(num(r.valor)), garantia: txt(r.garantia).slice(0, 30) };
    if (q.valor <= 0) throw new Aviso(`${q.puesto}: escribe cuánto cobras.`);
    if (q.cobro === 'porcentaje' && q.valor > 300 || q.cobro === 'dias' && q.valor > 365) throw new Aviso(`${q.puesto}: revisa el cobro, parece demasiado.`);
    return q;
  });
  if (!rs.length) throw new Aviso('Agrega al menos una vacante.'); return rs;
}
export async function guardar(eq, d, k = '') {
  const rs = revisar(d), tx = Object.fromEntries(Object.entries(d.textos || {}).filter(([, v]) => v !== '' && v !== null && !(Array.isArray(v) && !v.length)));
  if (d.vigencia) tx.vigencia = Math.max(1, Math.min(365, Math.trunc(num(d.vigencia, 30))));
  const v = { Empresa: txt(d.empresa).split(/\s+/).join(' '), Contacto: txt(d.contacto), Correo: txt(d.correo).toLowerCase(), Telefono: txt(d.telefono), Titulo: rs.map(r => r.puesto).join(', ').slice(0, 200), Renglones: JSON.stringify(rs), Textos: Object.keys(tx).length ? JSON.stringify(tx) : '', Notas: txt(d.notas), Total: total(rs) ? String(r2(total(rs))) : '' };
  if (k) { await eq.cambiar(COT, una(eq, k).sid, v); return k; }
  const f = Math.max(0, ...eq.filas(COT).map(x => +(/^COT-(\d+)$/.exec(txt(x.Folio)) || [0, 0])[1])) + 1, c = n.id(10);
  await eq.agregar(COT, { ...v, Clave: c, Folio: 'COT-' + String(f).padStart(4, '0'), Fecha: fmt(hoy()), Estado: 'Borrador', Quien: txt(eq.lic.nombre) || 'Titular' }); return c;
}
export async function marcar(eq, k, estado, motivo = '') {
  const x = una(eq, k), v = { Estado: estado, Motivo: motivo };
  if (estado === 'Enviada') Object.assign(v, { Enviada: fmt(hoy()), Seguimiento: fmt(mas(hoy(), SEGUIR)) }); else if (!ABIERTAS.includes(estado)) v.Seguimiento = ''; else if (!x.seguimiento) v.Seguimiento = fmt(mas(hoy(), SEGUIR));
  await eq.cambiar(COT, x.sid, v);
}
export async function aceptar(eq, k) {              // al cliente, sus vacantes y su contrato
  const x = una(eq, k), r = []; await marcar(eq, k, 'Aceptada');
  if (!eq.filas('clientes.xlsx').some(c => simple(c.Nombre) === simple(x.empresa))) { await eq.agregar('clientes.xlsx', { Nombre: x.empresa, 'Contacto principal': x.contacto, Telefono: x.telefono, Correo: x.correo, Estado: 'Activo', 'Fecha alta': fmt(hoy()), Origen: 'Cotización' }); r.push('Quedó en Clientes'); }
  if (eq.tiene('rrhh')) { for (const q of x.renglones) await eq.agregar('vacantes.xlsx', { Clave: n.id(10), Puesto: q.puesto, Empresa: x.empresa, Lugares: q.personas, Cubiertos: 0, Apertura: fmt(hoy()), Estado: 'Abierta', Notas: `Cotización ${x.folio}. Garantía ${q.garantia || 'sin definir'}.` }); r.push('sus vacantes están abiertas'); }
  if (eq.tiene('legal') && !eq.filas('legal_documentos.xlsx').some(c => txt(c.Tipo) === 'Contrato de cliente' && simple(c.Parte) === simple(x.empresa) && txt(c.Estado) !== 'Terminado')) { await eq.agregar('legal_documentos.xlsx', { Clave: n.id(10), Tipo: 'Contrato de cliente', Nombre: `Contrato de cliente: ${x.empresa}`, Parte: x.empresa, Basico: 'clientes', Estado: 'Por firmar', Notas: `De la cotización ${x.folio}`, Actualizado: fmt(hoy()) }); r.push('su contrato está por firmar'); }
  return r;
}

// ---- condiciones y mensajes
export const condiciones = (eq, que) => ({ ...CONDICIONES[que], ...Object.fromEntries(Object.entries((formato(eq).mias || {})[que] || {}).filter(([, v]) => v)) });
const DE_G = ['cubre', 'no_cubre', 'reposicion'], claves = que => que === 'garantia' ? DE_G : [que], forma = (que, v) => !v ? {} : Array.isArray(v) || typeof v === 'string' ? { [que]: v } : { ...v };
export function aplicar(eq, que, nombre, tx) { const r = Object.fromEntries(Object.entries(tx).filter(([k]) => !claves(que).includes(k))); return { ...r, ...forma(que, condiciones(eq, que)[nombre]) }; }
export function cual(eq, que, tx) { const o = x => JSON.stringify(claves(que).map(k => x[k] || null)), h = o(tx); return (Object.entries(condiciones(eq, que)).find(([, v]) => o(forma(que, v)) === h) || ['A la medida'])[0]; }
export function mensajes(eq, x = null, nombre = '') {
  const c = (x || {}).contacto || nombre, e = (x || {}).empresa || '', p = ((x || {}).renglones || []).slice(0, 2).map(r => r.puesto).join(', '), f = formato(eq);
  const d = { '{saludo}': c ? `Buen día, ${c}` : 'Buen día', '{de}': p ? ` para ${p}` : ' con nuestras tarifas por nivel de puesto', '{vigencia}': String((x || {}).vigencia || f.vigencia) };
  return [['Mi mensaje', f.correo.replace('{coma_contacto}', c ? `, ${c}` : '').replace('{para_empresa}', e ? ` para ${e}` : '')], ...MENSAJES.filter(([m]) => x && !x.general || !['Pedir que la confirme', 'Mandar la corregida'].includes(m)).map(([m, t]) => [m, Object.entries(d).reduce((q, [k, v]) => q.replaceAll(k, v), t)])];
}
export const nombreArchivo = (eq, x = null) => (x && !x.general ? `Cotizacion ${x.folio} ${x.empresa}` : `Propuesta Comercial ${formato(eq).marca.toLowerCase().replace(/(^|[^\p{L}])\p{L}/gu, q => q.toUpperCase())}${x && x.empresa ? ` para ${x.empresa}` : ''}`).replace(/[^\p{L}\p{N}_ .\-]/gu, '').trim().slice(0, 90) + '.pdf';
