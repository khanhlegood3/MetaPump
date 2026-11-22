/**
 * XSOLLA PAY STATION — lớp lõi thuần hàm. SANDBOX ONLY.
 *
 * BA ĐIỀU PHẢI ĐỌC TRƯỚC KHI SỬA TỆP NÀY
 * ----------------------------------------
 *
 * 1. TỆP NÀY KHÔNG ĐƯỢC PHÉP BÁN GÌ.
 *
 *    `docs/01-requirements/PRD-game9k.md` dòng REQ-M5-009 là **Must**:
 *    "Không cho phép mua bằng thẻ/fiat trong giai đoạn 1 (tránh tranh chấp
 *    chargeback + quy định)". Xsolla Pay Station = thẻ, fiat, chargeback, KYC.
 *
 *    Vì vậy mặc định ở đây là `enabled: false`. Muốn bật phải có ĐỦ ba thứ:
 *    merchant id, API key, và biến `XSOLLA_ENV=sandbox`. Không có "tự bật".
 *
 * 2. KHÔNG CÓ SDK JAVASCRIPT CỦA XSOLLA CHO WEB GAME.
 *
 *    Đo trên `developers.xsolla.com` (2026-11-18): Xsolla SDK 3 là native —
 *    iOS, Android, Unity, Windows. Đường web duy nhất là **Pay Station**:
 *    server gọi `POST /merchants/{merchant_id}/token` rồi mở payment UI
 *    `https://secure.xsolla.com/paystation4/?token=…`.
 *
 *    Nên "áp Xsolla vào SDK" = thêm MỘT lời gọi máy chủ + MỘT iframe, không
 *    phải nhúng thư viện nào. Nói thẳng để không ai đi tìm gói npm không tồn tại.
 *
 * 3. TOKEN LÀ THỨ DUY NHẤT BÁN ĐƯỢC, VÀ NÓ PHẢI SINH Ở MÁY CHỦ.
 *
 *    API key của Xsolla là bí mật thương nhân. Nếu nó xuống trình duyệt thì bất
 *    kỳ ai mở DevTools cũng tạo được token cho đơn hàng của chính họ với giá 0.
 *    `assertNoSecretInUrl()` dưới đây kiểm đúng chuyện đó.
 */

/** Origin của payment UI. Chỉ MỘT giá trị — CSP phải khớp đúng giá trị này. */
export const PAYSTATION_ORIGIN = 'https://secure.xsolla.com';

/** URL mở payment UI. `?token=` là thứ duy nhất được phép đi kèm. */
export const PAYSTATION_URL = `${PAYSTATION_ORIGIN}/paystation4/`;

/** Endpoint tạo token (server → Xsolla). Tài liệu: /api/pay-station §Token. */
export const TOKEN_ENDPOINT = 'https://api.xsolla.com/merchants/{merchant_id}/token';

/**
 * Môi trường. `sandbox` là giá trị DUY NHẤT được chấp nhận trong giai đoạn 1.
 *
 * Vì sao không có `live`: bật live là đảo ngược REQ-M5-009 và kéo theo nghĩa vụ
 * pháp lý (ADR-0003/0011) — hoàn tiền, KYC, thuế, chargeback. Đó là quyết định
 * của PO, không phải của một biến môi trường đặt nhầm.
 */
export const ALLOWED_ENVS = ['sandbox'];

/**
 * Cấu hình có được bật hay không — và nếu không, vì SAO.
 *
 * Trả lý do thay vì chỉ `false`: UI phải nói được "vì chưa có merchant id" khác
 * với "vì PRD cấm". Hai chuyện rất khác nhau với người vận hành.
 */
