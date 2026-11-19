/**
 * Đăng nhập GitHub OAuth — thay cho "chọn thành viên" của bản demo.
 *
 * BA THỨ PHẢI ĐÚNG, NẾU SAI THÌ CẢ HỆ THỐNG QUYỀN VÔ NGHĨA:
 *
 * 1. `state` chống CSRF. Không kiểm state ⇒ kẻ tấn công gửi nạn nhân một
 *    callback URL của tài khoản khác và nạn nhân bị đăng nhập nhầm danh tính.
 *    State phải gắn với trình duyệt (cookie HttpOnly) và dùng MỘT LẦN.
 *
 * 2. Kiểm `login` thuộc đúng tổ chức. Chỉ "đăng nhập GitHub thành công" KHÔNG
 *    đủ — bất kỳ ai có tài khoản GitHub cũng đăng nhập được. Phải gọi API
 *    thành viên của org (hoặc kiểm team) rồi mới cấp vai trò.
 *
 * 3. **Không tự cấp vai trò `po`.** Đăng nhập xong chỉ được vai trò thấp nhất
 *    (`business`, tức chỉ đọc). Nâng quyền là hành động riêng của PO, có ghi
 *    nhật ký. Nếu OAuth tự cấp `po` thì một lỗ hổng OAuth = mất toàn bộ repo.
 *
 * Các hàm quyết định là THUẦN. Chỉ ba hàm chạm mạng (`exchangeCode`,
 * `fetchViewer`, `checkOrgMembership`) và đều nhận `fetchImpl` bơm vào — nhờ vậy
 * test kiểm được mọi nhánh từ chối mà không cần GitHub thật.
 */

/** Phạm vi tối thiểu. `read:org` để đọc được thành viên tổ chức. */
export const OAUTH_SCOPES = 'read:user read:org';


export function oauthConfig(env = process.env) {
  const clientId = env.GITHUB_OAUTH_CLIENT_ID || '';
  const clientSecret = env.GITHUB_OAUTH_CLIENT_SECRET || '';
  const org = env.PORTAL_OAUTH_ORG || '';
  const baseUrl = (env.PORTAL_BASE_URL || `http://localhost:${env.PORT || 8890}`).replace(/\/+$/, '');
  return {
    clientId,
    clientSecret,
    org,
    baseUrl,
    redirectUri: `${baseUrl}/auth/github/callback`,
    // Bật chỉ khi có ĐỦ client id, secret và org. Thiếu một thứ ⇒ tắt hẳn,
    // không "bật nửa vời" để rồi ai cũng đăng nhập được mà không ai thuộc org.
    enabled: !!(clientId && clientSecret && org),
    /** Vì sao tắt — hiển thị cho người vận hành, không đoán mò. */
    missing: [
      !clientId && 'GITHUB_OAUTH_CLIENT_ID',
      !clientSecret && 'GITHUB_OAUTH_CLIENT_SECRET',
      !org && 'PORTAL_OAUTH_ORG',
    ].filter(Boolean),
  };
}

/** URL để chuyển người dùng sang GitHub. */
export function authorizeUrl({ config, state }) {
  const q = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    scope: OAUTH_SCOPES,
    state,
    allow_signup: 'false',
  });
  return `https://github.com/login/oauth/authorize?${q}`;
}

/**
 * Đổi `code` lấy access token. ĐÂY LÀ HÀM DUY NHẤT GỌI MẠNG trong tệp này.
 * `fetchImpl` bơm vào để test không chạm GitHub.
 */
export async function exchangeCode({ config, code, fetchImpl = fetch }) {
  const res = await fetchImpl('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      redirect_uri: config.redirectUri,
    }),
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = null; }
  if (!res.ok || !data || data.error) {
    throw new Error(`GitHub từ chối đổi mã: ${(data && (data.error_description || data.error)) || res.status}`);
  }
  return data.access_token;
}

