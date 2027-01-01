// El celular es un equipo mas de la cuenta: escribe solo lo suyo y lee lo de los demas. Mismo formato que la computadora.
import * as n from './nucleo.js';
import * as b from './bodega.js';
import * as pm from './permisos.js';

// Solo lo que se usa aqui. Al agregar una tabla, los celulares vuelven a bajar todo una vez (ver cargar).
export const TABLAS = {
  ventas: ['crm.xlsx', 'clientes.xlsx', 'correos_dia.xlsx', 'destinatarios.xlsx', 'log_envios.xlsx', 'rebotes_detectados.xlsx', 'depuracion_manual.xlsx', 'plantillas.json', 'cotizaciones.xlsx', 'datos/cotizacion_base.json', 'datos/plantilla_activa.json', 'datos/correos.json', 'datos/respuestas_guardadas.json', 'datos/correo_perfil.json', 'tipificaciones.xlsx'],
  rrhh: ['candidatos.xlsx', 'reclutadores.xlsx', 'organigrama.xlsx', 'vacantes.xlsx', 'capacitaciones.xlsx', 'asistencia.xlsx', 'equipo_asignado.xlsx', 'equipo_historial.xlsx', 'datos/rrhh_metas.json', 'datos/relevos.json', 'cursos.xlsx', 'examenes_resultados.xlsx', 'puntos.xlsx', 'sucesion.xlsx', 'onboarding_grupos.xlsx', 'onboarding_gente.xlsx', 'tabulador.xlsx', 'beneficios.xlsx',
    'seguridad_documentos.xlsx', 'seguridad_versiones.xlsx', 'seguridad_incidentes.xlsx', 'datos/seguridad_ajustes.json'],
  facturacion: ['facturas.xlsx', 'gastos_operativos.xlsx', 'presupuestos.xlsx', 'presupuesto_anual.xlsx', 'nomina_empleados.xlsx', 'nominas.xlsx', 'nomina_recibos.xlsx', 'nomina_prestamos.xlsx', 'datos/nomina_ajustes.json', 'cfdi_emitidos.xlsx', 'cfdi_recibidos.xlsx', 'cfdi_pagos.xlsx', 'datos/fiscal.json'],
  almacen: ['inventario.xlsx', 'inventario_movimientos.xlsx', 'almacenes.xlsx'],
  reloj: ['reloj_gente.xlsx', 'turnos.xlsx', 'reloj_solicitudes.xlsx', 'datos/reloj_ajustes.json', 'datos/reloj_puntos.json', 'datos/reloj_autorizados.json', ...[-1, 0, 1].map(i => new Date().getFullYear() + i).filter(a => a >= 2026).map(a => `datos/checadas_${a}.json`)],
  legal: ['legal_documentos.xlsx', 'legal_versiones.xlsx', 'legal_incidentes.xlsx', 'datos/legal_ajustes.json'],
  general: ['datos/accesos.json', 'citas.xlsx', 'documentos_equipo.xlsx', 'documentos_leidos.xlsx', 'datos/novedades.json', 'datos/llaves_avisos.json', 'datos/encuestas.json', 'datos/encuestas_respuestas.json', 'datos/encuestas_quien.json', 'intranet.xlsx', 'intranet_vistos.xlsx', 'datos/examenes_abiertos.json', 'datos/examenes_respuestas.json', 'tareas.xlsx', 'datos/chat.json', 'datos/chat_llaves.json', 'datos/chat_grupos.json', 'datos/equipos_version.json', 'datos/empresas_codigo.json'],
};
const DE = Object.fromEntries(Object.entries(TABLAS).flatMap(([a, ts]) => ts.map(t => [t, a])));
const CON_ID = new Set(['candidatos.xlsx', 'clientes.xlsx', 'facturas.xlsx', 'reclutadores.xlsx', 'gastos_operativos.xlsx', 'presupuestos.xlsx', 'citas.xlsx']);
const SIN_BITACORA = new Set(['datos/accesos.json', 'datos/chat.json', 'datos/chat_llaves.json', 'datos/chat_grupos.json', 'datos/equipos_version.json', 'datos/empresas_codigo.json', 'datos/encuestas_respuestas.json', 'datos/encuestas_quien.json', 'datos/examenes_abiertos.json', 'datos/examenes_respuestas.json', 'intranet_vistos.xlsx', 'datos/novedades.json', 'datos/llaves_avisos.json', 'datos/reloj_puntos.json', ...TABLAS.reloj.filter(t => t.includes('checadas')), 'inventario_movimientos.xlsx', 'log_envios.xlsx', 'destinatarios.xlsx', 'datos/plantilla_activa.json', 'datos/correos.json', 'datos/correo_perfil.json', 'tipificaciones.xlsx']);
const MAXIMO = 4000, LARGO = 1500, TROZO = 8 << 20;
const corto = v => { const t = v === null || v === undefined ? '' : typeof v === 'string' ? v : typeof v === 'object' ? n.jsonPy(v) : String(v); return t.length <= LARGO ? t : null; };

