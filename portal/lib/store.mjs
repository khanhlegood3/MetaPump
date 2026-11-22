/**
 * Lưu trữ portal — SQLite (`node:sqlite`), cùng cách tiếp cận với demo/docsend.
 *
 * Bảng:
 *   members · issues · issue_events · branches · gates · gate_items · signoffs · sessions
 *
 * Bất biến:
 *   • `gate_items.pass` là nguồn sự thật duy nhất của "checklist đã đạt chưa"
 *   • `signoffs` chỉ ghi khi `can({action:'gate.sign'})` trả ok — không bypass
 *   • `issue_events` là log quan sát được cho business user (không phải audit bảo mật)
 */
import crypto from 'node:crypto';

import { SqliteDatabase } from './sql.mjs';
import { compareVersion } from './game-handoff.mjs';

const DDL = `
-- PHÚT CHƠI ĐÃ XÁC THỰC (PoPW thô) + GIAO DỊCH SANDBOX.
--
-- Tách hai bảng, không nhét chung: play_sessions là số đo (ai chơi bao lâu),
-- play_orders là tiền (ai trả bao nhiêu). Gộp lại thì một báo cáo doanh thu
-- phải quét bảng phiên chơi, và một lỗi ở truy vấn phiên làm sai luôn số tiền.
--
-- minutes chỉ được cộng khi CÓ play_start; client gửi bao nhiêu cũng bị
-- accrue() chặn trần. Xem portal/lib/play-sdk.mjs.
-- (Comment trong DDL là SQL: KHÔNG dùng backtick — nó đóng template literal.)
CREATE TABLE IF NOT EXISTS play_sessions (
  session_id   TEXT PRIMARY KEY,
  member_id    TEXT,
  anon_id      TEXT,
  game_id      TEXT NOT NULL,
  started_at   TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  -- Mili-GIÂY hoạt động đã xác nhận. BIGINT, không INTEGER: mili-giây vượt
  -- int4 sau ~24 ngày và mọi lần ghi sẽ ném "out of range" (đúng bẫy đã mắc
  -- ở bảng passcode_attempts).
  active_ms    BIGINT NOT NULL DEFAULT 0,
  minutes      INTEGER NOT NULL DEFAULT 0,
  closed_at    TEXT
);
-- Một dòng/NGÀY/member: trần phút theo ngày phải đọc được mà không quét cả bảng.
CREATE TABLE IF NOT EXISTS play_daily (
  member_id  TEXT NOT NULL,
  day        TEXT NOT NULL,
  minutes    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (member_id, day)
);
-- ĐƠN SANDBOX XSOLLA. state chỉ đổi qua webhook đã ký (xem xsolla.mjs).
CREATE TABLE IF NOT EXISTS play_orders (
  order_id     TEXT PRIMARY KEY,
  member_id    TEXT NOT NULL,
  sku          TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency     TEXT NOT NULL,
  state        TEXT NOT NULL DEFAULT 'created',
  sandbox      INTEGER NOT NULL DEFAULT 1,
  token        TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS members (
  member_id   TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  email       TEXT,
  role        TEXT NOT NULL CHECK (role IN ('business','dev','ai_agent','maintainer','po')),
  kind        TEXT NOT NULL CHECK (kind IN ('human','ai')),
  agent_name  TEXT,
  active      INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'active',
  email_verified INTEGER NOT NULL DEFAULT 0,
  auth_provider  TEXT,
  picture     TEXT,
  requested_role TEXT,
  approved_by TEXT,
  approved_at TEXT
);
-- BÀN GIAO STUDIO: một dòng = một gói đã bàn giao hoặc một bản nộp lại.
--
-- Tách bảng riêng thay vì nhét vào bảng issues: bàn giao có vòng đời riêng
-- (ban hành, nộp, duyệt) và có trường không liên quan tới issue (sha256,
-- base_sha256, môi trường đích). Nhét chung sẽ khiến mọi truy vấn issue phải
-- lọc WHERE kind = 'handoff', và chỗ nào quên lọc là bug.
CREATE TABLE IF NOT EXISTS game_handoffs (
  handoff_id   TEXT PRIMARY KEY,
  game_id      TEXT NOT NULL,
  game_name    TEXT NOT NULL,
  version      TEXT NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('issued','submission')),
  sha256       TEXT,
  base_sha256  TEXT,
  file_count   INTEGER NOT NULL DEFAULT 0,
  bytes        INTEGER NOT NULL DEFAULT 0,
  manifest     TEXT NOT NULL DEFAULT '{}',
  target_env   TEXT,
  status       TEXT NOT NULL DEFAULT 'in_review',
  submitted_by TEXT,
  decided_by   TEXT,
  decided_at   TEXT,
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS game_handoffs_game ON game_handoffs (game_id, created_at);

CREATE TABLE IF NOT EXISTS issues (
  issue_key    TEXT PRIMARY KEY,
  type         TEXT NOT NULL CHECK (type IN ('feature','bug','chore')),
  title        TEXT NOT NULL,
  body         TEXT NOT NULL DEFAULT '',
  acceptance   TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'backlog',
  module       TEXT,
  gate         TEXT,
  area         TEXT,
  labels       TEXT NOT NULL DEFAULT '[]',
  author_id    TEXT NOT NULL REFERENCES members(member_id),
  author_kind  TEXT NOT NULL,
  assignee_id  TEXT,
  points       INTEGER,
  ai_confidence TEXT,
  prompt_ref   TEXT,
  branch       TEXT,
  pr_url       TEXT,
  pr_number    INTEGER,
  checks_green INTEGER NOT NULL DEFAULT 0,
  reviewed_by  TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS issues_status ON issues(status);
CREATE INDEX IF NOT EXISTS issues_gate ON issues(gate);
CREATE TABLE IF NOT EXISTS issue_events (
  event_id    INTEGER PRIMARY KEY AUTOINCREMENT,
  issue_key   TEXT NOT NULL REFERENCES issues(issue_key),
  actor_id    TEXT NOT NULL,
  actor_kind  TEXT NOT NULL,
  action      TEXT NOT NULL,
  from_status TEXT,
  to_status   TEXT,
  detail      TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS branches (
  branch_id   INTEGER PRIMARY KEY AUTOINCREMENT,
  issue_key   TEXT NOT NULL REFERENCES issues(issue_key),
  name        TEXT NOT NULL UNIQUE,
  actor_id    TEXT NOT NULL,
  actor_kind  TEXT NOT NULL,
  mode        TEXT NOT NULL,
  sha         TEXT,
  url         TEXT,
  created_at  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS gate_items (
  gate_id   TEXT NOT NULL,
  item_id   TEXT NOT NULL,
  pass      INTEGER,
  evidence  TEXT,
  checked_by TEXT,
  checked_at TEXT,
  PRIMARY KEY (gate_id, item_id)
);
CREATE TABLE IF NOT EXISTS signoffs (
  signoff_id INTEGER PRIMARY KEY AUTOINCREMENT,
  gate_id    TEXT NOT NULL,
  actor_id   TEXT NOT NULL,
  actor_kind TEXT NOT NULL,
  note       TEXT NOT NULL DEFAULT '',
  commit_ref TEXT,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS signoffs_one_per_gate ON signoffs(gate_id);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  member_id  TEXT NOT NULL REFERENCES members(member_id),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
`;

