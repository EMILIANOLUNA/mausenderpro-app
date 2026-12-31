// Lee codigos QR y de barras. Usa zxing-cpp; si el aparato no lo permite, el lector anterior.
let listo;
async function nuevo() {
  const z = await import('./lector_libs.js'), r = await fetch(new URL('./lector.wasm', import.meta.url)); if (!r.ok) throw new Error('lector.wasm');
  await z.prepareZXingModule({ overrides: { wasmBinary: await r.arrayBuffer() }, fireImmediately: true });
  const op = { formats: ['QRCode', 'EAN13', 'EAN8', 'UPCA', 'UPCE', 'Code128', 'Code39', 'DataMatrix'], tryHarder: true, maxNumberOfSymbols: 1, returnErrors: true };
  return async im => { const x = (await z.readBarcodes(im, op))[0]; return x ? x.isValid ? { t: x.text.trim() } : { casi: true } : {}; };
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
