/**
 * Lớp lưu trữ của demo — SQLite (node:sqlite, built-in Node 22).
 *
 * Đây là bản rút gọn của 6 bảng trong docs/04-data/schema.sql:
 *   documents · document_files · share_links · share_link_viewers
 *   document_views · document_page_views
 *
 * Khác biệt so với production (ghi rõ để không ai nhầm demo là bản thật):
 * - Không có Postgres RLS, không có Prisma migration, không có backup/PITR.
 * - File để trên đĩa cục bộ, không phải R2 + presigned upload.
 * - Không có job nền (hết hạn link theo giờ, gửi email thật, quét virus thật).
 */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { sha256 } from './security.mjs';

const DDL = `
CREATE TABLE IF NOT EXISTS studios (
  studio_id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, display_name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS games (
  game_id TEXT PRIMARY KEY, studio_id TEXT NOT NULL REFERENCES studios(studio_id),
  slug TEXT NOT NULL, title TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS documents (
  document_id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(studio_id),
  game_id TEXT REFERENCES games(game_id),
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  reject_reason TEXT,
  created_by TEXT NOT NULL,
  approved_by TEXT,
  approved_at TEXT,
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS document_files (
  file_id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(document_id),
  version_no INTEGER NOT NULL,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  page_count INTEGER NOT NULL DEFAULT 0,
  storage_key TEXT NOT NULL,
  is_current INTEGER NOT NULL DEFAULT 1,
  uploaded_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS share_links (
  link_id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(document_id),
  token_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL DEFAULT '',
  mode TEXT NOT NULL,
  passcode_hash TEXT,
  expires_at TEXT,
  max_views INTEGER,
  view_count INTEGER NOT NULL DEFAULT 0,
  download_allowed INTEGER NOT NULL DEFAULT 0,
  watermark_enabled INTEGER NOT NULL DEFAULT 1,
  allowlist_only INTEGER NOT NULL DEFAULT 0,
  revoked_at TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS share_link_viewers (
  viewer_id TEXT PRIMARY KEY,
  link_id TEXT NOT NULL REFERENCES share_links(link_id),
  email TEXT NOT NULL,
  domain TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending_verification',
  verify_code TEXT,
  verified_at TEXT,
  first_seen_at TEXT,
  last_seen_at TEXT,
  view_count INTEGER NOT NULL DEFAULT 0,
  UNIQUE (link_id, email)
);
CREATE TABLE IF NOT EXISTS document_views (
  view_id TEXT PRIMARY KEY,
  link_id TEXT NOT NULL REFERENCES share_links(link_id),
  document_id TEXT NOT NULL REFERENCES documents(document_id),
  file_id TEXT NOT NULL REFERENCES document_files(file_id),
  viewer_id TEXT,
  watermark_id TEXT NOT NULL UNIQUE,
  ip_hash TEXT NOT NULL,
  ua_hash TEXT NOT NULL,
  view_token_hash TEXT NOT NULL,
  started_at TEXT NOT NULL,
  last_at TEXT NOT NULL,
  last_page INTEGER NOT NULL DEFAULT 1,
  pages_viewed INTEGER NOT NULL DEFAULT 0,
  seconds INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  ended_at TEXT
);
CREATE TABLE IF NOT EXISTS document_page_views (
  view_id TEXT NOT NULL REFERENCES document_views(view_id),
  page_no INTEGER NOT NULL,
  seconds INTEGER NOT NULL DEFAULT 0,
  first_at TEXT NOT NULL,
  last_at TEXT NOT NULL,
  PRIMARY KEY (view_id, page_no)
);
CREATE TABLE IF NOT EXISTS audit_log (
  audit_id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  hash_prev TEXT NOT NULL,
  hash_self TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS audit_log_no_update BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_log_no_delete BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
`;

export function openStore({ dbPath = ':memory:', uploadDir } = {}) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(DDL);
  const files = uploadDir || path.join(process.cwd(), 'demo', 'docsend', 'uploads');
  fs.mkdirSync(files, { recursive: true });
  return new Store(db, files);
}

const now = () => new Date().toISOString();
const id = (prefix) => `${prefix}_${crypto.randomBytes(9).toString('hex')}`;

export class Store {
  constructor(db, uploadDir) {
    this.db = db;
    this.uploadDir = uploadDir;
  }

  close() { this.db.close(); }

