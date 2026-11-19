#!/usr/bin/env node
/**
 * MetaPump · Portal đóng góp mở (AI-Agile) — ZERO-DEPENDENCY server.
 *
 * Chạy:  node portal/server.mjs            → http://localhost:8890
 * Test:  node --test "portal/test/*.test.mjs"
 * Cần Node ≥ 22.5 (`node:sqlite`). Không `npm install`.
 *
 * NGUYÊN TẮC BẢO MẬT CỦA FILE NÀY
 * 1. Mọi quyết định quyền đi qua `can()` trong lib/policy.mjs — không có if/else rải rác.
 * 2. Token GitHub đọc từ env, KHÔNG nhận từ request, KHÔNG log, KHÔNG trả về client.
 * 3. Không có route nào merge PR. Cố ý. Merge là việc của người trên GitHub.
 * 4. Đăng nhập là demo (chọn thành viên). Production: GitHub OAuth + verify org membership.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { can, EXPLAIN, actionsFor, ROLES } from './lib/policy.mjs';
import { branchName, commitMessage, prTemplate, ghCommands, validateHandoff } from './lib/handoff.mjs';
import { makeGithub, githubMode, repoFromEnv } from './lib/github.mjs';

/** Lỗi gọi GitHub được dịch thành thông điệp người đọc hiểu, không lộ stack. */
function asGithubError(err) {
  if (err instanceof HttpError) return err;
  const msg = String(err && err.message || err);
  if (/certificate|TLS|SSL/i.test(msg)) {
    return new HttpError(502, 'github_tls', 'Không xác thực được TLS khi gọi GitHub từ server này. Kiểm tra mạng/proxy của môi trường chạy.');
  }
  if (/401|403/.test(msg)) {
    return new HttpError(502, 'github_auth', 'GitHub từ chối token (hết hạn hoặc thiếu scope repo). Kiểm tra GITHUB_TOKEN.');
  }
  if (/404/.test(msg)) {
    return new HttpError(502, 'github_not_found', 'GitHub không thấy repo/nhánh — kiểm tra GITHUB_REPO và tên nhánh gốc.');
  }
  return new HttpError(502, 'github_failed', 'Gọi GitHub thất bại. Không có thay đổi nào được ghi.');
}
import { GATES, gateStatus, programmeStatus, gateById } from './lib/gates.mjs';
import { openPortal } from './lib/store.mjs';
import { seed } from './lib/seed.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(HERE, 'public');

class HttpError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

const json = (res, status, body) => {
  const s = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(s),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(s);
};