export class Equipo {
  constructor(cuenta, empresa) {
    this.cuenta = cuenta; this.e = empresa;
    this.lic = this.lic0 = n.verificar(cuenta.licencia); this.lugar = [];
    empresa.llaves = n.completar(this.lic, empresa.llaves);
    this.carpeta = `MailSenderPro-${(empresa.grupo || '').slice(0, 8)}`;
    this.rama = 'equipo-' + cuenta.equipo + (empresa.id ? '-' + empresa.id : '');
    this.areas = this.areas0 = [...n.areasDe(this.lic), 'general'].filter(a => (empresa.llaves || {})[a]);
    this.d = {}; this.cache = {}; this.llaves = {};
  }
  k(x) { return `${this.e.id || 'principal'}|${x}`; }
  async cargar() {
    for (const a of this.areas) {
      this.llaves[a] = await n.llaveAES(n.d64(this.e.llaves[a]));
      this.d[a] = { base: await b.traer(this.k('base|' + a), {}), propios: await b.traer(this.k('propios|' + a), {}), mov: await b.traer(this.k('mov|' + a), { mios: [], otros: {}, n: 0, h: '' }) };
    }
    for (const a of this.areas) {                // quita las falsas alarmas que dejo ese detalle, solo si su cadena esta completa
      const m = this.d[a].mov, al = m.alterados || {};
      for (const [e, y] of Object.entries(al)) { const l = m.otros[e] || []; if (!y.v && l.some(q => Number.isInteger(q.f)) && l.every((q, i) => !i || q.n === l[i - 1].n + 1 && n.huellaBien(l[i - 1].h, q))) { delete al[e]; await b.guardar(this.k('mov|' + a), m); } }
    }
    this.i = await b.traer(this.k('indice'), { ramas: {}, mia: {}, rel: 1, sucio: false, vistos: [], ultima: 0 });
    const usa = this.areas.flatMap(a => TABLAS[a]).join();       // si esta version usa mas tablas, hay que traerlas de lo ya subido
    if (this.i.usa !== usa) { if (this.i.ultima) this.i.falta = true; this.i.usa = usa; this.i.ramas = {}; await this.guardarIndice(); }
    await this.permisos();
    return this;
  }
  guardarIndice() { return b.guardar(this.k('indice'), this.i); }
  tiene(area) { return this.areas.includes(area); }
  puede(que) { return n.puedeCon(this.lic, que) && (!this.lugar[0] || pm.deja(this.lic, que, ...this.lugar)); }       // en la pantalla abierta
  async permisos() {                            // aplica el ultimo cambio que firmo el dueño; true si es nuevo
    if (this.lic0.maestra || this.lic0.cliente) return false;
    const u = pm.ultimo(this); if (!u) return false;
    this.lic = pm.con(this.lic0, u.d); this.areas = this.areas0.filter(a => a === 'general' || n.areasDe(this.lic).includes(a));
    if (this.i.cambio === u.t) return false;
    this.i.cambio = u.t; await this.guardarIndice(); return true;
  }

