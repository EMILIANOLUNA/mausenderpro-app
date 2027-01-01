// Pantallas. Cada una es una funcion que devuelve HTML; los botones llevan data-a con el nombre de su accion.
import { SITUACIONES, GRUPOS_AYUDA } from './textos.js';
import * as n from './nucleo.js';
import * as b from './bodega.js';
import * as d from './datos.js';
import { Equipo } from './sincronia.js';
import { extras } from './extras.js';
import { nuevos } from './nuevos.js';
import { equipo } from './equipo.js';
import { oficina } from './oficina.js';
import { fiscal } from './fiscal.js';
import { desarrollo } from './desarrollo.js';
import { abre } from './permisos.js';
import { chat } from './chat.js';
import { tareas } from './tareas.js';
import * as co from './correo.js';
import * as em from './empresas.js';
import * as ia from './inteligencia.js';

const VERSION = '2026.12.31.37', { txt, num, nor, deFecha, fmt, pesos, Aviso } = n;
const $ = s => document.querySelector(s), app = $('#app'), hoja = $('#hoja');
const h = v => txt(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const enApk = !!window.Android, iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
const instalada = enApk || matchMedia('(display-mode: standalone)').matches || navigator.standalone;
let cuenta, eq, pila = [], pestana = 'inicio', filtros = {}, avance = '', error = '', nuevaVersion = null, apkNuevo = null;

// ---------------------------------------------------------------- utilidades de pantalla
let relojNota;
function nota(t, tipo = '') { const e = $('#nota'); e.textContent = t; e.className = tipo; e.hidden = false; clearTimeout(relojNota); relojNota = setTimeout(() => { e.hidden = true; }, tipo === 'mal' ? 6000 : 3000); }
const falla = e => { if (!(e instanceof Aviso)) console.error(e); nota(e instanceof Aviso ? e.message : 'Algo salió mal. Intenta otra vez.', 'mal'); };
let cerrarHoja = null;
function abrirHoja(html, alAbrir) { $("#nota").hidden = true;
  hoja.innerHTML = `<div role="dialog" aria-modal="true">${html}</div>`; hoja.hidden = false; document.body.style.overflow = 'hidden';
  if (alAbrir) alAbrir(hoja.firstChild);
}
function quitarHoja(v) { hoja.hidden = true; hoja.innerHTML = ''; document.body.style.overflow = ''; const c = cerrarHoja; cerrarHoja = null; if (c) c(v); }
hoja.addEventListener('click', e => { if (e.target === hoja) quitarHoja(); });
const elegir = (titulo, ops, actual) => new Promise(si => {
  cerrarHoja = si;
  abrirHoja(`<h1>${h(titulo)}</h1>` + ops.map((o, i) => `<button class="op ${o.v === actual ? 'si' : ''}" data-i="${i}">${o.i ? `<i>${o.i}</i>` : ''}<span>${h(o.t)}${o.s ? `<br><span class="g p">${h(o.s)}</span>` : ''}</span></button>`).join(''), el => el.addEventListener('click', e => { const x = e.target.closest('[data-i]'); if (x) quitarHoja(ops[+x.dataset.i].v); }));
});
const confirmar = (titulo, texto, boton, mal) => new Promise(si => {
  cerrarHoja = v => si(!!v);
  abrirHoja(`<h1>${h(titulo)}</h1><p class="g">${h(texto)}</p><button class="b ${mal ? 'r' : 'v'}" id="si">${h(boton)}</button><button class="b" id="no">Cancelar</button>`, el => { el.querySelector('#si').onclick = () => quitarHoja(true); el.querySelector('#no').onclick = () => quitarHoja(false); });
});
// campos: [nombre, etiqueta, tipo, extra]. tipo: text tel email num area fecha lista(op) elige(op) check
const isoF = v => { const x = deFecha(v); return x ? `${x.getFullYear()}-${n.p2(x.getMonth() + 1)}-${n.p2(x.getDate())}` : ''; };
function campo([k, etiqueta, tipo = 'text', ops = [], req], v) {
  const a = `name="${h(k)}"${req ? ' required' : ''}`; let x;
  if (tipo === 'elige') { const t = txt(v); x = `<select ${a}>${(t && !ops.some(o => (o.v ?? o) === t) ? [t, ...ops] : ops).map(o => `<option value="${h(o.v ?? o)}"${(o.v ?? o) === t ? ' selected' : ''}>${h(o.t ?? o) || '—'}</option>`).join('')}</select>`; }
  else if (tipo === 'area') x = `<textarea ${a}>${h(v)}</textarea>`;
  else if (tipo === 'check') return `<label class="ck"><input type="checkbox" ${a}${v ? ' checked' : ''}><span>${h(etiqueta)}</span></label>`;
  else if (tipo === 'fecha') x = `<input type="date" ${a} value="${isoF(v)}">`;
  else { const l = tipo === 'lista'; x = `<input ${a} type="${tipo === 'num' || l ? 'text' : tipo}"${tipo === 'num' ? ' inputmode="decimal"' : ''}${l ? ` list="l_${h(k)}" autocomplete="off"` : ' autocomplete="off"'} value="${h(v)}">` + (l ? `<datalist id="l_${h(k)}">${ops.map(o => `<option value="${h(o)}">`).join('')}</datalist>` : ''); }
  return `<label class="c"><span>${h(etiqueta)}${req ? ' *' : ''}</span>${x}</label>`;
}
function formulario(titulo, campos, valores, boton, guardar, extra = '') {
  return new Promise(si => {
    cerrarHoja = si;
    abrirHoja(`<h1>${h(titulo)}</h1><form novalidate>${campos.map(c => campo(c, valores[c[0]])).join('')}${extra}<button class="b v">${h(boton)}</button><button type="button" class="b" id="no">Cancelar</button></form>`, el => {
      el.querySelector('#no').onclick = () => quitarHoja();
      const f = el.querySelector('form');
      f.addEventListener('submit', async ev => {
        ev.preventDefault();
        const r = {}, bt = f.querySelector('.b.v');
        for (const [k, etiqueta, tipo, , req] of campos) {
          const i = f.elements[k]; let v = tipo === 'check' ? i.checked : i.value.trim();
          if (req && !v) { nota(`Falta: ${etiqueta.toLowerCase()}.`, 'mal'); i.focus(); return; }
          if (tipo === 'fecha' && v) v = fmt(new Date(v + 'T00:00'));
          if (tipo === 'num' && v) { v = num(v, NaN); if (!(v >= 0)) { nota(`${etiqueta}: escribe un número.`, 'mal'); i.focus(); return; } }
          r[k] = v;
        }
        bt.disabled = true;
        try { const x = await guardar(r, f); quitarHoja(x ?? r); } catch (e) { bt.disabled = false; falla(e); }
      });
    });
  });
}
const vacio = (t, s = '') => `<div class="vacio"><p>${h(t)}</p><p class="p">${h(s)}</p></div>`;
const unicos = l => [...new Set(l.map(txt).filter(Boolean))].sort((a, z) => a.localeCompare(z));
const etiqueta = (t, c = '') => t ? `<span class="et ${c}">${h(t)}</span>` : '';
const kpi = (nombre, valor, sub, c = '', ir = '') => `<button class="t ${c}" ${ir}><span class="g p">${h(nombre)}</span><big>${h(valor)}</big><span class="g p">${h(sub)}</span></button>`;
const relativo = ms => { const m = (Date.now() - ms) / 6e4; return !ms ? 'nunca' : m < 1 ? 'hace un momento' : m < 60 ? `hace ${Math.floor(m)} min` : m < 1440 ? `hace ${Math.floor(m / 60)} h` : `el ${fmt(new Date(ms))}`; };

// ---------------------------------------------------------------- modulos con lista y ficha
const COLOR = { Contratado: 'azul', 'En garantia': 'naranja', 'Garantia cumplida': 'verde', Rechazado: 'rojo', Descartado: 'rojo', 'Ya no respondio': 'rojo', Cobrada: 'verde', Vencida: 'rojo', 'Pendiente de cobro': 'naranja', 'Pago parcial': 'naranja', Cancelada: 'rojo',
  'Venta cerrada': 'verde', 'Cita agendada': 'azul', 'Seguimiento pendiente': 'naranja', 'No interesado': 'rojo', Activo: 'verde', Inactivo: 'rojo', Abierta: 'azul', Cubierta: 'verde', Agendada: 'azul' };
const clientes = () => unicos([...eq.filas('clientes.xlsx').map(c => c.Nombre), ...eq.filas('facturas.xlsx').map(f => f.Cliente), ...eq.filas('candidatos.xlsx').map(c => c.Empresa)]);
const M = {
  candidatos: { area: 'rrhh', tabla: 'candidatos.xlsx', icono: '👤', nombre: 'Candidatos', uno: 'candidato', titulo: f => f.Nombre, sub: f => [f.Vacante, f.Empresa].map(txt).filter(Boolean).join(' · '), estado: f => txt(f.Estatus), orden: f => deFecha(f['Fecha contacto']) || 0,
    filtros: ['Todos', ...d.ETAPAS], contacto: true, docs: 'candidatos_docs',
    campos: () => [['Nombre', 'Nombre', 'text', [], 1], ['Telefono', 'Teléfono', 'tel'], ['Vacante', 'Vacante', 'lista', unicos([...eq.filas('candidatos.xlsx').map(c => c.Vacante), ...eq.filas('vacantes.xlsx').map(v => v.Puesto)]), 1], ['Empresa', 'Empresa o cliente', 'lista', clientes(), 1], ['Reclutador', 'Reclutador', 'lista', unicos([...eq.filas('reclutadores.xlsx').map(r => r.Nombre), ...eq.filas('candidatos.xlsx').map(r => r.Reclutador)])],
      ['Correo', 'Correo', 'email'], ['Edad', 'Edad', 'num'], ['Municipio', 'Municipio'], ['Fecha contacto', 'Fecha de contacto', 'fecha'], ['Acudio entrevista', '¿Fue a la entrevista?', 'elige', ['Pendiente', 'Si', 'No']], ['Notas', 'Notas', 'area']],
    nuevo: () => ({ 'Fecha contacto': fmt(new Date()), 'Acudio entrevista': 'Pendiente' }), alta: { Estatus: 'Contacto', 'Dias garantia': '30' }, acciones: ['etapa'] },
  clientes: { area: 'ventas', tabla: 'clientes.xlsx', icono: '👔', nombre: 'Clientes', uno: 'cliente', titulo: f => f.Nombre, sub: f => [f['Contacto principal'], f['Giro / Industria']].map(txt).filter(Boolean).join(' · '), estado: f => txt(f.Estado), filtros: ['Todos', 'Activo', 'Prospecto', 'Inactivo'], contacto: true,
    campos: () => [['Nombre', 'Nombre de la empresa', 'text', [], 1], ['Contacto principal', 'Con quién hablas'], ['Telefono', 'Teléfono', 'tel'], ['Correo', 'Correo', 'email'], ['RFC', 'RFC'], ['Giro / Industria', 'Giro'], ['Entidad', 'Estado de la república'], ['Municipio', 'Municipio'], ['Direccion', 'Dirección'], ['Estado', 'Estado', 'elige', ['Activo', 'Prospecto', 'Inactivo']], ['Notas', 'Notas', 'area']],
    nuevo: () => ({ Estado: 'Prospecto' }), alta: { Origen: 'Celular' }, sello: 'Fecha alta' },
  crm: { area: 'ventas', tabla: 'crm.xlsx', icono: '🎯', nombre: 'Seguimiento', uno: 'contacto', titulo: f => txt(f.Empresa) || f.Correo, sub: f => [f.Nombre, f.Correo].map(txt).filter(Boolean).join(' · '), estado: f => txt(f.Resultado), orden: f => deFecha(f.Fecha) || 0, filtros: ['Todos', ...d.RESULTADOS], contacto: true,
    campos: () => [['Correo', 'Correo', 'email', [], 1], ['Empresa', 'Empresa'], ['Nombre', 'Nombre'], ['Resultado', 'Qué pasó', 'elige', d.RESULTADOS], ['Fecha', 'Fecha', 'fecha'], ['Notas', 'Notas', 'area']], nuevo: () => ({ Fecha: fmt(new Date()), Resultado: 'Seguimiento pendiente' }), alta: { Manual: 'Si' }, acciones: ['resultado'] },
  facturas: { area: 'facturacion', tabla: 'facturas.xlsx', icono: '💰', nombre: 'Facturas', uno: 'factura', titulo: f => `${txt(f.Folio) || 'Sin folio'} · ${txt(f.Cliente)}`, sub: f => `${pesos(num(f.Monto))}${d.pendiente(f) && num(f['Monto pagado']) ? ` · faltan ${pesos(d.pendiente(f))}` : ''}${d.atraso(f) ? ` · ${d.atraso(f)} días de atraso` : txt(f['Fecha vencimiento']) && d.pendiente(f) ? ` · vence ${txt(f['Fecha vencimiento'])}` : ''}`,
    estado: d.estadoFactura, orden: f => deFecha(f['Fecha emision']) || 0, ordenF: x => ['Por cobrar', 'Vencida'].includes(x) && (f => -(deFecha(f['Fecha vencimiento']) || 9e15)), filtros: ['Por cobrar', 'Vencida', 'Cobrada', 'Todos'], filtra: (f, x) => x === 'Por cobrar' ? d.pendiente(f) > 0 : d.estadoFactura(f) === x,
    campos: () => [['Folio', 'Folio', 'text', [], 1], ['Cliente', 'Cliente', 'lista', clientes(), 1], ['Concepto', 'Concepto'], ['Monto', 'Monto', 'num', [], 1], ['Fecha emision', 'Se emitió el', 'fecha', [], 1], ['Fecha vencimiento', 'Vence el', 'fecha'], ['Notas', 'Notas', 'area']], nuevo: () => ({ 'Fecha emision': fmt(new Date()) }), alta: { Estado: 'Pendiente de cobro' }, acciones: ['cobrar', 'estado'],
    revisa: (r, sid) => { if (eq.filas('facturas.xlsx').some(f => f.SID !== sid && nor(f.Folio) === nor(r.Folio))) throw new Aviso(`Ya existe la factura ${r.Folio}.`); } },
  gastos: { area: 'facturacion', tabla: 'gastos_operativos.xlsx', icono: '💸', nombre: 'Gastos', uno: 'gasto', titulo: f => txt(f.Descripcion) || txt(f.Categoria), sub: f => [f.Fecha, f.Categoria, f['Cliente vinculado']].map(txt).filter(Boolean).join(' · '), estado: f => pesos(num(f.Monto)), sinColor: 1, orden: f => deFecha(f.Fecha) || 0, filtros: ['Todos', ...Object.keys(d.CATEGORIAS)], filtra: (f, x) => txt(f.Categoria) === x,
    campos: () => [['Fecha', 'Fecha', 'fecha', [], 1], ['Monto', 'Monto', 'num', [], 1], ['Categoria', 'Categoría', 'elige', Object.keys(d.CATEGORIAS), 1], ['Subcategoria', 'Tipo', 'lista', unicos(Object.values(d.CATEGORIAS).flat())], ['Descripcion', 'En qué se gastó'], ['Cliente vinculado', 'Cliente (si es de uno)', 'lista', clientes()], ['Notas', 'Notas', 'area']],
    nuevo: () => ({ Fecha: fmt(new Date()) }), completa: r => ({ ...r, Periodo: `${r.Fecha.slice(6)}-${r.Fecha.slice(3, 5)}` }) },
  vacantes: { area: 'rrhh', tabla: 'vacantes.xlsx', icono: '📌', nombre: 'Vacantes', uno: 'vacante', titulo: f => f.Puesto, sub: f => [f.Departamento, f.Empresa, `${num(f.Cubiertos)} de ${num(f.Lugares, 1)} lugares`, deFecha(f.Apertura) ? `${n.dias(deFecha(f.Apertura), deFecha(f.Cierre) || n.hoy())} días` : ''].map(txt).filter(Boolean).join(' · '), estado: f => txt(f.Estado), orden: f => (txt(f.Estado) === 'Abierta' ? 1e14 : 0) + (+deFecha(f.Apertura) || 0), filtros: ['Todos', 'Abierta', 'Cubierta', 'Cancelada'],
    campos: () => [['Puesto', 'Puesto', 'text', [], 1], ['Departamento', 'Departamento', 'lista', unicos(eq.filas('organigrama.xlsx').map(x => x.Departamento))], ['Empresa', 'Empresa o cliente', 'lista', clientes()], ['Responsable', 'Quién la busca'], ['Lugares', 'Cuántas personas se necesitan', 'num', [], 1], ['Apertura', 'Se abrió el', 'fecha', [], 1]], nuevo: () => ({ Lugares: 1, Apertura: fmt(new Date()) }), alta: { Cubiertos: 0, Estado: 'Abierta' }, clave: 1, acciones: ['cubrir', 'cancelar'],
    revisa: (r, sid) => { const v = sid && eq.fila('vacantes.xlsx', sid); if (r.Lugares < 1 || v && r.Lugares < num(v.Cubiertos)) throw new Aviso('Revisa cuántas personas se necesitan.'); } },
  citas: { area: 'general', tabla: 'citas.xlsx', icono: '📅', nombre: 'Agenda', uno: 'cita', titulo: f => txt(f.Nombre) || txt(f.Empresa) || f.Correo, sub: f => [f.Fecha, f.Hora, f.Empresa].map(txt).filter(Boolean).join(' · '), estado: f => { const x = deFecha(f.Fecha); return x && +x === +n.hoy() ? 'Hoy' : ''; }, orden: f => { const x = deFecha(f.Fecha), t = x ? n.dias(n.hoy(), x) : -1e6; return t >= 0 ? 1e6 - t : t; }, filtros: ['Próximas', 'Todos'], filtra: (f, x) => { const q = deFecha(f.Fecha); return q && q >= n.hoy(); }, contacto: true,
    campos: () => [['Nombre', 'Con quién', 'text', [], 1], ['Empresa', 'Empresa'], ['Correo', 'Correo', 'email'], ['Fecha', 'Fecha', 'fecha', [], 1], ['Hora', 'Hora, por ejemplo 16:30', 'text', [], 1], ['Duracion', 'Minutos', 'num'], ['Notas', 'Notas', 'area']], nuevo: () => ({ Fecha: fmt(new Date()), Duracion: 30 }), alta: { Estado: 'Agendada' }, revisa: r => { if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(r.Hora)) throw new Aviso('Escribe la hora así: 16:30.'); } },
};
// Que pantalla y pestaña de la computadora es cada una de aqui, para los permisos
const PANT = { candidatos: ['reclutamiento', 'Candidatos'], vacantes: ['reclutamiento'], clientes: ['clientes', 'Clientes'], crm: ['crm', 'Ver registros'], facturas: ['facturacion', 'Ver facturas'], gastos: ['rentabilidad', 'Gastos'], citas: ['agenda'] };
const per = (s, ...v) => Object.fromEntries(v.map(x => [x, ['personal', s]]));
const PV = { bandeja: ['correos', 'Bandeja'], conversacion: ['correos', 'Bandeja'], correos: ['correos_dia', 'Enviar del día'], cotizaciones: ['cotizaciones', 'Cotizaciones'], cotizacion: ['cotizaciones', 'Cotizaciones'], plantilla: ['plantillas'],
  reclutarhoy: ['reclutamiento', 'Hoy'], porvacante: ['reclutamiento', 'Por vacante'], sugeridos: ['reclutamiento', 'Por vacante'], ...per('Organigrama', 'organigrama', 'persona'), ...per('Ausencias', 'ausencias', 'lista_hoy'), ...per('Indicadores', 'indicadores', 'indicador'),
  capacitacion: ['capacitacion', 'Cursos'], curso: ['capacitacion', 'Cursos'], avance: ['capacitacion', 'Avance'], onboarding: ['onboarding', 'Grupos'], onbgrupo: ['onboarding', 'Grupos'], compensacion: ['compensacion', 'Tabulador'], presupuesto: ['rentabilidad', 'Presupuesto anual'], seguridaddoc: ['seguridad'], intranet: ['intranet', 'Muro'], chat: ['chat'], platica: ['chat'], tareas: ['tareas'], tarea: ['tareas'], ...per('Encuestas', 'encuestas'), ...per('Bajas', 'bajas'), ...per('Equipo', 'equipoasignado'), reporte: ['reportes'], nomina: ['contabilidad'], recibo: ['contabilidad'], empleado: ['contabilidad'], movs: ['movimientos'], legaldoc: ['legal'], sat: ['fiscal'], satfactura: ['fiscal', 'Facturas'], producto: ['almacen', 'Productos'], almacen: ['almacen', 'Productos'] };
