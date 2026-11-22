/**
 * belief.test.mjs — test cho việc biến mục còn mở thành câu hỏi đóng.
 *
 * Chạy offline: `node --test scripts/lib/belief.test.mjs`
 *
 * B-0x  đọc trạng thái — chuỗi lạ KHÔNG được đoán
 * B-1x  đọc bảng §11 thật của PRD
 * B-2x  câu hỏi làm rõ — đúng 3, một chủ đề, có lựa chọn
 * B-3x  bản ghi giả định + luật chặn gate
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  STATES,
  assumptionsRecord,
  blocksGate,
  clarificationsFor,
  needsHumanRead,
  parseOpenQuestions,
  parseState,
} from "./belief.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const PRD = path.join(ROOT, "docs", "01-requirements", "PRD-game9k.md");

/* ---------------------------------------------------------------------- */
/* Đọc trạng thái                                                         */
/* ---------------------------------------------------------------------- */

test("B-01 · đọc được đúng các chuỗi CÓ THẬT trong PRD §11", () => {
  // Bốn chuỗi này lấy nguyên văn từ docs/01-requirements/PRD-game9k.md §11.
  assert.equal(parseState("Mở"), "mo");
  assert.equal(parseState("Cần xác nhận"), "can_xac_nhan");
  assert.equal(parseState("Giả định, kiểm ở Alpha"), "gia_dinh");
  assert.equal(parseState("**BLOCKING**"), "blocking");
  assert.equal(parseState("**BLOCKING cho GA**"), "blocking");
});

test("B-02 · 🔴 chuỗi lạ ⇒ khong_ro, KHÔNG đoán gần đúng", () => {
  for (const weird of ["gần đóng", "sắp xong", "TODO", "", "   ", "n/a", "50%"]) {
    assert.equal(parseState(weird), "khong_ro", `"${weird}" bị đoán thành trạng thái`);
  }
  assert.equal(parseState(undefined), "khong_ro");
  assert.equal(parseState(null), "khong_ro");
  assert.equal(parseState(42), "khong_ro");
});

test("B-03 · không phân biệt hoa thường và khoảng trắng", () => {
  assert.equal(parseState("  MỞ  "), "mo");
  assert.equal(parseState("cần   xác   nhận"), "can_xac_nhan");
});

test("B-04 · mọi giá trị trả về đều nằm trong tập đóng", () => {
  const allowed = new Set([...STATES, "khong_ro"]);
  for (const raw of ["Mở", "bịa", "", "ĐÓNG", "cần legal review"]) {
    assert.ok(allowed.has(parseState(raw)), `parseState("${raw}") ra ngoài tập đóng`);
  }
});

/* ---------------------------------------------------------------------- */
/* Chặn gate                                                              */
/* ---------------------------------------------------------------------- */

test("B-05 · 🔴 CHỈ blocking chặn cứng — khong_ro thì không", () => {
  assert.equal(blocksGate("blocking"), true);
  assert.equal(
    blocksGate("khong_ro"),
    false,
    "PRD §11 chỉ cấm ký khi BLOCKING; ô chữ khó đọc là lỗi parser, không phải án chặn",
  );
});

test("B-05b · nhưng khong_ro VẪN cần người xem", () => {
  assert.equal(needsHumanRead("khong_ro"), true);
  assert.equal(needsHumanRead("blocking"), false, "blocking đã chặn cứng, không cần xếp lại");
  assert.equal(needsHumanRead("mo"), false);
});

test("B-06 · mở / cần xác nhận / giả định KHÔNG chặn cứng", () => {
  // Chúng vẫn là nợ, nhưng PRD §11 chỉ nói BLOCKING thì cấm ký. Không tự nâng mức.
  for (const s of ["mo", "can_xac_nhan", "gia_dinh"]) {
    assert.equal(blocksGate(s), false, `${s} bị nâng thành chặn — PRD §11 không nói vậy`);
  }
});

test("B-07 · đã đóng thì không chặn", () => {
  assert.equal(blocksGate("dong"), false);
});

/* ---------------------------------------------------------------------- */
/* Đọc PRD thật                                                           */
/* ---------------------------------------------------------------------- */