  // ---- leer
  recs(tabla) {
    const a = DE[tabla];
    if (!this.d[a]) return {};
    return this.cache[tabla] ||= (() => {
      const r = { ...(this.d[a].base[tabla] || {}) };
      for (const [s, x] of Object.entries(this.d[a].propios[tabla] || {})) r[s] = r[s] ? n.unir(r[s], x) : x;
      return r;
    })();
  }
  filas(tabla) {
    return this.cache['v|' + tabla] ||= Object.entries(this.recs(tabla)).filter(([, r]) => n.vivo(r)).sort((x, y) => x[1].p - y[1].p || x[1].t - y[1].t).map(([s, r]) => ({ ...r.f, SID: s }));
  }
  fila(tabla, sid) { const r = this.recs(tabla)[sid]; return r && n.vivo(r) ? { ...r.f, SID: sid } : null; }
  json(tabla) { return Object.fromEntries(this.filas(tabla).map(f => [f.k, f.v])); }
  olvidar(tabla) { delete this.cache[tabla]; delete this.cache['v|' + tabla]; }

  // ---- escribir
  ahora() { return this.i.rel = Math.max(Date.now(), this.i.rel + 1); }
  sidJson(tabla, k) { const y = this.filas(tabla).find(f => f.k === k); return y ? y.SID : 's' + n.sha256hex(n.bytes(`${tabla}|${k}|0`)).slice(0, 20); }     // el mismo que pone la computadora
  poner(tabla, k, v) { const sid = this.sidJson(tabla, k); return this.aplicar([this.recs(tabla)[sid] ? { tabla, sid, f: { k, v }, revive: true } : { tabla, nuevo: sid, f: { k, v } }]); }
  async quitar(tabla, k) { if (this.filas(tabla).some(f => f.k === k)) await this.borrar(tabla, this.sidJson(tabla, k)); }
  async aplicar(cambios) {                      // [{tabla, sid?, f? , borrar?}] todo junto o nada
    const movs = {}, tocadas = new Set(), nuevos = [];
    for (const c of cambios) {
      const a = DE[c.tabla];
      if (!this.d[a]) throw new n.Aviso('Tu licencia no incluye esa área.');
      if (!n.puedeCon(this.lic, 'editar')) throw new n.Aviso('Tu cuenta es solo de consulta. Pide permiso a tu administrador.');
      if (!pm.dejaTabla(this.lic, 'editar', c.tabla, this.lugar)) throw new n.Aviso('Esto solo lo puedes mirar. Pide permiso a tu administrador.');
      if (c.borrar && !(n.puedeCon(this.lic, 'borrar') && pm.dejaTabla(this.lic, 'borrar', c.tabla, this.lugar))) throw new n.Aviso('Tu cuenta no puede borrar. Pídelo a tu administrador.');
      if (c.sid && !c.revive && !this.fila(c.tabla, c.sid)) throw new n.Aviso('Ese registro ya no existe. Puede que alguien lo haya borrado.');
    }
    for (const c of cambios) {
      const a = DE[c.tabla], t = this.ahora(), propios = this.d[a].propios[c.tabla] ||= {}, todos = this.recs(c.tabla);
      let m;
      if (c.borrar) {
        const r = structuredClone(todos[c.sid]);
        r.d = t; propios[c.sid] = r;
        m = { a: 'borrado', t: c.tabla, s: c.sid, q: n.quienEs(r.f) };
      } else if (c.sid) {
        const r = structuredClone(todos[c.sid]), dif = [], muerto = !n.vivo(r);
        for (let [k, v] of Object.entries(c.f)) {
          if (v === '' || v === undefined) v = null;
          if (!muerto && n.canon(r.f[k]) === n.canon(v)) continue;
          dif.push([k, corto(r.f[k]), corto(v)]);
          r.f[k] = v; r.m[k] = t;
        }
        if (!dif.length) continue;
        propios[c.sid] = r;
        m = { a: 'cambio', t: c.tabla, s: c.sid, q: n.quienEs(r.f), c: dif.slice(0, 40) };
      } else {
        const f = Object.fromEntries(Object.entries(c.f).filter(([, v]) => v !== '' && v !== null && v !== undefined));
        if (CON_ID.has(c.tabla)) f.ID = Math.max(0, ...this.filas(c.tabla).map(x => Math.trunc(n.num(x.ID)))) + 1;
        const sid = c.nuevo || 's' + n.id(20);
        propios[sid] = { t, p: Object.values(todos).reduce((x, r) => Math.max(x, r.p), -1) + 1, d: 0, f, m: {} };
        nuevos.push(sid);
        m = { a: 'alta', t: c.tabla, s: sid, q: n.quienEs(f) };
      }
      this.olvidar(c.tabla); tocadas.add(a);
      if (!SIN_BITACORA.has(c.tabla)) (movs[a] ||= []).push(m);
    }
    for (const a of tocadas) {
      this.anotar(a, movs[a] || []);
      await b.guardar(this.k('propios|' + a), this.d[a].propios);
      await b.guardar(this.k('mov|' + a), this.d[a].mov);
    }
    if (tocadas.size) { this.i.sucio = true; await this.guardarIndice(); }
    return nuevos;
  }
  agregar(tabla, f) { return this.aplicar([{ tabla, f }]).then(x => x[0]); }
  cambiar(tabla, sid, f) { return this.aplicar([{ tabla, sid, f }]); }
  borrar(tabla, sid) { return this.aplicar([{ tabla, sid, borrar: true }]); }
  anotar(area, lista) {
    const d = this.d[area].mov;
    for (let m of lista) {
      m = { n: ++d.n, f: Math.round(Date.now() / 100) / 10, u: this.lic.nombre || 'Sin nombre', e: 'Celular', ...m };
      m.h = d.h = n.huellaMov(d.h, m);
      d.mios.push(m);
    }
    d.mios = d.mios.slice(-MAXIMO);
  }

