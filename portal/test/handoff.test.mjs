/**
 * Gói bàn giao: tên nhánh, commit, PR body, lệnh gh.
 * Sai ở đây thì dev chạy lệnh hỏng hoặc tạo PR không truy vết được.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  branchName, commitMessage, prTemplate, ghCommands, validateHandoff,
  slugify, deaccent, typeFor, scopeFor,
} from '../lib/handoff.mjs';

const issue = {
  key: 'MP-1004',
  title: 'Watermark động theo phiên xem',
  labels: ['feat', 'area:m11'],
  module: 'M11',
  gate: 'P04',
  acceptance: 'Hai lượt xem liên tiếp cho hai mã khác nhau.',
  prompt_ref: 'prompts/m11-watermark.md',
};

const bug = {
  key: 'WK-001',
  title: 'Link private cho phép email lạ tự tạo dòng viewer',
  labels: ['bug', 'area:m11', 'severity:high'],
  module: 'M11',
  gate: 'P04',
  acceptance: 'Không tạo dòng viewer mới cho email lạ.',
  ai_confidence: 'high',
  prompt_ref: 'prompts/m11-security-review.md',
  actor_name: 'Claude Code',
};

describe('slug hoá tiếng Việt', () => {
  test('bỏ dấu đúng, kể cả đ/Đ', () => {
    assert.equal(deaccent('Đặng Văn Đức'), 'Dang Van Duc');
    assert.equal(slugify('Watermark động theo phiên xem'), 'watermark-dong-theo-phien-xem');
  });

  test('không để lại gạch nối thừa ở hai đầu', () => {
    assert.equal(slugify('  --Hello, World!--  '), 'hello-world');
    assert.equal(slugify('!!!'), '');
  });

  test('cắt theo độ dài nhưng không cắt giữa từ thành gạch cuối', () => {
    const s = slugify('a'.repeat(80), 20);
    assert.equal(s.length <= 20, true);
    assert.equal(s.endsWith('-'), false);
  });

  test('ký tự lạ bị thay bằng gạch, không lọt vào tên nhánh', () => {
    const s = slugify('fix: $(rm -rf /) && echo "x"');
    assert.equal(/[^a-z0-9-]/.test(s), false, s);
  });
});

describe('phân loại', () => {
  test('nhãn bug ⇒ type fix', () => {
    assert.equal(typeFor(bug), 'fix');
    assert.equal(typeFor(issue), 'feat');
  });

  test('không có nhãn ⇒ mặc định feat', () => {
    assert.equal(typeFor({ labels: [] }), 'feat');
    assert.equal(typeFor({}), 'feat');
  });

  test('scope lấy từ nhãn area:*', () => {
    assert.equal(scopeFor(issue), 'm11');
    assert.equal(scopeFor({ labels: ['area:auth'], module: 'M2' }), 'auth');
    assert.equal(scopeFor({ labels: [], module: 'M3' }), 'm3');
    assert.equal(scopeFor({}), 'core');
  });
});

describe('tên nhánh', () => {
  test('chứa mã issue viết thường và slug tiêu đề', () => {
    assert.equal(branchName(issue), 'feat/mp-1004-watermark-dong-theo-phien-xem');
  });

  test('bug dùng tiền tố fix, slug dài bị cắt ở ranh giới từ', () => {
    const b = branchName(bug);
    assert.equal(b.startsWith('fix/wk-001-link-private-cho-phep-email-la-tu-tao-dong'), true, b);
    // không cắt giữa từ: mọi đoạn sau tiền tố phải là một từ trọn vẹn của tiêu đề
    // Phải so với tiêu đề ĐÃ bỏ dấu — "lạ" thành "la" mới khớp slug.
    const slug = b.replace('fix/wk-001-', '');
    const flat = deaccent(bug.title).toLowerCase();
    assert.equal(slug.split('-').every((w) => flat.includes(w)), true, slug);
  });

  test('issue do AI tạo có tiền tố ai/ để review biết ngay', () => {
    assert.equal(branchName(issue, 'ai').startsWith('ai/mp-1004-'), true);
  });

  test('thiếu key thì ném lỗi rõ ràng, không sinh nhánh rác', () => {
    assert.throws(() => branchName({ title: 'x' }), /issue\.key/);
  });

  test('tiêu đề toàn ký tự lạ vẫn ra nhánh hợp lệ', () => {
    const b = branchName({ key: 'MP-9', title: '!!!' });
    assert.equal(b, 'feat/mp-9-task');
  });
});

describe('commit message', () => {
  test('theo conventional commit + Refs', () => {
    const c = commitMessage(issue);
    assert.equal(c.split('\n')[0], 'feat(m11): Watermark động theo phiên xem');
    assert.equal(c.includes('Refs: MP-1004'), true);
  });

  test('commit do AI có nhãn AI-Generated + prompt + cảnh báo', () => {
    const c = commitMessage(bug, { actorKind: 'ai' });
    assert.equal(c.includes('AI-Generated: true'), true);
    assert.equal(c.includes('Prompt-Ref: prompts/m11-security-review.md'), true);
    assert.equal(c.includes('Co-authored-by: Claude Code'), true);
    assert.equal(/Do NOT merge/.test(c), true);
  });

  test('tiêu đề quá dài bị cắt ở 72 ký tự dòng đầu', () => {
    const long = { ...issue, title: 'x'.repeat(200) };
    assert.equal(commitMessage(long).split('\n')[0].length <= 76, true);
  });

  test('không có prompt_ref vẫn không sinh chuỗi rỗng', () => {
    const c = commitMessage({ ...issue, prompt_ref: null }, { actorKind: 'ai' });
    assert.equal(c.includes('Prompt-Ref:'), true);
    assert.equal(/Prompt-Ref:\s*$/.test(c), false);
  });
});

describe('PR body', () => {
  test('có DoD checklist và liên kết issue', () => {
    const b = prTemplate(issue);
    assert.equal(b.includes('MP-1004'), true);
    assert.equal(b.includes('- [ ] Có test cho happy path'), true);
    assert.equal(b.includes('Definition of Done'), true);
  });

  test('PR do AI có cảnh báo ở đầu', () => {
    const b = prTemplate(bug, { actorKind: 'ai', agentName: 'Claude Code' });
    assert.equal(b.startsWith('> **PR do AI tạo.**'), true);
    assert.equal(b.includes('Agent: `Claude Code`'), true);
  });

  test('PR của người KHÔNG có cảnh báo AI', () => {
    assert.equal(prTemplate(issue).includes('PR do AI tạo'), false);
  });
});

describe('lệnh gh', () => {
  const cmds = ghCommands(issue, { repo: 'acme/repo' });

  test('có đủ 4 bước: nhánh, commit, push, PR', () => {
    assert.equal(cmds.some((c) => c.startsWith('git switch -c feat/mp-1004-')), true);
    assert.equal(cmds.some((c) => c.includes('git commit')), true);
    assert.equal(cmds.some((c) => c.startsWith('git push -u origin')), true);
    assert.equal(cmds.some((c) => c.startsWith('gh pr create')), true);
  });

  test('dùng đúng repo truyền vào, không hardcode', () => {
    assert.equal(cmds.some((c) => c.includes('--repo acme/repo')), true);
    assert.equal(cmds.join('\n').includes('lexuankhanh1612/MetaPump'), false);
  });

  test('repo mặc định là MetaPump đang được triển khai', () => {
    const defaultCommands = ghCommands(issue);
    assert.equal(defaultCommands.some((c) => c.includes('--repo khanhlegood3/MetaPump')), true);
  });

  test('nhánh trong lệnh PR trùng nhánh trong lệnh switch', () => {
    const sw = cmds[0].replace('git switch -c ', '');
    const head = cmds.find((c) => c.startsWith('gh pr create')).match(/--head (\S+)/)[1];
    assert.equal(sw, head);
  });

  test('tiêu đề PR chứa mã issue và không vượt 120 ký tự', () => {
    const t = cmds.find((c) => c.startsWith('gh pr create')).match(/--title '([^']*)'/);
    assert.equal(t[1].includes('[MP-1004]'), true);
    assert.equal(t[1].length <= 120, true);
  });

  test('không có lệnh nào merge — portal không merge', () => {
    assert.equal(cmds.some((c) => /gh pr merge|git merge/.test(c)), false);
  });

  test('không rò token hay secret vào lệnh', () => {
    assert.equal(/GH_TOKEN|GITHUB_TOKEN|secret|password/i.test(cmds.join('\n')), false);
  });
});

describe('Definition of Ready cơ học', () => {
  test('issue đầy đủ thì không có vấn đề', () => {
    assert.deepEqual(validateHandoff(issue, { kind: 'human' }), []);
  });

  test('thiếu gate / module / nghiệm thu đều bị bắt', () => {
    const p = validateHandoff({ ...issue, gate: null, module: null, acceptance: '' }, { kind: 'human' });
    assert.equal(p.some((x) => x.includes('gate')), true);
    assert.equal(p.some((x) => x.includes('module')), true);
    assert.equal(p.some((x) => x.includes('nghiệm thu')), true);
  });

  test('tiêu đề quá ngắn bị bắt', () => {
    assert.equal(validateHandoff({ ...issue, title: 'abc' }, { kind: 'human' }).some((x) => x.includes('tiêu đề')), true);
  });

  test('AI tạo mà thiếu prompt_ref bị bắt', () => {
    const p = validateHandoff({ ...issue, prompt_ref: null }, { kind: 'ai' });
    assert.equal(p.some((x) => x.includes('prompt_ref')), true);
  });

  test('nhánh sinh ra luôn thoả ràng buộc chứa mã issue', () => {
    for (const title of ['Đỗ xe', 'Fix bug #$%^', 'a'.repeat(200)]) {
      const p = validateHandoff({ ...issue, title }, { kind: 'human' });
      assert.equal(p.some((x) => x.includes('không chứa mã issue')), false, title);
    }
  });
});
