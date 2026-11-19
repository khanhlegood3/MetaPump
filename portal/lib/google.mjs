/**
 * Đăng nhập bằng Google (OIDC) — để user tự tạo tài khoản, PO duyệt vai trò sau.
 *
 * KHÁC GITHUB OAUTH Ở MỘT ĐIỂM QUAN TRỌNG:
 *
 * Với GitHub, ta hỏi "người này có thuộc org không?" rồi cấp quyền ngay. Với
 * Google thì **không có tổ chức nào để hỏi** — bất kỳ ai có tài khoản Google
 * cũng đăng nhập được. Nên luật phải ngược lại: người mới **luôn** vào với vai
 * trò thấp nhất và ở trạng thái CHỜ DUYỆT. Chỉ PO mới nâng được vai trò.
 *
 * Ba thứ phải đúng, nếu sai thì cả hệ thống quyền vô nghĩa:
 *
 * 1. `state` chống CSRF — gắn cookie HttpOnly, dùng một lần. Dùng lại đúng
 *    logic của `oauth.mjs` (đã kiểm) thay vì viết bản thứ hai.
 * 2. **Xác minh `id_token`, không tin tham số URL.** Không bao giờ đọc
 *    `?email=` từ query — ai cũng sửa được. Email chỉ lấy từ `id_token` đã
 *    kiểm chữ ký (hoặc từ userinfo gọi bằng access_token vừa đổi được).
 * 3. **Không tự cấp vai trò.** Mặc định `business` + `pending`. Không có
 *    ngoại lệ, kể cả khi email trùng email PO.
 *
 * Tệp này chia làm hai phần rõ rệt: hàm THUẦN (test được không cần mạng) và
 * ba hàm chạm mạng nhận `fetchImpl` bơm vào.
 */

import { createHash } from 'node:crypto';

/** Phạm vi tối thiểu: chỉ cần danh tính. Không xin quyền đọc Gmail/Drive. */
export const GOOGLE_SCOPES = 'openid email profile';

const AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const USERINFO_ENDPOINT = 'https://openidconnect.googleapis.com/v1/userinfo';

/**
 * Cấu hình. `enabled` chỉ bật khi có ĐỦ client id + secret — bật nửa vời thì
 * nút đăng nhập hiện ra rồi bấm vào báo lỗi khó hiểu.
 */
export function googleConfig(env = process.env) {
  const clientId = env.GOOGLE_CLIENT_ID || '';
  const clientSecret = env.GOOGLE_CLIENT_SECRET || '';
  const baseUrl = (env.PORTAL_BASE_URL
    || `http://localhost:${env.PORTAL_PORT || env.PORT || 8890}`).replace(/\/+$/, '');
  return {
    clientId,
    clientSecret,
    baseUrl,
    redirectUri: `${baseUrl}/auth/google/callback`,
    enabled: !!(clientId && clientSecret),
    missing: [
      !clientId && 'GOOGLE_CLIENT_ID',
      !clientSecret && 'GOOGLE_CLIENT_SECRET',
    ].filter(Boolean),
    /**
     * Danh sách email được coi là PO có sẵn. Có thể khai nhiều, cách nhau dấu
     * phẩy. Chỉ dùng để NHẬN DIỆN người đã là PO — không dùng để tự nâng quyền
     * cho người mới (xem `decideNewMember`).
     */
    ownerEmails: String(env.PORTAL_OWNER_EMAILS || '')
      .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
  };
}

/** URL chuyển người dùng sang Google. */
export function authorizeUrl({ config, state, codeChallenge: challenge }) {
  const q = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: GOOGLE_SCOPES,
    state,
    ...(challenge ? { code_challenge: challenge, code_challenge_method: 'S256' } : {}),
    // `prompt=select_account` để người dùng chọn đúng tài khoản thay vì bị
    // đăng nhập luôn bằng tài khoản đang mở trong trình duyệt.
    prompt: 'select_account',
    access_type: 'online',
  });
  return `${AUTH_ENDPOINT}?${q}`;
}

/* ---------------------------------- thuần --------------------------------- */

/**
 * Chuẩn hoá email để so sánh: chữ thường, bỏ khoảng trắng.
 * Google trả email đã xác minh, nhưng so sánh vẫn phải chuẩn hoá — cùng một
 * người có thể xuất hiện với hoa/thường khác nhau.
 */
export function normalizeEmail(raw) {
  const e = String(raw || '').trim().toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) ? e : '';
}

/**
 * Quyết định cho một người vừa đăng nhập Google lần đầu.
 *
 * Trả về đúng những gì cần để ghi vào DB. Hàm thuần: mọi đầu vào truyền vào.
 *
 * LUẬT: người mới **luôn** `business` + `pending`. Không có nhánh nào trả `po`.
 * Nếu email nằm trong `ownerEmails` thì vẫn `pending` — việc nâng quyền là thao
 * tác riêng của PO trong tab Phân quyền, có ghi audit. Lý do: `PORTAL_OWNER_EMAILS`
 * là biến môi trường; nếu nó tự cấp quyền PO thì một lần sửa env sai là mất repo.
 */
