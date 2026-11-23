/**
 * decisions-openrouter.mjs — cùng bốn câu hỏi gate, gọi qua **OpenRouter**.
 *
 * ## Vì sao có tệp này (và nó KHÔNG thay `decisions.mjs`)
 *
 * `decisions.mjs` gọi thẳng Gemini Decisions API. ADR-0029 §6.1 ghi một lỗ hổng
 * chưa vá được: **chưa ai gọi được API thật** — sandbox chặn
 * `generativelanguage.googleapis.com`. Hệ quả là hình dạng request/response
 * chỉ được *đọc từ tài liệu*, và ba hình dạng trả lời được xử lý "để phòng thủ,
 * không phải vì hiểu biết".
 *
 * OpenRouter phục vụ **cùng họ API** (`noul` / `choice` / `score`, trả xác
 * suất, **0 output token**) qua BA model khác nhà cung cấp:
 *
 *   `google/gemini-decision-1`   — cùng họ với API mà ADR-0029 nhắm tới
 *   `typesafe/jev-1.14`          — TypeSafe System One
 *   `cloudflare/clef-flash`      — Workers AI
 *
 * Nghĩa là: nếu Google chặn một mạng, hoặc đổi `v1beta`, hoặc model bị deprecate,
 * phép đo **vẫn chạy** — chỉ đổi một chuỗi. Đó là thứ ADR-0029 không có.
 *
 * ## Ranh giới — ba luật, không đổi so với ADR-0029
 *
 * 1. **Không tự quyết gate.** `mayQuyet: false` ở mọi dải, kể cả 0.999.
 * 2. **Không chạy trong CI.** Cổng chặn merge phải offline và tất định.
 * 3. **Không thêm dependency.** Tệp này **0 import**, `fetch` do người gọi tiêm.
 *
 * Thêm luật thứ tư riêng của OpenRouter:
 *
 * 4. **Không âm thầm đổi nhà cung cấp.** Có cả `GEMINI_API_KEY` và
 *    `OPENROUTER_API_KEY` mà không chỉ định rõ thì phải **báo lỗi**, không được
 *    chọn hộ. Lý do: hai đường có giá và chính sách dữ liệu khác nhau; chọn hộ
 *    nghĩa là hoá đơn đi hướng này mà người vận hành tưởng hướng kia.
 *
 * ## Hình dạng thật (đọc từ tài liệu OpenRouter, 2026-11-23)
 *
 * Request:
 * ```json
 * { "model": "typesafe/jev-1.14",
 *   "state": { "artifact": "…văn bản…" },
 *   "questions": { "co_nguon": { "type": "noul", "instructions": "…" } } }
 * ```
 *
 * Response:
 * ```json
 * { "answers": {
 *     "co_nguon": { "type": "noul", "noul": 0.96 },
 *     "muc_do":   { "type": "score", "score": 1.99, "confidence": 0.99,
 *                   "probabilities": {"0":0,"1":0.01,"2":0.99},
 *                   "legend": {"0":"…","1":"…","2":"…"} } },
 *   "usage": { "input_tokens": 476, "output_tokens": 0, "cost": 0.000019992 } }
 * ```
 *
 * KHÁC `decisions.mjs` ở hai chỗ, cả hai đều là chỗ dễ hỏng im lặng:
 *
 *   • Văn bản nằm ở `state`, không phải `input`. Gửi `input` ⇒ 400.
 *   • `score` trả về **vị trí đã trọng số** (`score`) **kèm `probabilities`
 *     theo từng bậc**. ADR-0029 §6.3 tự phê bình rằng bản cũ **vứt** phần
 *     `probabilities` này — làm mất đúng thứ API này giỏi nhất. Ở đây giữ cả hai
 *     và phân dải theo **bậc**, không theo một số đã trộn.
 *
 * @see docs/08-adr/ADR-0035-openrouter-cho-decisions-api.md
 * @see docs/08-adr/ADR-0029-gemini-decisions-api-cho-gate.md
 */

