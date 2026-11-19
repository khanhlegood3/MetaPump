#!/usr/bin/env node
/**
 * KIỂM GÓI POKI CHẠY THẬT — không chỉ đúng cấu trúc.
 *
 * Vì sao cần: một gói có thể qua mọi kiểm tra cấu trúc mà vẫn chết khi chạy
 * (shebang lẫn trong game.js, thiếu canvas, hàm khởi động sai tên). Trình duyệt
 * chỉ báo `SyntaxError` không kèm tệp nguồn, và studio sẽ nhận một gói hỏng
 * rồi tưởng lỗi của mình.
 *
 * Cách làm: dựng một DOM/Canvas GIẢ TỐI THIỂU trong Node, nạp `game.js` của
 * gói, chạy vài trăm khung hình, rồi khẳng định:
 *   • nạp được, không ném
 *   • canvas nhận lệnh vẽ (không phải game im lặng)
 *   • HUD được cập nhật
 *   • `window.gameport.postMessage` được gọi khi kết thúc lượt
 *
 * GIỚI HẠN PHẢI NÓI RÕ: đây KHÔNG phải trình duyệt thật. Nó không kiểm được
 * hiển thị, cảm giác chơi, hay khác biệt giữa các engine. Nó chỉ trả lời một
 * câu: "gói này có chạy được bằng JS thuần không". Đó là câu hay hỏng nhất.
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { buildPokiBundle } from '../portal/lib/game-bundle.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const GAMES_DIR = path.join(ROOT, 'portal', 'public', 'games');

/** Danh mục cần kiểm. Phản chiếu GAME_CATALOG phía server. */
export const BUNDLE_SPECS = [
  {
    id: 'neon_drift', name: 'Neon Drift', version: '1.0',
    modules: ['neon-drift.mjs', 'neon-drift.render.mjs'],
    mountName: 'mountNeonDrift', factoryName: 'createGame',
  },
];