const lugarDe = (v, k) => (v === 'lista' || v === 'ficha') && PANT[k] ? PANT[k] : PV[v] || PANT[v] || [v];
const veo = (v, k) => abre(eq.lic, ...lugarDe(v, k)), dash = p => abre(eq.lic, p, 'Dashboard'), tieneM = k => eq.tiene(M[k].area) && veo('lista', k);
const CON_PERMISO = new Set(['correos', 'envio', 'correos_dia', 'crm', 'cotizaciones', 'clientes', 'plantillas', 'reclutamiento', 'personal', 'facturacion', 'rentabilidad', 'contabilidad', 'fiscal', 'almacen', 'reloj', 'legal', 'seguridad', 'capacitacion', 'onboarding', 'compensacion', 'intranet', 'chat', 'tareas', 'agenda']);

function vLista(k) {
  const m = M[k], x = filtros[k] ||= { q: '', f: m.filtros[0], n: 40 };
  const filtra = m.filtra || ((f, v) => m.estado(f) === v), q = n.sinAcentos(x.q).split(' ').filter(Boolean);
  let l = eq.filas(m.tabla).filter(f => x.f === 'Todos' || filtra(f, x.f));
  if (q.length) l = l.filter(f => { const t = n.sinAcentos(Object.entries(f).filter(([c]) => !['Historial', 'SID', 'Documentos', 'Archivos'].includes(c)).map(([, v]) => txt(v)).join(' ')); return q.every(p => t.includes(p)); });
  const orden = m.ordenF && m.ordenF(x.f) || m.orden;
  l = orden ? l.map(f => [f, +orden(f)]).sort((a, z) => z[1] - a[1]).map(a => a[0]) : [...l].sort((a, z) => nor(m.titulo(a)).localeCompare(nor(m.titulo(z))));
  return { t: m.nombre, mas: eq.puede('editar') ? 'nuevo' : '', c: `<input class="busca" type="search" placeholder="Buscar" value="${h(x.q)}" data-busca="${k}" autocomplete="off">
    <div class="pe">${m.filtros.map(f => `<button class="${f === x.f ? 'si' : ''}" data-a="filtro" data-k="${k}" data-v="${h(f)}">${h(f)}</button>`).join('')}</div><div id="lista"><p class="g p">${l.length.toLocaleString('es-MX')} en total</p>${l.slice(0, x.n).map(f => tarjeta(k, f)).join('') || vacio('No hay nada aquí todavía.', eq.i.ultima ? '' : 'Toca Sincronizar en Más para traer tus datos.')}${l.length > x.n ? `<button class="b" data-a="masfilas" data-k="${k}">Ver más</button>` : ''}</div>` };
}
function tarjeta(k, f) { const m = M[k], e = m.estado(f); return `<button class="t" data-a="ir" data-v="ficha" data-k="${k}" data-s="${f.SID}"><div class="x"><b>${h(m.titulo(f))}</b>${etiqueta(e, m.sinColor ? '' : COLOR[e])}</div><div class="s">${h(m.sub(f))}</div></button>`; }

const OCULTOS = new Set(['SID', 'ID', 'Archivos', 'Documentos', 'Fotos', 'Foto', 'CV', 'Contactos', 'Clave', 'Nodo', 'Orden', 'Archivos factura', 'Archivos comprobante', 'Creado', 'Jefe', 'Tipo', 'Persona']);
function vFicha({ k, s }) {
  const m = M[k], f = eq.fila(m.tabla, s);
  if (!f) return { t: 'Registro', atras: 1, c: vacio('Este registro ya no existe.', 'Puede que alguien lo haya borrado.') };
  const puede = eq.puede('editar'), t = n.tel(f.Telefono), correo = txt(f.Correo), e = m.estado(f), nombres = Object.fromEntries(m.campos().map(c => [c[0], c[1]]));
  const ac = { etapa: () => `<button class="b a" data-a="etapa">Cambiar etapa</button>`, resultado: () => `<button class="b a" data-a="resultado">Anotar qué pasó</button>`,
    cobrar: () => d.pendiente(f) ? `<button class="b v" data-a="cobrar">Registrar pago</button>` : '', estado: () => `<button class="b" data-a="estado">Cambiar estado</button>`,
    cubrir: () => txt(f.Estado) === 'Abierta' ? `<button class="b v" data-a="cubrir">Ya entró alguien</button>` : '', cancelar: () => txt(f.Estado) === 'Abierta' ? `<button class="b" data-a="cancelarvac">Ya no se necesita</button>` : '' };
  const docs = m.docs && Array.isArray(f.Documentos) ? f.Documentos : [], cv = m.docs && txt(f.CV).startsWith('@') ? [{ tipo: 'CV', nombre: 'CV', path: f.CV }] : [];
  return { t: m.uno[0].toUpperCase() + m.uno.slice(1), atras: 1, c: `<div class="t"><div class="x"><h1>${h(m.titulo(f))}</h1></div><p class="s" style="margin:6px 0">${h(m.sub(f))}</p>${etiqueta(e, m.sinColor ? '' : COLOR[e])}</div>
    ${m.contacto && (t || correo) ? `<div class="fila">${t ? `<button class="b" data-a="abrir" data-v="tel:+52${t}">📞 Llamar</button><button class="b" data-a="abrir" data-v="https://wa.me/52${t}">💬 WhatsApp</button>` : ''}${correo ? `<button class="b" data-a="abrir" data-v="mailto:${h(encodeURIComponent(correo).replace('%40', '@'))}">✉️ Correo</button>` : ''}</div>` : ''}
    ${puede ? (m.acciones || []).map(a => ac[a]()).join('') : ''}
    ${m.docs ? `<h2>Documentos</h2>${[...cv, ...docs].map((x, i) => `<button class="t" data-a="verdoc" data-p="${h(x.path)}" data-n="${h(x.nombre)}"><b>📄 ${h(x.tipo || 'Documento')}</b><div class="s">${h(x.nombre)}</div></button>`).join('') || '<p class="g">Sin documentos.</p>'}${puede ? '<button class="b" data-a="subirdoc">📷 Agregar foto o archivo</button>' : ''}` : ''}
    ${k === 'clientes' && Array.isArray(f.Archivos) && f.Archivos.length ? `<h2>Cotizaciones y archivos</h2>${f.Archivos.map(x => `<button class="t" data-a="verdoc" data-ar="ventas" data-p="${h(x.path)}" data-n="${h(x.nombre)}"><b>📄 ${h(x.nombre)}</b><div class="s">${h(x.fecha || '')}</div></button>`).join('')}` : ''}${k === 'clientes' && eq.tiene('legal') && veo('legal') ? O.contratos(txt(f.Nombre)) : ''}
    <h2>Datos</h2><div class="t"><dl class="dat">${Object.entries(f).filter(([c, v]) => !OCULTOS.has(c) && txt(v) && typeof v !== 'object' && !['Historial', 'Notas'].includes(c)).map(([c, v]) => `<dt>${h(nombres[c] || c)}</dt><dd>${/^(Monto|Costo|Precio)/.test(c) ? pesos(num(v)) : h(v)}</dd>`).join('')}</dl></div>
    ${['Notas', 'Historial'].filter(c => txt(f[c])).map(c => `<h2>${c}</h2><div class="t" style="white-space:pre-line;overflow-wrap:anywhere">${h(f[c])}</div>`).join('')}
    ${puede ? `<button class="b" data-a="editar">Editar</button>` : ''}${eq.puede('borrar') ? `<button class="b r" data-a="borrar">Borrar</button>` : ''}` };
}

