// Lo que vive en el telefono. Todo va cifrado con una llave al azar que solo abre el PIN en este aparato.
import { azar, llaveAES, cifrar, descifrar, bytes, texto, comprimir, descomprimir, Aviso, hex } from './nucleo.js';

let bd, llave = null, cruda = null;
function base() {
  return bd ||= new Promise((si, no) => {
    const r = indexedDB.open('mausenderpro', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('k');
    r.onsuccess = () => si(r.result);
    r.onerror = () => no(new Aviso('Este celular no deja guardar datos. Si estás en navegación privada, sal de ella.'));
  });
}
async function op(modo, f) {
  const d = await base();
  return new Promise((si, no) => {
    const t = d.transaction('k', modo), r = f(t.objectStore('k'));
    t.oncomplete = () => si(r && r.result);
    t.onerror = t.onabort = () => no(new Aviso(t.error && t.error.name === 'QuotaExceededError' ? 'Tu celular no tiene espacio. Libera un poco e intenta otra vez.' : 'No se pudo guardar en este celular.'));
  });
}
const leer = k => op('readonly', s => s.get(k));
const poner = (k, v) => op('readwrite', s => s.put(v, k));

export async function ident() {
  let i = await leer('ident');
  if (!i) await poner('ident', i = hex(azar(16)));
  return i;
}
export const hayCuenta = async () => !!(await leer('envuelta'));

async function dePin(pin, sal) {
  const m = await crypto.subtle.importKey('raw', bytes('mausender|' + pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: 600000 }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function envolver(pin) {
  let aparato = await leer('aparato');
  if (!aparato) {                            // no se puede sacar del aparato: una copia de los datos no abre en otro
    aparato = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await poner('aparato', aparato);
  }
  const sal = azar(16);
  await poner('envuelta', { sal, v: await cifrar(aparato, await cifrar(await dePin(pin, sal), cruda, 'pin'), 'aparato') });
}
export const pinValido = p => /^\d{6}$/.test(p) && !/^(\d)\1{5}$/.test(p) && !'01234567890'.includes(p) && !'09876543210'.includes(p);
export async function crearPin(pin) {
  cruda = azar(32);
  llave = await llaveAES(cruda);
  await envolver(pin);
}
export async function espera() {               // segundos que faltan para volver a intentar
  const x = await leer('intentos');
  return x ? Math.max(0, Math.ceil((x.hasta - Date.now()) / 1000)) : 0;
}
// Comprueba el PIN sin abrir ni cerrar nada: para salir del reloj
export async function esMiPin(pin) { const l = llave, c = cruda; try { await entrar(pin); } finally { llave = l; cruda = c; } }
export async function entrar(pin) {
  const falta = await espera();
  if (falta) throw new Aviso(`Espera ${falta} segundos para intentar otra vez.`);
  const e = await leer('envuelta');
  try {
    cruda = await descifrar(await dePin(pin, e.sal), await descifrar(await leer('aparato'), e.v, 'aparato'), 'pin');
  } catch {
    const n = ((await leer('intentos')) || { n: 0 }).n + 1;
    await poner('intentos', { n, hasta: n < 5 ? 0 : Date.now() + Math.min(3600, 30 * 2 ** (n - 5)) * 1000 });
    throw new Aviso(n < 5 ? 'Ese no es tu PIN.' : `Ese no es tu PIN. Espera ${await espera()} segundos.`);
  }
  llave = await llaveAES(cruda);
  await poner('intentos', { n: 0, hasta: 0 });
}
export async function cambiarPin(antes, nuevo) { await entrar(antes); await envolver(nuevo); }
export function cerrar() { llave = cruda = null; }
export const abierta = () => !!llave;

export async function guardar(k, v) {
  if (!llave) throw new Aviso('La app está bloqueada.');
  await poner('d|' + k, await cifrar(llave, comprimir(bytes(JSON.stringify(v))), k));
}
export async function traer(k, si) {
  const c = await leer('d|' + k);
  return c ? JSON.parse(texto(descomprimir(await descifrar(llave, c, k)))) : si;
}
export async function guardarCrudo(k, b) { await poner('d|' + k, await cifrar(llave, b, k)); }
export async function traerCrudo(k) { const c = await leer('d|' + k); return c ? descifrar(llave, c, k) : null; }
export const quitar = k => op('readwrite', s => s.delete('d|' + k));
export async function borrarTodo() { cerrar(); const i = await leer('ident'); await op('readwrite', s => s.clear()); await poner('ident', i); }
