/**
 * Sinh "gói bàn giao" cho một issue: tên nhánh, commit message, PR body.
 *
 * Đây là thứ khiến portal không chỉ là bảng Kanban: dev bấm một nút và nhận
 * đúng lệnh `gh` để chạy. Không có bước "đọc quy ước rồi tự đoán".
 *
 * Quy ước (khớp docs/00-framework §3 + commit history của repo):
 *   nhánh : <type>/<issue-key-lower>-<slug>     vd feat/mp-1003-dossier-share-link
 *   commit : <type>(<scope>): <subject>  + trailer Refs/Co-authored-by
 */
import { branchMatchesIssue } from './policy.mjs';

const TYPES = {
  feat: 'feat', feature: 'feat',
  bug: 'fix', fix: 'fix', bugfix: 'fix',
  chore: 'chore', refactor: 'refactor', docs: 'docs', test: 'test', perf: 'perf',
};

/** Bỏ dấu tiếng Việt để slug ASCII (git branch không nên có dấu). */
export function deaccent(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Thứ tự quan trọng: `Đ` trước `đ`. Không dùng cờ `i` vì nó biến `Đ` → `d`
    // và làm mất chữ hoa ("Đặng" thành "dang" thay vì "Dang").
    .replace(/Đ/g, 'D')
    .replace(/đ/g, 'd');
}

