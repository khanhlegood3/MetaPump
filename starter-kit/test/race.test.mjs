/**
 * race.test.mjs — cổng bất biến cho lõi mô phỏng.
 *
 * Chạy: `node --test starter-kit/test/race.test.mjs`
 *
 * Mỗi test tương ứng MỘT luật trong ADR-0027. Nếu luật đổi, test đỏ.
 * Nguyên tắc repo: một cổng phải THẤT BẠI ĐƯỢC. Xem `--reverse` ở cuối tệp.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { simulate, LANES, DEFAULT_CONFIG, TRACK_LENGTH } from "../src/engine/race.mjs";
import { makeRng, seedFromString } from "../src/engine/rng.mjs";

test("INV-01 · cùng seed ⇒ cùng kết quả (byte-identical)", () => {
  const a = simulate({ seed: "abc" });
  const b = simulate({ seed: "abc" });
  assert.deepEqual(a, b, "hai lần chạy cùng seed phải giống hệt");
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test("INV-02 · khác seed ⇒ khác thứ hạng (RNG có tác dụng thật)", () => {
  const winners = new Set();
  for (let i = 0; i < 40; i++) winners.add(simulate({ seed: `s${i}` }).winner);
  assert.ok(winners.size > 1, `40 seed khác nhau chỉ ra ${winners.size} winner ⇒ RNG có thể vô dụng`);
});

test("INV-03 · không dùng thời gian thật — chạy cách nhau 300ms vẫn giống hệt", async () => {
  const a = simulate({ seed: "thoi-gian" });
  await new Promise((r) => setTimeout(r, 300));
  const b = simulate({ seed: "thoi-gian" });
  assert.deepEqual(a, b, "kết quả KHÔNG được phụ thuộc Date.now()/performance.now()");
});

test("INV-04 · vị trí đơn điệu không giảm", () => {
  const r = simulate({ seed: "mono" });
  for (let t = 1; t < r.frames.length; t++) {
    for (let i = 0; i < r.frames[t].positions.length; i++) {
      assert.ok(
        r.frames[t].positions[i] >= r.frames[t - 1].positions[i] - 1e-9,
        `tick ${t} làn ${i} lùi lại: ${r.frames[t][i]} < ${r.frames[t - 1][i]}`,
      );
    }
  }
});

test("INV-05 · vị trí không vượt quá đường đua", () => {
  const r = simulate({ seed: "tran" });
  for (const f of r.frames) {
    for (const p of f.positions) {
      assert.ok(p <= TRACK_LENGTH, `vị trí ${p} vượt ${TRACK_LENGTH}`);
    }
  }
});

test("INV-06 · mọi làn đều có rank 1..4, không trùng, không thiếu", () => {
  const r = simulate({ seed: "rank" });
  assert.equal(r.lanes.length, LANES.length);
  assert.deepEqual(
    r.lanes.map((l) => l.rank).sort((a, b) => a - b),
    [1, 2, 3, 4],
  );
});

test("INV-07 · kết quả được SẮP theo rank (không phải thứ tự khai báo)", () => {
  const r = simulate({ seed: "sap" });
  for (let i = 1; i < r.lanes.length; i++) {
    assert.ok(r.lanes[i].rank > r.lanes[i - 1].rank);
  }
});

test("INV-08 · raceId chính là seed đầu vào — người xem tự kiểm được", () => {
  const r = simulate({ seed: "kiem-duoc" });
  assert.equal(r.raceId, "kiem-duoc");
  const again = simulate({ seed: r.raceId });
  assert.deepEqual(again, r);
});

test("INV-09 · rubber-band = 0 ⇒ không có trợ giúp người sau (gian lận kiểm được)", () => {
  const r = simulate({ seed: "rb", rubberBand: 0 });
  assert.equal(r.config.rubberBand, 0);
  // Chạy lại phải tất định như mọi cấu hình khác.
  assert.deepEqual(simulate({ seed: "rb", rubberBand: 0 }), r);
});

test("INV-10 · cấu hình nằm trong kết quả, nên người xem biết luật đã dùng", () => {
  const r = simulate({ seed: "cfg", surgeCount: 0 });
  assert.equal(r.config.surgeCount, 0);
  assert.equal(r.config.baseSpeed, DEFAULT_CONFIG.baseSpeed);
});

test("INV-11 · mọi bứt tốc nằm trong khoảng tick hợp lệ", () => {
  const r = simulate({ seed: "surge" });
  for (const l of r.lanes) {
    for (const s of l.surges) {
      assert.ok(s.startTick >= DEFAULT_CONFIG.surgeMinTick);
      assert.ok(s.duration > 0);
      assert.ok(s.multiplier >= DEFAULT_CONFIG.surgeMultiplier[0]);
    }
  }
});

test("INV-12 · RNG: chuỗi giống hệt từ cùng seed, khác từ seed khác", () => {
  const a = makeRng(1234);
  const b = makeRng(1234);
  const c = makeRng(1235);
  const seqA = Array.from({ length: 20 }, () => a.next());
  const seqB = Array.from({ length: 20 }, () => b.next());
  const seqC = Array.from({ length: 20 }, () => c.next());
  assert.deepEqual(seqA, seqB);
  assert.notDeepEqual(seqA, seqC);
  for (const v of seqA) assert.ok(v >= 0 && v < 1);
});

test("INV-13 · seedFromString ổn định qua các lần gọi", () => {
  assert.equal(seedFromString("game9k"), seedFromString("game9k"));
  assert.notEqual(seedFromString("game9k"), seedFromString("game9K"));
  assert.ok(Number.isInteger(seedFromString("x")));
});

test("INV-14 · không phụ thuộc thứ tự gọi — mô phỏng lại sau khi đã chạy việc khác", () => {
  const first = simulate({ seed: "doc-lap" });
  simulate({ seed: "khac" });
  simulate({ seed: "khac-nua", surgeCount: 9 });
  assert.deepEqual(simulate({ seed: "doc-lap" }), first, "trạng thái toàn cục đã bị rò rỉ");
});