/** Endpoint Decisions của OpenRouter. `alpha`, không phải `v1` — chưa GA. */
export const OR_ENDPOINT = "https://openrouter.ai/api/alpha/decisions";

/**
 * Model mặc định.
 *
 * Chọn `typesafe/jev-1.14` vì tài liệu OpenRouter ghi rõ đây là model **mở cho
 * mọi tài khoản có API key** (không waitlist). `google/gemini-decision-1` là
 * cùng họ với API gốc, nhưng mức truy cập do Google quyết — dùng làm phương án
 * hai, không phải mặc định, để phép đo không phụ thuộc một bên.
 */
export const OR_DEFAULT_MODEL = "typesafe/jev-1.14";

/** Ba model đã được kiểm là **nhận cả `noul`, `choice` và `score`**. */
export const OR_MODELS = Object.freeze([
  { id: "typesafe/jev-1.14", provider: "TypeSafe", note: "mặc định; mở cho mọi API key" },
  { id: "google/gemini-decision-1", provider: "Google AI Studio", note: "cùng họ với API gốc của ADR-0029" },
  { id: "cloudflare/clef-flash", provider: "Cloudflare", note: "rẻ; chỉ đọc ~2.000 token đầu của state" },
]);

/** Tên biến môi trường. Chỉ đọc ở `resolveProvider()`, không đọc ở hàm khác. */
export const ENV_KEYS = Object.freeze({
  openrouter: "OPENROUTER_API_KEY",
  gemini: "GEMINI_API_KEY",
  google: "GOOGLE_API_KEY",
});

/** Ngưỡng phân dải — **phải khớp** `BANDS` trong `decisions.mjs`. */
export const OR_BANDS = Object.freeze({ high: 0.8, low: 0.5 });

/** Lỗi cấu hình. Ném ra, không nuốt. */
export class ProviderError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "ProviderError";
    this.code = code;
  }
}

/**
 * Quyết định gọi đường nào. **Chỉ định rõ thắng env.**
 *
 * Bảng sự thật (đây là hợp đồng, có test khoá từng dòng):
 *
 * | explicit  | env                                  | kết quả |
 * |-----------|--------------------------------------|---------|
 * | `'openrouter'` | bất kỳ                          | openrouter |
 * | `'gemini'`     | bất kỳ                          | gemini |
 * | không có       | chỉ `OPENROUTER_API_KEY`         | openrouter |
 * | không có       | chỉ `GEMINI_API_KEY`/`GOOGLE_API_KEY` | gemini |
 * | không có       | **cả hai**, không đủ để phân biệt | **ném `ambiguous_provider`** |
 * | không có       | không có key nào                 | **ném `no_key`** |
 *
 * Dòng thứ ba từ dưới là lý do hàm này tồn tại. Bản nháp đầu tiên của tôi chọn
 * Google khi có cả hai — đúng về mặt "ưu tiên cũ", sai về mặt tiền bạc.
 */
export function resolveProvider(explicit, env = {}) {
  if (explicit && !["openrouter", "gemini"].includes(explicit)) {
    throw new ProviderError("unknown_provider",
      `provider phải là 'openrouter' hoặc 'gemini', nhận: ${JSON.stringify(explicit)}`);
  }
  const hasOr = Boolean(env[ENV_KEYS.openrouter]);
  const hasGem = Boolean(env[ENV_KEYS.gemini] || env[ENV_KEYS.google]);

  if (explicit === "openrouter") {
    // Chỉ định rõ mà thiếu key là lỗi cấu hình, KHÔNG phải "thử đường khác".
    // Thử đường khác ở đây nghĩa là gọi một nhà cung cấp người ta không chọn.
    if (!hasOr) throw new ProviderError("no_key", `cần ${ENV_KEYS.openrouter} trong môi trường`);
    return "openrouter";
  }
  if (explicit === "gemini") {
    if (!hasGem) throw new ProviderError("no_key", `cần ${ENV_KEYS.gemini} hoặc ${ENV_KEYS.google}`);
    return "gemini";
  }

  if (hasOr && hasGem) {
    throw new ProviderError("ambiguous_provider",
      `có CẢ ${ENV_KEYS.openrouter} và ${ENV_KEYS.gemini}/${ENV_KEYS.google}. `
      + "Chỉ định rõ provider — không chọn hộ, vì hai đường khác nhau về giá và chính sách dữ liệu.");
  }
  if (hasOr) return "openrouter";
  if (hasGem) return "gemini";
  throw new ProviderError("no_key",
    `không có API key nào. Đặt ${ENV_KEYS.openrouter} (hoặc ${ENV_KEYS.gemini}).`);
}

