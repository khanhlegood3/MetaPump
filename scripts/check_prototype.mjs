/**
 * P02 fitness function — prototype phải thực sự chạy được, không chỉ là HTML tĩnh.
 *
 * Kiểm:
 *   1. mọi section màn hình tồn tại
 *   2. mọi [data-go] trỏ tới màn hình có thật
 *   3. không có anchor chết (href="#")
 *   4. không reference ra ngoài (offline-safe, incognito-safe)
 *   5. router render được TẤT CẢ màn hình, có nội dung
 *   6. click mọi button không ném exception
 *
 * Chạy:  npm i --no-save jsdom && node scripts/check_prototype.mjs
 * CI:    .github/workflows/prototype.yml
 */
import fs from 'node:fs';
import path from 'node:path';

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = await import('jsdom'));
} catch {
  console.error('❌ Thiếu dependency jsdom.');
  console.error('   Cài: npm install --no-save jsdom');
  console.error('   (CI: .github/workflows/prototype.yml đã cài tự động)');
  process.exit(2);
}

const FILE = path.resolve('prototype/index.html');
const html = fs.readFileSync(FILE, 'utf8');
const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => errors.push('jsdomError: ' + e.message));
vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));

const dom = new JSDOM(html, { runScripts: 'dangerously', virtualConsole: vc, pretendToBeVisual: true });
const { window } = dom;
const doc = window.document;

// Danh sách màn hình bắt buộc. Thêm màn hình mới ⇒ thêm vào đây (đây là hợp đồng P02).
// dossier/dossierview = SCR-33/35 của module M11 (hồ sơ dự án).
const SCREENS = ['home','game','play','rate','compare','proof','launch','escrow','season','rewards','wallet','studio','dash','trust','auth','dossier','dossierview'];
let failed = false;
const fail = (m) => { failed = true; console.log('❌ ' + m); };
const ok = (m) => console.log('✅ ' + m);

setTimeout(() => {
  const missing = SCREENS.filter((s) => !doc.getElementById('s-' + s));
  missing.length ? fail(`thiếu section: ${missing.join(', ')}`) : ok(`${SCREENS.length} section màn hình đầy đủ`);

  const go = [...new Set([...doc.querySelectorAll('[data-go]')].map((e) => e.dataset.go))];
  const badGo = go.filter((t) => !SCREENS.includes(t));
  badGo.length ? fail(`data-go trỏ màn hình không tồn tại: ${badGo.join(', ')}`) : ok(`${go.length} đích điều hướng hợp lệ`);

  const dead = [...doc.querySelectorAll('a[href]')].filter((a) => ['#', ''].includes(a.getAttribute('href'))).length;
  dead ? fail(`${dead} anchor chết (href="#")`) : ok('không có anchor chết');

  const ext = html.match(/(?:src|href)="https?:\/\/[^"]+"/g) || [];
  ext.length ? fail(`có reference ra ngoài (${ext.length}): ${ext.slice(0, 3).join(', ')}`) : ok('offline-safe: không request ra ngoài');

  const navBad = [];
  for (const s of SCREENS) {
    window.location.hash = '#' + s;
    window.dispatchEvent(new window.Event('hashchange'));
    const el = doc.getElementById('s-' + s);
    if (!el || !el.classList.contains('on') || el.textContent.trim().length < 50) navBad.push(s);
  }
  navBad.length ? fail(`màn hình không render được: ${navBad.join(', ')}`) : ok(`${SCREENS.length} route render đủ nội dung`);

  let clicks = 0;
  for (const b of doc.querySelectorAll('button')) {
    if (b.dataset.go) continue;
    try { b.click(); clicks++; } catch (e) { fail(`click "${(b.textContent || '').trim().slice(0, 30)}": ${e.message}`); }
  }
  ok(`${clicks} button click không lỗi`);

  if (errors.length) { failed = true; console.log('\n❌ lỗi runtime:'); errors.slice(0, 10).forEach((e) => console.log('   ' + e)); }
  process.exit(failed ? 1 : 0);
}, 400);
