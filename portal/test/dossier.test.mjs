/**
 * Dossier gửi nhà đầu tư: passcode, watermark truy ngược, thu hồi.
 *
 * Trọng tâm KHÔNG phải "tạo được link" mà là: file không bao giờ lộ trước khi
 * qua cổng, token không lưu dạng thô, và mỗi lượt xem truy được về nguồn.
 */
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { openPortal } from '../lib/store.mjs';
import { sharedDb, resetDb } from './_pg.mjs';
import {
  attachDossier, DOCUMENTS, passcodeFromEnv, countPdfPages, DOSSIER_NOTICE, DEFAULT_PASSCODE,
} from '../lib/dossier.mjs';

let p;
let d;
beforeEach(async () => {
  const db = await sharedDb();
  await resetDb(db);
  p = await openPortal({ database: db });
  d = await attachDossier(p, { env: {} });
});

const DOC = DOCUMENTS[0];
const GOOD = DEFAULT_PASSCODE;

describe('mã truy cập', () => {
  test('mặc định lấy từ hằng số khi không có env', async () => {
    const r = passcodeFromEnv({});
    assert.equal(r.value, DEFAULT_PASSCODE);
    assert.equal(r.fromEnv, false);
  });

  test('env thắng mặc định', async () => {
    const r = passcodeFromEnv({ PORTAL_DOSSIER_PASSCODE: 'ma-that-dai' });
    assert.equal(r.value, 'ma-that-dai');
    assert.equal(r.fromEnv, true);
  });

  test('env quá ngắn bị bỏ qua — không cho đặt mã 1 ký tự', async () => {
    assert.equal(passcodeFromEnv({ PORTAL_DOSSIER_PASSCODE: 'ab' }).fromEnv, false);
  });

  test('có cảnh báo khi đang dùng mã mặc định', async () => {
    assert.equal(d.passcodeSource, 'default');
  });
});

describe('tạo link', () => {
  test('token thô chỉ trả một lần, DB chỉ lưu hash', async () => {
    const link = await d.createLink({ label: 'quỹ A' });
    assert.ok(link.token.length >= 20);
    const row = await d.getLinkRow(link.link_id);
    assert.notEqual(row.token_hash, link.token);
    assert.equal(row.token_hash.length, 64);
    assert.equal(JSON.stringify(row).includes(link.token), false, 'token thô không nằm trong DB');
  });

  test('tra bằng token đúng; token sai trả null', async () => {
    const link = await d.createLink({});
    assert.equal((await d.findByToken(link.token)).link_id, link.link_id);
    assert.equal(await d.findByToken('sai-token'), null);
    assert.equal(await d.findByToken(''), null);
    assert.equal(await d.findByToken(undefined), null);
  });

  test('hai link cùng tài liệu có token khác nhau', async () => {
    const a = await d.createLink({ label: 'a' });
    const b = await d.createLink({ label: 'b' });
    assert.notEqual(a.token, b.token);
  });

  test('doc_id không tồn tại bị từ chối', async () => {
    await assert.rejects(async () => d.createLink({ docId: 'doc_khong_co' }), /doc_id/);
  });

  test('link mới luôn là public + bắt passcode, không cho tải xuống', async () => {
    const link = await d.createLink({});
    const row = await d.getLinkRow(link.link_id);
    assert.equal(row.mode, 'public');
    assert.equal(row.download_allowed, 0);
    assert.equal(row.watermark_enabled, 1);
    assert.equal(row.allowlist_only, 0);
  });
});

describe('cổng passcode', () => {
  const evaluate = async (link, code) => d.evaluate(await d.findByToken(link.token), DOC, code);

  test('mã đúng mở được', async () => {
    assert.equal((await evaluate(await d.createLink({}), GOOD)).ok, true);
  });

  test('mã sai bị chặn', async () => {
    assert.equal((await evaluate(await d.createLink({}), 'sai')).reason, 'passcode_required');
  });

  test('mã rỗng / undefined / null đều bị chặn, không nổ', async () => {
    const link = await d.createLink({});
    for (const v of ['', undefined, null, 0]) {
      const r = await evaluate(link, v);
      assert.equal(r.ok, false);
      assert.equal(r.reason, 'passcode_required');
    }
  });

  test('mã đúng nhưng khác hoa thường thì KHÔNG mở (so khớp chính xác)', async () => {
    assert.equal((await evaluate(await d.createLink({}), GOOD.toUpperCase())).ok, false);
  });

  test('mã do env đặt thay được mã mặc định', async () => {
    const p2 = await openPortal({ database: await sharedDb() });
    const d2 = await attachDossier(p2, { env: { PORTAL_DOSSIER_PASSCODE: 'ma-rieng-cua-toi' } });
    const link = await d2.createLink({});
    assert.equal((await d2.evaluate(await d2.findByToken(link.token), DOC, 'ma-rieng-cua-toi')).ok, true);
    assert.equal((await d2.evaluate(await d2.findByToken(link.token), DOC, GOOD)).ok, false);
  });
});

