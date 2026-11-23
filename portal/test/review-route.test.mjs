/**
 * Test HTTP cho route `GET /api/submissions/:id/review`.
 *
 * Điều quan trọng nhất ở đây KHÔNG phải "gọi được". Nó là: **route này không ghi
 * gì cả.** Một tính năng "chỉ đọc" mà lỡ ghi trạng thái thì đã trở thành đường
 * duyệt thứ hai — đúng thứ ADR-0038 §5.1 cấm và `game-handoff-invariant.test.mjs`
 * canh.
 *
 * Vì vậy mỗi test dưới đây đều đọc lại bản nộp từ DB sau khi gọi route.
 */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';

import { openDatabase } from '../lib/sql.mjs';
import { createPortalServer } from '../server.mjs';

const ENV = { PORTAL_DB: ':memory:' };
let app;
let base;
const S = {};
const SUB = {};

after(async () => { if (app) await new Promise((r) => app.server.close(r)); });

const H = (who) => ({ 'x-session': S[who] });
const J = (who) => ({ ...H(who), 'content-type': 'application/json' });

async function boot() {
  if (app) return;
  const db = await openDatabase({ env: ENV });
  // KHÔNG có OPENROUTER_API_KEY trong env ⇒ test nhánh "chưa cấu hình".
  app = await createPortalServer({ database: db, env: ENV, doSeed: false });
  await new Promise((r) => app.server.listen(8978, '127.0.0.1', r));
  base = 'http://127.0.0.1:8978';
  for (const [key, name, role, kind] of [
    ['dev', 'Dev', 'dev', 'human'],
    ['studio', 'Studio K', 'business', 'human'],
    ['po', 'Portal Admin', 'po', 'human'],
    ['ai', 'AI Reviewer', 'ai_agent', 'ai'],
  ]) {
    const m = await app.portal.addMember({ name, role, kind });
    S[key] = (await app.portal.createSession(m.id)).token;
    S[`${key}_id`] = m.id;
  }

  // Dev tải gói TRƯỚC — `latest_issued` chỉ có sau khi gói được phát hành.
  const dl = await fetch(`${base}/api/games/neon_drift/source`, { headers: H('dev') });
  assert.equal(dl.status, 200, 'cần phát hành gói bàn giao trước khi nộp');

  // Tạo một bản nộp THẬT qua HTTP — dùng đúng đường nghiệp vụ, không chèn DB
  // tay, để test không kiểm một trạng thái mà production không tạo ra được.
  const hf = await (await fetch(`${base}/api/games/neon_drift/handoff`)).json();
  const r = await fetch(`${base}/api/games/neon_drift/submissions`, {
    method: 'POST', headers: J('studio'),
    body: JSON.stringify({
      manifest: {
        game: 'neon_drift', version: '2.0', base_sha256: hf.latest_issued.sha256,
        changelog: 'Sửa lỗi âm thanh khi nhảy và thêm một màn mới.',
        files: [{ path: 'game/main.js', bytes: 9000 }, { path: 'game/level3.json', bytes: 1200 }],
      },
      sha256: 'sha-ban-2-0', file_count: 2, bytes: 10200, target_env: 'staging1',
    }),
  });
  assert.equal(r.status, 201, 'cần một bản nộp hợp lệ để test');
  SUB.id = (await r.json()).submission.id;
}

describe('GET /api/submissions/:id/review — chỉ đọc', () => {
  test('chưa đăng nhập ⇒ 401', async () => {
    await boot();
    const r = await fetch(`${base}/api/submissions/${SUB.id}/review`);
    assert.equal(r.status, 401);
  });

  test('studio (không có quyền duyệt) ⇒ 403', async () => {
    await boot();
    const r = await fetch(`${base}/api/submissions/${SUB.id}/review`, { headers: H('studio') });
    assert.equal(r.status, 403);
  });

  test('AI KHÔNG được gọi — gợi ý này phục vụ người duyệt', async () => {
    await boot();
    const r = await fetch(`${base}/api/submissions/${SUB.id}/review`, { headers: H('ai') });
    assert.equal(r.status, 403);
  });

  test('không có bản nộp ⇒ 404, không 500', async () => {
    await boot();
    const r = await fetch(`${base}/api/submissions/sub_khong_ton_tai/review`, { headers: H('po') });
    assert.equal(r.status, 404);
  });

  test('thiếu OPENROUTER_API_KEY ⇒ 200 + configured:false, KHÔNG 500', async () => {
    await boot();
    const r = await fetch(`${base}/api/submissions/${SUB.id}/review`, { headers: H('po') });
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.configured, false);
    // Phải nói rõ phạm vi, không chỉ im lặng trả rỗng.
    assert.equal(j.spec.may_decide, false);
    assert.equal(j.spec.writes_status, false);
    assert.ok(j.spec.not_sent.includes('mã nguồn'));
    // Và phải nói rằng không có gì bị chặn.
    assert.match(j.note, /không có gì bị chặn/);
  });

  test('BẤT BIẾN: gọi route 3 lần ⇒ bản nộp VẪN `in_review`', async () => {
    await boot();
    const before = await app.portal.getHandoff(SUB.id);
    assert.equal(before.status, 'in_review');

    for (let i = 0; i < 3; i++) {
      const r = await fetch(`${base}/api/submissions/${SUB.id}/review`, { headers: H('po') });
      assert.equal(r.status, 200);
    }

    const after = await app.portal.getHandoff(SUB.id);
    assert.equal(after.status, 'in_review', 'route đọc đã đổi trạng thái — đó là đường duyệt thứ hai');
    // Và không ai bị ghi là người quyết.
    assert.equal(after.decidedBy, before.decidedBy);
    assert.equal(after.decidedAt, before.decidedAt);
  });

  test('BẤT BIẾN: không tạo bản ghi nào trong game_handoffs', async () => {
    await boot();
    const n0 = Number((await app.portal.db.get('SELECT count(*) AS n FROM game_handoffs')).n);
    await fetch(`${base}/api/submissions/${SUB.id}/review`, { headers: H('po') });
    const n1 = Number((await app.portal.db.get('SELECT count(*) AS n FROM game_handoffs')).n);
    assert.equal(n1, n0, 'route đọc đã tạo bản ghi');
  });
});

describe('gói đọc — nội dung KHÔNG rời khỏi máy', () => {
  test('DB không lưu nội dung tệp, nên route không thể gửi nó', async () => {
    await boot();
    // Đây là ranh giới của ADR-0038 §3.3, thi hành bằng SCHEMA chứ không bằng
    // lời hứa: `game_handoffs` chỉ có `manifest` (chữ) và các cột số.
    const cols = await app.portal.db.all('SELECT * FROM game_handoffs WHERE handoff_id = ?', SUB.id);
    const row = cols[0];
    assert.ok(row, 'phải có bản ghi');
    const asText = JSON.stringify(row);
    // Không cột nào mang nội dung mã nguồn.
    assert.ok(!asText.includes('function '), 'DB có vẻ chứa mã nguồn');
    assert.ok(!asText.includes('base64'), 'DB có vẻ chứa dữ liệu nhúng');
    // Manifest chỉ có đường dẫn + kích thước.
    const m = JSON.parse(row.manifest);
    assert.deepEqual(Object.keys(m.files[0]).sort(), ['bytes', 'path']);
  });
});
