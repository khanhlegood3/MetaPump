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
 *   9. danh bạ studio khớp danh mục và tách khỏi công cụ mô phỏng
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
const SCREENS = ['home','library','game','play','rate','compare','proof','launch','escrow','season','rewards','wallet','studio','studio-tools','dash','trust','auth','dossier','dossierview'];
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

  const studioCards = () => [...doc.querySelectorAll('#studio-directory article')];
  const studioTitles = () => studioCards().map(card => card.querySelector('h3').textContent);
  const catalog = [...doc.querySelectorAll('#rail article')].map(card => [
    card.querySelector('.tile-studio').textContent, card.querySelector('.tile-title').textContent,
    card.querySelector('.tile-version').textContent,
  ].join('|')).sort();
  const directory = studioCards().flatMap(card => [...card.querySelectorAll('.studio-games li')].map(row => [
    card.querySelector('h3').textContent, row.querySelector('strong').textContent,
    row.querySelector('.chip').textContent,
  ].join('|'))).sort();
  const link = doc.querySelector('#studio-directory a');
  const grouped = studioCards().length === 5 && new Set(studioTitles()).size === 5
    && JSON.stringify(directory) === JSON.stringify(catalog)
    && doc.querySelectorAll('#studio-directory a').length === 1
    && link.textContent.includes('Xem phiên bản') && link.closest('li').textContent.includes('Neon Drift');
  const studioSearch = doc.getElementById('studio-search');
  update(studioSearch, 'líNh', 'input');
  const byStudio = studioTitles().join() === 'Linh Games' && studioCards()[0].querySelectorAll('li').length === 2;
  update(studioSearch, 'mecha', 'input');
  const byGame = studioTitles().join() === 'Nova Lab';
  update(studioSearch, 'không có studio này', 'input');
  const noStudio = studioCards().length === 0 && !doc.getElementById('studio-empty').hidden;
  update(studioSearch, '', 'input');
  doc.querySelector('#s-studio [data-go="studio-tools"]').click();
  const draft = doc.getElementById('studio-draft-version');
  const tools = window.location.hash === '#studio-tools' && doc.getElementById('s-studio-tools').contains(draft)
    && draft.labels.length && doc.getElementById('btnSubmitVersion').disabled;
  doc.querySelector('#s-studio-tools [data-go="studio"]').click();
  if (!grouped || !byStudio || !byGame || !noStudio || !tools || window.location.hash !== '#studio') {
    fail('danh bạ studio không khớp danh mục, tìm sai hoặc lẫn với công cụ mô phỏng');
  } else ok('studio: nhóm đúng game và phiên bản, tìm theo studio hoặc game, tách công cụ mô phỏng');

  const libraryNav = doc.querySelector('#nav > a[href="#library"][data-go="library"]');
  const libraryCatalogLink = doc.querySelector('.catalog a[href="#library"][data-go="library"]');
  doc.querySelector('#nav [data-go="home"]').click();
  libraryNav?.click();
  const libraryFromNav = window.location.hash === '#library'
    && libraryNav?.getAttribute('aria-current') === 'page'
    && !doc.querySelector('#moreNav').open;
  doc.querySelector('#nav [data-go="home"]').click();
  libraryCatalogLink?.click();
  if (!libraryFromNav || window.location.hash !== '#library' || doc.activeElement.id !== 'library-title')
    fail('thư viện: không mở được từ thanh điều hướng chính hoặc danh mục');
  else ok('thư viện: mở trực tiếp từ điều hướng chính và danh mục');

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