// ---------------------------------------------------------------- inicio
const anio = () => [new Date(new Date().getFullYear(), 0, 1), n.hoy()];
function estadoNube() {
  if (avance) return `<span class="azul">${h(avance)}</span>`;
  if (error) return `<span class="naranja">${h(error)}</span>`;
  if (!eq.e.github) return '<span class="naranja">Este celular todavía no está conectado con tu cuenta.</span>';
  return `${eq.i.sucio ? '<span class="naranja">Tienes cambios por mandar.</span> ' : ''}Sincronizado ${relativo(eq.i.ultima)}`;
}
function vInicio() {
  const cal = eq.tiene('facturacion') && veo('contabilidad') && eq.filas('nominas.xlsx').length + eq.filas('nomina_empleados.xlsx').length ? E.pendientes(5) : null, imp = eq.tiene('facturacion') && veo('contabilidad') && !cal ? d.fechasImpuestos(n.hoy(), 5) : [], av = eq.avisos(), k = [], [a, z] = anio(), mes = new Date(z.getFullYear(), z.getMonth(), 1), m = d.metas(eq), citas = eq.filas('citas.xlsx').filter(c => { const x = deFecha(c.Fecha); return x && +x === +z; }).sort((x, y) => txt(x.Hora).padStart(5, '0').localeCompare(txt(y.Hora).padStart(5, '0')));
  if (eq.tiene('facturacion') && dash('facturacion') && dash('rentabilidad')) { const f = d.finanzas(eq, mes, z); k.push(kpi('Cobrado este mes', pesos(f.ingresos), `Gastos: ${pesos(f.gastos)}`, 'azul', 'data-a="pes" data-v="facturas"'), kpi('Por cobrar', pesos(f.porCobrar), f.vencidas ? `${pesos(f.vencido)} vencido` : 'Nada vencido', f.vencidas ? 'rojo' : 'verde', 'data-a="ver" data-k="facturas" data-v="Por cobrar"')); }
  if (eq.tiene('rrhh') && veo('reclutamiento')) {
    const act = eq.filas('candidatos.xlsx').filter(c => ['Contacto', 'Entrevista', 'Reagendado'].includes(txt(c.Estatus))).length, c = d.cobertura(eq, a, z, m.cobertura);
    k.push(kpi('Candidatos en proceso', act.toLocaleString('es-MX'), 'Contacto y entrevista', '', 'data-a="ver" data-k="candidatos" data-v="Todos"'), kpi('Vacantes abiertas', c.abiertas, c.atrasadas ? `${c.atrasadas} fuera de la meta` : 'A tiempo', c.atrasadas ? 'naranja' : 'verde', 'data-a="ver" data-k="vacantes" data-v="Abierta"'));
  }
  if (eq.tiene('ventas') && veo('crm')) { const s = eq.filas('crm.xlsx').filter(c => txt(c.Resultado) === 'Seguimiento pendiente').length; k.push(kpi('Seguimientos pendientes', s, 'Ventas por retomar', s ? 'naranja' : 'verde', 'data-a="ver" data-k="crm" data-v="Seguimiento pendiente"')); }
  if (eq.tiene('almacen') && veo('almacen')) { const bajos = d.almacen(eq).productos.filter(p => p.bajo).length; k.push(kpi('Por resurtir', bajos, 'En su mínimo o agotados', bajos ? 'naranja' : 'verde', 'data-a="pes" data-v="almacen"')); }
  return { t: cuenta.empresas.length > 1 ? eq.e.nombre : `Hola, ${txt(eq.lic.nombre).split(' ')[0]}`, color: cuenta.empresas.length > 1 ? eq.e.color : '', der: `<button class="ic" data-a="sinc" aria-label="Sincronizar">🔄</button>`, c: `<p class="g p" id="nube">${estadoNube()}</p>
    ${nuevaVersion || apkNuevo ? '<button class="avisa" data-a="actualizar"><b>Hay una versión nueva.</b><br><span class="p">Toca aquí para usarla. Tus datos no cambian.</span></button>' : ''}
    ${eq.i.falta && eq.e.github ? '<button class="avisa" data-a="sinc"><b>Hay módulos nuevos</b><br><span class="p">Toca aquí con internet para traer sus datos. Es una sola vez.</span></button>' : ''}${!eq.i.ultima && eq.e.github ? '<button class="avisa" data-a="sinc"><b>Trae tus datos</b><br><span class="p">Toca aquí con internet. La primera vez tarda un poco.</span></button>' : ''}${!eq.e.github ? '<button class="avisa" data-a="ir" data-v="nube"><b>Conecta tu cuenta</b><br><span class="p">Para que tus datos lleguen solos, o pásalos con un archivo.</span></button>' : ''}
    ${av.length ? `<button class="avisa ${av[0].nivel === 'alto' ? 'm' : ''}" data-a="ir" data-v="movs"><b>${av.length === 1 ? 'Hay 1 aviso' : `Hay ${av.length} avisos`} por revisar</b><br><span class="p">${h(`${av[0].u}: ${av[0].motivo.toLowerCase()}`)}</span></button>` : ''}
    ${Q.pendientes() ? `<button class="avisa" data-a="ir" data-v="avisosequipo"><b>${Q.pendientes() === 1 ? 'Tu equipo te avisó algo' : `Tu equipo te mandó ${Q.pendientes()} avisos`}</b><br><span class="p">${h(Q.primero())}</span></button>` : ''}
    ${O.leer() ? `<button class="avisa" data-a="ir" data-v="documentos"><b>Te falta leer ${O.leer() === 1 ? 'un documento' : `${O.leer()} documentos`}</b><br><span class="p">Reglamentos y manuales de tu empresa</span></button>` : ''}${veo('legal') && O.legal('rojo') ? `<button class="avisa m" data-a="ir" data-v="legal"><b>Legal: ${O.legal('rojo')} urgente${O.legal('rojo') === 1 ? '' : 's'}</b><br><span class="p">${h(O.primero())}</span></button>` : ''}${veo('seguridad') && O.seguridad('rojo') ? `<button class="avisa m" data-a="ir" data-v="seguridad"><b>Seguridad e higiene: ${O.seguridad('rojo')} urgente${O.seguridad('rojo') === 1 ? '' : 's'}</b><br><span class="p">${h(O.primeroSeg())}</span></button>` : ''}${eq.tiene('facturacion') && veo('presupuesto') && D.rojos().length ? `<button class="avisa" data-a="ir" data-v="presupuesto"><b>${D.rojos().length === 1 ? 'Una partida se pasó' : `${D.rojos().length} partidas se pasaron`} del presupuesto</b><br><span class="p">${h(D.rojos()[0].nombre + ': ' + D.rojos()[0].texto)}</span></button>` : ''}${veo('chat') && C.nuevo() ? `<button class="avisa" data-a="ir" data-v="chat"><b>${C.nuevo() === 1 ? 'Tienes 1 mensaje nuevo' : `Tienes ${C.nuevo()} mensajes nuevos`}</b><br><span class="p">En el chat interno</span></button>` : ''}${veo('tareas') && Y.pendientes().length ? (l => `<button class="avisa ${l[0].luz === 'rojo' ? 'm' : ''}" data-a="ir" data-v="tareas"><b>${l.length === 1 ? 'Tienes 1 tarea' : `Tienes ${l.length} tareas`} por hacer</b><br><span class="p">${h(`${txt(l[0].Titulo)}: ${l[0].dice.toLowerCase()}`)}</span></button>`)(Y.pendientes()) : ''}${veo('intranet') && D.nuevo() ? `<button class="avisa" data-a="ir" data-v="intranet"><b>${D.nuevo() === 1 ? 'Hay algo nuevo' : `Hay ${D.nuevo()} cosas nuevas`} en Intranet</b><br><span class="p">Comunicados y reconocimientos</span></button>` : ''}
    ${!guia.oculta && eq.i.ultima ? '<div class="t"><b>¿Es tu primera vez aquí?</b><div class="s">La guía te lleva paso a paso. Es opcional.</div><div class="fila"><button class="b a" data-a="ir" data-v="guia">Abrir la guía</button><button class="b" data-a="guiaoculta">No, gracias</button></div></div>' : ''}
    <div class="kp">${k.join('')}</div>${eq.tiene('ventas') && veo('inteligencia') && N.listos() ? (p => p.length ? '<h2>Qué atender hoy</h2>' + p.map(y => `<button class="t" data-a="iair" data-v="${h(y.ir[0])}" data-k="${h(y.ir[1])}"><b class="${y.urg === 5 ? 'rojo' : 'naranja'}">${h(y.que)}</b><div class="s">${h(y.porque)}</div></button>`).join('') + '<button class="b" data-a="ir" data-v="inteligencia">Ver todo</button>' : '')(ia.prioridades(eq).filter(y => y.urg >= 4 && y.area !== 'Agenda').slice(0, 3)) : ''}${imp.length ? '<h2>Impuestos que vienen</h2>' + imp.map(filaImp).join('') : ''}${cal && cal.length ? '<h2>Pagos e impuestos</h2>' + cal.slice(0, 6).map(E.filaCal).join('') : ''}${citas.length ? '<h2>Tus citas de hoy</h2>' + citas.map(c => tarjeta('citas', c)).join('') : ''}` };
}

// ---------------------------------------------------------------- almacen
function vAlmacen() {
  const x = filtros.almacen ||= { q: '', f: 'Todos', n: 40 }, al = d.almacen(eq), q = n.sinAcentos(x.q).split(' ').filter(Boolean), nom = Object.fromEntries(al.almacenes.map(a => [txt(a.Clave), txt(a.Nombre)]));
  let l = al.productos.filter(p => q.every(t => n.sinAcentos([p.Nombre, p.Codigo, p.Serie, p.Categoria, p.Marca].map(txt).join(' ')).includes(t)));
  if (x.f === 'Por resurtir') l = l.filter(p => p.bajo);
  const pre = x.f === 'Prestado';
  return { t: 'Almacén', mas: eq.puede('editar') ? 'nuevoprod' : '', der: '<button class="ic" data-a="escanear" aria-label="Escanear código">📷</button>', c: `<input class="busca" type="search" placeholder="Nombre o código" value="${h(x.q)}" data-busca="almacen" autocomplete="off"><div class="pe">${['Todos', 'Por resurtir', 'Prestado'].map(f => `<button class="${f === x.f ? 'si' : ''}" data-a="filtro" data-k="almacen" data-v="${f}">${f}</button>`).join('')}</div><div id="lista">
    ${!al.almacenes.length ? `<button class="avisa" data-a="nuevoalm"><b>Primero crea un almacén</b><br><span class="p">Por ejemplo: Oficina, o el nombre de un cliente.</span></button>` : ''}
    ${pre ? al.prestados.map(p => `<button class="t" data-a="ir" data-v="producto" data-k="${h(p.clave)}"><div class="x"><b>${h(p.producto)}</b>${etiqueta(`${p.piezas} pza`, 'naranja')}</div><div class="s">${h(p.persona)} · desde ${h(p.desde.slice(0, 10))} · ${h(p.nombreAlmacen)}</div></button>`).join('') || vacio('Nadie tiene nada prestado.')
    : l.slice(0, x.n).map(p => `<button class="t" data-a="ir" data-v="producto" data-k="${h(p.Clave)}"><div class="x"><b>${h(p.Nombre)}</b>${etiqueta(p.total, p.bajo || p.total <= 0 ? 'rojo' : 'verde')}</div><div class="s">${h(p.Codigo)}${Object.keys(p.por).length ? ' · ' + h(Object.entries(p.por).map(([a, c]) => `${nom[a] || 'Otro'}: ${c}`).join(', ')) : ''}</div></button>`).join('') || vacio('No hay productos aquí.')}${!pre && l.length > x.n ? '<button class="b" data-a="masfilas" data-k="almacen">Ver más</button>' : ''}</div>` };
}
function vProducto({ k }) {
  const al = d.almacen(eq), p = al.productos.find(x => x.Clave === k);
  if (!p) return { t: 'Producto', atras: 1, c: vacio('Este producto ya no existe.') };
  const nom = Object.fromEntries(al.almacenes.map(a => [txt(a.Clave), txt(a.Nombre)])), fotos = Array.isArray(p.Fotos) ? p.Fotos : [], ms = eq.filas('inventario_movimientos.xlsx').filter(m => txt(m.Clave) === k).slice(-12).reverse();
  return { t: 'Producto', atras: 1, c: `<div class="t"><div class="x"><h1>${h(p.Nombre)}</h1>${etiqueta(`${p.total} ${txt(p.Unidad) || 'pza'}`, p.bajo || p.total <= 0 ? 'rojo' : 'verde')}</div><p class="s">${h(p.Codigo)}</p>${Object.entries(p.por).map(([a, c]) => `<div class="x"><span class="g">${h(nom[a] || 'Otro almacén')}</span><b>${c}</b></div>`).join('')}</div>
    ${fotos.length ? `<div class="fotos">${fotos.map(f => `<img data-foto="${h(f.path)}" alt="Foto del producto">`).join('')}</div>` : ''}
    ${eq.puede('editar') ? '<button class="b v" data-a="mover">Anotar entrada o salida</button><div class="fila"><button class="b" data-a="fotoprod">📷 Foto</button><button class="b" data-a="editarprod">Editar</button></div>' : ''}
    <h2>Datos</h2><div class="t"><dl class="dat">${['Categoria', 'Marca', 'Modelo', 'Serie', 'Ubicacion', 'Costo', 'Precio', 'Minimo', 'Notas'].filter(c => txt(p[c]) && txt(p[c]) !== '0').map(c => `<dt>${{ Categoria: 'Categoría', Ubicacion: 'Ubicación', Minimo: 'Mínimo' }[c] || c}</dt><dd>${['Costo', 'Precio'].includes(c) ? pesos(num(p[c])) : h(p[c])}</dd>`).join('') || '<dt>Sin más datos</dt><dd></dd>'}</dl></div>
    <h2>Últimos movimientos</h2>${ms.map(m => `<div class="t"><div class="x"><b>${h(m.Tipo)}</b>${etiqueta((num(m.Cantidad) > 0 ? '+' : '') + num(m.Cantidad), num(m.Cantidad) < 0 ? 'rojo' : 'verde')}</div><div class="s">${h([m.Fecha, m['Nombre almacen'], m.Persona, m.Referencia, m.Usuario && 'por ' + txt(m.Usuario)].map(txt).filter(Boolean).join(' · '))}</div></div>`).join('') || '<p class="g">Sin movimientos.</p>'}` };
}
const camposProd = () => [['Nombre', 'Nombre', 'text', [], 1], ['Codigo', 'Código (vacío para crear uno)'], ['Categoria', 'Categoría', 'lista', unicos(eq.filas('inventario.xlsx').map(p => p.Categoria))], ['Marca', 'Marca'], ['Modelo', 'Modelo'], ['Serie', 'Número de serie'], ['Costo', 'Costo', 'num'], ['Precio', 'Precio', 'num'], ['Minimo', 'Avisarme cuando queden', 'num'], ['Ubicacion', 'Dónde está guardado'], ['Notas', 'Notas', 'area']];
const codigoLibre = (c, sid) => { if (eq.filas('inventario.xlsx').some(p => p.SID !== sid && nor(p.Codigo) === nor(c))) throw new Aviso(`Ya existe un producto con el código ${c}.`); };