/** Lấy hồ sơ người dùng. Cũng gọi mạng — tách riêng để test bơm bản giả. */
export async function fetchViewer({ token, fetchImpl = fetch }) {
  const res = await fetchImpl('https://api.github.com/user', {
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'user-agent': 'metapump-portal',
    },
  });
  if (!res.ok) throw new Error(`Không đọc được hồ sơ GitHub (${res.status})`);
  const u = await res.json();
  return { login: u.login, name: u.name || u.login, id: u.id, avatar: u.avatar_url };
}

/**
 * Kiểm tư cách thành viên tổ chức.
 *
 * Dùng endpoint `/orgs/{org}/members/{login}`: trả 204 nếu là thành viên,
 * 404 nếu không. Đây là cách chắc chắn nhất — đọc danh sách thành viên có thể
 * bị giới hạn quyền và trả về danh sách rỗng một cách im lặng.
 *
 * Nếu org là tổ chức RIÊNG TƯ, GitHub có thể trả 404 cho cả thành viên thật khi
 * token thiếu scope. Khi đó ta trả `unknown` thay vì `false` — thà từ chối và
 * báo rõ, còn hơn cho vào rồi tưởng đã kiểm.
 */
export async function checkOrgMembership({ token, org, login, fetchImpl = fetch }) {
  if (!org) return { member: false, reason: 'no_org_configured' };
  const res = await fetchImpl(`https://api.github.com/orgs/${encodeURIComponent(org)}/members/${encodeURIComponent(login)}`, {
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'user-agent': 'metapump-portal',
    },
  });
  if (res.status === 204) return { member: true, reason: 'member' };
  if (res.status === 404) return { member: false, reason: 'not_member' };
  if (res.status === 403 || res.status === 401) {
    return { member: false, reason: 'cannot_verify', detail: `HTTP ${res.status}` };
  }
  return { member: false, reason: 'cannot_verify', detail: `HTTP ${res.status}` };
}

/**
 * Vai trò cấp cho người vừa đăng nhập.
 *
 * LUÔN là `business` (chỉ đọc). Không có ngoại lệ, không "nếu là owner thì...".
 * Việc nâng vai trò là thao tác riêng của PO, ghi nhật ký, và không thể làm
 * bằng cách sửa URL callback.
 */
export function roleOnFirstLogin() {
  return 'business';
}

/** State phải đủ dài và ngẫu nhiên mạnh. */
export function isValidState(state) {
  return typeof state === 'string' && /^[A-Za-z0-9_-]{24,}$/.test(state);
}

/**
 * Kiểm một callback một cách đầy đủ. Hàm thuần: mọi đầu vào được truyền vào.
 * Trả `{ ok, reason, actor }`.
 */
export function validateCallback({ stateFromQuery, stateFromCookie, code }) {
  if (!code) return { ok: false, reason: 'missing_code' };
  if (!isValidState(stateFromQuery)) return { ok: false, reason: 'bad_state_format' };
  if (!stateFromCookie) return { ok: false, reason: 'no_state_cookie' };
  // So sánh chuỗi có độ dài cố định — chống tấn công thời gian.
  if (stateFromQuery.length !== stateFromCookie.length) return { ok: false, reason: 'state_mismatch' };
  let diff = 0;
  for (let i = 0; i < stateFromQuery.length; i++) {
    diff |= stateFromQuery.charCodeAt(i) ^ stateFromCookie.charCodeAt(i);
  }
  if (diff !== 0) return { ok: false, reason: 'state_mismatch' };
  return { ok: true, reason: 'ok' };
}

export const REASON_VI = {
  missing_code: 'GitHub không trả về mã uỷ quyền. Thử lại.',
  bad_state_format: 'Tham số state không hợp lệ.',
  no_state_cookie: 'Không tìm thấy cookie state — phiên đăng nhập có thể đã bị chặn.',
  state_mismatch: 'State không khớp (có thể bị tấn công CSRF). Đăng nhập lại từ đầu.',
  not_member: 'Tài khoản GitHub này không thuộc tổ chức được cấp quyền.',
  cannot_verify: 'Không kiểm được tư cách thành viên tổ chức (token thiếu scope hoặc org riêng tư). Liên hệ quản trị.',
  no_org_configured: 'Chưa cấu hình tổ chức.',
};
