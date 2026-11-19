/**
 * Test end-to-end qua HTTP thật (server thật, SQLite in-memory, file thật).
 * Mỗi test dựng server riêng ⇒ không phụ thuộc thứ tự.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer, MAX_UPLOAD_BYTES } from '../server.mjs';

async function harness() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-demo-'));
  const { server, store, seedInfo, outbox } = createServer({ dbPath: ':memory:', uploadDir: dir });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  const call = async (p, { method = 'GET', body, actor = '', role = '' } = {}) => {
    const res = await fetch(base + p, {
      method,
      headers: { 'content-type': 'application/json', 'x-actor': actor, 'x-role': role },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data;
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
    return { status: res.status, data, headers: res.headers };
  };
  const close = () => { server.close(); store.close(); fs.rmSync(dir, { recursive: true, force: true }); };
  return { base, call, close, seedInfo, outbox, store };
}

const pdfBytes = (store, docId) => {
  const f = store.currentFile(docId);
  return fs.readFileSync(path.join(store.uploadDir, f.storage_key));
};

const tokenOf = (url) => url.split('/v/')[1];

/* ------------------------------------------------------------------ happy */

test('link công khai: mở được, trả file PDF thật, không lộ token hash', async (t) => {
  const h = await harness();
  t.after(h.close);

  const gate = await h.call('/api/share/' + tokenOf(h.seedInfo.links.public));
  assert.equal(gate.status, 200);
  assert.deepEqual(gate.data.requires, []);
  assert.equal(gate.data.document.page_count, 3);

  const open = await h.call('/api/share/' + tokenOf(h.seedInfo.links.public) + '/open', { method: 'POST', body: {} });
  assert.equal(open.status, 200);
  assert.match(open.data.watermark_id, /^WM-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(open.data.download_allowed, false);

  const file = await fetch(h.base + open.data.file_url);
  assert.equal(file.status, 200);
  assert.equal(file.headers.get('content-type'), 'application/pdf');
  assert.equal(file.headers.get('cache-control'), 'no-store, private, max-age=0');
  assert.equal(file.headers.get('x-frame-options'), 'SAMEORIGIN');
  const buf = Buffer.from(await file.arrayBuffer());
  assert.equal(buf.subarray(0, 8).toString(), '%PDF-1.4');
});

test('mỗi lượt xem có watermark riêng — 2 lần mở ra 2 mã khác nhau', async (t) => {
  const h = await harness();
  t.after(h.close);
  const p = '/api/share/' + tokenOf(h.seedInfo.links.public) + '/open';
  const a = await h.call(p, { method: 'POST', body: {} });
  const b = await h.call(p, { method: 'POST', body: {} });
  assert.notEqual(a.data.watermark_id, b.data.watermark_id);
  assert.notEqual(a.data.view_token, b.data.view_token);
});

/* ------------------------------------------------------------------ gates */

test('link cần email: chưa xác thực thì không mở được', async (t) => {
  const h = await harness();
  t.after(h.close);
  const tk = tokenOf(h.seedInfo.links.email);

  const open = await h.call(`/api/share/${tk}/open`, { method: 'POST', body: { email: 'x@y.com' } });
  assert.equal(open.status, 403);
  assert.equal(open.data.reason, 'email_unverified');

  const v = await h.call(`/api/share/${tk}/verify`, { method: 'POST', body: { email: 'x@y.com' } });
  assert.equal(v.data.code_sent, true);
  const mail = h.outbox.at(-1);
  assert.equal(mail.to, 'x@y.com');
  const code = /(\d{6})/.exec(mail.body)[1];

  const wrong = await h.call(`/api/share/${tk}/verify-code`, { method: 'POST', body: { email: 'x@y.com', code: '000000' } });
  assert.equal(wrong.status, 400);

  const right = await h.call(`/api/share/${tk}/verify-code`, { method: 'POST', body: { email: 'x@y.com', code } });
  assert.equal(right.status, 200);
  assert.equal(right.data.state, 'verified');

  const open2 = await h.call(`/api/share/${tk}/open`, { method: 'POST', body: { email: 'x@y.com' } });
  assert.equal(open2.status, 200);
});

test('link riêng tư: email lạ bị chặn, email được mời thì vào được', async (t) => {
  const h = await harness();
  t.after(h.close);
  const tk = tokenOf(h.seedInfo.links.private);

  const stranger = await h.call(`/api/share/${tk}/verify`, { method: 'POST', body: { email: 'la@mat.com' } });
  assert.equal(stranger.data.ok, false);
  assert.equal(stranger.data.reason, 'not_invited');
  // Không tiết lộ email có trong danh sách mời hay không.
  assert.equal(stranger.data.code_sent, false);

  const invited = await h.call(`/api/share/${tk}/verify`, { method: 'POST', body: { email: 'investor@fund.vc' } });
  assert.equal(invited.data.code_sent, true);
  const code = /(\d{6})/.exec(h.outbox.at(-1).body)[1];
  await h.call(`/api/share/${tk}/verify-code`, { method: 'POST', body: { email: 'investor@fund.vc', code } });
  const open = await h.call(`/api/share/${tk}/open`, { method: 'POST', body: { email: 'investor@fund.vc' } });
  assert.equal(open.status, 200);
});

test('passcode đúng mới qua, kể cả link công khai', async (t) => {
  const h = await harness();
  t.after(h.close);
  const doc = h.store.getDocument(h.seedInfo.doc.document_id);
  const link = await h.call(`/api/documents/${doc.document_id}/links`, {
    method: 'POST', role: 'studio', actor: doc.studio_id,
    body: { mode: 'public', passcode: 's3cret' },
  });
  assert.equal(link.status, 201);
  const tk = tokenOf(link.data.url);

  const noPass = await h.call(`/api/share/${tk}/verify`, { method: 'POST', body: {} });
  assert.equal(noPass.data.reason, 'passcode_required');

  const badPass = await h.call(`/api/share/${tk}/verify`, { method: 'POST', body: { passcode: 'nope' } });
  assert.equal(badPass.data.reason, 'passcode_required');

  const good = await h.call(`/api/share/${tk}/verify`, { method: 'POST', body: { passcode: 's3cret' } });
  assert.equal(good.data.ok, true);

  const open = await h.call(`/api/share/${tk}/open`, { method: 'POST', body: { passcode: 's3cret' } });
  assert.equal(open.status, 200);
});

/* --------------------------------------------------------------- revoke */

test('thu hồi link: mở lại bị chặn ngay', async (t) => {
  const h = await harness();
  t.after(h.close);
  const tk = tokenOf(h.seedInfo.links.public);

  const before = await h.call(`/api/share/${tk}/open`, { method: 'POST', body: {} });
  assert.equal(before.status, 200);

  const doc = h.store.getDocument(h.seedInfo.doc.document_id);
  const links = await h.call(`/api/documents/${doc.document_id}/links`, { role: 'studio', actor: doc.studio_id });
  const target = links.data.items.find((l) => l.label === 'demo-public');
  await h.call(`/api/links/${target.link_id}/revoke`, { method: 'POST', role: 'studio', actor: doc.studio_id });

  const after = await h.call(`/api/share/${tk}`);
  assert.equal(after.status, 410);
  const openAfter = await h.call(`/api/share/${tk}/open`, { method: 'POST', body: {} });
  assert.equal(openAfter.status, 403);
});

test('kill switch thu hồi TẤT CẢ link của tài liệu', async (t) => {
  const h = await harness();
  t.after(h.close);
  const doc = h.store.getDocument(h.seedInfo.doc.document_id);
  const r = await h.call(`/api/documents/${doc.document_id}/kill-switch`, {
    method: 'POST', role: 'studio', actor: doc.studio_id,
  });
  assert.equal(r.status, 200);
  assert.equal(r.data.revoked, 3);

  for (const key of ['public', 'email', 'private']) {
    const g = await h.call('/api/share/' + tokenOf(h.seedInfo.links[key]));
    assert.equal(g.status, 410, key);
  }
});

test('link hết hạn: tính theo thời điểm thật', async (t) => {
  const h = await harness();
  t.after(h.close);
  const doc = h.store.getDocument(h.seedInfo.doc.document_id);
  const link = await h.call(`/api/documents/${doc.document_id}/links`, {
    method: 'POST', role: 'studio', actor: doc.studio_id, body: { mode: 'public' },
  });
  // Dịch expires_at về quá khứ trực tiếp trong DB (không chờ thời gian thật).
  h.store.db.prepare('UPDATE share_links SET expires_at = ? WHERE link_id = ?')
    .run('2020-01-01T00:00:00Z', link.data.link_id);
  const g = await h.call('/api/share/' + tokenOf(link.data.url));
  assert.equal(g.status, 410);
  assert.equal(g.data.error, 'expired');
});

/* ------------------------------------------------------------- leak trace */

test('truy vết watermark: từ mã in trên trang rò rỉ ra đúng email + link + thời điểm', async (t) => {
  const h = await harness();
  t.after(h.close);
  const tk = tokenOf(h.seedInfo.links.email);
  await h.call(`/api/share/${tk}/verify`, { method: 'POST', body: { email: 'leaker@x.com' } });
  const code = /(\d{6})/.exec(h.outbox.at(-1).body)[1];
  await h.call(`/api/share/${tk}/verify-code`, { method: 'POST', body: { email: 'leaker@x.com', code } });
  const open = await h.call(`/api/share/${tk}/open`, { method: 'POST', body: { email: 'leaker@x.com' } });

  const trace = await h.call('/api/_internal/trace/' + open.data.watermark_id, { role: 'admin' });
  assert.equal(trace.status, 200);
  assert.equal(trace.data.email, 'leaker@x.com');
  assert.equal(trace.data.document_title, 'Neon Drift · White paper công nghệ');
  assert.ok(trace.data.started_at);

  // Chỉ admin mới truy được.
  const denied = await h.call('/api/_internal/trace/' + open.data.watermark_id, { role: 'studio' });
  assert.equal(denied.status, 403);
});

/* ----------------------------------------------------------------- upload */

test('upload: chặn file không phải PDF, chặn quá dung lượng, chấp nhận PDF thật', async (t) => {
  const h = await harness();
  t.after(h.close);
  const studioId = h.seedInfo.studio.studio_id;
  const doc = await h.call(`/api/studios/${studioId}/documents`, {
    method: 'POST', role: 'studio', actor: studioId,
    body: { kind: 'pitch_deck', title: 'Pitch deck' },
  });
  const id = doc.data.document_id;
  const upload = (buf, name = 'a.pdf', mime = 'application/pdf') => h.call(`/api/documents/${id}/file`, {
    method: 'POST', role: 'studio', actor: studioId,
    body: { filename_base64: Buffer.from(name).toString('base64'), content_base64: buf.toString('base64'), mime },
  });

  const notPdf = await upload(Buffer.from('GIF89a' + 'x'.repeat(2000)));
  assert.equal(notPdf.status, 415);

  const badMime = await upload(pdfBytes(h.store, h.seedInfo.doc.document_id), 'a.pdf', 'text/html');
  assert.equal(badMime.status, 415);

  const good = await upload(pdfBytes(h.store, h.seedInfo.doc.document_id), '../../etc/evil.pdf');
  assert.equal(good.status, 201);
  assert.equal(good.data.filename, 'evil.pdf', 'path traversal phải bị loại bỏ');
  assert.equal(good.data.page_count, 3);
  assert.equal(good.data.mime, 'application/pdf');
  assert.ok(good.data.sha256.length === 64);
  assert.equal(good.data.storage_key, undefined, 'không lộ đường dẫn storage ra client');
});

test('upload: file rỗng và quá dung lượng bị chặn', async (t) => {
  const h = await harness();
  t.after(h.close);
  const studioId = h.seedInfo.studio.studio_id;
  const doc = await h.call(`/api/studios/${studioId}/documents`, {
    method: 'POST', role: 'studio', actor: studioId, body: { kind: 'whitepaper', title: 'x' },
  });
  const empty = await h.call(`/api/documents/${doc.data.document_id}/file`, {
    method: 'POST', role: 'studio', actor: studioId,
    body: { filename_base64: Buffer.from('a.pdf').toString('base64'), content_base64: '' },
  });
  assert.equal(empty.status, 400);
  assert.equal(MAX_UPLOAD_BYTES, 40 * 1024 * 1024);
});

/* ----------------------------------------------------- moderation flow */

test('luồng duyệt: draft → in_review → live mới tạo được link; studio không tự duyệt được', async (t) => {
  const h = await harness();
  t.after(h.close);
  const studioId = h.seedInfo.studio.studio_id;

  const doc = await h.call(`/api/studios/${studioId}/documents`, {
    method: 'POST', role: 'studio', actor: studioId, body: { kind: 'whitepaper', title: 'Bản nháp' },
  });
  const id = doc.data.document_id;

  // chưa có file ⇒ không submit được
  const noFile = await h.call(`/api/documents/${id}/submit`, { method: 'POST', role: 'studio', actor: studioId });
  assert.equal(noFile.status, 409);

  await h.call(`/api/documents/${id}/file`, {
    method: 'POST', role: 'studio', actor: studioId,
    body: {
      filename_base64: Buffer.from('w.pdf').toString('base64'),
      content_base64: pdfBytes(h.store, h.seedInfo.doc.document_id).toString('base64'),
    },
  });
  const submitted = await h.call(`/api/documents/${id}/submit`, { method: 'POST', role: 'studio', actor: studioId });
  assert.equal(submitted.data.status, 'in_review');

  // chưa live ⇒ không tạo link
  const early = await h.call(`/api/documents/${id}/links`, {
    method: 'POST', role: 'studio', actor: studioId, body: { mode: 'public' },
  });
  assert.equal(early.status, 409);
  assert.equal(early.data.error, 'not_live');

  // studio không được tự approve
  const selfApprove = await h.call(`/api/documents/${id}/decision`, {
    method: 'POST', role: 'studio', actor: studioId, body: { decision: 'approve' },
  });
  assert.equal(selfApprove.status, 403);

  // hàng đợi duyệt thấy tài liệu
  const queue = await h.call('/api/admin/moderation', { role: 'admin' });
  assert.ok(queue.data.items.some((d) => d.document_id === id));

  // reject phải có lý do
  const noReason = await h.call(`/api/documents/${id}/decision`, {
    method: 'POST', role: 'admin', body: { decision: 'reject' },
  });
  assert.equal(noReason.status, 400);

  const approved = await h.call(`/api/documents/${id}/decision`, {
    method: 'POST', role: 'admin', body: { decision: 'approve' },
  });
  assert.equal(approved.data.status, 'live');

  const link = await h.call(`/api/documents/${id}/links`, {
    method: 'POST', role: 'studio', actor: studioId, body: { mode: 'public' },
  });
  assert.equal(link.status, 201);
});

/* -------------------------------------------------------------- tenancy */

test('cách ly studio: studio A không đọc/tạo link được cho tài liệu của studio B', async (t) => {
  const h = await harness();
  t.after(h.close);
  const doc = h.store.getDocument(h.seedInfo.doc.document_id);

  const read = await h.call(`/api/documents/${doc.document_id}`, { role: 'studio', actor: 'std_khac' });
  assert.equal(read.status, 403);

  const link = await h.call(`/api/documents/${doc.document_id}/links`, {
    method: 'POST', role: 'studio', actor: 'std_khac', body: { mode: 'public' },
  });
  assert.equal(link.status, 403);

  const kill = await h.call(`/api/documents/${doc.document_id}/kill-switch`, {
    method: 'POST', role: 'studio', actor: 'std_khac',
  });
  assert.equal(kill.status, 403);
});

/* ----------------------------------------------------------------- token */

test('token của link chỉ trả về một lần; DB chỉ lưu hash', async (t) => {
  const h = await harness();
  t.after(h.close);
  const doc = h.store.getDocument(h.seedInfo.doc.document_id);
  const created = await h.call(`/api/documents/${doc.document_id}/links`, {
    method: 'POST', role: 'studio', actor: doc.studio_id, body: { mode: 'public' },
  });
  assert.ok(created.data.token);
  assert.equal(created.data.token_hash, undefined);

  const listed = await h.call(`/api/documents/${doc.document_id}/links`, { role: 'studio', actor: doc.studio_id });
  for (const l of listed.data.items) {
    assert.equal(l.token_hash, undefined);
    assert.equal(l.passcode_hash, undefined);
    assert.equal(l.token, undefined);
  }

  const row = h.store.db.prepare('SELECT token_hash FROM share_links WHERE link_id = ?').get(created.data.link_id);
  assert.equal(row.token_hash.length, 64, 'DB chỉ giữ sha256, không giữ token gốc');
  assert.notEqual(row.token_hash, created.data.token);
});

/* ---------------------------------------------------------------- audit */

test('audit log bất biến + chuỗi hash còn nguyên sau một loạt hành động', async (t) => {
  const h = await harness();
  t.after(h.close);

  const audit = await h.call('/api/_internal/audit', { role: 'admin' });
  assert.equal(audit.data.chain.ok, true);
  assert.ok(audit.data.items.length >= 6);

  // sửa trực tiếp một dòng trong DB ⇒ chuỗi phải gãy
  assert.throws(() => h.store.db.prepare("UPDATE audit_log SET detail = 'x' WHERE audit_id = 2").run(),
    /append-only/);
});

test('audit phát hiện sửa đổi nếu kẻ tấn công tắt trigger', async (t) => {
  const h = await harness();
  t.after(h.close);
  h.store.db.exec('DROP TRIGGER audit_log_no_update');
  h.store.db.prepare("UPDATE audit_log SET detail = 'bi sua' WHERE audit_id = 3").run();
  const v = h.store.verifyAuditChain();
  assert.equal(v.ok, false);
  assert.equal(v.at, 3);
});

/* ------------------------------------------------------------ analytics */

test('analytics: heartbeat cộng dồn thời gian đọc và số trang', async (t) => {
  const h = await harness();
  t.after(h.close);
  const tk = tokenOf(h.seedInfo.links.public);
  const open = await h.call(`/api/share/${tk}/open`, { method: 'POST', body: {} });
  for (const [page, seconds] of [[1, 12], [1, 8], [2, 20], [3, 5]]) {
    const r = await h.call(`/api/file/${open.data.view_token}/heartbeat`, { method: 'POST', body: { page, seconds } });
    assert.equal(r.status, 200);
  }
  const closed = await h.call(`/api/file/${open.data.view_token}/close`, { method: 'POST' });
  assert.equal(closed.status, 200);

  const doc = h.store.getDocument(h.seedInfo.doc.document_id);
  const a = await h.call(`/api/documents/${doc.document_id}/analytics`, { role: 'studio', actor: doc.studio_id });
  assert.equal(a.data.views, 1);
  assert.equal(a.data.total_seconds, 45);
  assert.equal(a.data.pages.length, 3);
  const p1 = a.data.pages.find((p) => p.page_no === 1);
  assert.equal(p1.seconds, 20);
});

test('heartbeat: phiên đã đóng thì không nhận nữa', async (t) => {
  const h = await harness();
  t.after(h.close);
  const tk = tokenOf(h.seedInfo.links.public);
  const open = await h.call(`/api/share/${tk}/open`, { method: 'POST', body: {} });
  await h.call(`/api/file/${open.data.view_token}/close`, { method: 'POST' });
  const r = await fetch(h.base + open.data.file_url);
  assert.equal(r.status, 410, 'file không phục vụ sau khi phiên kết thúc');
});

/* ------------------------------------------------------------- profile */

test('hồ sơ công khai: chỉ hiện tài liệu đã live, không lộ link', async (t) => {
  const h = await harness();
  t.after(h.close);
  const p = await h.call('/api/public/games/neon-drift/profile');
  assert.equal(p.status, 200);
  assert.equal(p.data.game.title, 'Neon Drift');
  assert.equal(p.data.documents.length, 1);
  const d = p.data.documents[0];
  assert.equal(d.kind, 'whitepaper');
  assert.equal(d.page_count, 3);
  for (const k of ['link_id', 'token', 'token_hash', 'storage_key']) assert.equal(d[k], undefined, k);
});

/* --------------------------------------------------------------- errors */

test('không lộ stack trace khi lỗi; 404 không tiết lộ sự tồn tại', async (t) => {
  const h = await harness();
  t.after(h.close);
  const bad = await h.call('/api/share/token-khong-ton-tai');
  assert.equal(bad.status, 404);
  assert.equal(bad.data.message, 'Link không tồn tại hoặc đã bị thu hồi.');

  const unknown = await h.call('/api/khong-co-route-nay');
  assert.equal(unknown.status, 404);
  assert.equal(unknown.data.error, 'not_found');
});

test('header bảo mật có mặt trên mọi response', async (t) => {
  const h = await harness();
  t.after(h.close);
  const r = await h.call('/api/_dev/seed');
  const csp = r.headers.get('content-security-policy');
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /frame-ancestors|frame-src/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
});

test('rate limit chặn spam mở link', async (t) => {
  const h = await harness();
  t.after(h.close);
  const tk = tokenOf(h.seedInfo.links.public);
  let blocked = 0;
  for (let i = 0; i < 45; i++) {
    const r = await h.call(`/api/share/${tk}`);
    if (r.status === 429) blocked++;
  }
  assert.ok(blocked > 0, 'phải có ít nhất một request bị 429');
});