function readBody(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new HttpError(413, 'payload_too_large', 'Body quá lớn')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson(req) {
  const raw = await readBody(req);
  if (!raw.length) return {};
  try { return JSON.parse(raw.toString('utf8')); } catch { throw new HttpError(400, 'invalid_json', 'Body không phải JSON'); }
}

/* ------------------------------------------------------------------ server */

export function createPortalServer({ dbPath = ':memory:', doSeed = true, env = process.env, fetchImpl = fetch } = {}) {
  const portal = openPortal({ dbPath });
  const github = makeGithub({ env, fetchImpl });

  if (doSeed && portal.db.prepare('SELECT count(*) AS n FROM members').get().n === 0) seed(portal);

  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:([a-zA-Z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    routes.push({ method, re, keys, handler });
  };

  /** Lấy actor từ session cookie hoặc header `x-session` (demo). */
  const actorOf = (req) => {
    const token = cookie(req, 'mp_session') || req.headers['x-session'];
    return portal.sessionActor(token);
  };

  /** Bọc handler cần đăng nhập. */
  const auth = (fn) => async (ctx) => {
    if (!ctx.actor) throw new HttpError(401, 'unauthenticated', 'Cần đăng nhập.');
    return fn(ctx);
  };

  /** Bọc handler cần quyền. Ném 403 kèm lý do người đọc hiểu được. */
  const requirePerm = (action, fn) => auth(async (ctx) => {
    const verdict = can({
      actor: ctx.actor, action,
      subject: ctx.subject || {},
      context: ctx.permissionContext || {},
    });
    if (!verdict.ok) {
      throw new HttpError(403, `denied:${verdict.reason}`, EXPLAIN[verdict.reason] || verdict.message);
    }
    return fn(ctx);
  });

  /* ------------------------------- static ------------------------------- */
  route('GET', '/', (ctx) => serve(ctx, 'index.html'));
  route('GET', '/assets/:file', (ctx) => {
    if (!/^[a-z0-9._-]+$/i.test(ctx.params.file)) throw new HttpError(404, 'not_found', 'Không tìm thấy');
    return serve(ctx, ctx.params.file);
  });
  // thư mục con (games/*.mjs) — vẫn chỉ nhận tên file an toàn, không nhận `..`
  route('GET', '/assets/games/:file', (ctx) => {
    if (!/^[a-z0-9._-]+$/i.test(ctx.params.file)) throw new HttpError(404, 'not_found', 'Không tìm thấy');
    return serve(ctx, path.join('games', ctx.params.file));
  });

  /* ------------------------------- auth (demo) ------------------------------- */
  route('GET', '/api/members', ({ res }) => json(res, 200, { items: portal.members() }));

  route('POST', '/api/login', async ({ req, res }) => {
    const b = await readJson(req);
    const m = portal.getMember(String(b.member_id || ''));
    if (!m) throw new HttpError(404, 'not_found', 'Không có thành viên này.');
    const s = portal.createSession(m.id);
    res.setHeader('set-cookie', `mp_session=${s.token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200`);
    json(res, 200, { actor: m, expires_at: s.expires_at, actions: actionsFor(m.role) });
  });

  route('POST', '/api/logout', ({ res }) => {
    res.setHeader('set-cookie', 'mp_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
    json(res, 200, { ok: true });
  });

  route('GET', '/api/me', ({ res, actor }) => {
    if (!actor) return json(res, 200, { actor: null });
    json(res, 200, { actor, actions: actionsFor(actor.role) });
  });

  /* ------------------------------- issues ------------------------------- */
  route('GET', '/api/issues', ({ res, url }) => {
    const q = url.searchParams;
    json(res, 200, {
      items: portal.listIssues({
        status: q.get('status') || undefined,
        gate: q.get('gate') || undefined,
        module: q.get('module') || undefined,
        assignee: q.get('assignee') || undefined,
        authorKind: q.get('author_kind') || undefined,
        type: q.get('type') || undefined,
      }),
    });
  });

  route('GET', '/api/issues/:key', ({ res, params }) => {
    const issue = portal.getIssue(params.key);
    if (!issue) throw new HttpError(404, 'not_found', 'Không có issue này.');
    json(res, 200, { issue, events: portal.events(params.key), branches: portal.branches(params.key) });
  });

  route('POST', '/api/issues', auth(async (ctx) => {
    const b = await readJson(ctx.req);
    const issueType = ['feature', 'bug', 'chore'].includes(b.type) ? b.type : 'feature';
    const subject = { type: issueType, ai_confidence: b.ai_confidence || null };
    const verdict = can({
      actor: ctx.actor, action: 'issue.create', subject,
      context: { linked_issue: 'x' },
    });
    if (!verdict.ok) throw new HttpError(403, `denied:${verdict.reason}`, EXPLAIN[verdict.reason] || verdict.message);

    if (!b.title || String(b.title).trim().length < 8) throw new HttpError(400, 'title_too_short', 'Tiêu đề cần ≥ 8 ký tự.');
    if (b.gate && !gateById(b.gate)) throw new HttpError(400, 'bad_gate', 'Gate phải là P01..P06.');

    const issue = portal.createIssue({
      type: issueType,
      title: String(b.title).trim(),
      body: String(b.body || ''),
      acceptance: String(b.acceptance || ''),
      module: b.module || null,
      gate: b.gate || null,
      area: b.area || null,
      labels: Array.isArray(b.labels) ? b.labels : [],
      author_id: ctx.actor.id,
      author_kind: ctx.actor.kind,
      points: b.points ?? null,
      ai_confidence: b.ai_confidence || null,
      prompt_ref: b.prompt_ref || null,
      status: 'backlog',
    });
    json(ctx.res, 201, issue);
  }));

  route('POST', '/api/issues/:key/transition', auth(async (ctx) => {
    const b = await readJson(ctx.req);
    const issue = portal.getIssue(ctx.params.key);
    if (!issue) throw new HttpError(404, 'not_found', 'Không có issue này.');
    const to = String(b.to || '');
    const allowed = ['backlog', 'in_progress', 'in_review', 'done', 'blocked'];

    if (to === 'done') {
      const v = can({ actor: ctx.actor, action: 'issue.close', context: { has_open_linked_pr: !!issue.pr_number && issue.status !== 'in_review' } });
      if (!v.ok) throw new HttpError(403, `denied:${v.reason}`, EXPLAIN[v.reason] || v.message);
    }
    if (!allowed.includes(to)) throw new HttpError(400, 'bad_status', `Trạng thái không hợp lệ: ${to}`);

    portal.updateIssue(issue.issue_key, { status: to });
    portal.addEvent({
      issueKey: issue.issue_key, actorId: ctx.actor.id, actorKind: ctx.actor.kind,
      action: 'status.changed', fromStatus: issue.status, toStatus: to, detail: String(b.note || ''),
    });
    json(ctx.res, 200, portal.getIssue(issue.issue_key));
  }));

  /** Gói bàn giao: nhánh + commit + PR body + lệnh gh. Không gọi mạng. */
  route('GET', '/api/issues/:key/handoff', auth(async (ctx) => {
    const issue = portal.getIssue(ctx.params.key);
    if (!issue) throw new HttpError(404, 'not_found', 'Không có issue này.');
    const actorKind = ctx.actor.kind;
    const problems = validateHandoff(issue, ctx.actor);
    const payload = {
      actor_kind: actorKind,
      ready: problems.length === 0,
      problems,
      branch: branchName(issue, actorKind),
      commit: commitMessage(issue, { actorKind }),
      pr_body: prTemplate(issue, { actorKind, agentName: ctx.actor.name }),
      commands: ghCommands(issue, { repo: github.repo, actorKind, agentName: ctx.actor.name }),
      github_mode: github.mode,
    };
    json(ctx.res, 200, payload);
  }));

  /** Tạo nhánh — THẬT nếu có GITHUB_TOKEN, mô phỏng nếu không. */
  route('POST', '/api/issues/:key/branch', auth(async (ctx) => {
    const issue = portal.getIssue(ctx.params.key);
    if (!issue) throw new HttpError(404, 'not_found', 'Không có issue này.');

    const name = branchName(issue, ctx.actor.kind);
    const v = can({
      actor: ctx.actor, action: 'branch.create',
      context: { linked_issue: issue.issue_key, branch_name: name, prompt_ref: issue.prompt_ref },
    });
    if (!v.ok) throw new HttpError(403, `denied:${v.reason}`, EXPLAIN[v.reason] || v.message);

    const problems = validateHandoff(issue, ctx.actor);
    if (problems.length) {
      throw new HttpError(409, 'not_ready', `Issue chưa đủ điều kiện (DoR): ${problems.join('; ')}`);
    }

    let created;
    try {
      created = await github.createBranch({ branch: name, fromBranch: 'main', simulateSeed: issue.issue_key });
    } catch (err) {
      throw asGithubError(err);
    }
    const row = portal.addBranch({
      issueKey: issue.issue_key, name, actorId: ctx.actor.id, actorKind: ctx.actor.kind,
      mode: created.mode, sha: created.sha, url: created.url,
    });
    portal.addEvent({
      issueKey: issue.issue_key, actorId: ctx.actor.id, actorKind: ctx.actor.kind,
      action: `branch.created.${created.mode}`, detail: name,
    });
    json(ctx.res, 201, { branch: row, github: created });
  }));

  /** Mở PR — cố ý TÁCH khỏi merge. */
  route('POST', '/api/issues/:key/pr', auth(async (ctx) => {
    const issue = portal.getIssue(ctx.params.key);
    if (!issue) throw new HttpError(404, 'not_found', 'Không có issue này.');

    const branch = issue.branch || branchName(issue, ctx.actor.kind);
    const v = can({
      actor: ctx.actor, action: 'pr.open',
      context: {
        linked_issue: issue.issue_key, branch_name: branch,
        prompt_ref: issue.prompt_ref,
      },
    });
    if (!v.ok) throw new HttpError(403, `denied:${v.reason}`, EXPLAIN[v.reason] || v.message);

    const title = `[${issue.issue_key}] ${issue.title}`.slice(0, 120);
    const body = prTemplate(issue, { actorKind: ctx.actor.kind, agentName: ctx.actor.name });
    let pr;
    try {
      pr = await github.openPullRequest({ branch, title, body, simulateSeed: issue.issue_key });
    } catch (err) {
      throw asGithubError(err);
    }

    portal.updateIssue(issue.issue_key, { pr_number: pr.number, pr_url: pr.url });
    portal.addEvent({
      issueKey: issue.issue_key, actorId: ctx.actor.id, actorKind: ctx.actor.kind,
      action: `pr.opened.${pr.mode}`, detail: `#${pr.number}`, toStatus: 'in_review',
    });
    portal.updateIssue(issue.issue_key, { status: 'in_review' });
    json(ctx.res, 201, pr);
  }));

  /**
   * Merge — route này LUÔN từ chối, kể cả với PO.
   * Lý do: merge là thao tác không thể hoàn tác về mặt lịch sử git, và portal
   * không có đủ ngữ cảnh (conflict, branch protection, required reviews).
   * Portal chỉ nói "đủ điều kiện merge chưa", người merge trên GitHub.
   */
  route('POST', '/api/issues/:key/merge', auth(async (ctx) => {
    const issue = portal.getIssue(ctx.params.key);
    if (!issue) throw new HttpError(404, 'not_found', 'Không có issue này.');
    const v = can({
      actor: ctx.actor, action: 'pr.merge',
      subject: { author_id: issue.author_id },
      context: {
        checks_passed: !!issue.checks_green,
        approved_review: !!issue.reviewed_by,
        reviewed_by_other: !!issue.reviewed_by && issue.reviewed_by !== issue.author_id,
      },
    });
    throw new HttpError(409, `merge_not_supported:${v.ok ? 'use_github' : v.reason}`,
      v.ok
        ? 'Portal không merge. Điều kiện đã đủ — merge trên GitHub, người bấm nút.'
        : `Chưa đủ điều kiện: ${EXPLAIN[v.reason] || v.message}`);
  }));

  route('POST', '/api/issues/:key/review', auth(async (ctx) => {
    const issue = portal.getIssue(ctx.params.key);
    if (!issue) throw new HttpError(404, 'not_found', 'Không có issue này.');
    const v = can({ actor: ctx.actor, action: 'pr.review', subject: { author_id: issue.author_id } });
    if (!v.ok) throw new HttpError(403, `denied:${v.reason}`, EXPLAIN[v.reason] || v.message);
    portal.updateIssue(issue.issue_key, { reviewed_by: ctx.actor.id });
    portal.addEvent({ issueKey: issue.issue_key, actorId: ctx.actor.id, actorKind: ctx.actor.kind, action: 'pr.reviewed' });
    json(ctx.res, 200, portal.getIssue(issue.issue_key));
  }));

  /* -------------------------------- gates -------------------------------- */
  route('GET', '/api/gates', ({ res }) => {
    const all = {};
    // `portal.signoff()` đã trả dạng {signedBy, signedAt} mà gateStatus cần.
    for (const g of GATES) {
      all[g.id] = { results: portal.gateResults(g.id), signoff: portal.signoff(g.id) };
    }
    json(res, 200, programmeStatus(all));
  });

  route('GET', '/api/gates/:id', ({ res, params }) => {
    const g = gateById(params.id);
    if (!g) throw new HttpError(404, 'not_found', 'Không có gate này.');
    json(res, 200, gateStatus(g.id, portal.gateResults(g.id), portal.signoff(g.id)));
  });

  route('POST', '/api/gates/:id/items/:itemId', requirePerm('gate.read', async (ctx) => {
    const g = gateById(ctx.params.id);
    if (!g) throw new HttpError(404, 'not_found', 'Không có gate này.');
    const item = g.items.find((i) => i.id === ctx.params.itemId);
    if (!item) throw new HttpError(404, 'not_found', 'Không có mục checklist này.');
    const b = await readJson(ctx.req);
    if (ctx.actor.role !== 'po' && ctx.actor.role !== 'maintainer') {
      throw new HttpError(403, 'denied:role_denied', 'Chỉ PO và maintainer được đánh dấu mục checklist.');
    }
    portal.setGateItem({
      gateId: g.id, itemId: item.id,
      pass: b.pass === null ? null : !!b.pass,
      evidence: String(b.evidence || ''), by: ctx.actor.id,
    });
    json(ctx.res, 200, gateStatus(g.id, portal.gateResults(g.id), portal.signoff(g.id)));
  }));

  route('POST', '/api/gates/:id/sign', auth(async (ctx) => {
    const g = gateById(ctx.params.id);
    if (!g) throw new HttpError(404, 'not_found', 'Không có gate này.');
    const st = gateStatus(g.id, portal.gateResults(g.id), portal.signoff(g.id));
    const b = await readJson(ctx.req);
    const v = can({
      actor: ctx.actor, action: 'gate.sign',
      context: {
        gate_owner: null, // hiện chỉ một PO
        checklist_incomplete: st.total - st.passed,
      },
    });
    if (!v.ok) throw new HttpError(403, `denied:${v.reason}`, EXPLAIN[v.reason] || v.message);
    const s = portal.addSignoff({
      gateId: g.id, actorId: ctx.actor.id, actorKind: ctx.actor.kind,
      note: String(b.note || ''), commitRef: b.commit_ref || null,
    });
    portal.addEvent({
      issueKey: 'MP-1103', actorId: ctx.actor.id, actorKind: ctx.actor.kind,
      action: `gate.signed.${g.id}`, detail: String(b.commit_ref || ''),
    });
    json(ctx.res, 201, { signoff: s, gate: gateStatus(g.id, portal.gateResults(g.id), s) });
  }));

  /* ------------------------------- activity ------------------------------- */
  route('GET', '/api/activity', ({ res }) => json(res, 200, { items: portal.recentEvents(40) }));

  /** "Tôi được làm gì" — để UI ẩn/hiện nút, không phải để quyết định quyền. */
  route('GET', '/api/permissions', ({ res, actor }) => {
    if (!actor) return json(res, 200, { actions: [] });
    json(res, 200, { role: actor.role, actions: actionsFor(actor.role), roles: ROLES });
  });

  route('GET', '/api/meta', ({ res }) => json(res, 200, {
    github_mode: github.mode,
    repo: repoFromEnv(env),
    note: githubMode(env) === 'live'
      ? 'Đang gọi GitHub thật (GITHUB_TOKEN có). PR tạo ở dạng draft.'
      : 'Chưa có GITHUB_TOKEN ⇒ mọi thao tác GitHub là MÔ PHỎNG. Tạo nhánh/PR thật cần đặt biến môi trường trên server.',
  }));

  /* ------------------------------ dispatch ------------------------------ */
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/';

    res.setHeader('content-security-policy',
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'");
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('x-content-type-options', 'nosniff');

    const actor = actorOf(req);
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = r.re.exec(pathname);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = m[i + 1]; });
      try {
        await r.handler({ req, res, url, params, actor });
      } catch (err) {
        if (res.headersSent) { res.end(); return; }
        if (err instanceof HttpError) return json(res, err.status, { error: err.code, message: err.message });
        console.error('[portal] lỗi không xử lý:', err);
        return json(res, 500, { error: 'internal_error', message: 'Lỗi hệ thống' });
      }
      return;
    }
    json(res, 404, { error: 'not_found', message: 'Không có route này' });
  });

  return { server, portal, github };
}