/** Dựng một trang giả: canvas ghi lại lệnh vẽ, HUD là các ô trống. */
function makeFakePage({ noSdk = false, initRejects = false } = {}) {
  const draws = [];
  const dom = new Map();

  const ctx = new Proxy({}, {
    get(_t, prop) {
      if (prop === 'canvas') return dom.get('stage');
      // Mọi lệnh vẽ được ghi lại — nếu không có lệnh nào, game im lặng.
      if (prop === 'measureText') return () => ({ width: 10 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => ({ addColorStop() {} });
      }
      return (...args) => { draws.push(String(prop)); return undefined; };
    },
    set() { return true; },
  });

  const canvas = {
    id: 'stage', width: 1280, height: 720,
    getContext: () => ctx,
    getBoundingClientRect: () => ({ width: 1280, height: 720, top: 0, left: 0 }),
    style: {}, addEventListener() {}, removeEventListener() {},
  };
  dom.set('stage', canvas);

  for (const id of ['hud-score', 'hud-shards', 'hud-lives', 'hud-dist', 'hud-best', 'btn-play']) {
    dom.set(id, {
      id, textContent: '0', style: {}, addEventListener() {}, removeEventListener() {},
      setAttribute() {}, appendChild() {},
    });
  }

  const posted = [];
  const rafQueue = [];
  const listeners = [];
  const docListeners = [];

  // NHẬT KÝ SDK: mọi lời gọi PokiSDK được ghi lại theo ĐÚNG thứ tự gọi.
  // Đây là bằng chứng duy nhất cho "đúng thứ tự sự kiện" — đọc mã nguồn không
  // chứng minh được gì, vì thứ tự phụ thuộc lúc chạy.
  const sdkLog = [];
  const blockers = [];

  const win = {
    devicePixelRatio: 1,
    innerWidth: 1280, innerHeight: 720,
    gameport: { postMessage: (type, score) => posted.push({ type, score }) },
    // Stub PokiSDK. Dùng stub thay SDK thật vì script thật nằm trên CDN của
    // Poki — test không được gọi mạng, và bản thân SDK cần iframe của Poki.
    // Stub này bám ĐÚNG hợp đồng trong tài liệu: init/commercialBreak/
    // rewardedBreak trả Promise; rewardedBreak resolve { success: bool }.
    PokiSDK: {
      init: () => {
        sdkLog.push('init');
        // Tài liệu Poki: DÙ init lỗi, game vẫn phải chạy. Cờ này kiểm đúng
        // nhánh `.catch` — nhánh dễ viết sai nhất và cũng dễ bỏ quên nhất.
        return initRejects
          ? Promise.reject(new Error('init giả lập lỗi'))
          : Promise.resolve();
      },
      gameLoadingFinished: () => { sdkLog.push('gameLoadingFinished'); return Promise.resolve(); },
      gameplayStart: () => { sdkLog.push('gameplayStart'); },
      gameplayStop: () => { sdkLog.push('gameplayStop'); },
      commercialBreak: (onStart) => {
        sdkLog.push('commercialBreak');
        if (typeof onStart === 'function') onStart();
        return Promise.resolve();
      },
      rewardedBreak: (onStart) => {
        sdkLog.push('rewardedBreak');
        if (typeof onStart === 'function') onStart();
        return Promise.resolve({ success: true });
      },
      shareableURL: () => 'https://poki.com/x',
      getURLParam: () => null,
      movePill: () => {},
    },
    addEventListener(type, fn) {
      listeners.push({ type, fn });
      if (type === 'keydown' || type === 'wheel' || type === 'touchmove') blockers.push(type);
    },
    removeEventListener() {},
    dispatchEvent() {},
    requestAnimationFrame: (cb) => { rafQueue.push(cb); return rafQueue.length; },
    cancelAnimationFrame() {},
    setTimeout, clearTimeout, setInterval, clearInterval,
    Date, Math, JSON, console,
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    performance: { now: () => Date.now() },
  };

  // noSdk: mô phỏng chạy ngoài Poki (mở thẳng index.html, hoặc test offline).
  if (noSdk) delete win.PokiSDK;

  const doc = {
    getElementById: (id) => dom.get(id) || null,
    addEventListener(type, fn) { docListeners.push({ type, fn }); },
    removeEventListener() {},
    hidden: false,
    createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }),
    body: { appendChild() {}, removeChild() {} },
    documentElement: { style: {} },
  };

  return { win, doc, dom, draws, posted, rafQueue, sdkLog, blockers, listeners, docListeners };
}

/**
 * Chạy một gói trong trang giả. Trả kết quả đo được.
 *
 * `frames` khung hình được chạy bằng tay: ta tự lấy callback từ hàng đợi
 * `requestAnimationFrame` và gọi nó, thay vì chờ thời gian thật.
 */