test("B-08 · đọc được §11 của PRD, và không có mục nào bị bỏ qua", () => {
  const md = fs.readFileSync(PRD, "utf8");
  const { items, skipped } = parseOpenQuestions(md);
  assert.ok(items.length >= 11, `chỉ đọc được ${items.length} mục — PRD §11 có 11`);
  assert.equal(skipped, 0, `${skipped} dòng bị bỏ — nghĩa là parser lệch`);
});

test("B-09 · mọi mục đọc được đều có trạng thái NẰM TRONG tập đóng", () => {
  const { items } = parseOpenQuestions(fs.readFileSync(PRD, "utf8"));
  const allowed = new Set([...STATES, "khong_ro"]);
  for (const it of items) {
    assert.ok(allowed.has(it.state), `${it.id} có trạng thái lạ: ${it.state}`);
  }
});

test("B-10 · 🔴 không mục nào của PRD §11 đang 'đóng' — sự thật phải lộ ra", () => {
  // Nếu test này ĐỎ thì tin tốt: ai đó đã đóng mục. Lúc đó sửa test và cập nhật PRD.
  const { items } = parseOpenQuestions(fs.readFileSync(PRD, "utf8"));
  const closed = items.filter((i) => i.state === "dong");
  assert.deepEqual(closed, [], `có mục đã đóng nhưng vẫn nằm trong bảng mở: ${closed.map((c) => c.id)}`);
});

test("B-11 · Q-01 và Q-06 là BLOCKING thật trong PRD", () => {
  const { items } = parseOpenQuestions(fs.readFileSync(PRD, "utf8"));
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  assert.equal(byId["Q-01"].state, "blocking");
  assert.equal(byId["Q-06"].state, "blocking");
});

test("B-12 · parser chịu được markdown rác, không ném lỗi", () => {
  assert.deepEqual(parseOpenQuestions(""), { items: [], skipped: 0 });
  assert.deepEqual(parseOpenQuestions("không có bảng nào").items, []);
  assert.deepEqual(parseOpenQuestions(null).items, []);
  // bảng có header nhưng không có dòng dữ liệu
  assert.deepEqual(parseOpenQuestions("| ID | X | Trạng thái |\n|---|---|---|").items, []);
});

/* ---------------------------------------------------------------------- */
/* Câu hỏi làm rõ                                                         */
/* ---------------------------------------------------------------------- */

test("B-20 · đúng 3 câu, không hơn", () => {
  const qs = clarificationsFor({ id: "Q-05", state: "mo", owner: "Compliance" });
  assert.equal(qs.length, 3);
});

test("B-21 · mọi câu hỏi đều có 2..4 lựa chọn — không có câu mở", () => {
  const qs = clarificationsFor({ id: "Q-03", state: "mo", owner: "Architect" });
  for (const q of qs) {
    assert.ok(Array.isArray(q.options), `${q.slot} thiếu options`);
    assert.ok(q.options.length >= 2 && q.options.length <= 4, `${q.slot} có ${q.options.length} lựa chọn`);
    assert.ok(q.options.every((o) => typeof o === "string" && o.trim()), `${q.slot} có lựa chọn rỗng`);
  }
});

test("B-22 · mỗi câu hỏi nhắc đúng id của mục — không lẫn mục khác", () => {
  const qs = clarificationsFor({ id: "A-03", state: "can_xac_nhan", owner: "Legal" });
  for (const q of qs) {
    assert.equal(q.id, "A-03");
    assert.match(q.question, /A-03/);
  }
});

test("B-23 · không lặp câu đã hỏi — và KHÔNG bịa câu mới để đủ 3", () => {
  const first = clarificationsFor({ id: "Q-07", state: "mo" });
  const second = clarificationsFor({ id: "Q-07", state: "mo" }, first.map((q) => q.question));
  const third = clarificationsFor(
    { id: "Q-07", state: "mo" },
    [...first, ...second].map((q) => q.question),
  );

  const overlap = second.filter((q) => first.some((f) => f.slot === q.slot));
  assert.deepEqual(overlap, [], "hỏi lại slot đã hỏi");
  assert.deepEqual(third, [], "pool đã cạn thì phải trả rỗng, không bịa thêm câu");

  // Tổng pool là 4, nên lần 1 = 3 câu, lần 2 = 1 câu, lần 3 = 0.
  assert.equal(first.length, 3);
  assert.equal(second.length, 1);
});

