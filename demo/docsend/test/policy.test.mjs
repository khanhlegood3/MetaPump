/**
 * Test cho hàm quyết định truy cập. Hàm thuần ⇒ test từng nhánh, không cần server.
 * Chạy: node --test demo/docsend/test/
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAccess, watermarkText, REASON_MESSAGE } from '../policy.mjs';
import { hashPasscode, passcodeMatches, sanitizeFilename, countPdfPages, looksLikePdf, shortId } from '../security.mjs';

const DOC = { status: 'live' };
const LINK = (o = {}) => ({
  mode: 'public', revoked_at: null, expires_at: null, max_views: null, view_count: 0,
  passcode_hash: null, allowlist_only: 0, ...o,
});

const allow = (p) => evaluateAccess({ document: DOC, passcodeOk: passcodeMatches, ...p });

test('public: ai có link cũng xem được, không cần email', () => {
  const r = allow({ link: LINK(), document: DOC });
  assert.equal(r.ok, true);
  assert.equal(r.mode, 'public');
});

test('public: đã thu hồi thì chặn, kể cả khi không có email', () => {
  const r = allow({ link: LINK({ revoked_at: '2026-01-01T00:00:00Z' }) });
  assert.deepEqual([r.ok, r.reason], [false, 'revoked']);
});

test('public: hết hạn theo thời điểm, không theo ngày', () => {
  const link = LINK({ expires_at: '2026-06-01T12:00:00Z' });
  assert.equal(allow({ link, at: new Date('2026-06-01T11:59:59Z') }).ok, true);
  assert.deepEqual(
    [allow({ link, at: new Date('2026-06-01T12:00:00Z') }).reason],
    ['expired'],
  );
});

test('public: đạt max_views thì chặn', () => {
  const link = LINK({ max_views: 3, view_count: 3 });
  assert.equal(allow({ link }).reason, 'view_limit_reached');
});

test('email mode: thiếu email ⇒ email_required; có email nhưng chưa xác thực ⇒ email_unverified', () => {
  const link = LINK({ mode: 'email' });
  assert.equal(allow({ link }).reason, 'email_required');
  assert.equal(allow({ link, email: 'a@b.co', emailVerified: false }).reason, 'email_unverified');
  assert.equal(allow({ link, email: 'a@b.co', emailVerified: true }).ok, true);
});

test('private mode: email lạ (không có dòng viewer) bị chặn', () => {
  const link = LINK({ mode: 'private', allowlist_only: 1 });
  assert.equal(allow({ link, email: 'la@x.com' }).reason, 'not_invited');
});

/**
 * Ghi lại một quyết định thiết kế có thể gây tranh cãi:
 * có dòng viewer (email đã được chủ link thêm) được coi là "đã mời", kể cả
 * khi chưa xác thực email. Người lạ (không có dòng nào) KHÔNG tự tạo được dòng.
 * Đổi hành vi này thì phải sửa cả /verify (nơi chặn việc tự tạo dòng).
 */
test('private mode: đã mời nhưng chưa xác thực email ⇒ chỉ còn bước xác thực', () => {
  const link = LINK({ mode: 'private', allowlist_only: 1 });
  const r = allow({ link, email: 'moi@x.com', viewer: { state: 'pending_invite' } });
  assert.equal(r.reason, 'email_unverified');
});

test('private mode: email đã mời + đã xác thực thì xem được', () => {
  const link = LINK({ mode: 'private', allowlist_only: 1 });
  const viewer = { state: 'verified' };
  assert.equal(allow({ link, email: 'ok@fund.vc', viewer, emailVerified: true }).ok, true);
});

test('blocklist thắng mọi mode, kể cả public', () => {
  for (const mode of ['public', 'email', 'private']) {
    const link = LINK({ mode, allowlist_only: mode === 'private' ? 1 : 0 });
    const viewer = { state: 'blocked' };
    const r = allow({ link, email: 'blocked@x.com', viewer, emailVerified: true });
    assert.equal(r.ok, false, mode);
    assert.equal(r.reason, 'blocked', mode);
  }
});

