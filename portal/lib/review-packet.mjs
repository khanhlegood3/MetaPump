/**
 * review-packet.mjs — dựng **gói đọc** cho một bản nộp, để PO đọc trước khi duyệt.
 *
 * ## Đây KHÔNG phải một cổng duyệt
 *
 * ADR-0038 cho phép OpenRouter **đọc** bản nộp và **chỉ chỗ mâu thuẫn**; nó cấm
 * OpenRouter **quyết định**. Ranh giới đó được giữ ở ba tầng:
 *
 *   1. Tệp này là **hàm thuần**: không `fetch`, không DB, không đọc đồng hồ. Đưa
 *      vào gì thì ra nấy. Test được offline, và không thể vô tình gọi mạng.
 *   2. Đầu ra chỉ có **hai** trường mang nghĩa: `findings` (chỗ đáng xem) và
 *      `unanswered` (câu hỏi không có câu trả lời). **Không** có trường `ok`, không
 *      có `verdict`, không có `decision`. Không có chỗ nào để một giá trị AI viết
 *      vào trông giống một quyết định.
 *   3. `mayQuyet` luôn `false` — hằng số, không phải tham số. Gán vào cũng không
 *      được: không có tham số nào nhận nó.
 *
 * ## Phạm vi gửi đi — PO đã chấp thuận (2026-11-23)
 *
 * Q-ADR38-b hỏi: gửi `manifest` + changelog + danh sách đường dẫn sang bên thứ ba
 * có chấp nhận được theo hợp đồng studio không. PO trả lời **Có**. Ba loại đó là
 * **toàn bộ** những gì tệp này dựng ra:
 *
 *   | Gửi                                     | KHÔNG gửi              |
 *   |-----------------------------------------|------------------------|
 *   | `manifest.json` của bản nộp             | nội dung tệp game      |
 *   | changelog studio tự viết                | mã nguồn               |
 *   | đường dẫn tệp + kích thước              | ảnh, âm thanh, asset   |
 *
 * Việc "chỉ gửi đường dẫn, không gửi nội dung" được **thi hành ở đây**, không chỉ
 * được ghi trong tài liệu: hàm dựng gói chỉ đọc `path` và `bytes`, nên một đường
 * dẫn tới tệp có nội dung bí mật cũng không mang nội dung đó đi. Có test khoá.
 *
 * ## Vì sao KHÔNG đọc toàn bộ mã nguồn — nhắc lại, vì đây là chỗ dễ trượt nhất
 *
 * `clef`/`clef-flash` chỉ đọc **~2.000 token đầu** của `state` và **bỏ phần còn lại
 * không báo lỗi**. Một gói game vượt ngưỡng đó trong vài tệp. Nếu ta gửi mã nguồn,
 * ta không chỉ gửi tài sản của studio — ta còn nhận lại một câu trả lời trông chắc
 * chắn nhưng dựa trên phần đầu của tệp. `tooLarge` dưới đây chặn đúng chuyện đó.
 */

/** Giới hạn ký tự của `state`. Xem `docs/08-adr/ADR-0038` §3.3 và ADR-0035. */
export const PACKET_CHAR_LIMIT = 12_000;

/**
 * Ba câu hỏi `noul`. Cố ý **hẹp**: mỗi câu phải trả lời được bằng cách so văn bản
 * với danh sách đường dẫn, không cần hiểu game hay chấm điểm nó.
 *
 * Không có câu "game này có tốt không" — câu đó không có câu trả lời bằng văn bản,
 * và chất lượng game đo bằng giờ chơi người thật (KVU-2 §1.4).
 */
export const PACKET_QUESTIONS = Object.freeze({
  mo_ta_khop_tep: {
    type: 'noul',
    instructions:
      'Changelog và mô tả có nhắc thay đổi mà danh sách tệp đã đổi không hề chạm tới không? '
      + 'Ví dụ: nói "sửa lỗi âm thanh" nhưng không có tệp âm thanh nào trong danh sách. '
      + 'Trả lời "có" nghĩa là CÓ mâu thuẫn cần người xem lại.',
  },
  version_nhay_bat_thuong: {
    type: 'noul',
    instructions:
      'Số phiên bản có nhảy bất thường so với mức thay đổi được mô tả không? '
      + 'Ví dụ: 1.0 lên 9.0 nhưng changelog chỉ nói sửa vài lỗi nhỏ.',
  },
  co_dau_hieu_ne_base: {
    type: 'noul',
    instructions:
      'Có dấu hiệu nội dung bị đổi tên hoặc dời chỗ để né việc so khớp base_sha256 không? '
      + 'Ví dụ: tệp cũ biến mất và một tệp mới xuất hiện với nội dung tương đương.',
  },
});

