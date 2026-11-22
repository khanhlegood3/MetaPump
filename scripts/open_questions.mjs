#!/usr/bin/env node
/**
 * open_questions.mjs — đọc bảng §11 của PRD, in ra **cái gì còn mở** và **hỏi gì tiếp**.
 *
 * ## Vì sao cần
 *
 * `PRD-game9k.md` §11 có 11 mục chưa đóng, cột `Trạng thái` là văn xuôi tự do. Không ai
 * đọc hết 11 dòng mỗi lần sửa PRD, nên mục `BLOCKING` có thể nằm im hàng tuần mà không ai thấy.
 *
 * Script này **chỉ đọc**. Nó không sửa PRD, không gọi API, không ghi tệp.
 *
 * ## Cách dùng
 *
 *   node scripts/open_questions.mjs                    # bảng tóm tắt + mục chặn
 *   node scripts/open_questions.mjs --ask              # kèm 3 câu hỏi cho mỗi mục chưa đóng
 *   node scripts/open_questions.mjs --ask --only Q-01  # chỉ một mục
 *   node scripts/open_questions.mjs --json             # cho máy đọc
 *   node scripts/open_questions.mjs --check            # exit 1 nếu có mục BLOCKING chưa đóng
 *
 * ## Mã thoát
 *
 * `0` = đọc được (kể cả khi còn mục mở) · `1` = `--check` và có mục chặn cứng
 * · `2` = không đọc được PRD hoặc không tìm thấy bảng
 *
 * Chạy được trong CI: không mạng, không khoá, tất định.
 *
 * @see docs/08-adr/ADR-0030-proactive-co-creator-cho-muc-con-mo.md
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { assumptionsRecord, clarificationsFor, parseOpenQuestions } from "./lib/belief.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PRD = path.join(ROOT, "docs", "01-requirements", "PRD-game9k.md");

const argv = process.argv.slice(2);
const flags = new Set(argv.filter((a) => a.startsWith("--")));
const onlyIdx = argv.indexOf("--only");
const only = onlyIdx >= 0 ? argv[onlyIdx + 1] : null;

if (!fs.existsSync(PRD)) {
  console.error(`❌ không tìm thấy PRD: ${path.relative(ROOT, PRD)}`);
  process.exit(2);
}

const { items, skipped } = parseOpenQuestions(fs.readFileSync(PRD, "utf8"));
if (items.length === 0) {
  console.error("❌ không đọc được bảng §11 (cần cột `ID` và `Trạng thái`)");
  process.exit(2);
}

const rec = assumptionsRecord(items);
const selected = only ? items.filter((i) => i.id === only) : items;

if (only && selected.length === 0) {
  console.error(`❌ không có mục nào id="${only}" trong bảng §11`);
  process.exit(2);
}

/* ── --check: cổng CI ────────────────────────────────────────────────────── */
if (flags.has("--check")) {
  if (rec.blocking.length) {
    console.error(`❌ ${rec.blocking.length} mục BLOCKING chưa đóng: ${rec.blocking.join(", ")}`);
    console.error("   PRD §11: \"bất kỳ mục BLOCKING chưa đóng ⇒ gate P01 không được ký\".");
    process.exit(1);
  }
  console.log("✅ không có mục BLOCKING nào chưa đóng");
  process.exit(0);
}

/* ── --json ─────────────────────────────────────────────────────────────── */
if (flags.has("--json")) {
  console.log(
    JSON.stringify(
      {
        source: "docs/01-requirements/PRD-game9k.md §11",
        skipped,
        counts: rec.counts,
        blocking: rec.blocking,
        canXem: rec.canXem,
        items: selected.map((i) => ({
          id: i.id,
          state: i.state,
          owner: i.owner || null,
          closed: i.state === "dong",
          clarifications: i.state === "dong" ? [] : clarificationsFor(i),
        })),
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

/* ── Bảng người đọc ─────────────────────────────────────────────────────── */
const pad = (s, n) => String(s ?? "—").padEnd(n);
const ICON = {
  blocking: "🔴",
  can_xac_nhan: "🟠",
  gia_dinh: "🟡",
  mo: "⚪",
  dong: "✅",
  khong_ro: "❓",
};

console.log(`\nMục còn mở — docs/01-requirements/PRD-game9k.md §11\n`);
console.log(
  `${pad("id", 7)}${pad("trạng thái", 15)}${pad("owner", 22)}${pad("ảnh hưởng", 12)}mô tả`,
);
console.log("─".repeat(100));
for (const i of selected) {
  const icon = ICON[i.state] || "❓";
  const desc = (i.text || "").slice(0, 46);
  console.log(`${pad(i.id, 7)}${icon} ${pad(i.state, 12)}${pad(i.owner, 22)}${pad(i.impact, 12)}${desc}`);
}

console.log("─".repeat(100));
console.log(
  `Tổng ${items.length} mục · đã đóng ${rec.counts.dong} · còn mở ${items.length - rec.counts.dong}`,
);
console.log(
  `  🔴 BLOCKING (chặn cứng ký): ${rec.blocking.length ? rec.blocking.join(", ") : "không có"}`,
);
if (rec.canXem.length) console.log(`  ❓ không đọc được trạng thái (người phải xem): ${rec.canXem.join(", ")}`);
if (skipped) console.log(`  ⚠️ ${skipped} dòng bị bỏ — parser không khớp số ô`);

/* ── --ask: câu hỏi làm rõ ──────────────────────────────────────────────── */
if (flags.has("--ask")) {
  const open = selected.filter((i) => i.state !== "dong");
  if (open.length === 0) {
    console.log("\n✅ không còn mục nào cần hỏi.");
    process.exit(0);
  }
  console.log("\n" + "═".repeat(100));
  console.log("Câu hỏi tiếp theo (mỗi mục 3 câu, mỗi câu có lựa chọn để không phải viết từ đầu)");
  console.log("═".repeat(100));
  for (const it of open) {
    console.log(`\n${ICON[it.state] || "❓"} ${it.id} — ${(it.text || "").slice(0, 70)}`);
    const qs = clarificationsFor(it);
    qs.forEach((q, n) => {
      console.log(`  ${n + 1}. ${q.question}`);
      for (const o of q.options) console.log(`       ☐ ${o}`);
    });
  }
  console.log(
    [
      "",
      "─".repeat(100),
      "Đây là GỢI Ý câu hỏi, không phải quyết định.",
      "  · Không câu trả lời nào được ghi vào PRD bởi script này.",
      "  · Chỉ người có tên ở cột `Owner` mới được đóng mục.",
      "",
    ].join("\n"),
  );
}

process.exit(0);
