/**
 * Portal — tầng giao diện. Không có luật nghiệp vụ ở đây.
 *
 * Nguyên tắc: nếu UI và server bất đồng về quyền, SERVER đúng. UI chỉ ẩn nút
 * cho đỡ bấm nhầm; mọi hành động vẫn bị kiểm lại ở server bằng `can()`.
 */
// Import TƯƠNG ĐỐI, không phải '/assets/...': trình duyệt giải theo URL của module
// (cũng ra /assets/games/...), còn test jsdom chạy file này trực tiếp bằng Node
// nên cần đường dẫn tương đối. Một dòng đổi, hai môi trường đều đúng.
import { createGame } from './games/neon-drift.mjs';
import { mountNeonDrift } from './games/neon-drift.render.mjs';
import { WORK_STATS } from './work-items.generated.mjs';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const state = {
  me: null,
  actions: [],
  members: [],
  issues: [],
  gates: null,
  meta: null,
  filters: { q: '', kind: '', type: '', gate: '' },
  sessions: [],
  currentGame: 'neon_drift',
};

/* ------------------------------------------------------------------- api */

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'content-type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { message: text.slice(0, 200) }; }
  if (!res.ok) {
    const err = new Error((data && (data.message || data.error)) || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

const can = (a) => state.actions.includes(a);

/* ----------------------------------------------------------------- boot */

async function boot() {
  // Dải mở đầu đọc từ module dữ liệu TĨNH, không qua API. Đổ nó TRƯỚC mọi
  // `await`: nếu máy chủ có sự cố, trang vẫn phải mở ra với số liệu thật thay
  // vì một dải bìa trống chỉ có dấu "—".
  renderHero();
  wireHeroLinks();

  const [members, meta, authMode] = await Promise.all([
    api('/api/members'), api('/api/meta'), api('/api/auth/mode'),
  ]);
  state.members = Array.isArray(members.items) ? members.items : [];
  state.meta = meta;
  state.auth = authMode;

  // LỖI ĐÃ MẮC: `members.items` rỗng ⇒ `state.members[0]` là undefined ⇒
  // `target.id` ném "Cannot read properties of undefined (reading 'id')" và
  // TOÀN BỘ portal không khởi động, kèm thông điệp vô nghĩa cho người dùng.
  // Nguyên nhân gốc là DB chưa có thành viên; nhưng giao diện phải nói được
  // ĐIỀU ĐÓ, chứ không được sập.
  // Khi đã có đăng nhập thật, "chưa có ai trong DB" KHÔNG phải lỗi chặn: người
  // dùng còn chưa đăng nhập thì đương nhiên chưa có thành viên nào để hiển thị.
  // Ném lỗi ở đây sẽ khoá luôn chính cái nút đăng nhập.
  const canSelfSignup = !!(authMode.google_enabled || authMode.oauth_enabled);
  if (!state.members.length && !canSelfSignup) {
    throw new Error(
      'Cơ sở dữ liệu chưa có thành viên nào nên portal chưa có người dùng để '
      + 'đăng nhập. Đặt PORTAL_DOSSIER_SEED=1 trên server (hoặc chạy '
      + '`node portal/server.mjs` một lần) để nạp dữ liệu ban đầu.',
    );
  }

  // Khi OAuth bật, danh sách chọn-thành-viên là lỗ hổng chứ không phải tiện ích:
  // ai cũng chọn được `po`. Nên gỡ khỏi giao diện và thay bằng nút GitHub thật.
  if (!authMode.demo_login) {
    $('#actor-wrap')?.remove();
    const box = $('#auth-slot');
    if (box && authMode.google_enabled) {
      // Google là đường CHÍNH: user tự tạo tài khoản, PO duyệt vai trò sau.
      box.innerHTML = `
        <a class="btn sm" href="/auth/google">
          <svg width="14" height="14" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-2.8-.4-4H24v7.6h11.9c-.2 2-1.6 5-4.5 7l6.9 5.3c4-3.7 6.8-9.2 6.8-15.9z"/>
            <path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.4l-6.9-5.3c-1.9 1.3-4.5 2.2-7.6 2.2-5.8 0-10.7-3.8-12.5-9.1l-7.1 5.5C7.9 41 15.4 46 24 46z"/>
            <path fill="#FBBC05" d="M11.5 28.4c-.5-1.4-.7-2.9-.7-4.4s.3-3 .7-4.4l-7.1-5.5C2.9 17.1 2 20.5 2 24s.9 6.9 2.4 9.9l7.1-5.5z"/>
            <path fill="#EA4335" d="M24 10.7c4.1 0 6.9 1.8 8.5 3.3l6.2-6C34.9 4.4 29.9 2 24 2 15.4 2 7.9 7 4.4 14.1l7.1 5.5c1.8-5.3 6.7-8.9 12.5-8.9z"/>
          </svg>
          Đăng nhập bằng Google</a>
        <span class="tiny muted" style="max-width:150px;line-height:1.35;">
          tài khoản mới cần PO duyệt vai trò</span>`;
    } else if (box) {
      box.innerHTML = `
        <a class="btn sm" href="/auth/github">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38
              0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01
              1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95
              0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 2-.27
              c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15
              0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/>
          </svg>
          Đăng nhập bằng GitHub</a>
        <span class="tiny muted" style="max-width:150px;line-height:1.35;">
          chỉ thành viên ${esc(authMode.org || '')} mới vào được</span>`;
    }
  }

  // Thông báo lỗi OAuth do máy chủ chuyển về dưới dạng query — đọc rồi xoá khỏi URL.
  const qs = new URLSearchParams(window.location.search);
  if (qs.get('auth_error')) {
    toast(qs.get('auth_msg') || 'Đăng nhập thất bại.', 'bad');
    window.history.replaceState({}, '', window.location.pathname);
  } else if (qs.get('login') === 'ok') {
    toast('Đã đăng nhập.', 'good');
    window.history.replaceState({}, '', window.location.pathname);
  } else if (qs.get('login') === 'new') {
    // Người mới: nói rõ đang ở vai trò nào và chờ ai — nếu không họ sẽ tưởng
    // portal bị lỗi khi thấy mình chỉ đọc được.
    toast('Đã tạo tài khoản. Bạn đang ở vai trò Business (chỉ đọc) và chờ '
      + 'Project Owner duyệt vai trò trong tab Phân quyền.', 'good', 9000);
    window.history.replaceState({}, '', window.location.pathname);
  }

  const chip = $('#mode-chip');
  const live = meta.github_mode === 'live';
  chip.classList.add(live ? 'live' : 'sim');
  $('#mode-text').textContent = live ? 'GitHub thật' : 'GitHub mô phỏng';
  chip.title = meta.note;
  $('#foot-mode').textContent = live
    ? `GitHub: đang gọi thật → ${meta.repo}`
    : 'GitHub: mô phỏng (chưa đặt PORTAL_GITHUB=live + GITHUB_TOKEN trên server)';

  const sel = $('#actor-select');
  sel.innerHTML = state.members.map((m) => {
    const tag = m.kind === 'ai' ? ' · AI' : '';
    const role = { po: 'Project Owner', maintainer: 'Maintainer', dev: 'Dev', ai_agent: 'AI Agent Dev', business: 'Business' }[m.role] || m.role;
    return `<option value="${esc(m.id)}">${esc(m.name)} — ${esc(role)}${tag}</option>`;
  }).join('');

  const saved = localStorage.getItem('mp_actor');
  const target = state.members.find((m) => m.id === saved) || state.members.find((m) => m.role === 'po') || state.members[0];
  sel.value = target.id;
  await login(target.id);

  sel.addEventListener('change', () => login(sel.value));

  await refreshAll();
}

async function login(memberId) {
  // Chế độ OAuth: danh tính do phiên máy chủ quyết định, không chọn tay.
  if (state.auth && !state.auth.demo_login) {
    const me = await api('/api/me');
    state.me = me.actor;
    state.actions = me.actions;
    paintActor();
    return;
  }
  const r = await api('/api/login', { method: 'POST', body: { member_id: memberId } });
  state.me = r.actor;
  state.actions = r.actions;
  localStorage.setItem('mp_actor', memberId);
  paintActor();
}

function paintActor() {
  const a = state.me;
  if (!a) return;
  const av = $('#me-avatar');
  av.textContent = a.kind === 'ai' ? '✦' : a.name.trim().charAt(0).toUpperCase();
  av.className = `avatar ${a.kind === 'ai' ? 'ai' : ''} ${a.role === 'po' ? 'po' : ''}`;
  av.title = `${a.name} · ${a.role}`;
  $('#btn-new-issue').disabled = !can('issue.create');
  $('#btn-new-issue').title = can('issue.create') ? '' : 'Vai trò của bạn không tạo được issue (chỉ đọc và bình luận).';
}

async function refreshAll() {
  const [issues, gates, activity] = await Promise.all([
    api('/api/issues'), api('/api/gates'), api('/api/activity'),
  ]);
  state.issues = issues.items;
  state.gates = gates;
  renderHero();
  renderOverview(activity.items);
  renderBoard();
  renderGates();
  paintActor();
}

/* ------------------------------------------------------------------- hero */

/**
 * Đổ bốn con số của dải mở đầu.
 *
 * Nguồn là `work-items.generated.mjs` — tệp SINH từ `docs/08-adr`, có cổng
 * `check_work_items_sync.py` canh nên không thể lệch khỏi tài liệu. Cố ý
 * KHÔNG nhập số vào HTML: một dải bìa ghi số cứng là chỗ dễ lệch nhất trong cả
 * portal, vì nó nằm ngoài mọi thứ mà người sửa sau nghĩ tới khi sửa ADR.
 */
function renderHero() {
  const put = (id, v) => {
    const el = $('#' + id);
    if (el) el.textContent = String(v);
  };
  put('hs-adr', WORK_STATS.adrTotal);
  put('hs-open', WORK_STATS.adrOpen);
  put('hs-q', WORK_STATS.adrQuestions);
  put('hs-items', WORK_STATS.adrOpen + WORK_STATS.adrQuestions);
}

/**
 * Nối ba nút của dải mở đầu vào điều hướng trong trang.
 *
 * LỖI ĐÃ MẮC: nút "Tài liệu cho nhà đầu tư" từng trỏ `/doc`, một đường KHÔNG
 * TỒN TẠI — server chỉ có `/doc/:token` (mở một tài liệu bằng mã truy cập).
 * Bấm vào là 404. Lỗi này lọt qua mọi cổng: `check_assets` chỉ bóc
 * `<link href>`/`<script src>`/`<img src>`, mà `<a href>` cố ý bị loại.
 *
 * Nên thay vì thêm một bộ kiểm quét mọi `<a href>` (sẽ báo nhầm các link
 * GitHub ngoài miền), ba nút này chuyển sang `href="#view-…"`, và
 * `check_hero_links` dưới đây khẳng định MỌI anchor trong `.hero-actions` đều
 * trỏ tới một `section.view` CÓ THẬT trong chính document này. Như vậy không
 * cần đoán route nào tồn tại: nếu đích không có trong DOM thì đó là lỗi.
 */
function wireHeroLinks() {
  $$('.hero-actions a[href^="#view-"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href').slice(1);
      if (!document.getElementById(id)) return;   // để trình duyệt xử lý, đừng chặn
      e.preventDefault();
      showView(id.replace(/^view-/, ''), { focus: true });
      document.getElementById(id).scrollIntoView?.({ block: 'start' });
    });
  });
}