  // ---- recibir lo de otro equipo
  mezclar(area, tablas) {
    const base = this.d[area].base;
    for (const t of TABLAS[area]) {
      if (!tablas[t]) continue;
      const mia = base[t] ||= {};
      for (const [s, r] of Object.entries(tablas[t])) {
        mia[s] = mia[s] ? n.unir(mia[s], r) : r;
        let u = Math.max(r.t, r.d); for (const k in r.m) if (r.m[k] > u) u = r.m[k];
        if (u > this.i.rel) this.i.rel = u;
      }
      this.olvidar(t);
    }
  }
  recibirMov(area, equipo, lista) {
    const d = this.d[area].mov, tengo = d.otros[equipo] || [];
    if (!lista.length && !tengo.length) return;
    const vistos = new Map(tengo.map(m => [m.n, m.h])), ultimo = tengo.length ? tengo.at(-1).n : 0;
    let limpia = true, previa = null;
    for (const m of lista) {
      if (previa && (m.n !== previa.n + 1 || !n.huellaBien(previa.h, m))) limpia = false;
      if (vistos.has(m.n) && vistos.get(m.n) !== m.h) limpia = false;
      previa = m;
    }
    if (tengo.length && (!lista.length || lista.at(-1).n < ultimo || lista[0].n > ultimo + 1)) limpia = false;
    d.otros[equipo] = [...tengo, ...lista.filter(m => m.n > ultimo)].slice(-MAXIMO);
    if (!limpia && !(d.alterados ||= {})[equipo]) d.alterados[equipo] = { v: 2, f: Date.now() / 1000, u: (d.otros[equipo].at(-1) || { u: '?' }).u };
  }
  async recibirArchivo(ruta, crudo) {          // MailSenderPro-xxxxxxxx/area/equipo.mss | .mov
    const [c, area, nombre] = ruta.split('/');
    if (c !== this.carpeta || !this.tiene(area) || nombre.startsWith(this.cuenta.equipo)) return false;
    const x = JSON.parse(n.texto(n.descomprimir(await n.abrir(this.llaves[area], area, nombre, crudo))));
    if (nombre.endsWith('.mss')) this.mezclar(area, x); else this.recibirMov(area, nombre.slice(0, 12), x);
    return area;
  }
  async guardarAreas(areas) {
    for (const a of areas) { await b.guardar(this.k('base|' + a), this.d[a].base); await b.guardar(this.k('mov|' + a), this.d[a].mov); }
  }
  async misArchivos() {                         // solo lo que se toco aqui, con todos sus datos
    const r = {};
    for (const a of this.areas) {
      const t = {};
      for (const [tabla, recs] of Object.entries(this.d[a].propios)) {
        const todos = this.recs(tabla);
        t[tabla] = Object.fromEntries(Object.keys(recs).map(s => [s, todos[s]]));
      }
      for (const [nombre, x, hay] of [['.mss', t, Object.keys(t).length], ['.mov', this.d[a].mov.mios, this.d[a].mov.mios.length]])
        if (hay) r[`${this.carpeta}/${a}/${this.cuenta.equipo}${nombre}`] = await n.sellar(this.llaves[a], a, this.cuenta.equipo + nombre, n.comprimir(n.bytes(JSON.stringify(x))));
    }
    return r;
  }

