#!/usr/bin/env node
/**
 * Kiểm trang xem tài liệu (cơ chế DocSend) bằng jsdom + server thật.
 *
 * Không mock: chạy đúng `dossier.js` mà trình duyệt chạy, trên server thật, với
 * PDF thật. Bấm cổng bằng mã sai rồi mã đúng, và khẳng định file chỉ được phục
 * vụ SAU khi qua cổng.
 *
 * Chạy: npm i --no-save jsdom && node scripts/check_dossier_ui.mjs
 * CI: đặt PORTAL_UI_REQUIRE=1 để biến thiếu jsdom thành lỗi thay vì SKIP.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = await import('jsdom'));
} catch {
  if (process.env.PORTAL_UI_REQUIRE === '1') {
    console.error('❌ Thiếu jsdom nhưng PORTAL_UI_REQUIRE=1 — không được bỏ qua.');
    process.exit(1);
  }
  console.log('⚠️  SKIP check_dossier_ui — thiếu jsdom');
  process.exit(0);
}

const errors = [];
const results = [];
const ok = (n) => results.push({ ok: true, n });
const bad = (n, why) => results.push({ ok: false, n, why });
const assert = (cond, n, why = '') => (cond ? ok(n) : bad(n, why));

/* ---------------------------------------------------------- server thật */