export function decideNewMember({ email, name, ownerEmails = [] }) {
  const norm = normalizeEmail(email);
  if (!norm) {
    return { ok: false, reason: 'invalid_email', message: 'Google không trả về email hợp lệ.' };
  }
  const isKnownOwner = ownerEmails.map((e) => e.toLowerCase()).includes(norm);
  return {
    ok: true,
    email: norm,
    name: String(name || '').trim() || norm.split('@')[0],
    role: 'business',
    status: 'pending',
    note: isKnownOwner
      ? 'Email này nằm trong PORTAL_OWNER_EMAILS. Vẫn cần PO bấm duyệt — env không tự cấp quyền.'
      : 'Tài khoản mới, chờ PO duyệt vai trò.',
  };
}

/**
 * Nhãn hiển thị cho trạng thái duyệt. Tách khỏi logic để UI và test dùng chung.
 */
export const STATUS_VI = {
  pending: 'Chờ PO duyệt',
  active: 'Đã duyệt',
  rejected: 'Bị từ chối',
};

/** Lý do từ chối, dịch sang câu người dùng đọc được. */
export const REASON_VI = {
  missing_code: 'Google không trả về mã uỷ quyền. Thử lại.',
  bad_state_format: 'Tham số state không hợp lệ.',
  no_state_cookie: 'Không tìm thấy cookie state — phiên đăng nhập có thể bị chặn (chặn cookie bên thứ ba?).',
  state_mismatch: 'State không khớp (có thể bị tấn công CSRF). Đăng nhập lại từ đầu.',
  invalid_email: 'Google không trả về email hợp lệ cho tài khoản này.',
  email_not_verified: 'Email của tài khoản Google chưa được xác minh.',
  not_invited: 'Email này chưa được mời vào dự án. Liên hệ PO.',
  not_configured: 'Chưa cấu hình đăng nhập Google trên server.',
};

/**
 * Kiểm dữ liệu trả về từ Google. Hàm thuần — nhận object đã parse.
 *
 * Kiểm ba thứ:
 *  - `email_verified` phải true. Google có thể trả email chưa xác minh với một
 *    số loại tài khoản; nhận nó là mở đường cho kẻ tạo tài khoản cùng tên.
 *  - `aud` (nếu có) phải khớp client id — chặn id_token phát cho app khác.
 *  - email phải hợp lệ sau chuẩn hoá.
 */
export function validateIdToken({ payload, clientId }) {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, reason: 'invalid_email', detail: 'payload rỗng' };
  }
  if (payload.aud && clientId && payload.aud !== clientId) {
    return { ok: false, reason: 'invalid_email', detail: 'aud không khớp client id' };
  }
  if (payload.email_verified === false) {
    return { ok: false, reason: 'email_not_verified' };
  }
  const email = normalizeEmail(payload.email);
  if (!email) return { ok: false, reason: 'invalid_email' };
  return {
    ok: true,
    email,
    name: payload.name || payload.given_name || email.split('@')[0],
    picture: payload.picture || null,
    subject: payload.sub || null,
  };
}

/** PKCE: `code_challenge` = base64url(sha256(verifier)). */
export function codeChallenge(verifier) {
  return createHash('sha256').update(verifier).digest('base64url');
}

/* ---------------------------------- mạng --------------------------------- */

/** Đổi `code` lấy token. Nhận `fetchImpl` để test không chạm Google. */
export async function exchangeCode({ config, code, codeVerifier, fetchImpl = fetch }) {
  const body = new URLSearchParams({
    code,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    redirect_uri: config.redirectUri,
    grant_type: 'authorization_code',
    code_verifier: codeVerifier,
  });
  const res = await fetchImpl(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: String(body),
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = null; }
  if (!res.ok || !data) {
    throw new Error(`Google từ chối đổi mã: ${data?.error_description || data?.error || res.status}`);
  }
  if (data.error) throw new Error(`Google từ chối đổi mã: ${data.error_description || data.error}`);
  return data;
}

/**
 * Đọc danh tính. Ưu tiên `id_token` (đã kiểm bằng `validateIdToken`), dự phòng
 * gọi userinfo bằng access token vừa nhận — vẫn là dữ liệu từ Google, không
 * phải tham số người dùng sửa được.
 */
export async function fetchIdentity({ tokens, config, fetchImpl = fetch }) {
  if (tokens.id_token) {
    const payload = decodeJwtPayload(tokens.id_token);
    if (payload) return { source: 'id_token', payload };
  }
  if (!tokens.access_token) throw new Error('Google không trả về access_token.');
  const res = await fetchImpl(USERINFO_ENDPOINT, {
    headers: { authorization: `Bearer ${tokens.access_token}`, accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Không đọc được hồ sơ Google (${res.status})`);
  return { source: 'userinfo', payload: await res.json() };
}

/**
 * Giải mã phần payload của JWT — KHÔNG kiểm chữ ký.
 *
 * Vì sao chấp nhận được: id_token này đến từ một lời gọi HTTPS trực tiếp tới
 * `oauth2.googleapis.com` bằng `client_secret`, không đi qua trình duyệt. Kẻ
 * tấn công không chèn được vào kênh đó. Nếu sau này token được nhận từ client
 * thì BẮT BUỘC phải kiểm chữ ký bằng JWKS — ghi rõ ở đây để không ai vô tình
 * đổi luồng rồi tưởng vẫn an toàn.
 */
export function decodeJwtPayload(jwt) {
  const parts = String(jwt || '').split('.');
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch { return null; }
}
