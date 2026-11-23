/**
 * marble-boot.test.mjs — cổng bắt lỗi "game nạp là chết" cho `marble.html`.
 *
 * VÌ SAO CẦN, KHI ĐÃ CÓ `game-boot.test.mjs`
 * Hai game dùng CHUNG khối sinh (`build.py`) nhưng khác renderer và khác lõi. Bài học
 * 2026-11-18 (xem `game-boot.test.mjs` đầu tệp) là: mọi test lõi vẫn xanh trong khi
 * `drawFrame` đọc sai tên trường và script chết ngay lúc nạp — vì không test nào chạy tới
 * phần vẽ. `marble.html` vẽ một thứ hoàn toàn khác (N viên, tra chướng ngại theo tick),
 * nên nó cần cổng riêng, không thể suy ra từ cổng của `game.html`.
 *
 * Bốn điều được khẳng định:
 *   MGB-01  nạp xong không ném lỗi; `window.MARBLE` tồn tại
 *   MGB-02  `state` có frame với ĐÚNG tên trường mà `drawFrame` đọc (`positions`, `tick`)
 *   MGB-03  handshake nonce chạy thật: hello ⇒ `marble:ready`, và sai nonce bị BỎ QUA
 *   MGB-04  `ingest({type:'join'})` thêm viên và giữ bất biến `minRacers`
 *
 * Nằm ở `test/dom/` vì cần `jsdom` (xem ghi chú ở `game-boot.test.mjs`).
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const MARBLE = path.join(HERE, "..", "..", "marble.html");

async function boot(file) {
  const raw = fs.readFileSync(file, "utf8");
  const html = raw.replace('<script type="module">', "<script>");
  assert.notEqual(html, raw, `marble.html không còn <script type="module"> — cập nhật test`);

  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(e.detail?.stack?.split("\n")[0] ?? e.message));

  const dom = new JSDOM(html, {
    runScripts: "dangerously",
    url: "http://localhost/",
    virtualConsole: vc,
    beforeParse(win) {
      win.HTMLCanvasElement.prototype.getContext = function getContext() {
        const noop = () => {};
        return new Proxy({ canvas: this }, {
          get: (t, k) => (k in t ? t[k] : noop),
          set: () => true,
        });
      };
      // Vòng lặp vẽ vô hạn ⇒ tiến trình test không thoát. Tắt giống game-boot.test.mjs.
      win.requestAnimationFrame = () => 0;
      win.cancelAnimationFrame = () => {};
    },
  });
  await new Promise((r) => setTimeout(r, 60));
  return { win: dom.window, dom, errors };
}

const NONCE = "0123456789abcdef0123456789abcdef";

test("MGB-01 · marble.html nạp xong không ném lỗi", async (t) => {
  const { win, dom, errors } = await boot(MARBLE);
  t.after(() => dom.window.close());
  assert.deepEqual(errors, [], `script ném lỗi khi nạp: ${errors.join(" | ")}`);
  assert.ok(win.MARBLE, "không có window.MARBLE — script dừng trước khi gán");
  assert.match(win.MARBLE.state.raceId, /^marble-\d+#\d+:[0-9a-f]{8}$/, "raceId sai dạng");
});

test("MGB-02 · frame có ĐÚNG tên trường mà drawFrame đọc", async (t) => {
  const { win, dom } = await boot(MARBLE);
  t.after(() => dom.window.close());
  const s = win.MARBLE.state;
  assert.ok(Array.isArray(s.frames) && s.frames.length > 0, "mô phỏng không sinh frame");
  assert.deepEqual(Object.keys(s.frames[0]).sort(), ["positions", "tick"],
    "frame phải chỉ có positions+tick — thêm trường là tăng bộ nhớ N×");
  assert.equal(s.frames[0].positions.length, s.racers.length, "số vị trí ≠ số viên");
  // Đây là chỗ crash cũ của game.html: đọc `f.pos` thay vì `f.positions`.
  assert.equal(s.frames[0].pos, undefined, "frame lại có `pos` — drawFrame sẽ đọc nhầm");
  // `obstacles` phải nằm ở racer (không ở frame) như thiết kế.
  assert.ok(Array.isArray(s.racers[0].obstacles), "racer thiếu `obstacles`");
  assert.equal(s.frames[0].slowed, undefined, "frame lại có `slowed` — đã bỏ để tiết kiệm 3×");
});

test("MGB-03 · handshake nonce: hello ⇒ marble:ready, sai nonce bị BỎ QUA", async (t) => {
  const { win, dom } = await boot(MARBLE);
  t.after(() => dom.window.close());
  const seen = [];
  win.addEventListener("message", (ev) => {
    if (ev.data && typeof ev.data.type === "string") seen.push(ev.data);
  });

  // `postMessage` giao BẤT ĐỒNG BỘ — phải nhường một nhịp trước khi kiểm.
  // (Lần viết đầu kiểm ngay sau dispatch nên luôn thấy rỗng; đó là test sai, không phải
  // mã sai. Đã xác nhận bằng tay: marble:ready có phát, chỉ muộn hơn một microtask.)
  const flush = () => new Promise((r) => setTimeout(r, 20));

  // hello đầu tiên ⇒ khoá phiên + phát ready có nonce
  win.dispatchEvent(new win.MessageEvent("message", {
    data: { type: "bridge:hello", nonce: NONCE },
  }));
  await flush();
  const ready = seen.find((d) => d.type === "marble:ready");
  assert.ok(ready, "không phát marble:ready sau hello");
  assert.equal(ready.nonce, NONCE, "ready thiếu nonce ⇒ cha không xác thực được phiên");

  // hello thứ hai bị từ chối (chống chiếm phiên)
  win.dispatchEvent(new win.MessageEvent("message", {
    data: { type: "bridge:hello", nonce: "f".repeat(32) },
  }));
  await flush();
  assert.equal(seen.filter((d) => d.type === "marble:ready").length, 1, "hello thứ hai vẫn được nhận");

  // lệnh SAI nonce ⇒ không đổi roster
  const countBefore = win.MARBLE.state.racers.length;
  win.dispatchEvent(new win.MessageEvent("message", {
    data: { type: "marble:ingest", nonce: "sai", event: { type: "join", user: "ke-xau", id: "x1" } },
  }));
  assert.equal(win.MARBLE.state.racers.length, countBefore, "lệnh sai nonce vẫn được thực thi");

  // lệnh ĐÚNG nonce ⇒ có hiệu lực
  win.dispatchEvent(new win.MessageEvent("message", {
    data: { type: "marble:ingest", nonce: NONCE, event: { type: "join", user: "nguoi-that", id: "ok1" } },
  }));
  assert.equal(win.MARBLE.state.racers.length, countBefore + 1, "lệnh đúng nonce không có hiệu lực");
});

test("MGB-04 · join thêm viên; quá 256 thì từ chối, không ném lỗi", async (t) => {
  const { win, dom, errors } = await boot(MARBLE);
  t.after(() => dom.window.close());

  for (let i = 0; i < 300; i++) {
    win.MARBLE.ingest({ type: "join", user: "u" + i, id: "id" + i });
  }
  assert.ok(win.MARBLE.state.racers.length <= 256, "vượt trần 256 viên");
  assert.deepEqual(errors, [], "tràn phòng làm script ném lỗi");
});

test("MGB-05 · quà KHÔNG đổi kết quả (ràng buộc pháp lý, ADR-0041 §4)", async (t) => {
  const { win, dom } = await boot(MARBLE);
  t.after(() => dom.window.close());
  const before = win.MARBLE.state.raceId;
  win.MARBLE.ingest({ type: "gift", user: "dai-gia", coins: 999, giftId: "crown" });
  assert.equal(win.MARBLE.state.raceId, before,
    "quà làm đổi raceId ⇒ kết quả phụ thuộc input sau khi bắt đầu ⇒ mất tất định ⇒ về G1");
});