test('passcode là lớp cộng thêm: sai mã thì chặn ở MỌI mode', () => {
  for (const mode of ['public', 'email', 'private']) {
    const link = LINK({ mode, allowlist_only: mode === 'private' ? 1 : 0, passcode_hash: hashPasscode('1234') });
    const viewer = { state: 'verified' };
    const wrong = allow({ link, email: 'a@b.co', viewer, emailVerified: true, passcode: '0000' });
    assert.equal(wrong.reason, 'passcode_required', mode);
    const right = allow({ link, email: 'a@b.co', viewer, emailVerified: true, passcode: '1234' });
    assert.equal(right.ok, true, mode);
  }
});

test('tài liệu chưa duyệt thì không tồn tại với người ngoài', () => {
  for (const status of ['draft', 'in_review', 'approved', 'rejected', 'paused']) {
    const r = evaluateAccess({ link: LINK(), document: { status } });
    assert.equal(r.ok, false, status);
  }
});

test('link không tồn tại ⇒ not_found, không rò thông tin', () => {
  assert.equal(evaluateAccess({ link: null, document: DOC }).reason, 'not_found');
  assert.equal(evaluateAccess({ link: LINK(), document: null }).reason, 'not_found');
});

test('mọi reason đều có thông điệp tiếng Việt cho UI', () => {
  for (const k of ['not_found', 'not_live', 'revoked', 'expired', 'view_limit_reached',
    'passcode_required', 'email_required', 'email_unverified', 'not_invited', 'blocked']) {
    assert.ok(REASON_MESSAGE[k] && REASON_MESSAGE[k].length > 5, k);
  }
});

/* ------------------------------------------------------------- security */

test('passcode: so sánh bằng hash, không lộ độ dài', () => {
  const h = hashPasscode('matkhau');
  assert.equal(passcodeMatches('matkhau', h), true);
  assert.equal(passcodeMatches('matkhsu', h), false);
  assert.equal(passcodeMatches('', h), false);
  assert.equal(passcodeMatches('matkhau', null), false);
});

test('sanitizeFilename chặn path traversal và ký tự điều khiển', () => {
  assert.equal(sanitizeFilename('../../etc/passwd'), 'passwd');
  assert.equal(sanitizeFilename('C:\\Windows\\evil.pdf'), 'evil.pdf');
  assert.equal(sanitizeFilename('../../../'), 'document.pdf');
  assert.equal(sanitizeFilename('báo cáo.pdf'), 'b_o_c_o.pdf');
  assert.ok(sanitizeFilename('a'.repeat(400) + '.pdf').length <= 120);
});

test('looksLikePdf chỉ nhận file có magic bytes %PDF-', () => {
  const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(1000)]);
  assert.equal(looksLikePdf(pdf), true);
  assert.equal(looksLikePdf(Buffer.from('GIF89a' + 'x'.repeat(1000))), false);
  assert.equal(looksLikePdf(Buffer.from('<html>' + 'x'.repeat(1000))), false);
});

test('countPdfPages đếm /Type /Page nhưng không đếm /Type /Pages', () => {
  const pdf = Buffer.from(
    '%PDF-1.4\n1 0 obj << /Type /Pages /Count 2 >> endobj\n' +
    '2 0 obj << /Type /Page /Parent 1 0 R >> endobj\n' +
    '3 0 obj << /Type /Page /Parent 1 0 R >> endobj\n%%EOF\n'
  );
  assert.equal(countPdfPages(pdf), 2);
});

test('watermark chứa danh tính + mốc thời gian + mã phiên, không chứa IP', () => {
  const w = watermarkText({ email: 'a@fund.vc', watermarkId: 'WM-ABCD-1234', at: new Date('2026-11-18T10:30:00Z') });
  assert.match(w, /a@fund\.vc/);
  assert.match(w, /2026-11-18 10:30Z/);
  assert.match(w, /WM-ABCD-1234/);
  assert.doesNotMatch(w, /\d+\.\d+\.\d+\.\d+/);
});

test('shortId không chứa ký tự dễ đọc nhầm (0/O/1/I)', () => {
  for (let i = 0; i < 50; i++) assert.doesNotMatch(shortId(8), /[01OI]/);
});
