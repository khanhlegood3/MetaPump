#!/usr/bin/env node
/**
 * Kiểm giao diện portal thật bằng jsdom + server thật.
 *
 * Không mock DOM tay: chạy đúng `app.js` mà trình duyệt chạy, trên server thật,
 * rồi bấm từng nút và so kết quả. Nếu một nút chết, hàm này fail.
 *
 * Chạy: npm i --no-save jsdom && node scripts/check_portal_ui.mjs
 * CI không có jsdom ⇒ thoát 0 kèm cảnh báo SKIP (giống check_prototype.mjs).
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = await import('jsdom'));
} catch {
  // Trong CI, bỏ qua KHÔNG được coi là đạt: một job "xanh" vì không kiểm gì là
  // kiểu test dối tệ nhất. Đặt PORTAL_UI_REQUIRE=1 để biến thiếu jsdom thành lỗi.
  if (process.env.PORTAL_UI_REQUIRE === '1') {
    console.error('❌ Thiếu jsdom nhưng PORTAL_UI_REQUIRE=1 — không được phép bỏ qua.');
    process.exit(1);
  }
  console.log('⚠️  SKIP check_portal_ui — thiếu jsdom (npm i --no-save jsdom)');
  process.exit(0);
}

const errors = [];
const results = [];
const ok = (name) => results.push({ ok: true, name });
const bad = (name, why) => { results.push({ ok: false, name, why }); };

function assert(cond, name, why = '') {
  if (cond) ok(name); else bad(name, why);
}

/* ---------------------------------------------------------- start server */

const port = 8791;
const srv = spawn(process.execPath, ['portal/server.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(port), PORTAL_DB: ':memory:', PORTAL_GITHUB: 'simulate' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const srvLog = [];
srv.stdout.on('data', (d) => srvLog.push(String(d)));
srv.stderr.on('data', (d) => srvLog.push(String(d)));

const base = `http://127.0.0.1:${port}`;
for (let i = 0; i < 60; i++) {
  try {
    const r = await fetch(base + '/api/meta');
    if (r.ok) break;
  } catch { /* chờ */ }
  await new Promise((r) => setTimeout(r, 150));
}

const cleanup = () => { try { srv.kill('SIGTERM'); } catch { /* ignore */ } };
process.on('exit', cleanup);

/* --------------------------------------------------------------- jsdom */

const vc = new VirtualConsole();
/**
 * Lỗi console đến từ ĐÂU?
 *
 * `VirtualConsole` của jsdom nhận cả lỗi của **iframe con** — không chỉ trang cha.
 * Đo được: dựng một iframe trỏ tới server nhỏ có `notDefined.foo()` thì lỗi đó LỌT
 * vào đây. Trên runner CI (có internet) iframe game ngoài tải được nên
 * `game.js` / `bridge.js` chạy thật; sandbox của agent KHÔNG có egress nên chỉ thấy
 * một dòng "Could not load iframe". **Đó** là lý do bước này xanh ở local mà đỏ ở CI
 * — không phải do thiếu dấu nháy kép, cũng không phải ngẫu nhiên.
 *
 * CÁCH PHÂN BIỆT — đã đo, không đoán:
 *   `e.detail.window` KHÔNG tồn tại (thử rồi: cả lỗi cha lẫn con đều `detail: []`).
 *   Thứ duy nhất phân biệt được là **origin trong stack**: lỗi của iframe con mang
 *   origin của nó (`http://localhost:44333/`), lỗi của portal mang origin portal.
 *
 * Nên: lỗi mà stack trỏ ra NGOÀI origin của portal ⇒ của iframe con ⇒ bỏ qua,
 * nhưng ĐẾM và in ra, để không ai tưởng đã kiểm được nhiều hơn thực tế.
 */
const childFrameErrors = [];
const fromChildFrame = (e) => {
  const txt = String(e?.detail?.stack || e?.stack || e?.message || '');
  // BẪY ĐÃ MẮC: lớp ký tự đầu tiên tôi viết là `[^\s):]+` — loại luôn dấu `:`, nên
  // `http://127.0.0.1:8791/...` bị cắt thành `http://127.0.0.1`, KHÔNG khớp `base`,
  // và MỌI lỗi của portal bị xếp nhầm là "của iframe con" ⇒ cổng mù hoàn toàn.
  // Phải loại `)` và khoảng trắng, nhưng GIỮ `:` (cổng nằm sau nó).
  const urls = txt.match(/https?:\/\/[^\s)]+/g) || [];
  // Không có URL nào ⇒ không kết luận được ⇒ coi là lỗi CỦA PORTAL (an toàn hơn).
  if (!urls.length) return false;
  // Host của portal — so theo host, không theo chuỗi `base`, để `:port` không đánh lừa.
  const selfHost = new URL(base).host;
  return urls.every((u) => {
    try { return new URL(u).host !== selfHost; } catch { return false; }  // không parse được ⇒ của portal
  });
};

vc.on('jsdomError', (e) => {
  if (fromChildFrame(e)) {
    childFrameErrors.push(String(e.message).slice(0, 160));
    return;
  }
  const m = String(e.message);
  // jsdom không thực thi <script type="module"> (module links không được hỗ trợ).
  // Đó là giới hạn của jsdom, không phải lỗi của trang — app.js được nạp thủ công bên dưới.
  if (/Could not load link|module/.test(m)) return;
  errors.push('jsdomError: ' + m);
});
vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));

