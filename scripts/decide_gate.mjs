#!/usr/bin/env node
/**
 * decide_gate.mjs — hỏi Decisions API về **một** tệp signoff gate, in ra bảng gợi ý.
 *
 * ## Cách dùng
 *
 *   export GEMINI_API_KEY=...        # từ Google AI Studio, KHÔNG commit
 *   node scripts/decide_gate.mjs docs/gates/P05-signoff.md
 *   node scripts/decide_gate.mjs docs/gates/P05-signoff.md --json
 *   node scripts/decide_gate.mjs docs/gates/P05-signoff.md --dry-run   # in request, không gọi
 *
 * ## Luật cứng của script này
 *
 * 1. **Không chạy trong CI.** Nếu biến `CI` tồn tại ⇒ thoát 2. Lý do: CI không có khoá, và
 *    một gate không được phụ thuộc vào một dịch vụ ngoài để *kiểm* được. Xem ADR-0029 §4.
 * 2. **Không bao giờ tự pass/fail gate.** Nó in gợi ý; người ký quyết.
 * 3. **Không in khoá API**, không đưa khoá vào body.
 * 4. **Không gửi gì ngoài nội dung tệp + bộ câu hỏi cố định.** Không gửi đường dẫn tuyệt đối,
 *    không gửi tên người, không gửi git remote.
 * 5. Mã thoát: `0` = đã in gợi ý (không có nghĩa gate đạt); `2` = không dùng được
 *    (thiếu khoá, đang trong CI, tệp không đọc được); `1` = lỗi API.
 *
 * @see docs/08-adr/ADR-0029-gemini-decisions-api-cho-gate.md
 */

import fs from "node:fs";
import path from "node:path";

import { GATE_QUESTIONS, band, buildRequest, decide, gateHint, readAnswer } from "./lib/decisions.mjs";

const MAX_INPUT_CHARS = 60_000;

function usage() {
  console.error(
    [
      "Dùng: node scripts/decide_gate.mjs <tệp-signoff.md> [--json] [--dry-run]",
      "",
      "Cần biến môi trường GEMINI_API_KEY (trừ khi --dry-run).",
      "Script này KHÔNG chạy trong CI và KHÔNG tự ký gate.",
    ].join("\n"),
  );
}

function fail(code, msg) {
  console.error(msg);
  process.exit(code);
}

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const positional = args.filter((a) => !a.startsWith("--"));

if (positional.length !== 1) {
  usage();
  process.exit(2);
}

const file = positional[0];
if (!fs.existsSync(file)) fail(2, `❌ không tìm thấy tệp: ${file}`);

const base = path.basename(file);
if (!/^P\d{2}-signoff\.md$/.test(base)) {
  fail(2, `❌ chỉ nhận tệp signoff gate (P01..P06-signoff.md), nhận được: ${base}`);
}

// ── Đọc + cắt nội dung ──────────────────────────────────────────────────────
let text = fs.readFileSync(file, "utf8");
let truncated = false;
if (text.length > MAX_INPUT_CHARS) {
  text = text.slice(0, MAX_INPUT_CHARS);
  truncated = true;
}

const { body, errors } = buildRequest({ input: text, questions: GATE_QUESTIONS });
if (errors.length) {
  for (const e of errors) console.error(`❌ ${e.key ? e.key + "." : ""}${e.field}: ${e.msg}`);
  process.exit(2);
}

if (truncated) {
  console.error(`⚠️  Tệp dài hơn ${MAX_INPUT_CHARS} ký tự — đã cắt. Kết quả chỉ nói về phần đầu.`);
}

// ── --dry-run: in request, KHÔNG gọi mạng ──────────────────────────────────
if (flags.has("--dry-run")) {
  const shown = { ...body, input: body.input.slice(0, 400) + (body.input.length > 400 ? "…" : "") };
  console.log(JSON.stringify(shown, null, 2));
  console.log(`\n(input đầy đủ: ${body.input.length} ký tự)`);
  process.exit(0);
}

