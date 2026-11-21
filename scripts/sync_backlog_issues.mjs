#!/usr/bin/env node
/**
 * Đồng bộ `docs/01-requirements/backlog.md` → GitHub Issues.
 *
 * MỘT CHIỀU. backlog.md là nguồn chuẩn; issue là bản chiếu (projection).
 * Không ghi ngược, không xoá issue người tạo, không đụng issue không có marker.
 *
 * Idempotent: chạy 2 lần cho kết quả như 1 lần.
 *   • Issue đã có marker + cùng số hiệu MP → so nội dung, chỉ PATCH khi khác.
 *   • Chưa có → tạo mới.
 *   • Có trong repo nhưng không còn trong backlog → chỉ CẢNH BÁO, không tự đóng.
 *     Tự đóng issue là hành động phá huỷ; con người phải quyết định.
 *
 * Cách dùng:
 *   node scripts/sync_backlog_issues.mjs --dry-run     # xem sẽ làm gì
 *   node scripts/sync_backlog_issues.mjs               # thực thi (cần `gh` đã đăng nhập)
 *   node scripts/sync_backlog_issues.mjs --limit 10    # thử trên 10 story đầu
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import {
  parseBacklog, parseRoadmapSprints, issueTitle, issueLabels, issueBody,
  MANAGED_MARKER, ROOT,
} from './backlog_source.mjs';

const args = process.argv.slice(2);
const DRY = args.includes('--dry-run');
const LIMIT = (() => {
  const i = args.indexOf('--limit');
  return i >= 0 ? Number(args[i + 1]) : Infinity;
})();

function gh(argv, input) {
  return execFileSync('gh', argv, {
    cwd: ROOT,
    encoding: 'utf8',
    input,
    maxBuffer: 32 * 1024 * 1024,
  });
}

function ghJson(argv) {
  return JSON.parse(gh(argv) || '[]');
}

/* ---------------------------------------------------------------- state */

function fetchExisting() {
  // 1000 là giới hạn hợp lý cho repo này (80 story). Nếu vượt, cảnh báo thay
  // vì âm thầm bỏ sót — sync thiếu issue là lỗi im lặng tệ nhất.
  const raw = ghJson(['issue', 'list', '--state', 'all', '--limit', '1000',
    '--json', 'number,title,body,labels']);
  if (raw.length === 1000) {
    console.warn('⚠️  chạm giới hạn 1000 issue — có thể còn issue chưa đọc.');
  }
  const byKey = new Map();
  for (const it of raw) {
    const m = it.title.match(/^\[(MP-\d+)\]/);
    if (!m) continue;                       // issue người tạo, không đụng
    byKey.set(m[1], it);
  }
  return byKey;
}

function labelSet(it) {
  return new Set((it.labels || []).map((l) => (typeof l === 'string' ? l : l.name)));
}

/* ---------------------------------------------------------------- labels */

/**
 * Label phải tồn tại TRƯỚC khi gắn. Repo mới chỉ có 10 label mặc định của
 * GitHub; `gh issue create --label` trả "label not found" và tạo issue thất bại.
 *
 * Tạo theo nhóm, màu cố định để UI đọc được: epic/module theo hue, moscow
 * theo độ ưu tiên. Idempotent — `gh label create` có sẵn sẽ báo lỗi và ta bỏ qua.
 */
const LABEL_COLOURS = {
  story: '0E8A16',
  bdd: 'C2E0C6',
  'moscow:M': 'B60205',
  'moscow:S': 'D93F0B',
  'moscow:C': 'FBCA04',
  'moscow:W': 'BFD4F2',
};

function labelColour(name) {
  if (LABEL_COLOURS[name]) return LABEL_COLOURS[name];
  if (name.startsWith('epic:')) return '1D76DB';
  if (name.startsWith('module:')) return '5319E7';
  if (name.startsWith('points:')) return 'C5DEF5';
  if (name.startsWith('sprint:')) return '006B75';
  return 'EDEDED';
}

function ensureLabels(names) {
  const existing = new Set(
    ghJson(['label', 'list', '--limit', '500', '--json', 'name']).map((l) => l.name));
  const missing = [...new Set(names)].filter((n) => !existing.has(n));
  if (!missing.length) return 0;

  if (DRY) {
    console.log(`  (dry run) sẽ tạo ${missing.length} label: ${missing.slice(0, 6).join(', ')}…`);
    return 0;
  }
  for (const name of missing) {
    try {
      gh(['label', 'create', name, '--color', labelColour(name),
        '--description', `MetaPump backlog · ${name}`]);
    } catch (e) {
      // đua giữa 2 lần chạy song song: label vừa được tạo bởi tiến trình khác
      if (!/already exists/i.test(String(e.stderr || e.message))) throw e;
    }
  }
  return missing.length;
}

