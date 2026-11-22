/**
 * game-boot.test.mjs — cổng bắt lỗi "game nạp là chết".
 *
 * VÌ SAO CỔNG NÀY TỒN TẠI
 * `build-parity.test.mjs` (Q59) so `src/` với khối sinh trong `game.html`, nhưng nó
 * chỉ chạy phần LÕI trong sandbox — không chạy phần vẽ. Ngày 2026-11-18, khi nhúng
 * game vào portal, phát hiện `drawFrame` đọc `f.pos` / `f.surge` trong khi `simulate()`
 * trả `positions` / `surging`: script ném TypeError ngay dòng `setSeed(...)` lúc nạp,
 * nên `wireBridge()` không bao giờ chạy và **handshake nonce im lặng không tồn tại**.
 * Mọi test cũ vẫn xanh vì không test nào chạy tới `drawFrame`.
 *
 * Cổng này chạy TOÀN BỘ `<script type="module">` của `game.html` trong jsdom với
 * canvas giả, rồi khẳng định ba điều:
 *   GB-01  script chạy hết không ném lỗi
 *   GB-02  handshake chạy thật: hello ⇒ locked, và racer:ready phát ra có nonce
 *   GB-03  lệnh không nonce, và hello thứ hai, đều bị TỪ CHỐI
 *
 * GB-03 là phần "phải có thể đỏ": nếu ai bỏ guard, nó đỏ.
 *
 * VÌ SAO NẰM Ở `test/dom/` CHỨ KHÔNG PHẢI `test/`
 * `docs.yml` chạy `node --test "starter-kit/test/*.test.mjs"` mà **cố ý không**
 * `npm install` (các test lõi phải chạy được không cần node_modules). File này cần
 * `jsdom`, nên nó nằm trong thư mục con — glob `*` không đệ quy nên không bị bắt —
 * và được chạy ở `portal.yml`, nơi đã có bước cài jsdom. Nếu để lẫn, CI đỏ vì
 * `ERR_MODULE_NOT_FOUND`, không phải vì game hỏng.
 *
 * LƯU Ý: jsdom không có canvas. Ta cài `getContext` giả bằng `beforeParse` — cài SAU
 * khi tạo DOM thì quá muộn, script đã chạy và ném lỗi trước đó.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const GAME = path.join(HERE, "..", "..", "game.html");

/**
 * Nạp `game.html` vào jsdom và trả về cửa sổ đã chạy xong script.
 *
 * @param {string} file  đường dẫn tới file html
 * @returns {Promise<{win: object, errors: string[], warns: string[]}>}
 */
async function boot(file) {
  const raw = fs.readFileSync(file, "utf8");
  // jsdom không thực thi `type="module"`; đổi sang script thường là cách duy nhất
  // để chạy được nội dung. Nội dung không dùng `import`/`export` nên đổi là an toàn —
  // nếu ai thêm `import` vào game.html, test này sẽ đỏ và đó là tín hiệu ĐÚNG.
  const html = raw.replace('<script type="module">', "<script>");
  assert.notEqual(html, raw, "game.html không còn <script type=\"module\"> — cập nhật test");

  const errors = [];
  const warns = [];
  const logs = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(e.detail?.stack?.split("\n")[0] ?? e.message));
  vc.on("warn", (...a) => warns.push(a.join(" ")));
  vc.on("log", (...a) => logs.push(a.join(" ")));
  vc.on("table", (...a) => logs.push(a.join(" ")));

  const dom = new JSDOM(html, {
    runScripts: "dangerously",
    url: "http://localhost/",
    virtualConsole: vc,
    beforeParse(win) {
      // Canvas giả: mọi phương thức là no-op, mọi thuộc tính ghi được.
      win.HTMLCanvasElement.prototype.getContext = function getContext() {
        const noop = () => {};
        return new Proxy({ canvas: this }, {
          get: (t, k) => (k in t ? t[k] : noop),
          set: () => true,
        });
      };
      // TẮT vòng lặp vẽ. `loop()` trong game gọi `requestAnimationFrame(loop)` vô hạn;
      // để nó chạy thì tiến trình test không bao giờ thoát (đã đo: treo tới timeout).
      // Ta chỉ cần phần NẠP + handshake, không cần nhịp vẽ.
      win.requestAnimationFrame = () => 0;
      win.cancelAnimationFrame = () => {};
    },
  });

  // Một nhịp cho các callback `setTimeout`/microtask mà script đã hẹn trước.
  await new Promise((r) => setTimeout(r, 50));
  return { win: dom.window, dom, errors, warns };
}