// ---------------------------------------------------------------- personal
const PALETA = ['#1f6feb', '#238636', '#8957e5', '#bf4b8a', '#d97706', '#0e7490', '#b62324', '#4d7c0f', '#6d5bd0', '#a16207'];
const iniciales = t => { const p = txt(t).split(/\s+/).filter(x => /^\p{L}/u.test(x)); return p.length ? (p[0][0] + (p[1] ? p[1][0] : '')).toUpperCase() : '?'; };
function vOrganigrama() {
  const ns = d.nodos(eq), dep = unicos(ns.map(x => x.Departamento)), col = x => txt(x.Tipo) === 'Vacante' ? '#a16207' : PALETA[Math.max(0, dep.indexOf(txt(x.Departamento))) % PALETA.length], cerr = filtros.org ||= new Set(), hijos = {};
  for (const x of ns) (hijos[x.Jefe] ||= []).push(x);
  const rama = x => { const hs = hijos[x.Clave] || [], c = cerr.has(x.Clave); return `<div class="t per"><span class="car" style="background:${col(x)}">${txt(x.Tipo) === 'Vacante' ? '+' : h(iniciales(x.Nombre))}</span><div data-a="ir" data-v="persona" data-k="${h(x.Clave)}"><b>${txt(x.Tipo) === 'Vacante' ? 'Por cubrir' : h(x.Nombre)}</b><div class="s">${h([x.Puesto, x.Departamento].map(txt).filter(Boolean).join(' · '))}</div></div>${hs.length ? `<button class="ic" data-a="rama" data-v="${h(x.Clave)}" aria-label="${c ? 'Mostrar' : 'Esconder'} su equipo">${c ? hs.length : '−'}</button>` : ''}</div>${hs.length && !c ? `<div class="hijos">${hs.map(rama).join('')}</div>` : ''}`; };
  return { t: 'Organigrama', atras: 1, mas: eq.puede('editar') ? 'nuevapersona' : '', c: `<p class="g p">${ns.filter(x => txt(x.Tipo) !== 'Vacante').length} personas · ${ns.filter(x => txt(x.Tipo) === 'Vacante').length} por cubrir</p>${(hijos[''] || []).map(rama).join('') || vacio('Todavía no hay personas.', 'Agrégalas con el botón +.')}` };
}
function vPersona({ k }) {
  const ns = d.nodos(eq), x = ns.find(y => y.Clave === k);
  if (!x) return { t: 'Persona', atras: 1, c: vacio('Ya no está en el organigrama.') };
  const jefe = ns.find(y => y.Clave === x.Jefe), t = n.tel(x.Telefono), vac = txt(x.Tipo) === 'Vacante';
  return { t: vac ? 'Puesto por cubrir' : 'Persona', atras: 1, c: `<div class="t"><h1>${vac ? 'Por cubrir' : h(x.Nombre)}</h1><p class="s">${h([x.Puesto, x.Departamento].map(txt).filter(Boolean).join(' · '))}</p></div>${txt(x.Foto).startsWith('@') ? `<div class="fotos"><img data-foto="${h(x.Foto)}" data-ar="rrhh" alt="Foto"></div>` : ''}${t ? `<div class="fila"><button class="b" data-a="abrir" data-v="tel:+52${t}">📞 Llamar</button><button class="b" data-a="abrir" data-v="https://wa.me/52${t}">💬 WhatsApp</button></div>` : ''}
    <h2>Datos</h2><div class="t"><dl class="dat">${[['Depende de', jefe ? txt(jefe.Nombre) || 'Puesto por cubrir' : 'Nadie, está hasta arriba'], ['Tiene a su cargo', String(ns.filter(y => y.Jefe === k).length)], ['Ingreso', x.Ingreso], ['Correo', x.Correo], ['Teléfono', x.Telefono], ['Notas', x.Notas]].filter(y => txt(y[1])).map(y => `<dt>${y[0]}</dt><dd>${h(y[1])}</dd>`).join('')}</dl></div>${eq.puede('editar') ? `<button class="b" data-a="editarpersona">Editar</button>${vac ? '' : '<button class="b r" data-a="darbaja">¿Ya no trabaja aquí?</button>'}` : ''}` };
}

// ---------------------------------------------------------------- movimientos
const QUE = { alta: ['Agregó', 'verde'], cambio: ['Cambió', 'azul'], borrado: ['Borró', 'rojo'], recuperado: ['Recuperó', 'verde'], alterado: ['Alerta', 'rojo'] };
const TABLA = { 'crm.xlsx': 'Seguimiento', 'clientes.xlsx': 'Clientes', 'candidatos.xlsx': 'Candidatos', 'facturas.xlsx': 'Facturas', 'gastos_operativos.xlsx': 'Gastos', 'presupuestos.xlsx': 'Presupuestos', 'inventario.xlsx': 'Productos', 'almacenes.xlsx': 'Almacenes', 'citas.xlsx': 'Agenda', 'organigrama.xlsx': 'Organigrama', 'vacantes.xlsx': 'Vacantes', 'capacitaciones.xlsx': 'Capacitación', 'cursos.xlsx': 'Cursos', 'examenes_resultados.xlsx': 'Calificaciones', 'puntos.xlsx': 'Puntos', 'sucesion.xlsx': 'Sucesión', 'onboarding_grupos.xlsx': 'Grupos de Onboarding', 'onboarding_gente.xlsx': 'Onboarding', 'tabulador.xlsx': 'Tabulador', 'beneficios.xlsx': 'Beneficios', 'seguridad_documentos.xlsx': 'Seguridad e higiene', 'seguridad_versiones.xlsx': 'Versiones de seguridad', 'seguridad_incidentes.xlsx': 'Accidentes', 'presupuesto_anual.xlsx': 'Presupuesto anual', 'intranet.xlsx': 'Intranet', 'asistencia.xlsx': 'Ausencias', 'reclutadores.xlsx': 'Reclutadores', 'nomina_empleados.xlsx': 'Empleados de nómina', 'nominas.xlsx': 'Nóminas', 'nomina_recibos.xlsx': 'Recibos de nómina', 'nomina_prestamos.xlsx': 'Préstamos', 'correos_dia.xlsx': 'Correos del día', 'plantillas.json': 'Plantillas', 'datos/nomina_ajustes.json': 'Impuestos y datos de la empresa' };
function vMovs() {
  const av = eq.avisos(), x = filtros.movs ||= { f: av.length ? 'Avisos' : 'Todos', n: 40 }, vig = ['administrador', 'lider'].includes(n.rolDe(eq.lic)), l = x.f === 'Avisos' ? av : eq.movimientos();
  return { t: 'Movimientos', atras: 1, c: `${vig ? `<div class="pe">${[['Avisos', `Avisos${av.length ? ` (${av.length})` : ''}`], ['Todos', 'Todos']].map(([v, t]) => `<button class="${v === x.f ? 'si' : ''}" data-a="filtro" data-k="movs" data-v="${v}">${t}</button>`).join('')}</div>` : '<p class="g p">Aquí ves lo que has hecho tú.</p>'}${x.f === 'Avisos' && av.length ? '<button class="b" data-a="revisado" style="margin:0 0 12px">Ya los revisé todos</button>' : ''}
    ${l.slice(0, x.n).map(m => `<div class="t"><div class="x"><b class="${QUE[m.a][1]}">${QUE[m.a][0]} ${h(TABLA[m.t] || m.t.replace(/^datos\/|\.\w+$/g, '').replace(/_/g, ' '))}</b><span class="g p">${h(n.fmtHora(new Date(m.f * 1000)))}</span></div><div style="overflow-wrap:anywhere">${h(m.q)}</div>${m.motivo ? `<div class="${m.nivel === 'alto' ? 'rojo' : 'naranja'}"><b>${h(m.motivo)}</b></div>` : ''}${(m.c || []).slice(0, 6).map(c => `<div class="s">${h(c[0])}: ${h((c[1] ?? 'texto largo') || 'vacío').slice(0, 300)} → ${h((c[2] ?? 'texto largo') || 'vacío').slice(0, 300)}</div>`).join('')}<div class="s">${h([m.u, m.e].filter(Boolean).join(' · '))}</div></div>`).join('') || vacio(x.f === 'Avisos' ? 'Sin avisos. Todo en orden.' : 'Sin movimientos todavía.')}${l.length > x.n ? '<button class="b" data-a="masfilas" data-k="movs">Ver más</button>' : ''}${x.f === 'Avisos' && av.length ? '<p class="g p">Para recuperar algo borrado, ábrelo en Movimientos de tu computadora.</p>' : ''}` };
}

// ---------------------------------------------------------------- guia paso a paso, opcional
let guia = { listos: [], oculta: false };
const guardarGuia = () => b.guardar('guia', guia);
function pasosGuia() {
  const mio = (t, a) => Object.values((eq.d[a] || { propios: {} }).propios[t] || {}), t = [];
  t.push({ k: 'nube', t: 'Trae tus datos', x: 'Con internet, toca la flecha circular de Inicio. La primera vez tarda un poco.', e: 'Arriba debe decir: Sincronizado hace un momento.', v: 'nube', ok: () => !!eq.i.ultima });
  if (eq.tiene('rrhh')) t.push(
    { k: 'cand', t: 'Agrega un candidato', x: 'En Candidatos toca +. Con nombre, vacante y empresa basta.', e: 'Luis Pérez, Chofer, Aceros del Norte.', pes: 'candidatos', ok: () => mio('candidatos.xlsx', 'rrhh').length > 0 },
    { k: 'etapa', t: 'Cambia su etapa', x: 'Abre al candidato y toca Cambiar etapa. La fecha se anota sola.', e: 'De Contacto a Entrevista.', pes: 'candidatos', ok: () => mio('candidatos.xlsx', 'rrhh').some(r => /Etapa:/.test(txt(r.f.Notas))) },
    { k: 'doc', t: 'Toma foto de un documento', x: 'En la ficha del candidato toca Agregar foto o archivo y elige qué documento es.', e: 'La INE, por los dos lados.', pes: 'candidatos', ok: () => (eq.i.adjuntos || []).some(p => p.includes('/rrhh/')) },
    { k: 'rehoy', t: 'Empieza el día en Reclutar hoy', x: 'Ya viene en orden. Toca WhatsApp y se abre el chat con el mensaje escrito; o toca Citar y queda en tu Agenda.', e: 'Confirma su entrevista. Es mañana a las 10:00.', v: 'reclutarhoy' },
    { k: 'vac', t: 'Revisa qué vacante urge', x: 'En Por vacante ves cuántos candidatos faltan. Ver sugeridos busca a quien ya conoces.', e: 'Cumplió su garantía y ya buscó ese puesto.', v: 'porvacante' },
    { k: 'org', t: 'Revisa tu organigrama', x: 'Toca a una persona para ver sus datos. El botón − esconde a su equipo.', e: 'Para acomodarlo arrastrando, usa la computadora.', v: 'organigrama' },
    { k: 'lista', t: 'Pasa lista', x: 'En Más, Ausencias, toca Pasar lista de hoy. Todos salen como que vinieron: toca solo a quien faltó o llegó tarde y guarda.', e: 'Raúl, llegó 15 minutos tarde.', v: 'ausencias', ok: () => mio('asistencia.xlsx', 'rrhh').length > 0 },
    { k: 'ind', t: 'Lee tus indicadores', x: 'Empieza por lo rojo y toca cada uno: ahí está para qué sirve, un ejemplo y qué pasa si cambias la meta.', e: 'Si dice Sin datos, falta capturar en la computadora.', v: 'indicadores' });
  if (eq.tiene('facturacion')) t.push(
    { k: 'pago', t: 'Registra un pago', x: 'En Facturas abre una por cobrar y toca Registrar pago. Si es una parte, escribe solo esa cantidad.', e: 'Te deben 10,000 y te pagan 4,000.', pes: 'facturas', ok: () => mio('facturas.xlsx', 'facturacion').some(r => num(r.f['Monto pagado']) > 0) },
    { k: 'imp', t: 'Conoce tus fechas de impuestos', x: 'En Contabilidad toca Calendario. Los montos salen de las nóminas que cierras en tu computadora.', e: 'El 17 de cada mes, ISR e IMSS.', v: 'contabilidad' });
  if (eq.tiene('ventas')) t.push({ k: 'datos', t: 'Pon tus datos', x: 'En Más, Mis datos, escribe tu nombre, empresa y teléfono. Con eso se llenan los mensajes de WhatsApp y las respuestas de correo.', e: 'Mau, Mi Empresa, 81 1234 5678.', v: 'bandeja', ok: () => !!eq.json('datos/correo_perfil.json')[co.quien(eq)] },
    { k: 'buzon', t: 'Contesta un correo', x: 'Tu computadora baja los correos y aquí los ves al sincronizar. Abre uno, toca Contestar, elige una respuesta y mándala desde tu app de correo.', e: 'Pide precio: ya viene la lista de datos que necesitas para cotizar.', v: 'bandeja' }, { k: 'dia', t: 'Manda un correo del día', x: 'En Correos del día agrega uno con + y toca Escribir. Se abre tu app de correo con tu plantilla puesta.', e: 'Un contacto que conociste en una visita.', v: 'correos', ok: () => mio('correos_dia.xlsx', 'ventas').some(r => txt(r.f.Enviado) === 'Sí') });
  if (eq.tiene('ventas')) t.push({ k: 'cot', t: 'Haz una cotización', x: 'En Más, Cotizaciones, toca Nueva. Escribe empresa, vacante, sueldo y cómo cobras. Elige forma de pago y garantía. Toca Mandar: escoges el mensaje y se comparte el PDF.', e: 'Técnico, $18,000, 24 días de salario: $14,400.', v: 'cotizaciones', ok: () => mio('cotizaciones.xlsx', 'ventas').length > 0 });
  if (eq.tiene('rrhh')) t.push({ k: 'eqa', t: 'Entrega un aparato', x: 'En Más, Equipo asignado, abre uno disponible y toca Entregar. Los aparatos se dan de alta en la computadora.', e: 'El Samsung A15 lo tiene Raúl.', v: 'equipoasignado' });
  if (eq.tiene('legal')) t.push({ k: 'leg', t: 'Revisa lo legal', x: 'En Más, Legal, mira lo que venció o falta. Toca un documento para verlo o subir la versión nueva con una foto o PDF.', e: 'Contrato de un cliente: vence en 20 días.', v: 'legal' });
  if (eq.tiene('rrhh')) t.push({ k: 'enc', t: 'Pregunta cómo está tu gente', x: 'En Más, Encuestas, abre una de clima. Es anónima y sale sola en el reloj después de checar. La de salida la pides a quien se va.', e: 'Clima laboral 2027.', v: 'encuestas' });
  if (eq.tiene('reloj')) t.push({ k: 'reloj', t: 'Pon un reloj en la entrada', x: 'En Más, Reloj checador, toca Usar este aparato como reloj. Solo los aparatos que autorices registran. Lee el pase o la credencial con la cámara, o el número y el PIN.', e: 'Una tableta vieja, conectada a la corriente.', v: 'reloj' });
  t.push({ k: 'intra', t: 'Reconoce un buen trabajo', x: 'En Más, Intranet, toca Reconocer a alguien. Ahí también llegan los comunicados. Toca una carita para que sepan que lo viste.', e: 'Raúl ayudó a cargar el camión sin que se lo pidieran.', v: 'intranet' });
  if (eq.tiene('rrhh')) t.push({ k: 'onb', t: 'Pasa lista a los nuevos', x: 'En Más, Onboarding, abre el grupo y toca Pasar lista. Toca a cada persona para marcar lo que ya hizo y graduarla.', e: 'Enero 2027: 6 personas.', v: 'onboarding' }, { k: 'ava', t: 'Revisa quién va atrasado', x: 'En Más, Avance y ascensos, sale primero a quién le faltan cursos obligatorios. También ves puntos y quién está listo para subir.', e: 'Luis: le falta Qué hacer en un incendio.', v: 'avance' });
  if (eq.tiene('facturacion')) t.push({ k: 'pre', t: 'Cuida tu presupuesto', x: 'En Más, Presupuesto anual, lo rojo ya se pasó y lo naranja va por pasarse. Se arma en tu computadora.', e: 'Festividades: llevas 85% y falta diciembre.', v: 'presupuesto' });
  t.push({ k: 'chat', t: 'Escríbele a tu equipo', x: 'En Más, Chat interno, elige Todo el equipo, tu área o a una persona. Con + haces un grupo privado. Lo de dos personas solo lo leen ellas. Tarda unos segundos en llegar.', e: '¿Quién tiene las llaves de la camioneta?', v: 'chat', ok: () => (eq._ch || []).some(m => m.mio) }, { k: 'tarea', t: 'Asigna una tarea', x: 'En Más, Tareas, toca +. Elige cómo se mide: a mano, por pasos, o sola con lo que pasa en la app. Ábrela para anotar cuánto llevas.', e: 'Cubrir una vacante de 4 lugares: con 3 contratados marca 75%.', v: 'tareas', ok: () => eq.filas('tareas.xlsx').length > 0 });
  t.push({ k: 'avisar', t: 'Avísale a tu equipo', x: 'En Más, Avisos del equipo, avisa si alguien podría irse, o pide una baja. Solo lo abre el área que lo atiende.', e: 'Diana dice que le ofrecen más en otra empresa.', v: 'avisosequipo' });
  t.push({ k: 'rep', t: 'Lee tu primer reporte', x: 'En Reportes abre Resumen para dirección y cambia el periodo arriba.', e: 'Este mes contra el anterior.', v: 'reportes' });
  if (eq.tiene('almacen')) t.push({ k: 'alm', t: 'Mueve algo de tu almacén', x: 'En Almacén toca la cámara y escanea el código, o busca el producto. Después toca Anotar entrada o salida.', e: 'Prestas una laptop a Carlos.', pes: 'almacen', ok: () => mio('inventario_movimientos.xlsx', 'almacen').length > 0 });
  t.push({ k: 'movs', t: 'Revisa los avisos', x: 'Si alguien borra o cambia algo delicado, aquí aparece quién y cuándo.', e: 'Ana borró una factura.', v: 'movs' }, { k: 'arch', t: 'Prepárate para cuando no haya internet', x: 'La app sigue funcionando y guarda todo. Al volver la señal se manda solo. También puedes pasar los datos con un archivo.', e: 'En una planta sin señal.', v: 'archivo' });
  return t;
}
function vGuia() {
  const ps = pasosGuia(), ok = p => guia.listos.includes(p.k) || !!(p.ok && p.ok()), hechos = ps.filter(ok).length, sig = ps.find(p => !ok(p));
  return { t: 'Guía paso a paso', atras: 1, c: `<p class="g">Es opcional. Hazla en orden y a tu ritmo: ${hechos} de ${ps.length} listos.</p><div class="bar" style="margin-bottom:16px"><i style="width:${100 * hechos / ps.length}%"></i></div>${ps.map((p, i) => p === sig ? `<div class="t" style="border:2px solid var(--naranja)"><span class="naranja p"><b>Paso ${i + 1}</b></span><h1 style="font-size:19px;margin:2px 0 6px">${p.t}</h1><p>${p.x}</p><p class="s">Ejemplo: ${p.e}</p><button class="b a" data-a="guiair" data-k="${p.k}">Llévame ahí</button><button class="b" data-a="guialisto" data-k="${p.k}">Ya lo hice</button></div>` : `<button class="t" data-a="guiair" data-k="${p.k}"><div class="x"><span>${i + 1}. ${p.t}</span>${ok(p) ? '<span class="et verde">Listo</span>' : ''}</div></button>`).join('')}${sig ? '' : '<p class="verde" style="text-align:center"><b>Terminaste. Ya conoces lo principal.</b></p>'}<button class="b" data-a="guiacero">Empezar de nuevo</button>` };
}
const filaImp = x => `<div class="t"><div class="x"><b>${h(x.titulo)}</b>${etiqueta(x.faltan < 0 ? 'Ya pasó' : x.faltan === 0 ? 'Hoy' : x.faltan === 1 ? 'Mañana' : `En ${x.faltan} días`, x.faltan < 0 ? 'rojo' : x.faltan <= 5 ? 'naranja' : 'verde')}</div><div class="s">${fmt(x.fecha)} · ${h(x.detalle)}</div></div>`;

