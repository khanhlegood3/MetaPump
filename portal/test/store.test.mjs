/**
 * Lưu trữ: bất biến dữ liệu, không phải CRUD.
 * Những gì được kiểm ở đây là thứ sẽ làm hỏng portal một cách âm thầm.
 */
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { openPortal } from '../lib/store.mjs';

let p;
beforeEach(() => { p = openPortal({ dbPath: ':memory:' }); });

const mkPo = () => p.addMember({ name: 'Owner', role: 'po', kind: 'human' });
const mkDev = () => p.addMember({ name: 'Dev', role: 'dev', kind: 'human' });
const mkAi = () => p.addMember({ name: 'Agent', role: 'ai_agent', kind: 'ai', agentName: 'agent-x' });

const baseIssue = (author) => ({
  type: 'feature', title: 'Tính năng thử nghiệm hợp lệ',
  acceptance: 'Có kiểm thử cho happy path.',
  module: 'M11', gate: 'P02',
  author_id: author.id, author_kind: author.kind,
});

describe('thành viên', () => {
  test('id ổn định theo tên+vai trò+loại, thêm lại không tạo trùng', () => {
    const a = p.addMember({ name: 'A', role: 'dev', kind: 'human' });
    const b = p.addMember({ name: 'A', role: 'dev', kind: 'human' });
    assert.equal(a.id, b.id);
    assert.equal(p.members().length, 1);
  });

  test('AI lưu được agent_name để truy vết model', () => {
    const a = mkAi();
    assert.equal(a.agent_name, 'agent-x');
    assert.equal(a.kind, 'ai');
  });

  test('vai trò lạ bị DB từ chối (CHECK constraint)', () => {
    assert.throws(() => p.addMember({ name: 'X', role: 'superadmin', kind: 'human' }), /CHECK|constraint/i);
  });
});

describe('issue', () => {
  test('key tuần tự, không nhảy cóc, đệm 4 số', () => {
    const po = mkPo();
    const a = p.createIssue(baseIssue(po));
    const b = p.createIssue(baseIssue(po));
    assert.equal(a.issue_key, 'MP-0001');
    assert.equal(b.issue_key, 'MP-0002');
  });

  test('tạo issue tự ghi một sự kiện issue.created', () => {
    const po = mkPo();
    const i = p.createIssue(baseIssue(po));
    const ev = p.events(i.issue_key);
    assert.equal(ev.length, 1);
    assert.equal(ev[0].action, 'issue.created');
  });

  test('loại không hợp lệ bị DB từ chối', () => {
    const po = mkPo();
    assert.throws(() => p.createIssue({ ...baseIssue(po), type: 'task' }), /CHECK|constraint/i);
  });

  test('updateIssue chỉ nhận trường trong allowlist', () => {
    const po = mkPo();
    const i = p.createIssue(baseIssue(po));
    p.updateIssue(i.issue_key, { status: 'in_progress', issue_key: 'HACK-1', author_id: 'x' });
    const after = p.getIssue(i.issue_key);
    assert.equal(after.status, 'in_progress');
    assert.equal(after.issue_key, i.issue_key, 'không đổi được khoá');
    assert.equal(after.author_id, po.id, 'không đổi được tác giả');
  });

  test('updateIssue với bản vá rỗng không nổ', () => {
    const po = mkPo();
    const i = p.createIssue(baseIssue(po));
    assert.doesNotThrow(() => p.updateIssue(i.issue_key, {}));
  });

  test('issue trả về có alias `key` cho tầng lib', () => {
    const po = mkPo();
    const i = p.createIssue(baseIssue(po));
    assert.equal(i.key, i.issue_key);
  });

  test('labels đi qua JSON, không bị mất', () => {
    const po = mkPo();
    const i = p.createIssue({ ...baseIssue(po), labels: ['bug', 'area:m11'] });
    assert.deepEqual(p.getIssue(i.issue_key).labels, ['bug', 'area:m11']);
  });

  test('lọc theo nhiều tiêu chí cùng lúc', () => {
    const po = mkPo();
    const ai = mkAi();
    p.createIssue({ ...baseIssue(po), type: 'bug', gate: 'P04' });
    p.createIssue({ ...baseIssue(ai), type: 'feature', gate: 'P04', author_kind: 'ai' });
    p.createIssue({ ...baseIssue(po), type: 'feature', gate: 'P02' });

    assert.equal(p.listIssues({ type: 'bug' }).length, 1);
    assert.equal(p.listIssues({ gate: 'P04' }).length, 2);
    assert.equal(p.listIssues({ gate: 'P04', authorKind: 'ai' }).length, 1);
    assert.equal(p.listIssues({}).length, 3);
  });
});