  // ---- GitHub
  async pedir(metodo, ruta, { datos, crudo, etag, repo = this.e.github } = {}) {
    const h = { Authorization: `Bearer ${repo.permiso}`, 'X-GitHub-Api-Version': '2022-11-28', Accept: crudo ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' };
    if (etag) h['If-None-Match'] = etag;
    let r;
    try { r = await fetch(`${n.API}/repos/${repo.repo}${ruta}`, { method: metodo, headers: h, cache: 'no-store', body: datos ? JSON.stringify(datos) : undefined }); }
    catch { throw new n.Aviso('Sin internet. Tus cambios están guardados y se mandarán solos.'); }
    if (r.status === 401) throw new n.Aviso('GitHub no acepta el permiso. Puede haber vencido: pega uno nuevo en Más, Sincronización.');
    if (r.status === 403 || r.status === 429) throw new n.Aviso('GitHub no deja hacer esto. Revisa que el permiso sea de lectura y escritura en Contents, o espera unos minutos.');
    if (r.status === 304) return { c: 304 };
    return { c: r.status, d: !r.ok ? null : crudo ? new Uint8Array(await r.arrayBuffer()) : await r.json().catch(() => null), etag: r.headers.get('ETag') };
  }
  static limpiarRepo(t) {
    t = String(t).trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//, '').split('/').slice(0, 2).join('/').replace(/\.git$/, '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(t)) throw new n.Aviso('Pega la liga de tu repositorio, por ejemplo https://github.com/usuario/mausenderpro-datos');
    return t;
  }
  async probar(repo) {
    const { c, d } = await this.pedir('GET', '', { repo });
    if (c !== 200) throw new n.Aviso('No encuentro ese repositorio con este permiso. Revisa la liga y que el permiso lo incluya.');
    if (!d.private) throw new n.Aviso('Ese repositorio es público. Usa el privado de tus datos.');
  }
  async blob(shas) {
    const p = [];
    for (const s of shas.split('+')) {
      const { c, d } = await this.pedir('GET', `/git/blobs/${s}`, { crudo: true });
      if (c !== 200 || n.shaGit(d) !== s) throw new n.Aviso('Un archivo llegó incompleto. Se intentará de nuevo.');
      p.push(d);
    }
    return n.junta(...p);
  }
  armar(arbol) {
    const r = {}, partes = {};
    for (const x of arbol) {
      if (x.type !== 'blob' || !x.path.startsWith(this.carpeta + '/') || x.path.split('/').includes('..')) continue;
      const m = x.path.match(/^(.+)\.parte-(\d{3})-(\d{3})$/);
      if (m) ((partes[m[1]] ||= { n: +m[3], v: [] }).v[+m[2] - 1] = x.sha); else r[x.path] = x.sha;
    }
    for (const [p, x] of Object.entries(partes)) if (x.v.filter(Boolean).length === x.n) r[p] = x.v.join('+');
    return r;
  }
  // Android: la app nueva viaja en el repositorio privado, firmada por la cuenta maestra. Nadie mas puede publicar una.
  async appNueva(version) {
    let mejor = null; const num = v => String(v).split('.').map(Number), mas = (a, z) => { for (let i = 0; i < Math.max(a.length, z.length); i++) if ((a[i] || 0) !== (z[i] || 0)) return (a[i] || 0) > (z[i] || 0); return false; };
    const listas = Object.values(this.i.ramas).map(r => r.archivos || {}), j = `${this.carpeta}/actualizaciones/`, vistos = this._firmas ||= {};
    for (const l of listas) {
      const s = l[j + 'Android.json']; if (!s) continue;
      if (!(s in vistos)) { try { vistos[s] = n.firmado(JSON.parse(n.texto(await this.blob(s))).firma, n.CLAVE_PUBLICA); } catch (e) { if (!(e instanceof n.Aviso)) vistos[s] = null; continue; } }
      const x = vistos[s]; if (!x || x.tipo !== 'actualizacion' || x.so !== 'Android' || !mas(num(x.version), num(mejor ? mejor.version : version))) continue;
      const shas = listas.map(q => q[j + x.archivo]).find(Boolean); if (shas) mejor = { ...x, shas };
    }
    return mejor;
  }
  async bajarApp(x) { const c = await this.blob(x.shas); if (n.sha256hex(c) !== x.sha256) throw new n.Aviso('El archivo no es el original. No se instaló.'); return c; }
  async anotarEquipo(so, version) {             // para ver en la computadora que version usa cada aparato
    const k = this.cuenta.equipo, x = { n: n.txt(this.lic.nombre) || 'Titular', so, v: version, f: n.iso ? n.iso(new Date()) : new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }, T = 'datos/equipos_version.json';
    if (!n.puedeCon(this.lic, 'editar') || JSON.stringify(this.json(T)[k]) === JSON.stringify(x)) return;
    await this.poner(T, k, x);
  }
  sincronizar(avance = () => {}) { return this.enCurso ||= this._sincronizar(avance).finally(() => { this.enCurso = null; }); }
  async _sincronizar(avance) {
    if (!this.e.github) throw new n.Aviso('Falta conectar tu GitHub, en Más, Sincronización.');
    const { c, d: refs, etag } = await this.pedir('GET', '/git/matching-refs/heads/equipo-?per_page=100', { etag: this.etag });
    let cambio = false;
    if (c === 200) {
      const vivas = new Set(refs.map(r => r.ref.split('refs/heads/')[1]));
      if (Object.keys(this.i.mia).length && !vivas.has(this.rama)) { this.i.mia = {}; this.i.sucio = true; }
      const cambiaron = refs.map(r => [r.ref.split('refs/heads/')[1], r.object.sha]).filter(([r, s]) => r !== this.rama && (this.i.ramas[r] || {}).sha !== s);
      for (const [j, [rama, sha]] of cambiaron.entries()) {
        avance(`Recibiendo ${j + 1} de ${cambiaron.length}…`);
        const k = await this.pedir('GET', `/git/commits/${sha}`), a = k.c === 200 && await this.pedir('GET', `/git/trees/${k.d.tree.sha}?recursive=1`);
        if (!a || a.c !== 200 || a.d.truncated) throw new n.Aviso('Un equipo todavía está subiendo sus datos. Se intentará de nuevo.');
        const archivos = this.armar(a.d.tree), antes = (this.i.ramas[rama] || { archivos: {} }).archivos, areas = new Set();
        for (const [p, s] of Object.entries(archivos)) {
          if (!/\/[0-9a-f]{12}\.(mss|mov)$/.test(p) || antes[p] === s || !this.tiene(p.split('/')[1])) continue;
          const x = await this.recibirArchivo(p, await this.blob(s));
          if (x) areas.add(x);
        }
        await this.guardarAreas(areas);
        this.i.ramas[rama] = { sha, archivos };
        await this.guardarIndice();            // si se corta, no se vuelve a bajar lo ya recibido
        cambio ||= areas.size > 0;
      }
      this.etag = etag;
    } else if (c !== 304) throw new n.Aviso(c === 404 ? 'No encuentro tu repositorio de datos. Revisa la liga y el permiso.' : c === 409 ? 'Ese repositorio está vacío. Activa primero la sincronización en tu computadora.' : 'No se pudo leer tu GitHub. Se intentará de nuevo.');
    if (this.i.sucio) { avance('Mandando tus cambios…'); await this.subir(); }
    this.i.ultima = Date.now(); this.i.falta = false;
    await this.guardarIndice();
    return cambio;
  }
  async subir() {
    this.i.sucio = false;                       // si algo cambia mientras sube, vuelve a quedar pendiente
    try {
      const archivos = await this.misArchivos(), arbol = {};
      for (const p of this.i.adjuntos || []) { if (this.i.mia[p]) arbol[p] = this.i.mia[p]; else { const x = await b.traerCrudo(this.k('adj|' + p)); if (x) archivos[p] = x; } }
      for (const [p, crudo] of Object.entries(archivos)) {
        if (crudo.length > TROZO) throw new n.Aviso('Un archivo es demasiado grande para subirlo desde el celular.');
        const { c, d } = await this.pedir('POST', '/git/blobs', { datos: { content: n.b64(crudo), encoding: 'base64' } });
        if (c !== 201 || d.sha !== n.shaGit(crudo)) throw new n.Aviso('No se pudo subir un archivo a GitHub. Se intentará de nuevo.');
        arbol[p] = d.sha;
      }
      if (!Object.keys(arbol).length) return;
      const t = await this.pedir('POST', '/git/trees', { datos: { tree: Object.entries(arbol).map(([path, sha]) => ({ path, mode: '100644', type: 'blob', sha })) } });
      const k = t.c === 201 && await this.pedir('POST', '/git/commits', { datos: { message: 'Sincronización', tree: t.d.sha, parents: [] } });
      if (!k || k.c !== 201) throw new n.Aviso('No se pudo guardar en GitHub. Se intentará de nuevo.');
      let r = await this.pedir('PATCH', `/git/refs/heads/${this.rama}`, { datos: { sha: k.d.sha, force: true } });
      if (r.c === 404 || r.c === 422) r = await this.pedir('POST', '/git/refs', { datos: { ref: `refs/heads/${this.rama}`, sha: k.d.sha } });
      if (r.c !== 200 && r.c !== 201) throw new n.Aviso('No se pudo guardar en GitHub. Se intentará de nuevo.');
      this.i.mia = arbol;
    } catch (e) { this.i.sucio = true; throw e; }
  }

  // ---- fotos y documentos
  async adjunto(area, ficha) {
    const guardado = await b.traerCrudo(this.k('ver|' + ficha));
    if (guardado) return guardado;
    const nombre = n.nombreAdjunto(n.d64(this.e.llaves[area]), ficha), p = `${this.carpeta}/${area}/archivos/${nombre}`;
    let crudo = await b.traerCrudo(this.k('adj|' + p));
    if (!crudo) {
      const s = Object.values(this.i.ramas).map(r => r.archivos[p]).find(Boolean);
      if (!s) throw new n.Aviso('Ese archivo todavía no está en tu nube. Ábrelo una vez en la computadora y sincroniza.');
      if (!this.e.github) throw new n.Aviso('Para ver ese archivo hace falta tu GitHub.');
      crudo = await this.blob(s);
    }
    const x = await n.abrir(this.llaves[area], area, nombre, crudo);
    if (n.sha256hex(x) !== ficha.split('/')[1].slice(0, 64)) throw new n.Aviso('Ese archivo llegó dañado.');
    if (x.length < 3e6) await b.guardarCrudo(this.k('ver|' + ficha), x);
    return x;
  }
  async adjuntar(area, carpeta, crudo, ext) {
    if (crudo.length > 7e6) throw new n.Aviso('Ese archivo pesa más de 7 MB. Súbelo desde la computadora.');
    const ficha = `@${carpeta}/${n.sha256hex(crudo)}.${ext}`, nombre = n.nombreAdjunto(n.d64(this.e.llaves[area]), ficha), p = `${this.carpeta}/${area}/archivos/${nombre}`;
    await b.guardarCrudo(this.k('adj|' + p), await n.sellar(this.llaves[area], area, nombre, crudo));
    if (!(this.i.adjuntos ||= []).includes(p)) this.i.adjuntos.push(p);
    await this.guardarIndice();
    return ficha;
  }

  // ---- sin internet: un archivo cifrado que va y viene
  async aArchivo() {
    const r = await this.misArchivos();
    for (const p of this.i.adjuntos || []) { const x = await b.traerCrudo(this.k('adj|' + p)); if (x) r[p] = x; }
    if (!Object.keys(r).length) throw new n.Aviso('No has hecho cambios en este celular. No hay nada que pasar.');
    return n.bytes(JSON.stringify({ formato: 'mausync1', archivos: Object.fromEntries(Object.entries(r).map(([p, x]) => [p, n.b64(x)])) }));
  }
  async deArchivo(crudo) {
    let x;
    try { x = JSON.parse(n.texto(crudo)); } catch { x = {}; }
    if (x.formato !== 'mausync1') throw new n.Aviso('Ese archivo no es de MauSenderPro. En la computadora créalo en Configuración, Sincronización.');
    const areas = new Set();
    let ajeno = true;
    for (const [p, v] of Object.entries(x.archivos)) {
      if (p.startsWith(this.carpeta + '/')) ajeno = false;
      if (/\/[0-9a-f]{12}\.(mss|mov)$/.test(p)) { const a = await this.recibirArchivo(p, n.d64(v)); if (a) areas.add(a); }
    }
    if (ajeno) throw new n.Aviso('Ese archivo es de otra cuenta o de otra de tus empresas.');
    await this.guardarAreas(areas);
    await this.guardarIndice();
    return areas.size;
  }

  // ---- movimientos y avisos
  movimientos() {
    const vigila = n.rolDe(this.lic) === 'administrador' || n.rolDe(this.lic) === 'lider', suyo = n.rolDe(this.lic) === 'lider' ? pm.equipoDe(this, this.lic.nombre) : null, r = [];
    for (const a of this.areas) {
      const d = this.d[a].mov;
      for (const [eq, ms] of [['', d.mios], ...(vigila ? Object.entries(d.otros) : [])]) for (const m of ms) if (!eq || !suyo || suyo(m.u)) r.push({ ...m, area: a, id: `${a}|${eq}|${m.n}`, mio: !eq });
      if (vigila) for (const [eq, x] of Object.entries(d.alterados || {})) r.push({ a: 'alterado', t: '', s: '', q: 'La bitácora de ese equipo fue borrada o modificada', n: 0, f: x.f, u: x.u, e: '', area: a, id: `${a}|${eq}|alterado`, mio: false });
    }
    r.sort((x, y) => y.f - x.f || y.n - x.n);
    const bajas = {};
    for (const m of r) if (m.a === 'borrado') (bajas[m.u + '|' + m.e] ||= []).push(m.f);
    const juntos = m => { const x = bajas[m.u + '|' + m.e]; return Math.max(x.filter(f => f >= m.f && f <= m.f + 600).length, x.filter(f => f <= m.f && f >= m.f - 600).length); };
    const banco = new Set(['CLABE', 'Banco', 'Cuenta']), dinero = new Set(['Monto', 'Monto cobrado', 'Salario diario', 'Descuento', 'Monto presupuestado', 'Neto', 'Saldo']);
    for (const m of r) {
      m.nivel = m.motivo = '';
      const cs = (m.c || []).map(c => c[0]), pon = (x, y) => { m.nivel = x; m.motivo = y; };
      if (m.a === 'alterado') pon('alto', 'Alguien intentó ocultar lo que hizo');
      else if (m.a === 'borrado' && m.area === 'facturacion') pon('alto', 'Borró información de finanzas');
      else if (m.a === 'borrado' && juntos(m) >= 10) pon('alto', `Borró ${juntos(m)} registros en pocos minutos`);
      else if (m.a === 'cambio' && m.area === 'facturacion' && cs.some(c => banco.has(c))) pon('alto', 'Cambió una cuenta bancaria');
      else if (m.a === 'cambio' && m.area === 'facturacion' && cs.some(c => dinero.has(c))) pon('medio', 'Cambió una cantidad de dinero');
      else if (m.a === 'borrado' && ['candidatos.xlsx', 'clientes.xlsx', 'inventario.xlsx', 'organigrama.xlsx'].includes(m.t)) pon('medio', 'Borró un registro importante');
    }
    return r;
  }
  avisos() {
    if (!['administrador', 'lider'].includes(n.rolDe(this.lic))) return [];
    const v = new Set(this.i.vistos);
    return this.movimientos().filter(m => m.nivel && !m.mio && m.u !== this.lic.nombre && !v.has(m.id)).sort((x, y) => (x.nivel !== 'alto') - (y.nivel !== 'alto') || y.f - x.f);
  }
  async revisado(ids) { this.i.vistos = [...new Set([...this.i.vistos, ...ids])].slice(-5000); await this.guardarIndice(); }
}