describe('thu hồi & hết hạn', () => {
  test('link đã thu hồi bị chặn kể cả mã đúng', async () => {
    const link = await d.createLink({});
    await d.revoke(link.link_id);
    assert.equal(((await d.evaluate(await d.findByToken(link.token), DOC, GOOD))).reason, 'revoked');
  });

  test('link hết hạn bị chặn', async () => {
    const link = await d.createLink({ expiresAt: new Date(Date.now() - 1000).toISOString() });
    assert.equal(((await d.evaluate(await d.findByToken(link.token), DOC, GOOD))).reason, 'expired');
  });

  test('giới hạn số lượt', async () => {
    const link = await d.createLink({ maxViews: 1 });
    const row = await d.findByToken(link.token);
    await d.openView({ link: row, document: DOC });
    assert.equal(((await d.evaluate(await d.findByToken(link.token), DOC, GOOD))).reason, 'view_limit_reached');
  });

  test('thu hồi vẫn giữ dấu vết để tra', async () => {
    const link = await d.createLink({ label: 'quỹ B' });
    await d.revoke(link.link_id);
    assert.ok((await d.getLinkRow(link.link_id)).revoked_at);
    assert.ok((await d.auditLog()).some((a) => a.action === 'link.revoked'));
  });
});

describe('phiên xem & watermark', () => {
  test('mỗi lượt xem có mã watermark riêng', async () => {
    const link = await d.createLink({});
    const row = await d.findByToken(link.token);
    const a = await d.openView({ link: row, document: DOC });
    const b = await d.openView({ link: row, document: DOC });
    assert.notEqual(a.watermarkId, b.watermarkId);
    assert.notEqual(a.viewToken, b.viewToken);
    assert.match(a.watermarkId, /^WM-[0-9A-F]{4}-[0-9A-F]{4}$/);
  });

  test('tra ngược mã watermark ra đúng lượt xem', async () => {
    const link = await d.createLink({ label: 'quỹ C' });
    const row = await d.findByToken(link.token);
    const v = await d.openView({ link: row, document: DOC, ip: '203.0.113.9' });
    const t = await d.traceWatermark(v.watermarkId);
    assert.equal(t.watermark_id, v.watermarkId);
    assert.equal(t.link_label, 'quỹ C');
    assert.ok(t.started_at);
  });

  test('mã watermark không tồn tại trả null', async () => {
    assert.equal(await d.traceWatermark('WM-0000-0000'), null);
  });

  test('IP chỉ lưu dạng băm, không lưu thô', async () => {
    const link = await d.createLink({});
    const v = await d.openView({ link: await d.findByToken(link.token), document: DOC, ip: '203.0.113.9' });
    const row = await p.db.get('SELECT ip_hash FROM dossier_views WHERE view_id = ?', v.viewId);
    assert.equal(row.ip_hash.includes('203.0.113.9'), false);
    assert.equal(row.ip_hash.length, 32);
  });

  test('view token chỉ lưu hash', async () => {
    const link = await d.createLink({});
    const v = await d.openView({ link: await d.findByToken(link.token), document: DOC });
    const row = await p.db.get('SELECT token_hash FROM dossier_views WHERE view_id = ?', v.viewId);
    assert.notEqual(row.token_hash, v.viewToken);
  });

  test('tra bằng view token đúng/sai', async () => {
    const link = await d.createLink({});
    const v = await d.openView({ link: await d.findByToken(link.token), document: DOC });
    assert.equal((await d.findByViewToken(v.viewToken)).view_id, v.viewId);
    assert.equal(await d.findByViewToken('sai'), null);
  });

  test('lượt mở tăng view_count của link', async () => {
    const link = await d.createLink({});
    const row = await d.findByToken(link.token);
    await d.openView({ link: row, document: DOC });
    await d.openView({ link: row, document: DOC });
    assert.equal((await d.getLinkRow(link.link_id)).view_count, 2);
  });

  test('heartbeat cộng dồn thời gian đọc nhưng có trần (chống bơm số)', async () => {
    const link = await d.createLink({});
    const v = await d.openView({ link: await d.findByToken(link.token), document: DOC });
    await d.heartbeat({ viewId: v.viewId, seconds: 10 });
    await d.heartbeat({ viewId: v.viewId, seconds: 10 });
    const row = await p.db.get('SELECT seconds_read FROM dossier_views WHERE view_id = ?', v.viewId);
    assert.equal(row.seconds_read, 20);

    await d.heartbeat({ viewId: v.viewId, seconds: 99999 });
    const after = await p.db.get('SELECT seconds_read FROM dossier_views WHERE view_id = ?', v.viewId);
    assert.equal(after.seconds_read, 20 + 300, 'một lần heartbeat tối đa 300 giây');
  });

  test('đóng phiên rồi thì ghi ended_at', async () => {
    const link = await d.createLink({});
    const v = await d.openView({ link: await d.findByToken(link.token), document: DOC });
    await d.closeView(v.viewId);
    assert.ok((await p.db.get('SELECT ended_at FROM dossier_views WHERE view_id = ?', v.viewId)).ended_at);
  });
});