const html = await (await fetch(base + '/')).text();

const dom = new JSDOM(html, {
  url: base + '/',
  runScripts: 'dangerously',
  resources: 'usable',
  pretendToBeVisual: true,
  virtualConsole: vc,
});

// jsdom không có canvas 2D: cấp stub đủ để renderer không nổ.
const ctxStub = new Proxy({}, {
  get: (t, k) => {
    if (k === 'canvas') return { width: 1280, height: 720 };
    if (k === 'createLinearGradient' || k === 'createRadialGradient') {
      return () => ({ addColorStop() {} });
    }
    if (k === 'measureText') return () => ({ width: 10 });
    return () => {};
  },
  set: () => true,
});
dom.window.HTMLCanvasElement.prototype.getContext = () => ctxStub;

// fetch: jsdom window không có fetch ⇒ chuyển tiếp sang Node fetch kèm cookie.
// Giữ tham chiếu tới fetch GỐC trước khi ghi đè, nếu không sẽ đệ quy vô hạn.
const nodeFetch = globalThis.fetch.bind(globalThis);
let cookieJar = '';
dom.window.fetch = async (input, init = {}) => {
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
dom.window.localStorage.clear();
dom.window.Element.prototype.scrollIntoView = () => {};
dom.window.scrollTo = () => {};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const w = dom.window;
const $ = (s) => w.document.querySelector(s);
const $$ = (s) => [...w.document.querySelectorAll(s)];

/**
 * NẠP app.js THẬT vào jsdom.
 *
 * jsdom không chạy `<script type="module">`, nên nếu chỉ chờ thì mọi kiểm tra
 * dưới đây sẽ "đạt" trên một trang trống — đúng kiểu test dối. Thay vào đó ta
 * lấy CSS và các import qua HTTP thật (để kiểm luôn MIME + đường dẫn), rồi
 * chạy app.js như module trong đúng window của jsdom.
 */
const css = await (await fetch(base + '/assets/app.css')).text();
const style = w.document.createElement('style');
style.textContent = css;
w.document.head.appendChild(style);

/*
 * Chép app.js và MỌI module nó import sang thư mục tạm, rồi chạy ở đó.
 *
 * Danh sách này từng được viết cứng. Khi `app.js` thêm một import
 * (`./work-items.generated.mjs`), bản chép thiếu tệp đó ⇒ `import` ném ⇒
 * `boot()` không chạy ⇒ KPI rỗng ⇒ cả cổng chết ở dòng đầu tiên chứ không nói
 * được điều gì. Viết cứng là sai: cổng phải tự truy theo đúng import mà
 * app.js khai báo, nếu không mỗi lần thêm import là một lần cổng đỏ vì lý do
 * chẳng liên quan tới thứ nó định kiểm.
 */
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portal-ui-'));

/** Tên tệp cần chép, truy theo `from './…'` trong chính các tệp đã chép. */
const moduleFiles = new Set();
const queue = ['app.js'];
while (queue.length) {
  const f = queue.shift();
  if (moduleFiles.has(f)) continue;
  moduleFiles.add(f);
  const res = await fetch(`${base}/assets/${f}`);
  if (!res.ok) throw new Error(`không tải được /assets/${f}: ${res.status}`);
  const ct = res.headers.get('content-type') || '';
  if (!/javascript/.test(ct)) throw new Error(`/assets/${f} trả MIME sai: ${ct}`);
  const src = await res.text();
  // Đường dẫn tương đối trong import, giải theo thư mục của tệp đang xét.
  for (const m of src.matchAll(/(?:from|import)\s+['"](\.{1,2}\/[^'"]+)['"]/g)) {
    queue.push(path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1])));
  }
  fs.mkdirSync(path.join(tmpDir, path.dirname(f)), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, f), src);
}