// ---------------------------------------------------------------- mas
const op = (icono, t, s, a) => `<button class="t per" ${a}><span style="font-size:24px">${icono}</span><div><b>${h(t)}</b><div class="s">${h(s)}</div></div></button>`;
const puedeTraer = () => em.limite(eq.lic) > 1;
function vMas() {
  const av = eq.avisos().length, v = (i, t, s, x, k = '') => !veo(x, k) ? '' : op(i, t, s, `data-a="ir" data-v="${x}" data-k="${k}"`), m = k => v(M[k].icono, M[k].nombre, '', 'lista', k), pes = (i, t, k) => op(i, t, '', `data-a="pes" data-v="${k}"`), lista = k => !tieneM(k) ? '' : pestanas().some(p => p[0] === k) ? pes(M[k].icono, M[k].nombre, k) : m(k), a = x => eq.tiene(x);
  return { t: 'Más', c: (a('ventas') ? '<h2 style="margin-top:4px">Ventas</h2>' + v('💬', 'Mis correos', N.listos() && co.porContestar(eq).length ? `${co.porContestar(eq).length} por contestar` : 'Con respuestas sugeridas', 'bandeja') + v('🆕', 'Correos del día', 'Escribe uno por uno', 'correos') + v('💵', 'Cotizaciones', O.seguir() ? `${O.seguir()} por seguir hoy` : 'La general y a la medida', 'cotizaciones') + v('📋', 'Plantillas', 'Los mensajes que mandas', 'plantillas') + lista('crm') + lista('clientes') : '')
    + (a('rrhh') ? '<h2>Recursos Humanos</h2>' + v('✅', 'Reclutar hoy', 'Qué hacer con cada candidato', 'reclutarhoy') + v('🎯', 'Por vacante', 'Lo que falta y a quién invitar', 'porvacante') + lista('candidatos') + v('👥', 'Organigrama', 'Quién es quién', 'organigrama') + v('🕘', 'Ausencias', 'Pasar lista, faltas y retardos', 'ausencias') + v('📊', 'Indicadores', 'Qué significan y qué hacer', 'indicadores') + lista('vacantes')  + v('💻', 'Equipo asignado', 'Quién tiene cada aparato', 'equipoasignado') + v('🙂', 'Encuestas', 'De clima laboral y de salida', 'encuestas') + v('🚪', 'Bajas', 'Quién se fue y por qué', 'bajas') + '<h2>Desarrollo y bienestar</h2>' + v('🌱', 'Onboarding', 'Grupos, lista y graduados', 'onboarding') + v('🎓', 'Capacitación', 'Cursos y quién los terminó', 'capacitacion') + v('📶', 'Avance y ascensos', 'Obligatorios, exámenes y puntos', 'avance') + v('🎁', 'Compensación', 'Tabulador y beneficios', 'compensacion') + v('🦺', 'Seguridad e higiene', O.seguridad() ? `${O.seguridad()} por atender` : 'Documentos y accidentes', 'seguridad') : '')
    + (a('facturacion') ? '<h2>Finanzas</h2>' + lista('facturas') + lista('gastos') + v('📈', 'Estado de Resultados', 'Ingresos, gastos y utilidad', 'reporte', 'finanzas') + v('🎯', 'Presupuesto anual', D.rojos().length ? `${D.rojos().length} ya se pasaron` : 'Lo planeado contra lo gastado', 'presupuesto') + v('🏛', 'SAT', 'Facturas, compras y qué hacer', 'sat') + v('🧾', 'Contabilidad', 'Nómina, préstamos e impuestos', 'contabilidad') : '')
    + (a('reloj') ? '<h2>Asistencia</h2>' + v('🕘', 'Reloj checador', Q.kiosco() ? 'Este aparato es un reloj' : 'Quién está y usar este aparato', 'reloj') : '')
    + (a('legal') ? '<h2>Legal</h2>' + v('⚖️', 'Legal', O.legal() ? `${O.legal()} por atender` : 'Contratos y reglamentos', 'legal') : '')
    + '<h2>General</h2>' + v('📰', 'Intranet', D.nuevo() ? `${D.nuevo()} sin leer` : 'Comunicados y reconocimientos', 'intranet') + v('💬', 'Chat interno', C.nuevo() ? `${C.nuevo()} sin leer` : 'Con todos, tu área o una persona', 'chat') + v('☑️', 'Tareas', (k => k ? `${k} por hacer` : 'Qué hacer y cuánto llevas')(Y.pendientes().length), 'tareas') + v('📘', 'Documentos del equipo', O.leer() ? `Te falta leer ${O.leer()}` : 'Reglamentos y manuales', 'documentos') + v('📣', 'Avisos del equipo', Q.pendientes() ? `${Q.pendientes()} por atender` : 'Riesgos, bajas y conducta', 'avisosequipo') + (a('almacen') ? pes('📦', 'Almacén', 'almacen') : '') + lista('citas') + v('📑', 'Reportes', 'De todas tus áreas', 'reportes') + v('🔢', 'Estadísticas', 'Los totales de tu historial', 'estadisticas') + (a('ventas') ? v('🧠', 'Inteligencia', 'Qué atender hoy y qué se espera', 'inteligencia') : '') + v('🛡', 'Movimientos', av ? `${av} por revisar` : 'Quién hizo qué', 'movs') + v('🧭', 'Guía paso a paso', 'Opcional, para empezar de cero', 'guia')
    + '<h2>Este celular</h2>' + op('ⓘ', '¿Qué necesito?', 'Salgo con urgencia, perdí un aparato, sin internet…', 'data-a="ir" data-v="necesito"') + op('🪪', 'Mis datos', 'Tu nombre y teléfono para los mensajes', 'data-a="misdatos"') + (cuenta.empresas.length > 1 || puedeTraer() ? op('🏢', 'Cambiar de empresa', cuenta.empresas.length > 1 ? `Estás en ${eq.e.nombre}` : 'O traer otra de tu computadora', 'data-a="empresa"') : '') + op('✅', 'Poner al día', nuevaVersion || apkNuevo ? 'Hay una versión nueva' : eq.i.sucio ? 'Tienes cambios por mandar' : 'Datos y versión, con un botón', 'data-a="ir" data-v="aldia"') + op('🔒', 'Bloquear ahora', '', 'data-a="bloquear"') + op('🔑', 'Cambiar mi PIN', '', 'data-a="cambiarpin"') + op('🗑', 'Quitar mi cuenta de este celular', 'Tus datos siguen en tus otros equipos', 'data-a="salir"')
    + `<h2>Solo en tu computadora</h2><div class="t"><div class="s">${[a('ventas') && 'Envíos masivos, extraer correos y revisar rebotes', a('facturacion') && 'Calcular y cerrar la nómina, timbrar facturas, DIOT y contabilidad electrónica', eq.lic.maestra && 'Crear licencias y accesos', 'Reportes en Excel y respaldos'].filter(Boolean).join('<br>')}</div></div>`
    + `<p class="g p" style="text-align:center;margin-top:18px">${h(eq.lic.nombre)} · ${h(eq.lic.maestra ? 'Cuenta maestra' : n.ROLES[n.rolDe(eq.lic)])}<br>MauSenderPro ${VERSION}</p>` };
}
function vNube() {
  const g = eq.e.github;
  return { t: 'Sincronización', atras: 1, c: g ? `<div class="t"><b class="verde">Conectado</b><div class="s">${h(g.repo)}</div><p class="s" id="nube">${estadoNube()}</p></div><button class="b v" data-a="sinc">Sincronizar ahora</button><button class="b" data-a="conectar">Cambiar el permiso</button><p class="g p" style="margin-top:16px">Se sincroniza solo mientras la app está abierta y al volver a ella. Todo viaja cifrado: ni GitHub puede leerlo.</p>`
    : `<p>Conecta este celular con el GitHub que ya usa tu computadora. Son los mismos dos datos.</p><ol class="pasos"><li>En tu computadora: Configuración, Poner al día, Sincronización. Actívala por GitHub.</li><li>Aquí pega la liga de tu repositorio y el permiso.</li></ol><button class="b v" data-a="conectar">Conectar</button><p class="g p" style="margin-top:16px">Si creas tu kit después de activar GitHub, el acceso ya trae la conexión y te saltas este paso.</p>` };
}
const cambiarA = async i => { cuenta.activa = i; await b.guardar('cuenta', cuenta); pila = []; pestana = 'inicio'; filtros = {}; await abrirEquipo(); };
let listo = {};                                   // que paso de «Dejar todo listo» va: '' | va | bien | mal
function vAlDia() {
  const hay = nuevaVersion || apkNuevo, paso = (k, t) => { const [m, c] = { va: ['◐', 'naranja'], bien: ['✓', 'verde'], mal: ['✗', 'rojo'] }[listo[k]] || ['○', 'g']; return `<p class="${c}" style="margin:8px 0">${m} &nbsp;${t}</p>`; };
  return { t: 'Poner al día', atras: 1, c: `<div class="t"><b style="font-size:19px">Todo con un solo botón</b><div class="s" style="margin:6px 0 10px">Tócalo antes de cambiar de aparato o al terminar tu día.</div>${paso('datos', 'Mandar y traer mis datos')}${cuenta.empresas.length > 1 ? paso('otras', 'También los de mis otras empresas') : ''}${paso('version', 'Buscar la versión más nueva')}<button class="b v" data-a="todolisto"${listo.corre ? ' disabled' : ''}>${listo.corre ? 'Trabajando…' : 'Dejar todo listo'}</button></div>
    <h2>O una sola cosa</h2>` + op('🔄', 'Solo pasar mis datos', eq.e.github ? `Última vez: ${relativo(eq.i.ultima)}` : 'Sin conectar', 'data-a="ir" data-v="nube"') + op('⬆️', 'Solo la versión nueva', hay ? 'Hay una versión nueva' : `Tienes la ${VERSION}`, 'data-a="ir" data-v="version"') + op('📁', 'Pasar por archivo', 'Con tu computadora, sin internet', 'data-a="ir" data-v="archivo"')
    + '<p class="g p" style="margin-top:14px">La copia completa de tus datos se hace en la computadora: Configuración, Poner al día. Lo de este celular ya va en ella después de sincronizar.</p>' };
}
const quienSoy = () => eq.lic.maestra ? 'm' : eq.lic.cliente ? 'c' : 'e';
function vVersion() {
  const hay = nuevaVersion || apkNuevo;
  return { t: 'Actualizaciones', atras: 1, c: `<div class="t"><b class="${hay ? 'naranja' : 'verde'}" style="font-size:19px">${hay ? 'Hay una versión nueva' : '✓ Estás al día'}</b><div class="s" style="margin-top:6px">Tienes la ${VERSION}${apkNuevo ? `. La nueva es la ${h(apkNuevo.version)}` : ''}</div></div>${hay ? '<button class="b v" data-a="actualizar">Actualizar</button>' : '<button class="b v" data-a="buscarversion">Buscar versión nueva</button>'}<p class="g p" style="margin-top:16px">Cambia solo la app. Tus datos no se tocan.${enApk ? ' Android te va a preguntar: acepta Instalar. Si pide permiso para apps desconocidas, actívalo para MauSenderPro y regresa.' : ''}</p>` };
}
function vNecesito(x) {
  const l = SITUACIONES.filter(s => s.cel && s.quien.includes(quienSoy())), s = l.find(q => q.k === x.k);
  if (s) return { t: s.t, atras: 1, c: `<div class="t" style="border-left:5px solid ${GRUPOS_AYUDA[s.g][1]}"><div style="font-size:34px">${s.i}</div><div class="s">${h(s.s)}</div></div><ol class="pasos">${s.cel[0].map(p => `<li>${h(p)}</li>`).join('')}</ol>${s.cel[1] ? `<button class="b v" data-a="ir" data-v="${s.cel[1]}">Llévame ahí</button>` : ''}` };
  return { t: '¿Qué necesito?', atras: 1, c: '<p class="g">Toca lo que te está pasando.</p>' + Object.entries(GRUPOS_AYUDA).map(([g, [nombre, color]]) => { const q = l.filter(y => y.g === g); return q.length ? `<h2 style="color:${color}">${h(nombre)}</h2>` + q.map(y => op(y.i, y.t, y.s, `data-a="ir" data-v="necesito" data-k="${y.k}" style="border-left:5px solid ${color}"`)).join('') : ''; }).join('') };
}
const vArchivo = () => ({ t: 'Pasar por archivo', atras: 1, c: `<p class="g">Sirve cuando no hay internet. El archivo va cifrado.</p><h2>De la computadora al celular</h2><ol class="pasos"><li>En la computadora: Configuración, Poner al día, Sincronización, <b>Crear archivo para el celular</b>.</li><li>Pásalo a tu celular por cable o AirDrop.</li><li>Toca aquí y elígelo.</li></ol><button class="b v" data-a="recibir">Recibir archivo</button><h2>Del celular a la computadora</h2><ol class="pasos"><li>Toca aquí y guárdalo.</li><li>Pásalo a la computadora.</li><li>Allá: Configuración, Poner al día, Sincronización, <b>Recibir archivo del celular</b>.</li></ol><button class="b a" data-a="mandar">Crear archivo con mis cambios</button>` });

