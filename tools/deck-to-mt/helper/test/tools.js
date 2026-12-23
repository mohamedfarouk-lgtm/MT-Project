// Shared by the tests: the TeX and class files of this computer, small slides, PNG pictures made here.
import zlib from 'node:zlib'; import crypto from 'node:crypto'; import { loadConfig, defaultDir } from '../config.js';
export const config = loadConfig(defaultDir());
export const slide = body => `\\documentclass[Session_Slide, nagwalang = en, numerals = european, directions = ltr, nagwagrade = high]{nagwa}\n\\begin{document}\n\\metasessionID{123456789012}\\sessioncountry{eg}\\subject{English}\\languageofinstruction{en}\\grade{06}\\term{1}\\sessiontitle{Test}\n\\slidestandalone{Test}{\n${body}\n}\n\\end{document}\n`;
const crc = b => { const o = Buffer.alloc(4); o.writeUInt32BE(zlib.crc32(b)); return o; };
const chunk = (type, data) => { const n = Buffer.alloc(4); n.writeUInt32BE(data.length); const b = Buffer.concat([Buffer.from(type), data]); return Buffer.concat([n, b, crc(b)]); };
/** a PNG's pixels: at(x, y) → [r, g, b] */
export function pixels(b) {
  let o = 8, w, h, n; const parts = [];
  while (o < b.length) { const size = b.readUInt32BE(o), type = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + size); if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); n = d[9] === 6 ? 4 : 3; } if (type === 'IDAT') parts.push(d); o += 12 + size; }
  const raw = zlib.inflateSync(Buffer.concat(parts)), row = w * n, out = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) { const f = raw[y * (row + 1)]; for (let i = 0; i < row; i++) {
    const a = i >= n ? out[y * row + i - n] : 0, u = y ? out[(y - 1) * row + i] : 0, c = i >= n && y ? out[(y - 1) * row + i - n] : 0, e = a + u - c, pa = Math.abs(e - a), pu = Math.abs(e - u), pc = Math.abs(e - c);
    out[y * row + i] = raw[y * (row + 1) + 1 + i] + (f === 1 ? a : f === 2 ? u : f === 3 ? (a + u) >> 1 : f === 4 ? (pa <= pu && pa <= pc ? a : pu <= pc ? u : c) : 0); } }
  return { width: w, height: h, at: (x, y) => [...out.subarray(y * row + x * n, y * row + x * n + 3)], rows: (from, to) => Array.from({ length: to - from }, (_, i) => out.subarray((from + i) * row, (from + i + 1) * row)) };
}
/** w x h of one colour, or of noise (which doesn't compress: a big file) */
export function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  if (rgb) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(rgb, y * (w * 3 + 1) + 1 + x * 3); }
  else { crypto.randomFillSync(raw); for (let y = 0; y < h; y++) raw[y * (w * 3 + 1)] = 0; }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 1 })), chunk('IEND', Buffer.alloc(0))]);
}