test("B-24 · owner từ PRD được đưa vào lựa chọn đầu tiên", () => {
  const qs = clarificationsFor({ id: "A-02", state: "mo", owner: "PO + Finance" });
  const owner = qs.find((q) => q.slot === "owner");
  assert.equal(owner.options[0], "PO");
  assert.ok(owner.options.includes("Finance"));
});

test("B-25 · mục không có id ⇒ không sinh câu hỏi, không ném lỗi", () => {
  assert.deepEqual(clarificationsFor(null), []);
  assert.deepEqual(clarificationsFor({}), []);
});

/* ---------------------------------------------------------------------- */
/* Bản ghi giả định                                                       */
/* ---------------------------------------------------------------------- */

test("B-30 · đếm đúng và chỉ liệt kê mục chưa đóng", () => {
  const rec = assumptionsRecord([
    { id: "Q-01", state: "blocking", owner: "Founder" },
    { id: "Q-02", state: "mo", owner: "Founder + Legal" },
    { id: "A-01", state: "gia_dinh" },
    { id: "Q-09", state: "dong" },
  ]);
  assert.equal(rec.counts.blocking, 1);
  assert.equal(rec.counts.mo, 1);
  assert.equal(rec.counts.dong, 1);
  assert.equal(rec.unconfirmed.length, 3, "mục đã đóng không được nằm trong danh sách chưa xác nhận");
  assert.deepEqual(rec.blocking, ["Q-01"]);
});

test("B-31 · trạng thái lạ ⇒ khong_ro, vào canXem, KHÔNG vào blocking", () => {
  const rec = assumptionsRecord([{ id: "X-01", state: "gần xong" }]);
  assert.equal(rec.counts.khong_ro, 1);
  assert.deepEqual(rec.blocking, [], "không được tự nâng lỗi parser thành chặn gate");
  assert.deepEqual(rec.canXem, ["X-01"], "nhưng phải lộ ra để người xem");
  assert.equal(rec.unconfirmed.length, 1, "và không được coi là đã đóng");
});

test("B-32 · tất định — không đọc đồng hồ, không đọc ngẫu nhiên", () => {
  const items = [{ id: "Q-02", state: "mo" }];
  const a = assumptionsRecord(items);
  const b = assumptionsRecord(items);
  assert.deepEqual(a, b);
  assert.equal(a.generated, null, "generated phải do người gọi truyền vào, không tự lấy giờ");
});

test("B-33 · chuỗi dài bị cắt, không làm phình bản ghi", () => {
  const rec = assumptionsRecord([{ id: "Q-02", state: "mo", text: "x".repeat(1000) }]);
  assert.equal(rec.unconfirmed[0].text.length, 200);
});

/* ---------------------------------------------------------------------- */
/* Trên dữ liệu thật của PRD                                              */
/* ---------------------------------------------------------------------- */

test("B-40 · chạy trên PRD thật: đúng 2 mục chặn cứng — Q-01 + Q-06", () => {
  const { items } = parseOpenQuestions(fs.readFileSync(PRD, "utf8"));
  const rec = assumptionsRecord(items);
  assert.deepEqual(rec.blocking.sort(), ["Q-01", "Q-06"]);
  assert.equal(rec.counts.dong, 0);
  assert.deepEqual(rec.canXem, [], "11 mục của PRD đều đọc được — không mục nào khong_ro");
});

test("B-42 · A-03 đọc được nhờ từ đồng nghĩa THẬT của nó", () => {
  // "Cần legal review — rủi ro cao" là chuỗi nguyên văn trong PRD §11.
  const { items } = parseOpenQuestions(fs.readFileSync(PRD, "utf8"));
  const a03 = items.find((i) => i.id === "A-03");
  assert.equal(a03.state, "can_xac_nhan");
});

test("B-41 · sinh được câu hỏi cho MỌI mục chưa đóng của PRD", () => {
  const { items } = parseOpenQuestions(fs.readFileSync(PRD, "utf8"));
  for (const it of items) {
    if (it.state === "dong") continue;
    const qs = clarificationsFor(it);
    assert.equal(qs.length, 3, `${it.id} chỉ sinh ${qs.length} câu hỏi`);
  }
});