// ---------------------------------------------------------------- navegar y pintar
const E = extras({ encListo: () => Q.encListo(), eq: () => eq, filtros: () => filtros, pila: () => pila, h, etiqueta, vacio, formulario, elegir, confirmar, nota, ir, pintar, hecho, unicos, filaImp, abrir: v => A.abrir({ v }) });
const N = nuevos({ eq: () => eq, filtros: () => filtros, pila: () => pila, h, etiqueta, vacio, formulario, elegir, confirmar, ir, pintar, hecho, abrir: v => A.abrir({ v }) });
const Q = equipo({ eq: () => eq, pila: () => pila, h, etiqueta, vacio, formulario, elegir, confirmar, nota, ir, pintar, hecho, falla, app, camara, programar, sincronizar: () => sincronizar(true), bloquear: () => bloquear() });
const O = oficina({ eq: () => eq, filtros: () => filtros, pila: () => pila, h, etiqueta, vacio, formulario, elegir, confirmar, nota, ir, pintar, hecho, entregar, pedirArchivo: a => pedirArchivo(a), foto, crudoDe: a => crudoDe(a) });
const D = desarrollo({ eq: () => eq, filtros: () => filtros, pila: () => pila, h, etiqueta, vacio, formulario, elegir, confirmar, pintar, hecho, pedirArchivo: a => pedirArchivo(a), foto, crudoDe: a => crudoDe(a), abre: (p, s) => abre(eq.lic, p, s) });
const S = fiscal({ eq: () => eq, filtros: () => filtros, pila: () => pila, h, etiqueta, vacio, formulario, elegir, confirmar, nota, ir, pintar, hecho, entregar, abre: (p, s) => abre(eq.lic, p, s) });
const C = chat({ eq: () => eq, pila: () => pila, h, etiqueta, vacio, formulario, elegir, confirmar, hecho, nota, pintar, programar: ms => programar(ms), app });
const Y = tareas({ eq: () => eq, filtros: () => filtros, pila: () => pila, h, etiqueta, vacio, formulario, elegir, confirmar, hecho });
const VISTAS = { ...E.V, ...N.V, ...Q.V, ...O.V, ...S.V, ...D.V, ...C.V, ...Y.V, ficha: vFicha, producto: vProducto, lista: x => vLista(x.k), organigrama: vOrganigrama, persona: vPersona, guia: vGuia, movs: vMovs, nube: vNube, aldia: vAlDia, archivo: vArchivo, version: vVersion, necesito: vNecesito };
function pestanas() {
  const r = [['inicio', '🏠', 'Inicio']];
  for (const k of ['candidatos', 'facturas']) if (tieneM(k)) r.push([k, M[k].icono, M[k].nombre]);
  if (eq.tiene('almacen') && veo('almacen')) r.push(['almacen', '📦', 'Almacén']);
  if (r.length < 4 && tieneM('clientes')) r.splice(1, 0, ['clientes', '👔', 'Clientes']);
  if (r.length < 4 && tieneM('vacantes')) r.push(['vacantes', '📌', 'Vacantes']);
  return [...r, ['mas', '☰', 'Más']];
}
function pintar(arriba) {
  if (!eq || !b.abierta() || Q.enReloj()) return;
  const cima = pila.at(-1), lg = cima ? lugarDe(cima.v, cima.k) : pestana === 'almacen' ? PV.almacen : PANT[pestana] || []; eq.lugar = CON_PERMISO.has(lg[0]) ? lg : [];
  const v = cima ? !veo(cima.v, cima.k) ? { t: 'Sin permiso', atras: 1, c: vacio('Tu puesto no incluye esta pantalla.', 'Si la necesitas, pídela a tu administrador.') } : VISTAS[cima.v](cima) : pestana === 'inicio' ? vInicio() : pestana === 'mas' ? vMas() : pestana === 'almacen' ? vAlmacen() : vLista(pestana), y = scrollY, av = eq.avisos().length;
  app.innerHTML = `<header${v.color ? ` style="border-bottom:3px solid ${h(v.color)}"` : ''}>${v.atras || cima ? '<button class="ic n" data-a="atras" aria-label="Regresar">‹</button>' : ''}<h1>${h(v.t)}</h1>${v.der || ''}${v.mas ? `<button class="ic v" data-a="${v.mas}" aria-label="Agregar">＋</button>` : ''}</header><main>${v.c}</main><nav>${pestanas().map(([k, i, t]) => `<button class="${pestana === k ? 'si' : ''}" data-a="pes" data-v="${k}"><i>${i}</i>${t}${k === 'mas' && av ? `<span class="globo">${av > 99 ? '99+' : av}</span>` : ''}</button>`).join('')}</nav>`;
  scrollTo(0, arriba ? 0 : y);
  for (const x of app.querySelectorAll('.pe .si')) x.parentNode.scrollLeft = x.offsetLeft - (innerWidth - x.offsetWidth) / 2;       // que se vea lo elegido
  verFotos();
}
const ligas = new Map();
async function verFotos() {
  for (const i of app.querySelectorAll('[data-foto]')) {
    const f = i.dataset.foto;
    try { if (!ligas.has(f)) ligas.set(f, URL.createObjectURL(new Blob([await eq.adjunto(i.dataset.ar || 'almacen', f)], { type: 'image/jpeg' }))); i.src = ligas.get(f); } catch { i.remove(); }
  }
}
const sinNota = () => { $('#nota').hidden = true; };
function ir(x) { sinNota(); pila.push({ ...x, y: scrollY }); history.pushState({ n: pila.length }, ''); pintar(true); }
addEventListener('popstate', () => { if (!hoja.hidden) { quitarHoja(); history.pushState({ n: pila.length }, ''); return; } const x = pila.pop(); pintar(); if (x) scrollTo(0, x.y); });
const actual = () => { const x = pila.at(-1); return { m: M[x.k], f: eq.fila(M[x.k].tabla, x.s), s: x.s }; };
async function hecho(t) { pintar(); nota(t, 'bien'); programar(4000); }