/* -------------------------------------------------------------- overview */

function renderOverview(activity) {
  const g = state.gates;
  const issues = state.issues;
  const aiCount = issues.filter((i) => i.author_kind === 'ai').length;
  const open = issues.filter((i) => i.status !== 'done').length;
  const bugs = issues.filter((i) => i.type === 'bug').length;

  const signed = g.gates.filter((x) => x.signed).length;
  $('#kpi-grid').innerHTML = [
    { l: 'Cổng đã ký', v: `${signed}<small>/${g.total}</small>`, f: `${g.percent}% mục checklist đạt` },
    { l: 'Mục đang đỏ', v: String(g.gates.reduce((a, x) => a + x.failed + x.notRun, 0)), f: 'chưa đạt hoặc chưa chạy — đều tính là chưa xong' },
    { l: 'Việc đang mở', v: String(open), f: `${bugs} bug · ${aiCount} issue do AI tạo` },
    { l: 'Cổng đang chặn', v: String(g.blockedBy.length), f: g.blockedBy.join(' · ') || 'không có' },
  ].map((k) => `
    <div class="kpi">
      <div class="label">${esc(k.l)}</div>
      <div class="value">${k.v}</div>
      <div class="foot">${esc(k.f)}</div>
    </div>`).join('');

  $('#gate-rail').innerHTML = g.gates.map((x) => {
    const st = x.signed ? 'signed' : (x.failed || x.notRun) ? 'blocked' : 'ready';
    const cls = st === 'signed' ? '' : x.failed ? 'bad' : 'warn';
    return `
      <button class="gate-chip" data-state="${st}" data-gate="${x.gate}" title="${esc(x.name)}">
        <div class="top">
          <span class="gid">${x.gate}</span>
          <span class="badge ${x.signed ? 'ok' : x.failed ? 'bad' : 'warn'}">${x.signed ? 'đã ký' : x.failed ? `${x.failed} lỗi` : `${x.notRun} chưa chạy`}</span>
        </div>
        <div class="gname">${esc(x.name)}</div>
        <div class="bar ${cls}"><i style="width:${x.percent}%"></i></div>
        <div class="tiny muted" style="margin-top:5px;">${x.passed}/${x.total} mục</div>
      </button>`;
  }).join('');
  $$('#gate-rail .gate-chip').forEach((b) => b.addEventListener('click', () => {
    showView('gates');
    setTimeout(() => {
      const card = $(`.gate-card[data-gate="${b.dataset.gate}"]`);
      if (card) { card.classList.add('open'); card.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    }, 60);
  }));

  // người đọc không cần đọc code: mỗi mục đỏ là một câu "vì sao chưa xong"
  const blockers = [];
  for (const x of g.gates) {
    for (const it of x.items) {
      if (it.pass === false) blockers.push({ kind: 'bad', t: it.text, d: `${x.gate} · ${it.evidence || 'không có bằng chứng'} · người chịu: ${esc(x.owner)}` });
      else if (it.pass === null) blockers.push({ kind: 'warn', t: it.text, d: `${x.gate} · chưa ai chạy kiểm tra này` });
    }
  }
  $('#blocked-count').textContent = `${blockers.length} mục`;
  $('#blockers').innerHTML = blockers.length
    ? blockers.slice(0, 9).map((b) => `<div class="blocker"><div class="mark ${b.kind}">${b.kind === 'bad' ? '!' : '?'}</div>
        <div><div class="t">${esc(b.t)}</div><div class="d">${esc(b.d)}</div></div></div>`).join('')
    : '<div class="empty">Không có mục nào đang chặn.</div>';

  $('#feed').innerHTML = activity.length ? activity.map((e) => {
    const who = state.members.find((m) => m.id === e.actor_id);
    return `<div class="feed-item">
      <div class="ico">${e.actor_kind === 'ai' ? '✦' : '·'}</div>
      <div class="what"><b>${esc(e.issue_key)}</b> — ${esc(humanAction(e.action))}
        ${e.detail ? `<span class="muted">· ${esc(e.detail)}</span>` : ''}
        <span class="muted">· ${esc(who ? who.name : e.actor_id)}</span></div>
      <div class="when">${esc(ago(e.created_at))}</div>
    </div>`;
  }).join('') : '<div class="empty">Chưa có hoạt động.</div>';

  // "ai đang làm gì" — gộp theo người, kể cả AI
  const byActor = new Map();
  for (const i of state.issues) {
    if (!i.assignee_id) continue;
    if (!byActor.has(i.assignee_id)) byActor.set(i.assignee_id, []);
    byActor.get(i.assignee_id).push(i);
  }
  const rows = [...byActor.entries()].map(([id, list]) => {
    const m = state.members.find((x) => x.id === id);
    return { m, list };
  }).filter((r) => r.m);
  $('#who-does-what').innerHTML = rows.length ? rows.map(({ m, list }) => `
    <div class="blocker">
      <div class="avatar ${m.kind === 'ai' ? 'ai' : ''} ${m.role === 'po' ? 'po' : ''}" style="margin-top:0;">${m.kind === 'ai' ? '✦' : esc(m.name.charAt(0))}</div>
      <div style="flex:1;">
        <div class="t">${esc(m.name)} <span class="badge ${m.kind === 'ai' ? 'ai' : m.role === 'po' ? 'po' : ''}">${roleLabel(m.role)}</span></div>
        <div class="d">${list.map((i) => `<span class="mono">${esc(i.issue_key)}</span> ${esc(i.status)}`).join(' · ')}</div>
      </div>
    </div>`).join('') : '<div class="empty">Chưa có việc nào được giao.</div>';
}

const roleLabel = (r) => ({ po: 'Project Owner', maintainer: 'Maintainer', dev: 'Dev', ai_agent: 'AI Agent Dev', business: 'Business' }[r] || r);

function humanAction(a) {
  const map = {
    'issue.created': 'tạo issue',
    'status.changed': 'đổi trạng thái',
    'pr.opened.live': 'mở PR (thật)',
    'pr.opened.simulated': 'mở PR (mô phỏng)',
    'branch.created.live': 'tạo nhánh (thật)',
    'branch.created.simulated': 'tạo nhánh (mô phỏng)',
    'pr.reviewed': 'duyệt PR',
  };
  if (a.startsWith('gate.signed.')) return `ký cổng ${a.split('.').pop()}`;
  return map[a] || a;
}

function ago(iso) {
  const d = (Date.now() - new Date(iso).getTime()) / 1000;
  if (d < 60) return 'vừa xong';
  if (d < 3600) return `${Math.floor(d / 60)} phút`;
  if (d < 86400) return `${Math.floor(d / 3600)} giờ`;
  return `${Math.floor(d / 86400)} ngày`;
}

/* ----------------------------------------------------------------- board */

function renderBoard() {
  const gateSel = $('#f-gate');
  if (gateSel.options.length <= 1) {
    gateSel.innerHTML = '<option value="">Mọi cổng</option>' +
      ['P01', 'P02', 'P03', 'P04', 'P05', 'P06'].map((g) => `<option value="${g}">${g}</option>`).join('');
  }

  const f = state.filters;
  const list = state.issues.filter((i) => {
    if (f.kind && i.author_kind !== f.kind) return false;
    if (f.type && i.type !== f.type) return false;
    if (f.gate && i.gate !== f.gate) return false;
    if (f.q && !(`${i.issue_key} ${i.title}`.toLowerCase().includes(f.q.toLowerCase()))) return false;
    return true;
  });

  const cols = [
    { id: 'backlog', name: 'Chờ làm' },
    { id: 'in_progress', name: 'Đang làm' },
    { id: 'in_review', name: 'Chờ duyệt' },
    { id: 'done', name: 'Xong' },
  ];

  $('#board').innerHTML = cols.map((c) => {
    const items = list.filter((i) => i.status === c.id || (c.id === 'backlog' && i.status === 'blocked'));
    return `<div>
      <div class="col-head"><span class="nm">${c.name}</span><span class="n">${items.length}</span></div>
      ${items.length ? items.map(issueCard).join('') : '<div class="empty" style="padding:14px;">trống</div>'}
    </div>`;
  }).join('');

  $$('#board .issue').forEach((el) => el.addEventListener('click', () => openIssue(el.dataset.key)));
}

function issueCard(i) {
  const ai = i.author_kind === 'ai';
  return `<article class="issue" data-key="${esc(i.issue_key)}" data-kind="${ai ? 'ai' : 'human'}" data-type="${esc(i.type)}" data-status="${esc(i.status)}" tabindex="0" role="button">
    <div class="k">${esc(i.issue_key)}</div>
    <div class="t">${esc(i.title)}</div>
    <div class="meta">
      ${ai ? '<span class="badge ai">AI tạo</span>' : ''}
      ${i.type === 'bug' ? '<span class="badge bad">bug</span>' : ''}
      ${i.gate ? `<span class="badge">${esc(i.gate)}</span>` : ''}
      ${i.branch ? '<span class="badge info">có nhánh</span>' : ''}
      ${i.pr_number ? `<span class="badge ${i.checks_green ? 'ok' : 'warn'}">PR #${i.pr_number}</span>` : ''}
      ${i.ai_confidence ? `<span class="badge ai">tin cậy: ${esc(i.ai_confidence)}</span>` : ''}
    </div>
  </article>`;
}

/* ---------------------------------------------------------------- drawer */

let drawerOpenKey = null;

async function openIssue(key) {
  drawerOpenKey = key;
  const { issue, events, branches } = await api(`/api/issues/${key}`);
  $('#drawer-key').textContent = `${issue.issue_key} · ${issue.type} · ${issue.module || 'no module'}`;
  $('#drawer-title').textContent = issue.title;

  const ai = issue.author_kind === 'ai';
  const author = state.members.find((m) => m.id === issue.author_id);

  let handoff = null;
  try { handoff = await api(`/api/issues/${key}/handoff`); } catch { /* không có quyền */ }

  const body = $('#drawer-body');
  body.innerHTML = `
    <div class="row wrap" style="margin-bottom:16px;">
      <span class="badge ${ai ? 'ai' : ''}">${ai ? 'AI tạo' : 'người tạo'}</span>
      <span class="badge">${esc(issue.status)}</span>
      ${issue.gate ? `<span class="badge info">${esc(issue.gate)}</span>` : ''}
      ${issue.module ? `<span class="badge">${esc(issue.module)}</span>` : ''}
      ${issue.ai_confidence ? `<span class="badge warn">tin cậy ${esc(issue.ai_confidence)}</span>` : ''}
    </div>

    <div class="field"><label>Chuyện gì</label><div class="v quote">${esc(issue.body || '—')}</div></div>
    <div class="field"><label>Nghiệm thu</label><div class="v">${esc(issue.acceptance || '—')}</div></div>
    <div class="row" style="gap:22px;margin-bottom:18px;">
      <div><div class="eyebrow">Người tạo</div><div class="v">${esc(author ? author.name : issue.author_id)}</div></div>
      ${issue.prompt_ref ? `<div><div class="eyebrow">Prompt đã dùng</div><div class="v mono tiny">${esc(issue.prompt_ref)}</div></div>` : ''}
      ${issue.reviewed_by ? `<div><div class="eyebrow">Đã duyệt bởi</div><div class="v">${esc(nameOf(issue.reviewed_by))}</div></div>` : ''}
    </div>

    ${handoff ? renderHandoff(handoff) : ''}

    <div class="field" style="margin-top:20px;">
      <label>Nhánh &amp; PR</label>
      ${branches.length ? branches.map((b) => `
        <div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line);">
          <span class="mono small">${esc(b.name)}</span>
          <span class="badge ${b.mode === 'live' ? 'ok' : 'warn'}">${b.mode}${b.sha ? ` · ${esc(String(b.sha).slice(0, 7))}` : ''}</span>
        </div>`).join('') : '<div class="tiny muted">chưa có nhánh</div>'}
    </div>

    <div class="field">
      <label>Lịch sử</label>
      <div class="timeline">${events.map((e) => {
        const who = state.members.find((m) => m.id === e.actor_id);
        return `<div class="tl" data-kind="${e.actor_kind === 'ai' ? 'ai' : who && who.role === 'po' ? 'po' : ''}">
          <div class="pt"></div>
          <div><div class="a"><b>${esc(humanAction(e.action))}</b> · ${esc(who ? who.name : e.actor_id)}</div>
          <div class="w">${esc(new Date(e.created_at).toLocaleString('vi-VN'))}${e.detail ? ` · ${esc(e.detail)}` : ''}</div></div>
        </div>`;
      }).join('')}</div>
    </div>

    <div class="row wrap" style="gap:8px;border-top:1px solid var(--line);padding-top:16px;">
      <button class="btn primary" id="btn-branch" ${can('branch.create') && handoff && handoff.ready ? '' : 'disabled'}>Tạo nhánh GitHub</button>
      <button class="btn" id="btn-pr" ${can('pr.open') ? '' : 'disabled'}>Mở PR</button>
      <button class="btn" id="btn-review" ${can('pr.review') && issue.author_id !== (state.me && state.me.id) ? '' : 'disabled'}>Duyệt (review)</button>
      <div class="spacer"></div>
      <button class="btn danger" id="btn-merge" ${can('pr.merge') ? '' : 'disabled'} title="Portal không merge — bấm để xem còn thiếu gì">Kiểm điều kiện merge</button>
    </div>
    <p class="tiny muted" style="margin-top:10px;">
      Ba nút đầu gọi API thật nếu server đang ở chế độ GitHub thật; nếu không, chúng chạy ở chế độ mô phỏng
      với cùng hình dạng dữ liệu trả về. Nút thứ tư không bao giờ merge — xem giải thích ở tab Phân quyền.
    </p>
  `;

  if (handoff) wireCopyButtons();
  $('#btn-branch').onclick = () => doBranch(issue.issue_key);
  $('#btn-pr').onclick = () => doPr(issue.issue_key);
  $('#btn-review').onclick = () => doReview(issue.issue_key);
  $('#btn-merge').onclick = () => doMergeCheck(issue.issue_key);

  $('#backdrop').classList.add('open');
  $('#drawer').classList.add('open');
}

const nameOf = (id) => (state.members.find((m) => m.id === id) || {}).name || id;

function renderHandoff(h) {
  return `
    <div class="card tight" style="background:var(--bg-2);margin-bottom:18px;">
      <div class="card-h" style="margin-bottom:10px;">
        <div>
          <span class="eyebrow">Gói bàn giao</span>
          <div class="small muted" style="margin-top:2px;">
            ${h.ready ? 'Đủ điều kiện (DoR) — chạy được ngay' : `Chưa đủ: ${esc(h.problems.join('; '))}`}
          </div>
        </div>
        <span class="badge ${h.ready ? 'ok' : 'warn'}">${h.ready ? 'sẵn sàng' : 'thiếu'}</span>
      </div>

      <div class="handoff-block">
        <div class="cap"><span class="eyebrow">Tên nhánh</span></div>
        <pre class="code">${esc(h.branch)}</pre>
        <button class="copy" data-copy="${esc(h.branch)}">copy</button>
      </div>

      <div class="handoff-block">
        <div class="cap"><span class="eyebrow">Commit message</span></div>
        <pre class="code">${esc(h.commit)}</pre>
        <button class="copy" data-copy="${esc(h.commit)}">copy</button>
      </div>

      <div class="handoff-block">
        <div class="cap"><span class="eyebrow">Lệnh chạy</span></div>
        <pre class="code">${esc(h.commands.join('\n'))}</pre>
        <button class="copy" data-copy="${esc(h.commands.join('\n'))}">copy</button>
      </div>
      <p class="tiny muted">Nhánh sinh tự động luôn chứa mã issue — server kiểm lại trước khi tạo, nên không thể sinh nhánh lạc.</p>
    </div>`;
}

function wireCopyButtons() {
  $$('#drawer-body .copy').forEach((b) => {
    b.onclick = async () => {
      try {
        await navigator.clipboard.writeText(b.dataset.copy);
        b.classList.add('done'); b.textContent = 'đã copy';
        setTimeout(() => { b.classList.remove('done'); b.textContent = 'copy'; }, 1600);
      } catch {
        toast('Trình duyệt chặn clipboard — bôi đen và Ctrl+C.', 'bad');
      }
    };
  });
}

async function doBranch(key) {
  try {
    const r = await api(`/api/issues/${key}/branch`, { method: 'POST', body: {} });
    toast(`Đã tạo nhánh (${r.github.mode}): ${r.branch.name}`, r.github.mode === 'live' ? 'good' : '');
    await refreshAll(); await openIssue(key);
  } catch (e) { toast(e.message, 'bad'); }
}

async function doPr(key) {
  try {
    const r = await api(`/api/issues/${key}/pr`, { method: 'POST', body: {} });
    toast(`PR #${r.number} (${r.mode})`, r.mode === 'live' ? 'good' : '');
    await refreshAll(); await openIssue(key);
  } catch (e) { toast(e.message, 'bad'); }
}