// app.js viết cho trình duyệt ⇒ cấp các global của jsdom trước khi import.
globalThis.document = w.document;
globalThis.window = w;
// `navigator` trong Node 22 chỉ có getter ⇒ dùng defineProperty.
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
globalThis.localStorage = w.localStorage;
globalThis.fetch = w.fetch;
globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w);
globalThis.cancelAnimationFrame = w.cancelAnimationFrame.bind(w);
globalThis.MouseEvent = w.MouseEvent;
globalThis.Event = w.Event;

try {
  await import(pathToFileURL(path.join(tmpDir, 'app.js')).href);
} catch (e) {
  bad('app.js nạp được', e.message);
}

// boot() gọi API ⇒ chờ KPI xuất hiện
for (let i = 0; i < 120 && !$('#kpi-grid')?.children.length; i++) await wait(100);
if (!$('#kpi-grid')?.children.length) {
  bad('app.js boot xong', 'KPI rỗng sau 12s — xem lỗi console bên dưới');
}

/* ------------------------------------------------------------------ test */

assert($('#mode-chip')?.textContent.includes('mô phỏng'), 'chip chế độ hiển thị "mô phỏng"', $('#mode-chip')?.textContent);
// Chế độ demo (chưa cấu hình OAuth): phải chọn được thành viên.
// Khi OAuth bật thì select bị gỡ — đó là hành vi ĐÚNG, kiểm ở dưới.
if ($('#actor-select')) {
  assert($('#actor-select').options.length >= 5, 'chọn được ≥ 5 thành viên', String($('#actor-select').options.length));
} else {
  ok('select thành viên đã bị gỡ (đang chạy chế độ OAuth)');
}
assert($('#kpi-grid').children.length === 4, 'có 4 thẻ KPI', String($('#kpi-grid').children.length));
assert($('#gate-rail').children.length === 6, 'có 6 ô cổng', String($('#gate-rail').children.length));

const kpiText = $('#kpi-grid').textContent;
assert(/\d/.test(kpiText), 'KPI có số thật (không phải "…")', kpiText.slice(0, 40));
assert(!kpiText.includes('NaN') && !kpiText.includes('undefined'), 'KPI không có NaN/undefined');

