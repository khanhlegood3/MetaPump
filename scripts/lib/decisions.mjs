/**
 * decisions.mjs — cầu tối thiểu tới **Gemini Decisions API**, dùng cho gate P0x.
 *
 * ## Vì sao có tệp này
 *
 * Repo này có 6 gate P01–P06, và mỗi gate có một tệp `P0x-signoff.md` với checklist ✅/❌.
 * Vấn đề: một ô tick **không cho biết mức độ chắc chắn**. Người ký đọc artifact rồi tick —
 * nhưng không có chỗ nào ghi *"tôi chắc 92% rằng mục này đã đạt"* hay *"tôi chắc 55%, đừng tin"*.
 *
 * Gemini Decisions API trả về **xác suất đã hiệu chỉnh** cho câu hỏi đóng, trong một lượt gọi,
 * **không sinh token nào**. Nghĩa là: không có văn xuôi để parse, chỉ có số để rẽ nhánh.
 *
 * ## Ranh giới — đọc trước khi dùng
 *
 * | Việc | Làm được? |
 * |---|---|
 * | Chấm một câu hỏi đóng trên văn bản (đã có trong repo) | ✅ |
 * | **Tự quyết** gate pass/fail | ❌ **Không bao giờ** — xem `gateHint()` |
 * | Chạy trong CI | ❌ Không. CI không gọi mạng; xem `docs/08-adr/ADR-0029` §4 |
 * | Gửi PII / khoá API vào prompt | ❌ Cấm theo `AGENTS.md` |
 *
 * ## Không phụ thuộc gì
 *
 * Tệp này **không** import `@google/genai`, không `fetch` khi nạp. Hàm `buildRequest()` là
 * **thuần** — nó chỉ dựng object. Ai muốn gọi thật thì tự truyền `fetch` vào `decide()`.
 * Nhờ vậy test chạy được offline, và repo không thêm dependency nào.
 *
 * @see docs/08-adr/ADR-0029-gemini-decisions-api-cho-gate.md
 * @see https://github.com/xuankhanh1612/Gemini-Decisions-API-Playground
 */

/* -------------------------------------------------------------------------- */
/* Hằng số — chép từ tài liệu API, KHÔNG phải từ repo playground               */
/* -------------------------------------------------------------------------- */

/** Endpoint. `v1beta`, không phải `v1` — API chưa lên GA. */
export const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/decisions";

/** Mã model. */
export const MODEL = "gemini-decision-1";

/**
 * Ba loại câu hỏi API hỗ trợ.
 * - `noul`  — xác suất "có", **chặn trong [0.01, 0.99]**. Ngưỡng > 0.99 không bao giờ khớp.
 * - `choice` — chọn 1 trong 2..255. API **sắp xếp option theo alphabet trước khi chấm**,
 *              nên thứ tự trong danh sách không tạo thiên lệch.
 * - `score` — thang có thứ tự 2..255 bậc (khuyến nghị 2..10).
 */
export const TYPES = Object.freeze(["noul", "choice", "score"]);

/** Giới hạn cứng của API — dùng để chặn trước khi gọi mạng. */
export const LIMITS = Object.freeze({
  questionsPerRequest: 1000,
  minOptions: 2,
  maxOptions: 255,
  minLevels: 2,
  maxLevels: 255,
  /** `noul` bị chặn trong khoảng này — không bao giờ trả 0 hay 1. */
  noulMin: 0.01,
  noulMax: 0.99,
});

/**
 * Ngưỡng phân loại. **Ba dải, không hai** — đây là điểm chính.
 *
 * Hai dải (đạt/không) buộc một câu "tôi chắc 55%" phải chọn phe, và nó sẽ chọn "đạt"
 * vì mặc định của số > 0.5. Ba dải thì 0.55 rơi vào `hoi`, tức là **phải có người xem lại**.
 */
export const BANDS = Object.freeze({ high: 0.8, low: 0.5 });

/* -------------------------------------------------------------------------- */
/* Dựng request — hàm thuần, không I/O                                        */
/* -------------------------------------------------------------------------- */

/**
 * Kiểm một định nghĩa câu hỏi. Trả về mảng lỗi (rỗng = hợp lệ).
 *
 * Vì sao kiểm ở client: API sẽ trả 400, nhưng thông báo lỗi của nó không nói **câu nào** sai.
 * Ở đây ta chỉ đúng `key` và `field`.
 */
