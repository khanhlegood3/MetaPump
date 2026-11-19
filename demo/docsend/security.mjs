/**
 * Tiện ích bảo mật cho demo "Hồ sơ dự án" (DocSend-style).
 *
 * Nguyên tắc: mọi thứ nhạy cảm đều được BĂM trước khi lưu.
 * - token của share link: DB chỉ giữ sha256(token) ⇒ lộ DB cũng không mở được link.
 * - IP người xem: chỉ giữ sha256(ip + salt), không lưu IP thô (NFR-S-07).
 * - passcode: sha256(salt + passcode), so sánh bằng timingSafeEqual.
 */
import crypto from 'node:crypto';

const SALT = process.env.DEMO_SALT || 'demo-only-salt-change-in-production';

export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');

/** Mã ngắn in lên watermark để truy ngược một phiên xem. Bỏ các ký tự dễ đọc nhầm. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function shortId(len = 8) {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

export function hashIp(ip) {
  return sha256(`${SALT}:ip:${ip || 'unknown'}`).slice(0, 32);
}

export function hashPasscode(passcode) {
  return sha256(`${SALT}:pass:${passcode}`);
}

export function passcodeMatches(passcode, storedHash) {
  if (!passcode || !storedHash) return false;
  const a = Buffer.from(hashPasscode(passcode));
  const b = Buffer.from(storedHash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isValidEmail(email) {
  const e = normalizeEmail(email);
  return e.length <= 254 && /^[^@\s]+@[^@\s.]+\.[^@\s]{2,}$/.test(e);
}

export function domainOf(email) {
  return normalizeEmail(email).split('@')[1] || '';
}

/**
 * Chỉ giữ tên file, bỏ mọi thành phần đường dẫn. Chặn `../../etc/passwd`
 * và các ký tự điều khiển. Không tin `filename` từ client.
 */
export function sanitizeFilename(name) {
  const base = String(name || 'document.pdf').split(/[/\\]/).pop() || 'document.pdf';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  return (cleaned || 'document.pdf').slice(0, 120);
}

/** Đếm trang bằng heuristic trên byte PDF. Đủ cho demo; production dùng thư viện parse thật. */
export function countPdfPages(buf) {
  const text = buf.toString('latin1');
  const matches = text.match(/\/Type\s*\/Page(?![s])/g);
  return matches ? matches.length : 0;
}

export function looksLikePdf(buf) {
  // %PDF- ở đầu file; đọc cả phần đuôi vì nhiều PDF có header hơi lệch.
  return buf.length > 800 && buf.subarray(0, 1024).toString('latin1').includes('%PDF-');
}

export class RateLimiter {
  constructor(limit, windowMs) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.hits = new Map();
  }
  take(key) {
    const now = Date.now();
    const rec = this.hits.get(key);
    if (!rec || now > rec.resetAt) {
      this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
      return { ok: true, remaining: this.limit - 1 };
    }
    if (rec.count >= this.limit) return { ok: false, retryAfterMs: rec.resetAt - now };
    rec.count += 1;
    return { ok: true, remaining: this.limit - rec.count };
  }
}

/** Hash chain cho audit log: mỗi dòng phụ thuộc dòng trước ⇒ sửa 1 dòng là lệch toàn bộ. */
export function chainHash(prevHash, payload) {
  return sha256(`${prevHash}|${payload}`);
}