// ---------- dải mở đầu: số liệu thật, và nút phải trỏ tới đích CÓ THẬT ------
{
  const stats = ['#hs-adr', '#hs-open', '#hs-q', '#hs-items'].map((sel) => $(sel)?.textContent ?? '');
  assert(stats.every((v) => /^\d+$/.test(v)), 'bốn số của dải mở đầu là số thật', stats.join(' · '));

  // LỖI ĐÃ MẮC: nút "Tài liệu cho nhà đầu tư" từng trỏ `/doc` — đường KHÔNG
  // tồn tại (server chỉ có `/doc/:token`) ⇒ bấm là 404. Mọi cổng đều xanh vì
  // check_assets cố ý bỏ qua `<a href>` (`<a>` là điều hướng, không phải tài
  // nguyên). Nên kiểm ở đây: mỗi anchor trong `.hero-actions` phải trỏ tới
  // một `section.view` có thật trong CHÍNH document này.
  const anchors = $$('.hero-actions a');
  assert(anchors.length >= 2, 'dải mở đầu có nút hành động', String(anchors.length));
  for (const a of anchors) {
    const href = a.getAttribute('href') || '';
    if (href.startsWith('#view-')) {
      assert(!!w.document.getElementById(href.slice(1)),
        `nút "${a.textContent.trim()}" trỏ ${href} có đích thật`);
    } else if (href.startsWith('/') && !href.startsWith('//')) {
      // Đường nội bộ. Phải trả 200 thật — đây chính là chỗ nút `/doc` (không có
      // route) lọt qua mọi cổng trước đó.
      const r = await fetch(base + href);
      assert(r.ok, `nút "${a.textContent.trim()}" trỏ ${href} trả 200`, String(r.status));
    } else {
      assert(false, `nút "${a.textContent.trim()}" trỏ ${href} — phải là #view-…, `
        + 'một đường nội bộ trả 200, hoặc một URL ngoài');
    }
  }

  // Bấm nút "Tài liệu cho nhà đầu tư" phải chuyển được sang tab tài liệu.
  const doss = $('#hero-cta-dossier');
  if (doss) {
    doss.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
    await wait(120);
    assert(!$('#view-dossier')?.hidden, 'bấm nút "Tài liệu cho nhà đầu tư" mở tab tài liệu');
    // trả về tab tổng quan để các kiểm tra sau chạy trên đúng màn hình
    $$('#tabs button').find((b) => b.dataset.view === 'overview')?.click();
    await wait(80);
  }
}

// ---------- menu tài liệu: CHỈ trong trang dự án, không ở playground ----------
{
  const tabs = $$('#tabs button').map((b) => b.dataset.view);
  assert(tabs.includes('dossier'), 'menu có mục "Tài liệu dự án"', tabs.join(','));
  assert($('#view-play').innerHTML.includes('Tài liệu dự án') === false,
    'playground KHÔNG chứa mục tài liệu dự án');

  const btn = $$('#tabs button').find((b) => b.dataset.view === 'dossier');
  btn.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await wait(400);
  assert($('#view-dossier').hidden === false, 'bấm "Tài liệu dự án" mở đúng trang');
  assert($('#dossier-doc-meta').textContent.includes('White Paper'),
    'trang tài liệu hiện thông tin white paper', $('#dossier-doc-meta').textContent.slice(0, 40));
  const warn = $('#view-dossier').textContent;
  assert(/KHÔNG làm được/.test(warn), 'trang tài liệu nói rõ giới hạn (không hứa chặn copy)');
  assert(/chụp màn hình/.test(warn), 'nói rõ không chặn được chụp màn hình — không hứa sai');
  // Trở lại tổng quan để phần kiểm tab bên dưới chạy như cũ.
  $$('#tabs button').find((b) => b.dataset.view === 'overview')
    .dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await wait(150);
}