async function doReview(key) {
  try {
    await api(`/api/issues/${key}/review`, { method: 'POST', body: {} });
    toast('Đã duyệt.', 'good');
    await refreshAll(); await openIssue(key);
  } catch (e) { toast(e.message, 'bad'); }
}

async function doMergeCheck(key) {
  try {
    await api(`/api/issues/${key}/merge`, { method: 'POST', body: {} });
  } catch (e) { toast(e.message, 'bad'); }
}

function closeDrawer() {
  $('#backdrop').classList.remove('open');
  $('#drawer').classList.remove('open');
  drawerOpenKey = null;
}

/* ----------------------------------------------------------------- gates */

function renderGates() {
  const g = state.gates;
  $('#gate-list').innerHTML = g.gates.map((x) => `
    <div class="gate-card ${x.signed ? 'signed' : ''}" data-gate="${x.gate}">
      <div class="gate-card-head" data-toggle>
        <div class="gate-big">${x.gate}</div>
        <div style="flex:1;">
          <div class="row" style="gap:8px;">
            <h3>${esc(x.name)}</h3>
            ${x.signed ? '<span class="badge ok">đã ký</span>' : x.failed ? `<span class="badge bad">${x.failed} mục lỗi</span>` : `<span class="badge warn">${x.notRun} chưa chạy</span>`}
          </div>
          <div class="tiny muted" style="margin-top:3px;">người chịu: ${esc(x.owner)}</div>
          <div class="row" style="gap:10px;margin-top:7px;">
            <div class="bar ${x.signed ? '' : x.failed ? 'bad' : 'warn'}" style="flex:1;"><i style="width:${x.percent}%"></i></div>
            <span class="mono tiny muted">${x.passed}/${x.total}</span>
          </div>
        </div>
      </div>
      <div class="gate-body">
        ${x.items.map((it) => `
          <div class="check" data-pass="${it.pass === null ? 'null' : it.pass}">
            <div class="box">${it.pass === true ? '✓' : it.pass === false ? '!' : ''}</div>
            <div>
              <div class="txt"><span class="cid">${it.id}</span>${esc(it.text)}</div>
              ${it.evidence ? `<div class="ev">${esc(it.evidence)}</div>` : (it.pass === null ? '<div class="ev">chưa chạy kiểm tra</div>' : '')}
            </div>
            <div>${it.auto ? `<span class="badge info">${esc(it.auto)}</span>` : '<span class="badge">thủ công</span>'}</div>
          </div>`).join('')}

        <div class="sign-block ${x.signed ? 'done' : x.ready ? 'ready' : ''}">
          ${x.signed
            ? `<div class="row"><span class="badge ok">đã ký</span>
                 <span class="small">${esc(nameOf(x.signedBy))} · ${esc(new Date(x.signedAt).toLocaleString('vi-VN'))}</span></div>`
            : x.ready
              ? `<div class="row wrap" style="justify-content:space-between;">
                   <div><div class="small"><b>Đủ điều kiện ký.</b> Chỉ Project Owner ký được.</div>
                   <div class="tiny muted">Ký là hành động có tên, có thời điểm, không rút lại âm thầm được.</div></div>
                   <button class="btn primary" data-sign="${x.gate}" ${state.me && state.me.role === 'po' ? '' : 'disabled'}>Ký cổng ${x.gate}</button>
                 </div>`
              : `<div class="small muted">Chưa ký được — còn ${x.total - x.passed} mục chưa đạt.
                 Không có "ký tạm".</div>`}
        </div>
      </div>
    </div>`).join('');

  $$('#gate-list .gate-card-head').forEach((h) => h.addEventListener('click', () => h.parentElement.classList.toggle('open')));
  $$('#gate-list [data-sign]').forEach((b) => b.addEventListener('click', async (ev) => {
    ev.stopPropagation();
    try {
      await api(`/api/gates/${b.dataset.sign}/sign`, { method: 'POST', body: { note: 'ký từ portal' } });
      toast(`Đã ký cổng ${b.dataset.sign}`, 'good');
      const gates = await api('/api/gates');
      state.gates = gates;
      renderGates();
      renderOverview([]);
      const card = $(`.gate-card[data-gate="${b.dataset.sign}"]`);
      if (card) card.classList.add('open');
    } catch (e) { toast(e.message, 'bad'); }
  }));
}

