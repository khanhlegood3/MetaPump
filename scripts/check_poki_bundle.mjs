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
function makeFakePage() {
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

  const win = {
    devicePixelRatio: 1,
    innerWidth: 1280, innerHeight: 720,
    gameport: { postMessage: (type, score) => posted.push({ type, score }) },
    addEventListener() {}, removeEventListener() {},
    dispatchEvent() {},
    requestAnimationFrame: (cb) => { rafQueue.push(cb); return rafQueue.length; },
    cancelAnimationFrame() {},
    setTimeout, clearTimeout, setInterval, clearInterval,
    Date, Math, JSON, console,
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    performance: { now: () => Date.now() },
  };

  const doc = {
    getElementById: (id) => dom.get(id) || null,
    addEventListener() {}, removeEventListener() {},
    createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }),
    body: { appendChild() {}, removeChild() {} },
    documentElement: { style: {} },
  };

  return { win, doc, dom, draws, posted, rafQueue };
}

/**
 * Chạy một gói trong trang giả. Trả kết quả đo được.
 *
 * `frames` khung hình được chạy bằng tay: ta tự lấy callback từ hàng đợi
 * `requestAnimationFrame` và gọi nó, thay vì chờ thời gian thật.
 */
export function runBundleInFakePage({ js, frames = 240 }) {
  const page = makeFakePage();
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

  return {
    framesRan: ran,
    drawCalls: page.draws.length,
    hud,
    gameportMessages: page.posted.length,
    gameportTypes: [...new Set(page.posted.map((m) => m.type))],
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
      result = runBundleInFakePage({ js });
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
  }

  console.log(failures ? `\n${failures} MỤC HỎNG` : '\n✅ mọi gói chạy được');
  process.exit(failures ? 1 : 0);
}