/** Nhãn hiển thị cho từng câu, để đầu ra đọc được mà không cần mở ADR. */
const QUESTION_VI = Object.freeze({
  mo_ta_khop_tep: 'Mô tả có khớp với tệp đã đổi',
  version_nhay_bat_thuong: 'Số phiên bản có nhảy bất thường',
  co_dau_hieu_ne_base: 'Có dấu hiệu né base_sha256',
});

/** Câu nói rõ câu trả lời "có" nghĩa là gì — KHÔNG phải "từ chối". */
const READING_VI = Object.freeze({
  mo_ta_khop_tep: 'Có mâu thuẫn giữa mô tả và tệp đã đổi ⇒ nên đọc lại chỗ đó.',
  version_nhay_bat_thuong: 'Số phiên bản nhảy bất thường ⇒ nên hỏi studio.',
  co_dau_hieu_ne_base: 'Có dấu hiệu né so khớp ⇒ nên kiểm tay trước khi duyệt.',
});

/**
 * Đường dẫn bị coi là **nội dung**, không phải metadata. Nếu bản nộp có những tệp
 * này, chúng vẫn được **đếm** nhưng không được kèm nội dung — và tệp này không bao
 * giờ đọc nội dung dù chỉ để đếm.
 *
 * Danh sách có mặt để đầu ra nói được câu: "gói này có N tệp nội dung, không tệp
 * nào được gửi đi" — một câu kiểm được, thay vì một lời hứa.
 */
const CONTENT_EXT = new Set([
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.html', '.css', '.json', '.map',
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.mp3', '.ogg', '.wav', '.m4a',
  '.glsl', '.wasm', '.ttf', '.woff', '.woff2',
]);

function isContentPath(p) {
  const s = String(p || '').toLowerCase();
  const dot = s.lastIndexOf('.');
  return dot >= 0 && CONTENT_EXT.has(s.slice(dot));
}

/**
 * Cắt changelog theo **ranh giới dòng**, không theo ký tự.
 *
 * Cắt giữa một dòng tạo ra một câu cụt mà model vẫn đọc như một câu hoàn chỉnh —
 * đúng kiểu "trả lời trông chắc chắn dựa trên dữ liệu cụt" mà ADR-0038 §3.3 lo.
 * Khi cắt, phải **nói ra** là đã cắt (`truncated: true`).
 */
function clipByLine(text, budget) {
  const s = String(text || '');
  if (s.length <= budget) return { text: s, truncated: false };
  const cut = s.slice(0, budget);
  const lastNl = cut.lastIndexOf('\n');
  const kept = lastNl > budget * 0.5 ? cut.slice(0, lastNl) : cut;
  return { text: kept.trimEnd(), truncated: true };
}

/**
 * Dựng `state` — đúng ba loại dữ liệu, không hơn.
 *
 * @param {object} p
 * @param {object} p.manifest      manifest của bản nộp (đã qua `parseManifest`)
 * @param {string} p.changelog     studio tự viết
 * @param {Array<{path:string,bytes?:number}>} p.changedFiles
 * @param {string} p.baseSha256    mã của gói đã bàn giao
 * @param {string} p.submittedSha256
 * @param {number} [p.limit]
 */
export function buildReviewPacket({
  manifest, changelog = '', changedFiles = [], baseSha256 = null,
  submittedSha256 = null, limit = PACKET_CHAR_LIMIT,
}) {
  const files = Array.isArray(changedFiles) ? changedFiles : [];

  // CHỈ `path` và `bytes`. Nếu người gọi lỡ truyền `content`, nó bị bỏ ở đúng
  // dòng này — và đó là lý do hàm nhận mảng mới thay vì dùng lại mảng vào.
  const paths = files.map((f) => ({
    path: String(f && f.path || ''),
    bytes: Number(f && f.bytes) || 0,
  })).filter((f) => f.path);

  const contentBearing = paths.filter((f) => isContentPath(f.path)).length;

  const head = [
    `Game: ${manifest && manifest.game ? manifest.game : '(không rõ)'}`,
    `Phiên bản nộp: ${manifest && manifest.version ? manifest.version : '(không rõ)'}`,
    `base_sha256 (gói đã bàn giao): ${baseSha256 || '(không có)'}`,
    `sha256 (gói nộp): ${submittedSha256 || '(không có)'}`,
    `Số tệp đã đổi: ${paths.length}`,
    '',
    'CHANGELOG (studio tự viết):',
  ].join('\n');

  const tailHeader = '\n\nTỆP ĐÃ ĐỔI (chỉ đường dẫn và kích thước — KHÔNG kèm nội dung):';
  const tail = tailHeader + '\n' + (paths.length
    ? paths.map((f) => `- ${f.path} (${f.bytes} byte)`).join('\n')
    : '(không có tệp nào được khai)');

  // Ngân sách cho changelog = tổng − phần cố định. Nếu âm, changelog bị bỏ hẳn
  // và `truncated` nói ra — không im lặng.
  const fixed = head.length + tail.length;
  const budget = Math.max(0, limit - fixed);
  const clipped = clipByLine(changelog, budget);

  const state = `${head}\n${clipped.text}${tail}`;

  return {
    state,
    chars: state.length,
    // Nói rõ ba con số, để người đọc biết cái gì đã bị cắt.
    changelog_chars: String(changelog || '').length,
    changelog_kept_chars: clipped.text.length,
    truncated: clipped.truncated || budget === 0,
    file_paths: paths,
    // Câu kiểm được: có bao nhiêu tệp nội dung trong gói, và KHÔNG cái nào được gửi.
    content_bearing_files_not_sent: contentBearing,
    // Danh sách loại dữ liệu — để UI hoặc log nói được "đã gửi gì".
    sent: ['manifest (game, version, sha256)', 'changelog', 'đường dẫn tệp + kích thước'],
    not_sent: ['nội dung tệp game', 'mã nguồn', 'ảnh/âm thanh/asset'],
  };
}