/* ------------------------------------------------------------- playground */

/**
 * Danh mục game trong playground.
 *
 * `hasSource` quyết định có nút tải gói hay không. Phải KHỚP với
 * `GAME_CATALOG` phía server — nếu client hiện nút cho game mà server chưa có
 * engine, người dùng bấm vào sẽ nhận 409 và tưởng hệ thống hỏng.
 *
 * `version` bám theo bản đã duyệt trên portal, không phải bản studio tự khai.
 */
/**
 * Game ngoài được nhúng vào Playground.
 *
 * Một nguồn duy nhất để đổi URL — và nó phải khớp `frame-src` trong CSP
 * (`vercel.json` + `portal/server.mjs`). Có test canh cả hai (`adapter.test.mjs`).
 *
 * Vì sao là `index.html?demo=1` chứ không phải `/games/dino-race/`:
 * project đó bật Vercel SSO (`ssoProtection: all_except_custom_domains`). Gốc `/`
 * và `/index.html` trả trang đăng nhập Vercel, nhưng các tệp tĩnh dưới
 * `/games/…` thì công khai. Đã đo: cả hai URL dưới đây đều trả nội dung game.
 */
const EXTERNAL_DINO = {
  url: 'https://game9k-starter-kit-black.vercel.app/games/dino-race/index.html?demo=1',
  origin: 'https://game9k-starter-kit-black.vercel.app',
  repo: 'lexuankhanh1612/Game9K-Starter-Kit',
  licence: null, // không có file LICENSE trong repo đó — ghi ra, đừng đoán
};

const GAMES = [
  // `playPath`: trang chơi RIÊNG `/play/:id` (ADR-0033). Khác `frame` ở chỗ nó
  // là trang của TA, có SDK, đếm phút chơi. `playable: true` vẫn giữ để canvas
  // Neon Drift dùng chung `#stage` trong tab này.
  { id: 'neon_drift', name: 'Neon Drift', studio: 'Linh Games', version: 'v1.0', stars: '4.06', playable: true, hasSource: true, icon: '◈', playPath: '/play/neon_drift' },
  { id: 'bubble_tactics', name: 'Bubble Tactics', studio: '—', version: 'v2.1.0', stars: '4.32', icon: '◉' },
  { id: 'paper_kingdom', name: 'Paper Kingdom', studio: '—', version: 'v0.9.4', stars: '3.74', icon: '▤' },
  { id: 'rush_hour_9', name: 'Rush Hour 9', studio: '—', version: 'v3.0.1', stars: '4.51', icon: '⬢' },
  { id: 'tile_zen', name: 'Tile Zen', studio: '—', version: 'v1.2.3', stars: '4.18', icon: '▦' },
  { id: 'mecha_brawl', name: 'Mecha Brawl', studio: '—', version: 'v0.4.0', stars: '3.12', icon: '✖' },
  // Game mẫu của Starter Kit (ADR-0027). KHÁC Neon Drift: nó chạy trong iframe
  // riêng vì là bản sinh tự động từ starter-kit/, không phải module của portal.
  // `playable: false` để không bấm nhầm vào canvas Neon Drift; nút mở là `frame`.
  { id: 'dino_race', name: 'Đua khủng long', studio: 'Starter Kit', version: 'v1.0', stars: '—', frame: '/assets/games/dino-race.html', icon: '🦕' },
  // Game ngoài: project Vercel KHÁC (repo `Game9K-Starter-Kit`), nhúng qua iframe.
  //
  // Khác bản nội bộ ở trên ba điểm, và cả ba đều có lý do:
  //   1. KHÁC ORIGIN ⇒ không có handshake nonce. Nonce chỉ có nghĩa khi cùng origin;
  //      một iframe khác origin đã được trình duyệt cô lập sẵn.
  //   2. `demo=1` ⇒ chạy bằng người xem GIẢ. Chưa nối TikTok/YouTube thật, và UI phải
  //      nói đúng như vậy thay vì để người xem tưởng đang xem live thật.
  //   3. Repo nguồn CÔNG KHAI nhưng KHÔNG có file LICENSE (`license: null`) và nó dùng
  //      `tiktok-live-connector` — thứ ADR-0027 loại khỏi MetaPump. Ta **chỉ nhúng URL**,
  //      không chép một dòng nào. Nguồn + trạng thái licence được ghi thẳng trên UI.
  {
    id: 'dino_live',
    name: 'Dino Race LIVE',
    studio: 'Game9K-Starter-Kit',
    version: 'demo',
    stars: '—',
    icon: '🏁',
    frame: EXTERNAL_DINO.url,
    external: true,
  },
];

/** Game hiện có source để bàn giao cho studio. */
const HANDOFF_GAMES = GAMES.filter((g) => g.hasSource);

let drift = null;

