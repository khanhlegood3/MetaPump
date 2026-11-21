/**
 * Nguồn sự thật DUY NHẤT cho story: `docs/01-requirements/backlog.md`.
 *
 * Vì sao module này tồn tại: repo từng có ba bản sao của cùng một story —
 *   (1) backlog.md (được CI kiểm), (2) GitHub Issues (trống), (3) seed.mjs
 *   chép tay 25–30 dòng vào SQLite của portal.
 * Cùng một story ở ba nơi thì không nơi nào đúng. Module này là chỗ DUY NHẤT
 * đọc backlog.md; mọi thứ khác (sync GitHub, seed portal, CI) dùng lại nó.
 *
 * KHÔNG ghi ngược vào backlog.md. Nó được sửa bằng tay, có review, và CI
 * kiểm cấu trúc. Ghi ngược từ công cụ là cách nhanh nhất để mất nguồn chuẩn.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.join(HERE, '..');
export const BACKLOG = path.join(ROOT, 'docs', '01-requirements', 'backlog.md');

/** Bóc `code` và **bold** để label/title sạch khi lên GitHub. */
function plain(s) {
  return s.replace(/`/g, '').replace(/\*\*/g, '').trim();
}

/**
 * Parse mục "## 2. Stories".
 *
 * Định dạng mỗi dòng (8 cột, cố định thứ tự):
 *   | ID | Story | Persona | MoSCoW | Pts | BDD | Screen | API |
 *
 * Trả về mảng story + danh sách lỗi cấu trúc. KHÔNG throw khi gặp dòng hỏng:
 * bên gọi cần báo được "dòng nào hỏng" chứ không phải chết im lặng.
 */
export function parseBacklog(md = fs.readFileSync(BACKLOG, 'utf8')) {
  const part = md.split('## 2. Stories')[1];
  if (!part) throw new Error('backlog.md: không tìm thấy mục "## 2. Stories"');
  const section = part.split(/\n## 3\./)[0];

  const epicOrder = [];
  const stories = [];
  const problems = [];
  let epic = null;

  for (const line of section.split('\n')) {
    const em = line.match(/^###\s+(E\d+)\s+·\s+(.+?)\s+\(([^)]+)\)/);
    if (em) {
      epic = { id: em[1], name: em[2].trim(), module: em[3].trim() };
      continue;
    }
    if (!line.startsWith('| MP-')) continue;

    const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
    if (cells.length !== 8) {
      problems.push(`sai số cột (${cells.length}/8): ${cells[0]}`);
      continue;
    }
    if (!epic) {
      problems.push(`story ${cells[0]} nằm ngoài epic nào`);
      continue;
    }
    if (!epicOrder.includes(epic.id)) epicOrder.push(epic.id);

    const [id, story, persona, moscow, pts, bdd, screen, api] = cells;
    const emptyFields = ['persona', 'moscow', 'pts']
      .filter((_, i) => !cells[2 + i]);
    if (emptyFields.length) problems.push(`${id}: thiếu ${emptyFields.join(', ')}`);

    stories.push({
      id,
      epic: epic.id,
      epicName: epic.name,
      module: epic.module,
      story,
      persona,
      moscow,
      points: pts === '—' ? null : Number(pts),
      bdd: bdd === '—' ? null : bdd,
      screen: screen === '—' ? null : screen,
      api: api === '—' ? null : api,
    });
  }

  return { stories, epics: epicOrder, problems };
}

/**
 * Parse BẢNG PHÂN BỔ CHUẨN: `docs/07-delivery/roadmap.md` §3b.
 *
 * Vì sao không đọc `backlog.md §3`: mục đó là bảng TÓM TẮT, dùng ký hiệu
 * khoảng (`MP-101…108`) cho ngắn. Bảng trong roadmap là nguồn sự thật đã được
 * `check_sprint_allocation.py` kiểm từng dòng và đối chiếu tổng điểm. Đọc bảng
 * tóm tắt sẽ báo sai "story không có sprint" cho 16 story chỉ vì chúng không
 * nằm trong dải viết tắt.
 *
 * Định dạng: `| **S1** | Foundation | MP-101, MP-103, ... | 7 | 16 |`
 */
export function parseRoadmapSprints(md) {
  const src = md ?? fs.readFileSync(
    path.join(ROOT, 'docs', '07-delivery', 'roadmap.md'), 'utf8');
  const byStory = new Map();
  const sprints = [];
  const problems = [];

  const re = /^\|\s*\*\*(S\d+)\*\*\s*\|([^|]*)\|([^|]*)\|\s*(\d+)\s*\|\s*(\d+)\s*\|/;
  for (const line of src.split('\n')) {
    const m = line.match(re);
    if (!m) continue;
    const [, sprint, theme, idsCell, count, pts] = m;
    const ids = (idsCell.match(/MP-\d+/g) || []);
    if (ids.length !== Number(count)) {
      problems.push(`${sprint}: ghi ${count} story nhưng liệt kê ${ids.length}`);
    }
    for (const id of ids) {
      if (!byStory.has(id)) byStory.set(id, []);
      byStory.get(id).push(sprint);
    }
    sprints.push({ sprint, theme: theme.trim(), ids, points: Number(pts) });
  }

  return { byStory, sprints, problems };
}

/**
 * Parse mục "## 3. Sprint allocation" → map story → sprint.
 *
 * LƯU Ý: đây là bảng tóm tắt trong backlog.md, dùng ký hiệu khoảng. Nó KHÔNG
 * đủ để suy ra sprint của từng story (16 story không nằm trong dải viết tắt).
 * Dùng `parseRoadmapSprints()` cho việc đó; hàm này giữ lại để tương thích.
 *
 * Ô "Stories" có dạng tổng hợp: `MP-101…108`, `MP-201…204, MP-501`,
 * `MP-503…505, MP-801…803`. Phải bung khoảng, nếu không sẽ báo sai
 * "story không thuộc sprint nào" cho phần lớn backlog.
 */
export function parseSprintAllocation(md = fs.readFileSync(BACKLOG, 'utf8')) {
  const part = md.split('## 3. Sprint allocation')[1];
  if (!part) return { byStory: new Map(), sprints: [] };
  const section = part.split(/\n## 4\./)[0];

  const byStory = new Map();
  const sprints = [];

  for (const line of section.split('\n')) {
    if (!line.startsWith('| S')) continue;
    const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
    if (cells.length < 4) continue;
    const [sprint, focus, storiesCell, gate] = cells;
    if (sprint === 'Sprint') continue;

    const ids = expandRanges(storiesCell);
    for (const id of ids) {
      if (byStory.has(id)) {
        byStory.get(id).push(sprint);
      } else {
        byStory.set(id, [sprint]);
      }
    }
    sprints.push({ sprint, focus, gate: gate === '—' ? null : plain(gate), ids });
  }

  return { byStory, sprints };
}

/** "MP-101…108, MP-201…204, MP-501" → ['MP-101'..'MP-108', ...] */
export function expandRanges(cell) {
  const out = [];
  for (const raw of cell.split(',')) {
    const tok = raw.trim();
    if (!tok) continue;
    // MP-101…108  |  MP-101...108  |  MP-101–108
    const m = tok.match(/^(MP-)(\d+)\s*(?:…|\.\.\.|–|-)\s*(\d+)$/);
    if (m) {
      const [, pre, a, b] = m;
      const from = Number(a);
      const to = Number(b);
      const pad = a.length;
      if (to >= from && to - from < 200) {
        for (let n = from; n <= to; n += 1) out.push(`${pre}${String(n).padStart(pad, '0')}`);
        continue;
      }
    }
    if (/^MP-\d+$/.test(tok)) out.push(tok);
  }
  return out;
}

/** Tiêu đề issue GitHub — mang ID để tìm lại không cần lưu state. */
export function issueTitle(s) {
  return `[${s.id}] ${plain(s.story)}`;
}

/** Label GitHub: ổn định, sắp xếp, không trùng. */
export function issueLabels(s, sprint) {
  // Module có thể là danh sách: `M5, M10`. GitHub từ chối tên label chứa dấu
  // phẩy (HTTP 422 "Label.name is invalid"), nên phải tách thành nhiều label.
  const modules = String(s.module || '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);

  const labels = [`story`, `epic:${s.epic}`, ...modules.map((m) => `module:${m}`),
    `moscow:${s.moscow}`];
  if (s.points != null) labels.push(`points:${s.points}`);
  if (sprint) labels.push(`sprint:${sprint}`);
  if (s.bdd) labels.push(`bdd`);
  return [...new Set(labels)];
}

/** Thân issue: người đọc trên GitHub không mở repo vẫn hiểu đủ. */
export function issueBody(s, sprint) {
  const row = (k, v) => (v ? `| **${k}** | ${plain(String(v))} |` : null);
  return [
    s.story,
    '',
    '| Trường | Giá trị |',
    '|---|---|',
    row('Story', s.id),
    row('Epic', `${s.epic} · ${s.epicName}`),
    row('Module', s.module),
    row('Persona', s.persona),
    row('MoSCoW', s.moscow),
    row('Estimate', s.points != null ? `${s.points} điểm` : null),
    row('BDD', s.bdd),
    row('Screen', s.screen),
    row('API', s.api),
    row('Sprint', sprint),
    '',
    '> Sinh tự động từ [`docs/01-requirements/backlog.md`](../blob/main/docs/01-requirements/backlog.md).',
    '> **Sửa ở đó, không sửa ở đây** — issue này là bản chiếu (projection) và sẽ bị ghi đè.',
  ].filter(Boolean).join('\n');
}

/** Đuôi nhận dạng do tool này tạo — dùng để không đụng vào issue người tạo. */
export const MANAGED_MARKER = '<!-- metapump:backlog-sync -->';

export function digest({ stories, epics, problems }) {
  const totalPoints = stories.reduce((a, s) => a + (s.points || 0), 0);
  return {
    stories: stories.length,
    epics: epics.length,
    totalPoints,
    problems: problems.length,
  };
}
