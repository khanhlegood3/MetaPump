/**
 * belief.mjs — biến một quyết định còn mở thành **câu hỏi làm rõ** + **bản ghi giả định**.
 *
 * ## Vì sao có tệp này
 *
 * `PRD-game9k.md` §11 có 11 mục còn mở (A-01..A-04, Q-01..Q-07). Mỗi mục đã có cột
 * `Trạng thái` — và cột đó đang là **văn xuôi tự do**: `Mở`, `Cần xác nhận`,
 * `Giả định, kiểm ở Alpha`, `**BLOCKING**`. Bốn chuỗi khác nhau cho **cùng một ý**:
 * "chưa ai quyết".
 *
 * Văn xuôi tự do ở cột trạng thái nghĩa là **không máy nào kiểm được**:
 * `check_req_mapping.py` thấy 11 dòng có mặt ⇒ xanh, dù cả 11 chưa đóng.
 *
 * Tệp này làm ba việc, không hơn:
 *
 *   1. **Chuẩn hoá trạng thái** về 5 giá trị đóng. Mọi giá trị lạ ⇒ `khong_ro`, không đoán.
 *   2. **Sinh câu hỏi làm rõ** cho mục còn mở — ba câu, một chủ đề mỗi câu, mỗi câu có
 *      lựa chọn cụ thể để người trả lời **không phải viết từ đầu**.
 *   3. **Ghi giả định** đã dùng vào một bản đồ, để `ADR-0026` §3 nói tới `trace` có thứ
 *      cụ thể để ghi: *AI đã giả định gì, ở đâu, và ai chưa xác nhận*.
 *
 * ## Học từ đâu
 *
 * [`khanhlegood1/Proactive-Co-Creator`](https://github.com/khanhlegood1/Proactive-Co-Creator)
 * dùng **belief graph**: `Entity` có `presence_in_prompt` + `alternatives`, và
 * `Clarification` là `{question, options[]}`. Hai chi tiết đó là thứ đáng học:
 *
 * - `presence_in_prompt: false` ⇒ thứ **được giả định**, không phải thứ **được nói ra**.
 *   Với gate, đó chính là giả định của AI mà người ký cần thấy.
 * - Câu hỏi **luôn** có `options`. Câu hỏi mở ("bạn muốn gì?") đắt hơn nhiều so với
 *   câu hỏi đóng có 2–4 lựa chọn, vì người trả lời phải tự nghĩ ra khung.
 *
 * Không chép dòng nào. Repo đó **không có LICENSE** — xem ADR-0030 §6.
 *
 * @see docs/08-adr/ADR-0030-proactive-co-creator-cho-muc-con-mo.md
 */

/* -------------------------------------------------------------------------- */
/* Trạng thái — 5 giá trị đóng                                                */
/* -------------------------------------------------------------------------- */

/**
 * Năm trạng thái. Thứ tự dưới đây là **thứ tự chặt dần**, dùng khi so sánh.
 *
 * `khong_ro` cố ý **không** xếp vào thang: nó không phải mức độ đóng, nó là "không đọc được".
 * Xếp nó vào thang sẽ khiến một chuỗi lạ bị coi là "gần đóng".
 */
export const STATES = Object.freeze([
  "mo",
  "can_xac_nhan",
  "gia_dinh",
  "blocking",
  "dong",
]);

/** Từ đồng nghĩa **đã thấy trong repo**, không phải tự nghĩ ra. */
const STATE_SYNONYMS = Object.freeze({
  mo: ["mở"],
  // "Cần legal review — rủi ro cao" là chuỗi THẬT của A-03. Không thêm nó thì A-03 thành
  // `khong_ro`, và `blocksGate("khong_ro") === true` sẽ chặn gate — trong khi PRD §11 chỉ
  // cấm ký khi `BLOCKING`. Một ô chữ khó đọc không được tự nâng thành án chặn.
  can_xac_nhan: ["cần xác nhận", "cần legal review", "cần legal review — rủi ro cao"],
  gia_dinh: ["giả định", "giả định, kiểm ở Alpha"],
  blocking: ["blocking", "blocking cho ga"],
  dong: ["đóng", "đã đóng", "closed", "done"],
});

/**
 * Đọc một ô `Trạng thái`. So khớp **sau khi** bỏ `**`, khoảng trắng thừa, và hạ chữ.
 *
 * Trả `khong_ro` cho mọi thứ không khớp. **Không** đoán gần đúng: nếu một ô ghi
 * "gần đóng" mà ta đoán thành `dong`, thì một mục chưa đóng sẽ được coi là đã đóng.
 *
 * @param {string} raw
 * @returns {string} một trong STATES ∪ {"khong_ro"}
 */