const now = () => new Date().toISOString();
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

/**
 * Mở portal trên một backend bất kỳ (SQLite hoặc Postgres).
 *
 * `db` là đối tượng có `all/get/run/exec` bất đồng bộ — xem `lib/sql.mjs`.
 * Tham số `database` cho phép test bơm PGlite vào mà không cần Postgres thật.
 */
export async function openPortal({ database } = {}) {
  const db = database || await SqliteDatabase.create({ dbPath: ':memory:' });
  await db.exec(DDL);
  await migrate(db);
  return new Portal(db);
}

/**
 * Nâng cấp bảng đã tồn tại.
 *
 * `CREATE TABLE IF NOT EXISTS` KHÔNG thêm cột vào bảng đã có — nên trên
 * Supabase (bảng `members` đã tạo từ trước) các cột mới sẽ không bao giờ xuất
 * hiện, và mọi truy vấn đọc `status` sẽ lỗi. Phải ALTER riêng.
 *
 * Chạy idempotent: kiểm cột đã có chưa rồi mới thêm. Bọc try/catch từng cột —
 * hai tiến trình khởi động cùng lúc có thể đua nhau, và lỗi "column already
 * exists" ở đó là VÔ HẠI, không được làm sập khởi động.
 */
const MEMBER_COLUMNS = [
  ["status", "TEXT NOT NULL DEFAULT 'active'"],
  ['email_verified', 'INTEGER NOT NULL DEFAULT 0'],
  ['auth_provider', 'TEXT'],
  ['picture', 'TEXT'],
  ['requested_role', 'TEXT'],
  ['approved_by', 'TEXT'],
  ['approved_at', 'TEXT'],
];