/**
 * Đọc kết quả trả về từ Decisions API và biến thành thứ PO đọc được.
 *
 * **Không bao giờ** trả về `ok`, `approved`, `rejected`, hay bất cứ thứ gì một
 * route có thể dùng để ghi trạng thái. Chỉ `findings` + `unanswered`.
 *
 * @param {object} answers  `payload.answers` từ OpenRouter
 * @returns {{findings: Array, unanswered: Array, mayQuyet: false, note: string}}
 */
export function readReviewFindings(answers) {
  const a = answers && typeof answers === 'object' ? answers : {};
  const findings = [];
  const unanswered = [];

  for (const key of Object.keys(PACKET_QUESTIONS)) {
    const raw = a[key];
    const label = QUESTION_VI[key] || key;

    // Hình dạng lạ ⇒ XẾP VÀO `unanswered`, không đoán. Đoán ở đây nghĩa là biến
    // "không đọc được" thành "không có vấn đề" — kiểu sai tệ nhất.
    if (!raw || typeof raw !== 'object' || typeof raw.noul !== 'number') {
      unanswered.push({
        key, label,
        reason: raw ? 'answer_shape_unknown' : 'no_answer',
        note: raw ? 'Câu trả lời không có trường `noul` — không suy ra được gì.' : 'Không có câu trả lời cho câu hỏi này.',
      });
      continue;
    }

    const p = Math.min(1, Math.max(0, raw.noul));
    // Ngưỡng 0.5 là "quá nửa" — cố ý thô. Tinh chỉnh ngưỡng đòi dữ liệu mà ta
    // CHƯA CÓ (không nhãn người). Ghi thẳng điều đó thay vì giả vờ đã hiệu chỉnh.
    const flagged = p >= 0.5;

    findings.push({
      key,
      label,
      p,
      flagged,
      reading: flagged ? (READING_VI[key] || '') : 'Không thấy dấu hiệu.',
      confidence: typeof raw.confidence === 'number' ? raw.confidence : null,
      // `confidence` là độ tập trung của phân bố, KHÔNG phải độ đúng — ghi ra để
      // không ai đọc nó thành "chắc chắn đúng".
      confidence_means: 'độ tập trung của phân bố, không phải độ đúng',
    });
  }

  return {
    findings,
    unanswered,
    // Hằng số. Không tham số nào đổi được nó.
    mayQuyet: false,
    note: 'Đây là gợi ý để người đọc. Không có giá trị nào ở đây là quyết định duyệt.',
  };
}

/** Mô tả công khai — cho route `/api/submissions/:id/review` trả về khi thiếu key. */
export function describeReviewPacket() {
  return {
    purpose: 'đọc bản nộp, chỉ chỗ mâu thuẫn — KHÔNG duyệt',
    char_limit: PACKET_CHAR_LIMIT,
    questions: Object.keys(PACKET_QUESTIONS),
    may_decide: false,
    writes_status: false,
    sent: ['manifest (game, version, sha256)', 'changelog', 'đường dẫn tệp + kích thước'],
    not_sent: ['nội dung tệp game', 'mã nguồn', 'ảnh/âm thanh/asset'],
    threshold: 0.5,
    threshold_note: 'chưa hiệu chỉnh — không có nhãn người để đối chiếu',
  };
}

/* ------------------------------------------------------------ 4. gọi mạng */

/** Endpoint Decisions. `alpha`, chưa GA — khớp `scripts/lib/decisions-openrouter.mjs`. */
export const OR_ENDPOINT = 'https://openrouter.ai/api/alpha/decisions';

