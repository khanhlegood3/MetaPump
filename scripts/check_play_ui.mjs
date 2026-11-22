/**
 * KIỂM TRANG CHƠI BẰNG DOM THẬT (jsdom) — không phải "đọc mã rồi tin".
 *
 * CÂU HỎI DUY NHẤT TỆP NÀY TRẢ LỜI
 * --------------------------------
 * "Trang /play/:game có CHẠY không, và khi máy chủ chết thì nó có chết theo
 * không?" Đó là hai câu hay hỏng nhất và không thể trả lời bằng đọc mã.
 *
 * GIỚI HẠN PHẢI NÓI RÕ: jsdom KHÔNG phải trình duyệt thật. Nó không vẽ canvas,
 * không tải iframe khác origin, không chạy CSP. Nó kiểm được: mã nạp được,
 * không ném, gọi đúng route, hiển thị đúng số máy chủ trả về, và fail-open khi
 * máy chủ hỏng. KHÔNG kiểm được: cảm giác chơi, hiển thị, hay iframe Xsolla.
 *
 * Chạy: node scripts/check_play_ui.mjs     (cần `npm i --no-save jsdom`)
 *       PLAY_UI_REQUIRE=1 node …           (CI: thiếu jsdom là ĐỎ, không bỏ qua)
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC = path.join(ROOT, 'portal', 'public');

/*
 * BẪY ĐÃ MẮC: bản đầu viết `let jsdom;` rồi gán `JSDOM` — biến CHƯA khai báo
 * trong module strict mode ⇒ ReferenceError, và `catch` nuốt nó rồi in
 * "Thiếu jsdom". Đã cài jsdom mà script vẫn báo thiếu, và lý do thật bị che.
 * Nay tách hai bước: nạp, rồi LẤY ĐÚNG tên.
 */
let JSDOM;
try {
  ({ JSDOM } = await import('jsdom'));
} catch (err) {
  if (process.env.PLAY_UI_REQUIRE === '1') {
    console.error(`❌ Không nạp được jsdom: ${err.message}`);
    console.error('   CI yêu cầu bước này phải chạy thật: npm i --no-save jsdom');
    process.exit(1);
  }
  console.log('⏭  bỏ qua kiểm DOM (không có jsdom). Đặt PLAY_UI_REQUIRE=1 để bắt buộc.');
  process.exit(0);
}
if (typeof JSDOM !== 'function') {
  console.error('❌ jsdom nạp được nhưng không có JSDOM — phiên bản không khớp.');
  process.exit(1);
}

let pass = 0;
const fails = [];
const assert = (cond, msg, detail) => {
  if (cond) { pass += 1; return; }
  fails.push(detail ? `${msg} — ${detail}` : msg);
};

/* ------------------------------------------------------------------ đồ nền */

/**
 * `fetch` giả ghi lại mọi lời gọi. `mode` cho phép giả lập máy chủ chết — đó là
 * phép kiểm quan trọng nhất: SDK phải FAIL-OPEN.
 */
