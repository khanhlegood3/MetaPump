/**
 * Lưu trữ: bất biến dữ liệu, không phải CRUD.
 * Những gì được kiểm ở đây là thứ sẽ làm hỏng portal một cách âm thầm.
 */
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { openPortal } from '../lib/store.mjs';
import { sharedDb, resetDb } from './_pg.mjs';

let p;
beforeEach(async () => {
  const db = await sharedDb();
  await resetDb(db);
  p = await openPortal({ database: db });
});

const mkPo = async () => p.addMember({ name: 'Owner', role: 'po', kind: 'human' });
const mkDev = async () => p.addMember({ name: 'Dev', role: 'dev', kind: 'human' });
const mkAi = async () => p.addMember({ name: 'Agent', role: 'ai_agent', kind: 'ai', agentName: 'agent-x' });

const baseIssue = (author) => ({
  type: 'feature', title: 'Tính năng thử nghiệm hợp lệ',
  acceptance: 'Có kiểm thử cho happy path.',
  module: 'M11', gate: 'P02',
  author_id: author.id, author_kind: author.kind,
});

describe('thành viên', () => {
  test('id ổn định theo tên+vai trò+loại, thêm lại không tạo trùng', async () => {
    const a = await p.addMember({ name: 'A', role: 'dev', kind: 'human' });
    const b = await p.addMember({ name: 'A', role: 'dev', kind: 'human' });
    assert.equal(a.id, b.id);
    assert.equal((await p.members()).length, 1);
  });

  test('AI lưu được agent_name để truy vết model', async () => {
    const a = await mkAi();
    assert.equal(a.agent_name, 'agent-x');
    assert.equal(a.kind, 'ai');
  });

  test('vai trò lạ bị DB từ chối (CHECK constraint)', async () => {
    await assert.rejects(async () => p.addMember({ name: 'X', role: 'superadmin', kind: 'human' }), /CHECK|constraint/i);
  });
});

describe('issue', () => {
  test('key tuần tự, không nhảy cóc, đệm 4 số', async () => {
    const po = await mkPo();
    const a = await p.createIssue(baseIssue(po));
    const b = await p.createIssue(baseIssue(po));
    assert.equal(a.issue_key, 'MP-0001');
    assert.equal(b.issue_key, 'MP-0002');
  });

  test('tạo issue tự ghi một sự kiện issue.created', async () => {
    const po = await mkPo();
    const i = await p.createIssue(baseIssue(po));
    const ev = await p.events(i.issue_key);
    assert.equal(ev.length, 1);
    assert.equal(ev[0].action, 'issue.created');
  });

  test('loại không hợp lệ bị DB từ chối', async () => {
    const po = await mkPo();
    await assert.rejects(async () => p.createIssue({ ...baseIssue(po), type: 'task' }), /CHECK|constraint/i);
  });

  test('updateIssue chỉ nhận trường trong allowlist', async () => {
    const po = await mkPo();
    const i = await p.createIssue(baseIssue(po));
    await p.updateIssue(i.issue_key, { status: 'in_progress', issue_key: 'HACK-1', author_id: 'x' });
    const after = await p.getIssue(i.issue_key);
    assert.equal(after.status, 'in_progress');
    assert.equal(after.issue_key, i.issue_key, 'không đổi được khoá');
    assert.equal(after.author_id, po.id, 'không đổi được tác giả');
  });

  test('updateIssue với bản vá rỗng không nổ', async () => {
    const po = await mkPo();
    const i = await p.createIssue(baseIssue(po));
    await p.updateIssue(i.issue_key, {});
  });

  test('issue trả về có alias `key` cho tầng lib', async () => {
    const po = await mkPo();
    const i = await p.createIssue(baseIssue(po));
    assert.equal(i.key, i.issue_key);
  });

  test('labels đi qua JSON, không bị mất', async () => {
    const po = await mkPo();
    const i = await p.createIssue({ ...baseIssue(po), labels: ['bug', 'area:m11'] });
    assert.deepEqual((await p.getIssue(i.issue_key)).labels, ['bug', 'area:m11']);
  });

  test('lọc theo nhiều tiêu chí cùng lúc', async () => {
    const po = await mkPo();
    const ai = await mkAi();
    await p.createIssue({ ...baseIssue(po), type: 'bug', gate: 'P04' });
    await p.createIssue({ ...baseIssue(ai), type: 'feature', gate: 'P04', author_kind: 'ai' });
    await p.createIssue({ ...baseIssue(po), type: 'feature', gate: 'P02' });

    assert.equal((await p.listIssues({ type: 'bug' })).length, 1);
    assert.equal((await p.listIssues({ gate: 'P04' })).length, 2);
    assert.equal((await p.listIssues({ gate: 'P04', authorKind: 'ai' })).length, 1);
    assert.equal((await p.listIssues({})).length, 3);
  });
});