// ---------------------------------------------------------------- acciones
const pedirArchivo = acepta => new Promise(si => { const i = document.createElement('input'); i.type = 'file'; if (acepta) i.accept = acepta; i.style.display = 'none'; document.body.append(i); i.onchange = () => { si(i.files[0]); i.remove(); }; i.oncancel = () => { si(); i.remove(); }; i.click(); });
const crudoDe = async f => new Uint8Array(await f.arrayBuffer());
async function foto(f, lado = 1600) {          // reduce la foto y le quita la ubicacion y demas datos ocultos
  const im = await createImageBitmap(f, { imageOrientation: 'from-image' }).catch(() => { throw new Aviso('No se pudo abrir esa foto.'); }), e = Math.min(1, lado / Math.max(im.width, im.height)), c = document.createElement('canvas');
  c.width = Math.round(im.width * e); c.height = Math.round(im.height * e); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return crudoDe(await new Promise(si => c.toBlob(si, 'image/jpeg', .84)));
}
async function entregar(nombre, crudo, tipo, texto) {
  if (enApk) { window.Android.guardar(nombre, n.b64(crudo), tipo); return; }
  const f = new File([crudo], nombre, { type: tipo });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share(texto && navigator.canShare({ files: [f], text: texto }) ? { files: [f], text: texto } : { files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xml: 'application/xml' };
async function nuevoRegistro(k) {
  const m = M[k];
  const r = await formulario(`Nuevo: ${m.uno}`, m.campos(), m.nuevo ? m.nuevo() : {}, 'Guardar', async r => { if (m.revisa) m.revisa(r); if (m.completa) r = m.completa(r); await eq.agregar(m.tabla, { ...(m.alta || {}), ...(m.sello ? { [m.sello]: fmt(new Date()) } : {}), ...(m.clave ? { Clave: d.clave() } : {}), ...r }); });
  if (r) hecho('Guardado');
}
const camposPersona = (ns, x) => { const malos = x ? new Set([x.Clave, ...d.debajo(x.Clave, ns)]) : new Set(); return [['Nombre', 'Nombre', 'text', [], 1], ['Puesto', 'Puesto'], ['Departamento', 'Departamento', 'lista', unicos(ns.map(y => y.Departamento))], ['Jefe', 'Depende de', 'elige', [{ v: '', t: 'Nadie, está hasta arriba' }, ...ns.filter(y => !malos.has(y.Clave)).map(y => ({ v: y.Clave, t: `${txt(y.Nombre) || 'Por cubrir'} (${txt(y.Puesto) || 'sin puesto'})` }))]], ['Ingreso', 'Fecha de ingreso', 'fecha'], ['Telefono', 'Teléfono', 'tel'], ['Correo', 'Correo', 'email'], ['Notas', 'Notas', 'area']]; };
const A = {
  pes: ({ v }) => { sinNota(); pila = []; pestana = pestanas().some(p => p[0] === v) ? v : 'inicio'; pintar(true); },
  ver: ({ k, v }) => { filtros[k] = { q: '', f: v, n: 40 }; pila = []; if (pestanas().some(p => p[0] === k)) { pestana = k; pintar(true); } else { pestana = 'mas'; ir({ v: 'lista', k }); } },
  ir: x => ir({ v: x.v, k: x.k, s: x.s }), atras: () => history.back(),
  filtro: ({ k, v }) => { Object.assign(filtros[k] ||= { q: '' }, { f: v, n: 40 }); pintar(true); }, masfilas: ({ k }) => { filtros[k].n += 60; pintar(); },
  rama: ({ v }) => { const s = filtros.org; s.has(v) ? s.delete(v) : s.add(v); pintar(); },
  abrir: ({ v }) => { if (enApk) window.Android.abrir(v); else if (v.startsWith('https')) window.open(v, '_blank', 'noopener'); else location.href = v; },
  nuevo: () => nuevoRegistro(pila.length ? pila.at(-1).k : pestana),
  editar: async () => { const { m, f, s } = actual(); if (await formulario(`Editar ${m.uno}`, m.campos(), f, 'Guardar', async r => { if (m.revisa) m.revisa(r, s); if (m.completa) r = m.completa(r); await eq.cambiar(m.tabla, s, r); })) hecho('Guardado'); },
  borrar: async () => { const { m, f, s } = actual(); if (await confirmar(`¿Borrar ${txt(m.titulo(f))}?`, 'Se borra en todos tus equipos. En la computadora se puede recuperar, en Movimientos.', 'Sí, borrar', 1)) { await eq.borrar(m.tabla, s); history.back(); nota('Borrado'); programar(4000); } },
  etapa: async () => { const { m, f, s } = actual(), e = await elegir('¿En qué etapa está?', d.ETAPAS.map(t => ({ t, v: t })), txt(f.Estatus)); if (e && e !== txt(f.Estatus)) { await eq.cambiar(m.tabla, s, d.cambioEtapa(f, e)); hecho(`Ahora está en: ${e}`); } },
  resultado: async () => { const { m, f, s } = actual(); if (await formulario('¿Qué pasó?', [['Resultado', 'Resultado', 'elige', d.RESULTADOS], ['x', 'Agregar una nota', 'area']], f, 'Guardar', r => eq.cambiar(m.tabla, s, { Resultado: r.Resultado, Fecha: fmt(new Date()), Notas: [txt(f.Notas), r.x && `[${n.fmtHora(new Date())}] ${r.x}`].filter(Boolean).join('\n') }).then(() => 1))) hecho('Guardado'); },
  cobrar: async () => { const { m, f, s } = actual(), p = d.pendiente(f); if (await formulario('Registrar pago', [['m', `Cuánto te pagaron (faltan ${pesos(p)})`, 'num', [], 1]], { m: p }, 'Guardar pago', r => eq.cambiar(m.tabla, s, d.abono(f, r.m)).then(() => 1))) hecho('Pago registrado'); },
  estado: async () => { const { m, f, s } = actual(), e = await elegir('Estado de la factura', d.ESTADOS_FACTURA.filter(t => t !== 'Pago parcial').map(t => ({ t, v: t })), txt(f.Estado)); if (e && e !== txt(f.Estado)) { await eq.cambiar(m.tabla, s, d.cambioEstado(f, e)); hecho(`Ahora está: ${e}`); } },
  cubrir: async () => { const { f } = actual(); if (await formulario('Ya entró alguien', [['x', 'Nombre de la persona (opcional)']], {}, 'Cubrir un lugar', r => eq.aplicar(d.cubrir(eq, f, r.x)).then(() => 1))) hecho('Lugar cubierto'); },
  cancelarvac: async () => { const { m, f, s } = actual(); if (await confirmar('¿Cancelar la vacante?', 'Se conserva en el historial, pero deja de contar como abierta.', 'Sí, cancelar')) { await eq.cambiar(m.tabla, s, { Estado: 'Cancelada', Cierre: fmt(new Date()) }); hecho('Vacante cancelada'); } },
  verdoc: async ({ p, n: nombre, ar }) => { nota('Abriendo…'); const x = await eq.adjunto(ar || 'rrhh', p), ext = (p.split('.')[1] || '').toLowerCase(), t = MIME[ext] || 'application/octet-stream'; $('#nota').hidden = true;
    if (t.startsWith('image/')) { const u = URL.createObjectURL(new Blob([x], { type: t })); abrirHoja(`<h1>${h(nombre)}</h1><img src="${u}" alt="" style="width:100%;border-radius:12px"><button class="b a" id="g">Guardar o compartir</button><button class="b" id="no">Cerrar</button>`, el => { el.querySelector('#no').onclick = () => quitarHoja(); el.querySelector('#g').onclick = () => entregar(nombre.includes('.') ? nombre : `${nombre}.${ext}`, x, t); }); }
    else if (await confirmar(nombre, 'Se abre con las opciones de tu celular para verlo, guardarlo o mandarlo.', 'Abrir')) await entregar(nombre.includes('.') ? nombre : `${nombre}.${ext}`, x, t); },
  subirdoc: async () => { const { m, f, s } = actual(), a = await pedirArchivo('image/*,.pdf,.doc,.docx'); if (!a) return; const tipo = await elegir('¿Qué documento es?', d.TIPOS_DOC.map(t => ({ t, v: t }))); if (!tipo) return; nota('Guardando…'); const im = a.type.startsWith('image/'), x = im ? await foto(a) : await crudoDe(a), ext = im ? 'jpg' : ((a.name.match(/\.(\w{1,8})$/) || [])[1] || 'pdf').toLowerCase(), path = await eq.adjuntar('rrhh', m.docs, x, ext);
    const lista = eq.fila(m.tabla, s).Documentos; await eq.cambiar(m.tabla, s, { Documentos: [...(Array.isArray(lista) ? lista : []), { tipo, nombre: `${tipo.split(' ')[0]} ${txt(f.Nombre)}.${ext}`, path, tamano: `${Math.round(x.length / 1024)} KB`, fecha: n.fmtHora(new Date()) }] }); hecho('Documento guardado'); },
  // almacen
  nuevoalm: async () => { if (await formulario('Nuevo almacén', [['Nombre', 'Nombre', 'text', [], 1], ['Responsable', 'Responsable']], {}, 'Guardar', async r => { if (eq.filas('almacenes.xlsx').some(a => nor(a.Nombre) === nor(r.Nombre))) throw new Aviso('Ya existe un almacén con ese nombre.'); await eq.agregar('almacenes.xlsx', { ...r, Clave: n.id(12), Creado: n.fmtHora(new Date()) }); })) hecho('Almacén creado'); },
  nuevoprod: async x => {
    const als = d.almacen(eq).almacenes.map(a => ({ v: txt(a.Clave), t: txt(a.Nombre) }));
    if (!als.length) return A.nuevoalm();
    const cs = camposProd(); cs.splice(2, 0, ['q', 'Cuántas piezas hay', 'num'], ['a', 'En qué almacén', 'elige', als]);
    const r = await formulario('Nuevo producto', cs, { q: 1, Codigo: x.codigo || '' }, 'Guardar', async ({ q, a, ...f }) => { f.Codigo ||= d.nuevoCodigo(f.Categoria); codigoLibre(f.Codigo); const Clave = n.id(12), nom = als.find(y => y.v === a).t; await eq.aplicar([{ tabla: 'inventario.xlsx', f: { Tipo: 'Producto', Unidad: 'pza', Costo: 0, Precio: 0, Minimo: 0, ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '')), Clave, Creado: n.fmtHora(new Date()) } }, ...(num(q) > 0 ? [{ tabla: 'inventario_movimientos.xlsx', f: { Mov: n.id(32), Fecha: n.fmtHora(new Date()), Clave, Codigo: f.Codigo, Producto: f.Nombre, Almacen: a, 'Nombre almacen': nom, Tipo: 'Entrada por ajuste', Cantidad: num(q), 'Costo unitario': num(f.Costo), Referencia: 'Alta del producto', Usuario: eq.lic.nombre } }] : [])]); return { Clave }; });
    if (r) { ir({ v: 'producto', k: r.Clave }); nota('Producto guardado', 'bien'); programar(4000); }
  },
  editarprod: async () => { const p = d.almacen(eq).productos.find(x => x.Clave === pila.at(-1).k); if (await formulario('Editar producto', camposProd(), p, 'Guardar', async f => { f.Codigo ||= txt(p.Codigo); codigoLibre(f.Codigo, p.SID); for (const c of ['Costo', 'Precio', 'Minimo']) f[c] = num(f[c]); await eq.cambiar('inventario.xlsx', p.SID, f); })) hecho('Guardado'); },
  fotoprod: async () => { const p = d.almacen(eq).productos.find(x => x.Clave === pila.at(-1).k), a = await pedirArchivo('image/*'); if (!a) return; nota('Guardando…'); const path = await eq.adjuntar('almacen', 'inventario_fotos', await foto(a, 1280), 'jpg'); await eq.cambiar('inventario.xlsx', p.SID, { Fotos: [...(Array.isArray(p.Fotos) ? p.Fotos : []), { nombre: 'foto.jpg', path }] }); hecho('Foto guardada'); },
  mover: async () => {
    const al = d.almacen(eq), p = al.productos.find(x => x.Clave === pila.at(-1).k), als = al.almacenes.map(a => ({ v: txt(a.Clave), t: `${txt(a.Nombre)} (hay ${p.por[txt(a.Clave)] || 0})` })), tipo = await elegir('¿Qué pasó?', Object.entries(d.TIPOS_MOV).map(([v, s]) => ({ v, t: v, s })));
    if (!tipo) return;
    const pres = ['Préstamo', 'Regreso de préstamo'].includes(tipo), cs = [['cantidad', tipo === 'Conteo físico' ? 'Cuántas contaste' : 'Cuántas piezas', 'num', [], 1], ['almacen', tipo === 'Traspaso' ? 'De qué almacén' : 'Almacén', 'elige', als]];
    if (tipo === 'Traspaso') cs.push(['destino', 'A qué almacén', 'elige', als]);
    if (pres) cs.push(['persona', 'Persona', 'lista', unicos(al.prestados.map(x => x.persona)), 1]);
    if (tipo === 'Entrada por compra') cs.push(['costo', 'Costo de cada una', 'num']);
    cs.push(['referencia', 'Nota (opcional)']);
    const conMas = Object.entries(p.por).sort((x, y) => y[1] - x[1])[0];
    if (await formulario(tipo, cs, { cantidad: tipo === 'Conteo físico' ? '' : 1, almacen: conMas ? conMas[0] : '' }, 'Guardar', r => eq.aplicar(d.mover(eq, { ...r, tipo, clave: p.Clave })).then(() => 1))) hecho('Movimiento guardado');
  },
  escanear: () => escanear(),
  // personal
  nuevapersona: async () => { const ns = d.nodos(eq); if (await formulario('Nueva persona', camposPersona(ns), { Ingreso: fmt(new Date()) }, 'Guardar', r => eq.agregar('organigrama.xlsx', { ...r, Tipo: 'Persona', Clave: d.clave() }))) hecho('Guardado'); },
  editarpersona: async () => { const ns = d.nodos(eq), x = ns.find(y => y.Clave === pila.at(-1).k), vac = txt(x.Tipo) === 'Vacante'; if (await formulario('Editar', camposPersona(ns, x).filter(c => !vac || ['Puesto', 'Departamento', 'Jefe', 'Notas'].includes(c[0])), x, 'Guardar', r => eq.cambiar('organigrama.xlsx', x.SID, r).then(() => 1))) hecho('Guardado'); },
  revisado: async () => { await eq.revisado(eq.avisos().map(m => m.id)); pintar(); },
  guiair: ({ k }) => { const p = pasosGuia().find(x => x.k === k); if (!p.ok && !guia.listos.includes(k)) { guia.listos.push(k); guardarGuia(); } if (p.v) ir({ v: p.v }); else A.pes({ v: p.pes }); nota(p.x); },
  guialisto: async ({ k }) => { guia.listos.push(k); await guardarGuia(); pintar(); },
  guiacero: async () => { guia.listos = []; await guardarGuia(); pintar(true); },
  guiaoculta: async () => { guia.oculta = true; await guardarGuia(); pintar(); nota('Cuando la quieras, está en Más.'); },
  // cuenta
  sinc: () => sincronizar(true),
  conectar: async () => { const g = eq.e.github || {}; if (await formulario('Conectar con GitHub', [['repo', 'Liga de tu repositorio de datos', 'text', [], 1], ['permiso', 'Permiso', 'password', [], 1]], { repo: g.repo ? `https://github.com/${g.repo}` : '' }, 'Conectar', async r => { const x = { repo: Equipo.limpiarRepo(r.repo), permiso: r.permiso }; await eq.probar(x); eq.e.github = x; eq.etag = null; await b.guardar('cuenta', cuenta); }, '<p class="g p">El permiso es el que creaste en GitHub para tu computadora. Se guarda cifrado en este celular.</p>')) { pintar(); sincronizar(true); } },
  empresa: async () => {
    const i = await elegir('¿Con cuál empresa?', [...cuenta.empresas.map(e => ({ t: e.nombre, v: e.id, i: '🏢' })), ...(puedeTraer() ? [{ t: 'Traer otra de mi computadora', v: '+', i: '➕' }] : [])], eq.e.id);
    if (i === '+') return A.traerempresa(); if (typeof i === 'string' && i !== eq.e.id) await cambiarA(i);
  },
  traerempresa: async () => {
    if (eq.e.id) return nota('Primero cambia a tu empresa principal. Desde ahí se traen las demás.', 'mal');
    let nuevas = []; const ok = await formulario('Traer mis empresas', [['c', 'Código que salió en tu computadora', 'text', [], 1]], {}, 'Traer', async r => { if (eq.e.github) await eq.sincronizar(); nuevas = await em.traer(cuenta, eq, r.c); await b.guardar('cuenta', cuenta); return 1; }, '<ol class="pasos"><li>En tu computadora: Configuración, Empresas.</li><li>Toca <b>Pasar mis empresas a mi celular</b>. Sale un código.</li><li>Escríbelo aquí abajo. Vale un día.</li></ol>');
    if (!ok) return; programar(500); if (!nuevas.length) { pintar(); return nota('Ya tenías todas tus empresas.', 'bien'); }
    if (await confirmar('Listo', `Llegó ${nuevas.map(e => e.nombre).join(', ')}. Para cambiar: Más, Cambiar de empresa.`, `Abrir ${nuevas[0].nombre}`)) await cambiarA(nuevas[0].id); else pintar();
  },
  bloquear: () => bloquear(),
  cambiarpin: async () => { if (await formulario('Cambiar mi PIN', [['a', 'PIN actual', 'password', [], 1], ['x', 'PIN nuevo, 6 números', 'password', [], 1], ['y', 'Repite el nuevo', 'password', [], 1]], {}, 'Cambiar', async r => { if (r.x !== r.y) throw new Aviso('Los PIN nuevos no son iguales.'); if (!b.pinValido(r.x)) throw new Aviso('Usa 6 números que no sean seguidos ni iguales.'); await b.cambiarPin(r.a, r.x); })) nota('PIN cambiado', 'bien'); },
  salir: async () => { if (await confirmar('¿Quitar tu cuenta de aquí?', eq.i.sucio ? 'Tienes cambios sin mandar que se van a perder. Mejor sincroniza primero.' : 'Se borra todo de este celular. Tus datos siguen en tus otros equipos, y puedes volver a entrar con tu archivo de acceso.', eq.i.sucio ? 'Quitar y perder esos cambios' : 'Sí, quitar', 1)) { await b.borrarTodo(); location.reload(); } },
  recibir: async () => { const a = await pedirArchivo(); if (!a) return; nota('Leyendo…'); await eq.deArchivo(await crudoDe(a)); pintar(); nota('Listo. Ya tienes los datos de tu computadora.', 'bien'); },
  mandar: async () => { const x = await eq.aArchivo(); await entregar(`Del celular ${isoF(fmt(new Date()))}.mausync`, x, 'application/octet-stream'); },
  todolisto: async () => {
    if (!navigator.onLine) throw new Aviso('Necesitas internet. Sin internet usa Pasar por archivo.'); if (!eq.e.github) return ir({ v: 'nube' });
    const e0 = eq.e.id, pon = (k, v) => { listo[k] = v; if (pila.at(-1)?.v === 'aldia') pintar(); }; listo = { corre: 1 }; pon('datos', 'va');
    try {
      await sincronizar(false); pon('datos', error ? 'mal' : 'bien');
      if (cuenta.empresas.length > 1) { pon('otras', 'va'); let mal = 0; for (const e of cuenta.empresas) if (e.id !== e0 && e.github) try { await (await new Equipo(cuenta, e).cargar()).sincronizar(); } catch (x) { mal = 1; if (!(x instanceof Aviso)) console.error(x); } pon('otras', mal ? 'mal' : 'bien'); }
      pon('version', 'va'); await buscarNueva().then(() => pon('version', 'bien'), () => pon('version', 'mal'));
    } finally { listo.corre = 0; if (pila.at(-1)?.v === 'aldia') pintar(); }
    if (Object.values(listo).includes('mal')) return nota(error || 'Algo no quedó. Revisa tu internet e intenta otra vez.', 'mal');
    if (nuevaVersion || apkNuevo) { if (await confirmar('Hay una versión nueva', 'Tus datos ya están a salvo. ¿La instalamos ahora?', 'Actualizar')) await A.actualizar(); } else nota('Listo. Ya puedes seguir en otro aparato.', 'bien');
  },
  buscarversion: async () => { if (!navigator.onLine) throw new Aviso('Necesitas internet para buscar.'); nota('Buscando…'); await buscarNueva(); pintar(true); nota(nuevaVersion || apkNuevo ? 'Hay una versión nueva. Toca el botón verde.' : 'Estás al día.', 'bien'); },
  actualizar: async () => { if (apkNuevo) { nota('Descargando…'); const c = await eq.bajarApp(apkNuevo); if (window.Android.instalar) { window.Android.instalar(n.b64(c)); nota('Acepta Instalar cuando Android pregunte.'); } else await entregar(apkNuevo.archivo, c, 'application/vnd.android.package-archive'); return; } if (nuevaVersion) { nuevaVersion.postMessage('cambiar'); nota('Actualizando…'); } },
};
Object.assign(A, E.A, N.A, Q.A, O.A, S.A, D.A, C.A, Y.A);
app.addEventListener('click', async e => { const x = e.target.closest('[data-a]'); if (!x || !A[x.dataset.a] || x.disabled) return; try { await A[x.dataset.a](x.dataset); } catch (er) { falla(er); } });
let relojBusca;
app.addEventListener('input', e => { const k = e.target.dataset.busca; if (!k) return; clearTimeout(relojBusca); relojBusca = setTimeout(() => { Object.assign(filtros[k], { q: e.target.value, n: 40 }); const t = document.createElement('div'); t.innerHTML = (k === 'almacen' ? vAlmacen() : k === 'cont' ? E.V.contabilidad({}) : vLista(k)).c; $('#lista').replaceWith(t.querySelector('#lista')); }, 180); });