// ---------- menu thu gọn: trạng thái, Escape và đích của focus ----------
{
  const toggle = $('#portal-menu-toggle');
  const tabs = $('#tabs');
  const board = tabs.querySelector('[data-view="board"]');
  assert(!toggle.hidden && toggle.getAttribute('aria-controls') === tabs.id,
    'nút menu xuất hiện khi JS sẵn sàng và điều khiển đúng vùng điều hướng');
  toggle.click();
  assert(toggle.getAttribute('aria-expanded') === 'true', 'nút menu mở danh sách');
  board.focus();
  board.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert(toggle.getAttribute('aria-expanded') === 'false' && w.document.activeElement === toggle,
    'Escape đóng menu và đưa focus về nút mở');
  toggle.click();
  board.click();
  assert(toggle.getAttribute('aria-expanded') === 'false'
    && $('#portal-current-view').textContent === 'Việc & Bug'
    && tabs.querySelector('[aria-current="page"]') === board,
  'chọn mục đóng menu và cập nhật nhãn cùng aria-current');
  assert($('#portal-intro').hidden && $('#view-board').contains(w.document.activeElement),
    'màn hình việc không bị dải mở đầu che và nhận focus');
  tabs.querySelector('[data-view="overview"]').click();
  assert(!$('#portal-intro').hidden, 'trở lại tổng quan hiển thị dải mở đầu');
}

// ---------- chuyển tab ----------
for (const view of ['board', 'gates', 'play', 'access', 'overview']) {
  const btn = $$('#tabs button').find((b) => b.dataset.view === view);
  btn.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await wait(120);
  const sect = $(`#view-${view}`);
  assert(sect && !sect.hidden, `tab "${view}" mở được`);
}

// ---------- board ----------
$$('#tabs button').find((b) => b.dataset.view === 'board').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await wait(150);
const cards = $$('#board .issue');
assert(cards.length >= 8, 'board vẽ được thẻ issue', String(cards.length));
assert($$('#board .issue[data-kind="ai"]').length >= 1, 'thẻ do AI tạo có đánh dấu riêng');

// lọc theo "chỉ AI tạo"
const fk = $('#f-kind');
fk.value = 'ai';
fk.dispatchEvent(new w.Event('change', { bubbles: true }));
await wait(80);
const aiOnly = $$('#board .issue');
assert(aiOnly.length > 0 && aiOnly.every((c) => c.dataset.kind === 'ai'), 'lọc "chỉ AI tạo" đúng', String(aiOnly.length));
fk.value = '';
fk.dispatchEvent(new w.Event('change', { bubbles: true }));
await wait(80);

// tìm kiếm
// Từ khoá lấy từ DỮ LIỆU ĐANG HIỂN THỊ, không hard-code. Test cũ tìm "watermark"
// và đỏ khi tiêu đề issue đổi sang câu user story thật từ backlog — test đúng
// nhưng bám vào một chuỗi không có trong dữ liệu là test giòn.
const firstCardText = $$('#board .issue')[0].textContent;
const probe = (firstCardText.match(/[a-zA-ZÀ-ỹ]{5,}/g) || [])
  .find((w) => !/^(issue|không|những|trong|được|muốn|người)$/i.test(w)) || firstCardText.trim().split(/\s+/)[0];
assert(Boolean(probe), 'lấy được từ khoá để tìm', String(probe).slice(0, 20));

const fs_ = $('#f-search');
fs_.value = probe;
fs_.dispatchEvent(new w.Event('input', { bubbles: true }));
await wait(80);
assert($$('#board .issue').length >= 1, 'tìm theo chữ ra kết quả', probe);
fs_.value = 'zzz-khong-ton-tai';
fs_.dispatchEvent(new w.Event('input', { bubbles: true }));
await wait(80);
assert($$('#board .issue').length === 0, 'tìm không ra thì board trống (không hiện sai)');
fs_.value = '';
fs_.dispatchEvent(new w.Event('input', { bubbles: true }));
await wait(80);

// ---------- drawer: mở issue ----------
cards[0]?.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
for (let i = 0; i < 40 && !$('#drawer').classList.contains('open'); i++) await wait(60);
assert($('#drawer').classList.contains('open'), 'bấm thẻ mở drawer');
assert($('#drawer-title').textContent.length > 5, 'drawer có tiêu đề thật', $('#drawer-title').textContent);
for (let i = 0; i < 40 && !$('#drawer-body .handoff-block'); i++) await wait(60);
assert(!!$('#drawer-body .handoff-block'), 'drawer hiện gói bàn giao (tên nhánh + lệnh)');
const branchTxt = $('#drawer-body .handoff-block pre')?.textContent || '';
assert(/^(feat|fix|chore|refactor|docs|test|perf|ai)\/[a-z]+-\d+/.test(branchTxt), 'tên nhánh đúng quy ước', branchTxt);

