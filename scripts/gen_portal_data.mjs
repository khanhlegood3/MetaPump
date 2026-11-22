#!/usr/bin/env node
/**
 * gen_portal_data.mjs — sinh hai tệp dữ liệu mà portal cần, và kiểm chúng không trôi.
 *
 * ## Vì sao phải sinh, không đọc trực tiếp
 *
 * Portal chạy trên Vercel. `.vercelignore` **không upload `docs/`** (chỉ upload
 * `prototype/`, `portal/`, `api/`). Nên `portal/server.mjs` **không thể** đọc
 * `docs/01-requirements/PRD-game9k.md` ở production — nó chỉ đọc được khi chạy cục bộ.
 *
 * Hai lựa chọn:
 *
 *   (a) Nới `.vercelignore` để upload một tệp docs/ — dễ, nhưng mở đường cho
 *       việc upload cả thư mục tài liệu nội bộ lên web công khai.
 *   (b) **Sinh** một bản rút gọn chỉ chứa thứ cần hiển thị.
 *
 * Chọn (b). Bản sinh chỉ có 11 mục §11 — không có toàn văn PRD, không có P&L,
 * không có nội dung pháp lý. Đây là ranh giới dữ liệu, không chỉ là kỹ thuật.
 *
 * ## Hai việc
 *
 *   1. `docs/…/PRD-game9k.md` §11  →  `portal/lib/open-questions.generated.mjs`
 *   2. `starter-kit/game.html`     →  `portal/public/games/dino-race.html`
 *
 * Việc 2 là **bản sao** ⇒ có nguy cơ trôi, đúng loại nợ Q59 đã trả cho `game.html`.
 * Nên nó cũng có `--check`, và `--check` **đỏ được** (đã reverse-test).
 *
 * ## Vì sao sinh CẢ câu hỏi, không để server tự sinh
 *
 * `vercel.json` khai `includeFiles: "{portal/**,demo/docsend/**,package.json}"`.
 * **`scripts/` không nằm trong đó.** Server import `../scripts/lib/belief.mjs` sẽ chết
 * ở production với `ERR_MODULE_NOT_FOUND` — và chết cả function, tức mọi route 500.
 * Nên mọi thứ phụ thuộc `scripts/` đều phải được "nướng" vào module sinh tại đây.
 *
 * ## Dùng
 *
 *   node scripts/gen_portal_data.mjs           # ghi
 *   node scripts/gen_portal_data.mjs --check   # exit 1 nếu đã trôi
 *
 * @see docs/08-adr/ADR-0031-portal-hien-thi-cau-hoi-mo.md
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { assumptionsRecord, clarificationsFor, parseOpenQuestions } from "./lib/belief.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");

const PRD = path.join(ROOT, "docs", "01-requirements", "PRD-game9k.md");
const OUT_DATA = path.join(ROOT, "portal", "lib", "open-questions.generated.mjs");
const SRC_GAME = path.join(ROOT, "starter-kit", "game.html");
const OUT_GAME = path.join(ROOT, "portal", "public", "games", "dino-race.html");

let failed = 0;

/* -------------------------------------------------------------------------- */
/* 1. Dữ liệu §11                                                             */
/* -------------------------------------------------------------------------- */

