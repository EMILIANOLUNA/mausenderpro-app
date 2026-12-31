// Lee codigos QR y de barras. Usa zxing-cpp; si el aparato no lo permite, el lector anterior.
let listo;
async function nuevo() {
  const z = await import('./lector_libs.js'), r = await fetch(new URL('./lector.wasm', import.meta.url)); if (!r.ok) throw new Error('lector.wasm');
  await z.prepareZXingModule({ overrides: { wasmBinary: await r.arrayBuffer() }, fireImmediately: true });
  const op = { formats: ['QRCode', 'EAN13', 'EAN8', 'UPCA', 'UPCE', 'Code128', 'Code39', 'DataMatrix'], tryHarder: true, maxNumberOfSymbols: 1, returnErrors: true };
  let par = 0, casi = 0;
  return async im => { par++; if (par % (casi > Date.now() - 1500 ? 2 : 4) === 0) nitido(im); const x = (await z.readBarcodes(im, op))[0]; if (x && !x.isValid) casi = Date.now(); return x ? x.isValid ? { t: x.text.trim() } : { casi: true } : {}; };
}
// Una camara de frente casi nunca enfoca de cerca. Esto marca los bordes y duplica lo que se alcanza a leer borroso
export function nitido(im) {
  const w = im.width, h = im.height, d = im.data, n = w * h, g = new Float32Array(n); for (let i = 0, j = 0; i < n; i++, j += 4) g[i] = d[j] * .3 + d[j + 1] * .59 + d[j + 2] * .11;
  const caja = (a, r) => { const t = new Float32Array(n), o = new Float32Array(n), k = 2 * r + 1; for (let y = 0; y < h; y++) { const f = y * w; let s = 0; for (let x = -r; x <= r; x++) s += a[f + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { t[f + x] = s / k; s += a[f + Math.min(w - 1, x + r + 1)] - a[f + Math.max(0, x - r)]; } }
    const s = new Float32Array(w); for (let y = -r; y <= r; y++) { const f = Math.min(h - 1, Math.max(0, y)) * w; for (let x = 0; x < w; x++) s[x] += t[f + x]; } for (let y = 0; y < h; y++) { const f = y * w, m = Math.min(h - 1, y + r + 1) * w, q = Math.max(0, y - r) * w; for (let x = 0; x < w; x++) { o[f + x] = s[x] / k; s[x] += t[m + x] - t[q + x]; } } return o; };
  const s = caja(g, 1), b = caja(g, 3); for (let i = 0, j = 0; i < n; i++, j += 4) d[j] = d[j + 1] = d[j + 2] = s[i] + 3 * (s[i] - b[i]);
  return im;
}
async function anterior() {
  const z = await import('./escaner_libs.js'), l = new z.MultiFormatReader();
  l.setHints(new Map([[z.DecodeHintType.TRY_HARDER, true], [z.DecodeHintType.POSSIBLE_FORMATS, ['QR_CODE', 'EAN_13', 'EAN_8', 'UPC_A', 'UPC_E', 'CODE_128', 'CODE_39', 'DATA_MATRIX'].map(f => z.BarcodeFormat[f])]]));
  return async im => {
    const px = im.data, g = new Uint8ClampedArray(im.width * im.height); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (px[j] * 77 + px[j + 1] * 150 + px[j + 2] * 29) >> 8;
    try { return { t: l.decodeWithState(new z.BinaryBitmap(new z.HybridBinarizer(new z.RGBLuminanceSource(g, im.width, im.height)))).getText().trim() }; } catch { /* no se ve */ }
    return {};
  };
}
// Devuelve una funcion: imagen -> { t: texto } si leyo, { casi } si lo ve pero no se distingue, {} si no hay nada
export const lector = () => listo ||= nuevo().catch(e => { console.warn('Lector anterior:', e.message); return anterior(); });