function renderGames() {
  // Đếm TỪ DANH SÁCH, không chép tay. Nhãn "1 / 6" từng trôi ngay khi thêm game thứ 7
  // (ADR-0031) — đúng loại nợ Q59: một con số chép tay không ai kiểm.
  const cnt = $('#game-count');
  if (cnt) {
    const runs = GAMES.filter((g) => g.playable || g.frame).length;
    cnt.textContent = `${runs} / ${GAMES.length} chạy được`;
  }

  $('#game-list').innerHTML = GAMES.map((g) => `
    <div class="game-item ${g.playable ? 'playable' : ''}" data-game="${g.id}" aria-selected="${g.id === state.currentGame}">
      <div class="game-ico">${g.icon}</div>
      <div>
        <div class="game-nm">${esc(g.name)}</div>
        <div class="game-meta">${esc(g.version)} · ★${esc(g.stars)}${g.studio !== '—' ? ` · ${esc(g.studio)}` : ''}</div>
      </div>
      ${g.hasSource
    ? '<button class="btn sm dl" data-game="' + esc(g.id) + '" title="Tải gói source để bàn giao cho studio">⤓ Tải</button>'
    : ''}
      ${g.playPath
    // Liên kết THẬT (`<a>`), không phải nút gọi JS: mở tab mới được, copy link
    // được, và không phụ thuộc app.js còn sống. Một nút gọi `window.open` hỏng
    // ngay khi bị trình duyệt chặn popup.
    ? '<a class="btn sm play-page" href="' + esc(g.playPath) + '">▶ Trang chơi</a>'
    : ''}
      ${g.frame
    ? '<button class="btn sm open-frame" data-frame="' + esc(g.frame) + '" data-nm="' + esc(g.name)
      + '"' + (g.external ? ' data-ext="1"' : '') + '>▶ Mở</button>'
    : ''}
      <span class="badge ${g.playable || g.frame ? 'ok' : ''}">${
    g.external ? 'demo' : g.playable ? 'chơi' : g.frame ? 'chơi' : 'khung'}</span>
    </div>`).join('');

  // Nút "Mở": mở game trong iframe, có handshake nonce (REQ-M3-001).
  //
  // Vì sao phải handshake: game nằm cùng origin với portal, NHƯNG nó vẫn có thể
  // bị nhúng ở nơi khác. Nonce tách PHIÊN — script khác trong cùng trang cha vẫn
  // đọc được nonce nếu cùng origin, đó là giới hạn đã ghi ở ADR-0027 §7.
  $$('#game-list .open-frame').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (btn.dataset.ext) openExternalGame(btn.dataset.frame, btn.dataset.nm);
      else openGameFrame(btn.dataset.frame, btn.dataset.nm);
    });
  });

  // Nút tải: gọi route CÓ KIỂM QUYỀN. Không dùng thẻ <a href> trần vì cần biết
  // lỗi (401/409) để báo cho người dùng thay vì tải về một trang lỗi.
  $$('#game-list .dl').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();          // đừng kích hoạt cả hàng
      const id = btn.dataset.game;
      btn.disabled = true;
      const old = btn.textContent;
      btn.textContent = '…';
      try {
        // Phiên đi qua COOKIE (`mp_session`, HttpOnly) — không có `state.session`.
        // `credentials: 'same-origin'` là bắt buộc, thiếu nó là 401 dù đã đăng nhập.
        const r = await fetch(`/api/games/${encodeURIComponent(id)}/source`, {
          credentials: 'same-origin',
        });
        if (!r.ok) {
          const j = await r.json().catch(() => ({}));
          throw new Error(j.message || `Không tải được (${r.status})`);
        }
        const blob = await r.blob();
        const name = (r.headers.get('content-disposition') || '')
          .match(/filename="([^"]+)"/)?.[1] || `${id}.zip`;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        URL.revokeObjectURL(url);
        toast(`Đã tải ${name}. Gói này là bản nộp nền cho studio.`, 'good');
        await loadHandoff();
      } catch (err) {
        toast(err.message, 'bad');
      } finally {
        btn.disabled = false;
        btn.textContent = old;
      }
    });
  });

  $$('#game-list .game-item').forEach((el) => el.addEventListener('click', () => {
    const g = GAMES.find((x) => x.id === el.dataset.game);
    if (!g.playable) {
      toast(`${g.name} mới là khung — chưa có engine. Bấm để xem nó cần gì.`, '');
      $$('#game-list .game-item').forEach((n) => n.setAttribute('aria-selected', 'false'));
      el.setAttribute('aria-selected', 'true');
      return;
    }
    $$('#game-list .game-item').forEach((n) => n.setAttribute('aria-selected', 'false'));
    el.setAttribute('aria-selected', 'true');
  }));
}

/**
 * Mở game NGOÀI trong drawer.
 *
 * Khác `openGameFrame()` ở ba điểm, và cả ba đều cố ý:
 *
 *   1. KHÔNG handshake nonce. Nonce tách *phiên* trong cùng một origin; iframe khác
 *      origin đã được trình duyệt cô lập (same-origin policy), nên nonce ở đây chỉ
 *      là nghi thức rỗng. Thêm vào sẽ là bảo mật giả.
 *   2. `sandbox` KHÔNG có `allow-same-origin` ⇒ tài liệu bị đối xử như origin riêng
 *      ("opaque"), nên nó không đọc được cookie/localStorage của portal kể cả sau này
 *      khi project kia đổi cấu hình. `allow-scripts` là đủ để game chạy.
 *   3. Có `allow="autoplay"` — không có nó, tiếng trong game bị chặn.
 *
 * Điều ta KHÔNG thể kiểm: iframe tải được hay không. Trình duyệt không cho trang cha
 * đọc nội dung khác origin (đó chính là lý do nó an toàn), nên `load` bắn ra kể cả
 * khi bên trong là trang lỗi 404. Vì vậy trạng thái hiển thị nói đúng sự thật:
 * "đã nạp iframe", và đưa link mở tab mới để người dùng tự kiểm.
 */
function openExternalGame(src, name) {
  $('#drawer-key').textContent = 'Game ngoài · chỉ đọc';
  $('#drawer-title').textContent = name || 'Game';

  let origin = '';
  try { origin = new URL(src).origin; } catch { origin = src; }

  $('#drawer-body').innerHTML = `
    <div class="check" style="margin:0 0 10px;">
      <div class="box">!</div>
      <div>
        <div class="txt"><b>Chạy DEMO — người xem là giả.</b> Chưa nối TikTok Live hay
          YouTube Live thật. Đây là bản của một project khác, không phải
          <i>Neon Drift</i> hay game nội bộ của portal.</div>
      </div>
    </div>
    <div style="position:relative;padding-top:56.25%;border-radius:8px;overflow:hidden;border:1px solid var(--line-2);">
      <iframe id="game-frame" src="${esc(src)}" title="${esc(name || 'game')}"
        referrerpolicy="no-referrer"
        allow="autoplay; fullscreen"
        sandbox="allow-scripts"
        style="position:absolute;inset:0;width:100%;height:100%;border:0;"></iframe>
    </div>
    <div class="tiny" style="margin-top:8px;" id="frame-status">đang nạp iframe…</div>
    <div class="tiny muted" style="margin-top:10px;line-height:1.6;">
      Nguồn: <code>${esc(EXTERNAL_DINO.repo)}</code> · origin <code>${esc(origin)}</code><br>
      Licence: <b>không có file LICENSE</b> trong repo đó (<code>license: null</code>).
      Portal <b>chỉ nhúng URL</b>, không chép một dòng mã nào — nên luật
      "chỉ học ý tưởng, viết lại từ đầu" không bị đụng. Bản quyền của họ vẫn của họ.<br>
      Nếu phía họ đổi cấu hình (bật SSO, chặn nhúng), khung này sẽ trắng bất cứ lúc nào —
      dùng link dưới để kiểm.
    </div>
    <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
      <a class="btn sm" href="${esc(src)}" target="_blank" rel="noopener noreferrer">↗ Mở tab mới</a>
      <button class="btn sm" id="frame-reload">↻ Nạp lại</button>
    </div>`;

  const frame = $('#game-frame');
  const status = $('#frame-status');

  frame.addEventListener('load', () => {
    // KHÔNG nói "thành công": load bắn cả khi bên trong là 404 hay trang đăng nhập.
    // Chỉ khẳng định được đúng thứ ta biết.
    status.textContent = `đã nạp iframe từ ${origin} — trình duyệt không cho portal đọc bên trong`;
  });

  const btn = $('#frame-reload');
  if (btn) {
    btn.addEventListener('click', () => {
      status.textContent = 'đang nạp iframe…';
      // Gắn tham số phá cache: project kia có thể vừa deploy bản mới.
      frame.src = src + (src.includes('?') ? '&' : '?') + '_r=' + Date.now();
    });
  }
}

/**
 * Mở một game trong drawer, nạp bằng iframe, và bắt tay bằng nonce.
 *
 * Không tự sinh kết quả gì: nếu handshake thất bại, iframe vẫn hiện nhưng lệnh
 * không gửi được — và ta GHI RA LÝ DO thay vì im lặng.
 */
function openGameFrame(src, name) {
  const nonce = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random())
    .replace(/-/g, '');
  $('#drawer-key').textContent = 'Game mẫu';
  $('#drawer-title').textContent = name || 'Game';
  $('#drawer-body').innerHTML = `
    <p class="tiny muted" style="margin:0 0 8px;">
      Chạy trong iframe cùng origin. Kết quả đua <b>tất định theo seed</b> — cùng seed
      cho cùng cuộc đua, nên người xem kiểm lại được (<code>raceId</code>).
    </p>
    <div style="position:relative;padding-top:56.25%;border-radius:8px;overflow:hidden;border:1px solid var(--line-2);">
      <iframe id="game-frame" src="${esc(src)}" title="${esc(name || 'game')}"
        style="position:absolute;inset:0;width:100%;height:100%;border:0;"
        sandbox="allow-scripts"></iframe>
    </div>
    <div class="tiny muted" style="margin-top:8px;" id="frame-status">đang nạp…</div>`;

  const frame = $('#game-frame');
  let ready = false;

  frame.addEventListener('load', () => {
    try {
      frame.contentWindow.postMessage({ type: 'bridge:hello', nonce }, '*');
    } catch (err) {
      $('#frame-status').textContent = 'không gửi được hello: ' + err.message;
    }
  });

  const onMsg = (ev) => {
    if (ev.source !== frame.contentWindow) return;
    const d = ev.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'race:ready' && d.nonce === nonce) {
      ready = true;
      $('#frame-status').textContent = `đã bắt tay · raceId: ${d.raceId || '—'}`;
    } else if (d.type === 'race:ready') {
      // Nonce lệch ⇒ KHÔNG nhận. Nói ra thay vì im.
      $('#frame-status').textContent = 'bắt tay thất bại: nonce không khớp';
    } else if (d.type === 'race:loaded') {
      $('#frame-status').textContent = 'game đã tải, đang chờ bắt tay…';
    }
  };
  window.addEventListener('message', onMsg);
  // Dọn listener khi drawer đóng — nếu không, mở 5 game là có 5 listener cùng nghe.
  const cleanup = () => window.removeEventListener('message', onMsg);
  const closeBtn = $('#drawer-close');
  if (closeBtn) closeBtn.addEventListener('click', cleanup, { once: true });
}