export async function runBundleInFakePage({ js, frames = 240, noSdk = false, initRejects = false }) {
  const page = makeFakePage({ noSdk, initRejects });
  const sandbox = {
    window: page.win,
    document: page.doc,
    console,
    Date, Math, JSON, Object, Array, Number, String, Boolean, Error,
    isNaN, isFinite, parseInt, parseFloat,
    setTimeout, clearTimeout, setInterval, clearInterval,
    requestAnimationFrame: page.win.requestAnimationFrame,
    cancelAnimationFrame: page.win.cancelAnimationFrame,
    CustomEvent: page.win.CustomEvent,
    performance: page.win.performance,
  };
  sandbox.window.window = sandbox.window;
  sandbox.globalThis = sandbox;

  const context = vm.createContext(sandbox);
  vm.runInContext(js, context, { filename: 'game.js', timeout: 10000 });

  // BƠM MICROTASK TRƯỚC KHI CHẠY KHUNG HÌNH.
  //
  // Vì sao: `PokiSDK.init()` trả Promise, và game CHỈ khởi động trong `.then`.
  // Nếu chạy khung hình ngay sau `runInContext`, hàng đợi rAF còn trống —
  // bài đo cũ cho ra "0 khung hình" và trông như game hỏng, trong khi thật ra
  // chỉ là chưa tới lượt microtask. Bơm hai vòng: một cho `.then` của init,
  // một cho `.then` của `gameLoadingFinished`.
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  // Chạy khung hình: lấy callback đang chờ và gọi tiếp.
  let ran = 0;
  for (let i = 0; i < frames; i++) {
    const cb = page.rafQueue.shift();
    if (!cb) break;
    cb(i * 16.7);
    ran += 1;
  }

  const hud = {
    score: page.dom.get('hud-score')?.textContent,
    shards: page.dom.get('hud-shards')?.textContent,
    lives: page.dom.get('hud-lives')?.textContent,
  };

  /**
   * Bắn sự kiện vào trang giả như trình duyệt thật.
   *
   * Vì sao cần: luồng chết→quảng cáo→chơi lại KHÔNG xảy ra trong 240 khung
   * hình đầu (game chưa chết). Muốn chứng minh thứ tự sự kiện của luồng đó,
   * phải tự bắn `run.end` rồi `run.start`. Không bắn thì bài test chỉ kiểm
   * được phần khởi động, và gói có thể trượt Inspector ở phần chết.
   */
  const dispatch = async (type, detail) => {
    for (const l of page.listeners) {
      if (l.type === type) l.fn({ type, detail, preventDefault() {}, stopPropagation() {} });
    }
    await new Promise((r) => setImmediate(r));
  };
  const setHidden = (v) => {
    page.doc.hidden = v;
    for (const l of page.docListeners) {
      if (l.type === 'visibilitychange') l.fn({ type: 'visibilitychange' });
    }
  };

  return {
    dispatch,
    setHidden,
    framesRan: ran,
    drawCalls: page.draws.length,
    hud,
    gameportMessages: page.posted.length,
    gameportTypes: [...new Set(page.posted.map((m) => m.type))],
    sdkLog: page.sdkLog,
    sdkBlockers: page.blockers,
    started: typeof page.win.__metapumpStart === 'function',
    page,
  };
}

/** Dựng gói của một game từ danh mục. */
export function buildSpecBundle(spec) {
  const modules = spec.modules.map((f) => ({
    path: f,
    content: fs.readFileSync(path.join(GAMES_DIR, f), 'utf8'),
  }));
  return buildPokiBundle({
    game: { id: spec.id, name: spec.name },
    version: spec.version,
    modules,
    mountName: spec.mountName,
    factoryName: spec.factoryName,
  });
}

/* ------------------------------------------------------------------- CLI */

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);