$('#drawer-close').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await wait(120);
assert(!$('#drawer').classList.contains('open'), 'nút ✕ đóng drawer');

// ---------- tạo issue (PO) ----------
const poOpt = [...$('#actor-select').options].find((o) => o.textContent.includes('Project Owner'));
$('#actor-select').value = poOpt.value;
$('#actor-select').dispatchEvent(new w.Event('change', { bubbles: true }));
await wait(400);

const before = $$('#board .issue').length;
$('#btn-new-issue').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await wait(120);
assert(!!$('#ni-title'), 'nút "báo việc" mở form');
$('#ni-title').value = 'Kiểm thử tự động: nút tạo issue từ jsdom';
$('#ni-body').value = 'Tạo trong check_portal_ui.mjs';
$('#ni-acc').value = 'Issue xuất hiện trên board sau khi tạo.';
$('#ni-gate').value = 'P02';
$('#ni-save').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await wait(700);
assert(!$('#drawer').classList.contains('open'), 'lưu xong thì đóng form');
const after = $$('#board .issue').length;
assert(after === before + 1, 'issue mới xuất hiện trên board', `${before} → ${after}`);

// ---------- đổi sang business: không được tạo issue ----------
const bizOpt = [...$('#actor-select').options].find((o) => o.textContent.includes('Business'));
$('#actor-select').value = bizOpt.value;
$('#actor-select').dispatchEvent(new w.Event('change', { bubbles: true }));
await wait(400);
assert($('#btn-new-issue').disabled, 'business bị khoá nút tạo issue');
assert($('#me-avatar').className.includes('avatar'), 'avatar cập nhật theo người');

// ---------- gates ----------
$$('#tabs button').find((b) => b.dataset.view === 'gates').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await wait(200);
assert($$('#gate-list .gate-card').length === 6, 'vẽ 6 cổng');
assert($$('#gate-list .check').length === 25, 'tổng 25 mục checklist (khớp tài liệu)', String($$('#gate-list .check').length));
const head = $('#gate-list .gate-card-head');
head.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await wait(80);
assert(head.parentElement.classList.contains('open'), 'bấm đầu cổng mở danh sách mục');

// business không thấy nút ký (hoặc nút bị disabled)
const signBtn = $$('#gate-list [data-sign]')[0];
assert(!signBtn || signBtn.disabled, 'business không ký được cổng');

// PO: cổng đã đủ mục thì ký được
const poOpt2 = [...$('#actor-select').options].find((o) => o.textContent.includes('Project Owner'));
$('#actor-select').value = poOpt2.value;
$('#actor-select').dispatchEvent(new w.Event('change', { bubbles: true }));
await wait(400);
$$('#tabs button').find((b) => b.dataset.view === 'gates').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await wait(200);
$$('#gate-list .gate-card-head').forEach((h) => {
  if (!h.parentElement.classList.contains('open')) h.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
});
await wait(120);
const signable = $$('#gate-list .sign-block.ready [data-sign]');
assert(signable.length === 0, 'không cổng nào đủ điều kiện ký (dữ liệu thật còn mục đỏ)', String(signable.length));