export function validateQuestion(key, q) {
  const errs = [];
  if (!key || !/^[A-Za-z0-9_-]+$/.test(key)) {
    errs.push({ key, field: "key", msg: "key phải khớp [A-Za-z0-9_-]+" });
  }
  if (!q || typeof q !== "object") {
    errs.push({ key, field: "type", msg: "thiếu định nghĩa câu hỏi" });
    return errs;
  }
  if (!TYPES.includes(q.type)) {
    errs.push({ key, field: "type", msg: `type phải là một trong ${TYPES.join(", ")}` });
    return errs;
  }
  if (typeof q.instructions !== "string" || !q.instructions.trim()) {
    errs.push({ key, field: "instructions", msg: "instructions không được rỗng" });
  }
  if (q.type === "choice") {
    const n = q.criteria && typeof q.criteria === "object" ? Object.keys(q.criteria).length : 0;
    if (n < LIMITS.minOptions || n > LIMITS.maxOptions) {
      errs.push({
        key,
        field: "criteria",
        msg: `choice cần ${LIMITS.minOptions}..${LIMITS.maxOptions} option, đang có ${n}`,
      });
    }
  }
  if (q.type === "score") {
    const n = Array.isArray(q.levels) ? q.levels.length : 0;
    if (n < LIMITS.minLevels || n > LIMITS.maxLevels) {
      errs.push({
        key,
        field: "levels",
        msg: `score cần ${LIMITS.minLevels}..${LIMITS.maxLevels} bậc, đang có ${n}`,
      });
    }
  }
  return errs;
}

/**
 * Dựng body cho `POST /v1beta/decisions`.
 *
 * `input` là **một** chuỗi dùng chung cho mọi câu hỏi. Các câu hỏi **không thấy nhau** —
 * API chấm song song, nên đặt câu hỏi phụ thuộc câu trả lời trước là hiểu sai API.
 *
 * @param {{input: string, questions: Record<string, object>, model?: string}} spec
 * @returns {{body: object, errors: Array}}
 */
export function buildRequest(spec) {
  const { input, questions, model = MODEL } = spec || {};
  const errors = [];

  if (typeof input !== "string" || !input.trim()) {
    errors.push({ key: null, field: "input", msg: "input không được rỗng" });
  }
  const keys = questions && typeof questions === "object" ? Object.keys(questions) : [];
  if (keys.length === 0) {
    errors.push({ key: null, field: "questions", msg: "cần ít nhất 1 câu hỏi" });
  }
  if (keys.length > LIMITS.questionsPerRequest) {
    errors.push({
      key: null,
      field: "questions",
      msg: `tối đa ${LIMITS.questionsPerRequest} câu hỏi, đang có ${keys.length}`,
    });
  }
  for (const k of keys) errsPush(errors, validateQuestion(k, questions[k]));

  const body = { model, input, questions: {} };
  for (const k of keys) body.questions[k] = toQuestionPayload(questions[k]);
  return { body, errors };
}

function errsPush(dst, src) {
  for (const e of src) dst.push(e);
}

/** Bỏ các trường chỉ dùng ở client (`label`, `hint`…) trước khi gửi. */
function toQuestionPayload(q) {
  const out = { type: q.type, instructions: q.instructions };
  if (q.type === "choice") out.criteria = { ...q.criteria };
  if (q.type === "score") out.levels = [...q.levels];
  if (q.criteria && q.type === "noul") out.criteria = { ...q.criteria };
  return out;
}

/* -------------------------------------------------------------------------- */
/* Đọc kết quả                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Rút **một con số** từ một answer, và nói rõ con số đó là gì.
 *
 * Ba loại trả về ba hình dạng khác nhau. Chuẩn hoá ở **một chỗ** để phần còn lại của
 * code không phải biết `noul`/`choice`/`score` nằm ở đâu.
 *
 * @returns {{type: string, p: number|undefined, pick: string|undefined,
 *            confidence: number|undefined, raw: object}|null}
 */
export function readAnswer(answer) {
  if (!answer || typeof answer !== "object") return null;
  const confidence = typeof answer.confidence === "number" ? answer.confidence : undefined;

  if (typeof answer.noul === "number") {
    return { type: "noul", p: clamp01(answer.noul), pick: undefined, confidence, raw: answer };
  }
  if (typeof answer.choice === "string") {
    const probs = answer.probabilities || {};
    const p = typeof probs[answer.choice] === "number" ? probs[answer.choice] : undefined;
    return { type: "choice", p, pick: answer.choice, confidence, raw: answer };
  }
  if (typeof answer.score === "number") {
    return { type: "score", p: undefined, pick: undefined, confidence, raw: answer };
  }
  if (answer.probabilities && typeof answer.probabilities.true === "number") {
    // Một số bản API đặt xác suất trong `probabilities.true`.
    return {
      type: "noul",
      p: clamp01(answer.probabilities.true),
      pick: undefined,
      confidence,
      raw: answer,
    };
  }
  return null;
}

function clamp01(x) {
  if (typeof x !== "number" || Number.isNaN(x)) return undefined;
  return Math.min(1, Math.max(0, x));
}

/**
 * Phân một xác suất vào ba dải. `p` không xác định ⇒ `khong_ro`, **không** mặc định `dat`.
 *
 * Đây là chỗ dễ sai nhất: mặc định "không có số thì coi như đạt" biến lỗi API thành
 * chữ ký gate. Không làm vậy.
 */
export function band(p) {
  if (typeof p !== "number" || Number.isNaN(p)) return "khong_ro";
  if (p >= BANDS.high) return "dat";
  if (p < BANDS.low) return "khong_dat";
  return "hoi";
}