  // ---------------------------------------------------------------- audit
  appendAudit({ actor, action, targetType, targetId, detail = '' }) {
    const prev = this.db.prepare('SELECT hash_self FROM audit_log ORDER BY audit_id DESC LIMIT 1').get();
    const prevHash = prev ? prev.hash_self : 'GENESIS';
    const createdAt = now();
    const payload = `${actor}|${action}|${targetType}|${targetId}|${detail}|${createdAt}`;
    const self = sha256(`${prevHash}|${payload}`);
    this.db.prepare(
      `INSERT INTO audit_log (actor, action, target_type, target_id, detail, hash_prev, hash_self, created_at)
       VALUES (?,?,?,?,?,?,?,?)`
    ).run(actor, action, targetType, targetId, detail, prevHash, self, createdAt);
    return self;
  }

  auditTail(limit = 50) {
    return this.db.prepare('SELECT * FROM audit_log ORDER BY audit_id DESC LIMIT ?').all(limit);
  }

  /** Kiểm lại toàn bộ chuỗi hash — nếu một dòng bị sửa, hàm này trả về dòng lệch đầu tiên. */
  verifyAuditChain() {
    const rows = this.db.prepare('SELECT * FROM audit_log ORDER BY audit_id ASC').all();
    let prev = 'GENESIS';
    for (const r of rows) {
      if (r.hash_prev !== prev) return { ok: false, at: r.audit_id, reason: 'hash_prev mismatch' };
      const payload = `${r.actor}|${r.action}|${r.target_type}|${r.target_id}|${r.detail}|${r.created_at}`;
      if (sha256(`${prev}|${payload}`) !== r.hash_self) return { ok: false, at: r.audit_id, reason: 'hash_self mismatch' };
      prev = r.hash_self;
    }
    return { ok: true, rows: rows.length };
  }

  // ---------------------------------------------------------------- studio / game
  upsertStudio({ slug, displayName }) {
    const existing = this.db.prepare('SELECT * FROM studios WHERE slug = ?').get(slug);
    if (existing) return existing;
    const studioId = `std_${sha256(slug).slice(0, 10)}`;
    this.db.prepare('INSERT INTO studios (studio_id, slug, display_name) VALUES (?,?,?)')
      .run(studioId, slug, displayName);
    return this.db.prepare('SELECT * FROM studios WHERE studio_id = ?').get(studioId);
  }

  upsertGame({ studioId, slug, title }) {
    const existing = this.db.prepare('SELECT * FROM games WHERE studio_id = ? AND slug = ?').get(studioId, slug);
    if (existing) return existing;
    const gameId = `gam_${sha256(studioId + slug).slice(0, 10)}`;
    this.db.prepare('INSERT INTO games (game_id, studio_id, slug, title) VALUES (?,?,?,?)')
      .run(gameId, studioId, slug, title);
    return this.db.prepare('SELECT * FROM games WHERE game_id = ?').get(gameId);
  }

  listGames(studioId) {
    return this.db.prepare('SELECT * FROM games WHERE studio_id = ? ORDER BY title').all(studioId);
  }

  // ---------------------------------------------------------------- documents
  createDocument({ studioId, gameId = null, kind, title, summary = '', actor }) {
    const documentId = id('doc');
    const ts = now();
    this.db.prepare(
      `INSERT INTO documents (document_id, studio_id, game_id, kind, title, summary, status, created_by, created_at, updated_at)
       VALUES (?,?,?,?,?,?,'draft',?,?,?)`
    ).run(documentId, studioId, gameId, kind, title, summary, actor, ts, ts);
    this.appendAudit({ actor, action: 'document.create', targetType: 'document', targetId: documentId, detail: kind });
    return this.getDocument(documentId);
  }

  getDocument(documentId) {
    const doc = this.db.prepare('SELECT * FROM documents WHERE document_id = ?').get(documentId);
    if (!doc) return null;
    return {
      ...doc,
      current_file: this.currentFile(documentId),
      links: this.listLinks(documentId),
    };
  }

  listDocuments({ studioId, status, gameId } = {}) {
    const where = [];
    const args = [];
    if (studioId) { where.push('studio_id = ?'); args.push(studioId); }
    if (status) { where.push('status = ?'); args.push(status); }
    if (gameId) { where.push('game_id = ?'); args.push(gameId); }
    const sql = `SELECT * FROM documents ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC`;
    const docs = this.db.prepare(sql).all(...args);
    return docs.map((d) => ({ ...d, current_file: this.currentFile(d.document_id), link_count: this.countLinks(d.document_id) }));
  }