/** Lấy key cho provider đã chọn, cho đúng tên biến. */
export function keyFor(provider, env = {}) {
  if (provider === "openrouter") return env[ENV_KEYS.openrouter] || null;
  if (provider === "gemini") return env[ENV_KEYS.gemini] || env[ENV_KEYS.google] || null;
  throw new ProviderError("unknown_provider", `provider lạ: ${JSON.stringify(provider)}`);
}

/** Header theo provider. Khoá LUÔN ở header, KHÔNG bao giờ trong body. */
export function headersFor(provider, apiKey) {
  if (!apiKey) throw new ProviderError("no_key", "thiếu API key");
  if (provider === "openrouter") {
    return { "content-type": "application/json", authorization: `Bearer ${apiKey}` };
  }
  if (provider === "gemini") {
    return { "content-type": "application/json", "x-goog-api-key": apiKey };
  }
  throw new ProviderError("unknown_provider", `provider lạ: ${JSON.stringify(provider)}`);
}

/** Endpoint theo provider. */
export function endpointFor(provider) {
  if (provider === "openrouter") return OR_ENDPOINT;
  if (provider === "gemini") return "https://generativelanguage.googleapis.com/v1beta/decisions";
  throw new ProviderError("unknown_provider", `provider lạ: ${JSON.stringify(provider)}`);
}

/**
 * Dựng body theo hình dạng **của OpenRouter**: `state` + `questions`.
 *
 * `questions` dùng đúng bốn câu của `GATE_QUESTIONS` (truyền vào, không chép lại
 * ở đây — hai bản định nghĩa câu hỏi sẽ trôi khỏi nhau).
 *
 * Trả `{ body, errors }` thay vì ném: người gọi cần hiển thị **mọi** lỗi cùng
 * lúc, không phải sửa từng cái một theo từng lần chạy.
 */
export function buildOrRequest({ artifact, questions, model = OR_DEFAULT_MODEL } = {}) {
  const errors = [];

  if (typeof artifact !== "string" || !artifact.trim()) {
    errors.push({ field: "artifact", msg: "artifact không được rỗng" });
  }
  if (typeof model !== "string" || !model.trim()) {
    errors.push({ field: "model", msg: "model không được rỗng" });
  } else if (!OR_MODELS.some((m) => m.id === model)) {
    // Không chặn cứng — OpenRouter có 600+ model và danh sách này sẽ cũ. Chỉ
    // cảnh báo, vì một model không nằm trong danh sách vẫn có thể nhận đúng
    // ba loại câu hỏi. Chặn cứng ở đây sẽ tự khoá mình khỏi model mới.
    errors.push({
      field: "model",
      msg: `"${model}" chưa được kiểm là nhận noul/choice/score. Đã kiểm: `
        + OR_MODELS.map((m) => m.id).join(", "),
      severity: "warn",
    });
  }

  const keys = questions && typeof questions === "object" ? Object.keys(questions) : [];
  if (keys.length === 0) {
    errors.push({ field: "questions", msg: "cần ít nhất 1 câu hỏi" });
  }

  const bodyQuestions = {};
  for (const k of keys) {
    const q = questions[k] || {};
    const out = { type: q.type, instructions: q.instructions };
    if (q.type === "choice" && q.criteria) out.criteria = { ...q.criteria };
    if (q.type === "noul" && q.criteria) out.criteria = { ...q.criteria };
    if (q.type === "score") {
      // OpenRouter gọi thang là `criteria` (mảng) — KHÔNG phải `levels`.
      // Đây là chỗ dễ sai nhất khi chuyển từ `decisions.mjs` sang: gửi `levels`
      // thì API trả 400 nhưng không nói "sai tên trường".
      out.criteria = [...(q.criteria || q.levels || [])];
    }
    bodyQuestions[k] = out;
  }

  const hard = errors.filter((e) => e.severity !== "warn");
  return {
    body: hard.length ? null : { model, state: { artifact }, questions: bodyQuestions },
    errors,
  };
}

