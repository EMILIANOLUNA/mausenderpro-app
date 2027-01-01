// Traer al celular las empresas de la computadora, con un codigo. Igual que crear_pase y usar_pase de datos/empresas.py.
import * as n from './nucleo.js';
const PASE = 'datos/empresas_codigo.json';
// La cuenta maestra, las que quiera. Un cliente, las que compro. Su gente, ninguna
export const limite = l => l.maestra ? 999 : l.cliente && !l.de ? Math.max(1, +l.empresas || 1) : 1;
export async function traer(cuenta, eq, codigo) {
  const x = eq.json(PASE).pase;
  if (!x || !x.c) throw new n.Aviso('Todavía no llega. Crea el código en tu computadora, espera un minuto e intenta otra vez.');
  const p = await n.abrirAcceso(n.d64(x.c), String(codigo).toUpperCase());
  if (p.grupo !== eq.e.grupo) throw new n.Aviso('Ese código es de otra cuenta.');
  if (!(p.vence * 1000 > Date.now())) throw new n.Aviso('Ese código ya venció. Crea otro en tu computadora.');
  const pri = p.empresas.find(e => e.principal), tengo = new Set(cuenta.empresas.map(e => e.id)), nuevas = [];
  if (pri) Object.assign(cuenta.empresas.find(e => !e.id), { nombre: pri.principal.nombre, color: pri.principal.color });
  for (const e of p.empresas) {
    if (!/^[0-9a-f]{8}$/.test(e.id || '') || tengo.has(e.id) || !e.grupo) continue;
    if (cuenta.empresas.length >= limite(eq.lic)) throw new n.Aviso(`Tu licencia incluye ${limite(eq.lic)} empresa(s).`);
    const y = { id: e.id, nombre: e.nombre, color: e.color, grupo: e.grupo, llaves: e.llaves, github: e.github }; cuenta.empresas.push(y); nuevas.push(y);
  }
  await eq.quitar(PASE, 'pase'); return nuevas;
}
