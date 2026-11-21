#!/usr/bin/env node
/**
 * Độ phân giải của tín hiệu KHỐI — cơ sở để chọn `θ_abs` (phương án A).
 *
 * Câu hỏi: nếu ngưỡng tính bằng "số khối CDC thay đổi" thay vì tỷ lệ `δ`, thì
 * cùng một lượng công việc có cho cùng kết quả ở gói 70 KB và gói 4,8 MB không?
 *
 * Đo trên 4 game HTML5 thật, 6 mức thay đổi. Khối trung bình 4 KiB.
 * Dựng lại corpus: xem scripts/build_diff_corpus_measure.mjs
 *
 * Chạy: node scripts/build_diff_granularity.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { walk } from './build_diff_reference.mjs';

const AVG = 4096;
const GEAR = Array.from({ length: 256 }, (_, i) =>
  crypto.createHash('sha256').update(`gear${i}`).digest().readUInt32BE(0));
function chunk(buf) {
  const min = AVG / 2, max = AVG * 2, mask = (1n << 13n) - 1n;
  const out = []; let start = 0, h = 0n;
  for (let i = 0; i < buf.length; i++) {
    h = ((h << 1n) + BigInt(GEAR[buf[i]])) & 0xffffffffffffffffn;
    const len = i - start + 1;
    if (len >= min && ((h & mask) === 0n || len >= max)) { out.push(buf.subarray(start, i+1)); start = i+1; h = 0n; }
  }
  if (start < buf.length) out.push(buf.subarray(start));
  return out;
}
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
function setOf(dir) {
  const m = new Map();  // key = hash khối + vị trí tệp để không gộp khối trùng
  for (const f of walk(dir)) {
    const chunks = chunk(fs.readFileSync(path.join(dir, f)));
    chunks.forEach((c, i) => m.set(`${f}#${i}#${sha(c)}`, c.length));
  }
  return m;
}
function cmp(a, b) {
  const A = setOf(a), B = setOf(b);
  let n = 0, bytes = 0;
  for (const [k, s] of A) if (!B.has(k)) { n++; bytes += s; }
  for (const [k, s] of B) if (!A.has(k)) { n++; bytes += s; }
  return { chunks: n, bytes };
}

const EXT = /\.(js|html|css|json|png|jpg|jpeg|gif|webp|mp3|ogg|wav|glb|bin|wasm)$/i;
const SKIP = /(^|\/)(\.git|node_modules)(\/|$)/;
const stage = (src) => { const dst = fs.mkdtempSync('/tmp/g-');
  for (const f of walk(src)) { if (SKIP.test(f)||!EXT.test(f)) continue;
    const d = path.join(dst,f); fs.mkdirSync(path.dirname(d),{recursive:true});
    fs.copyFileSync(path.join(src,f), d); } return dst; };
const biggest = (d, ext) => walk(d).filter(f=>f.endsWith(ext))
  .sort((a,b)=>fs.statSync(path.join(d,b)).size-fs.statSync(path.join(d,a)).size)[0];

/** PRNG tất định (xorshift32) — cùng seed ⇒ cùng byte, không phụ thuộc thời điểm. */
function det(n, seed = 0x9e3779b9) {
  const b = Buffer.alloc(n);
  let x = seed >>> 0;
  for (let i = 0; i < n; i++) {
    x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    b[i] = x & 0xff;
  }
  return b;
}

console.log('ĐỘ PHÂN GIẢI CỦA TÍN HIỆU KHỐI (khối 4 KiB, không gộp khối trùng)\n');
const rows = [];
for (const g of ['pacman','asteroids','devil','slither']) {
  const base = stage(`/tmp/corpus/${g}`);
  const res = {};
  for (const [name, fn] of [
    ['1 byte',  (d)=>{const f=biggest(d,'.js');const p=path.join(d,f);const b=Buffer.from(fs.readFileSync(p));b[Math.floor(b.length/2)]^=1;fs.writeFileSync(p,b);}],
    ['30 byte', (d)=>{const f=biggest(d,'.js');const p=path.join(d,f);const b=Buffer.from(fs.readFileSync(p));for(let i=0;i<30;i++)b[Math.floor(b.length*(i+0.5)/30)]^=1;fs.writeFileSync(p,b);}],
    ['300 byte',(d)=>{const f=biggest(d,'.js');const p=path.join(d,f);const b=Buffer.from(fs.readFileSync(p));for(let i=0;i<300;i++)b[Math.floor(b.length*(i+0.5)/300)]^=1;fs.writeFileSync(p,b);}],
    // Dữ liệu tất định: PRNG có seed, để chạy lại cho CÙNG kết quả.
    // `crypto.randomBytes` làm mỗi lần chạy ra số khác nhau — không tái lập được.
    ['2 KB',    (d)=>fs.writeFileSync(path.join(d,'f.js'),det(2048))],
    ['50 KB',   (d)=>fs.writeFileSync(path.join(d,'img.png'),det(51200))],
    ['300 KB',  (d)=>fs.writeFileSync(path.join(d,'big.bin'),det(307200))],
  ]) {
    const v = stage(`/tmp/corpus/${g}`); fn(v);
    res[name] = cmp(base, v).chunks;
    fs.rmSync(v,{recursive:true,force:true});
  }
  const sz = walk(base).reduce((s,f)=>s+fs.statSync(path.join(base,f)).size,0);
  rows.push({ g, kb: Math.round(sz/1024), res });
  fs.rmSync(base,{recursive:true,force:true});
}
const keys = ['1 byte','30 byte','300 byte','2 KB','50 KB','300 KB'];
console.log('game'.padEnd(11)+'gói'.padStart(7)+'  '+keys.map(k=>k.padStart(10)).join(''));
console.log('-'.repeat(18 + 10*keys.length));
for (const r of rows) console.log(r.g.padEnd(11)+`${r.kb}KB`.padStart(7)+'  '+keys.map(k=>String(r.res[k]).padStart(10)).join(''));
console.log('\n(đơn vị: số khối CDC thay đổi)');