/**
 * Đọc một answer. **Không bao giờ ném** — trả `null` nếu hình dạng lạ.
 *
 * `score` giữ **cả** vị trí đã trọng số **và** phân bố theo bậc. Bản cũ
 * (`decisions.mjs`) chỉ lấy một số rồi phân dải, tức là vứt mất phân bố — xem
 * ADR-0029 §6.3. Ở đây `band` được tính từ **phân bố**, không từ con số đã trộn.
 */
export function readOrAnswer(answer) {
  if (!answer || typeof answer !== "object") return null;
  const confidence = typeof answer.confidence === "number" ? answer.confidence : undefined;

  if (typeof answer.noul === "number") {
    return { type: "noul", p: clamp01(answer.noul), confidence, raw: answer };
  }
  if (typeof answer.choice === "string") {
    const probs = answer.probabilities || {};
    const p = typeof probs[answer.choice] === "number" ? clamp01(probs[answer.choice]) : undefined;
    return { type: "choice", pick: answer.choice, p, probabilities: { ...probs }, confidence, raw: answer };
  }
  if (typeof answer.score === "number") {
    const probabilities = normalizeLevelProbs(answer.probabilities);
    return {
      type: "score",
      score: answer.score,
      probabilities,
      legend: answer.legend ? { ...answer.legend } : undefined,
      confidence,
      raw: answer,
    };
  }
  return null;
}

/** `{"0":0,"1":0.2,"2":0.8}` ⇒ mảng số theo đúng thứ tự khoá. */
function normalizeLevelProbs(p) {
  if (!p || typeof p !== "object") return undefined;
  const keys = Object.keys(p).sort((a, b) => Number(a) - Number(b));
  const nums = keys.map((k) => (typeof p[k] === "number" ? clamp01(p[k]) : 0));
  return nums;
}

function clamp01(x) {
  if (typeof x !== "number" || Number.isNaN(x)) return undefined;
  return Math.min(1, Math.max(0, x));
}

/**
 * Phân dải một xác suất. Ba dải, và **không xác định ⇒ `khong_ro`**.
 *
 * Giống hệt `band()` của `decisions.mjs` — cố ý. Nếu hai bên lệch ngưỡng thì
 * cùng một tài liệu cho hai kết luận khác nhau tuỳ đường gọi, và không ai biết
 * đường nào đúng.
 */
export function bandOf(p) {
  if (typeof p !== "number" || Number.isNaN(p)) return "khong_ro";
  if (p >= OR_BANDS.high) return "dat";
  if (p < OR_BANDS.low) return "khong_dat";
  return "hoi";
}