  countLinks(documentId) {
    return this.db.prepare('SELECT count(*) AS n FROM share_links WHERE document_id = ? AND revoked_at IS NULL').get(documentId).n;
  }

  currentFile(documentId) {
    return this.db.prepare('SELECT * FROM document_files WHERE document_id = ? AND is_current = 1').get(documentId) || null;
  }

  /** Upload file mới: file cũ bị đánh dấu is_current = 0, không xoá — cần cho audit. */
  addFile({ documentId, filename, mime, buffer, pageCount, actor }) {
    const doc = this.db.prepare('SELECT * FROM documents WHERE document_id = ?').get(documentId);
    if (!doc) return null;
    const prev = this.db.prepare('SELECT max(version_no) AS v FROM document_files WHERE document_id = ?').get(documentId);
    const versionNo = (prev?.v || 0) + 1;
    const fileId = id('fil');
    const storageKey = `${fileId}.pdf`;
    fs.writeFileSync(path.join(this.uploadDir, storageKey), buffer);
    const ts = now();
    this.db.prepare('UPDATE document_files SET is_current = 0 WHERE document_id = ?').run(documentId);
    this.db.prepare(
      `INSERT INTO document_files (file_id, document_id, version_no, filename, mime, byte_size, sha256, page_count, storage_key, is_current, uploaded_by, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,1,?,?)`
    ).run(fileId, documentId, versionNo, filename, mime, buffer.length, crypto.createHash('sha256').update(buffer).digest('hex'), pageCount, storageKey, actor, ts);
    this.db.prepare('UPDATE documents SET updated_at = ?, status = CASE WHEN status IN (?,?) THEN ? ELSE status END WHERE document_id = ?')
      .run(ts, 'approved', 'live', 'in_review', documentId);
    this.appendAudit({
      actor, action: 'document.file.upload', targetType: 'document', targetId: documentId,
      detail: `${filename} ${buffer.length}B v${versionNo}`,
    });
    return this.db.prepare('SELECT * FROM document_files WHERE file_id = ?').get(fileId);
  }

  setDocumentStatus({ documentId, status, actor, reason = '' }) {
    const ts = now();
    if (status === 'approved') {
      this.db.prepare('UPDATE documents SET status = ?, approved_by = ?, approved_at = ?, updated_at = ?, reject_reason = NULL WHERE document_id = ?')
        .run(status, actor, ts, ts, documentId);
    } else if (status === 'live') {
      this.db.prepare('UPDATE documents SET status = ?, published_at = ?, updated_at = ? WHERE document_id = ?')
        .run(status, ts, ts, documentId);
    } else if (status === 'rejected') {
      this.db.prepare('UPDATE documents SET status = ?, reject_reason = ?, updated_at = ? WHERE document_id = ?')
        .run(status, reason, ts, documentId);
    } else {
      this.db.prepare('UPDATE documents SET status = ?, updated_at = ? WHERE document_id = ?')
        .run(status, ts, documentId);
    }
    this.appendAudit({ actor, action: `document.${status}`, targetType: 'document', targetId: documentId, detail: reason });
    return this.getDocument(documentId);
  }

