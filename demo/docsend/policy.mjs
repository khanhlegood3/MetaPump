/**
 * Quyết định "người này có được xem tài liệu này không?" — TÁCH RIÊNG khỏi HTTP.
 *
 * Lý do tách: đây là chỗ dễ sai nhất về bảo mật. Một hàm thuần (pure function)
 * thì test được từng nhánh, và không thể bị "lách" bởi logic routing.
 *
 * Mọi trả về đều có `reason` dạng mã (không phải câu tiếng Việt) để test ổn định
 * và để UI tự dịch. Không trả lý do chi tiết cho người lạ (tránh dò thông tin):
 * ngoài `list` chính chủ, mọi lỗi đều thành `not_found` ở tầng HTTP.
 */

/**
 * @param {object} p
 * @param {object} p.link        dòng share_links
 * @param {object} p.document    dòng documents
 * @param {string} [p.email]     email người xem (đã normalize)
 * @param {string} [p.passcode]  passcode người xem nhập
 * @param {object} [p.viewer]    dòng share_link_viewers nếu đã từng gặp
 * @param {boolean} [p.emailVerified]
 * @param {Date} [p.at]
 * @returns {{ok: boolean, reason: string, mode?: string, needs?: string[]}}
 */
export function evaluateAccess({ link, document, email, passcode, viewer, emailVerified = false, at = new Date(), passcodeOk }) {
  if (!link || !document) return { ok: false, reason: 'not_found' };

  // 1. Trạng thái tài liệu. Chưa được duyệt thì không tồn tại với người ngoài.
  if (document.status !== 'live') return { ok: false, reason: 'not_live' };

  // 2. Trạng thái link.
  if (link.revoked_at) return { ok: false, reason: 'revoked' };
  if (link.expires_at && new Date(link.expires_at) <= at) return { ok: false, reason: 'expired' };
  if (link.max_views !== null && link.max_views !== undefined && link.view_count >= link.max_views) {
    return { ok: false, reason: 'view_limit_reached' };
  }

  // 3. Passcode (áp dụng cho MỌI mode, kể cả public — đây là lớp phòng thủ cộng thêm).
  if (link.passcode_hash) {
    const ok = passcodeOk ? passcodeOk(passcode, link.passcode_hash) : false;
    if (!ok) return { ok: false, reason: 'passcode_required' };
  }

  // 4. Allowlist: có dòng viewer nghĩa là ĐÃ được mời. Không có dòng = người lạ.
  //    (Đừng nhầm `pending_invite` với "chưa mời": đó là "đã mời, chưa xác thực email".)
  if (link.allowlist_only) {
    if (!email) return { ok: false, reason: 'email_required' };
    if (!viewer) return { ok: false, reason: 'not_invited' };
    if (viewer.state === 'blocked') return { ok: false, reason: 'blocked' };
  }

  // 5. Blocklist luôn thắng, kể cả với link public.
  if (viewer && viewer.state === 'blocked') return { ok: false, reason: 'blocked' };

  // 6. Theo mode.
  if (link.mode === 'public') {
    return { ok: true, reason: 'public', mode: 'public' };
  }

  if (link.mode === 'email') {
    if (!email) return { ok: false, reason: 'email_required' };
    if (!emailVerified) return { ok: false, reason: 'email_unverified' };
    return { ok: true, reason: 'email_verified', mode: 'email' };
  }

  if (link.mode === 'private') {
    if (!email) return { ok: false, reason: 'email_required' };
    if (!viewer) return { ok: false, reason: 'not_invited' };
    if (viewer.state === 'blocked') return { ok: false, reason: 'blocked' };
    if (!emailVerified && viewer.state !== 'verified') return { ok: false, reason: 'email_unverified' };
    return { ok: true, reason: 'invited', mode: 'private' };
  }

  return { ok: false, reason: 'not_found' };
}

/** Mã lỗi → thông điệp cho người dùng. Không tiết lộ sự tồn tại của tài liệu. */
export const REASON_MESSAGE = {
  not_found: 'Link không tồn tại hoặc đã bị thu hồi.',
  not_live: 'Tài liệu chưa được duyệt để chia sẻ.',
  revoked: 'Link đã bị thu hồi bởi chủ tài liệu.',
  expired: 'Link đã hết hạn.',
  view_limit_reached: 'Link đã đạt số lượt xem tối đa.',
  passcode_required: 'Cần mã truy cập.',
  email_required: 'Cần nhập email để xem tài liệu này.',
  email_unverified: 'Email chưa được xác thực. Kiểm tra hộp thư để lấy mã.',
  not_invited: 'Email này chưa được mời xem tài liệu.',
  blocked: 'Truy cập bị chặn.',
};

/**
 * Watermark — nội dung in lên từng trang.
 * Chứa danh tính người xem + thời điểm + mã phiên để truy ngược nguồn rò rỉ.
 * KHÔNG chứa IP thô (NFR-S-07); IP chỉ lưu dạng băm.
 */
export function watermarkText({ email, watermarkId, at = new Date(), mode }) {
  const ts = at.toISOString().replace('T', ' ').slice(0, 16) + 'Z';
  const who = email || 'khách ẩn danh';
  return `${who} · ${ts} · ${watermarkId}${mode === 'public' ? ' · link công khai' : ''}`;
}

/** Cảnh báo hiển thị ở UI. Nói đúng sự thật về giới hạn của biện pháp chống copy. */
export const PROTECTION_NOTICE = {
  vi: 'Mọi trang đều in email + thời điểm + mã phiên của bạn. Chặn copy tuyệt đối là không thể trên web — mục tiêu là mọi bản rò rỉ đều truy được về người đã mở.',
};