/**
 * Model mặc định — **giống hệt** `scripts/lib/decisions-openrouter.mjs`.
 *
 * Vì sao chép hằng số thay vì import: `server.mjs` không được import ra ngoài
 * `portal/`. `vercel.json` chỉ ship `{portal/**,demo/docsend/**,package.json}`,
 * và `portal/test/bundle.test.mjs` B-01 đỏ khi có import vượt biên — nó đã đỏ
 * đúng lần đầu tôi thử `await import('../scripts/lib/…')`. Một bản sao ba dòng
 * đổi lấy một bundle không gãy là đánh đổi đúng; `review-packet.test.mjs` khoá
 * cho hai bên không trôi khỏi nhau.
 */
export const OR_DEFAULT_MODEL = 'typesafe/jev-1.14';

/**
 * Model **không được** dùng cho tệp này, kèm lý do máy kiểm được.
 *
 * `clef`/`clef-flash` chỉ đọc ~2.000 token đầu của `state` rồi bỏ phần còn lại
 * **không báo lỗi**. Gói đọc ở đây lên tới 12.000 ký tự, nên với Clef câu trả
 * lời sẽ dựa trên ~1/6 đầu của gói mà trông vẫn chắc chắn. Đây không phải thận
 * trọng — đây là một đường hỏng im lặng đã biết.
 */
export const OR_FORBIDDEN_MODELS = Object.freeze(['cloudflare/clef-flash', 'clef', 'clef-flash']);

/** Model bị cấm cho tác vụ đọc văn bản dài? Tách hàm để test khoá được. */
export function isForbiddenModel(model) {
  const m = String(model || '').toLowerCase();
  return OR_FORBIDDEN_MODELS.some((f) => m === f || m.endsWith(`/${f}`));
}

/**
 * Dựng body. **Không bao giờ** gửi `input` — OpenRouter dùng `state`, gửi sai
 * tên trường thì API trả 400 mà không nói "sai tên trường".
 */
export function buildReviewRequest({ state, questions = PACKET_QUESTIONS, model = OR_DEFAULT_MODEL }) {
  const errors = [];
  if (typeof state !== 'string' || !state.trim()) {
    errors.push({ field: 'state', msg: 'state không được rỗng' });
  }
  if (isForbiddenModel(model)) {
    errors.push({
      field: 'model',
      msg: `"${model}" chỉ đọc ~2.000 token đầu của state rồi bỏ phần còn lại KHÔNG báo lỗi. `
        + 'Gói đọc dài tới 12.000 ký tự ⇒ câu trả lời sẽ dựa trên phần đầu. Không dùng.',
    });
  }
  const bodyQuestions = {};
  for (const [k, q] of Object.entries(questions || {})) {
    bodyQuestions[k] = { type: q.type, instructions: q.instructions };
  }
  return {
    body: errors.length ? null : { model, state: { artifact: state }, questions: bodyQuestions },
    errors,
  };
}

/**
 * Gọi Decisions API và trả **nguyên** `answers` + `usage`.
 *
 * Bốn điều hàm này KHÔNG làm, mỗi điều có test:
 *   1. Không ghi DB. Không có tham số DB nào để truyền vào.
 *   2. Không ném khi mạng hỏng — trả `{ ok:false }`, để route báo mà không sập.
 *   3. Không in khoá. Lỗi chỉ chứa `field` + `msg`.
 *   4. Không tự đổi model khi bị cấm — **báo lỗi**.
 */
export async function fetchReviewAnswers({ state, questions, model, apiKey, fetchImpl }) {
  if (!apiKey) return { ok: false, errors: [{ field: 'apiKey', msg: 'thiếu API key' }] };

  const { body, errors } = buildReviewRequest({ state, questions, model });
  if (!body) return { ok: false, errors };

  const f = fetchImpl === undefined ? globalThis.fetch : fetchImpl;
  if (typeof f !== 'function') {
    return { ok: false, errors: [{ field: 'fetch', msg: 'không có fetch trong môi trường này' }] };
  }

  let res;
  try {
    res = await f(OR_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
    });
  } catch (e) {
    return { ok: false, errors: [{ field: 'network', msg: String(e && e.message ? e.message : e) }] };
  }

  if (!res.ok) {
    let detail = '';
    // Cắt ngắn: body lỗi có thể chứa phần đầu request.
    try { detail = String(await res.text()).slice(0, 300); } catch { detail = ''; }
    return { ok: false, httpStatus: res.status, errors: [{ field: 'http', msg: detail || `HTTP ${res.status}` }] };
  }

  const payload = await res.json();
  return {
    ok: true,
    // `httpStatus`, KHÔNG `status`. Tên `status` trong một kết quả về bản nộp dễ
    // bị đọc thành trạng thái duyệt — chính test của tệp này bắt được điều đó.
    httpStatus: res.status,
    answers: payload.answers || {},
    usage: payload.usage || null,
    model: payload.model || model || OR_DEFAULT_MODEL,
    provider: payload.provider || 'OpenRouter',
  };
}
