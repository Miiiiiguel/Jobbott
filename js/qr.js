/* Código QR propio (modo byte, corrección M, versiones 1 a 10): cada vale lleva el consecutivo de su lote */
{
const TOTAL = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const ECC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z & 255; };
const divisor = n => { const r = Array(n).fill(0); r[n - 1] = 1; let root = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = mul(r[j], root); if (j + 1 < n) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; };
const remainder = (data, div) => { const r = div.map(() => 0); data.forEach(b => { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); }); return r; };
const bit = (x, i) => ((x >>> i) & 1) === 1;

function encode(text) {
  const bytes = [...new TextEncoder().encode(text)];
  let v = 0;
  for (; v < 10; v++) { const cap = (TOTAL[v] - BLOCKS[v] * ECC[v]) * 8; if (4 + (v < 9 ? 8 : 16) + bytes.length * 8 <= cap) break; }
  if (v === 10) throw Error('Texto demasiado largo para el QR');
  const ver = v + 1, size = ver * 4 + 17, dataCap = TOTAL[v] - BLOCKS[v] * ECC[v];
  /* bits de datos */
  const bb = [], push = (val, len) => { for (let i = len - 1; i >= 0; i--) bb.push((val >>> i) & 1); };
  push(4, 4); push(bytes.length, ver < 10 ? 8 : 16); bytes.forEach(b => push(b, 8));
  push(0, Math.min(4, dataCap * 8 - bb.length)); push(0, (8 - bb.length % 8) % 8);
  for (let p = 0xec; bb.length < dataCap * 8; p ^= 0xec ^ 0x11) push(p, 8);
  const data = []; for (let i = 0; i < bb.length; i += 8) data.push(parseInt(bb.slice(i, i + 8).join(''), 2));
  /* bloques con corrección y entrelazado */
  const nb = BLOCKS[v], el = ECC[v], raw = TOTAL[v], nShort = nb - raw % nb, shortLen = Math.floor(raw / nb), div = divisor(el), blocks = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const dat = data.slice(k, k + shortLen - el + (i < nShort ? 0 : 1)); k += dat.length;
    const ecc = remainder(dat, div); if (i < nShort) dat.push(0); blocks.push(dat.concat(ecc));
  }
  const cw = [];
  for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - el || j >= nShort) cw.push(b[i]); });
  /* matriz y patrones fijos */
  const M = Array.from({ length: size }, () => Array(size).fill(false)), F = Array.from({ length: size }, () => Array(size).fill(false));
  const set = (x, y, d) => { M[y][x] = d; F[y][x] = true; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4); } };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  const al = ALIGN[v], na = al.length;
  for (let i = 0; i < na; i++) for (let j = 0; j < na; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  const drawFormat = mask => {
    const d = mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412;
    for (let i = 0; i <= 5; i++) set(8, i, bit(b, i));
    set(8, 7, bit(b, 6)); set(8, 8, bit(b, 7)); set(7, 8, bit(b, 8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(b, i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(b, i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(b, i));
    set(8, size - 8, true);
  };
  drawFormat(0);
  if (ver >= 7) {
    let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (ver << 12) | r;
    for (let i = 0; i < 18; i++) { const a = size - 11 + i % 3, c = Math.floor(i / 3); set(a, c, bit(b, i)); set(c, a, bit(b, i)); }
  }
  /* datos en zigzag */
  for (let right = size - 1, i = 0; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
      if (!F[y][x]) { M[y][x] = i < cw.length * 8 ? bit(cw[i >>> 3], 7 - (i & 7)) : false; i++; }
    }
  }
  const MASK = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0, (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
  const apply = m => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!F[y][x] && MASK[m](x, y)) M[y][x] = !M[y][x]; };
  const penalty = () => {
    let p = 0, dark = 0;
    const runs = line => { let n = 1; for (let i = 1; i <= line.length; i++) { if (i < line.length && line[i] === line[i - 1]) n++; else { if (n >= 5) p += n - 2; n = 1; } } };
    const pat = line => { const s = line.map(b => (b ? 1 : 0)).join(''); for (const q of ['10111010000', '00001011101']) { let k = s.indexOf(q); while (k !== -1) { p += 40; k = s.indexOf(q, k + 1); } } };
    for (let y = 0; y < size; y++) { runs(M[y]); pat(M[y]); const col = M.map(r => r[y]); runs(col); pat(col); }
    for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const c = M[y][x]; if (c === M[y][x + 1] && c === M[y + 1][x] && c === M[y + 1][x + 1]) p += 3; }
    M.forEach(r => r.forEach(b => { if (b) dark++; }));
    return p + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
  };
  let best = 0, bp = Infinity;
  for (let m = 0; m < 8; m++) { apply(m); drawFormat(m); const pe = penalty(); if (pe < bp) { bp = pe; best = m; } apply(m); }
  apply(best); drawFormat(best);
  return M;
}

/* devuelve un <svg> con margen de 4 módulos, listo para imprimir */
ERP.qr = (text, px = 120) => {
  const M = encode(text), n = M.length, q = 4, W = n + q * 2;
  let d = '';
  M.forEach((r, y) => r.forEach((b, x) => { if (b) d += `M${x + q} ${y + q}h1v1h-1z`; }));
  return `<svg class="qr" width="${px}" height="${px}" viewBox="0 0 ${W} ${W}" shape-rendering="crispEdges" role="img" aria-label="Código QR ${ERP.esc(text)}"><rect width="${W}" height="${W}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
};
ERP.qrMatrix = encode;
}