describe('nhánh', () => {
  test('gắn nhánh cập nhật luôn issue.branch', () => {
    const po = mkPo();
    const i = p.createIssue(baseIssue(po));
    p.addBranch({ issueKey: i.issue_key, name: 'feat/mp-0001-x', actorId: po.id, actorKind: 'human', mode: 'simulated' });
    assert.equal(p.getIssue(i.issue_key).branch, 'feat/mp-0001-x');
  });

  test('cùng tên nhánh không tạo bản ghi thứ hai', () => {
    const po = mkPo();
    const i = p.createIssue(baseIssue(po));
    p.addBranch({ issueKey: i.issue_key, name: 'feat/x-1', actorId: po.id, actorKind: 'human', mode: 'simulated' });
    p.addBranch({ issueKey: i.issue_key, name: 'feat/x-1', actorId: po.id, actorKind: 'human', mode: 'simulated' });
    assert.equal(p.branches(i.issue_key).length, 1);
  });

  test('gắn nhánh cho issue không tồn tại bị FK từ chối', () => {
    const po = mkPo();
    assert.throws(
      () => p.addBranch({ issueKey: 'MP-9999', name: 'feat/z-1', actorId: po.id, actorKind: 'human', mode: 'simulated' }),
      /FOREIGN KEY|constraint/i,
    );
  });
});

describe('checklist gate', () => {
  test('pass/null/false phân biệt được (null ≠ false)', () => {
    const po = mkPo();
    p.setGateItem({ gateId: 'P01', itemId: 'P01.1', pass: true, by: po.id });
    p.setGateItem({ gateId: 'P01', itemId: 'P01.2', pass: false, by: po.id });
    p.setGateItem({ gateId: 'P01', itemId: 'P01.3', pass: null, by: po.id });

    const r = p.gateResults('P01');
    assert.equal(r.find((x) => x.id === 'P01.1').pass, true);
    assert.equal(r.find((x) => x.id === 'P01.2').pass, false);
    assert.equal(r.find((x) => x.id === 'P01.3').pass, null);
  });

  test('đánh dấu lại thì ghi đè, không tạo hai dòng', () => {
    const po = mkPo();
    p.setGateItem({ gateId: 'P01', itemId: 'P01.1', pass: true, by: po.id });
    p.setGateItem({ gateId: 'P01', itemId: 'P01.1', pass: false, evidence: 'chạy lại thấy lỗi', by: po.id });
    const r = p.gateResults('P01');
    assert.equal(r.length, 1);
    assert.equal(r[0].pass, false);
    assert.equal(r[0].evidence, 'chạy lại thấy lỗi');
  });
});

describe('ký cổng', () => {
  test('ký trả về dạng chuẩn hoá {signedBy, signedAt} — không phải cột thô', () => {
    const po = mkPo();
    const s = p.addSignoff({ gateId: 'P02', actorId: po.id, actorKind: 'human', note: 'ok' });
    assert.equal(s.signedBy, po.id);
    assert.ok(s.signedAt);
    assert.equal('actor_id' in s, false, 'không lộ tên cột thô ra tầng trên');
  });

  test('mỗi cổng chỉ một bản ghi ký', () => {
    const po = mkPo();
    p.addSignoff({ gateId: 'P02', actorId: po.id, actorKind: 'human' });
    assert.throws(() => p.addSignoff({ gateId: 'P02', actorId: po.id, actorKind: 'human' }), /UNIQUE|constraint/i);
  });

  test('cổng chưa ký trả null, không phải undefined', () => {
    assert.equal(p.signoff('P05'), null);
  });
});

describe('phiên đăng nhập', () => {
  test('token thô không lưu trong DB — chỉ hash', () => {
    const po = mkPo();
    const s = p.createSession(po.id);
    const row = p.db.prepare('SELECT token_hash FROM sessions').get();
    assert.notEqual(row.token_hash, s.token);
    assert.equal(row.token_hash.length, 64);
  });

  test('token hợp lệ trả đúng người', () => {
    const po = mkPo();
    const s = p.createSession(po.id);
    assert.equal(p.sessionActor(s.token).id, po.id);
  });

  test('token sai trả null', () => {
    assert.equal(p.sessionActor('gia'), null);
    assert.equal(p.sessionActor(''), null);
    assert.equal(p.sessionActor(null), null);
  });

  test('phiên hết hạn bị từ chối', () => {
    const po = mkPo();
    const s = p.createSession(po.id, -1); // hết hạn trong quá khứ
    assert.equal(p.sessionActor(s.token), null);
  });

  test('hai phiên của cùng một người đều dùng được (không đá nhau)', () => {
    const po = mkPo();
    const a = p.createSession(po.id);
    const b = p.createSession(po.id);
    assert.equal(p.sessionActor(a.token).id, po.id);
    assert.equal(p.sessionActor(b.token).id, po.id);
  });
});

describe('sự kiện', () => {
  test('sự kiện sắp theo thứ tự thời gian tăng dần', () => {
    const po = mkPo();
    const i = p.createIssue(baseIssue(po));
    p.addEvent({ issueKey: i.issue_key, actorId: po.id, actorKind: 'human', action: 'a' });
    p.addEvent({ issueKey: i.issue_key, actorId: po.id, actorKind: 'human', action: 'b' });
    const ev = p.events(i.issue_key).map((e) => e.action);
    assert.deepEqual(ev, ['issue.created', 'a', 'b']);
  });

  test('recentEvents join được tiêu đề issue', () => {
    const po = mkPo();
    p.createIssue(baseIssue(po));
    const r = p.recentEvents(5);
    assert.ok(r[0].title);
  });
});
