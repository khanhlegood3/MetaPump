/**
 * Đo BuildDiff trên 4 game HTML5 mã nguồn mở thật (pacman, asteroids,
 * devil-glitches, slither.io-clone) với 4 mức thay đổi thực tế của studio.
 *
 * Chạy: node scripts/build_diff_corpus_measure.mjs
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
import { buildDiff, byClass, walk } from '/home/user/MetaPump/scripts/build_diff_reference.mjs';

const root = '/tmp/corpus';
// Danh sách CỐ ĐỊNH — không quét thư mục, vì /tmp có thể còn thư mục tạm khác.
const games = ['pacman', 'asteroids', 'devil', 'slither']
  .filter((d) => fs.existsSync(path.join(root, d)));

// Lọc ra "gói nộp" thực tế: chỉ tệp game, bỏ .git, node_modules, source map, test
const SKIP = /(^|\/)(\.git|node_modules|test|tests|docs?|\.github)(\/|$)|\.map$|^\./;
function pkgFiles(g) {
  return walk(path.join(root, g))
    .filter((f) => !SKIP.test(f))
    .filter((f) => /\.(js|html|css|json|png|jpg|jpeg|gif|webp|mp3|ogg|wav|glb|bin|wasm)$/i.test(f));
}

function stage(g, mutate) {
  const src = path.join(root, g);
  const dst = fs.mkdtempSync('/tmp/stg-');
  for (const f of pkgFiles(g)) {
    const d = path.join(dst, f);
    fs.mkdirSync(path.dirname(d), { recursive: true });
    fs.copyFileSync(path.join(src, f), d);
  }
  if (mutate) mutate(dst);
  return dst;
}

const sizeOf = (dir) => walk(dir).reduce((s, f) => s + fs.statSync(path.join(dir, f)).size, 0);
const biggest = (dir, ext) => walk(dir).filter((f) => f.endsWith(ext))
  .sort((a, b) => fs.statSync(path.join(dir, b)).size - fs.statSync(path.join(dir, a)).size)[0];

const SCENARIOS = {
  'sửa 1 dòng lỗi': (d) => {
    const f = biggest(d, '.js'); if (!f) return;
    const p = path.join(d, f); const b = Buffer.from(fs.readFileSync(p));
    b[Math.floor(b.length / 2)] ^= 0x01; fs.writeFileSync(p, b);
  },
  'thêm 1 tính năng (2 KB)': (d) => {
    fs.writeFileSync(path.join(d, 'feature.js'), '// tinh nang moi\n'.repeat(120));
  },
  'thêm bộ sprite (50 KB)': (d) => {
    fs.mkdirSync(path.join(d, 'img2'), { recursive: true });
    const b = Buffer.alloc(50 * 1024); for (let i = 0; i < b.length; i++) b[i] = (i * 37) & 0xff;
    fs.writeFileSync(path.join(d, 'img2', 'sprites.png'), b);
  },
  'thêm màn chơi (100 KB)': (d) => {
    fs.mkdirSync(path.join(d, 'levels'), { recursive: true });
    const o = { tiles: Array.from({ length: 3000 }, (_, i) => (i * 7919) % 251) };
    fs.writeFileSync(path.join(d, 'levels', 'level07.json'), JSON.stringify(o));
  },
};

console.log('game'.padEnd(12), 'gói'.padStart(9), '| ' +
  Object.keys(SCENARIOS).map((k) => k.padEnd(22)).join(' | '));
console.log('-'.repeat(130));

for (const g of games) {
  const base = stage(g);
  const total = sizeOf(base);
  const cells = [];
  for (const [name, fn] of Object.entries(SCENARIOS)) {
    const v2 = stage(g, fn);
    const r = buildDiff(base, v2);
    const bps = Math.round(r.delta * 10000);
    // [1.6] hai vế: δ ≥ θ_diff ∧ content_files_added ≥ 1
    const pass = bps >= 800 && r.content_files_added >= 1 ? '✓' : '·';
    cells.push(`${String(bps).padStart(5)} bps ${pass}`.padEnd(22));
    fs.rmSync(v2, { recursive: true, force: true });
  }
  console.log(g.slice(0, 12).padEnd(12), `${(total / 1024).toFixed(0)}KB`.padStart(9), '| ' + cells.join(' | '));
  fs.rmSync(base, { recursive: true, force: true });
}