// ── Luật 1: không GỌI MẠNG trong CI ────────────────────────────────────────
// Cố ý đặt SAU --dry-run: --dry-run không gọi mạng nên không có lý do chặn.
// (Bản đầu đặt trước, khiến `--dry-run` chết trong CI — xem ADR-0029 §6.6.)
if (process.env.CI) {
  fail(
    2,
    [
      "❌ Từ chối GỌI API trong CI.",
      "   Gate phải kiểm được mà không cần dịch vụ ngoài. Gọi Decisions API trong CI",
      "   nghĩa là: mất mạng ⇒ không biết gate có hợp lệ hay không.",
      "   Xem ADR-0029 §4. `--dry-run` thì vẫn chạy được trong CI.",
    ].join("\n"),
  );
}

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  fail(2, "❌ thiếu GEMINI_API_KEY. Lấy ở Google AI Studio. Không commit khoá.\n   Hoặc dùng --dry-run để xem request mà không gọi.");
}

// ── Gọi ────────────────────────────────────────────────────────────────────
const res = await decide({ input: body.input, questions: GATE_QUESTIONS, apiKey });

if (!res.ok) {
  for (const e of res.errors || []) console.error(`❌ ${e.field}: ${e.msg}`);
  process.exit(1);
}

// ── Rút gọn để in ──────────────────────────────────────────────────────────
const rows = [];
for (const [key, q] of Object.entries(GATE_QUESTIONS)) {
  const a = readAnswer(res.answers[key]);
  if (!a) {
    rows.push({ key, type: q.type, p: undefined, pick: undefined, confidence: undefined });
    continue;
  }
  rows.push({ key, type: a.type, p: a.p, pick: a.pick, confidence: a.confidence });
}

/** Gợi ý cho một dòng. `score` không có p ⇒ dùng confidence, KHÔNG bịa p. */
function hintFor(row) {
  if (row.type === "noul") return gateHint(row.p);
  if (row.type === "choice") return gateHint(row.p);
  // score: API trả bậc + xác suất từng bậc; ta chỉ có confidence ⇒ không phân dải theo bậc.
  return {
    band: "n/a",
    action: "xem_lai_ky",
    mayQuyet: false,
    note: "Câu hỏi thang bậc — đọc probabilities từng bậc, không quy về một số.",
  };
}

if (flags.has("--json")) {
  console.log(
    JSON.stringify(
      {
        file: base,
        truncated,
        rows: rows.map((r) => ({ ...r, hint: hintFor(r) })),
        disclaimer: "Gợi ý, KHÔNG phải quyết định. Người ký gate quyết.",
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

// ── Bảng người đọc ─────────────────────────────────────────────────────────
const pad = (s, n) => String(s ?? "—").padEnd(n);
console.log(`\nGate: ${base}${truncated ? "  ⚠️ đã cắt" : ""}\n`);
console.log(`${pad("câu hỏi", 22)}${pad("loại", 8)}${pad("p", 8)}${pad("conf", 8)}dải / gợi ý`);
console.log("─".repeat(92));
for (const r of rows) {
  const h = hintFor(r);
  const p = r.p === undefined ? "—" : r.p.toFixed(3);
  const c = r.confidence === undefined ? "—" : r.confidence.toFixed(3);
  console.log(`${pad(r.key, 22)}${pad(r.type, 8)}${pad(p, 8)}${pad(c, 8)}${h.band} → ${h.action}`);
  if (r.type === "choice" && r.pick) console.log(`${" ".repeat(22)}chọn: ${r.pick}`);
  if (h.note) console.log(`${" ".repeat(22)}${h.note}`);
}

console.log(
  [
    "",
    "─".repeat(92),
    "Đây là GỢI Ý, không phải quyết định.",
    "  · Không dòng nào ở trên làm gate pass.",
    "  · `hoi` và `khong_ro` ⇒ phải có người đọc trước khi ký.",
    "  · `khong_dat` ⇒ cần người xác nhận, không tự động chặn.",
    "  · Máy không biết tài liệu này có đúng về pháp lý hay kinh tế.",
    "",
  ].join("\n"),
);

// Luôn thoát 0: script đã làm việc của nó. "0" không có nghĩa gate đạt.
process.exit(0);