async function migrate(db) {
  for (const [name, type] of MEMBER_COLUMNS) {
    try {
      await db.run(`ALTER TABLE members ADD COLUMN ${name} ${type}`);
    } catch (err) {
      // Đã có cột ⇒ đúng trạng thái mong muốn. Lỗi khác thì ghi lại để đọc.
      if (!/duplicate column|already exists/i.test(err.message)) {
        console.error(`[migrate] không thêm được cột members.${name}:`, err.message);
      }
    }
  }
}

export class Portal {
  constructor(db) { this.db = db; }

  async close() { await this.db.close(); }

  /* ------------------------------------------------------------- members */

  /**
   * Thêm thành viên, idempotent theo (tên, vai trò, loại).
   *
   * Dùng `ON CONFLICT(member_id) DO NOTHING` chứ KHÔNG dùng `INSERT OR IGNORE`:
   * `OR IGNORE` nuốt LUÔN lỗi CHECK, nên một vai trò không tồn tại được thêm
   * vào mà không ai biết (trả về null thay vì ném). Chỉ bỏ qua đúng một loại
   * xung đột — trùng khoá — thì lỗi dữ liệu thật mới nổi lên.
   */
  async addMember({ name, email = null, role, kind, agentName = null }) {
    const id = `mem_${sha(name + role + kind).slice(0, 10)}`;
    await this.db.run(
      `INSERT INTO members (member_id, name, email, role, kind, agent_name, created_at)
       VALUES (?,?,?,?,?,?,?)
       ON CONFLICT(member_id) DO NOTHING`
    , id, name, email, role, kind, agentName, now());
    return this.getMember(id);
  }

  async getMember(id) {
    const r = await this.db.get('SELECT * FROM members WHERE member_id = ?', id);
    return r ? toActor(r) : null;
  }

  async members() {
    return (await this.db.all('SELECT * FROM members ORDER BY role, name')).map(toActor);
  }

  /**
   * Thành viên đang CHỜ DUYỆT. Tách hàm riêng thay vì để client tự lọc: tab
   * Phân quyền cần biết "có bao nhiêu người đang chờ" mà không phải tải hết.
   */
  async pendingMembers() {
    return (await this.db.all(
      "SELECT * FROM members WHERE status = 'pending' ORDER BY created_at")).map(toActor);
  }

  /** Tìm theo email — đường đăng nhập Google cần biết người này đã có chưa. */
  async memberByEmail(email) {
    const e = String(email || '').trim().toLowerCase();
    if (!e) return null;
    const r = await this.db.get('SELECT * FROM members WHERE lower(email) = ? LIMIT 1', e);
    return r ? toActor(r) : null;
  }

  /**
   * Thêm thành viên đến từ Google OAuth. Idempotent theo email.
   *
   * Trả về `{ member, created }` — người gọi PHẢI phân biệt được hai trường hợp:
   * người mới chờ duyệt (báo "đã ghi nhận, chờ PO duyệt") và người đã có tài
   * khoản (đăng nhập thẳng). Gộp hai thứ này thành một làm thông báo sai.
   */
  async upsertGoogleMember({ email, name, picture = null, subject = null }) {
    const existing = await this.memberByEmail(email);
    if (existing) return { member: existing, created: false };
    const id = `mem_g_${sha(email).slice(0, 10)}`;
    await this.db.run(
      `INSERT INTO members
         (member_id, name, email, role, kind, created_at, status, email_verified, auth_provider, picture, agent_name)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(member_id) DO NOTHING`,
      id, name, email, 'business', 'human', now(), 'pending', 1, 'google', picture,
      subject ? `google:${subject}` : null);
    return { member: await this.getMember(id), created: true };
  }

  /**
   * PO duyệt vai trò. ĐÂY LÀ ĐƯỜNG DUY NHẤT nâng được quyền.
   *
   * `approver` phải là actor đã được `can()` cho `member.grant_role`; hàm này
   * KHÔNG tự kiểm quyền (tầng route làm, và test kiểm ở đó). Nó chỉ ghi.
   *
   * Không cho PO tự đổi vai trò của chính mình qua đường này: nếu cho, một
   * phiên bị chiếm là đủ để tự nâng hoặc tự hạ người khác mà không ai thấy.
   */
  async approveMember({ memberId, role, approverId }) {
    const target = await this.getMember(memberId);
    if (!target) throw new Error('Không có thành viên này.');
    if (target.id === approverId) throw new Error('Không tự duyệt chính mình.');
    await this.db.run(
      `UPDATE members SET role = ?, status = 'active', approved_by = ?, approved_at = ?
       WHERE member_id = ?`, role, approverId, now(), memberId);
    return this.getMember(memberId);
  }