function makeFetch({ mode = 'ok', minutes = 0 } = {}) {
  const calls = [];
  const impl = async (url, init = {}) => {
    const u = String(url);
    calls.push({ url: u, method: init.method || 'GET', body: init.body });
    if (mode === 'down') throw new TypeError('network down');
    const json = (status, body) => ({
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
      text: async () => JSON.stringify(body),
    });
    if (u === '/api/play/session') {
      return json(200, {
        session_id: 'ps_x', verified: true, max_minutes_per_day: 240,
        max_minutes_per_run: 60, xp_per_minute: 1,
      });
    }
    if (u === '/api/play/me') {
      return json(200, {
        verified: true, total_minutes: minutes, xp: minutes, frame: 1,
        thresholds: [{ frame: 1, xp: 0 }, { frame: 2, xp: 5 }, { frame: 3, xp: 15 }],
      });
    }
    if (u === '/api/play/heartbeat') {
      return json(200, {
        minutes: 1, capped: false, reason: null,
        total_minutes: minutes + 1, xp: minutes + 1, frame: 1,
      });
    }
    if (u === '/api/play/close') return json(200, { closed: true });
    if (u === '/api/play/sdk') {
      return json(200, {
        version: '0.1.0', poki_subset: ['a', 'b', 'c', 'd', 'e'],
        not_claimed: ['không hiển thị quảng cáo nào', 'chưa qua Poki Inspector', 'phần thưởng là phút'],
      });
    }
    if (u === '/api/play/xsolla') {
      return json(200, {
        enabled: false, reason: 'no_merchant_id',
        message: 'Thiếu XSOLLA_MERCHANT_ID.',
        blocker: 'REQ-M5-009 (Must): giai đoạn 1 không cho mua bằng thẻ/fiat.',
        catalog: [],
      });
    }
    return json(404, { error: 'not_found' });
  };
  impl.calls = calls;
  return impl;
}

/** Dựng trang chơi từ đúng tệp HTML sẽ được phục vụ, thay state bơm bằng máy chủ. */
function buildPage({ fetchImpl, boot = {} }) {
  const html = fs.readFileSync(path.join(PUBLIC, 'play.html'), 'utf8')
    .split('{{BOOT}}').join(JSON.stringify({
      gameId: 'neon_drift', name: 'Neon Drift', src: '/assets/games/dino-race.html',
      thresholds: [{ frame: 1, xp: 0 }, { frame: 2, xp: 5 }, { frame: 3, xp: 15 }],
      ...boot,
    }));

  const dom = new JSDOM(html, { url: 'https://game9k.vercel.app/play/neon_drift', runScripts: 'outside-only' });
  const { window } = dom;

  // iframe là `about:blank` trong jsdom; ta chỉ cần `postMessage` không ném.
  window.fetch = fetchImpl;
  window.alert = () => {};
  window.open = () => null;

  return { dom, window };
}

/**
 * Nạp SDK và keo dán vào window. Không dùng `import()` của Node vì hai tệp này
 * là ES module trình duyệt (import URL tuyệt đối).
 *
 * CÁCH LÀM: đọc tệp, bỏ dòng `import … from` (đã bơm SDK vào window trước), rồi
 * chạy trong ngữ cảnh window. Đây là mô phỏng gần nhất với việc trình duyệt
 * nạp hai module.
 */