/**
 * Phân dải một câu `score` **từ phân bố**.
 *
 * ## Đã đo, và con số đúng
 *
 * Thử **200.000** phân bố ngẫu nhiên (thang 3..6 bậc), so hàm này với cách phân
 * dải theo vị trí trộn chuẩn hoá (`Σ pᵢ·i / (n-1)`, cùng ngưỡng 0.8/0.5):
 * **lệch 82.755 ca (41,4%)**.
 *
 * Vì sao lệch nhiều thế: `exact` trong `[0.5, 0.8)` đẩy về `hoi`, còn "nửa dưới
 * < 0.8" chỉ là `hoi` khi khối lượng nửa dưới **không** dồn — hai điều kiện
 * không tương đương. Ví dụ `[0.6, 0.1, 0.3]`: vị trí trộn 0.35 ⇒ cách vị trí nói
 * `khong_dat`; nửa dưới (0.6+0.1 = 0.7) < 0.8 ⇒ hàm này nói `hoi`.
 *
 * **Vậy cách nào đúng?** Tôi không biết, và đây là câu trả lời thật:
 *   • Không có nhãn nào của người để đo. Không có gì để nói cách nào khớp phán
 *     đoán của người ký hơn. **Chưa có bằng chứng cách này tốt hơn.**
 *   • Cách vị trí trộn dùng **một** con số API cho sẵn; cách này dùng **phân bố**
 *     API cho sẵn. Cả hai đều là số của nhà cung cấp.
 *   • Chọn bản phân bố vì nó **không phụ thuộc** việc trường `score` được model
 *     tính khớp với `probabilities` — nếu một model trả hai thứ không khớp, bản
 *     này vẫn nói đúng điều phân bố nói. Đó là lý do **kỹ thuật**, không phải
 *     lý do "chính xác hơn".
 *
 * ## Lỗi đã mắc khi viết chính tài liệu này
 *
 * Lần đo đầu tôi nhận "0 ca lệch" và suýt viết vào ADR rằng hai cách tương
 * đương. Con số đó đo trên **bản đã bị đột biến** — một phép phá trước đó ghi
 * đè tệp, và bản sao lưu tôi khôi phục từ đó cũng là bản đột biến. Bài học:
 * **sao lưu và khôi phục cũng phải được kiểm**, nếu không thì "đã khôi phục"
 * chỉ là một niềm tin. Xem ADR-0035 §6.2.
 *
 * Luật:
 *   • `dat`      ⇐ khối lượng ở bậc CAO NHẤT ≥ `high` (0.8)
 *   • `khong_dat` ⇐ khối lượng dồn ở NỬA DƯỚI thang ≥ `high`
 *   • còn lại     ⇒ `hoi`
 *
 * Không có phân bố ⇒ `khong_ro`. Không bao giờ đoán từ trường `score`.
 */
export function bandForScore(probabilities) {
  if (!Array.isArray(probabilities) || probabilities.length === 0) return "khong_ro";
  const n = probabilities.length;
  const top = probabilities[n - 1];
  // Cộng theo phân bố rồi LÀM TRÒN trước khi so ngưỡng: nhà cung cấp trả số thực
  // dạng `0.7 + 0.1`, và IEEE-754 cho `0.7999999999999999`, tức là 80% khối
  // lượng ở nửa dưới bị đọc thành "chưa tới 0.8" và rơi vào `hoi` thay vì
  // `khong_dat`. Đây là lỗi thật, phát hiện bằng test `[0.7, 0.1, 0.2]`.
  // Làm tròn 6 chữ số: sai số IEEE-754 ở đây cỡ 1e-16, nên 1e-6 là dư rộng và
  // không che được khác biệt thật (phân bố thật không có nghĩa tới chữ số thứ 6).
  const round = (x) => Math.round(x * 1e6) / 1e6;
  const lowerHalf = round(probabilities.slice(0, Math.ceil(n / 2)).reduce((a, b) => a + b, 0));
  const topMass = typeof top === "number" ? round(top) : top;
  if (typeof topMass === "number" && topMass >= OR_BANDS.high) return "dat";
  if (lowerHalf >= OR_BANDS.high) return "khong_dat";
  return "hoi";
}

/**
 * Gợi ý cho người ký. **Luôn** `mayQuyet: false`.
 *
 * Giữ nguyên hình dạng trả về của `gateHint()` để chỗ gọi không phải rẽ nhánh
 * theo provider — chỉ khác là `provider` được ghi vào để biết **ai** nói.
 */
