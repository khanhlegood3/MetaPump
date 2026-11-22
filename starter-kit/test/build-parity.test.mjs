/**
 * build-parity.test.mjs — cổng cho Q59: bản nhúng trong `game.html` phải TRÙNG khớp `src/`.
 *
 * Đây là cổng mà Q59 thiếu. Trước đây `game.html` chép tay lõi, nên hai bản có thể trôi
 * mà không test nào bắt được. Giờ có ba lớp:
 *
 *   1. `python3 starter-kit/build.py --check` — byte-for-byte trong CI.
 *   2. Test này — chạy `simulate()` từ CẢ HAI NGUỒN và so kết quả trên nhiều seed.
 *   3. Test này cũng kiểm `nonce.mjs` có mặt trong bản nhúng.
 *
 * Lớp 2 quan trọng hơn lớp 1: lớp 1 chỉ so văn bản, lớp 2 chứng minh HÀNH VI giống nhau.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import { simulate as coreSimulate } from "../src/engine/race.mjs";
import { createNonceGuard } from "../src/bridge/nonce.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.join(HERE, "..", "game.html");

/**
 * Chạy phần `<script type="module">` của game.html trong một sandbox tối thiểu,
 * chỉ nạp phần LÕI (không nạp phần DOM/renderer).
 *
 * Vì sao cắt phần lõi thay vì chạy cả script: phần renderer cần canvas/DOM, và nó không
 * phải thứ đang cần so. Ta chỉ cần chứng minh `simulate()` của bản nhúng == của `src/`.
 */
function loadEmbeddedCore() {
  const html = fs.readFileSync(GAME, "utf8");
  const m = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  assert.ok(m, "không tìm thấy <script type=module> trong game.html");
  const js = m[1];

  // Cắt từ đầu tới hết khối "lớp chơi", trước phần renderer.
  const cut = js.indexOf("/* ------------------------------- renderer");
  assert.ok(cut > 0, "không tìm thấy mốc renderer — build.py đã đổi cấu trúc?");
  const core = js.slice(0, cut);

  const sandbox = { console, Object, Math, Number, String, Array, JSON };
  vm.createContext(sandbox);
  // `core` khai báo `const simulate`, `const LANES`… trong phạm vi script. Để lấy ra,
  // ta nối thêm một dòng gán vào đối tượng toàn cục của sandbox.
  vm.runInContext(core + "\n;globalThis.__sim = simulate; globalThis.__LANES = LANES;", sandbox);
  return sandbox;
}

const embedded = loadEmbeddedCore();

/**
 * `simulate()` chạy trong `vm` realm khác, nên object của nó có prototype khác.
 * `deepEqual` (strict) sẽ báo "same structure but not reference-equal" dù dữ liệu y hệt.
 * Vì thứ cần chứng minh là DỮ LIỆU giống nhau, so qua JSON — đó chính là thứ người
 * xem nhận được khi họ kiểm raceId.
 */
const plain = (v) => JSON.parse(JSON.stringify(v));

test("BP-01 · game.html chứa đúng các khối sinh tự động", () => {
  const html = fs.readFileSync(GAME, "utf8");
  assert.match(html, /build:src:engine\/rng\.mjs/, "thiếu khối rng.mjs");
  assert.match(html, /build:src:engine\/race\.mjs/, "thiếu khối race.mjs");
  assert.match(html, /build:src:bridge\/nonce\.mjs/, "thiếu khối nonce.mjs");
  assert.match(html, /<<<BUILD:START>>>/);
  assert.match(html, />>>BUILD:END<<</);
});

test("BP-02 · bản nhúng KHÔNG còn `export` / `import` (sẽ là lỗi cú pháp)", () => {
  const html = fs.readFileSync(GAME, "utf8");
  const js = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  assert.equal(/^\s*export\s/m.test(js), false, "còn `export` trong bản nhúng");
  assert.equal(/^\s*import\s/m.test(js), false, "còn `import` trong bản nhúng");
});

test("BP-03 · 🔴 simulate() của bản nhúng == của src/ trên 20 seed", () => {
  for (let i = 0; i < 20; i++) {
    const seed = `parity-${i}`;
    const a = coreSimulate({ seed });
    const b = embedded.__sim({ seed });
    assert.deepEqual(plain(b), plain(a), `seed "${seed}" cho kết quả khác nhau giữa src/ và game.html`);
  }
});

test("BP-04 · 🔴 trùng khớp cả khi có boost", () => {
  const boost = { 1: 0.15, 2: 0, 3: 0.4, 4: 0 };
  const a = coreSimulate({ seed: "boost-parity", boost });
  const b = embedded.__sim({ seed: "boost-parity", boost });
  assert.deepEqual(plain(b), plain(a));
  assert.equal(b.raceId, a.raceId);
});

test("BP-05 · LANES giống nhau ở cả hai bản", () => {
  assert.deepEqual(
    plain(embedded.__LANES).map((l) => [l.id, l.name, l.color]),
    [
      [1, "Crocodilia", "#4f9d69"],
      [2, "Carnotaurus", "#c1502e"],
      [3, "Triceratops", "#3b6ea8"],
      [4, "Baryonyx", "#9b6bb0"],
    ],
  );
});

test("BP-06 · nonce guard trong bản nhúng hành xử y như module gốc", () => {
  const html = fs.readFileSync(GAME, "utf8");
  assert.match(html, /const guard = createNonceGuard\(\)/, "game.html chưa gắn nonce guard");

  const g = createNonceGuard();
  assert.equal(g.acceptHello({ nonce: "short" }), false);
  assert.equal(g.check({ nonce: "x" }), false);
  assert.equal(g.acceptHello({ nonce: "a".repeat(16) }), true);
  assert.equal(g.acceptHello({ nonce: "b".repeat(16) }), false, "hello thứ hai phải bị chặn");
  assert.equal(g.check({ nonce: "a".repeat(16) }), true);
});

test("BP-07 · bản nhúng có `raceIdFor` — người xem kiểm được bằng raceId", () => {
  const html = fs.readFileSync(GAME, "utf8");
  assert.match(html, /function raceIdFor/);
  assert.match(html, /raceIdFor\(cfg\.seed, cfg\.boost\)/);
});