  // ---------------------------------------------------------------- share links
  createLink(row) {
    const linkId = id('lnk');
    const createdAt = now();
    this.db.prepare(
      `INSERT INTO share_links (link_id, document_id, token_hash, label, mode, passcode_hash, expires_at, max_views,
        download_allowed, watermark_enabled, allowlist_only, created_by, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ).run(linkId, row.documentId, row.tokenHash, row.label || '', row.mode, row.passcodeHash || null,
      row.expiresAt || null, row.maxViews ?? null, row.downloadAllowed ? 1 : 0,
      row.watermarkEnabled === false ? 0 : 1, row.allowlistOnly ? 1 : 0, row.actor, createdAt);
    this.appendAudit({ actor: row.actor, action: 'share_link.create', targetType: 'share_link', targetId: linkId, detail: row.mode });
    return this.db.prepare('SELECT * FROM share_links WHERE link_id = ?').get(linkId);
  }

  findLinkByTokenHash(tokenHash) {
    return this.db.prepare('SELECT * FROM share_links WHERE token_hash = ?').get(tokenHash) || null;
  }

  getLink(linkId) {
    return this.db.prepare('SELECT * FROM share_links WHERE link_id = ?').get(linkId) || null;
  }

  listLinks(documentId) {
    return this.db.prepare('SELECT * FROM share_links WHERE document_id = ? ORDER BY created_at DESC').all(documentId);
  }

  revokeLink({ linkId, actor }) {
    const ts = now();
    this.db.prepare('UPDATE share_links SET revoked_at = ? WHERE link_id = ? AND revoked_at IS NULL').run(ts, linkId);
    this.appendAudit({ actor, action: 'share_link.revoke', targetType: 'share_link', targetId: linkId });
    return this.getLink(linkId);
  }

  /** Kill switch: thu hồi MỌI link còn sống của một document (dùng khi bị rò rỉ). */
  revokeAllLinks({ documentId, actor }) {
    const ts = now();
    const rows = this.db.prepare('SELECT link_id FROM share_links WHERE document_id = ? AND revoked_at IS NULL').all(documentId);
    this.db.prepare('UPDATE share_links SET revoked_at = ? WHERE document_id = ? AND revoked_at IS NULL').run(ts, documentId);
    this.appendAudit({ actor, action: 'share_link.revoke_all', targetType: 'document', targetId: documentId, detail: `${rows.length} link` });
    return rows.length;
  }

  bumpLinkView(linkId) {
    this.db.prepare('UPDATE share_links SET view_count = view_count + 1 WHERE link_id = ?').run(linkId);
  }

  // ---------------------------------------------------------------- viewers
  getViewer(linkId, email) {
    return this.db.prepare('SELECT * FROM share_link_viewers WHERE link_id = ? AND email = ?').get(linkId, email) || null;
  }

  upsertViewer({ linkId, email, domain, state, verifyCode = null }) {
    const existing = this.getViewer(linkId, email);
    const ts = now();
    if (existing) {
      // Không bao giờ hạ cấp: đã verified hoặc blocked thì giữ nguyên.
      if (existing.state === 'verified' || existing.state === 'blocked') {
        if (verifyCode !== null) {
          this.db.prepare('UPDATE share_link_viewers SET verify_code = ? WHERE viewer_id = ?').run(verifyCode, existing.viewer_id);
        }
        return this.getViewer(linkId, email);
      }
      this.db.prepare('UPDATE share_link_viewers SET state = ?, verify_code = ? WHERE viewer_id = ?')
        .run(state, verifyCode, existing.viewer_id);
      return this.getViewer(linkId, email);
    }
    const viewerId = id('viw');
    this.db.prepare(
      `INSERT INTO share_link_viewers (viewer_id, link_id, email, domain, state, verify_code, first_seen_at)
       VALUES (?,?,?,?,?,?,?)`
    ).run(viewerId, linkId, email, domain, state, verifyCode, ts);
    return this.getViewer(linkId, email);
  }

  verifyViewer({ viewerId, code }) {
    const v = this.db.prepare('SELECT * FROM share_link_viewers WHERE viewer_id = ?').get(viewerId);
    if (!v) return { ok: false, reason: 'not_found' };
    if (v.state === 'verified') return { ok: true, viewer: v };
    if (v.state === 'blocked') return { ok: false, reason: 'blocked' };
    if (!v.verify_code || v.verify_code !== code) return { ok: false, reason: 'bad_code' };
    this.db.prepare('UPDATE share_link_viewers SET state = ?, verified_at = ?, verify_code = NULL WHERE viewer_id = ?')
      .run('verified', now(), viewerId);
    return { ok: true, viewer: this.db.prepare('SELECT * FROM share_link_viewers WHERE viewer_id = ?').get(viewerId) };
  }

  listViewers(linkId) {
    return this.db.prepare('SELECT * FROM share_link_viewers WHERE link_id = ? ORDER BY first_seen_at DESC').all(linkId);
  }

  setViewerState({ linkId, email, state, actor }) {
    const v = this.getViewer(linkId, email);
    if (!v) return null;
    this.db.prepare('UPDATE share_link_viewers SET state = ? WHERE viewer_id = ?').run(state, v.viewer_id);
    this.appendAudit({ actor, action: `viewer.${state}`, targetType: 'viewer', targetId: v.viewer_id, detail: email });
    return this.getViewer(linkId, email);
  }

  // ---------------------------------------------------------------- views
  createView({ linkId, documentId, fileId, viewerId, watermarkId, ipHash, uaHash, viewTokenHash }) {
    const viewId = id('vew');
    const ts = now();
    this.db.prepare(
      `INSERT INTO document_views (view_id, link_id, document_id, file_id, viewer_id, watermark_id, ip_hash, ua_hash, view_token_hash, started_at, last_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`
    ).run(viewId, linkId, documentId, fileId, viewerId, watermarkId, ipHash, uaHash, viewTokenHash, ts, ts);
    this.bumpLinkView(linkId);
    if (viewerId) {
      this.db.prepare('UPDATE share_link_viewers SET view_count = view_count + 1, last_seen_at = ? WHERE viewer_id = ?').run(ts, viewerId);
    }
    return this.db.prepare('SELECT * FROM document_views WHERE view_id = ?').get(viewId);
  }

  getViewByTokenHash(viewTokenHash) {
    return this.db.prepare('SELECT * FROM document_views WHERE view_token_hash = ?').get(viewTokenHash) || null;
  }

  heartbeat({ viewId, page, seconds, pageCount }) {
    const view = this.db.prepare('SELECT * FROM document_views WHERE view_id = ?').get(viewId);
    if (!view) return null;
    const ts = now();
    const p = Math.max(1, Math.min(Number(page) || 1, pageCount || 1));
    const s = Math.max(0, Math.min(Number(seconds) || 0, 3600));
    const existing = this.db.prepare('SELECT * FROM document_page_views WHERE view_id = ? AND page_no = ?').get(viewId, p);
    if (existing) {
      this.db.prepare('UPDATE document_page_views SET seconds = seconds + ?, last_at = ? WHERE view_id = ? AND page_no = ?')
        .run(s, ts, viewId, p);
    } else {
      this.db.prepare('INSERT INTO document_page_views (view_id, page_no, seconds, first_at, last_at) VALUES (?,?,?,?,?)')
        .run(viewId, p, s, ts, ts);
    }
    const pages = this.db.prepare('SELECT count(*) AS n FROM document_page_views WHERE view_id = ?').get(viewId).n;
    this.db.prepare(
      `UPDATE document_views SET last_at = ?, last_page = ?, pages_viewed = ?, seconds = seconds + ?,
        completed = CASE WHEN ? >= ? AND ? > 0 THEN 1 ELSE completed END WHERE view_id = ?`
    ).run(ts, p, pages, s, pages, Math.max(1, Math.ceil((pageCount || 1) * 0.9)), pageCount, viewId);
    return this.db.prepare('SELECT * FROM document_views WHERE view_id = ?').get(viewId);
  }

  traceWatermark(watermarkId) {
    return this.db.prepare(
      `SELECT v.*, l.mode, l.label, d.title AS document_title, d.studio_id,
              w.email, w.domain
         FROM document_views v
         JOIN share_links l ON l.link_id = v.link_id
         JOIN documents d ON d.document_id = v.document_id
         LEFT JOIN share_link_viewers w ON w.viewer_id = v.viewer_id
        WHERE v.watermark_id = ?`
    ).get(watermarkId) || null;
  }

  analytics(documentId) {
    const views = this.db.prepare('SELECT * FROM document_views WHERE document_id = ?').all(documentId);
    const totalSeconds = views.reduce((a, v) => a + v.seconds, 0);
    const pages = this.db.prepare(
      `SELECT p.page_no, sum(p.seconds) AS seconds, count(*) AS visits
         FROM document_page_views p JOIN document_views v ON v.view_id = p.view_id
        WHERE v.document_id = ? GROUP BY p.page_no ORDER BY p.page_no`
    ).all(documentId);
    const byLink = this.db.prepare(
      `SELECT l.link_id, l.label, l.mode, l.view_count, l.revoked_at,
              count(DISTINCT v.viewer_id) AS unique_viewers
         FROM share_links l LEFT JOIN document_views v ON v.link_id = l.link_id
        WHERE l.document_id = ? GROUP BY l.link_id ORDER BY l.created_at DESC`
    ).all(documentId);
    return {
      views: views.length,
      unique_viewers: new Set(views.map((v) => v.viewer_id).filter(Boolean)).size,
      completed: views.filter((v) => v.completed).length,
      avg_seconds: views.length ? Math.round(totalSeconds / views.length) : 0,
      total_seconds: totalSeconds,
      pages,
      by_link: byLink,
    };
  }
}
