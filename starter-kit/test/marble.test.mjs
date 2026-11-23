/**
 * marble.test.mjs — cổng bất biến cho lõi đua bi.
 *
 * Chạy: `node --test starter-kit/test/marble.test.mjs`
 *
 * Mỗi test tương ứng MỘT luật trong ADR-0041. Nếu luật đổi, test đỏ.
 * Nguyên tắc repo: một cổng phải THẤT BẠI ĐƯỢC.
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  simulateMarble,
  normalizeRoster,
  hueFor,
  marbleRaceId,
  rosterHashOf,
  MARBLE_DEFAULT_CONFIG,
  MARBLE_TRACK_LENGTH,
} from "../src/engine/marble.mjs";

/** Roster giả cho test. Không phải người thật. */
const roster = (n, prefix = "u") =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, name: `viewer ${i}` }));

/* --------------------------------------------------------------------------
 * MB · nhóm A — TẤT ĐỊNH (giữ điều kiện pháp lý G2, xem ADR-0027 §1)
 * -------------------------------------------------------------------------- */

test("MB-01 · cùng (seed, roster) ⇒ cùng kết quả, byte-identical", () => {
  const a = simulateMarble({ seed: "abc", roster: roster(16) });
  const b = simulateMarble({ seed: "abc", roster: roster(16) });
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test("MB-02 · thứ tự roster KHÔNG đổi kết quả (host truyền thứ tự bất kỳ)", () => {
  const asc = simulateMarble({ seed: "order", roster: roster(12) });
  const desc = simulateMarble({ seed: "order", roster: roster(12).reverse() });
  assert.equal(asc.raceId, desc.raceId, "raceId phải giống — vân tay băm trên id đã sắp xếp");
  // Thứ hạng (rank theo id) phải giống; mảng racers sắp theo rank nên so trực tiếp được.
  assert.deepEqual(
    asc.racers.map((r) => [r.id, r.rank, r.finishTick]),
    desc.racers.map((r) => [r.id, r.rank, r.finishTick]),
  );
});

test("MB-03 · không dùng thời gian thật — chạy cách nhau 300ms vẫn giống hệt", async () => {
  const a = simulateMarble({ seed: "thoi-gian", roster: roster(8) });
  await new Promise((r) => setTimeout(r, 300));
  const b = simulateMarble({ seed: "thoi-gian", roster: roster(8) });
  assert.deepEqual(a, b);
});

test("MB-04 · không phụ thuộc thứ tự gọi — không rò trạng thái toàn cục", () => {
  const first = simulateMarble({ seed: "doc-lap", roster: roster(8) });
  simulateMarble({ seed: "khac", roster: roster(5) });
  simulateMarble({ seed: "khac-nua", roster: roster(20), obstacleCount: 9 });
  assert.deepEqual(simulateMarble({ seed: "doc-lap", roster: roster(8) }), first);
});

test("MB-05 · khác seed ⇒ phân bố winner khác nhau (RNG có tác dụng thật)", () => {
  const winners = new Set();
  for (let i = 0; i < 40; i++) {
    winners.add(simulateMarble({ seed: `s${i}`, roster: roster(10) }).winner);
  }
  assert.ok(winners.size > 1, `40 seed chỉ ra ${winners.size} winner ⇒ RNG có thể vô dụng`);
});

/* --------------------------------------------------------------------------
 * MB · nhóm B — BẤT BIẾN HÌNH HỌC (INV-04/INV-05 của kit, áp cho N viên)
 * -------------------------------------------------------------------------- */

test("MB-06 · vị trí ĐƠN ĐIỆU KHÔNG GIẢM — chướng ngại không bao giờ đẩy lùi", () => {
  const r = simulateMarble({ seed: "mono", roster: roster(24) });
  for (let t = 1; t < r.frames.length; t++) {
    const prev = r.frames[t - 1], cur = r.frames[t];
    for (let i = 0; i < cur.positions.length; i++) {
      assert.ok(
        cur.positions[i] >= prev.positions[i] - 1e-9,
        `tick ${cur.tick} viên ${i} lùi: ${prev.positions[i]} → ${cur.positions[i]}`,
      );
    }
  }
});

test("MB-07 · vị trí không vượt quá đường đua", () => {
  const r = simulateMarble({ seed: "tran", roster: roster(64) });
  for (const f of r.frames) {
    for (const p of f.positions) {
      assert.ok(p <= MARBLE_TRACK_LENGTH, `${p} vượt ${MARBLE_TRACK_LENGTH}`);
    }
  }
});

test("MB-08 · chướng ngại CHỈ LÀM CHẬM — factor luôn trong (0, 1]", () => {
  const r = simulateMarble({ seed: "obstacle", roster: roster(40) });
  let seen = 0;
  for (const racer of r.racers) {
    for (const ob of racer.obstacles) {
      seen++;
      assert.ok(ob.factor > 0, `factor ${ob.factor} ≤ 0 ⇒ có thể đẩy lùi`);
      assert.ok(ob.factor <= 1, `factor ${ob.factor} > 1 ⇒ chướng ngại thành bàn đạp`);
      assert.ok(ob.duration > 0);
    }
  }
  assert.ok(seen > 0, "không có chướng ngại nào ⇒ test này vô nghĩa");
});

test("MB-09 · config xấu KHÔNG phá bất biến — factor bị kẹp cứng", () => {
  const r = simulateMarble({
    seed: "xau",
    roster: roster(12),
    obstacleSlowFactor: [-5, 9], // vô lý: âm và > 1
  });
  for (const racer of r.racers) {
    for (const ob of racer.obstacles) {
      assert.ok(ob.factor > 0 && ob.factor <= 1, `kẹp thất bại: ${ob.factor}`);
    }
  }
  // Và vị trí vẫn đơn điệu dù config xấu.
  for (let t = 1; t < r.frames.length; t++) {
    for (let i = 0; i < r.frames[t].positions.length; i++) {
      assert.ok(r.frames[t].positions[i] >= r.frames[t - 1].positions[i] - 1e-9);
    }
  }
});

/* --------------------------------------------------------------------------
 * MB · nhóm C — THỨ HẠNG (hoà phải có luật, nếu không kết quả phụ thuộc mảng)
 * -------------------------------------------------------------------------- */

test("MB-10 · rank là 1..N, không trùng, không thiếu", () => {
  const n = 37;
  const r = simulateMarble({ seed: "rank", roster: roster(n) });
  assert.equal(r.racers.length, n);
  assert.deepEqual(
    r.racers.map((x) => x.rank).sort((a, b) => a - b),
    Array.from({ length: n }, (_, i) => i + 1),
  );
});

test("MB-11 · kết quả sắp theo rank, winner là rank 1", () => {
  const r = simulateMarble({ seed: "sap", roster: roster(20) });
  for (let i = 1; i < r.racers.length; i++) {
    assert.ok(r.racers[i].rank > r.racers[i - 1].rank);
  }
  assert.equal(r.winner, r.racers[0].id);
});

test("MB-12 · viên đã về đích luôn xếp trên viên chưa về", () => {
  const r = simulateMarble({ seed: "dich", roster: roster(30), ticks: 900 });
  const finished = r.racers.filter((x) => x.finishTick !== null);
  const notYet = r.racers.filter((x) => x.finishTick === null);
  if (finished.length && notYet.length) {
    assert.ok(
      Math.max(...finished.map((x) => x.rank)) < Math.min(...notYet.map((x) => x.rank)),
      "viên chưa về đích chen vào giữa các viên đã về",
    );
  }
});

/* --------------------------------------------------------------------------
 * MB · nhóm D — CHUẨN HOÁ ROSTER (ranh giới tin cậy: không tin client)
 * -------------------------------------------------------------------------- */

test("MB-13 · bỏ phần tử rỗng, cắt tên 40 ký tự, bỏ trùng id", () => {
  const out = normalizeRoster([
    { id: "a", name: "An" },
    { id: "a", name: "An lần hai" },       // trùng id ⇒ bỏ
    { id: "", name: "không id" },          // thiếu id ⇒ bỏ
    { id: "b", name: "" },                 // thiếu tên ⇒ bỏ
    null,                                  // rác ⇒ bỏ
    { id: "c", name: "x".repeat(200) },    // tên dài ⇒ cắt
    { id: "d", name: "   De   " },         // trim
  ]);
  assert.deepEqual(out.map((r) => r.id), ["a", "c", "d"]);
  assert.equal(out[1].name.length, 40);
  assert.equal(out[2].name, "De");
});

test("MB-14 · hai viewer CÙNG TÊN nhưng khác id là hai viên khác nhau", () => {
  const out = normalizeRoster([
    { id: "1", name: "Minh" },
    { id: "2", name: "Minh" },
  ]);
  assert.equal(out.length, 2);
  assert.equal(out[0].name, out[1].name);
  assert.notEqual(out[0].id, out[1].id);
});

test("MB-15 · cắt còn maxRacers — không nhận roster vô hạn từ client", () => {
  const out = normalizeRoster(roster(1000), 256);
  assert.equal(out.length, 256);
});

test("MB-16 · dưới minRacers ⇒ NÉM LỖI, không im lặng trả cuộc đua rỗng", () => {
  assert.throws(() => simulateMarble({ seed: "it", roster: [{ id: "a", name: "A" }] }), RangeError);
  assert.throws(() => simulateMarble({ seed: "it", roster: [] }), RangeError);
  assert.throws(() => simulateMarble({ seed: "it" }), RangeError);
});

/* --------------------------------------------------------------------------
 * MB · nhóm E — DANH TÍNH CÔNG KHAI (người xem tự kiểm được)
 * -------------------------------------------------------------------------- */

test("MB-17 · raceId gộp roster — đổi một người là đổi id, để không ai tưởng game sai", () => {
  const a = marbleRaceId("seed1", roster(5));
  const b = marbleRaceId("seed1", roster(6));
  const c = marbleRaceId("seed1", roster(5, "khac"));
  assert.notEqual(a, b);
  assert.notEqual(a, c);
  assert.equal(a, marbleRaceId("seed1", roster(5)));
});

test("MB-18 · rosterHash ổn định và không đụng nhau ở ranh giới nối chuỗi", () => {
  // Nếu băm chỉ nối id không phân cách thì ["ab","c"] và ["a","bc"] trùng vân tay.
  const x = rosterHashOf([{ id: "ab" }, { id: "c" }]);
  const y = rosterHashOf([{ id: "a" }, { id: "bc" }]);
  assert.notEqual(x, y, "thiếu dấu phân cách ⇒ hai roster khác nhau cùng vân tay");
  assert.match(x, /^[0-9a-f]{8}$/);
});

test("MB-19 · raceId tự chạy lại được — hàm thuần, không cần trạng thái ngoài", () => {
  const r = simulateMarble({ seed: "kiem-duoc", roster: roster(10) });
  assert.ok(r.raceId.startsWith("kiem-duoc#10:"));
  // Chạy lại bằng đúng seed gốc phải ra cùng raceId.
  assert.equal(simulateMarble({ seed: "kiem-duoc", roster: roster(10) }).raceId, r.raceId);
});

test("MB-20 · hue suy từ id, tất định, và phân biệt được nhiều viên", () => {
  assert.equal(hueFor("viewer-42"), hueFor("viewer-42"));
  assert.ok(hueFor("x") >= 0 && hueFor("x") < 360);
  const hues = new Set(Array.from({ length: 200 }, (_, i) => hueFor(`v${i}`)));
  assert.ok(hues.size > 150, `200 id chỉ ra ${hues.size} hue ⇒ màu chồng nhau nhiều`);
});

/* --------------------------------------------------------------------------
 * MB · nhóm F — NGÂN SÁCH BỘ NHỚ (đánh đổi có khai báo, xem ADR-0041 §6)
 * -------------------------------------------------------------------------- */

test("MB-21 · JSON ở 256 viên nằm dưới 400 KB — bước ghi frame tự co", () => {
  const r = simulateMarble({ seed: "to", roster: roster(256) });
  const bytes = JSON.stringify(r).length;
  assert.ok(bytes < 400 * 1024, `JSON ${Math.round(bytes / 1024)} KB vượt ngân sách 400 KB`);
  // Và bước co thật: ít frame hơn hẳn so với 8 viên.
  const small = simulateMarble({ seed: "to", roster: roster(8) });
  assert.ok(r.frames.length < small.frames.length, "256 viên phải ghi ít frame hơn 8 viên");
});

test("MB-22 · frame CHỈ có vị trí — không lặp surging/slowed vào từng frame", () => {
  const r = simulateMarble({ seed: "gon", roster: roster(16) });
  for (const f of r.frames) {
    assert.deepEqual(Object.keys(f).sort(), ["positions", "tick"]);
  }
  // Nhưng dữ liệu vẫn truy được: mỗi viên có intervals riêng.
  assert.ok(r.racers.every((x) => Array.isArray(x.surges) && Array.isArray(x.obstacles)));
});

test("MB-23 · mọi cuộc đua đều kết thúc trong `ticks` (không treo vòng lặp)", () => {
  const r = simulateMarble({ seed: "ket-thuc", roster: roster(50) });
  assert.ok(r.frames.length > 0);
  assert.ok(r.frames[r.frames.length - 1].tick <= MARBLE_DEFAULT_CONFIG.ticks);
  assert.ok(r.racers.some((x) => x.finishTick !== null), "không viên nào về đích ⇒ config sai");
});

/* --------------------------------------------------------------------------
 * MB · nhóm G — REVERSE-TEST: các cổng trên PHẢI ĐỎ ĐƯỢC
 *
 * Đây là bài học từ ADR-0027 §7: "script xanh ≠ bằng chứng". Nếu ta tiêm một lỗi
 * thật vào bản sao của lõi, ít nhất một test phải đỏ.
 * -------------------------------------------------------------------------- */

test("MB-24 · reverse: đẩy lùi vị trí ⇒ MB-06 phải đỏ", async () => {
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const src = path.resolve(import.meta.dirname, "../src/engine/marble.mjs");
  let code = fs.readFileSync(src, "utf8");

  // Tiêm: cho chướng ngại TRỪ vị trí thay vì nhân tốc độ.
  const before = code;
  code = code.replace("if (step < 0) step = 0;", "if (step < 0) step = 0;\n      if (s.obstacles.some((o) => tick >= o.startTick && tick < o.startTick + o.duration)) s.pos -= 5;");
  assert.notEqual(code, before, "phép tiêm là no-op ⇒ test này vô nghĩa");

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mb-rev-"));
  const dst = path.join(dir, "marble-broken.mjs");
  // copy kèm rng.mjs vì import tương đối
  fs.writeFileSync(path.join(dir, "rng.mjs"), fs.readFileSync(path.resolve(import.meta.dirname, "../src/engine/rng.mjs"), "utf8"));
  fs.writeFileSync(dst, code);

  const broken = await import(dst);
  const r = broken.simulateMarble({ seed: "mono", roster: roster(24) });

  let monotone = true;
  for (let t = 1; t < r.frames.length; t++) {
    for (let i = 0; i < r.frames[t].positions.length; i++) {
      if (r.frames[t].positions[i] < r.frames[t - 1].positions[i] - 1e-9) { monotone = false; break; }
    }
    if (!monotone) break;
  }
  assert.equal(monotone, false, "bản bị tiêm vẫn đơn điệu ⇒ MB-06 không bắt được lỗi thật");

  fs.rmSync(dir, { recursive: true, force: true });
});

test("MB-25 · reverse: bỏ kẹp factor ⇒ MB-08 phải đỏ", async () => {
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const src = path.resolve(import.meta.dirname, "../src/engine/marble.mjs");
  let code = fs.readFileSync(src, "utf8");

  const before = code;
  code = code.replace(
    "const factor = Math.min(1, Math.max(0.2, raw));",
    "const factor = raw;",
  );
  assert.notEqual(code, before, "phép tiêm là no-op ⇒ test này vô nghĩa");

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mb-rev2-"));
  const dst = path.join(dir, "marble-broken.mjs");
  fs.writeFileSync(path.join(dir, "rng.mjs"), fs.readFileSync(path.resolve(import.meta.dirname, "../src/engine/rng.mjs"), "utf8"));
  fs.writeFileSync(dst, code);

  const broken = await import(dst);
  const r = broken.simulateMarble({ seed: "xau", roster: roster(12), obstacleSlowFactor: [-5, 9] });

  let allValid = true;
  for (const racer of r.racers) {
    for (const ob of racer.obstacles) {
      if (!(ob.factor > 0 && ob.factor <= 1)) allValid = false;
    }
  }
  assert.equal(allValid, false, "bản bị tiêm vẫn hợp lệ ⇒ MB-08 không bắt được lỗi thật");

  fs.rmSync(dir, { recursive: true, force: true });
});