function mountPlay() {
  const canvas = $('#stage');
  if (!canvas || drift) return;
  const game = createGame({ seed: Date.now() % 100000 });
  drift = { game, ...mountNeonDrift({ canvas, game, onFrame: paintHud, onEvent: onGameEvent }) };
  drift.start();
  paintHud(game.state);
}

function paintHud(s) {
  $('#hud-score').textContent = s.score;
  $('#hud-shards').textContent = s.shards;
  $('#hud-lives').textContent = s.lives;
  $('#hud-dist').textContent = Math.round(s.distance * 100);
  $('#hud-best').textContent = s.best;
}

function onGameEvent(e) {
  if (e.type === 'run.end') {
    const session = { score: e.score, shards: e.shards, distance: e.distance, at: new Date().toISOString() };
    state.sessions.unshift(session);
    state.sessions = state.sessions.slice(0, 6);
    renderSessions();
    toast(`Hết lượt — ${e.score} điểm. Đã ghi vào tiến độ.`, 'good');
  }
}

/* ------------------------------------------------- bàn giao studio (PO) */

/**
 * Tải trạng thái bàn giao + hàng chờ duyệt.
 *
 * Thẻ chỉ hiện với người có quyền `release.publish` (PO). Người khác không thấy
 * gì — họ không có việc ở đây, và hiện thẻ rỗng chỉ gây tò mò vô ích.
 */
async function loadHandoff() {
  const card = $('#handoff-card');
  if (!card) return;
  if (!can('release.publish')) { card.hidden = true; return; }
  card.hidden = false;

  const box = $('#handoff-pending');
  const hist = $('#handoff-history');
  box.innerHTML = '<p class="small muted">Đang tải…</p>';

  let pending;
  try {
    pending = await api('/api/submissions/pending');
  } catch {
    card.hidden = true;
    return;
  }

  // Phiên bản hiện tại của game đầu tiên có engine — đây là thứ PO cần thấy
  // ngay: "staging đang ở bản nào".
  const game = HANDOFF_GAMES[0];
  let hf = null;
  try { hf = await api(`/api/games/${game.id}/handoff`); } catch { hf = null; }
  if (hf) $('#handoff-version').textContent = `v${hf.current_version}`;

  const items = Array.isArray(pending.items) ? pending.items : [];
  if (!items.length) {
    box.innerHTML = `<p class="small muted">Không có bản nộp nào đang chờ.
      Studio nộp bản 2.0 qua <span class="mono">POST /api/games/${esc(game.id)}/submissions</span>.</p>`;
  } else {
    box.innerHTML = items.map((s) => `
      <div class="blocker" data-id="${esc(s.id)}">
        <div class="mark warn">↥</div>
        <div style="flex:1;min-width:0;">
          <div class="t">${esc(s.game_name)} · <b>v${esc(s.version)}</b>
            <span class="tiny muted">nộp ${esc(new Date(s.created_at).toLocaleString('vi-VN'))}</span></div>
          <div class="d">Nền: <span class="mono">${esc((s.base_sha256 || '').slice(0, 12))}…</span>
            · đích: <b>${esc(s.target_env === 'staging1' ? 'Staging 1' : s.target_env || '—')}</b>
            · ${esc(s.file_count)} tệp</div>
          <div class="row" style="gap:8px;margin-top:9px;">
            <button class="btn sm primary approve">Duyệt lên Staging 1</button>
            <button class="btn sm danger reject">Từ chối</button>
          </div>
        </div>
      </div>`).join('');

    box.querySelectorAll('.blocker').forEach((row) => {
      const id = row.dataset.id;
      const act = async (decision, btn) => {
        btn.disabled = true;
        try {
          const r = await api(`/api/submissions/${id}/decide`, {
            method: 'POST', body: { decision },
          });
          toast(r.note || 'Đã ghi quyết định.', decision === 'approved' ? 'good' : '');
          await loadHandoff();
        } catch (err) {
          toast(err.message, 'bad');
          btn.disabled = false;
        }
      };
      row.querySelector('.approve')?.addEventListener('click', (e) => act('approved', e.target));
      row.querySelector('.reject')?.addEventListener('click', (e) => act('rejected', e.target));
    });
  }

  if (hf && hf.history?.length) {
    hist.innerHTML = '<div class="eyebrow" style="margin-bottom:6px;">Lịch sử bàn giao</div>'
      + hf.history.map((h) => `
        <div class="row" style="justify-content:space-between;padding:3px 0;">
          <span><span class="mono">v${esc(h.version)}</span> ·
            ${h.kind === 'issued' ? 'portal ban hành' : 'studio nộp'} ·
            ${esc(h.status === 'approved' ? 'đã duyệt' : h.status === 'rejected' ? 'bị từ chối' : 'chờ duyệt')}</span>
          <span>${esc(new Date(h.created_at).toLocaleDateString('vi-VN'))}</span>
        </div>`).join('');
  } else {
    hist.innerHTML = '';
  }
}

function renderSessions() {
  const el = $('#sessions');
  if (!state.sessions.length) { el.textContent = 'chưa có phiên nào'; return; }
  el.innerHTML = state.sessions.map((s) => `
    <div class="row" style="justify-content:space-between;padding:3px 0;">
      <span class="mono">${s.score} điểm · ${s.shards} shard</span>
      <span>${esc(new Date(s.at).toLocaleTimeString('vi-VN'))}</span>
    </div>`).join('');
}

/* --------------------------------------------------------------- dossier */

let dossierLoaded = false;

async function loadDossier() {
  const box = $('#dl-list');
  box.innerHTML = '<div class="empty" style="padding:14px;">đang tải…</div>';
  let data;
  try {
    data = await api('/api/dossier/links');
  } catch (e) {
    box.innerHTML = `<div class="empty" style="padding:14px;">${esc(e.message)}</div>`;
    return;
  }
  dossierLoaded = true;

  const doc = data.documents[0];
  $('#dossier-doc-meta').innerHTML = `
    <div class="row" style="justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line);">
      <span class="muted small">Tiêu đề</span><span class="small">${esc(doc.title)}</span></div>
    <div class="row" style="justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line);">
      <span class="muted small">File</span><span class="mono small">${esc(doc.filename)}</span></div>
    <div class="row" style="justify-content:space-between;padding:7px 0;">
      <span class="muted small">Mã truy cập</span>
      <span class="badge ${data.passcode_source === 'env' ? 'ok' : 'warn'}">
        ${data.passcode_source === 'env' ? 'đặt qua biến môi trường' : 'đang dùng mã mặc định'}</span></div>
    ${data.passcode_source !== 'env' ? `<p class="tiny" style="color:var(--warn);margin-top:8px;">
      Mã mặc định nằm trong mã nguồn. Trên máy chủ thật, đặt
      <span class="mono">PORTAL_DOSSIER_PASSCODE</span> rồi khởi động lại.</p>` : ''}`;

  $('#dl-count').textContent = `${data.links.length} link`;
  box.innerHTML = data.links.length ? data.links.map((l) => `
    <div style="padding:9px 0;border-bottom:1px solid var(--line);">
      <div class="row" style="justify-content:space-between;">
        <span class="small"><b>${esc(l.label)}</b></span>
        <span class="badge ${l.revoked_at ? 'bad' : 'ok'}">${l.revoked_at ? 'đã thu hồi' : 'đang mở'}</span>
      </div>
      <div class="tiny muted" style="margin-top:3px;">
        ${l.view_count} lượt mở · tạo ${esc(ago(l.created_at))}
        ${l.revoked_at ? '' : `<button class="btn sm danger" style="margin-left:8px;padding:2px 8px;font-size:11px;"
           data-revoke="${esc(l.link_id)}">Thu hồi</button>`}
      </div>
    </div>`).join('') : '<div class="empty" style="padding:16px;">Chưa phát hành link nào.</div>';

  $$('#dl-list [data-revoke]').forEach((b) => {
    b.onclick = async () => {
      try {
        await api(`/api/dossier/links/${b.dataset.revoke}/revoke`, { method: 'POST', body: {} });
        toast('Đã thu hồi link — người đang mở cũng không mở lại được.', 'good');
        loadDossier();
      } catch (e) { toast(e.message, 'bad'); }
    };
  });

  $('#dl-audit').innerHTML = data.audit.length ? data.audit.map((a) => `
    <div class="feed-item">
      <div class="ico">·</div>
      <div class="what"><b>${esc(auditLabel(a.action))}</b>
        ${a.detail ? `<span class="muted">· ${esc(a.detail)}</span>` : ''}</div>
      <div class="when">${esc(ago(a.at))}</div>
    </div>`).join('') : '<div class="empty" style="padding:14px;">Chưa có hoạt động.</div>';
}