function loadModules(window) {
  const sdkSrc = fs.readFileSync(path.join(PUBLIC, 'play-sdk.js'), 'utf8')
    .replace(/^export (const|function|async function) /gm, '$1 ')
    .replace(/^export \{.*$/gm, '');
  const glueSrc = fs.readFileSync(path.join(PUBLIC, 'play.js'), 'utf8')
    // Đường dẫn đã đổi sang `/assets/…` (bắt buộc, xem play.html). Bản đầu tôi
    // hard-code `/play-sdk.js` nên dòng import cũ không bị bỏ và jsdom ném
    // "Cannot use import statement outside a module". Nay khớp MỌI dòng import.
    .replace(/^import \* as sdk from '[^']*';$/m, '');

  // SDK dùng `export`; ta bọc thành IIFE trả về đối tượng công khai.
  /*
   * BẪY ĐÃ MẮC: `setInterval` của jsdom thuộc window JSDOM. Không dọn thì tiến
   * trình Node KHÔNG thoát — script treo tới khi hết timeout dù mọi phép kiểm
   * đã xong. Vì vậy ta bọc `setInterval` để giữ lại id và dọn ở cuối mỗi khối.
   */
  window.eval(`globalThis.__timers = [];
    const __si = globalThis.setInterval.bind(globalThis);
    globalThis.setInterval = (fn, ms) => { const id = __si(fn, ms); globalThis.__timers.push(id); return id; };`);

  window.eval(`${sdkSrc}
    ;globalThis.__sdk = {
      state, init, start, stop, flush, close, onChange, wireVisibility, timers: globalThis.__timers,
    };`);
  window.eval(`(function(){ const sdk = globalThis.__sdk;
    ${glueSrc}
  })();`);
  return window.__sdk;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Đóng trang và DỌN interval — nếu không, Node không thoát được. */
function closePage(window) {
  for (const id of (window.__timers || [])) { try { window.clearInterval(id); } catch { /* đã dọn */ } }
  window.__timers.length = 0;
  window.close();
}

/* ------------------------------------------------------------------ phép kiểm */

console.log('▶ kiểm trang chơi bằng DOM thật (jsdom)\n');

/* 1. Trang dựng được, state của máy chủ hiện đúng. */
{
  const fetchImpl = makeFetch({ minutes: 7 });
  const { window } = buildPage({ fetchImpl });
  const sdk = loadModules(window);
  await sdk.init();
  await wait(50);

  assert(window.document.getElementById('play-title').textContent === 'Neon Drift',
    'tiêu đề trang phải lấy từ state của máy chủ');
  assert(window.document.getElementById('play-minutes').textContent === '7',
    'số phút phải là số MÁY CHỦ trả về, không phải số client tự đếm',
    window.document.getElementById('play-minutes').textContent);
  assert(window.document.getElementById('play-xp').textContent.includes('7 XP'),
    'dòng XP phải khớp tổng phút');

  // Bắt tay nonce: iframe gửi `race:ready` với nonce sai ⇒ KHÔNG được chạy.
  const frame = window.document.getElementById('play-frame');
  window.dispatchEvent(new window.MessageEvent('message', {
    data: { type: 'race:ready', nonce: 'sai_nonce' }, source: frame.contentWindow,
  }));
  await wait(20);
  assert(sdk.state.running === false, 'nonce sai KHÔNG được bắt đầu tính giờ');

  /*
   * KIỂM NGUỒN, tách khỏi kiểm nonce.
   *
   * Bản đầu tôi gửi `race:ready` từ nguồn lạ — nhưng nó cũng thiếu nonce, nên
   * bị từ chối vì nonce chứ không phải vì nguồn. Phép kiểm ngược chứng minh:
   * bỏ hẳn kiểm `ev.source` mà test vẫn xanh. Nay dùng `game9k:run-start` —
   * sự kiện KHÔNG có nonce, nên chỉ còn đúng một hàng rào là kiểm nguồn.
   */
  window.dispatchEvent(new window.MessageEvent('message', {
    data: { type: 'game9k:run-start' }, source: window,
  }));
  await wait(20);
  assert(sdk.state.running === false, 'thông điệp từ nguồn lạ KHÔNG được bật tính giờ');

  // Và từ nguồn ĐÚNG thì phải bật — nếu không, hàng rào trên chỉ là "chặn tất".
  window.dispatchEvent(new window.MessageEvent('message', {
    data: { type: 'game9k:run-start' }, source: frame.contentWindow,
  }));
  await wait(20);
  assert(sdk.state.running === true, 'run-start từ CHÍNH khung game phải bắt đầu tính giờ');

  sdk.stop();
  closePage(window);
}

/* 2. Nhịp tim: gửi DELTA, không gửi tổng. */
{
  const fetchImpl = makeFetch({ minutes: 0 });
  const { window } = buildPage({ fetchImpl });
  const sdk = loadModules(window);
  await sdk.init();
  sdk.start();
  // Tua đồng hồ: đặt pending thay vì chờ 5 giây thật.
  sdk.state.pendingMs = 62000;
  await sdk.flush();
  await wait(30);

  const hook = fetchImpl.calls.find((c) => c.url === '/api/play/heartbeat');
  assert(!!hook, 'phải gửi nhịp tim khi có ≥ 1 giây');
  const body = hook ? JSON.parse(hook.body) : {};
  assert(typeof body.deltaMs === 'number', 'nhịp tim phải gửi deltaMs');
  assert(body.totalMs === undefined && body.minutes === undefined,
    'nhịp tim KHÔNG được gửi "tổng" — máy chủ phải tự cộng');

  sdk.stop();
  closePage(window);
}

/* 3. FAIL-OPEN: máy chủ chết thì game vẫn chạy, và UI nói thật. */
{
  const fetchImpl = makeFetch({ mode: 'down' });
  const { window } = buildPage({ fetchImpl });
  const sdk = loadModules(window);
  await sdk.init();
  await wait(30);

  assert(sdk.state.offline === true, 'máy chủ chết ⇒ state.offline phải true');
  assert(sdk.state.sdkReady === false, 'không mở được phiên ⇒ sdkReady false');

  // Vẫn bấm chơi được, không ném.
  let threw = null;
  let kept = -1;
  try {
    sdk.start();
    sdk.state.pendingMs = 61000;
    await sdk.flush();
    /*
     * ĐO NGAY SAU flush, TRƯỚC stop(). Bản đầu tôi đo sau `stop()`, và phép
     * kiểm ngược đã vạch ra lỗi: `stop()` gọi `tick()` nên luôn để lại vài ms,
     * khiến `pendingMs > 0` đúng kể cả khi SDK đã XOÁ SẠCH thời gian. Test
     * xanh trong khi tính năng hỏng — đúng loại test vô giá trị.
     */
    kept = sdk.state.pendingMs;
    sdk.stop();
  } catch (e) { threw = e; }
  assert(threw === null, 'máy chủ chết KHÔNG được ném ra ngoài', threw && threw.message);
  // Phút chưa gửi được phải được GIỮ LẠI, gần đủ số đã cố gửi — mất mạng không
  // được biến thành mất phút.
  assert(kept >= 60000, 'mất mạng phải giữ lại thời gian chờ gửi (đo được ' + kept + ' ms)');

  closePage(window);
}

/* 4. Trang KHÔNG được chứa script inline (CSP sẽ chặn). */
{
  const html = fs.readFileSync(path.join(PUBLIC, 'play.html'), 'utf8');
  const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
  for (const [, attrs, inner] of scripts) {
    if (/type="application\/json"/.test(attrs)) continue;
    assert(inner.trim() === '', `script không có src nhưng có nội dung: ${attrs.trim()}`);
  }
  // Khớp MỌI đường dẫn có `play.js` — bản đầu hard-code `/play.js` ở gốc và đỏ
  // oan sau khi chuyển sang `/assets/play.js`.
  assert(scripts.some(([, a]) => /src="[^"]*play\.js"/.test(a)), 'phải nạp play.js bằng src');
}

/* 5. Thẻ Xsolla nói LÝ DO khi chưa cấu hình — không ẩn, không nút giả. */
{
  const fetchImpl = makeFetch({ minutes: 0 });
  const { window } = buildPage({ fetchImpl });
  loadModules(window);
  await wait(80);
  const body = window.document.getElementById('xsolla-body').textContent;
  assert(body.includes('XSOLLA_MERCHANT_ID'), 'phải nói thiếu biến nào', body.slice(0, 80));
  assert(body.includes('REQ-M5-009'), 'phải nhắc yêu cầu đang chặn fiat');
  assert(window.document.querySelectorAll('#xsolla-body .play-btn').length === 0,
    'chưa cấu hình thì KHÔNG được hiện nút mua');
  closePage(window);
}

/* ------------------------------------------------------------------ báo cáo */

const total = pass + fails.length;
console.log(`${pass}/${total} phép kiểm trang chơi`);
if (fails.length) {
  for (const f of fails) console.log(`  ✗ ${f}`);
  process.exit(1);
}
console.log('✅ trang chơi chạy được, và hỏng mềm khi máy chủ chết');