// ---------- playground ----------
$$('#tabs button').find((b) => b.dataset.view === 'play').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await wait(300);
// 7 = 6 khung + game mẫu của Starter Kit (ADR-0031). Game mẫu KHÔNG `playable`
// vì nó chạy trong iframe riêng, không dùng canvas `#stage`.
assert($$('#game-list .game-item').length === 8, 'playground liệt kê 8 game (6 khung + nội bộ + ngoài)');
assert($$('#game-list .game-item.playable').length === 1, 'đúng 1 game chơi được (Neon Drift)');
assert($$('#game-list .open-frame').length === 2, 'đúng 2 game mở qua iframe (nội bộ + ngoài)');
assert($$('#game-list .open-frame[data-ext="1"]').length === 1, 'đúng 1 game ngoài');
// Nhãn đếm phải KHỚP danh sách, không phải số chép tay. Nhãn "1 / 6" từng trôi khi
// thêm game thứ 7. Nếu ai để lại số cứng, dòng dưới đỏ.
{
  const runs = $$('#game-list .game-item.playable').length + $$('#game-list .open-frame').length;
  const label = $('#game-count').textContent.trim();
  assert(label === `${runs} / 8 chạy được`, 'nhãn đếm game không khớp danh sách', label);
}

// Trang chơi riêng (ADR-0033). Kiểm thứ kiểm được ở tầng DOM: phần tử là
// <a href> THẬT, không phải nút gọi window.open (bị chặn popup là hỏng im lặng),
// và đường dẫn trỏ tới /play/ của MỘT game có engine.
{
  const links = $$('#game-list a.play-page');
  assert(links.length === 1, 'đúng 1 liên kết "Trang chơi" trong danh mục', String(links.length));
  assert(links[0].getAttribute('href') === '/play/neon_drift',
    'link Trang chơi trỏ sai', links[0].getAttribute('href'));
  // Liên kết phải nằm trong dòng của game có engine — nếu không, nó sẽ dẫn tới 404.
  assert(links[0].closest('.game-item').dataset.game === 'neon_drift',
    'link Trang chơi gắn nhầm game');
}

// Game NGOÀI (ADR-0032): mở drawer, kiểm iframe trỏ đúng origin và phần ghi nguồn
// có mặt. Ta KHÔNG kiểm iframe tải được — trình duyệt không cho trang cha đọc nội
// dung khác origin. Kiểm đúng thứ kiểm được: `src`, `sandbox`, và lời công bố.
{
  const ext = $('#game-list .open-frame[data-ext="1"]');
  ext.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await wait(120);
  const fr = $('#game-frame');
  assert(fr, 'game ngoài không tạo được iframe');
  assert(fr.src.includes('game9k-starter-kit-black.vercel.app'), 'iframe trỏ sai origin', fr.src);
  assert(fr.src.includes('demo=1'), 'iframe thiếu demo=1 ⇒ treo chờ live thật', fr.src);
  // Sandbox KHÔNG được có allow-same-origin: có nó là iframe chạm được cookie portal.
  assert(!(fr.getAttribute('sandbox') || '').includes('allow-same-origin'),
    'sandbox có allow-same-origin ⇒ iframe ngoài chạm được cookie/localStorage của portal');
  const body = $('#drawer-body').textContent;
  assert(/DEMO/.test(body), 'không nói rõ đang chạy demo');
  assert(/LICENSE|Licence/.test(body), 'không ghi trạng thái licence');
  assert(body.includes('Game9K-Starter-Kit'), 'không ghi nguồn repo');
  assert($('#drawer-body a[target="_blank"]'), 'thiếu link mở tab mới để tự kiểm');
  $('#drawer-close').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await wait(80);
}
$('#btn-play').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await wait(400);
assert($('#hud-lives').textContent === '3', 'bắt đầu lại thì đủ 3 mạng', $('#hud-lives').textContent);
assert(/\d+/.test($('#hud-score').textContent), 'HUD hiện điểm số');

// ---------- câu hỏi mở (§11, ADR-0031) ----------
$$('#tabs button').find((b) => b.dataset.view === 'questions').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await wait(500);
assert($('#view-questions').hidden === false, 'tab "Câu hỏi mở" mở được');
const oqItems = $$('#oq-list .gate-card');
assert(oqItems.length === 11, 'hiện đủ 11 mục §11', String(oqItems.length));
// Phần quan trọng nhất: KHÔNG có ô nhập nào. Chỉ đọc là ràng buộc cứng.
assert($$('#view-questions input, #view-questions textarea, #view-questions select').length === 0,
  'tab chỉ đọc nhưng có ô nhập');