/**
 * Gợi ý cho người ký gate. **Không phải quyết định** — tên hàm nói đúng việc nó làm.
 *
 * Luật cứng:
 * - `dat` **không** làm gate pass. Nó chỉ nói "máy không thấy vấn đề".
 * - `hoi` **buộc** người xem lại.
 * - `khong_ro` **buộc** người xem lại, và ghi rõ là lỗi kỹ thuật, không phải nội dung sai.
 */
export function gateHint(p) {
  const b = band(p);
  switch (b) {
    case "dat":
      return { band: b, action: "xem_lai", mayQuyet: false, note: "Máy không thấy vấn đề. Người vẫn phải ký." };
    case "hoi":
      return { band: b, action: "xem_lai_ky", mayQuyet: false, note: "Máy không chắc. Phải có người đọc." };
    case "khong_dat":
      return { band: b, action: "chan_gate", mayQuyet: false, note: "Máy cho rằng mục này KHÔNG đạt. Cần người xác nhận." };
    default:
      return { band: b, action: "xem_lai_ky", mayQuyet: false, note: "Không có số ⇒ lỗi kỹ thuật, KHÔNG phải nội dung đạt." };
  }
}

/* -------------------------------------------------------------------------- */
/* Gọi mạng — tách riêng, có thể tiêm fetch để test                           */
/* -------------------------------------------------------------------------- */

/**
 * Gọi API. **Không** tự đọc `process.env` — khoá do người gọi truyền vào.
 *
 * Vì sao: một hàm tự đọc env thì không test được offline, và dễ vô tình log khoá.
 * Ở đây khoá chỉ đi vào header, không vào body, nên nó không thể lọt vào prompt.
 *
 * @param {object} opts
 * @param {string} opts.input
 * @param {Record<string, object>} opts.questions
 * @param {string} opts.apiKey
 * @param {Function|null} [opts.fetchImpl] — `undefined` = dùng `globalThis.fetch`;
 *        `null` = **tắt mạng tường minh** (trả `ok:false`); hàm = dùng hàm đó
 * @param {string} [opts.model]
 * @returns {Promise<{ok: boolean, status?: number, answers?: object, errors?: Array, raw?: any}>}
 */
export async function decide({ input, questions, apiKey, fetchImpl, model = MODEL }) {
  if (!apiKey) return { ok: false, errors: [{ field: "apiKey", msg: "thiếu API key" }] };

  const { body, errors } = buildRequest({ input, questions, model });
  if (errors.length) return { ok: false, errors };

  // `undefined` ⇒ dùng fetch của môi trường. `null` ⇒ TẮT mạng một cách tường minh.
  // Phân biệt hai thứ này quan trọng: `null` cho phép test chứng minh "không có đường ra mạng"
  // mà không phải giả lập cả một endpoint.
  const f = fetchImpl === undefined ? globalThis.fetch : fetchImpl;
  if (typeof f !== "function") {
    return { ok: false, errors: [{ field: "fetch", msg: "không có fetch trong môi trường này" }] };
  }

  let res;
  try {
    res = await f(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
    });
  } catch (e) {
    // Lỗi MẠNG khác lỗi HTTP: API không trả lời, nên không có gì để đọc.
    // Phải phân biệt để người dùng biết là "không tới được" hay "bị từ chối".
    return {
      ok: false,
      errors: [{ field: "network", msg: `${e && e.message ? e.message : String(e)}` }],
    };
  }

  if (!res.ok) {
    // Không ném lỗi: người gọi cần phân biệt "API trả lời không" với "API không tới được".
    let detail = "";
    try {
      detail = (await res.text()).slice(0, 400);
    } catch (e) {
      detail = "";
    }
    return { ok: false, status: res.status, errors: [{ field: "http", msg: detail || `HTTP ${res.status}` }] };
  }

  const payload = await res.json();
  return { ok: true, status: res.status, answers: payload.answers || {}, raw: payload };
}

/* -------------------------------------------------------------------------- */
/* Câu hỏi chấm gate — định nghĩa ở một chỗ, không rải khắp nơi                */
/* -------------------------------------------------------------------------- */

/**
 * Bộ câu hỏi cho một gate. Chỉ **câu hỏi đóng trên văn bản đã commit**.
 *
 * Cố ý **không** hỏi "gate này có nên pass không" — đó là câu hỏi về quyền, không phải
 * về nội dung. Xem ADR-0029 §2.2.
 */
export const GATE_QUESTIONS = Object.freeze({
  co_nguon: {
    type: "noul",
    instructions:
      "Does every quantitative claim in this text cite a source that is a file or command inside the same repository?",
  },
  tu_mau_thuan: {
    type: "noul",
    instructions:
      "Is this text free of contradictions with the other documents it links to? Answer false if any statement repeats a figure or rule changed elsewhere.",
  },
  con_no: {
    type: "noul",
    instructions:
      "Does this text explicitly declare its own open gaps and unanswered questions instead of promising future work?",
  },
  muc_do_san_sang: {
    type: "score",
    instructions: "How ready is this artifact for a human to sign, judged only on internal consistency?",
    levels: ["chua_doc_duoc", "thieu_du_lieu", "ky_duoc_co_ghi_chu", "ky_duoc"],
  },
});