export function xsollaConfig(env = {}) {
  const merchantId = String(env.XSOLLA_MERCHANT_ID || '').trim();
  const apiKey = String(env.XSOLLA_API_KEY || '').trim();
  const rawEnv = String(env.XSOLLA_ENV || 'sandbox').trim().toLowerCase();
  const projectId = String(env.XSOLLA_PROJECT_ID || '').trim();

  if (!ALLOWED_ENVS.includes(rawEnv)) {
    return {
      enabled: false,
      env: rawEnv,
      reason: 'live_not_allowed',
      message: `XSOLLA_ENV="${rawEnv}" bị từ chối. Giai đoạn 1 chỉ cho phép sandbox `
        + '(REQ-M5-009 cấm fiat). Bật live là một ADR, không phải một biến môi trường.',
    };
  }
  if (!merchantId) {
    return { enabled: false, env: rawEnv, reason: 'no_merchant_id', message: 'Thiếu XSOLLA_MERCHANT_ID.' };
  }
  if (!apiKey) {
    return { enabled: false, env: rawEnv, reason: 'no_api_key', message: 'Thiếu XSOLLA_API_KEY.' };
  }
  return { enabled: true, env: rawEnv, merchantId, apiKey, projectId, reason: null, message: null };
}

/**
 * Kiểm một URL KHÔNG được mang bí mật.
 *
 * Vì sao cần hàm riêng: đây là lỗi mà mắt thường bỏ qua. Một URL như
 * `…/paystation4/?token=abc&api_key=xyz` vẫn "chạy được", và bí mật nằm trong
 * lịch sử trình duyệt, log của proxy, và header `Referer` gửi sang bên thứ ba.
 *
 * Kiểm cả ba dạng: query, fragment, và thông tin đăng nhập trong URL.
 */
