/**
 * So sánh công thức BuildDiff CŨ (trọng số lớp cố định 0.50/0.30/0.20) với
 * công thức ĐỀ XUẤT (Jaccard toàn cục, không trọng số lớp) trên gói thật.
 *
 * Chạy: node scripts/build_diff_formula_compare.mjs
 *
 * Mọi số trong docs/12-decisions/*.md sinh từ script này — không chép tay.
 */


// ── Dựng lại corpus (cần mạng) ──────────────────────────────────────────────
//   mkdir -p /tmp/corpus && cd /tmp/corpus
//   git clone --depth 1 https://github.com/mumuy/pacman.git pacman
//   git clone --depth 1 https://github.com/dmcinnes/HTML5-Asteroids.git asteroids
//   git clone --depth 1 https://github.com/knagaitsev/slither.io-clone.git slither
//   git clone --depth 1 https://github.com/agar3s/devil-glitches.git devil
// Không commit corpus vào repo: đây là mã nguồn bên thứ ba, license khác nhau.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { walk, byClass } from './build_diff_reference.mjs';

const AVG = 4096;
const GEAR = Array.from({ length: 256 }, (_, i) =>
  crypto.createHash('sha256').update(`gear${i}`).digest().readUInt32BE(0));
function chunk(buf) {
  const min = AVG / 2, max = AVG * 2, mask = (1n << 13n) - 1n;
  const out = []; let start = 0, h = 0n;
  for (let i = 0; i < buf.length; i++) {
    h = ((h << 1n) + BigInt(GEAR[buf[i]])) & 0xffffffffffffffffn;
    const len = i - start + 1;
    if (len >= min && ((h & mask) === 0n || len >= max)) { out.push(buf.subarray(start, i + 1)); start = i + 1; h = 0n; }
  }
  if (start < buf.length) out.push(buf.subarray(start));
  return out;
}
function chunkset(dir, files) {
  const m = new Map();
  for (const f of files) for (const c of chunk(fs.readFileSync(path.join(dir, f))))
    m.set(crypto.createHash('sha256').update(c).digest('hex'), c.length);
  return m;
}
// (A) công thức hiện tại: trọng số lớp cố định 0.50/0.30/0.20
const Wc = { code: 0.50, asset: 0.30, data: 0.20 };
function formulaOld(a, b) {
  const ca = byClass(a), cb = byClass(b);
  let num = 0, den = 0;
  for (const c of Object.keys(Wc)) {
    const A = chunkset(a, ca[c]), B = chunkset(b, cb[c]);
    let inter = 0, uni = 0;
    for (const [k, s] of A) { uni += s; if (B.has(k)) inter += s; }
    for (const [k, s] of B) if (!A.has(k)) uni += s;
    const present = ca[c].length > 0 || cb[c].length > 0;
    if (!present) continue;
    num += Wc[c] * (uni === 0 ? 0 : 1 - inter / uni); den += Wc[c];
  }
  return den ? num / den : 0;
}
// (B) công thức đề xuất: Jaccard TOÀN CỤC, không trọng số lớp
function formulaNew(a, b) {
  const A = chunkset(a, walk(a)), B = chunkset(b, walk(b));
  let inter = 0, uni = 0;
  for (const [k, s] of A) { uni += s; if (B.has(k)) inter += s; }
  for (const [k, s] of B) if (!A.has(k)) uni += s;
  return uni === 0 ? 0 : 1 - inter / uni;
}
export { formulaOld, formulaNew };


const SKIP = /(^|\/)(\.git|node_modules)(\/|$)/;
const EXT = /\.(js|html|css|json|png|jpg|jpeg|gif|webp|mp3|ogg|wav|glb|bin|wasm)$/i;

function stage(src) {
  const dst = fs.mkdtempSync('/tmp/stg-');
  for (const f of walk(src)) {
    if (SKIP.test(f) || !EXT.test(f)) continue;
    const d = path.join(dst, f);
    fs.mkdirSync(path.dirname(d), { recursive: true });
    fs.copyFileSync(path.join(src, f), d);
  }
  return dst;
}
const size = (d) => walk(d).reduce((s, f) => s + fs.statSync(path.join(d, f)).size, 0);
const biggest = (d, ext) => walk(d).filter((f) => f.endsWith(ext))
  .sort((a, b) => fs.statSync(path.join(d, b)).size - fs.statSync(path.join(d, a)).size)[0];

const SCEN = {
  'sửa 1 dòng': (d) => { const f = biggest(d, '.js'); if (!f) return;
    const p = path.join(d, f), b = Buffer.from(fs.readFileSync(p));
    b[Math.floor(b.length / 2)] ^= 1; fs.writeFileSync(p, b); },
  'feature 2KB': (d) => fs.writeFileSync(path.join(d, 'feature.js'), '// tinh nang moi\n'.repeat(120)),
  'sprite 50KB': (d) => { fs.mkdirSync(path.join(d, 'img2'), { recursive: true });
    const b = Buffer.alloc(51200); for (let i = 0; i < b.length; i++) b[i] = (i * 37) & 0xff;
    fs.writeFileSync(path.join(d, 'img2', 'sprites.png'), b); },
  'màn 100KB': (d) => { fs.mkdirSync(path.join(d, 'levels'), { recursive: true });
    fs.writeFileSync(path.join(d, 'levels', 'l7.json'),
      JSON.stringify({ tiles: Array.from({ length: 3000 }, (_, i) => (i * 7919) % 251) })); },
};

const games = ['pacman', 'asteroids', 'devil', 'slither']
  .filter((g) => fs.existsSync(path.join('/tmp/corpus', g)));
if (!games.length) { console.error('Thiếu corpus — xem hướng dẫn dựng lại ở đầu tệp.'); process.exit(1); }
console.log('game'.padEnd(11) + 'gói'.padStart(7) + '  | ' + Object.keys(SCEN)
  .map((k) => (k + ' (cũ/mới)').padEnd(24)).join(' | '));
console.log('-'.repeat(126));
for (const g of games) {
  const base = stage(`/tmp/corpus/${g}`);
  const cells = [];
  for (const fn of Object.values(SCEN)) {
    const v2 = stage(`/tmp/corpus/${g}`); fn(v2);
    const o = Math.round(formulaOld(base, v2) * 10000);
    const n = Math.round(formulaNew(base, v2) * 10000);
    cells.push(`${String(o).padStart(5)}/${String(n).padStart(5)} bps`.padEnd(24));
    fs.rmSync(v2, { recursive: true, force: true });
  }
  console.log(g.padEnd(11) + `${(size(base) / 1024).toFixed(0)}KB`.padStart(7) + '  | ' + cells.join(' | '));
  fs.rmSync(base, { recursive: true, force: true });
}
