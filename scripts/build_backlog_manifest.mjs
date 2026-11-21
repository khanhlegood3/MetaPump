#!/usr/bin/env node
/**
 * Sinh `portal/lib/backlog.generated.mjs` từ `docs/01-requirements/backlog.md`.
 *
 * Vì sao không để seed.mjs tự đọc backlog.md lúc chạy:
 *   `vercel.json` khai `includeFiles: "{portal/**,demo/docsend/**,package.json}"`.
 *   `docs/**` KHÔNG được đóng gói vào function. Đọc `fs.readFileSync(backlog.md)`
 *   trong seed sẽ chạy đúng ở máy local rồi crash trên production — loại lỗi
 *   tệ nhất: hỏng sau khi deploy, không hỏng trong test.
 *
 * Nên: sinh lúc build, commit kết quả, để seed chỉ `import` một module tĩnh.
 * `scripts/check_backlog_sync.py` chạy lại generator và so — lệch là CI đỏ,
 * nên không thể quên sinh lại.
 */
import fs from 'node:fs';
import path from 'node:path';

import { parseBacklog, parseRoadmapSprints, ROOT } from './backlog_source.mjs';

const OUT = path.join(ROOT, 'portal', 'lib', 'backlog.generated.mjs');

export function buildManifest() {
  const { stories, problems } = parseBacklog();
  const { byStory, problems: sprintProblems } = parseRoadmapSprints();
  if (problems.length || sprintProblems.length) {
    throw new Error(`backlog/roadmap lỗi cấu trúc: ${[...problems, ...sprintProblems].join(' | ')}`);
  }
  return stories.map((s) => ({
    id: s.id,
    epic: s.epic,
    epicName: s.epicName,
    module: s.module,
    story: s.story,
    persona: s.persona,
    moscow: s.moscow,
    points: s.points,
    bdd: s.bdd,
    sprint: (byStory.get(s.id) || [])[0] || null,
  }));
}

export function render(rows) {
  return `/**
 * ⚠️  TỆP SINH TỰ ĐỘNG — ĐỪNG SỬA TAY.
 *
 * Sinh bởi \`scripts/build_backlog_manifest.mjs\` từ
 * \`docs/01-requirements/backlog.md\` (+ \`docs/07-delivery/roadmap.md\` cho sprint).
 * Sửa backlog rồi chạy:  node scripts/build_backlog_manifest.mjs
 * CI đỏ nếu tệp này lệch với backlog — xem \`scripts/check_backlog_sync.py\`.
 *
 * ${rows.length} story · ${rows.reduce((a, r) => a + (r.points || 0), 0)} điểm.
 */
export const BACKLOG = ${JSON.stringify(rows, null, 2)};

export const BY_ID = new Map(BACKLOG.map((s) => [s.id, s]));
`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = buildManifest();
  fs.writeFileSync(OUT, render(rows));
  console.log(`✔ ${path.relative(ROOT, OUT)} — ${rows.length} story / `
    + `${rows.reduce((a, r) => a + (r.points || 0), 0)} điểm`);
}
