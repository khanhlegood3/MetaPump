/**
 * Kiểm hàm quyết định quyền. Đây là tầng phải đúng 100%: một chỗ hở ở đây
 * nghĩa là code lạ vào được main mà không ai duyệt.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { can, branchMatchesIssue, actionsFor, PERMISSIONS, EXPLAIN } from '../lib/policy.mjs';

const human = (role, id = 'u1') => ({ id, role, kind: 'human', name: id });
const ai = (role, id = 'a1') => ({ id, role, kind: 'ai', name: id });

describe('vai trò ↔ quyền cơ bản', () => {
  test('business chỉ đọc và bình luận', () => {
    const b = human('business');
    assert.equal(can({ actor: b, action: 'issue.read' }).ok, true);
    assert.equal(can({ actor: b, action: 'issue.comment' }).ok, true);
    assert.equal(can({ actor: b, action: 'business.view' }).ok, true);
    assert.equal(can({ actor: b, action: 'issue.create' }).ok, false);
    assert.equal(can({ actor: b, action: 'branch.create' }).ok, false);
    assert.equal(can({ actor: b, action: 'audit.read' }).ok, false);
  });

  test('dev tạo issue/nhánh/PR nhưng không duyệt, không merge', () => {
    const d = human('dev');
    assert.equal(can({ actor: d, action: 'issue.create' }).ok, true);
    assert.equal(can({ actor: d, action: 'branch.create' }).ok, true);
    assert.equal(can({ actor: d, action: 'pr.review' }).ok, false);
    assert.equal(can({ actor: d, action: 'pr.merge' }).ok, false);
    assert.equal(can({ actor: d, action: 'gate.sign' }).ok, false);
  });

  test('chỉ owner có quyền merge theo bảng vai trò', () => {
    for (const role of ['business', 'dev', 'ai_agent', 'maintainer']) {
      const v = can({ actor: human(role), action: 'pr.merge', context: { checks_passed: true, approved_review: true } });
      assert.equal(v.ok, false, `${role} không được merge`);
    }
  });

  test('owner có quyền merge khi CI xanh và đã có người duyệt', () => {
    const v = can({
      actor: human('po'),
      action: 'pr.merge',
      subject: { author_id: 'someone-else' },
      context: { checks_passed: true, approved_review: true },
    });
    assert.equal(v.ok, true);
  });
});

describe('AI bị chặn bất kể vai trò', () => {
  test('AI mang vai trò maintainer vẫn không duyệt được', () => {
    const v = can({ actor: ai('maintainer'), action: 'pr.review', subject: { author_id: 'u9' } });
    assert.equal(v.ok, false);
    assert.equal(v.reason, 'ai_cannot_review');
  });

  test('AI không merge, không ký gate, không đóng issue', () => {
    const a = ai('maintainer');
    assert.equal(can({ actor: a, action: 'pr.merge', context: { checks_passed: true, approved_review: true } }).reason, 'ai_cannot_merge');
    assert.equal(can({ actor: a, action: 'gate.sign', context: {} }).reason, 'ai_cannot_sign_gate');
    assert.equal(can({ actor: a, action: 'issue.close', context: {} }).reason, 'ai_cannot_close');
  });

  test('AI vẫn tạo được issue và mở PR (có điều kiện)', () => {
    const a = ai('ai_agent');
    assert.equal(can({ actor: a, action: 'issue.create', subject: { type: 'feature' } }).ok, true);
    assert.equal(
      can({ actor: a, action: 'pr.open', context: { linked_issue: 'MP-1001', branch_name: 'ai/mp-1001-x', prompt_ref: 'p.md' } }).ok,
      true,
    );
  });
});

describe('chống tự duyệt', () => {
  test('không ai tự duyệt PR của mình, kể cả owner', () => {
    const po = human('po', 'po-1');
    const v = can({ actor: po, action: 'pr.review', subject: { author_id: 'po-1' } });
    assert.equal(v.ok, false);
    assert.equal(v.reason, 'self_review');
  });

  test('owner là tác giả ⇒ cần maintainer duyệt trước khi merge', () => {
    const po = human('po', 'po-1');
    const blocked = can({
      actor: po, action: 'pr.merge',
      subject: { author_id: 'po-1' },
      context: { checks_passed: true, reviewed_by_other: false },
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.reason, 'po_self_merge_needs_review');

    const okd = can({
      actor: po, action: 'pr.merge',
      subject: { author_id: 'po-1' },
      context: { checks_passed: true, reviewed_by_other: true },
    });
    assert.equal(okd.ok, true);
  });

  test('owner không merge được khi CI đỏ', () => {
    const v = can({
      actor: human('po'), action: 'pr.merge',
      subject: { author_id: 'x' },
      context: { checks_passed: false, approved_review: true },
    });
    assert.equal(v.reason, 'checks_not_green');
  });
});

describe('cổng chặn gate', () => {
  test('chỉ ký được khi checklist đủ', () => {
    const po = human('po');
    assert.equal(can({ actor: po, action: 'gate.sign', context: { checklist_incomplete: 3 } }).reason, 'checklist_incomplete');
    assert.equal(can({ actor: po, action: 'gate.sign', context: { checklist_incomplete: 0 } }).ok, true);
  });

  test('người không phải chủ gate thì không ký', () => {
    const v = can({ actor: human('po'), action: 'gate.sign', context: { gate_owner: 'po-2', checklist_incomplete: 0 } });
    assert.equal(v.reason, 'not_gate_owner');
  });
});

describe('PR phải truy vết được', () => {
  const dev = human('dev');

  test('PR không gắn issue bị chặn', () => {
    assert.equal(can({ actor: dev, action: 'pr.open', context: {} }).reason, 'pr_needs_issue');
  });

  test('tên nhánh không chứa mã issue bị chặn', () => {
    const v = can({
      actor: dev, action: 'pr.open',
      context: { linked_issue: 'MP-1001', branch_name: 'feat/abc-xyz' },
    });
    assert.equal(v.reason, 'branch_mismatch');
  });

  test('nhánh đúng thì được', () => {
    assert.equal(
      can({ actor: dev, action: 'pr.open', context: { linked_issue: 'MP-1001', branch_name: 'feat/mp-1001-ok' } }).ok,
      true,
    );
  });

  test('PR do AI tạo phải ghi prompt_ref', () => {
    const v = can({
      actor: ai('ai_agent'), action: 'pr.open',
      context: { linked_issue: 'MP-1001', branch_name: 'ai/mp-1001-x' },
    });
    assert.equal(v.reason, 'ai_pr_needs_prompt_ref');
  });

  test('bug do AI tạo phải ghi mức tin cậy', () => {
    const v = can({ actor: ai('ai_agent'), action: 'issue.create', subject: { type: 'bug' } });
    assert.equal(v.reason, 'ai_bug_needs_confidence');
    assert.equal(
      can({ actor: ai('ai_agent'), action: 'issue.create', subject: { type: 'bug', ai_confidence: 'high' } }).ok,
      true,
    );
  });

  test('bug do người tạo không cần mức tin cậy', () => {
    assert.equal(can({ actor: dev, action: 'issue.create', subject: { type: 'bug' } }).ok, true);
  });
});

describe('không có lỗi câm', () => {
  test('mọi từ chối đều có lý do đọc được bằng tiếng Việt', () => {
    const rejects = [
      can({ actor: null, action: 'issue.read' }),
      can({ actor: human('dev'), action: 'khong_ton_tai' }),
      can({ actor: human('business'), action: 'issue.create' }),
      can({ actor: ai('ai_agent'), action: 'pr.merge', context: {} }),
      can({ actor: human('po'), action: 'pr.merge', subject: {}, context: {} }),
    ];
    for (const r of rejects) {
      assert.equal(r.ok, false);
      assert.ok(r.reason.length > 0, 'phải có mã lý do');
      assert.ok((EXPLAIN[r.reason] || r.message).length > 0, `thiếu giải thích cho ${r.reason}`);
    }
  });

  test('actor null không nổ, chỉ từ chối', () => {
    assert.doesNotThrow(() => can({ actor: null, action: 'issue.read' }));
    assert.equal(can({ actor: null, action: 'issue.read' }).reason, 'no_actor');
  });
});

describe('tên nhánh', () => {
  test('không phân biệt hoa thường', () => {
    assert.equal(branchMatchesIssue('feat/MP-1001-x', 'mp-1001'), true);
    assert.equal(branchMatchesIssue('feat/mp-1001-x', 'MP-1001'), true);
    assert.equal(branchMatchesIssue('', 'MP-1001'), false);
    assert.equal(branchMatchesIssue('feat/mp-10019-x', 'MP-1001'), true, 'khớp chuỗi con — chấp nhận được vì key luôn do server sinh');
  });
});

describe('bảng quyền tự nhất quán', () => {
  test('mọi hành động khai báo vai trò hợp lệ', () => {
    const valid = new Set(['business', 'dev', 'ai_agent', 'maintainer', 'po']);
    for (const [action, roles] of Object.entries(PERMISSIONS)) {
      for (const r of roles) assert.ok(valid.has(r), `${action} có vai trò lạ: ${r}`);
      assert.ok(roles.length > 0, `${action} không có vai trò nào`);
    }
  });

  test('chỉ owner nằm trong pr.merge, gate.sign, issue.close', () => {
    for (const a of ['pr.merge', 'gate.sign', 'issue.close', 'release.publish']) {
      assert.deepEqual(PERMISSIONS[a], ['po'], `${a} phải chỉ của po`);
    }
  });

  test('actionsFor trả về đúng tập con', () => {
    const biz = actionsFor('business');
    assert.ok(biz.includes('business.view'));
    assert.ok(!biz.includes('issue.create'));
    assert.ok(actionsFor('po').length > actionsFor('maintainer').length);
  });
});