export function parseState(raw) {
  if (typeof raw !== "string") return "khong_ro";
  const norm = raw.replace(/\*\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  if (!norm) return "khong_ro";
  for (const [state, words] of Object.entries(STATE_SYNONYMS)) {
    // Từ điển phải hạ chữ + gộp khoảng trắng GIỐNG HỆT đầu vào, nếu không
    // "Giả định, kiểm ở Alpha" sẽ không khớp "giả định, kiểm ở alpha".
    if (words.some((w) => w.toLowerCase().replace(/\s+/g, " ").trim() === norm)) return state;
  }
  return "khong_ro";
}

/**
 * Một mục có **chặn cứng** gate không.
 *
 * Luật lấy nguyên văn từ `PRD-game9k.md` §11: *"bất kỳ mục `BLOCKING` chưa đóng ⇒ gate P01
 * không được ký"*. Vậy **chỉ** `blocking` chặn cứng.
 *
 * `khong_ro` **không** chặn cứng — nó vào danh sách `canXem` (xem `assumptionsRecord`).
 * Lý do: một ô chữ khó đọc là lỗi **của parser**, không phải quyết định của PO. Biến lỗi
 * parser thành án chặn gate là tự cho máy quyền mà PRD không trao.
 *
 * Nhưng `khong_ro` vẫn **không** được coi là đã đóng: nó nằm trong `unconfirmed`.
 */
export function blocksGate(state) {
  return state === "blocking";
}

/**
 * Mục cần người xem lại vì **máy không đọc được** trạng thái. Khác `blocksGate`.
 * Trả về `true` cho `khong_ro` — và người vẫn phải xem, chỉ là không bị chặn cứng.
 */
export function needsHumanRead(state) {
  return state === "khong_ro";
}

/* -------------------------------------------------------------------------- */
/* Câu hỏi làm rõ                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Sinh câu hỏi làm rõ cho các mục còn mở.
 *
 * **Hàm thuần, không gọi model.** Sinh câu hỏi từ chính dữ liệu của mục, nên nó
 * tất định, test được offline, và không thể bịa ra một câu hỏi về thứ không có.
 *
 * Quy tắc (học từ `generateClarifications` của Proactive-Co-Creator):
 * - **Đúng 3 câu** cho mỗi mục — không phải 10. Nhiều câu ⇒ người bỏ qua.
 * - **Một chủ đề mỗi câu.** Không hỏi "owner và hạn chót" trong một câu.
 * - **Mỗi câu có 2..4 lựa chọn cụ thể.** Không có lựa chọn ⇒ người phải tự nghĩ khung.
 * - **Không hỏi lại câu đã hỏi** — nhận `asked` và bỏ qua.
 *
 * @param {{id:string, question:string, impact?:string, owner?:string, state:string}} item
 * @param {string[]} asked — nội dung các câu đã hỏi, để không lặp
 * @returns {Array<{id:string, slot:string, question:string, options:string[]}>}
 *          Trả **ít hơn 3** khi đã hỏi hết pool. Không bịa câu mới để đủ số: một câu
 *          hỏi lặp còn tệ hơn một câu hỏi thiếu.
 */
export function clarificationsFor(item, asked = []) {
  if (!item || !item.id) return [];
  const askedSet = new Set(asked.map((a) => a.trim().toLowerCase()));

  const pool = [
    {
      slot: "owner",
      question: `Ai là người quyết "${item.id}"?`,
      options: ownersFor(item),
    },
    {
      slot: "deadline",
      question: `"${item.id}" phải đóng trước mốc nào?`,
      options: ["Trước gate P01", "Trước gate P03", "Trước cut production", "Không đặt hạn"],
    },
    {
      slot: "fallback",
      question: `Nếu "${item.id}" không đóng kịp, làm gì?`,
      options: [
        "Chặn gate, không ký",
        "Ký có điều kiện, ghi thành Known Gap",
        "Bỏ mục khỏi phạm vi phase 1",
      ],
    },
    {
      slot: "impact",
      question: `"${item.id}" ảnh hưởng module nào?`,
      options: ["M1 portal", "M3 SDK/poki", "M5 curve", "M6 reward", "Nhiều module"],
    },
  ];

  const out = [];
  for (const q of pool) {
    if (askedSet.has(q.question.trim().toLowerCase())) continue;
    out.push({ id: item.id, ...q });
    if (out.length === 3) break;
  }
  return out;
}

/** Lựa chọn cho câu hỏi "ai quyết" — dựa trên cột `Owner` đã có trong PRD. */
function ownersFor(item) {
  const known = new Set([
    "PO",
    "Founder",
    "Architect",
    "Legal",
    "Compliance",
    "Finance",
    "Security Lead",
    "Principal Architect",
  ]);
  const out = [];
  if (item.owner) {
    for (const part of String(item.owner).split("+")) {
      const p = part.trim().replace(/\*\*/g, "");
      if (known.has(p) && !out.includes(p)) out.push(p);
    }
  }
  for (const k of ["PO", "Founder", "Legal"]) if (!out.includes(k)) out.push(k);
  return out.slice(0, 4);
}

/* -------------------------------------------------------------------------- */
/* Bản ghi giả định — thứ ADR-0026 §3 gọi là `trace`                          */
/* -------------------------------------------------------------------------- */

/**
 * Dựng bản ghi giả định từ danh sách mục.
 *
 * Đây **không thay** chữ ký của người. Nó chỉ trả lời câu mà chữ ký không trả lời được:
 * *"AI đã dựa vào giả định nào, và ai chưa xác nhận?"*
 *
 * @param {Array<{id:string, state:string, owner?:string, text?:string}>} items
 * @returns {{generated:string, counts:object, unconfirmed:Array, blocking:string[]}}
 */
export function assumptionsRecord(items = []) {
  const counts = { mo: 0, can_xac_nhan: 0, gia_dinh: 0, blocking: 0, dong: 0, khong_ro: 0 };
  const unconfirmed = [];
  const blocking = [];
  const canXem = [];

  for (const it of items) {
    const st = STATES.includes(it.state) ? it.state : "khong_ro";
    counts[st] += 1;
    if (st === "dong") continue;
    unconfirmed.push({
      id: it.id,
      state: st,
      owner: it.owner || null,
      // Cố ý chỉ giữ 200 ký tự: bản ghi này để đọc, không phải để chứa cả tài liệu.
      text: typeof it.text === "string" ? it.text.slice(0, 200) : null,
    });
    if (blocksGate(st)) blocking.push(it.id);
    if (needsHumanRead(st)) canXem.push(it.id);
  }

  return {
    // Không dùng `new Date()` trong hàm này — người gọi truyền ngày vào để tất định.
    generated: null,
    counts,
    unconfirmed,
    blocking,
    canXem,
  };
}

/* -------------------------------------------------------------------------- */
/* Đọc bảng §11 từ Markdown — tách khỏi phần logic để test được cả hai         */
/* -------------------------------------------------------------------------- */

/**
 * Rút các mục từ một bảng Markdown có cột `ID` và `Trạng thái`.
 *
 * Chỉ nhận dòng có **đúng** dạng `| ID | … | Trạng thái |` với số ô khớp header.
 * Dòng không khớp bị **bỏ**, không đoán — thà thiếu một mục còn hơn bịa một mục.
 *
 * @param {string} markdown
 * @returns {{items: Array, skipped: number}}
 */
export function parseOpenQuestions(markdown) {
  if (typeof markdown !== "string") return { items: [], skipped: 0 };
  const lines = markdown.split("\n");

  // Tìm header: dòng có ô "ID" và ô "Trạng thái"
  let start = -1;
  let cols = null;
  for (let i = 0; i < lines.length; i++) {
    const cells = splitRow(lines[i]);
    if (!cells) continue;
    const low = cells.map((c) => c.toLowerCase());
    const idAt = low.indexOf("id");
    const stAt = low.findIndex((c) => c.includes("trạng thái"));
    if (idAt >= 0 && stAt >= 0) {
      start = i + 2; // bỏ dòng header + dòng phân cách
      cols = { idAt, stAt, cells: cells.length };
      break;
    }
  }
  if (start < 0) return { items: [], skipped: 0 };

  const items = [];
  let skipped = 0;
  for (let i = start; i < lines.length; i++) {
    const cells = splitRow(lines[i]);
    if (!cells) {
      if (lines[i].trim() === "") break;
      continue;
    }
    if (cells.length !== cols.cells) {
      skipped += 1;
      continue;
    }
    const id = cells[cols.idAt].replace(/\*\*/g, "").trim();
    if (!/^[A-Z]-\d{2}$/.test(id)) {
      skipped += 1;
      continue;
    }
    const ownerAt = cells.findIndex((c) => /founder|architect|legal|po\b|finance|compliance/i.test(c));
    items.push({
      id,
      text: cells[1] || "",
      impact: cells[2] || "",
      owner: ownerAt > 0 ? cells[ownerAt].replace(/\*\*/g, "").trim() : undefined,
      state: parseState(cells[cols.stAt]),
      raw_state: cells[cols.stAt].trim(),
    });
  }
  return { items, skipped };
}

function splitRow(line) {
  const t = line.trim();
  if (!t.startsWith("|") || !t.endsWith("|")) return null;
  const cells = t.slice(1, -1).split("|").map((c) => c.trim());
  if (cells.length < 2) return null;
  if (cells.every((c) => /^:?-{2,}:?$/.test(c) || c === "")) return null; // dòng phân cách
  return cells;
}