export function slugify(s, max = 48) {
  const full = deaccent(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (full.length <= max) return full;

  // Cắt theo RANH GIỚI TỪ, không cắt giữa từ: tên nhánh "...-dong-viewe" vừa
  // xấu vừa khó grep. Cắt xong mà còn mảnh cụt thì bỏ luôn mảnh đó.
  const cut = full.slice(0, max);
  const atBoundary = full[max] === '-';
  const trimmed = atBoundary ? cut : cut.slice(0, Math.max(0, cut.lastIndexOf('-')));
  return (trimmed || full.slice(0, max)).replace(/-+$/g, '');
}

/** Map nhãn issue → type của conventional commit. Mặc định `feat`. */
export function typeFor(issue) {
  const labels = (issue.labels || []).map((l) => String(l).toLowerCase());
  for (const l of labels) if (TYPES[l]) return TYPES[l];
  return 'feat';
}

/** Scope lấy từ module (M0..M11) hoặc từ nhãn `area:*`. */
export function scopeFor(issue) {
  const labels = (issue.labels || []).map((l) => String(l).toLowerCase());
  for (const l of labels) if (l.startsWith('area:')) return l.slice(5);
  if (issue.module) return String(issue.module).toLowerCase();
  return 'core';
}

/**
 * Tên nhánh. Với issue do AI tạo, thêm tiền tố `ai/` để review biết ngay
 * đây là việc máy làm — nhưng nhánh vẫn phải chứa mã issue.
 */
export function branchName(issue, actorKind = 'human') {
  const type = typeFor(issue);
  const key = String(issue.key || issue.id || '').toLowerCase();
  if (!key) throw new Error('issue.key bắt buộc để sinh tên nhánh');
  const slug = slugify(issue.title) || 'task';
  const prefix = actorKind === 'ai' ? 'ai' : type;
  return `${prefix}/${key}-${slug}`;
}

export function commitMessage(issue, { actorKind = 'human', summary } = {}) {
  const type = typeFor(issue);
  const scope = scopeFor(issue);
  const prefix = `${type}(${scope}): `;
  // Ngân sách 72 ký tự tính CẢ tiền tố — conventional commit bị cắt ở 72 là
  // quy ước của git log một dòng, không phải 72 ký tự cho riêng tiêu đề.
  const subject = (summary || issue.title || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, Math.max(12, 72 - prefix.length));
  const lines = [
    `${prefix}${subject}`,
    '',
    `Refs: ${issue.key}`,
  ];
  if (actorKind === 'ai') {
    lines.push(
      `AI-Generated: true`,
      `Prompt-Ref: ${issue.prompt_ref || 'prompts/unknown.md'}`,
      `Co-authored-by: ${issue.actor_name || 'AI agent'} <ai@metapump.local>`,
      '',
      'Do NOT merge without human review. AI không tự duyệt, không tự merge.',
    );
  }
  return lines.join('\n');
}

/**
 * Preamble cho PR: checklist cố định + cảnh báo khi tác giả là AI.
 * Trả về markdown, không trả về "đã tạo PR".
 */
export function prTemplate(issue, { actorKind = 'human', agentName = 'AI agent' } = {}) {
  const aiBlock = actorKind === 'ai'
    ? [
      `> **PR do AI tạo.** Người duyệt phải kiểm: nội dung có khớp mô tả issue không,`,
      `> có test cho nhánh lỗi không, có thay đổi nào ngoài scope không.`,
      `> Portal **không** cho AI merge — bấm merge phải do người.`,
      '',
      `- Agent: \`${agentName}\``,
      `- Prompt: \`${issue.prompt_ref || 'prompts/unknown.md'}\``,
    ].join('\n')
    : '';

  return [
    aiBlock,
    aiBlock ? '' : null,
    '## Việc này làm gì',
    `${issue.title}`,
    '',
    '## Gắn với',
    `- Issue: ${issue.key}`,
    issue.gate ? `- Gate: ${issue.gate}` : null,
    issue.module ? `- Module: ${issue.module}` : null,
    '',
    '## DoD (Definition of Done — docs/00-framework §5)',
    '- [ ] Có test cho happy path **và** nhánh lỗi',
    '- [ ] Docs/OpenAPI/DDL cập nhật nếu có thay đổi hành vi',
    '- [ ] Telemetry + feature flag nếu là tính năng người dùng thấy',
    '- [ ] Không có secret trong diff',
    '- [ ] Đã tự chạy `python3 scripts/check_*.py` hoặc `node --test`',
    '',
    '## Bằng chứng',
    '<!-- dán output test thật, không dán ảnh chụp màn hình -->',
    '```',
    '',
    '```',
  ].filter((l) => l !== null).join('\n');
}

/**
 * Gói lệnh `gh` để dev chạy. Không gọi mạng — chỉ sinh chuỗi.
 * Mỗi lệnh được sinh từ dữ liệu issue nên có thể kiểm bằng snapshot test.
 */
export function ghCommands(issue, { repo = 'lexuankhanh1612/MetaPump', actorKind = 'human', agentName } = {}) {
  const branch = branchName(issue, actorKind);
  const body = prTemplate(issue, { actorKind, agentName });
  const commit = commitMessage(issue, { actorKind });
  return [
    `git switch -c ${shellSafe(branch)}`,
    `# sửa file, rồi:`,
    `git add -A && git commit -m ${shellSafe(commit.split('\n')[0])} -m ${shellSafe(commit.split('\n').slice(2).join('\n'))}`,
    `git push -u origin ${shellSafe(branch)}`,
    `gh pr create --repo ${repo} --base main --head ${shellSafe(branch)} --title ${shellSafe(`[${issue.key}] ${issue.title}`.slice(0, 120))} --body-file /tmp/pr-${String(issue.key).toLowerCase()}.md`,
    `# dán body in ở trên vào /tmp/pr-${String(issue.key).toLowerCase()}.md`,
  ];
}

/** Bọc trong nháy đơn nếu có ký tự đặc biệt — dùng cho phần hiển thị lệnh. */
function shellSafe(s) {
  const v = String(s ?? '');
  if (/^[A-Za-z0-9_./:@-]+$/.test(v)) return v;
  return `'${v.replace(/'/g, `'\\''`)}'`;
}

/**
 * Tự kiểm gói bàn giao trước khi trả cho UI.
 * Trả về danh sách lỗi; rỗng = hợp lệ. Đây là "Definition of Ready" cơ học.
 */
export function validateHandoff(issue, actor) {
  const problems = [];
  if (!issue.key) problems.push('thiếu issue.key');
  if (!issue.title || issue.title.trim().length < 8) problems.push('tiêu đề quá ngắn (< 8 ký tự)');
  if (!issue.gate) problems.push('chưa gắn gate (P01..P06)');
  if (!issue.module) problems.push('chưa gắn module (M0..M11)');
  if (!issue.acceptance || issue.acceptance.trim().length < 12) problems.push('thiếu tiêu chí nghiệm thu');
  if (actor.kind === 'ai' && !issue.prompt_ref) problems.push('AI tạo ⇒ phải có prompt_ref');
  const b = issue.key ? branchName(issue, actor?.kind === 'ai' ? 'ai' : 'human') : '';
  if (b && !branchMatchesIssue(b, issue.key)) problems.push('tên nhánh không chứa mã issue (lỗi logic)');
  return problems;
}
