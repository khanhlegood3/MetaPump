/**
 * Tín hiệu TỆP (thêm/sửa/xoá) thay vì byte — tín hiệu đề xuất dùng cho
 * ngưỡng mở cột mốc, vì nó độc lập kích thước gói.
 *
 * Chạy: node scripts/build_diff_filelevel.mjs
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
import { walk } from '/home/user/MetaPump/scripts/build_diff_reference.mjs';

const SKIP = /(^|\/)(\.git|node_modules)(\/|$)/;
const EXT = /\.(js|html|css|json|png|jpg|jpeg|gif|webp|mp3|ogg|wav|glb|bin|wasm)$/i;
const stage = (src) => {
  const dst = fs.mkdtempSync('/tmp/stg-');
  for (const f of walk(src)) {
    if (SKIP.test(f) || !EXT.test(f)) continue;
    const d = path.join(dst, f);
    fs.mkdirSync(path.dirname(d), { recursive: true });
    fs.copyFileSync(path.join(src, f), d);
  }
  return dst;
};
const biggest = (d, ext) => walk(d).filter((f) => f.endsWith(ext))
  .sort((a, b) => fs.statSync(path.join(d, b)).size - fs.statSync(path.join(d, a)).size)[0];

// Tín hiệu thay thế: đếm TỆP, không đếm byte.
function fileStats(a, b) {
  const A = new Map(walk(a).map((f) => [f, crypto.createHash('sha256')
    .update(fs.readFileSync(path.join(a, f))).digest('hex')]));
  const B = new Map(walk(b).map((f) => [f, crypto.createHash('sha256')
    .update(fs.readFileSync(path.join(b, f))).digest('hex')]));
  const added = [...B.keys()].filter((f) => !A.has(f));
  const removed = [...A.keys()].filter((f) => !B.has(f));
  const modified = [...B.keys()].filter((f) => A.has(f) && A.get(f) !== B.get(f));
  const isFirstParty = (f) => !/(^|\/)(lib|vendor|bower_components)\//i.test(f);
  return { added, removed, modified,
    added1st: added.filter(isFirstParty),
    contentAdded: [...added, ...modified].filter((f) => !/\.(js|html|css)$/i.test(f)) };
}

const SCEN = {
  'sửa 1 dòng': (d) => { const f = biggest(d, '.js'); if (f) {
    const p = path.join(d, f), b = Buffer.from(fs.readFileSync(p));
    b[Math.floor(b.length / 2)] ^= 1; fs.writeFileSync(p, b); } },
  'feature 2KB': (d) => fs.writeFileSync(path.join(d, 'feature.js'), '// tinh nang moi\n'.repeat(120)),
  'sprite 50KB': (d) => { fs.mkdirSync(path.join(d, 'img2'), { recursive: true });
    const b = Buffer.alloc(51200); for (let i = 0; i < b.length; i++) b[i] = (i * 37) & 0xff;
    fs.writeFileSync(path.join(d, 'img2', 'sprites.png'), b); },
  'màn 100KB': (d) => { fs.mkdirSync(path.join(d, 'levels'), { recursive: true });
    fs.writeFileSync(path.join(d, 'levels', 'l7.json'),
      JSON.stringify({ tiles: Array.from({ length: 3000 }, (_, i) => (i * 7919) % 251) })); },
};

console.log('TÍN HIỆU TỆP (không phải byte):');
console.log('scenario'.padEnd(14) + 'game'.padEnd(11) + 'thêm'.padStart(6) + 'sửa'.padStart(6)
  + 'xoá'.padStart(5) + '  thêm(tệp nội dung)'.padStart(20));
console.log('-'.repeat(72));
for (const [name, fn] of Object.entries(SCEN)) {
  for (const g of ['pacman', 'asteroids', 'slither']) {
    const a = stage(`/tmp/corpus/${g}`);
    const b = stage(`/tmp/corpus/${g}`); fn(b);
    const s = fileStats(a, b);
    console.log(name.padEnd(14) + g.padEnd(11)
      + String(s.added.length).padStart(6) + String(s.modified.length).padStart(6)
      + String(s.removed.length).padStart(5)
      + ('  ' + (s.contentAdded.join(',') || '—')).padStart(20));
    fs.rmSync(a, { recursive: true, force: true });
    fs.rmSync(b, { recursive: true, force: true });
  }
}
