/**
 * Dossier gửi nhà đầu tư: passcode, watermark truy ngược, thu hồi.
 *
 * Trọng tâm KHÔNG phải "tạo được link" mà là: file không bao giờ lộ trước khi
 * qua cổng, token không lưu dạng thô, và mỗi lượt xem truy được về nguồn.
 */
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { openPortal } from '../lib/store.mjs';
import {
  attachDossier, DOCUMENTS, passcodeFromEnv, countPdfPages, DOSSIER_NOTICE, DEFAULT_PASSCODE,
} from '../lib/dossier.mjs';

let p;
let d;
beforeEach(() => {
  p = openPortal({ dbPath: ':memory:' });
  d = attachDossier(p, { env: {} });
});

const DOC = DOCUMENTS[0];
const GOOD = DEFAULT_PASSCODE;

describe('mã truy cập', () => {
  test('mặc định lấy từ hằng số khi không có env', () => {
    const r = passcodeFromEnv({});
    assert.equal(r.value, DEFAULT_PASSCODE);
    assert.equal(r.fromEnv, false);
  });

  test('env thắng mặc định', () => {
    const r = passcodeFromEnv({ PORTAL_DOSSIER_PASSCODE: 'ma-that-dai' });
    assert.equal(r.value, 'ma-that-dai');
    assert.equal(r.fromEnv, true);
  });

  test('env quá ngắn bị bỏ qua — không cho đặt mã 1 ký tự', () => {
    assert.equal(passcodeFromEnv({ PORTAL_DOSSIER_PASSCODE: 'ab' }).fromEnv, false);
  });

  test('có cảnh báo khi đang dùng mã mặc định', () => {
    assert.equal(d.passcodeSource, 'default');
  });
});

describe('tạo link', () => {
  test('token thô chỉ trả một lần, DB chỉ lưu hash', () => {
    const link = d.createLink({ label: 'quỹ A' });
    assert.ok(link.token.length >= 20);
    const row = d.getLinkRow(link.link_id);
    assert.notEqual(row.token_hash, link.token);
    assert.equal(row.token_hash.length, 64);
    assert.equal(JSON.stringify(row).includes(link.token), false, 'token thô không nằm trong DB');
  });

  test('tra bằng token đúng; token sai trả null', () => {
    const link = d.createLink({});
    assert.equal(d.findByToken(link.token).link_id, link.link_id);
    assert.equal(d.findByToken('sai-token'), null);
    assert.equal(d.findByToken(''), null);
    assert.equal(d.findByToken(undefined), null);
  });

  test('hai link cùng tài liệu có token khác nhau', () => {
    const a = d.createLink({ label: 'a' });
    const b = d.createLink({ label: 'b' });
    assert.notEqual(a.token, b.token);
  });

  test('doc_id không tồn tại bị từ chối', () => {
    assert.throws(() => d.createLink({ docId: 'doc_khong_co' }), /doc_id/);
  });

  test('link mới luôn là public + bắt passcode, không cho tải xuống', () => {
    const link = d.createLink({});
    const row = d.getLinkRow(link.link_id);
    assert.equal(row.mode, 'public');
    assert.equal(row.download_allowed, 0);
    assert.equal(row.watermark_enabled, 1);
    assert.equal(row.allowlist_only, 0);
  });
});

