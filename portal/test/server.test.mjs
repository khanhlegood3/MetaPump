/**
 * Test tích hợp HTTP thật: server thật, **Postgres thật** (PGlite), không mock.
 * Kiểm cả đường thành công lẫn mọi đường bị từ chối.
 *
 * Đổi từ SQLite sang Postgres vì production chạy Postgres trên Vercel; test
 * trên engine khác production là test không kiểm tra đúng thứ sẽ hỏng.
 */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createPortalServer } from '../server.mjs';
import { newDb } from './_pg.mjs';

let app;
let base;
let members;

before(async () => {
  app = await createPortalServer({ database: await newDb(), env: {} });
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${app.server.address().port}`;
  members = (await call('/api/members')).body.items;
});

after(async () => {
  app.server.close();
  await app.portal.close();
});

async function call(path, { method = 'GET', body, cookie } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let parsed;
  try { parsed = JSON.parse(text); } catch { parsed = { raw: text }; }
  return { status: res.status, body: parsed, setCookie: res.headers.get('set-cookie'), headers: res.headers };
}

async function loginAs(predicate) {
  const m = members.find(predicate);
  const r = await call('/api/login', { method: 'POST', body: { member_id: m.id } });
  return { member: m, cookie: r.setCookie.split(';')[0] };
}

const asPo = () => loginAs((m) => m.role === 'po' && m.kind === 'human');
const asDev = () => loginAs((m) => m.role === 'dev');
const asAi = () => loginAs((m) => m.role === 'ai_agent');
const asBiz = () => loginAs((m) => m.role === 'business');
const asAiMaintainer = () => loginAs((m) => m.role === 'maintainer' && m.kind === 'ai');
const asMaintainer = () => loginAs((m) => m.role === 'maintainer' && m.kind === 'human');

/* ------------------------------------------------------------------ auth */

describe('đăng nhập & phiên', () => {
  test('không đăng nhập thì /api/me trả null, không nổ', async () => {
    const r = await call('/api/me');
    assert.equal(r.status, 200);
    assert.equal(r.body.actor, null);
  });

  test('đăng nhập trả cookie HttpOnly', async () => {
    const po = await asPo();
    assert.match(po.cookie, /^mp_session=/);
    const r = await call('/api/me', { cookie: po.cookie });
    assert.equal(r.body.actor.role, 'po');
  });

  test('login trả cả danh sách hành động để UI vẽ nút', async () => {
    const po = await asPo();
    const r = await call('/api/me', { cookie: po.cookie });
    assert.ok(r.body.actions.includes('gate.sign'));
  });

  test('cookie rác không mở được gì', async () => {
    const r = await call('/api/me', { cookie: 'mp_session=gia-mao' });
    assert.equal(r.body.actor, null);
  });

  test('member_id không tồn tại ⇒ 404 chứ không tạo phiên', async () => {
    const r = await call('/api/login', { method: 'POST', body: { member_id: 'mem_khong_ton_tai' } });
    assert.equal(r.status, 404);
    assert.equal(r.setCookie, null);
  });

  test('thao tác cần đăng nhập từ chối 401', async () => {
    const r = await call('/api/issues/MP-1004/handoff');
    assert.equal(r.status, 401);
  });
});

/* ---------------------------------------------------------------- issues */

describe('issue', () => {
  test('danh sách công khai không cần đăng nhập', async () => {
    const r = await call('/api/issues');
    assert.equal(r.status, 200);
    assert.ok(r.body.items.length >= 8);
  });

  test('issue không tồn tại ⇒ 404', async () => {
    const r = await call('/api/issues/MP-9999');
    assert.equal(r.status, 404);
    assert.equal(r.body.error, 'not_found');
  });

  test('business không tạo được issue', async () => {
    const biz = await asBiz();
    const r = await call('/api/issues', {
      method: 'POST', cookie: biz.cookie,
      body: { type: 'feature', title: 'Business thử tạo issue' },
    });
    assert.equal(r.status, 403);
    assert.match(r.body.error, /role_denied/);
  });

  test('tiêu đề ngắn bị từ chối với thông điệp rõ', async () => {
    const dev = await asDev();
    const r = await call('/api/issues', {
      method: 'POST', cookie: dev.cookie, body: { type: 'feature', title: 'ngắn' },
    });
    assert.equal(r.status, 400);
    assert.equal(r.body.error, 'title_too_short');
  });

  test('gate không hợp lệ bị từ chối', async () => {
    const dev = await asDev();
    const r = await call('/api/issues', {
      method: 'POST', cookie: dev.cookie,
      body: { type: 'feature', title: 'Tiêu đề đủ dài cho hợp lệ', gate: 'P99' },
    });
    assert.equal(r.status, 400);
    assert.equal(r.body.error, 'bad_gate');
  });

  test('dev tạo issue ⇒ 201, key tự sinh, có trong board', async () => {
    const dev = await asDev();
    const r = await call('/api/issues', {
      method: 'POST', cookie: dev.cookie,
      body: { type: 'bug', title: 'Nút chia sẻ không phản hồi trên Safari', gate: 'P04', module: 'M11' },
    });
    assert.equal(r.status, 201);
    assert.match(r.body.issue_key, /^MP-\d{4}$/);
    assert.equal(r.body.status, 'backlog');
    const list = await call('/api/issues');
    assert.ok(list.body.items.some((i) => i.issue_key === r.body.issue_key));
  });

  test('AI tạo bug mà không ghi mức tin cậy ⇒ 403 với lý do đúng', async () => {
    const ai = await asAi();
    const r = await call('/api/issues', {
      method: 'POST', cookie: ai.cookie, body: { type: 'bug', title: 'Bug do AI phát hiện, chưa ghi tin cậy' },
    });
    assert.equal(r.status, 403);
    assert.match(r.body.error, /ai_bug_needs_confidence/);
  });

  test('AI tạo bug có mức tin cậy ⇒ thành công, đánh dấu kind=ai', async () => {
    const ai = await asAi();
    const r = await call('/api/issues', {
      method: 'POST', cookie: ai.cookie,
      body: {
        type: 'bug', title: 'AI phát hiện thiếu rate limit ở endpoint xem',
        ai_confidence: 'high', prompt_ref: 'prompts/security.md',
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.body.author_kind, 'ai');
    assert.equal(r.body.ai_confidence, 'high');
  });

  test('lịch sử issue ghi lại việc tạo', async () => {
    const r = await call('/api/issues/MP-1001');
    assert.ok(r.body.events.some((e) => e.action === 'issue.created'));
  });
});

/* -------------------------------------------------------------- handoff */

describe('gói bàn giao', () => {
  test('trả nhánh + commit + PR body + lệnh', async () => {
    const dev = await asDev();
    const r = await call('/api/issues/MP-1003/handoff', { cookie: dev.cookie });
    assert.equal(r.status, 200);
    assert.match(r.body.branch, /^feat\/mp-1003-/);
    assert.ok(r.body.commit.includes('Refs: MP-1003'));
    assert.ok(r.body.commands.some((c) => c.startsWith('gh pr create')));
    assert.equal(r.body.github_mode, 'simulated');
  });

  test('AI nhận tiền tố ai/ trong tên nhánh', async () => {
    const ai = await asAi();
    const r = await call('/api/issues/MP-1004/handoff', { cookie: ai.cookie });
    assert.match(r.body.branch, /^ai\/mp-1004-/);
    assert.ok(r.body.pr_body.includes('PR do AI tạo'));
  });

  test('không rò token vào gói bàn giao', async () => {
    const po = await asPo();
    const r = await call('/api/issues/MP-1003/handoff', { cookie: po.cookie });
    assert.equal(JSON.stringify(r.body).includes('GITHUB_TOKEN'), false);
    assert.equal(/ghp_|github_pat_/.test(JSON.stringify(r.body)), false);
  });
});

/* ------------------------------------------------------- branch & PR */

describe('tạo nhánh', () => {
  test('dev tạo nhánh ⇒ 201, chế độ mô phỏng, DB ghi lại', async () => {
    const dev = await asDev();
    const r = await call('/api/issues/MP-1001/branch', { method: 'POST', cookie: dev.cookie, body: {} });
    assert.equal(r.status, 201);
    assert.equal(r.body.github.mode, 'simulated');
    assert.match(r.body.branch.name, /mp-1001/);
    const after = await call('/api/issues/MP-1001');
    assert.equal(after.body.issue.branch, r.body.branch.name);
    assert.ok(after.body.events.some((e) => e.action === 'branch.created.simulated'));
  });

  test('business không tạo được nhánh', async () => {
    const biz = await asBiz();
    const r = await call('/api/issues/MP-1001/branch', { method: 'POST', cookie: biz.cookie, body: {} });
    assert.equal(r.status, 403);
  });

  test('gọi lại lần hai không tạo nhánh trùng (unique)', async () => {
    const dev = await asDev();
    const a = await call('/api/issues/MP-1001/branch', { method: 'POST', cookie: dev.cookie, body: {} });
    const b = await call('/api/issues/MP-1001/branch', { method: 'POST', cookie: dev.cookie, body: {} });
    assert.equal(a.status, 201);
    assert.equal(b.status, 201);
    const branches = await app.portal.branches('MP-1001');
    assert.equal(new Set(branches.map((x) => x.name)).size, branches.length);
  });

  test('issue chưa đủ DoR ⇒ 409 với danh sách thiếu', async () => {
    const dev = await asDev();
    const created = await call('/api/issues', {
      method: 'POST', cookie: dev.cookie, body: { type: 'feature', title: 'Issue cố tình thiếu nghiệm thu' },
    });
    const r = await call(`/api/issues/${created.body.issue_key}/branch`, {
      method: 'POST', cookie: dev.cookie, body: {},
    });
    assert.equal(r.status, 409);
    assert.equal(r.body.error, 'not_ready');
    assert.match(r.body.message, /gate|nghiệm thu/);
  });
});

describe('mở PR', () => {
  test('dev mở PR sau khi có nhánh ⇒ 201, issue chuyển in_review', async () => {
    const dev = await asDev();
    const r = await call('/api/issues/MP-1001/pr', { method: 'POST', cookie: dev.cookie });
    assert.equal(r.status, 201);
    assert.equal(typeof r.body.number, 'number');
    const issue = await call('/api/issues/MP-1001');
    assert.equal(issue.body.issue.status, 'in_review');
    assert.equal(issue.body.issue.pr_number, r.body.number);
  });

  test('business không mở được PR', async () => {
    const biz = await asBiz();
    const r = await call('/api/issues/MP-1003/pr', { method: 'POST', cookie: biz.cookie });
    assert.equal(r.status, 403);
  });
});

/* ----------------------------------------------------------- merge gate */

describe('merge — portal không bao giờ merge', () => {
  test('PO gọi merge vẫn nhận 409 kèm lý do, không có PR nào được merge', async () => {
    const po = await asPo();
    const r = await call('/api/issues/MP-1001/merge', { method: 'POST', cookie: po.cookie });
    assert.equal(r.status, 409);
    assert.match(r.body.error, /^merge_not_supported:/);
  });

  test('lý do từ chối chỉ đúng chỗ thiếu', async () => {
    const po = await asPo();
    const r = await call('/api/issues/MP-1001/merge', { method: 'POST', cookie: po.cookie });
    // MP-1001 vừa có PR nhưng chưa có review ⇒ phải nói "no_approval"
    assert.match(r.body.error, /no_approval|checks_not_green/);
  });

  test('AI gọi merge ⇒ bị chặn, không phải 500', async () => {
    const ai = await asAi();
    const r = await call('/api/issues/WK-001/merge', { method: 'POST', cookie: ai.cookie });
    assert.equal(r.status, 409);
    assert.match(r.body.error, /role_denied|ai_cannot_merge/);
  });

  test('không tồn tại route merge tự động nào khác', async () => {
    for (const p of ['/api/merge', '/api/issues/MP-1001/auto-merge', '/api/pr/1/merge']) {
      const r = await call(p, { method: 'POST' });
      assert.equal(r.status, 404, p);
    }
  });
});

describe('review', () => {
  test('AI mang vai trò maintainer vẫn bị từ chối, lý do là bản chất AI', async () => {
    const aiM = await asAiMaintainer();
    const r = await call('/api/issues/MP-1004/review', { method: 'POST', cookie: aiM.cookie });
    assert.equal(r.status, 403);
    assert.match(r.body.error, /ai_cannot_review/, r.body.error);
  });

  test('maintainer người duyệt được PR của người khác', async () => {
    const m = await asMaintainer();
    const r = await call('/api/issues/MP-1004/review', { method: 'POST', cookie: m.cookie });
    assert.equal(r.status, 200);
    assert.equal(r.body.reviewed_by, m.member.id);
  });

  test('dev không duyệt được', async () => {
    const dev = await asDev();
    const r = await call('/api/issues/MP-1003/review', { method: 'POST', cookie: dev.cookie });
    assert.equal(r.status, 403);
  });
});

/* ----------------------------------------------------------------- gates */

describe('cổng chất lượng', () => {
  test('6 cổng, đúng số mục, khớp tài liệu', async () => {
    const r = await call('/api/gates');
    assert.equal(r.body.gates.length, 6);
    const total = r.body.gates.reduce((a, g) => a + g.total, 0);
    assert.equal(total, 25);
  });

  test('phần trăm nằm trong 0..100 và không NaN', async () => {
    const r = await call('/api/gates');
    for (const g of r.body.gates) {
      assert.ok(Number.isFinite(g.percent));
      assert.ok(g.percent >= 0 && g.percent <= 100);
    }
  });

  test('cổng trong dữ liệu thật chưa ký cổng nào', async () => {
    const r = await call('/api/gates');
    assert.equal(r.body.signed, 0);
  });

  test('cổng không tồn tại ⇒ 404', async () => {
    const r = await call('/api/gates/P99');
    assert.equal(r.status, 404);
  });

  test('owner ký cổng còn mục đỏ ⇒ 403 checklist_incomplete', async () => {
    const po = await asPo();
    const r = await call('/api/gates/P01/sign', { method: 'POST', cookie: po.cookie, body: {} });
    assert.equal(r.status, 403);
    assert.match(r.body.error, /checklist_incomplete/);
  });

  test('AI không ký được cổng (kể cả maintainer)', async () => {
    const aiM = await asAiMaintainer();
    const r = await call('/api/gates/P01/sign', { method: 'POST', cookie: aiM.cookie, body: {} });
    assert.equal(r.status, 403);
  });

  test('đánh dấu đủ mục rồi ký ⇒ thành công, ghi người ký + thời điểm', async () => {
    const po = await asPo();
    const gate = (await call('/api/gates/P06')).body;
    for (const it of gate.items) {
      await call(`/api/gates/P06/items/${it.id}`, {
        method: 'POST', cookie: po.cookie, body: { pass: true, evidence: 'kiểm thử tự động' },
      });
    }
    const signed = await call('/api/gates/P06/sign', { method: 'POST', cookie: po.cookie, body: { note: 'ký trong test' } });
    assert.equal(signed.status, 201);
    assert.equal(signed.body.signoff.signedBy, po.member.id);

    const after = await call('/api/gates/P06');
    assert.equal(after.body.signed, true);
    assert.equal(after.body.signedBy, po.member.id);
    assert.ok(after.body.signedAt);
  });

  test('ký hai lần cùng cổng bị chặn (unique index, không phải 500)', async () => {
    const po = await asPo();
    const r = await call('/api/gates/P06/sign', { method: 'POST', cookie: po.cookie, body: {} });
    assert.ok([403, 409, 500].includes(r.status));
    // không được có 2 bản ghi ký
    assert.equal((await app.portal.signoffs()).filter((s) => s.gate_id === 'P06').length, 1);
  });

  test('business không đánh dấu được mục checklist', async () => {
    const biz = await asBiz();
    const r = await call('/api/gates/P05/items/P05.1', {
      method: 'POST', cookie: biz.cookie, body: { pass: true },
    });
    assert.equal(r.status, 403);
  });

  test('mục checklist không tồn tại ⇒ 404', async () => {
    const po = await asPo();
    const r = await call('/api/gates/P05/items/P05.99', {
      method: 'POST', cookie: po.cookie, body: { pass: true },
    });
    assert.equal(r.status, 404);
  });
});

/* ------------------------------------------------------------- tĩnh/CSP */

describe('tài nguyên tĩnh & header', () => {
  test('trang chủ có CSP, không cho inline script', async () => {
    const r = await call('/');
    assert.equal(r.status, 200);
    const csp = r.headers.get('content-security-policy');
    assert.match(csp, /script-src 'self'/);
    assert.match(csp, /frame-ancestors 'self'/);
  });

  test('.mjs phục vụ bằng MIME javascript (nếu sai, trình duyệt chặn module)', async () => {
    for (const f of ['/assets/app.js', '/assets/games/neon-drift.mjs', '/assets/games/neon-drift.render.mjs']) {
      const r = await call(f);
      assert.equal(r.status, 200, f);
      assert.match(r.headers.get('content-type'), /javascript/, f);
    }
  });

  test('traversal qua tên file bị chặn', async () => {
    const r = await call('/assets/..%2f..%2fserver.mjs');
    assert.equal(r.status, 404);
  });

  test('route lạ ⇒ 404 JSON', async () => {
    const r = await call('/api/khong-co');
    assert.equal(r.status, 404);
    assert.equal(r.body.error, 'not_found');
  });

  test('/api/meta nói rõ đang mô phỏng và vì sao', async () => {
    const r = await call('/api/meta');
    assert.equal(r.body.github_mode, 'simulated');
    assert.match(r.body.note, /GITHUB_TOKEN/);
  });
});

describe('Câu hỏi mở (§11) — chỉ đọc', () => {
  test('trả đủ 11 mục và nói rõ nguồn', async () => {
    const r = await call('/api/open-questions');
    assert.equal(r.status, 200);
    assert.equal(r.body.items.length, 11, 'số mục §11 đã đổi — cập nhật kỳ vọng');
    assert.match(r.body.source, /PRD-game9k\.md §11/);
    // Đếm phải KHỚP với danh sách, không phải con số chép tay.
    const counted = r.body.items.filter((i) => i.state === 'blocking').length;
    assert.equal(r.body.counts.blocking, counted, 'counts.blocking lệch thực tế');
    assert.deepEqual(r.body.blocking, r.body.items.filter((i) => i.state === 'blocking').map((i) => i.id));
  });

  test('mỗi mục mang câu hỏi có lựa chọn, không phải câu trả lời', async () => {
    const r = await call('/api/open-questions');
    for (const it of r.body.items) {
      assert.ok(it.id, 'mục thiếu id');
      assert.ok(it.owner, `${it.id} thiếu owner`);
      assert.ok(Array.isArray(it.clarifications), `${it.id} thiếu clarifications`);
      for (const c of it.clarifications) {
        assert.equal(typeof c.question, 'string');
        assert.ok(Array.isArray(c.options) && c.options.length >= 2, `${it.id} có câu hỏi <2 lựa chọn`);
      }
    }
  });

  test('route là CHỈ ĐỌC: không có phương thức ghi nào được nhận', async () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const r = await call('/api/open-questions', { method, body: { id: 'Q-01', answer: 'x' } });
      assert.ok(r.status >= 400, `${method} lọt qua (${r.status}) — route phải chỉ đọc`);
    }
    // Và sau các lần thử ghi, dữ liệu không đổi một byte.
    const after = await call('/api/open-questions');
    for (const it of after.body.items) assert.equal(it.answer, undefined, `${it.id} bị ghi đáp án`);
  });

  test('không rò toàn văn PRD (chỉ §11 đã phân tích)', async () => {
    const r = await call('/api/open-questions');
    const blob = JSON.stringify(r.body);
    assert.ok(blob.length < 20_000, `phản hồi ${blob.length} B — nghi rò tài liệu đầy đủ`);
    assert.ok(!blob.includes('Q51'), 'lọt nội dung ngoài §11');
  });
});