describe('nhánh', () => {
  test('gắn nhánh cập nhật luôn issue.branch', async () => {
    const po = await mkPo();
    const i = await p.createIssue(baseIssue(po));
    await p.addBranch({ issueKey: i.issue_key, name: 'feat/mp-0001-x', actorId: po.id, actorKind: 'human', mode: 'simulated' });
    assert.equal((await p.getIssue(i.issue_key)).branch, 'feat/mp-0001-x');
  });

  test('cùng tên nhánh không tạo bản ghi thứ hai', async () => {
    const po = await mkPo();
    const i = await p.createIssue(baseIssue(po));
    await p.addBranch({ issueKey: i.issue_key, name: 'feat/x-1', actorId: po.id, actorKind: 'human', mode: 'simulated' });
    await p.addBranch({ issueKey: i.issue_key, name: 'feat/x-1', actorId: po.id, actorKind: 'human', mode: 'simulated' });
    assert.equal((await p.branches(i.issue_key)).length, 1);
  });

  test('gắn nhánh cho issue không tồn tại bị FK từ chối', async () => {
    const po = await mkPo();
    await assert.rejects(
      async () => p.addBranch({ issueKey: 'MP-9999', name: 'feat/z-1', actorId: po.id, actorKind: 'human', mode: 'simulated' }),
      /foreign key|constraint/i,
    );
  });
});

describe('checklist gate', () => {
  test('pass/null/false phân biệt được (null ≠ false)', async () => {
    const po = await mkPo();
    await p.setGateItem({ gateId: 'P01', itemId: 'P01.1', pass: true, by: po.id });
    await p.setGateItem({ gateId: 'P01', itemId: 'P01.2', pass: false, by: po.id });
    await p.setGateItem({ gateId: 'P01', itemId: 'P01.3', pass: null, by: po.id });

    const r = await p.gateResults('P01');
    assert.equal(r.find((x) => x.id === 'P01.1').pass, true);
    assert.equal(r.find((x) => x.id === 'P01.2').pass, false);
    assert.equal(r.find((x) => x.id === 'P01.3').pass, null);
  });

  test('đánh dấu lại thì ghi đè, không tạo hai dòng', async () => {
    const po = await mkPo();
    await p.setGateItem({ gateId: 'P01', itemId: 'P01.1', pass: true, by: po.id });
    await p.setGateItem({ gateId: 'P01', itemId: 'P01.1', pass: false, evidence: 'chạy lại thấy lỗi', by: po.id });
    const r = await p.gateResults('P01');
    assert.equal(r.length, 1);
    assert.equal(r[0].pass, false);
    assert.equal(r[0].evidence, 'chạy lại thấy lỗi');
  });
});

describe('ký cổng', () => {
  test('ký trả về dạng chuẩn hoá {signedBy, signedAt} — không phải cột thô', async () => {
    const po = await mkPo();
    const s = await p.addSignoff({ gateId: 'P02', actorId: po.id, actorKind: 'human', note: 'ok' });
    assert.equal(s.signedBy, po.id);
    assert.ok(s.signedAt);
    assert.equal('actor_id' in s, false, 'không lộ tên cột thô ra tầng trên');
  });

  test('mỗi cổng chỉ một bản ghi ký', async () => {
    const po = await mkPo();
    await p.addSignoff({ gateId: 'P02', actorId: po.id, actorKind: 'human' });
    await assert.rejects(async () => p.addSignoff({ gateId: 'P02', actorId: po.id, actorKind: 'human' }), /UNIQUE|constraint/i);
  });

  test('cổng chưa ký trả null, không phải undefined', async () => {
    assert.equal(await p.signoff('P05'), null);
  });
});

describe('phiên đăng nhập', () => {
  test('token thô không lưu trong DB — chỉ hash', async () => {
    const po = await mkPo();
    const s = await p.createSession(po.id);
    const row = await p.db.get('SELECT token_hash FROM sessions');
    assert.notEqual(row.token_hash, s.token);
    assert.equal(row.token_hash.length, 64);
  });

  test('token hợp lệ trả đúng người', async () => {
    const po = await mkPo();
    const s = await p.createSession(po.id);
    assert.equal((await p.sessionActor(s.token)).id, po.id);
  });

  test('token sai trả null', async () => {
    assert.equal(await p.sessionActor('gia'), null);
    assert.equal(await p.sessionActor(''), null);
    assert.equal(await p.sessionActor(null), null);
  });

  test('phiên hết hạn bị từ chối', async () => {
    const po = await mkPo();
    const s = await p.createSession(po.id, -1); // hết hạn trong quá khứ
    assert.equal(await p.sessionActor(s.token), null);
  });

  test('hai phiên của cùng một người đều dùng được (không đá nhau)', async () => {
    const po = await mkPo();
    const a = await p.createSession(po.id);
    const b = await p.createSession(po.id);
    assert.equal((await p.sessionActor(a.token)).id, po.id);
    assert.equal((await p.sessionActor(b.token)).id, po.id);
  });
});

describe('sự kiện', () => {
  test('sự kiện sắp theo thứ tự thời gian tăng dần', async () => {
    const po = await mkPo();
    const i = await p.createIssue(baseIssue(po));
    await p.addEvent({ issueKey: i.issue_key, actorId: po.id, actorKind: 'human', action: 'a' });
    await p.addEvent({ issueKey: i.issue_key, actorId: po.id, actorKind: 'human', action: 'b' });
    const ev = (await p.events(i.issue_key)).map((e) => e.action);
    assert.deepEqual(ev, ['issue.created', 'a', 'b']);
  });

  test('recentEvents join được tiêu đề issue', async () => {
    const po = await mkPo();
    await p.createIssue(baseIssue(po));
    const r = await p.recentEvents(5);
    assert.ok(r[0].title);
  });
});