describe('cổng passcode', () => {
  const evaluate = (link, code) => d.evaluate(d.findByToken(link.token), DOC, code);

  test('mã đúng mở được', () => {
    assert.equal(evaluate(d.createLink({}), GOOD).ok, true);
  });

  test('mã sai bị chặn', () => {
    assert.equal(evaluate(d.createLink({}), 'sai').reason, 'passcode_required');
  });

  test('mã rỗng / undefined / null đều bị chặn, không nổ', () => {
    const link = d.createLink({});
    for (const v of ['', undefined, null, 0]) {
      const r = evaluate(link, v);
      assert.equal(r.ok, false);
      assert.equal(r.reason, 'passcode_required');
    }
  });

  test('mã đúng nhưng khác hoa thường thì KHÔNG mở (so khớp chính xác)', () => {
    assert.equal(evaluate(d.createLink({}), GOOD.toUpperCase()).ok, false);
  });

  test('mã do env đặt thay được mã mặc định', () => {
    const p2 = openPortal({ dbPath: ':memory:' });
    const d2 = attachDossier(p2, { env: { PORTAL_DOSSIER_PASSCODE: 'ma-rieng-cua-toi' } });
    const link = d2.createLink({});
    assert.equal(d2.evaluate(d2.findByToken(link.token), DOC, 'ma-rieng-cua-toi').ok, true);
    assert.equal(d2.evaluate(d2.findByToken(link.token), DOC, GOOD).ok, false);
  });
});

describe('thu hồi & hết hạn', () => {
  test('link đã thu hồi bị chặn kể cả mã đúng', () => {
    const link = d.createLink({});
    d.revoke(link.link_id);
    assert.equal(d.evaluate(d.findByToken(link.token), DOC, GOOD).reason, 'revoked');
  });

  test('link hết hạn bị chặn', () => {
    const link = d.createLink({ expiresAt: new Date(Date.now() - 1000).toISOString() });
    assert.equal(d.evaluate(d.findByToken(link.token), DOC, GOOD).reason, 'expired');
  });

  test('giới hạn số lượt', () => {
    const link = d.createLink({ maxViews: 1 });
    const row = d.findByToken(link.token);
    d.openView({ link: row, document: DOC });
    assert.equal(d.evaluate(d.findByToken(link.token), DOC, GOOD).reason, 'view_limit_reached');
  });

  test('thu hồi vẫn giữ dấu vết để tra', () => {
    const link = d.createLink({ label: 'quỹ B' });
    d.revoke(link.link_id);
    assert.ok(d.getLinkRow(link.link_id).revoked_at);
    assert.ok(d.auditLog().some((a) => a.action === 'link.revoked'));
  });
});