function buildDataModule() {
  if (!fs.existsSync(PRD)) {
    throw new Error(`không tìm thấy ${path.relative(ROOT, PRD)}`);
  }
  const { items, skipped } = parseOpenQuestions(fs.readFileSync(PRD, "utf8"));
  if (items.length === 0) {
    throw new Error("không đọc được bảng §11 — cần cột `ID` và `Trạng thái`");
  }
  const rec = assumptionsRecord(items);

  // Tất định: khoá đã sắp theo thứ tự cố định, không có ngày giờ, không có đường dẫn tuyệt đối.
  //
  // `clarifications` được sinh Ở ĐÂY chứ không phải trong `portal/server.mjs`. Lý do
  // cứng: `vercel.json` khai `includeFiles: "{portal/**,…}"` — **`scripts/` không được
  // ship lên Vercel**. Nếu server import `../scripts/lib/belief.mjs`, function chết
  // với `ERR_MODULE_NOT_FOUND` và TOÀN BỘ portal 500, không riêng một route.
  // Nhờ vậy portal chỉ phụ thuộc `portal/` — đúng thứ `includeFiles` bảo đảm.
  const payload = {
    source: "docs/01-requirements/PRD-game9k.md §11",
    items: items.map((i) => ({
      id: i.id,
      state: i.state,
      owner: i.owner || null,
      impact: i.impact || null,
      text: i.text || null,
      // Chỉ sinh câu hỏi cho mục chưa đóng — mục đã đóng không cần hỏi tiếp.
      clarifications: i.state === "dong" ? [] : clarificationsFor(i),
    })),
    counts: rec.counts,
    blocking: rec.blocking,
    canXem: rec.canXem,
    skipped,
    disclaimer: "Gợi ý câu hỏi. Chỉ người ở cột Owner mới được đóng mục.",
  };

  return `/**
 * open-questions.generated.mjs — SINH TỰ ĐỘNG, đừng sửa tay.
 *
 * Nguồn: docs/01-requirements/PRD-game9k.md §11
 * Sinh bởi: node scripts/gen_portal_data.mjs
 *
 * Vì sao phải sinh: Vercel không upload docs/ (.vercelignore). Portal không đọc
 * được PRD ở production. Bản này chỉ chứa 11 mục §11 — KHÔNG toàn văn PRD.
 *
 * Sửa PRD §11 rồi chạy lại generator. \`--check\` trong CI sẽ đỏ nếu quên.
 */
export const OPEN_QUESTIONS = ${JSON.stringify(payload, null, 2)};
`;
}

/* -------------------------------------------------------------------------- */
/* 2. Game mẫu                                                                */
/* -------------------------------------------------------------------------- */

function buildGameCopy() {
  if (!fs.existsSync(SRC_GAME)) throw new Error(`không tìm thấy ${path.relative(ROOT, SRC_GAME)}`);
  const html = fs.readFileSync(SRC_GAME);
  const banner = Buffer.from(
    "<!-- BẢN SAO SINH TỰ ĐỘNG từ starter-kit/game.html — đừng sửa tay.\n" +
      "     Sinh bởi: node scripts/gen_portal_data.mjs\n" +
      "     Sửa src/ trong starter-kit/ rồi chạy starter-kit/build.py, sau đó chạy lệnh trên. -->\n",
  );
  return Buffer.concat([banner, html]);
}

/* -------------------------------------------------------------------------- */
/* Ghi hoặc kiểm                                                              */
/* -------------------------------------------------------------------------- */

function emit(label, target, content) {
  const buf = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
  if (CHECK) {
    if (!fs.existsSync(target)) {
      console.error(`❌ ${label}: thiếu tệp ${path.relative(ROOT, target)}`);
      failed += 1;
      return;
    }
    const have = fs.readFileSync(target);
    if (!have.equals(buf)) {
      console.error(
        `❌ ${label}: ${path.relative(ROOT, target)} đã trôi khỏi nguồn ` +
          `(${have.length} B có, ${buf.length} B cần). Chạy: node scripts/gen_portal_data.mjs`,
      );
      failed += 1;
      return;
    }
    console.log(`✅ ${label}: khớp nguồn (${buf.length} B)`);
    return;
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, buf);
  console.log(`✅ ${label}: đã ghi ${path.relative(ROOT, target)} (${buf.length} B)`);
}

try {
  emit("câu hỏi mở", OUT_DATA, buildDataModule());
  emit("game mẫu", OUT_GAME, buildGameCopy());
} catch (err) {
  console.error(`❌ ${err.message}`);
  process.exit(2);
}

if (CHECK && failed) {
  console.error(`\n❌ ${failed} tệp đã trôi. Chạy lại generator và commit kết quả.`);
  process.exit(1);
}