const auditLabel = (a) => ({
  'link.created': 'tạo link',
  'link.revoked': 'thu hồi link',
  'view.opened': 'mở tài liệu',
  'view.closed': 'đóng tài liệu',
  'gate.denied': 'nhập sai mã',
})[a] || a;

function wireDossier() {
  if (wireDossier.done) return;
  wireDossier.done = true;

  $('#dl-create').onclick = async () => {
    const label = $('#dl-label').value.trim() || 'nhà đầu tư';
    try {
      const r = await api('/api/dossier/links', { method: 'POST', body: { label } });
      const abs = `${window.location.origin}${r.url}`;
      $('#dl-result').innerHTML = `
        <div class="sign-block ready" style="margin-top:0;">
          <div class="eyebrow" style="margin-bottom:6px;">Link — chỉ hiện một lần</div>
          <pre class="code" style="margin-bottom:8px;">${esc(abs)}</pre>
          <div class="row" style="gap:8px;">
            <button class="btn sm" id="dl-copy">Sao chép link</button>
            <a class="btn sm" href="${esc(r.url)}" target="_blank" rel="noopener">Mở thử</a>
          </div>
          <p class="tiny muted" style="margin-top:9px;">Mã truy cập: mã đang đặt trong biến môi trường của máy chủ.</p>
        </div>`;
      $('#dl-copy').onclick = async () => {
        try { await navigator.clipboard.writeText(abs); toast('Đã sao chép link.', 'good'); }
        catch { toast('Trình duyệt chặn clipboard.', 'bad'); }
      };
      $('#dl-label').value = '';
      loadDossier();
    } catch (e) { toast(e.message, 'bad'); }
  };

  $('#wm-lookup').onclick = async () => {
    const wm = $('#wm-input').value.trim().toUpperCase();
    const out = $('#wm-result');
    if (!wm) return;
    try {
      const r = await api(`/api/dossier/trace/${encodeURIComponent(wm)}`);
      out.className = 'small';
      out.innerHTML = `
        <div class="sign-block done" style="margin-top:8px;">
          <div class="row" style="justify-content:space-between;">
            <span class="mono">${esc(r.watermark_id)}</span>
            <span class="badge warn">${esc(r.link_label || 'link')}</span>
          </div>
          <div class="tiny" style="margin-top:6px;">
            mở lúc ${esc(new Date(r.started_at).toLocaleString('vi-VN'))} ·
            đọc ${r.seconds_read} giây · lần cuối ${esc(ago(r.last_seen_at))}
          </div>
        </div>`;
    } catch (e) {
      out.className = 'tiny';
      out.textContent = e.message;
    }
  };
}

/* ---------------------------------------------------------------- access */

const PERM_ROWS = [
  ['issue.create', 'Tạo issue / báo bug', ['business', 'dev', 'ai_agent', 'maintainer', 'po']],
  ['branch.create', 'Tạo nhánh GitHub', ['dev', 'ai_agent', 'maintainer', 'po']],
  ['pr.open', 'Mở PR', ['dev', 'ai_agent', 'maintainer', 'po']],
  ['pr.review', 'Duyệt PR', ['maintainer', 'po']],
  ['pr.merge', 'Merge', ['po']],
  ['gate.sign', 'Ký cổng chất lượng', ['po']],
  ['issue.close', 'Đóng issue', ['po']],
  ['business.view', 'Xem checklist tiến độ', ['business', 'dev', 'ai_agent', 'maintainer', 'po']],
  ['audit.read', 'Xem log kiểm toán', ['maintainer', 'po']],
];
const ROLES = [
  ['business', 'Business'], ['dev', 'Dev'], ['ai_agent', 'AI Agent'], ['maintainer', 'Maintainer'], ['po', 'Owner'],
];

function renderAccess() {
  const head = `<thead><tr><th>Hành động</th>${ROLES.map(([, n]) => `<th style="text-align:center;">${n}</th>`).join('')}</tr></thead>`;
  const rows = PERM_ROWS.map(([, label, roles]) => `
    <tr>
      <td>${esc(label)}</td>
      ${ROLES.map(([r]) => {
    const yes = roles.includes(r);
    const ai = r === 'ai_agent' && yes && ['pr.review', 'pr.merge', 'gate.sign', 'issue.close'].includes(label);
    return `<td class="c ${yes ? 'yes' : 'no'}">${yes ? '✓' : '·'}</td>`;
  }).join('')}
    </tr>`).join('');
  const extra = `
    <tr><td class="muted small" colspan="${ROLES.length + 1}" style="padding-top:14px;">
      Dấu ✓ là quyền theo vai trò. Nhưng vai trò chưa đủ: AI Agent Dev có quyền <span class="mono">pr.review</span>
      theo bảng, và vẫn bị chặn ở tầng hàm vì <span class="mono">actor.kind === 'ai'</span>.
      Quyền thực tế là giao của <b>vai trò</b> và <b>bản chất chủ thể</b>.
    </td></tr>`;
  $('#perm-matrix').innerHTML = head + '<tbody>' + rows + extra + '</tbody>';
}

/* --------------------------------------------------- duyệt thành viên (PO) */

/**
 * Tải hàng chờ duyệt. Chỉ PO mới gọi được API — người khác nhận 403 và ta ẩn
 * thẻ đi, KHÔNG hiện thông báo lỗi: họ không có việc gì ở đây.
 */
async function loadPending() {
  const card = $('#pending-card');
  if (!card) return;
  if (!can('member.grant_role')) { card.hidden = true; return; }
  card.hidden = false;
  const box = $('#pending-list');
  box.innerHTML = '<p class="small muted">Đang tải…</p>';
  let data;
  try {
    data = await api('/api/members/pending');
  } catch {
    card.hidden = true;
    return;
  }
  const items = Array.isArray(data.items) ? data.items : [];
  $('#pending-count').textContent = items.length;
  if (!items.length) {
    box.innerHTML = `<p class="small muted">Không có ai đang chờ.
      Người đăng nhập bằng Google sẽ xuất hiện ở đây.</p>`;
    return;
  }
  box.innerHTML = items.map((m) => `
    <div class="blocker" data-id="${esc(m.id)}">
      <div class="mark warn">?</div>
      <div style="flex:1;min-width:0;">
        <div class="t">${esc(m.name)} <span class="tiny muted">${esc(m.email || '')}</span></div>
        <div class="d">Đến từ ${esc(m.auth_provider || 'không rõ')} · đang là
          <b>${esc(m.role)}</b> · chờ duyệt</div>
        <div class="row" style="gap:8px;margin-top:9px;">
          <select class="role-pick" aria-label="Vai trò cấp cho ${esc(m.name)}">
            ${['business', 'dev', 'ai_agent', 'maintainer', 'po']
    .map((r) => `<option value="${r}"${r === 'business' ? ' selected' : ''}>${r}</option>`).join('')}
          </select>
          <button class="btn sm approve">Duyệt</button>
          <button class="btn sm ghost reject">Từ chối</button>
        </div>
      </div>
    </div>`).join('');

  box.querySelectorAll('.blocker').forEach((row) => {
    const id = row.dataset.id;
    row.querySelector('.approve')?.addEventListener('click', async (e) => {
      const role = row.querySelector('.role-pick').value;
      e.target.disabled = true;
      try {
        await api(`/api/members/${id}/approve`, { method: 'POST', body: { role } });
        toast(`Đã cấp vai trò ${role}.`, 'good');
        await loadPending();
      } catch (err) {
        toast(err.message || 'Không duyệt được.', 'bad');
        e.target.disabled = false;
      }
    });
    row.querySelector('.reject')?.addEventListener('click', async (e) => {
      e.target.disabled = true;
      try {
        await api(`/api/members/${id}/reject`, { method: 'POST', body: {} });
        toast('Đã từ chối. Tài khoản không đăng nhập được nữa.', 'good');
        await loadPending();
      } catch (err) {
        toast(err.message || 'Không từ chối được.', 'bad');
        e.target.disabled = false;
      }
    });
  });
}

/* ------------------------------------------------------- câu hỏi còn mở */

/**
 * Tải bảng §11 và vẽ. Chỉ đọc — không nút nào ghi.
 *
 * Ba trạng thái phải phân biệt rõ:
 *   · có dữ liệu       → vẽ bảng
 *   · 503 prd_not_deployed → nói ĐÚNG lý do (docs/ không lên Vercel), không giả vờ trống
 *   · lỗi khác         → nói lỗi, không để trang trắng
 */
const OQ_STATE = { loaded: false, data: null };

async function loadOpenQuestions() {
  const list = $('#oq-list');
  const summary = $('#oq-summary');
  list.innerHTML = '<p class="muted">Đang đọc…</p>';
  summary.innerHTML = '';
  try {
    const r = await fetch('/api/open-questions', { headers: { accept: 'application/json' } });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) {
      // 503 = dữ liệu không được deploy. Đây là hạn chế ĐÃ BIẾT, phải nói rõ.
      list.innerHTML = `<div class="empty"><strong>Không đọc được bảng §11.</strong>
        <div class="tiny muted" style="margin-top:6px;">${esc(body.message || ('HTTP ' + r.status))}</div></div>`;
      $('#oq-foot').textContent = '';
      return;
    }
    OQ_STATE.data = body;
    OQ_STATE.loaded = true;
    renderOpenQuestions(body);
  } catch (e) {
    list.innerHTML = `<div class="empty">Lỗi mạng: ${esc(e.message)}</div>`;
  }
}