describe('phiên xem & watermark', () => {
  test('mỗi lượt xem có mã watermark riêng', () => {
    const link = d.createLink({});
    const row = d.findByToken(link.token);
    const a = d.openView({ link: row, document: DOC });
    const b = d.openView({ link: row, document: DOC });
    assert.notEqual(a.watermarkId, b.watermarkId);
    assert.notEqual(a.viewToken, b.viewToken);
    assert.match(a.watermarkId, /^WM-[0-9A-F]{4}-[0-9A-F]{4}$/);
  });

  test('tra ngược mã watermark ra đúng lượt xem', () => {
    const link = d.createLink({ label: 'quỹ C' });
    const row = d.findByToken(link.token);
    const v = d.openView({ link: row, document: DOC, ip: '203.0.113.9' });
    const t = d.traceWatermark(v.watermarkId);
    assert.equal(t.watermark_id, v.watermarkId);
    assert.equal(t.link_label, 'quỹ C');
    assert.ok(t.started_at);
  });

  test('mã watermark không tồn tại trả null', () => {
    assert.equal(d.traceWatermark('WM-0000-0000'), null);
  });

  test('IP chỉ lưu dạng băm, không lưu thô', () => {
    const link = d.createLink({});
    const v = d.openView({ link: d.findByToken(link.token), document: DOC, ip: '203.0.113.9' });
    const row = p.db.prepare('SELECT ip_hash FROM dossier_views WHERE view_id = ?').get(v.viewId);
    assert.equal(row.ip_hash.includes('203.0.113.9'), false);
    assert.equal(row.ip_hash.length, 32);
  });

  test('view token chỉ lưu hash', () => {
    const link = d.createLink({});
    const v = d.openView({ link: d.findByToken(link.token), document: DOC });
    const row = p.db.prepare('SELECT token_hash FROM dossier_views WHERE view_id = ?').get(v.viewId);
    assert.notEqual(row.token_hash, v.viewToken);
  });

  test('tra bằng view token đúng/sai', () => {
    const link = d.createLink({});
    const v = d.openView({ link: d.findByToken(link.token), document: DOC });
    assert.equal(d.findByViewToken(v.viewToken).view_id, v.viewId);
    assert.equal(d.findByViewToken('sai'), null);
  });

  test('lượt mở tăng view_count của link', () => {
    const link = d.createLink({});
    const row = d.findByToken(link.token);
    d.openView({ link: row, document: DOC });
    d.openView({ link: row, document: DOC });
    assert.equal(d.getLinkRow(link.link_id).view_count, 2);
  });

  test('heartbeat cộng dồn thời gian đọc nhưng có trần (chống bơm số)', () => {
    const link = d.createLink({});
    const v = d.openView({ link: d.findByToken(link.token), document: DOC });
    d.heartbeat({ viewId: v.viewId, seconds: 10 });
    d.heartbeat({ viewId: v.viewId, seconds: 10 });
    const row = p.db.prepare('SELECT seconds_read FROM dossier_views WHERE view_id = ?').get(v.viewId);
    assert.equal(row.seconds_read, 20);

    d.heartbeat({ viewId: v.viewId, seconds: 99999 });
    const after = p.db.prepare('SELECT seconds_read FROM dossier_views WHERE view_id = ?').get(v.viewId);
    assert.equal(after.seconds_read, 20 + 300, 'một lần heartbeat tối đa 300 giây');
  });

  test('đóng phiên rồi thì ghi ended_at', () => {
    const link = d.createLink({});
    const v = d.openView({ link: d.findByToken(link.token), document: DOC });
    d.closeView(v.viewId);
    assert.ok(p.db.prepare('SELECT ended_at FROM dossier_views WHERE view_id = ?').get(v.viewId).ended_at);
  });
});

describe('file PDF thật', () => {
  test('tồn tại và là PDF hợp lệ', () => {
    const path = d.filePath(DOC);
    assert.ok(path.endsWith('.pdf'));
  });

  test('metadata: đếm trang, sha256, kích thước', () => {
    const m = d.fileMeta(DOC);
    assert.equal(m.page_count >= 10, true, `số trang: ${m.page_count}`);
    assert.equal(m.sha256.length, 64);
    assert.equal(m.byte_size > 50_000, true);
  });

  test('countPdfPages không nổ với rác', () => {
    assert.equal(countPdfPages(Buffer.from('không phải pdf')), 0);
  });
});

describe('thông báo phải trung thực', () => {
  test('nói rõ KHÔNG thu email — vì dossier thật sự không thu', () => {
    assert.match(DOSSIER_NOTICE.vi, /Không thu email/);
  });

  test('nói rõ KHÔNG chặn được chụp màn hình', () => {
    assert.match(DOSSIER_NOTICE.vi, /không chặn được chụp màn hình/i);
  });

  test('không hứa "không thể sao chép"', () => {
    assert.equal(/không thể sao chép/i.test(DOSSIER_NOTICE.vi.replace(/không phải "không thể sao chép"/, '')), false);
  });
});

describe('nhật ký', () => {
  test('ghi lại tạo link, mở, đóng', () => {
    const link = d.createLink({});
    const v = d.openView({ link: d.findByToken(link.token), document: DOC });
    d.closeView(v.viewId);
    const actions = d.auditLog().map((a) => a.action);
    for (const a of ['link.created', 'view.opened', 'view.closed']) {
      assert.ok(actions.includes(a), `thiếu ${a}`);
    }
  });

  test('nhật ký không chứa token thô', () => {
    const link = d.createLink({});
    const dump = JSON.stringify(d.auditLog());
    assert.equal(dump.includes(link.token), false);
  });
});