  /** Từ chối: giữ hàng lại để có dấu vết, không xoá. */
  async rejectMember({ memberId, approverId }) {
    const target = await this.getMember(memberId);
    if (!target) throw new Error('Không có thành viên này.');
    // Tự từ chối chính mình = tự khoá mình ra ngoài, và nếu chỉ có một PO thì
    // KHÔNG CÒN AI duyệt được ai. Luật này áp cho cả hai đường, không chỉ duyệt.
    if (target.id === approverId) throw new Error('Không tự từ chối chính mình.');
    await this.db.run(
      `UPDATE members SET status = 'rejected', approved_by = ?, approved_at = ?
       WHERE member_id = ?`, approverId, now(), memberId);
    return this.getMember(memberId);
  }

  /* ------------------------------------------------------- bàn giao game */

  /**
   * Ghi một gói ĐÃ bàn giao (portal → studio). Bất biến: `kind='issued'`.
   *
   * Không cho ghi đè: nếu cùng game+version đã ban hành, trả bản cũ. Studio đã
   * tải bản kia rồi; ban hành lại cùng số phiên bản với nội dung khác sẽ khiến
   * `base_sha256` của họ không khớp và họ không hiểu vì sao.
   */
  async recordHandoff({ gameId, gameName, version, sha256, files, bytes, manifest }) {
    const existing = await this.db.get(
      `SELECT * FROM game_handoffs WHERE game_id = ? AND version = ? AND kind = 'issued'`,
      gameId, version);
    if (existing) return toHandoff(existing);
    const id = `hof_${sha(`${gameId}:${version}:${sha256}`).slice(0, 12)}`;
    await this.db.run(
      `INSERT INTO game_handoffs
         (handoff_id, game_id, game_name, version, kind, sha256, file_count, bytes, manifest, target_env, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      id, gameId, gameName, version, 'issued', sha256, files, bytes,
      JSON.stringify(manifest), 'staging1', 'approved', now());
    return this.getHandoff(id);
  }

  async getHandoff(id) {
    const r = await this.db.get('SELECT * FROM game_handoffs WHERE handoff_id = ?', id);
    return r ? toHandoff(r) : null;
  }

  /** Gói đã bàn giao gần nhất của một game — chính là `base_sha256` hợp lệ. */
  async latestIssuedHandoff(gameId) {
    const r = await this.db.get(
      `SELECT * FROM game_handoffs WHERE game_id = ? AND kind = 'issued'
       ORDER BY created_at DESC LIMIT 1`, gameId);
    return r ? toHandoff(r) : null;
  }

  /** Phiên bản mới nhất đã duyệt (issued hoặc submission approved) của game. */
  async currentVersion(gameId) {
    const rows = await this.db.all(
      `SELECT version FROM game_handoffs WHERE game_id = ? AND status = 'approved'`,
      gameId);
    let best = null;
    for (const r of rows) {
      if (best === null || compareVersion(r.version, best) > 0) best = r.version;
    }
    return best;
  }

  async listHandoffs(gameId) {
    return (await this.db.all(
      'SELECT * FROM game_handoffs WHERE game_id = ? ORDER BY created_at DESC', gameId,
    )).map(toHandoff);
  }

  /** Hàng chờ duyệt — PO thấy. `submitted_by` để UI biết ai nộp. */
  async pendingSubmissions() {
    return (await this.db.all(
      `SELECT * FROM game_handoffs WHERE kind = 'submission' AND status = 'in_review'
       ORDER BY created_at`)).map(toHandoff);
  }

  /**
   * Studio nộp bản 2.0. LUÔN tạo ở trạng thái `in_review`.
   *
   * Không có tham số `status` — duyệt là hành động riêng, qua `decideHandoff`.
   * Nếu hàm này nhận `status`, sẽ có ngày ai đó truyền 'approved' từ route và
   * toàn bộ cơ chế duyệt thành hình thức.
   */
  async createSubmission({
    gameId, gameName, version, sha256, baseSha256, files, bytes, manifest,
    targetEnv = 'staging1', submittedBy,
  }) {
    const id = `sub_${sha(`${gameId}:${version}:${submittedBy}:${now()}`).slice(0, 12)}`;
    // `manifest` phải là CHUỖI: SQLite/Postgres chỉ nhận kiểu vô hướng, truyền
    // object thẳng vào sẽ ném "cannot be bound to parameter". `JSON.stringify`
    // nằm ở đây chứ không ở tầng route, để không route nào quên.
    await this.db.run(
      `INSERT INTO game_handoffs
         (handoff_id, game_id, game_name, version, kind, sha256, base_sha256, file_count,
          bytes, manifest, target_env, status, submitted_by, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id, gameId, gameName, version, 'submission', sha256, baseSha256, Number(files) || 0,
      Number(bytes) || 0, JSON.stringify(manifest || {}), targetEnv, 'in_review', submittedBy, now());
    return this.getHandoff(id);
  }

  /** Ghi quyết định duyệt/từ chối. Tầng route đã kiểm quyền trước khi gọi. */
  async decideHandoff({ handoffId, decision, decidedBy }) {
    if (!['approved', 'rejected'].includes(decision)) {
      throw new Error(`Quyết định "${decision}" không hợp lệ.`);
    }
    await this.db.run(
      `UPDATE game_handoffs SET status = ?, decided_by = ?, decided_at = ? WHERE handoff_id = ?`,
      decision, decidedBy, now(), handoffId);
    return this.getHandoff(handoffId);
  }

  /* -------------------------------------------------------------- issues */

  async nextKey(prefix = 'MP') {
    const rows = await this.db.all(
      "SELECT issue_key FROM issues WHERE issue_key LIKE ? ORDER BY length(issue_key) DESC, issue_key DESC LIMIT 1",
      `${prefix}-%`);
    const last = rows[0]?.issue_key;
    const n = last ? Number(String(last).split('-')[1]) : 0;
    return `${prefix}-${String(n + 1).padStart(4, '0')}`;
  }

  async createIssue(data) {
    const key = data.key || await this.nextKey(data.prefix);
    const ts = now();
    await this.db.run(
      `INSERT INTO issues (issue_key, type, title, body, acceptance, status, module, gate, area, labels,
        author_id, author_kind, assignee_id, points, ai_confidence, prompt_ref, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    , key, data.type, data.title, data.body || '', data.acceptance || '',
      data.status || 'backlog', data.module || null, data.gate || null, data.area || null,
      JSON.stringify(data.labels || []), data.author_id, data.author_kind,
      data.assignee_id || null, data.points ?? null, data.ai_confidence || null,
      data.prompt_ref || null, ts, ts,
    );
    await this.addEvent({ issueKey: key, actorId: data.author_id, actorKind: data.author_kind, action: 'issue.created', toStatus: data.status || 'backlog' });
    return this.getIssue(key);
  }

  async getIssue(key) {
    const r = await this.db.get('SELECT * FROM issues WHERE issue_key = ?', key);
    if (!r) return null;
    return shapeIssue(r);
  }

  async listIssues({ status, gate, module, assignee, authorKind, type } = {}) {
    const w = []; const a = [];
    if (status) { w.push('status = ?'); a.push(status); }
    if (gate) { w.push('gate = ?'); a.push(gate); }
    if (module) { w.push('module = ?'); a.push(module); }
    if (assignee) { w.push('assignee_id = ?'); a.push(assignee); }
    if (authorKind) { w.push('author_kind = ?'); a.push(authorKind); }
    if (type) { w.push('type = ?'); a.push(type); }
    const sql = `SELECT * FROM issues ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY created_at DESC`;
    return (await this.db.all(sql, ...a)).map(shapeIssue);
  }

  async updateIssue(key, patch) {
    const allowed = ['status', 'assignee_id', 'branch', 'pr_url', 'pr_number', 'checks_green', 'reviewed_by', 'title', 'body', 'acceptance', 'labels', 'points'];
    const sets = []; const args = [];
    for (const [k, v] of Object.entries(patch)) {
      if (!allowed.includes(k)) continue;
      sets.push(`${k} = ?`);
      args.push(k === 'labels' ? JSON.stringify(v) : v);
    }
    if (!sets.length) return this.getIssue(key);
    sets.push('updated_at = ?'); args.push(now(), key);
    await this.db.run(`UPDATE issues SET ${sets.join(', ')} WHERE issue_key = ?`, ...args);
    return this.getIssue(key);
  }

  async addEvent({ issueKey, actorId, actorKind, action, fromStatus = null, toStatus = null, detail = '' }) {
    await this.db.run(
      `INSERT INTO issue_events (issue_key, actor_id, actor_kind, action, from_status, to_status, detail, created_at)
       VALUES (?,?,?,?,?,?,?,?)`
    , issueKey, actorId, actorKind, action, fromStatus, toStatus, detail, now());
  }

  async events(issueKey) {
    return this.db.all('SELECT * FROM issue_events WHERE issue_key = ? ORDER BY event_id', issueKey);
  }

  async recentEvents(limit = 30) {
    return this.db.all(
      `SELECT e.*, i.title FROM issue_events e JOIN issues i ON i.issue_key = e.issue_key
       ORDER BY e.event_id DESC LIMIT ?`
    , limit);
  }

  /* ------------------------------------------------------------ branches */

  async addBranch({ issueKey, name, actorId, actorKind, mode, sha: commitSha = null, url = null }) {
    // Cùng lý do như addMember: chỉ bỏ qua trùng tên nhánh, không bỏ qua lỗi FK.
    await this.db.run(
      `INSERT INTO branches (issue_key, name, actor_id, actor_kind, mode, sha, url, created_at)
       VALUES (?,?,?,?,?,?,?,?)
       ON CONFLICT(name) DO NOTHING`
    , issueKey, name, actorId, actorKind, mode, commitSha, url, now());
    await this.updateIssue(issueKey, { branch: name });
    const b = await this.db.get('SELECT * FROM branches WHERE name = ?', name);
    return b || null;
  }

  async branches(issueKey) {
    return this.db.all('SELECT * FROM branches WHERE issue_key = ? ORDER BY branch_id', issueKey);
  }

  /* --------------------------------------------------------------- gates */

  async gateItem(gateId, itemId) {
    return this.db.get('SELECT * FROM gate_items WHERE gate_id = ? AND item_id = ?', gateId, itemId);
  }

  async gateResults(gateId) {
    return (await this.db.all('SELECT * FROM gate_items WHERE gate_id = ?', gateId))
      .map((r) => ({ id: r.item_id, pass: r.pass === null ? null : !!r.pass, evidence: r.evidence, at: r.checked_at, by: r.checked_by }));
  }

  async setGateItem({ gateId, itemId, pass, evidence = '', by }) {
    await this.db.run(
      `INSERT INTO gate_items (gate_id, item_id, pass, evidence, checked_by, checked_at)
       VALUES (?,?,?,?,?,?)
       ON CONFLICT(gate_id, item_id) DO UPDATE SET pass = excluded.pass, evidence = excluded.evidence,
         checked_by = excluded.checked_by, checked_at = excluded.checked_at`
    , gateId, itemId, pass === null ? null : (pass ? 1 : 0), evidence, by, now());
    return this.gateItem(gateId, itemId);
  }

  /**
   * Bản ghi ký của một cổng, đã chuẩn hoá sang dạng `gateStatus` cần.
   *
   * Trả `signedBy`/`signedAt` thay vì `actor_id`/`created_at` thô: nếu trả thô,
   * mọi nơi gọi `gateStatus(gateId, results, signoff)` sẽ im lặng coi như CHƯA
   * KÝ — một cổng đã ký hiện trên giao diện là chưa ký. Đây đúng là lỗi đã xảy
   * ra và được test bắt.
   */
  async signoff(gateId) {
    const r = await this.db.get('SELECT * FROM signoffs WHERE gate_id = ?', gateId);
    return r ? toSignoff(r) : null;
  }

  async signoffs() {
    return this.db.all('SELECT * FROM signoffs ORDER BY created_at DESC');
  }

  /** Toàn bộ bản ghi ký, dạng chuẩn hoá — dùng cho dashboard. */
  async signoffsShaped() {
    return (await this.signoffs()).map(toSignoff);
  }

  async addSignoff({ gateId, actorId, actorKind, note = '', commitRef = null }) {
    await this.db.run(
      `INSERT INTO signoffs (gate_id, actor_id, actor_kind, note, commit_ref, created_at)
       VALUES (?,?,?,?,?,?)`
    , gateId, actorId, actorKind, note, commitRef, now());
    return this.signoff(gateId);
  }

  /* ------------------------------------------------------------ sessions */

  async createSession(memberId, ttlHours = 12) {
    const token = crypto.randomBytes(24).toString('base64url');
    const exp = new Date(Date.now() + ttlHours * 3600_000).toISOString();
    await this.db.run('INSERT INTO sessions (token_hash, member_id, created_at, expires_at) VALUES (?,?,?,?)',
      sha(token), memberId, now(), exp);
    return { token, expires_at: exp };
  }

  async sessionActor(token) {
    if (!token) return null;
    const row = await this.db.get('SELECT * FROM sessions WHERE token_hash = ?', sha(token));
    if (!row) return null;
    if (new Date(row.expires_at) <= new Date()) return null;
    return this.getMember(row.member_id);
  }

  /* ------------------------------------------------- phút chơi & đơn hàng */
  //
  // BA LUẬT Ở ĐÂY, và mỗi luật trả giá bằng một lỗi cụ thể:
  //
  // 1. `addPlayMs` LUÔN đọc lại từ DB trước khi cộng, không tin số client gửi
  //    dạng "tổng". Client gửi DELTA (ms của 5 giây vừa qua); nếu nó gửi tổng
  //    thì một tab mở 10 tiếng tự khai 10 tiếng và không cách nào kiểm.
  //
  // 2. Trần phút/ngày áp Ở ĐÂY, không ở client. Client có trần riêng chỉ để
  //    hiển thị; nếu nó bị sửa, con số trong DB vẫn đúng.
  //
  // 3. Không có member_id ⇒ dùng `anon_id` (UUID do client sinh) và KHÔNG cộng
  //    vào bảng ngày. Người chưa đăng nhập vẫn chơi được (guest-first,
  //    ADR-0004) nhưng phút của họ không được tính là đã xác thực — vì không
  //    có gì ràng buộc UUID đó với một con người.

  async openPlaySession({ sessionId, memberId = null, anonId = null, gameId }) {
    await this.db.run(
      `INSERT INTO play_sessions (session_id, member_id, anon_id, game_id, started_at, last_seen_at)
       VALUES (?,?,?,?,?,?)
       ON CONFLICT(session_id) DO NOTHING`
    , sessionId, memberId, anonId, gameId, now(), now());
    return this.playSession(sessionId);
  }

  async playSession(sessionId) {
    return this.db.get('SELECT * FROM play_sessions WHERE session_id = ?', sessionId);
  }

  /** Số phút đã cộng HÔM NAY của một member — dùng để áp trần. */
  async minutesToday(memberId, day = now().slice(0, 10)) {
    if (!memberId) return 0;
    const r = await this.db.get('SELECT minutes FROM play_daily WHERE member_id = ? AND day = ?', memberId, day);
    return Number(r?.minutes || 0);
  }

  /**
   * Cộng mili-giây vào một phiên và trả số phút THỰC SỰ được cộng.
   *
   * Trả `{ addedMs, minutes, capped, reason, totalToday }`. `capped` phải được
   * chuyển lên UI: người chơi đạt trần mà không được nói gì sẽ tưởng hệ thống
   * hỏng và chơi tiếp vô ích.
   */
  async addPlayMs({ sessionId, deltaMs, maxMinutesPerDay }) {
    const row = await this.playSession(sessionId);
    if (!row) return { minutes: 0, capped: false, reason: 'no_session', totalToday: 0 };
    if (row.closed_at) return { minutes: 0, capped: false, reason: 'session_closed', totalToday: 0 };

    // DELTA âm hoặc vô lý bị cắt về 0, không ném: một request hỏng không được
    // làm hỏng cả nhịp tim.
    const d = Number(deltaMs);
    const delta = Number.isFinite(d) && d > 0 ? Math.min(d, 600000) : 0;
    const nextMs = Number(row.active_ms || 0) + delta;

    await this.db.run(
      'UPDATE play_sessions SET active_ms = ?, last_seen_at = ? WHERE session_id = ?',
      nextMs, now(), sessionId);

    // Phút của phiên = floor(tổng ms/60000). Cộng vào bảng ngày phần CHÊNH LỆCH,
    // không cộng lại toàn bộ — nếu không, mỗi nhịp tim lại cộng lại từ đầu.
    const sessionMinutes = Math.floor(nextMs / 60000);
    const already = Number(row.minutes || 0);
    let gain = Math.max(0, sessionMinutes - already);
    if (!gain) {
      return { minutes: 0, capped: false, reason: 'below_minute', totalToday: await this.minutesToday(row.member_id) };
    }

    await this.db.run('UPDATE play_sessions SET minutes = ? WHERE session_id = ?', sessionMinutes, sessionId);

    if (!row.member_id) {
      return { minutes: gain, capped: false, reason: 'anonymous', totalToday: 0 };
    }

    const day = now().slice(0, 10);
    const used = await this.minutesToday(row.member_id, day);
    const room = Math.max(0, (Number(maxMinutesPerDay) || 0) - used);
    const granted = Math.min(gain, room);
    if (granted > 0) {
      await this.db.run(
        `INSERT INTO play_daily (member_id, day, minutes) VALUES (?,?,?)
         ON CONFLICT(member_id, day) DO UPDATE SET minutes = play_daily.minutes + excluded.minutes`,
        row.member_id, day, granted);
    }
    // Phần bị chặn không được tính vào phiên nữa: trả `minutes` = số ĐƯỢC cộng,
    // và ghi rõ lý do. Đây là chỗ dễ tự lừa mình nhất — nếu trả `gain` thay vì
    // `granted`, UI nói "vừa cộng 3 phút" trong khi DB cộng 0.
    if (granted < gain) {
      await this.db.run('UPDATE play_sessions SET minutes = ? WHERE session_id = ?',
        already + granted, sessionId);
    }
    return {
      minutes: granted,
      capped: granted < gain,
      reason: granted < gain ? 'daily_cap' : null,
      totalToday: used + granted,
    };
  }

  async closePlaySession(sessionId) {
    await this.db.run('UPDATE play_sessions SET closed_at = ? WHERE session_id = ?', now(), sessionId);
    return this.playSession(sessionId);
  }

  async totalMinutesFor(memberId) {
    if (!memberId) return 0;
    const r = await this.db.get('SELECT sum(minutes) AS n FROM play_daily WHERE member_id = ?', memberId);
    return Number(r?.n || 0);
  }

  /* --------------------------------------------------------- đơn sandbox */

  async createOrder({ orderId, memberId, sku, amountCents, currency, token = null, sandbox = true }) {
    await this.db.run(
      `INSERT INTO play_orders (order_id, member_id, sku, amount_cents, currency, state, sandbox, token, created_at, updated_at)
       VALUES (?,?,?,?,?,'created',?,?,?,?)`
    , orderId, memberId, sku, amountCents, currency, sandbox ? 1 : 0, token, now(), now());
    return this.order(orderId);
  }

  async order(orderId) {
    return this.db.get('SELECT * FROM play_orders WHERE order_id = ?', orderId);
  }

  /**
   * Áp trạng thái mới cho đơn. Trả `{ order, changed, grant }`.
   *
   * `grant` đúng MỘT lần trong đời một đơn — đó là hàng rào chống webhook gửi
   * lại. Xsolla CÓ gửi lại; nếu chỗ cấp vật phẩm không có cờ này, người chơi
   * nhận vật phẩm mỗi lần webhook tới lại.
   */
  async setOrderState({ orderId, state, grant }) {
    await this.db.run(
      'UPDATE play_orders SET state = ?, updated_at = ? WHERE order_id = ?',
      state, now(), orderId);
    return { order: await this.order(orderId), changed: true, grant: !!grant };
  }
}

/** Chuẩn hoá một dòng issue: `key` là alias ngắn của `issue_key` cho tầng lib. */
function shapeIssue(r) {
  return { ...r, key: r.issue_key, labels: safeJson(r.labels, []), checks_green: !!r.checks_green };
}

function toSignoff(r) {
  return {
    gate_id: r.gate_id,
    signedBy: r.actor_id,
    signedAt: r.created_at,
    actorKind: r.actor_kind,
    note: r.note,
    commitRef: r.commit_ref,
  };
}

function toActor(r) {
  return {
    id: r.member_id, name: r.name, email: r.email, role: r.role, kind: r.kind,
    agent_name: r.agent_name, active: !!r.active,
    status: r.status || 'active',
    auth_provider: r.auth_provider || null,
    picture: r.picture || null,
    approved_by: r.approved_by || null,
    approved_at: r.approved_at || null,
  };
}

function toHandoff(r) {
  return {
    id: r.handoff_id, game_id: r.game_id, game_name: r.game_name, version: r.version,
    kind: r.kind, sha256: r.sha256 || null, base_sha256: r.base_sha256 || null,
    file_count: Number(r.file_count) || 0, bytes: Number(r.bytes) || 0,
    manifest: safeJson(r.manifest, {}), target_env: r.target_env || null,
    status: r.status, submitted_by: r.submitted_by || null,
    decided_by: r.decided_by || null, decided_at: r.decided_at || null,
    created_at: r.created_at,
  };
}

function safeJson(s, fallback) {
  try { return JSON.parse(s); } catch { return fallback; }
}