assert($$('#view-questions button[type="submit"], #view-questions .save-answer').length === 0,
  'tab chỉ đọc nhưng có nút ghi');
assert($('#oq-list').textContent.includes('Q-01'), 'không thấy Q-01');
assert($('#oq-summary').textContent.length > 0, 'thiếu dòng tổng hợp');

// ---------- access ----------
$$('#tabs button').find((b) => b.dataset.view === 'access').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await wait(200);
const rows = $$('#perm-matrix tbody tr');
assert(rows.length >= 9, 'bảng phân quyền có ≥ 9 hàng', String(rows.length));
const mergeRow = rows.find((r) => r.textContent.includes('Merge'));
const cells = [...mergeRow.querySelectorAll('td.c')];
assert(cells[cells.length - 1].textContent.includes('✓'), 'chỉ cột Owner có ✓ ở hàng Merge');
assert(cells.slice(0, -1).every((c) => !c.textContent.includes('✓')), 'không vai trò nào khác có ✓ ở hàng Merge');

/* -------------------------------------------------------------- report */

if (errors.length) {
  // Ba loại nhiễu của CHÍNH jsdom, không phải lỗi của portal:
  //   • navigation: jsdom không thực thi điều hướng;
  //   • CSS: jsdom không parse hết cú pháp CSS hiện đại;
  //   • "Could not load iframe <url>": jsdom KHÔNG có mạng tới origin ngoài. Game ngoài
  //     (ADR-0032) trỏ sang project Vercel khác nên jsdom chắc chắn báo dòng này.
  //     Nếu lọc rộng hơn (bỏ mọi dòng có "iframe") thì lỗi THẬT về iframe sẽ lọt — nên
  //     chỉ lọc đúng tiền tố này, và chỉ khi URL thuộc origin đã khai.
  // Nhận diện theo Ý NGHĨA, không theo dấu câu. Bản đầu tôi khớp đúng
  // `Could not load iframe: "https://…` — kèm dấu nháy kép. jsdom trên runner CI
  // không có dấu đó, nên cổng ĐỎ ở CI trong khi local XANH: một phụ thuộc vào định
  // dạng thông điệp của thư viện, đúng loại "test dối" cần tránh. Giờ chỉ cần đúng
  // chủ thể (không tải được iframe) + đúng origin đã khai.
  const jsdomIframeNoise = new RegExp(
    String.raw`Could not load iframe.*game9k-starter-kit-black\.vercel\.app`,
  );
  const filtered = errors.filter((e) => !/Not implemented: navigation|Could not parse CSS/.test(e)
    && !jsdomIframeNoise.test(e));
  if (filtered.length) bad('không có lỗi runtime trong console', filtered.slice(0, 4).join(' | '));
  else ok('không có lỗi runtime trong console');
} else ok('không có lỗi runtime trong console');

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? '  ✓' : '  ✗'} ${r.name}${r.ok ? '' : `  ← ${r.why}`}`);
console.log(`\n${results.length - failed.length}/${results.length} kiểm tra UI đạt`);
if (childFrameErrors.length) {
  // MINH BẠCH: nói ra thứ đã bỏ qua. Im lặng bỏ qua là kiểu "test dối" tệ nhất.
  console.log(`ℹ️  bỏ qua ${childFrameErrors.length} lỗi console từ iframe CON (không phải mã portal):`);
  for (const e of childFrameErrors.slice(0, 3)) console.log(`   · ${e}`);
}
if (failed.length) {
  console.log('\nlog server (200 dòng cuối):');
  console.log(srvLog.join('').split('\n').slice(-40).join('\n'));
}
try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* ignore */ }
cleanup();
process.exit(failed.length ? 1 : 0);