export function assertNoSecretInUrl(url) {
  let u;
  try { u = new URL(url); } catch { return { ok: false, reason: 'not_a_url' }; }
  if (u.username || u.password) return { ok: false, reason: 'credentials_in_url' };
  const names = [...u.searchParams.keys()].map((k) => k.toLowerCase());
  const banned = ['api_key', 'apikey', 'key', 'secret', 'token_secret', 'merchant_id', 'authorization'];
  for (const b of banned) {
    if (names.includes(b)) return { ok: false, reason: `secret_param:${b}` };
  }
  if (/#.*(key|secret|token_secret)/i.test(u.hash)) return { ok: false, reason: 'secret_in_fragment' };
  return { ok: true, reason: null };
}

/**
 * Dựng URL payment UI từ token.
 *
 * Ném nếu token rỗng: một payment UI không token là trang lỗi của Xsolla, và
 * người dùng sẽ tưởng portal hỏng.
 */
export function buildPaystationUrl(token) {
  const t = String(token || '').trim();
  if (!t) throw new Error('buildPaystationUrl: token rỗng');
  const url = `${PAYSTATION_URL}?token=${encodeURIComponent(t)}`;
  const check = assertNoSecretInUrl(url);
  if (!check.ok) throw new Error(`buildPaystationUrl: URL chứa bí mật (${check.reason})`);
  return url;
}

/**
 * Dựng thân request tạo token.
 *
 * Ba điểm cố ý:
 *   • `sandbox: true` LUÔN có. Quên nó là giao dịch thật.
 *   • `settings.ui.theme.desktop.header.close_button` = false: nút X của Xsolla
 *     đóng payment UI mà KHÔNG quay về đâu cả, người chơi mất luồng. Portal tự
 *     có nút đóng riêng.
 *   • `user.id` lấy từ phiên portal, KHÔNG lấy từ client — nếu client khai được
 *     user_id thì họ mua hộ người khác và vật phẩm về sai người.
 */
export function buildTokenRequest({ user, purchase, sandbox = true }) {
  const userId = String(user?.id || '').trim();
  const email = String(user?.email || '').trim();
  if (!userId) throw new Error('buildTokenRequest: thiếu user.id (phải lấy từ phiên, không từ client)');
  const sku = String(purchase?.sku || '').trim();
  const amount = Number(purchase?.amount);
  const currency = String(purchase?.currency || 'USD').trim().toUpperCase();
  if (!sku) throw new Error('buildTokenRequest: thiếu sku');
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('buildTokenRequest: amount phải > 0');

  return {
    sandbox: sandbox === true,
    user: { id: { value: userId }, ...(email ? { email: { value: email } } : {}) },
    purchase: {
      items: [{
        sku,
        quantity: 1,
        // `amount` là giá ĐƠN VỊ; Xsolla nhân với quantity. Gửi giá từ client là
        // mở đường cho người chơi tự đặt giá ⇒ giá LUÔN lấy từ danh mục máy chủ.
        price: { amount: amount.toFixed(2), currency },
      }],
    },
    settings: {
      ui: { theme: { desktop: { header: { close_button: false } } } },
    },
  };
}

/**
 * Danh mục vật phẩm. Giá nằm Ở ĐÂY, không nằm ở client.
 *
 * Tất cả đều là vật phẩm tiêu hao trong game, KHÔNG phải token và không đổi ra
 * tiền. Lý do: REQ-M5-009 cấm fiat cho tài sản; bán cosmetic trong game là thứ
 * duy nhất không tạo nghĩa vụ tài chính với người mua.
 */
export const CATALOG = [
  { sku: 'shard_pack_100', name: '100 shard', amount: 1.99, currency: 'USD', kind: 'consumable' },
  { sku: 'frame_gold', name: 'Khung vàng', amount: 4.99, currency: 'USD', kind: 'cosmetic' },
];

export function catalogItem(sku) {
  return CATALOG.find((x) => x.sku === sku) || null;
}

/**
 * Xác thực webhook từ Xsolla.
 *
 * PHẦN KHÓ NHẤT, VÀ LÀ PHẦN DUY NHẤT CẤP ĐƯỢC VẬT PHẨM.
 *
 * Xsolla gửi `POST` tới webhook URL với thân là **JSON đã ký**: header
 * `Authorization: Signature <sha1>` = SHA1 của (thân thô + project secret key).
 * Nghĩa là phải so trên BYTE GỐC — parse lại JSON rồi stringify là hash khác và
 * mọi webhook hợp lệ bị từ chối (hoặc tệ hơn: nếu ta bỏ kiểm, ai cũng cấp được
 * vật phẩm miễn phí).
 *
 * Trả `{ ok, reason }`, KHÔNG ném: webhook handler phải trả 400 cho Xsolla, không
 * được 500 — 500 khiến Xsolla gửi lại mãi.
 */
export function verifyWebhook({ rawBody, signature, secret, timingSafeEqual }) {
  const secretKey = String(secret || '');
  if (!secretKey) return { ok: false, reason: 'no_project_secret', status: 501 };
  const given = String(signature || '').trim().replace(/^Signature\s+/i, '').toLowerCase();
  if (!/^[0-9a-f]{40}$/.test(given)) return { ok: false, reason: 'bad_signature_format', status: 400 };

  const body = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ''), 'utf8');
  const expected = sha1Hex(Buffer.concat([body, Buffer.from(secretKey, 'utf8')]));

  const eq = typeof timingSafeEqual === 'function'
    ? timingSafeEqual
    // So sánh không rò rỉ thời gian: XOR toàn chuỗi thay vì thoát ở ký tự lệch đầu.
    : (a, b) => {
      if (a.length !== b.length) return false;
      let diff = 0;
      for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
      return diff === 0;
    };

  if (!eq(expected, given)) return { ok: false, reason: 'signature_mismatch', status: 401 };
  return { ok: true, reason: null, status: 200 };
}

/**
 * SHA-1 hex. Xsolla dùng SHA-1 cho chữ ký webhook — không phải lựa chọn của ta.
 *
 * VÌ SAO VIẾT TAY thay vì `node:crypto`: tệp này còn phải nạp được ở nơi không
 * có Node (jsdom, và sau này là trình duyệt) mà không cần điều kiện `if`. Một
 * `import 'node:crypto'` ở cấp module làm cả tệp không nạp nổi ở đó — và lỗi
 * hiện ra ở chỗ rất xa nguyên nhân.
 *
 * Đã đối chiếu vector chuẩn: sha1('abc') = a9993e36…89d (có test).
 */