const OQ_LABEL = {
  blocking: 'chặn cứng', can_xac_nhan: 'cần xác nhận', gia_dinh: 'giả định',
  mo: 'mở', dong: 'đã đóng', khong_ro: 'không đọc được',
};
const OQ_BADGE = { blocking: 'bad', can_xac_nhan: 'warn', gia_dinh: 'warn', mo: '', dong: 'ok', khong_ro: 'info' };

function renderOpenQuestions(d) {
  const c = d.counts || {};
  const open = (d.items || []).filter((i) => i.state !== 'dong').length;
  $('#oq-summary').innerHTML = `
    <div class="kpi"><div class="h">Tổng mục §11</div><div class="n">${(d.items || []).length}</div></div>
    <div class="kpi"><div class="h">Còn mở</div><div class="n">${open}</div></div>
    <div class="kpi"><div class="h">Chặn cứng</div><div class="n">${(d.blocking || []).length}</div></div>
    <div class="kpi"><div class="h">Không đọc được</div><div class="n">${(d.canXem || []).length}</div></div>`;

  const badge = $('#oq-count');
  if (badge) {
    if ((d.blocking || []).length) { badge.hidden = false; badge.textContent = String(d.blocking.length); }
    else badge.hidden = true;
  }

  $('#oq-list').innerHTML = (d.items || []).map((i) => {
    const qs = i.clarifications || [];
    return `
    <div class="gate-card" data-oq="${esc(i.id)}">
      <div class="gate-card-head" data-toggle>
        <div class="gate-big">${esc(i.id)}</div>
        <div style="flex:1;">
          <div class="row" style="gap:8px;">
            <h3>${esc(i.text || '')}</h3>
            <span class="badge ${OQ_BADGE[i.state] || ''}">${esc(OQ_LABEL[i.state] || i.state)}</span>
          </div>
          <div class="tiny muted" style="margin-top:3px;">
            người quyết: ${esc(i.owner || '—')} · ảnh hưởng: ${esc(i.impact || '—')}
          </div>
        </div>
      </div>
      ${qs.length ? `<div class="gate-body">
        <div class="tiny muted" style="margin-bottom:6px;">Câu hỏi gợi ý — trả lời ở cột Owner, không phải ở đây:</div>
        ${qs.map((q) => `
          <div class="check">
            <div class="box">?</div>
            <div>
              <div class="txt">${esc(q.question)}</div>
              <div class="ev">${q.options.map((o) => '☐ ' + esc(o)).join(' · ')}</div>
            </div>
            <div></div>
          </div>`).join('')}
      </div>` : ''}
    </div>`;
  }).join('');

  $('#oq-foot').textContent = `${esc(d.disclaimer || '')} Nguồn: ${esc(d.source || '')}`;
}

/* ------------------------------------------------------------------ nav */

const portalMenuToggle = $('#portal-menu-toggle');
const portalTabs = $('#tabs');
const portalTabButtons = $$('button[data-view]', portalTabs);
const portalViewLabel = $('#portal-current-view');

function setPortalMenu(open) {
  portalMenuToggle.setAttribute('aria-expanded', String(open));
}

function showView(name, { focus = false } = {}) {
  const next = document.getElementById(`view-${name}`);
  if (!next) return;
  const activeTab = portalTabButtons.find((b) => b.dataset.view === name);
  $$('.view').forEach((v) => { v.hidden = v !== next; });
  $('#portal-intro').hidden = name !== 'overview';
  portalTabButtons.forEach((b) => {
    if (b === activeTab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  if (activeTab) {
    const label = activeTab.firstElementChild.textContent;
    portalViewLabel.textContent = label;
    portalMenuToggle.setAttribute('aria-label', `Chọn mục Portal: ${label}`);
  }
  setPortalMenu(false);
  if (name === 'dossier') { loadDossier(); wireDossier(); }
  if (name === 'play') { mountPlay(); renderGames(); renderSessions(); loadHandoff(); }
  if (name === 'access') { renderAccess(); loadPending(); }
  if (name === 'questions') { loadOpenQuestions(); }
  if (focus) {
    const heading = next.querySelector('h1, h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }
  window.scrollTo({ top: 0 });
}

portalMenuToggle.hidden = false;
portalMenuToggle.addEventListener('click', () => {
  setPortalMenu(portalMenuToggle.getAttribute('aria-expanded') !== 'true');
});
portalTabButtons.forEach((b) => b.addEventListener('click', () => showView(b.dataset.view, { focus: true })));
document.addEventListener('click', (e) => {
  if (!portalTabs.contains(e.target) && !portalMenuToggle.contains(e.target)) setPortalMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && portalMenuToggle.getAttribute('aria-expanded') === 'true') {
    setPortalMenu(false);
    if (portalTabs.contains(document.activeElement)) portalMenuToggle.focus();
  }
});
$('#drawer-close').onclick = closeDrawer;
$('#backdrop').onclick = closeDrawer;
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawerOpenKey) closeDrawer(); });

$('#f-search').oninput = (e) => { state.filters.q = e.target.value; renderBoard(); };
$('#f-kind').onchange = (e) => { state.filters.kind = e.target.value; renderBoard(); };
$('#f-type').onchange = (e) => { state.filters.type = e.target.value; renderBoard(); };
$('#f-gate').onchange = (e) => { state.filters.gate = e.target.value; renderBoard(); };

$('#btn-new-issue').onclick = () => openNewIssue();
$('#oq-reload').onclick = () => loadOpenQuestions();
$('#btn-play').onclick = () => { if (!drift) mountPlay(); drift.game.start(); };

function openNewIssue() {
  $('#drawer-key').textContent = 'Issue mới';
  $('#drawer-title').textContent = 'Báo việc hoặc báo bug';
  $('#drawer-body').innerHTML = `
    <div class="field">
      <label>Loại</label>
      <select id="ni-type" style="width:100%;background:var(--surface);border:1px solid var(--line-2);padding:8px;border-radius:6px;">
        <option value="feature">Tính năng</option>
        <option value="bug">Bug</option>
        <option value="chore">Việc phụ</option>
      </select>
    </div>
    <div class="field"><label>Tiêu đề (≥ 8 ký tự)</label>
      <input id="ni-title" style="width:100%;background:var(--surface);border:1px solid var(--line-2);padding:8px;border-radius:6px;" placeholder="Ví dụ: Nút chia sẻ không phản hồi trên Safari"></div>
    <div class="field"><label>Chuyện gì xảy ra</label>
      <textarea id="ni-body" rows="4" style="width:100%;background:var(--surface);border:1px solid var(--line-2);padding:8px;border-radius:6px;"></textarea></div>
    <div class="field"><label>Nghiệm thu thế nào là xong</label>
      <textarea id="ni-acc" rows="3" style="width:100%;background:var(--surface);border:1px solid var(--line-2);padding:8px;border-radius:6px;"></textarea></div>
    <div class="row" style="gap:12px;">
      <div class="field" style="flex:1;"><label>Cổng</label>
        <select id="ni-gate" style="width:100%;background:var(--surface);border:1px solid var(--line-2);padding:8px;border-radius:6px;">
          <option value="">—</option>${['P01', 'P02', 'P03', 'P04', 'P05', 'P06'].map((g) => `<option>${g}</option>`).join('')}
        </select></div>
      <div class="field" style="flex:1;"><label>Module</label>
        <select id="ni-module" style="width:100%;background:var(--surface);border:1px solid var(--line-2);padding:8px;border-radius:6px;">
          ${['M0', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10', 'M11', 'M12'].map((m) => `<option>${m}</option>`).join('')}
        </select></div>
    </div>
    ${state.me && state.me.kind === 'ai' ? `
      <div class="field"><label>Mức tin cậy (bắt buộc với AI khi báo bug)</label>
        <select id="ni-conf" style="width:100%;background:var(--surface);border:1px solid var(--line-2);padding:8px;border-radius:6px;">
          <option value="">—</option><option value="low">low</option><option value="medium">medium</option><option value="high">high</option>
        </select></div>
      <div class="field"><label>Prompt đã dùng</label>
        <input id="ni-prompt" style="width:100%;background:var(--surface);border:1px solid var(--line-2);padding:8px;border-radius:6px;" placeholder="prompts/....md"></div>` : ''}
    <div class="row" style="justify-content:flex-end;gap:8px;border-top:1px solid var(--line);padding-top:16px;">
      <button class="btn ghost" id="ni-cancel">Huỷ</button>
      <button class="btn primary" id="ni-save">Tạo issue</button>
    </div>`;

  $('#ni-cancel').onclick = closeDrawer;
  $('#ni-save').onclick = async () => {
    const payload = {
      type: $('#ni-type').value,
      title: $('#ni-title').value,
      body: $('#ni-body').value,
      acceptance: $('#ni-acc').value,
      gate: $('#ni-gate').value || null,
      module: $('#ni-module').value,
      ai_confidence: $('#ni-conf') ? ($('#ni-conf').value || null) : null,
      prompt_ref: $('#ni-prompt') ? ($('#ni-prompt').value || null) : null,
    };
    try {
      const created = await api('/api/issues', { method: 'POST', body: payload });
      toast(`Đã tạo ${created.issue_key}`, 'good');
      closeDrawer();
      await refreshAll();
    } catch (e) { toast(e.message, 'bad'); }
  };

  $('#backdrop').classList.add('open');
  $('#drawer').classList.add('open');
}

/* ----------------------------------------------------------------- start */

boot().catch((e) => {
  console.error(e);
  document.body.innerHTML = `<div style="padding:48px;font-family:ui-monospace,monospace;color:#fb7185;">
    Không khởi động được portal: ${esc(e.message)}</div>`;
});