/* ---------------------------------------------------------------- main */

const { stories, problems: parseProblems } = parseBacklog();
const { byStory, problems: sprintProblems } = parseRoadmapSprints();

const problems = [...parseProblems, ...sprintProblems];
if (problems.length) {
  console.error('❌ backlog/roadmap có lỗi cấu trúc — không sync:');
  for (const p of problems.slice(0, 20)) console.error('   -', p);
  process.exit(1);
}

const target = stories.slice(0, LIMIT === Infinity ? undefined : LIMIT);
const existing = DRY ? new Map() : fetchExisting();

// Gom mọi label cần dùng rồi tạo một lượt — rẻ hơn hỏi từng issue.
const allLabels = target.flatMap((s) => issueLabels(s, (byStory.get(s.id) || [])[0] || null));
const madeLabels = ensureLabels(allLabels);
if (madeLabels && DRY) console.log();

let created = 0;
let updated = 0;
let unchanged = 0;
const plan = [];

for (const s of target) {
  const sprint = (byStory.get(s.id) || [])[0] || null;
  const title = issueTitle(s);
  const body = `${issueBody(s, sprint)}\n\n${MANAGED_MARKER}`;
  const labels = issueLabels(s, sprint);
  const cur = existing.get(s.id);

  if (!cur) {
    plan.push({ action: 'create', id: s.id, title, labels });
    if (!DRY) {
      // `--body-file -` để không vướng giới hạn độ dài đối số và ký tự đặc biệt.
      gh(['issue', 'create', '--title', title, '--body-file', '-',
        ...labels.flatMap((l) => ['--label', l])], body);
    }
    created += 1;
    continue;
  }

  const curLabels = labelSet(cur);
  const labelsDiffer = labels.some((l) => !curLabels.has(l))
    || [...curLabels].some((l) => l.startsWith('sprint:') && !labels.includes(l));
  const bodyDiffer = !String(cur.body || '').includes(MANAGED_MARKER)
    || String(cur.body || '').trim() !== body.trim();

  if (cur.title !== title || labelsDiffer || bodyDiffer) {
    plan.push({ action: 'update', id: s.id, number: cur.number, title });
    if (!DRY) {
      // Label là tập hợp: thêm cái thiếu, gỡ cái thừa (chỉ trong các namespace
      // do sync quản lý — không gỡ label người dùng tự gắn).
      const managed = /^(story|epic:|module:|moscow:|points:|sprint:|bdd$)/;
      const toRemove = [...curLabels].filter((l) => managed.test(l) && !labels.includes(l));
      const toAdd = labels.filter((l) => !curLabels.has(l));
      const argv = ['issue', 'edit', String(cur.number), '--title', title, '--body-file', '-'];
      for (const l of toAdd) argv.push('--add-label', l);
      for (const l of toRemove) argv.push('--remove-label', l);
      gh(argv, body);
    }
    updated += 1;
    continue;
  }
  unchanged += 1;
}

// Issue đã có nhưng không còn trong backlog: cảnh báo, KHÔNG tự đóng.
const stale = [...existing.keys()].filter((k) => !stories.some((s) => s.id === k));

const totalPoints = stories.reduce((a, s) => a + (s.points || 0), 0);
console.log(`\nbacklog: ${stories.length} story · ${totalPoints} điểm`);
console.log(`  ${DRY ? 'sẽ tạo' : 'đã tạo'}:      ${created}`);
console.log(`  ${DRY ? 'sẽ cập nhật' : 'đã cập nhật'}: ${updated}`);
console.log(`  không đổi:   ${unchanged}`);
if (stale.length) {
  console.log(`\n⚠️  ${stale.length} issue có marker nhưng KHÔNG còn trong backlog (không tự đóng):`);
  for (const k of stale.slice(0, 20)) console.log('   -', k);
}

if (DRY) {
  console.log('\n--- kế hoạch (dry run) ---');
  for (const p of plan.slice(0, 12)) {
    console.log(`  ${p.action.toUpperCase().padEnd(6)} ${p.id}  ${p.title.slice(0, 78)}`);
  }
  if (plan.length > 12) console.log(`  … và ${plan.length - 12} mục nữa`);
  console.log('\n(dry run — không gọi API nào)');
}

// Nhật ký lần chạy: ghi ra thư mục tạm, KHÔNG vào repo.
// Tệp trạng thái runtime trong git sẽ thành nguồn sự thật thứ tư và gây nhiễu diff.
if (!DRY) {
  fs.writeFileSync(
    path.join(ROOT, 'scripts', '..', '.backlog-sync-last.json'),
    `${JSON.stringify({ at: new Date().toISOString(), created, updated, unchanged,
      stale: stale.length }, null, 2)}\n`,
  );
}