export function sha1Hex(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);

  const ml = bytes.length * 8;
  const withPad = new Uint8Array(((bytes.length + 8) >> 6) * 64 + 64);
  withPad.set(bytes);
  withPad[bytes.length] = 0x80;
  // Độ dài 64-bit big-endian. Dùng hai u32 để không phụ thuộc BigInt.
  const dv = new DataView(withPad.buffer);
  dv.setUint32(withPad.length - 8, Math.floor(ml / 0x100000000));
  dv.setUint32(withPad.length - 4, ml >>> 0);

  let h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE, h3 = 0x10325476, h4 = 0xC3D2E1F0;
  const w = new Uint32Array(80);

  for (let off = 0; off < withPad.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 80; i++) {
      const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16];
      w[i] = (x << 1) | (x >>> 31);
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let i = 0; i < 80; i++) {
      let f, k;
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5A827999; } else if (i < 40) { f = b ^ c ^ d; k = 0x6ED9EBA1; } else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8F1BBCDC; } else { f = b ^ c ^ d; k = 0xCA62C1D6; }
      const t = (((a << 5) | (a >>> 27)) + f + e + k + w[i]) >>> 0;
      e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = t;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
  }
  return [h0, h1, h2, h3, h4].map((v) => v.toString(16).padStart(8, '0')).join('');
}

/**
 * Trạng thái thanh toán sau khi webhook tới — máy trạng thái của một đơn.
 *
 * Vì sao KHÔNG tin `payment.status` từ client: trạng thái chỉ được đổi bởi
 * webhook đã ký. Client chỉ ĐỌC được.
 */
export const ORDER_STATES = ['created', 'paid', 'canceled', 'refunded', 'failed'];

/**
 * Tính trạng thái kế tiếp. Idempotent: cùng webhook tới 3 lần ⇒ vẫn `paid`.
 *
 * Đây là điều kiện để Xsolla gửi lại webhook (họ có làm) không cấp vật phẩm
 * nhiều lần. Trả `{ state, changed, grant }` — `grant` chỉ `true` đúng MỘT lần
 * chuyển sang `paid`, nên chỗ cấp vật phẩm biết có phải cấp hay không.
 */
export function nextOrderState(current, incoming) {
  const from = ORDER_STATES.includes(current) ? current : 'created';
  const to = String(incoming || '').trim();
  if (!ORDER_STATES.includes(to)) {
    return { state: from, changed: false, grant: false, reason: 'unknown_state' };
  }
  // Đã trả tiền rồi thì không quay lại trạng thái trước (webhook tới sai thứ tự).
  if (from === 'paid' && to !== 'refunded') {
    return { state: from, changed: false, grant: false, reason: 'already_paid' };
  }
  if (from === to) return { state: from, changed: false, grant: false, reason: 'same_state' };
  return { state: to, changed: true, grant: to === 'paid' && from !== 'paid', reason: null };
}

/**
 * Mô tả công khai — dùng cho UI và test. Nói thẳng chưa bán được.
 */
export function describeXsolla(env = {}) {
  const cfg = xsollaConfig(env);
  return {
    provider: 'Xsolla Pay Station',
    // Không có SDK JS cho web game. Ghi ra để người đọc không đi tìm.
    web_integration: 'Pay Station (server tạo token → iframe payment UI)',
    origin: PAYSTATION_ORIGIN,
    env: cfg.env,
    enabled: cfg.enabled,
    reason: cfg.reason,
    message: cfg.message,
    // Câu này phải hiện trên UI ở đâu có nút mua.
    not_claimed: [
      'không có SDK JavaScript nào được nhúng — Xsolla SDK 3 là native',
      'chưa bán gì trong giai đoạn 1 (REQ-M5-009 cấm fiat)',
      'không có webhook công khai nào đang bật',
    ],
  };
}
