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
 *   7. danh mục tìm, sắp xếp và chỉ liên kết bản có mô phỏng
 *   8. #play nạp game thật và giải phóng iframe khi rời màn hình
 *   9. hồ sơ studio khớp danh mục và tách khỏi thông tin bản nháp
 *  10. thư viện lưu, lọc và xóa trạng thái theo phiên bản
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

const dom = new JSDOM(html, { url: 'https://example.test/', runScripts: 'dangerously', virtualConsole: vc, pretendToBeVisual: true });
const { window } = dom;
const doc = window.document;

// Danh sách màn hình bắt buộc. Thêm màn hình mới ⇒ thêm vào đây (đây là hợp đồng P02).
// dossier/dossierview = SCR-33/35 của module M11 (hồ sơ dự án).
const SCREENS = ['home','library','game','play','rate','compare','proof','launch','escrow','season','rewards','wallet','studio','dash','trust','auth','dossier','dossierview'];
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

  const search = doc.getElementById('catalogSearch');
  const sort = doc.getElementById('catalogSort');
  const names = () => [...doc.querySelectorAll('#rail .tile-title')].map(el => el.textContent);
  const update = (control, value, type) => {
    control.value = value;
    control.dispatchEvent(new window.Event(type, { bubbles: true }));
  };
  const initial = names();
  update(search, 'líNh', 'input');
  const matches = names().join('|') === 'Neon Drift|Tile Zen';
  update(search, 'không tồn tại trong danh mục', 'input');
  const empty = names().length === 0 && !doc.getElementById('catalogEmpty').hidden;
  update(search, '', 'input');
  update(sort, 'score', 'change');
  const scores = [...doc.querySelectorAll('#rail .tile-score')].map(el => Number(el.textContent.trim()));
  const sorted = scores.length === initial.length && scores.every((score, i) => i === 0 || scores[i - 1] >= score);
  const links = [...doc.querySelectorAll('#rail [data-go]')];
  const correctLink = links.length === 1 && links[0].closest('article').querySelector('.tile-title').textContent === 'Neon Drift';
  update(sort, 'featured', 'change');
  if (initial.length !== 6 || !matches || !empty || !sorted || !correctLink) fail('danh mục phiên bản hoạt động sai');
  else ok('danh mục: tìm kiếm không dấu, trạng thái rỗng, sắp xếp và liên kết đúng');

  const launch = doc.querySelector('.hero-actions [data-go="play"]');
  launch.click();
  const iframe = doc.querySelector('#inline-play-mount iframe');
  if (!iframe || iframe.getAttribute('src') !== '/assets/games/neon-drift.html'
      || iframe.getAttribute('sandbox') !== 'allow-scripts') {
    fail('#play phải nạp đúng Neon Drift và giữ sandbox');
  } else {
    let nonce;
    iframe.contentWindow.postMessage = (data) => { nonce = data.nonce; };
    iframe.dispatchEvent(new window.Event('load'));
    const status = doc.getElementById('inline-play-status');
    const send = (type, messageNonce, source = iframe.contentWindow) => window.dispatchEvent(
      new window.MessageEvent('message', { data: {type, nonce: messageNonce}, source }));
    send('game9k:ready', 'sai-nonce');
    send('game9k:ready', nonce, window);
    const ignored = status.textContent === 'Đang nạp game…';
    send('game9k:ready', nonce);
    const ready = status.textContent.includes('sẵn sàng');
    send('game9k:run-start', nonce);
    const racing = status.textContent === 'Đang đua';
    launch.click();
    const retained = iframe === doc.querySelector('#inline-play-mount iframe');
    doc.querySelector('#s-play [data-go="game"]').click();
    const disposed = !doc.querySelector('#inline-play-mount iframe');
    if (!nonce || !ignored || !ready || !racing || !retained || !disposed)
      fail('#play không giữ đúng vòng đời hoặc không kiểm tra nguồn/nonce');
    else ok('#play: iframe thật, xác thực thông điệp và dọn khi thoát');
  }

  const studio = doc.getElementById('studio-name');
  const game = doc.getElementById('studio-game');
  const ver = doc.getElementById('studio-catalog-version');
  const tile = [...doc.querySelectorAll('#rail article')]
    .find((card) => card.querySelector('.tile-title').textContent === game.textContent);
  const draft = doc.getElementById('studio-draft-version');
  if (!tile || !studio.textContent || tile.querySelector('.tile-studio').textContent !== studio.textContent
      || tile.querySelector('.tile-version').textContent !== `v${ver.textContent}`
      || !draft.labels.length || draft.value === ver.textContent
      || !doc.getElementById('btnSubmitVersion').disabled) {
    fail('hồ sơ studio không khớp danh mục hoặc lẫn với bản nháp');
  } else ok('studio: tên, game và phiên bản khớp danh mục; bản nháp có nhãn riêng');

  const storageKey = 'game9k.library.v1';
  const neon = 'neon_drift@1.5.0';
  const changeStatus = (root, value) => update(doc.querySelector(`${root} select[data-library-version="${neon}"]`), value, 'change');
  changeStatus('#rail', 'planned');
  const stored = window.localStorage.getItem(storageKey);
  const restored = new JSDOM(html, {
    url: 'https://example.test/#library', runScripts: 'dangerously', virtualConsole: vc,
    beforeParse(w) {
      w.localStorage.setItem(storageKey, JSON.stringify({ ...JSON.parse(stored), 'neon_drift@0.0.0': 'played', 'tile_zen@1.2.3': 'invalid' }));
    },
  });
  const restoredCards = [...restored.window.document.querySelectorAll('#library-list select')];
  const restoredCurrentOnly = restoredCards.length === 1 && restoredCards[0].value === 'planned';
  restored.window.close();
  doc.querySelector('[data-library-filter="playing"]').click();
  const emptyFilter = !doc.getElementById('library-empty').hidden;
  doc.querySelector('[data-library-filter="planned"]').click();
  changeStatus('#library-list', 'played');
  const moved = !doc.getElementById('library-empty').hidden && JSON.parse(window.localStorage.getItem(storageKey))[neon] === 'played';
  doc.querySelector('[data-library-filter="played"]').click();
  changeStatus('#library-list', '');
  const removed = !Object.hasOwn(JSON.parse(window.localStorage.getItem(storageKey)), neon)
    && doc.querySelector(`#rail select[data-library-version="${neon}"]`).value === '';
  doc.querySelector('[data-library-filter=""]').click();
  if (!restoredCurrentOnly || !emptyFilter || !moved || !removed) fail('thư viện: lưu, khôi phục, lọc hoặc xóa không đúng');
  else ok('thư viện: lưu, khôi phục, lọc và xóa trạng thái theo phiên bản');

  let clicks = 0;
  for (const b of doc.querySelectorAll('button')) {
    if (b.dataset.go) continue;
    try { b.click(); clicks++; } catch (e) { fail(`click "${(b.textContent || '').trim().slice(0, 30)}": ${e.message}`); }
  }
  ok(`${clicks} button click không lỗi`);

  if (errors.length) { failed = true; console.log('\n❌ lỗi runtime:'); errors.slice(0, 10).forEach((e) => console.log('   ' + e)); }
  process.exit(failed ? 1 : 0);
}, 400);