/* -------------------------------------------------------------- helpers */

function cookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

function serve(ctx, file) {
  const abs = path.join(PUBLIC, file);
  if (!abs.startsWith(PUBLIC) || !fs.existsSync(abs)) throw new HttpError(404, 'not_found', 'Không tìm thấy');
  const ext = path.extname(abs);
  // `.mjs` BẮT BUỘC phải là JS MIME — nếu trả octet-stream, trình duyệt từ chối
  // nạp module và cả playground chết im lặng.
  const type = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.json': 'application/json; charset=utf-8',
  }[ext] || 'application/octet-stream';
  const buf = fs.readFileSync(abs);
  ctx.res.writeHead(200, { 'content-type': type, 'content-length': buf.length, 'cache-control': 'no-store' });
  ctx.res.end(buf);
}

/* ----------------------------------------------------------------- main */

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const port = Number(process.env.PORT || 8890);
  const dbPath = process.env.PORTAL_DB || path.join(HERE, 'data', 'portal.db');
  if (process.env.PORTAL_FRESH === '1') {
    for (const f of [dbPath, `${dbPath}-wal`, `${dbPath}-shm`]) fs.rmSync(f, { force: true });
  }
  const { server, github } = createPortalServer({ dbPath });
  server.listen(port, '0.0.0.0', () => {
    console.log('');
    console.log('  MetaPump · Portal đóng góp mở (AI-Agile)');
    console.log(`  Portal        http://localhost:${port}/`);
    console.log(`  GitHub        ${github.mode.toUpperCase()} → ${repoFromEnv()}`);
    if (github.mode === 'simulated') {
      console.log('  (mô phỏng: đặt GITHUB_TOKEN trong env để tạo nhánh/PR thật)');
    }
    console.log('');
  });
}