const port = 8793;
const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dossier-'));
const srv = spawn(process.execPath, ['portal/server.mjs'], {
  cwd: ROOT,
  env: {
    ...process.env,
    PORT: String(port),
    PORTAL_DB: path.join(dbDir, 'p.db'),
    PORTAL_DOSSIER_SEED: '1',
    PORTAL_DOSSIER_PASSCODE: 'khanhle',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const log = [];
srv.stdout.on('data', (d) => log.push(String(d)));
srv.stderr.on('data', (d) => log.push(String(d)));
const cleanup = () => { try { srv.kill('SIGTERM'); } catch { /* ignore */ } };
process.on('exit', cleanup);

const base = `http://127.0.0.1:${port}`;
for (let i = 0; i < 80; i++) {
  try { if ((await fetch(base + '/api/meta')).ok) break; } catch { /* chờ */ }
  await new Promise((r) => setTimeout(r, 150));
}

// Lấy token từ log khởi động (server in ra một lần đúng như thật).
await new Promise((r) => setTimeout(r, 400));
const tokenMatch = log.join('').match(/\/doc\/([A-Za-z0-9_-]+)/);
if (!tokenMatch) {
  console.error('❌ Server không in link dossier. Log:\n' + log.join(''));
  process.exit(1);
}
const token = tokenMatch[1];

/* --------------------------------------------------------------- jsdom */

const vc = new VirtualConsole();
vc.on('jsdomError', (e) => {
  const m = String(e.message);
  if (/Could not load link|module/.test(m)) return;
  errors.push('jsdomError: ' + m);
});
vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));

const html = await (await fetch(`${base}/doc/${token}`)).text();
const dom = new JSDOM(html, { url: `${base}/doc/${token}`, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
const w = dom.window;

// jsdom không chạy <script type="module"> và không có fetch ⇒ cấp thủ công.
const nodeFetch = globalThis.fetch.bind(globalThis);
let cookieJar = '';
w.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  const abs = url.startsWith('http') ? url : base + url;
  const headers = { ...(init.headers || {}) };
  if (cookieJar) headers.cookie = cookieJar;
  const res = await nodeFetch(abs, { ...init, headers });
  const sc = res.headers.get('set-cookie');
  if (sc) cookieJar = sc.split(';')[0];
  const text = await res.text();
  return {
    ok: res.ok, status: res.status,
    headers: { get: (k) => res.headers.get(k) },
    text: async () => text,
    json: async () => JSON.parse(text),
  };
};
w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
w.scrollTo = () => {};

// CSS + JS lấy qua HTTP thật để kiểm luôn MIME và đường dẫn.
const css = await (await fetch(`${base}/assets/dossier.css`)).text();
const style = w.document.createElement('style');
style.textContent = css;
w.document.head.appendChild(style);

const jsRes = await fetch(`${base}/assets/dossier.js`);
const jsCt = jsRes.headers.get('content-type') || '';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dossier-ui-'));
fs.writeFileSync(path.join(tmp, 'dossier.js'), await jsRes.text());

globalThis.document = w.document;
globalThis.window = w;
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
globalThis.fetch = w.fetch;
globalThis.location = w.location;

const $ = (s) => w.document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  await import(pathToFileURL(path.join(tmp, 'dossier.js')).href);
} catch (e) {
  bad('dossier.js nạp được', e.message);
}
for (let i = 0; i < 60 && !$('input[type="password"]'); i++) await wait(80);

/* ------------------------------------------------------------------ test */

assert(/javascript/.test(jsCt), 'dossier.js trả MIME javascript', jsCt);
assert(!!$('input[type="password"]'), 'trang hiện ô nhập mã khi chưa mở');
assert(($('h1')?.textContent || '').includes('White Paper'), 'trang hiện đúng tiêu đề tài liệu', $('h1')?.textContent);
assert((w.document.body.textContent || '').includes('Không thu email'),
  'thông báo nói ĐÚNG sự thật (không thu email)');
assert(!$('iframe'), 'CHƯA có iframe trước khi nhập mã — file chưa được gửi');

// --- mã sai
const input = $('input[type="password"]');
input.value = 'sai-ma-hoan-toan';
$('button').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
for (let i = 0; i < 40 && !($('.msg')?.textContent || '').trim(); i++) await wait(80);
assert(($('.msg')?.textContent || '').match(/không đúng/i) !== null, 'mã sai bị từ chối kèm thông điệp', $('.msg')?.textContent);
assert(!$('iframe'), 'mã sai ⇒ KHÔNG có iframe, file không lộ');

// --- mã đúng
const input2 = $('input[type="password"]');
input2.value = 'khanhle';
$('button').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
for (let i = 0; i < 60 && !$('iframe'); i++) await wait(100);
assert(!!$('iframe'), 'mã đúng ⇒ mở trình xem (có iframe)');

const src = $('iframe')?.getAttribute('src') || '';
assert(/^\/api\/doc\/file\/[A-Za-z0-9_-]+/.test(src), 'iframe trỏ tới endpoint file có view-token', src.slice(0, 46));
assert(src.includes('toolbar=0'), 'iframe ẩn thanh công cụ PDF (giảm nút tải)');
assert(!$('iframe')?.getAttribute('sandbox')?.includes('allow-downloads'), 'sandbox KHÔNG cho tải xuống');

assert(!!$('.wm'), 'có lớp watermark phủ lên tài liệu');
const wmBg = $('.wm')?.style.backgroundImage || '';
assert(wmBg.includes('data:image/svg') || wmBg.includes('url'), 'watermark là ảnh SVG sinh tại chỗ');
assert((w.document.body.textContent || '').includes('WM-'), 'hiện mã phiên (WM-…) trên thanh trên');

// --- file thật qua view-token
// Dùng nodeFetch GỐC: `fetch` toàn cục đã bị thay bằng bản giả cho jsdom.
const fileRes = await nodeFetch(base + src.split('#')[0]);
const buf = Buffer.from(await fileRes.arrayBuffer());
assert(fileRes.status === 200, 'endpoint file trả 200 với view-token hợp lệ', String(fileRes.status));
assert(buf.slice(0, 5).toString() === '%PDF-', 'nội dung là PDF thật');
assert(buf.length > 50_000, `PDF không rỗng (${Math.round(buf.length / 1024)} KB)`);
assert((fileRes.headers.get('cache-control') || '').includes('no-store'), 'file không cho cache');
assert(!(fileRes.headers.get('content-disposition') || '').includes('attachment'), 'không ép tải xuống (cần hiển thị)');

// --- view-token giả
const bogus = await nodeFetch(base + '/api/doc/file/token-gia-mao');
assert(bogus.status === 404, 'view-token giả bị từ chối 404', String(bogus.status));

/* -------------------------------------------------------------- report */

const filtered = errors.filter((e) => !/Not implemented|Could not parse CSS/.test(e));
if (filtered.length) bad('không lỗi runtime', filtered.slice(0, 3).join(' | '));
else ok('không lỗi runtime');

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? '  ✓' : '  ✗'} ${r.n}${r.ok ? '' : `  ← ${r.why}`}`);
console.log(`\n${results.length - failed.length}/${results.length} kiểm tra trang tài liệu đạt`);
if (failed.length) console.log('\nlog server:\n' + log.join('').split('\n').slice(-25).join('\n'));

try { fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(dbDir, { recursive: true, force: true }); } catch { /* ignore */ }
cleanup();
process.exit(failed.length ? 1 : 0);