export function hintFor(provider, reading) {
  const b = reading && reading.type === "score"
    ? bandForScore(reading.probabilities)
    : bandOf(reading ? reading.p : undefined);

  const base = { provider, band: b, mayQuyet: false };
  switch (b) {
    case "dat":
      return { ...base, action: "xem_lai", note: "Máy không thấy vấn đề. Người vẫn phải ký." };
    case "hoi":
      return { ...base, action: "xem_lai_ky", note: "Máy không chắc. Phải có người đọc." };
    case "khong_dat":
      return { ...base, action: "chan_gate", note: "Máy cho rằng mục này KHÔNG đạt. Cần người xác nhận." };
    default:
      return { ...base, action: "xem_lai_ky", note: "Không có số ⇒ lỗi kỹ thuật, KHÔNG phải nội dung đạt." };
  }
}

/**
 * Gọi mạng. **Không** tự đọc `process.env` — khoá do người gọi truyền.
 *
 * Cùng quy ước với `decisions.mjs`: `fetchImpl === undefined` ⇒ dùng fetch của
 * môi trường; `null` ⇒ **tắt mạng tường minh**; hàm ⇒ dùng hàm đó. `null` là
 * cách duy nhất để test chứng minh "không có đường ra mạng" mà không phải giả
 * lập cả endpoint.
 */
export async function decideViaOpenRouter({
  artifact, questions, model = OR_DEFAULT_MODEL, apiKey, fetchImpl,
}) {
  if (!apiKey) return { ok: false, errors: [{ field: "apiKey", msg: "thiếu API key" }] };

  const { body, errors } = buildOrRequest({ artifact, questions, model });
  const hard = errors.filter((e) => e.severity !== "warn");
  if (hard.length) return { ok: false, errors };

  const f = fetchImpl === undefined ? globalThis.fetch : fetchImpl;
  if (typeof f !== "function") {
    return { ok: false, errors: [{ field: "fetch", msg: "không có fetch trong môi trường này" }] };
  }

  let res;
  try {
    res = await f(OR_ENDPOINT, {
      method: "POST",
      headers: headersFor("openrouter", apiKey),
      body: JSON.stringify(body),
    });
  } catch (e) {
    return { ok: false, errors: [{ field: "network", msg: `${e && e.message ? e.message : String(e)}` }] };
  }

  if (!res.ok) {
    let detail = "";
    try { detail = (await res.text()).slice(0, 400); } catch { detail = ""; }
    return { ok: false, status: res.status, errors: [{ field: "http", msg: detail || `HTTP ${res.status}` }] };
  }

  const payload = await res.json();
  return {
    ok: true,
    status: res.status,
    answers: payload.answers || {},
    // `usage` được giữ lại để báo chi phí thật. OpenRouter trả `cost` theo USD
    // trong từng response — đây là con số DUY NHẤT về tiền trong cả tính năng này,
    // và nó đến từ nhà cung cấp, không phải ta tự ước lượng.
    usage: payload.usage || null,
    model: payload.model || model,
    provider: payload.provider || "OpenRouter",
    warnings: errors.filter((e) => e.severity === "warn"),
    raw: payload,
  };
}

/** Mô tả công khai — cho CLI in ra, và để tài liệu không phải chép tay. */
export function describeOpenRouter() {
  return {
    endpoint: OR_ENDPOINT,
    default_model: OR_DEFAULT_MODEL,
    models: OR_MODELS.map((m) => ({ ...m })),
    question_types: ["noul", "choice", "score"],
    output_tokens: "0 — API trả xác suất, không sinh văn xuôi",
    bands: { ...OR_BANDS, bands: ["dat", "hoi", "khong_dat", "khong_ro"] },
    may_decide_gate: false,
    runs_in_ci: false,
    dependencies: 0,
    env: { ...ENV_KEYS },
    ambiguity: "có cả hai key mà không chỉ định provider ⇒ lỗi, KHÔNG chọn hộ",
  };
}
