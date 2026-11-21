#!/usr/bin/env node
/**
 * Đo `BuildDiff` dạng TUYỆT ĐỐI (byte và khối) — phương án A của ADR-0021 §5.
 *
 * Vì sao cần: `δ` là tỷ lệ nên phạt gói lớn. Thêm 50 KB sprite vào game 247 KB
 * cho 389 bps (trượt), nhưng cùng thay đổi đó ở game 70 KB cho 1.257 bps (qua).
 * Cùng một lượng công việc, hai kết luận — vì mẫu số là kích thước gói.
 *
 * Script đo hai đại lượng TUYỆT ĐỐI, không chia cho kích thước gói:
 *   • bytes_changed  = Σ size(x) với x ∈ S_k Δ S_{k−1}   (đối xứng hiệu)
 *   • chunks_changed = |S_k Δ S_{k−1}|
 *
 * Dựng lại corpus: xem hướng dẫn ở scripts/build_diff_corpus_measure.mjs
 * Chạy: node scripts/build_diff_absolute_measure.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { walk } from './build_diff_reference.mjs';

const ROOT = '/tmp/corpus';
const AVG = 4096;
const GEAR = Array.from({ length: 256 }, (_, i) =>
  crypto.createHash('sha256').update(`gear${i}`).digest().readUInt32BE(0));

function chunk(buf) {
  const min = AVG / 2, max = AVG * 2, mask = (1n << 13n) - 1n;
  const out = []; let start = 0, h = 0n;
  for (let i = 0; i < buf.length; i++) {
    h = ((h << 1n) + BigInt(GEAR[buf[i]])) & 0xffffffffffffffffn;
    const len = i - start + 1;
    if (len >= min && ((h & mask) === 0n || len >= max)) {
      out.push(buf.subarray(start, i + 1)); start = i + 1; h = 0n;
    }
  }
  if (start < buf.length) out.push(buf.subarray(start));
  return out;
}

function chunkSet(dir, files) {
  const m = new Map();
  for (const f of files) {
    for (const c of chunk(fs.readFileSync(path.join(dir, f)))) {
      const k = crypto.createHash('sha256').update(c).digest('hex');
      // Hai khối trùng nội dung là một khối (tập hợp, không phải multiset).
      m.set(k, c.length);
    }
  }
  return m;
}

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/**
 * Đối xứng hiệu TUYỆT ĐỐI.
 *
 * `bytes_changed` = tổng kích thước các tệp thêm + xoá + (kích thước tệp sửa).
 * Đây là con số CHÍNH XÁC của "bao nhiêu byte nội dung đã đổi", không phụ thuộc
 * cách cắt khối. Bản đầu tôi tính bằng đối xứng hiệu KHỐI — sai, vì hai khối
 * trùng nội dung bị gộp làm một, nên nội dung lặp lại bị đếm thiếu.
 *
 * `chunks_changed` giữ lại để tham khảo (nó phản ánh số vùng rời rạc bị đổi).
 */
function absoluteDiff(rootA, rootB) {
  const filesA = walk(rootA), filesB = walk(rootB);
  const hashA = new Map(filesA.map((f) => [f, sha(fs.readFileSync(path.join(rootA, f)))]));
  const hashB = new Map(filesB.map((f) => [f, sha(fs.readFileSync(path.join(rootB, f)))]));

  let bytes = 0;
  for (const [f, h] of hashA) {
    const sz = fs.statSync(path.join(rootA, f)).size;
    if (!hashB.has(f)) bytes += sz;              // tệp bị xoá
    else if (hashB.get(f) !== h) bytes += sz;    // tệp bị sửa: tính toàn bộ
  }
  for (const [f, h] of hashB) {
    if (!hashA.has(f)) bytes += fs.statSync(path.join(rootB, f)).size;  // tệp thêm
  }

  const A = chunkSet(rootA, filesA), B = chunkSet(rootB, filesB);
  let chunks = 0;
  for (const k of A.keys()) if (!B.has(k)) chunks += 1;
  for (const k of B.keys()) if (!A.has(k)) chunks += 1;
  return { bytes_changed: bytes, chunks_changed: chunks };
}

const SKIP = /(^|\/)(\.git|node_modules)(\/|$)/;

/** PRNG tất định (xorshift32) — cùng seed ⇒ cùng byte ⇒ chạy lại cho cùng kết quả. */
function det(n, seed = 0x9e3779b9) {
  const b = Buffer.alloc(n);
  let x = seed >>> 0;
  for (let i = 0; i < n; i++) {
    x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    b[i] = x & 0xff;
  }
  return b;
}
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
const biggest = (d, ext) => walk(d).filter((f) => f.endsWith(ext))
  .sort((a, b) => fs.statSync(path.join(d, b)).size - fs.statSync(path.join(d, a)).size)[0];

const SCEN = {
  'sửa 1 dòng lỗi': (d) => { const f = biggest(d, '.js'); if (!f) return;
    const p = path.join(d, f), b = Buffer.from(fs.readFileSync(p));
    b[Math.floor(b.length / 2)] ^= 1; fs.writeFileSync(p, b); },
  'thêm tính năng 2 KB': (d) => fs.writeFileSync(path.join(d, 'feature.js'),
    '// tinh nang moi\n'.repeat(120)),
  // Dữ liệu nhị phân KHÔNG có chu kỳ. Bản trước dùng (i*37)%256 — chu kỳ 256
  // byte, nên 50 KB chỉ chứa 256 byte khác nhau; CDC khử trùng và báo 10 KB.
  // Đó là lỗi của phép đo, không phải của thuật toán.
  'thêm sprite 50 KB': (d) => { fs.mkdirSync(path.join(d, 'img2'), { recursive: true });
    fs.writeFileSync(path.join(d, 'img2', 'sprites.png'),
      det(51200)); },
  'thêm màn 100 KB': (d) => { fs.mkdirSync(path.join(d, 'levels'), { recursive: true });
    const buf = det(102400, 0x1234567);
    fs.writeFileSync(path.join(d, 'levels', 'l7.json'), JSON.stringify({
      tiles: Array.from({ length: 51200 }, (_, i) => buf[i]),
    })); },
};

const games = ['pacman', 'asteroids', 'devil', 'slither']
  .filter((g) => fs.existsSync(path.join(ROOT, g)));
if (!games.length) { console.error('Thiếu corpus — xem hướng dẫn dựng lại ở đầu tệp.'); process.exit(1); }

console.log('ĐẠI LƯỢNG TUYỆT ĐỐI — không chia cho kích thước gói\n');
console.log('scenario'.padEnd(22) + games.map((g) => g.padEnd(20)).join(''));
console.log('-'.repeat(22 + 20 * games.length));
for (const [name, fn] of Object.entries(SCEN)) {
  const cells = [];
  for (const g of games) {
    const a = stage(path.join(ROOT, g));
    const b = stage(path.join(ROOT, g)); fn(b);
    const r = absoluteDiff(a, b);
    cells.push(`${(r.bytes_changed / 1024).toFixed(1)}KB/${r.chunks_changed}kh`.padEnd(20));
    fs.rmSync(a, { recursive: true, force: true });
    fs.rmSync(b, { recursive: true, force: true });
  }
  console.log(name.padEnd(22) + cells.join(''));
}
console.log('\n(định dạng: KB thay đổi / số khối CDC thay đổi; khối trung bình 4 KiB)');