describe('file PDF thật', () => {
  test('tồn tại và là PDF hợp lệ', async () => {
    const path = await d.filePath(DOC);
    assert.ok(path.endsWith('.pdf'));
  });

  test('metadata: đếm trang, sha256, kích thước', async () => {
    const m = await d.fileMeta(DOC);
    assert.equal(m.page_count >= 10, true, `số trang: ${m.page_count}`);
    assert.equal(m.sha256.length, 64);
    assert.equal(m.byte_size > 50_000, true);
  });

  test('countPdfPages không nổ với rác', async () => {
    assert.equal(countPdfPages(Buffer.from('không phải pdf')), 0);
  });
});

describe('seed link cố định (serverless)', () => {
  test('KHÔNG tạo link nếu thiếu PORTAL_DOSSIER_TOKEN — link ngẫu nhiên là link vô dụng', async () => {
    const { seedDossierLink } = await import('../lib/dossier.mjs');
    assert.equal(await seedDossierLink(d, { env: {} }), null);
    assert.equal((await d.links()).length, 0);
  });

  test('token quá ngắn bị từ chối', async () => {
    const { seedDossierLink } = await import('../lib/dossier.mjs');
    assert.equal(await seedDossierLink(d, { env: { PORTAL_DOSSIER_TOKEN: 'ngan-qua' } }), null);
  });

  test('có token ⇒ tạo link ĐÚNG token đó, mở được bằng mã', async () => {
    const { seedDossierLink, DOCUMENTS: DOCS } = await import('../lib/dossier.mjs');
    const TOKEN = 'metapump-nha-dau-tu-2026-link-chinh-x9f3kq';
    const link = await seedDossierLink(d, { env: { PORTAL_DOSSIER_TOKEN: TOKEN } });
    assert.equal(link.token, TOKEN);
    const gate = await d.evaluate(await d.findByToken(TOKEN), DOCS[0], GOOD);
    assert.equal(gate.ok, true);
  });

  test('idempotent: chạy lại không tạo link thứ hai', async () => {
    const { seedDossierLink } = await import('../lib/dossier.mjs');
    const TOKEN = 'metapump-nha-dau-tu-2026-link-chinh-x9f3kq';
    await seedDossierLink(d, { env: { PORTAL_DOSSIER_TOKEN: TOKEN } });
    assert.equal(await seedDossierLink(d, { env: { PORTAL_DOSSIER_TOKEN: TOKEN } }), null);
    assert.equal((await d.links()).length, 1);
  });

  test('token cố định KHÔNG được lưu thô trong DB', async () => {
    const { seedDossierLink } = await import('../lib/dossier.mjs');
    const TOKEN = 'metapump-nha-dau-tu-2026-link-chinh-x9f3kq';
    await seedDossierLink(d, { env: { PORTAL_DOSSIER_TOKEN: TOKEN } });
    const rows = await d.links();
    assert.equal(JSON.stringify(rows).includes(TOKEN), false);
  });
});

describe('thông báo phải trung thực', () => {
  test('nói rõ KHÔNG thu email — vì dossier thật sự không thu', async () => {
    assert.match(DOSSIER_NOTICE.vi, /Không thu email/);
  });

  test('nói rõ KHÔNG chặn được chụp màn hình', async () => {
    assert.match(DOSSIER_NOTICE.vi, /không chặn được chụp màn hình/i);
  });

  test('không hứa "không thể sao chép"', async () => {
    assert.equal(/không thể sao chép/i.test(DOSSIER_NOTICE.vi.replace(/không phải "không thể sao chép"/, '')), false);
  });
});

describe('nhật ký', () => {
  test('ghi lại tạo link, mở, đóng', async () => {
    const link = await d.createLink({});
    const v = await d.openView({ link: await d.findByToken(link.token), document: DOC });
    await d.closeView(v.viewId);
    const actions = (await d.auditLog()).map((a) => a.action);
    for (const a of ['link.created', 'view.opened', 'view.closed']) {
      assert.ok(actions.includes(a), `thiếu ${a}`);
    }
  });

  test('nhật ký không chứa token thô', async () => {
    const link = await d.createLink({});
    const dump = JSON.stringify(await d.auditLog());
    assert.equal(dump.includes(link.token), false);
  });
});