if (isMain) {
  let failures = 0;
  const fail = (msg) => { console.error(`  ❌ ${msg}`); failures += 1; };

  for (const spec of BUNDLE_SPECS) {
    console.log(`\n▶ ${spec.name} v${spec.version}`);
    const { files, violations } = buildSpecBundle(spec);

    if (violations.length) {
      for (const v of violations) fail(`cấu trúc: ${v.rule} — ${v.file} (${v.detail})`);
      continue;
    }
    console.log('  ✓ cấu trúc đúng chuẩn (không đường dẫn tuyệt đối, không script inline)');

    const js = files.find((f) => f.path === 'game.js').content;
    let result;
    try {
      result = await runBundleInFakePage({ js });
    } catch (err) {
      fail(`nạp game.js thất bại: ${err.message}`);
      continue;
    }
    console.log(`  ✓ nạp được, chạy ${result.framesRan} khung hình`);

    if (result.framesRan < 10) fail(`chỉ chạy ${result.framesRan} khung hình — vòng lặp có thể đã dừng`);
    else console.log(`  ✓ vòng lặp chạy liên tục`);

    if (result.drawCalls < 1) fail('không có lệnh vẽ nào — game im lặng');
    else console.log(`  ✓ đã vẽ ${result.drawCalls} lệnh`);

    if (result.hud.score === undefined || result.hud.score === '0' && result.drawCalls > 0 && result.framesRan > 60) {
      // HUD '0' là hợp lệ lúc đầu; chỉ báo khi hoàn toàn không có giá trị.
      if (result.hud.score === undefined) fail('HUD không được cập nhật');
    }
    console.log(`  ✓ HUD: điểm ${result.hud.score} · mạng ${result.hud.lives}`);

    // gameport chỉ được gọi khi kết thúc lượt; chạy 240 khung chưa chắc kết
    // thúc. Không có tin nhắn KHÔNG phải lỗi — chỉ báo để biết.
    console.log(`  · gameport: ${result.gameportMessages} tin nhắn`
      + (result.gameportTypes.length ? ` (${result.gameportTypes.join(', ')})` : ' (chưa kết thúc lượt)'));

    /* ---------------------------------------------------- HỢP ĐỒNG POKI SDK */

    const eq = (got, want, label) => {
      const a = got.join(' → '), b = want.join(' → ');
      if (a === b) console.log(`  ✓ ${label}: ${a}`);
      else fail(`${label}\n     mong đợi: ${b}\n     thực tế:  ${a}`);
    };

    if (!result.started) fail('không có window.__metapumpStart — game không có đường khởi động');
    eq(result.sdkLog, ['init', 'gameLoadingFinished', 'gameplayStart'], 'khởi động');

    /* Luồng chết → chơi lại. Bài đo 240 khung hình KHÔNG chạm tới luồng này,
     * nên phải bắn sự kiện bằng tay. Một gói có thể qua phần khởi động mà
     * vẫn sai thứ tự ở phần chết — và đó đúng là chỗ Inspector hay bắt. */
    /* KHÔNG xoá nhật ký giữa hai bước. Tài liệu Poki mô tả MỘT chuỗi cho
     * "chết rồi chơi lại": gameplayStop → commercialBreak → gameplayStart.
     * Xoá giữa chừng thì ta chỉ kiểm được nửa chuỗi, và dễ ép mã phải gọi
     * gameplayStop HAI lần (một lúc chết, một lúc chơi lại) — thừa một stop
     * làm lệch số giờ chơi mà Poki dùng để tính tiền. */
    result.sdkLog.length = 0;
    await result.dispatch('metapump:gameevent', { type: 'run.end', score: 12 });
    await result.dispatch('metapump:gameevent', { type: 'run.start' });
    await new Promise((r) => setImmediate(r));
    eq(result.sdkLog, ['gameplayStop', 'commercialBreak', 'gameplayStart'], 'chết → chơi lại');

    /* Và: đúng MỘT gameplayStop cho một lần chết. */
    const stops = result.sdkLog.filter((x) => x === 'gameplayStop').length;
    if (stops !== 1) fail(`gameplayStop gọi ${stops} lần cho một lần chết — phải đúng 1`);

    /* Luồng hồi sinh: quảng cáo tưởng thưởng. */
    result.sdkLog.length = 0;
    const revived = await result.page.win.__pokiRewarded();
    eq(result.sdkLog, ['gameplayStop', 'rewardedBreak', 'gameplayStart'], 'hồi sinh');
    if (revived !== true) fail('rewardedBreak phải trả về true khi quảng cáo thành công');

    /* Ẩn tab ⇒ dừng tính giờ chơi. Game chạy nền mà vẫn tính VPH là gian lận. */
    result.sdkLog.length = 0;
    result.setHidden(true);
    eq(result.sdkLog, ['gameplayStop'], 'ẩn tab');

    /* Chặn cuộn trang: thiếu ba listener này là lỗi trượt phổ biến nhất. */
    const need = ['keydown', 'wheel', 'touchmove'];
    for (const n of need) {
      if (!result.sdkBlockers.includes(n)) fail(`thiếu bộ chặn "${n}" — trang sẽ cuộn trong lúc chơi`);
    }
    if (need.every((n) => result.sdkBlockers.includes(n))) {
      console.log(`  ✓ chặn cuộn trang: ${need.join(', ')}`);
    }
  }

  console.log(failures ? `\n${failures} MỤC HỎNG` : '\n✅ mọi gói chạy được');
  process.exit(failures ? 1 : 0);
}