// ---------------------------------------------------------------- camara
async function escanear() {
  let flujo, vivo = true;
  const fin = () => { vivo = false; if (flujo) flujo.getTracks().forEach(t => t.stop()); };
  cerrarHoja = fin;
  abrirHoja('<h1>Apunta al código</h1><video playsinline muted autoplay></video><p class="g p" style="margin-top:10px">Lee códigos QR y de barras. Acércate, con buena luz.</p><button class="b" id="mano">Escribir el código</button><button class="b" id="no">Cerrar</button>');
  hoja.querySelector('#no').onclick = () => quitarHoja();
  const usar = async c => {
    quitarHoja();
    const p = d.almacen(eq).productos.find(x => [x.Codigo, x.Serie].some(y => txt(y) && nor(y) === nor(c)));
    if (p) ir({ v: 'producto', k: p.Clave }); else if (eq.puede('editar') && await confirmar('Código nuevo', `No hay ningún producto con el código ${c}.`, 'Agregar producto')) A.nuevoprod({ codigo: c }).catch(falla); 
  };
  hoja.querySelector('#mano').onclick = async () => { quitarHoja(); const r = await formulario('Buscar por código', [['c', 'Código', 'text', [], 1]], {}, 'Buscar', async x => x); if (r) usar(r.c); };
  try { flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } }, audio: false }); } catch { if (vivo) nota('No se pudo abrir la cámara. Dale permiso en los ajustes de tu celular, o escribe el código.', 'mal'); return; }
  const v = hoja.querySelector('video');
  if (!vivo || !v) { fin(); return; }
  v.srcObject = flujo; await v.play().catch(() => {});
  camara(v, r => { usar(r); return false; }, () => vivo);
}
// Lee codigos del video mientras `sigue()`. Si alLeer devuelve false, se detiene
// alVer(casi) avisa si hay un codigo que todavia no se distingue
async function camara(v, alLeer, sigue, alVer) {
  const leer = await (await import('./lector.js')).lector(), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  const vuelta = async () => {
    if (!sigue()) return;
    if (v.videoWidth) {
      const e = Math.min(1, 1600 / Math.max(v.videoWidth, v.videoHeight)), w = c.width = Math.round(v.videoWidth * e), al = c.height = Math.round(v.videoHeight * e); g.drawImage(v, 0, 0, w, al);
      let r = {}; try { r = await leer(g.getImageData(0, 0, w, al)); } catch (er) { console.warn('camara', er.message); }
      if (!sigue()) return; if (alVer) alVer(!!r.casi);
      if (r.t) { if (navigator.vibrate) navigator.vibrate(60); if (await alLeer(r.t) === false) return; }
    }
    setTimeout(vuelta, 100);
  };
  vuelta();
}

// ---------------------------------------------------------------- sincronizar solo
let relojSinc;
function programar(ms) { clearTimeout(relojSinc); relojSinc = setTimeout(() => sincronizar(false), ms); }
async function buscarNueva() { if (enApk) apkNuevo = eq.e.github ? await eq.appNueva(VERSION) : null; else { const r = await navigator.serviceWorker?.getRegistration(); if (r) { await r.update(); await new Promise(s => setTimeout(s, 2500)); } } }
async function sincronizar(mano) {
  if (!eq || !b.abierta() || !eq.e.github) { if (mano && eq) ir({ v: 'nube' }); return; }
  const este = eq, primera = !eq.i.ultima, di = t => { avance = t; const e = $('#nube'); if (e) e.innerHTML = estadoNube(); };
  error = ''; di(primera ? 'Trayendo tus datos…' : 'Sincronizando…');
  try { await Q.antes(); await C.antes(); let cambio = await eq.sincronizar(di); await C.despues(); await eq.anotarEquipo(enApk ? 'Android' : iOS ? 'iPhone' : 'Otro cel', VERSION).catch(() => {}); if (enApk && !apkNuevo) { apkNuevo = await eq.appNueva(VERSION).catch(() => null); if (apkNuevo) cambio = true; } avance = ''; if (await eq.permisos()) { cambio = true; pila.length = 0; nota('Tu administrador cambió lo que puedes ver y hacer.', 'bien'); } if (este !== eq) return; if (hoja.hidden && !(document.activeElement && (document.activeElement.dataset.busca || document.activeElement.dataset.escribe)) && (cambio || mano || primera || pila.length === 0)) pintar(); else di(''); if (mano) nota(cambio ? 'Listo. Hay cambios nuevos.' : 'Todo está al día.', 'bien'); }
  catch (e) { error = e instanceof Aviso ? e.message : 'No se pudo sincronizar. Se intentará de nuevo.'; if (!(e instanceof Aviso)) console.error(e); di(''); if (mano) nota(error, 'mal'); }
  if (este === eq) programar(eq.i.sucio && !error ? 5000 : 60000);
}
addEventListener('online', () => programar(500));

// ---------------------------------------------------------------- entrar
async function abrirEquipo() {
  const l = n.verificar(cuenta.licencia), mal = n.problema(l, n.codigoMaquina(await b.ident()));
  if (mal) { app.innerHTML = `<div class="centro"><img class="logo" src="iconos/192.png" alt=""><h1>No se puede abrir</h1><p class="g" style="margin-top:10px">${h(mal)}</p><button class="b v" id="otro">Usar otro archivo de acceso</button></div>`; $('#otro').onclick = () => activar(true); return; }
  eq = await new Equipo(cuenta, cuenta.empresas.find(e => e.id === cuenta.activa) || cuenta.empresas[0]).cargar();
  guia = await b.traer('guia', { listos: [], oculta: false });
  error = avance = '';
  history.replaceState({ n: 0 }, ''); await Q.entrar(); await C.despues(); pintar(true); sincronizar(false);
}
const teclado = '<div class="tec">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(x => x === '' ? '<span></span>' : `<button class="${x === '⌫' ? 'n' : ''}" data-t="${x}"${x === '⌫' ? ' aria-label="Borrar"' : ''}>${x}</button>`).join('') + '</div>';
function pedirPin(titulo, texto, alTener) {
  $('#nota').hidden = true;
  let p = '', ocupado = false;
  app.innerHTML = `<div class="centro"><h1>${h(titulo)}</h1><p class="g" id="tx" style="margin-top:8px;min-height:44px">${h(texto)}</p><div class="pin" aria-hidden="true">${'<i></i>'.repeat(6)}</div>${teclado}</div>`;
  const c = app.firstChild, puntos = () => c.querySelectorAll('.pin i').forEach((i, j) => i.classList.toggle('si', j < p.length));
  const tecla = async t => {
    if (ocupado) return;
    if (t === '⌫') p = p.slice(0, -1); else if (p.length < 6) p += t;
    puntos();
    if (p.length === 6) { ocupado = true; const x = p; p = ''; await new Promise(s => setTimeout(s, 60)); try { await alTener(x); } catch (e) { const el = c.querySelector('#tx'); if (el) { el.textContent = e instanceof Aviso ? e.message : 'Intenta otra vez.'; el.className = 'rojo'; } if (!(e instanceof Aviso)) console.error(e); } ocupado = false; puntos(); }
  };
  c.addEventListener('click', e => { const t = e.target.closest('[data-t]'); if (t) tecla(t.dataset.t); });
  c.tabIndex = -1; c.style.outline = 'none'; c.focus(); c.addEventListener('keydown', e => { if (/^\d$/.test(e.key)) tecla(e.key); else if (e.key === 'Backspace') tecla('⌫'); });
}
function pantallaPin() { pedirPin('Escribe tu PIN', 'Son los 6 números que elegiste.', async p => { await b.entrar(p); cuenta = await b.traer('cuenta'); await abrirEquipo(); }); olvide(); }
function olvide() {
  const x = document.createElement('button'); x.className = 'b'; x.textContent = 'Olvidé mi PIN'; x.style.cssText = 'margin-top:18px;background:none;border:0';
  x.onclick = async () => { if (await confirmar('¿Entrar de nuevo?', 'Por seguridad, el PIN no se puede recuperar. Se borra lo guardado en este celular y entras otra vez con tu archivo de acceso y tu contraseña. Lo que no habías sincronizado se pierde.', 'Borrar y entrar de nuevo', 1)) { await b.borrarTodo(); location.reload(); } };
  app.firstChild.append(x);
}
function bloquear() { Q.cerrar(); b.cerrar(); eq = null; clearTimeout(relojSinc); quitarHoja(); $('#nota').hidden = true; for (const u of ligas.values()) URL.revokeObjectURL(u); ligas.clear(); filtros = {}; pila = []; pestana = 'inicio'; pantallaPin(); }
let oculto = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { oculto = Date.now(); if (eq && eq.i.sucio && eq.e.github) eq.sincronizar().catch(() => {}); return; }
  if (eq && oculto && Date.now() - oculto > 5 * 6e4 && !Q.enReloj()) bloquear(); else if (eq) programar(300);
});

function instalar() {
  app.innerHTML = `<div class="centro"><img class="logo" src="iconos/192.png" alt=""><h1>Instala MauSenderPro</h1><p class="g" style="margin-top:8px">Es gratis y se hace una sola vez.</p>${iOS ? `<ol class="pasos"><li>Toca <b>Compartir</b>, el cuadro con la flecha hacia arriba. Si no lo ves, toca primero los tres puntos <b>⋯</b>.</li><li>Baja y elige <b>Agregar a inicio</b>.</li><li>Toca <b>Agregar</b>.</li><li>Cierra Safari y abre MauSenderPro desde tu pantalla de inicio.</li></ol><p class="g p">Hazlo en Safari. Tu cuenta la pones después, ya en la app instalada.</p>` : `<ol class="pasos"><li>Abre el menú del navegador, los tres puntos.</li><li>Elige <b>Instalar app</b> o <b>Agregar a pantalla principal</b>.</li><li>Ábrela desde tu pantalla de inicio.</li></ol><button class="b" id="seguir">Seguir en el navegador</button>`}</div>`;
  const s = $('#seguir'); if (s) s.onclick = () => activar();
}
async function activar(cambia) {
  const maquina = n.codigoMaquina(await b.ident());
  let archivo = null, pendiente = null;      // pendiente: licencia de cliente que espera su archivo para unir equipos
  app.innerHTML = `<div class="centro"><img class="logo" src="iconos/192.png" alt=""><h1>${cambia ? 'Usa otro acceso' : 'Entra a tu cuenta'}</h1><p class="g" style="margin-top:8px">Con el mismo archivo que usas en la computadora. Es el que termina en .mslic.</p><button class="b" id="ar">📄 Elegir archivo de acceso</button><label class="c" style="margin-top:14px;text-align:left"><span>Contraseña maestra, o el código que te dieron</span><input type="password" id="co" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label><button class="b v" id="en">Entrar</button><p class="g p" style="margin-top:22px">Código de este celular:<br><b style="color:var(--t);font-size:17px;user-select:all;-webkit-user-select:all">${maquina}</b><br>Solo lo necesitas si compraste la app.</p></div>`;
  $('#ar').onclick = async () => { const a = await pedirArchivo(); if (a) { archivo = a; $('#ar').textContent = '✓ ' + a.name; } };
  $('#en').onclick = async () => {
    const bt = $('#en'), cod = $('#co').value;
    if (!archivo) return nota('Primero elige tu archivo de acceso.', 'mal');
    if (!cod.trim()) return nota('Escribe tu contraseña o código.', 'mal');
    bt.disabled = true; bt.textContent = 'Abriendo…';
    try {
      let p = await n.abrirAcceso(await crudoDe(archivo), cod);
      if (p.conexion) {
        if (!pendiente || n.verificar(pendiente.licencia).cuenta !== p.conexion) throw new Aviso('Primero abre el acceso de este celular. Después este archivo, que lo une con tu computadora.');
        p = { ...p, ...pendiente };
      }
      const l = n.verificar(p.licencia), mal = n.problema(l, maquina);
      if (mal) throw new Aviso(mal);
      if (!p.grupo && !l.cliente && !l.de) throw new Aviso('Ese es el archivo original de tu cuenta maestra. Usa Mi acceso.mslic, el que está en tu kit.');
      if (!p.grupo) {
        pendiente = { licencia: p.licencia }; archivo = null; $('#co').value = ''; $('#ar').textContent = '📄 Elegir archivo para unir'; bt.disabled = false; bt.textContent = 'Unir';
        app.querySelector('p').textContent = 'Tu licencia está bien. Falta unir este celular: en tu computadora ve a Configuración, Poner al día, Sincronización, Mi licencia, y toca Unir con otra computadora mía.';
        return;
      }
      // La llave para emitir licencias se queda en la computadora: aqui nunca se guarda
      const pri = (p.empresas || []).find(x => x.principal), otras = (p.empresas || []).filter(x => x.id && x.grupo), una = { id: '', nombre: pri ? pri.principal.nombre : 'Mi empresa', color: pri ? pri.principal.color : '#1f6feb', grupo: p.grupo, llaves: p.llaves, github: p.github };
      const nueva = { licencia: p.licencia, equipo: cuenta && cambia ? cuenta.equipo : n.id(12), empresas: [una, ...otras.map(({ id, nombre, color, grupo, llaves, github }) => ({ id, nombre, color, grupo, llaves, github }))], activa: '' };
      const listo = async () => { cuenta = nueva; await b.guardar('cuenta', cuenta); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); await abrirEquipo(); };
      if (cambia && b.abierta()) return await listo();
      const elegirPin = aviso => pedirPin('Crea tu PIN', aviso || 'Elige 6 números. Los vas a escribir cada vez que abras la app.', async p1 => {
        if (!b.pinValido(p1)) throw new Aviso('Ese es muy fácil. No uses números iguales ni seguidos.');
        pedirPin('Escríbelo otra vez', 'Para confirmar que está bien.', async p2 => { if (p1 !== p2) { elegirPin('No fueron iguales. Elige tu PIN otra vez.'); return; } await b.crearPin(p1); await listo(); });
      });
      elegirPin();
    } catch (e) { falla(e); if ($('#en')) { bt.disabled = false; bt.textContent = 'Entrar'; } }
  };
}

(async () => {
  if ('serviceWorker' in navigator && !enApk) {
    navigator.serviceWorker.register('sw.js').then(r => {
      const ver = s => { if (s && s.state === 'installed' && navigator.serviceWorker.controller) { nuevaVersion = s; if (eq && hoja.hidden && !pila.length) pintar(); } };
      ver(r.waiting); r.addEventListener('updatefound', () => { const s = r.installing; s.addEventListener('statechange', () => ver(s)); });
      setInterval(() => r.update().catch(() => {}), 36e5);
    }).catch(() => {});
    let habia = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia) location.reload(); habia = true; });
  }
  try { if (await b.hayCuenta()) pantallaPin(); else if (!instalada && !new URLSearchParams(location.search).has('aqui')) instalar(); else await activar(); }
  catch (e) { app.innerHTML = `<div class="centro"><h1>No se pudo abrir</h1><p class="g">${h(e instanceof Aviso ? e.message : 'Cierra la app y ábrela otra vez.')}</p></div>`; console.error(e); }
})();