/** Nonce hợp lệ: 32 ký tự, trong khoảng MIN..MAX của game. */
const NONCE = "0123456789abcdef0123456789abcdef";

test("GB-01 · game.html nạp xong không ném lỗi", async (t) => {
  const { win, dom, errors } = await boot(GAME);
  t.after(() => dom.window.close());
  assert.deepEqual(errors, [], `script ném lỗi khi nạp: ${errors.join(" | ")}`);
  assert.ok(win.Game9K, "không có window.Game9K — script dừng trước khi gán");
  assert.match(win.Game9K.seed, /^demo-\d+$/, "seed không đúng dạng");
  // `setSeed` phải đã chạy ⇒ mô phỏng có frames với ĐÚNG tên trường mà drawFrame đọc.
  // `state` không phơi ra ngoài; `verify()` chạy lại từ seed hiện tại nên dùng được.
  // Đây chính là chỗ crash cũ: drawFrame đọc `f.pos`/`f.surge` trong khi frame có
  // `positions`/`surging`. Assertion dưới khoá tên trường lại.
  const r = win.Game9K.verify();
  assert.ok(Array.isArray(r.frames) && r.frames.length > 0, "mô phỏng không sinh frame");
  assert.ok(Array.isArray(r.frames[0].positions), "frame thiếu `positions`");
  assert.ok(Array.isArray(r.frames[0].surging), "frame thiếu `surging`");
  assert.equal(r.frames[0].pos, undefined, "frame lại có `pos` — drawFrame sẽ đọc nhầm");
});

test("GB-02 · handshake nonce chạy thật và phát ra race:ready", async (t) => {
  const { win, dom } = await boot(GAME);
  t.after(() => dom.window.close());
  const seen = [];
  win.addEventListener("message", (ev) => {
    if (ev.data && ev.data.type === "race:ready") seen.push(ev.data);
  });

  const guard = win.Game9K.nonceGuard;
  assert.equal(guard.locked, false, "guard đã khoá trước khi có hello");

  win.dispatchEvent(new win.MessageEvent("message", {
    data: { type: "bridge:hello", nonce: NONCE },
    source: win,
  }));
  // `reply()` dùng `postMessage` — bất đồng bộ trong jsdom. Không chờ là thấy 0.
  await new Promise((r) => setTimeout(r, 20));

  assert.equal(guard.locked, true, "hello hợp lệ không khoá được phiên");
  assert.equal(guard.check({ nonce: NONCE }), true, "nonce đúng bị từ chối");
  assert.equal(seen.length, 1, "không phát ra đúng một race:ready");
  assert.equal(seen[0].nonce, NONCE, "race:ready mang nonce sai");
  assert.ok(seen[0].raceId, "race:ready thiếu raceId");
});

test("GB-03 · lệnh trần và hello thứ hai đều bị từ chối", async (t) => {
  const { win, dom, warns } = await boot(GAME);
  t.after(() => dom.window.close());
  const guard = win.Game9K.nonceGuard;

  // Chưa handshake: mọi lệnh phải trượt.
  assert.equal(guard.check({ nonce: NONCE }), false, "check() nhận khi chưa handshake");

  win.dispatchEvent(new win.MessageEvent("message", {
    data: { type: "bridge:hello", nonce: NONCE },
    source: win,
  }));
  assert.equal(guard.locked, true, "hello hợp lệ không khoá được phiên");

  // Đã handshake: lệnh không nonce / nonce sai phải trượt.
  assert.equal(guard.check({}), false, "lệnh không nonce được nhận");
  assert.equal(guard.check({ nonce: "f".repeat(32) }), false, "nonce sai được nhận");

  // Hello thứ hai không được chiếm phiên.
  assert.equal(guard.acceptHello({ nonce: "f".repeat(32) }), false, "hello thứ hai chiếm được phiên");
  assert.equal(guard.check({ nonce: NONCE }), true, "hello thứ hai làm hỏng nonce gốc");

  // Từ chối phải ĐỂ LẠI DẤU VẾT, không im lặng. Gửi một gói sai qua ĐƯỜNG THẬT
  // (listener), rồi chờ — chứ không chỉ gọi guard trực tiếp.
  win.dispatchEvent(new win.MessageEvent("message", {
    data: { type: "nonexistent:cmd" },
    source: win,
  }));
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(warns.some((w) => w.includes("từ chối")), `không có cảnh báo nào khi từ chối; warns=${JSON.stringify(warns)}`);
});
