#!/usr/bin/env node
/**
 * MetaPump · Demo "Hồ sơ dự án" kiểu DocSend — máy chủ ZERO-DEPENDENCY.
 *
 * Chạy:   node demo/docsend/server.mjs
 * Mở:     http://localhost:8787
 * Test:   node --test demo/docsend/test/
 *
 * Cần Node ≥ 22.5 (dùng `node:sqlite` built-in). Không cài npm package nào.
 *
 * ĐÂY LÀ DEMO, KHÔNG PHẢI PRODUCTION. Những gì cố tình làm thiếu:
 * - Chưa có auth thật: `x-actor` + `x-role` do client khai. Production dùng SIWS (REQ-M0-001).
 * - Chưa quét virus file. Production: ClamAV ở worker riêng, không trong API process (STRIDE E-06).
 * - Chưa gửi email thật: mã xác thực nằm trong outbox đọc được ở /api/_dev/outbox.
 * - Chưa có job nền: hết hạn link được kiểm lúc truy cập, không phải lúc hết hạn.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import {
  sha256, randomToken, shortId, hashIp, hashPasscode, passcodeMatches,
  normalizeEmail, isValidEmail, domainOf, sanitizeFilename, countPdfPages, looksLikePdf,
  RateLimiter,
} from './security.mjs';
import { openStore } from './store.mjs';
import { evaluateAccess, REASON_MESSAGE, PROTECTION_NOTICE } from './policy.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(HERE, 'public');

export const MAX_UPLOAD_BYTES = 40 * 1024 * 1024;
export const ALLOWED_MIME = new Set(['application/pdf']);

/**
 * Bộ đếm rate limit — tạo MỚI cho mỗi server instance.
 * Nếu để ở phạm vi module, nhiều instance trong cùng process sẽ dùng chung bộ đếm
 * (đúng lỗi từng làm test sai). Production thật dùng Redis để đếm liên pod.
 */
function makeLimits() {
  return {
    view: new RateLimiter(30, 60_000),        // mở link / 1 phút / IP
    verify: new RateLimiter(30, 10 * 60_000), // xin mã + nhập mã
    upload: new RateLimiter(20, 60 * 60_000),
  };
}

/* ------------------------------------------------------------------ helpers */

class HttpError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(payload);
}

function readBody(req, limit = MAX_UPLOAD_BYTES + 65_536) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new HttpError(413, 'payload_too_large', 'Payload quá lớn')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson(req) {
  const raw = await readBody(req);
  if (!raw.length) return {};
  try { return JSON.parse(raw.toString('utf8')); }
  catch { throw new HttpError(400, 'invalid_json', 'Body không phải JSON hợp lệ'); }
}

function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function rateLimit(limiter, key) {
  const r = limiter.take(key);
  if (!r.ok) throw new HttpError(429, 'rate_limited', `Quá nhiều yêu cầu. Thử lại sau ${Math.ceil(r.retryAfterMs / 1000)}s.`);
}

/* ------------------------------------------------------------------- server */

export function createServer({ dbPath = ':memory:', uploadDir, seed = true } = {}) {
  const store = openStore({ dbPath, uploadDir });
  const outbox = [];
  const LIMITS = makeLimits(); // "email" giả: {to, subject, body, at}

  // Chỉ seed khi DB còn trống — nếu không, mỗi lần restart sẽ nhân bản dữ liệu mẫu.
  let seedInfo = null;
  if (seed && store.db.prepare('SELECT count(*) AS n FROM studios').get().n === 0) {
    seedInfo = seedDemo(store);
  }

  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:([a-zA-Z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    routes.push({ method, re, keys, handler });
  };

  /* ---------- static ---------- */
  route('GET', '/', (ctx) => serveStatic(ctx, 'index.html'));
  route('GET', '/v/:token', (ctx) => serveStatic(ctx, 'view.html'));
  route('GET', '/assets/:file', (ctx) => {
    const f = ctx.params.file;
    if (!/^[a-z0-9.-]+$/i.test(f)) throw new HttpError(404, 'not_found', 'Không tìm thấy');
    return serveStatic(ctx, f);
  });

  /* ---------- studio ---------- */
  route('POST', '/api/studios', async ({ req, res }) => {
    const b = await readJson(req);
    requireStr(b.slug, 'slug'); requireStr(b.display_name, 'display_name');
    const s = store.upsertStudio({ slug: b.slug, displayName: b.display_name });
    json(res, 201, s);
  });

  route('POST', '/api/studios/:sid/games', async ({ req, res, params }) => {
    const b = await readJson(req);
    requireStr(b.slug, 'slug'); requireStr(b.title, 'title');
    json(res, 201, store.upsertGame({ studioId: params.sid, slug: b.slug, title: b.title }));
  });

  route('POST', '/api/studios/:sid/documents', async ({ req, res, params, actor, role }) => {
    if (role !== 'studio' && role !== 'admin') throw new HttpError(403, 'forbidden', 'Cần quyền studio');
    if (role === 'studio' && actor !== params.sid) throw new HttpError(403, 'forbidden', 'Không phải studio của bạn');
    const b = await readJson(req);
    requireStr(b.kind, 'kind'); requireStr(b.title, 'title');
    if (!['whitepaper', 'tech_architecture', 'pitch_deck', 'security_review', 'traction_report'].includes(b.kind)) {
      throw new HttpError(400, 'invalid_kind', 'Loại tài liệu không hợp lệ');
    }
    const doc = store.createDocument({
      studioId: params.sid, gameId: b.game_id || null, kind: b.kind,
      title: b.title, summary: b.summary || '', actor,
    });
    json(res, 201, doc);
  });

  route('GET', '/api/studios/:sid/documents', ({ res, params, actor, role }) => {
    if (role === 'studio' && actor !== params.sid) throw new HttpError(403, 'forbidden', 'Không phải studio của bạn');
    const status = params._status;
    json(res, 200, { items: store.listDocuments({ studioId: params.sid, status }) });
  });

  route('GET', '/api/documents/:id', ({ res, params, actor, role }) => {
    const doc = store.getDocument(params.id);
    if (!doc) throw new HttpError(404, 'not_found', 'Không tìm thấy tài liệu');
    assertCanManage(doc, actor, role);
    json(res, 200, doc);
  });

  route('POST', '/api/documents/:id/file', async ({ req, res, params, actor, role }) => {
    const doc = store.getDocument(params.id);
    if (!doc) throw new HttpError(404, 'not_found', 'Không tìm thấy tài liệu');
    assertCanManage(doc, actor, role);
    rateLimit(LIMITS.upload, actor);

    const raw = await readBody(req);
    const b = JSON.parse(raw.length ? raw.toString('utf8') : '{}');
    if (!b.filename_base64 || !b.content_base64) throw new HttpError(400, 'missing_file', 'Thiếu filename_base64/content_base64');
    const filename = sanitizeFilename(Buffer.from(b.filename_base64, 'base64').toString('utf8'));
    const buffer = Buffer.from(b.content_base64, 'base64');
    if (!buffer.length) throw new HttpError(400, 'empty_file', 'File rỗng');
    if (buffer.length > MAX_UPLOAD_BYTES) throw new HttpError(413, 'file_too_large', `Tối đa ${MAX_UPLOAD_BYTES / 1024 / 1024}MB`);
    if (!looksLikePdf(buffer)) throw new HttpError(415, 'not_a_pdf', 'Chỉ nhận PDF (magic bytes %PDF-)');
    const mime = b.mime || 'application/pdf';
    if (!ALLOWED_MIME.has(mime)) throw new HttpError(415, 'unsupported_mime', 'Chỉ nhận application/pdf');

    const file = store.addFile({ documentId: params.id, filename, mime, buffer, pageCount: countPdfPages(buffer), actor });
    json(res, 201, { ...file, storage_key: undefined });
  });

  route('POST', '/api/documents/:id/submit', ({ res, params, actor, role }) => {
    const doc = store.getDocument(params.id);
    if (!doc) throw new HttpError(404, 'not_found', 'Không tìm thấy tài liệu');
    assertCanManage(doc, actor, role);
    if (!doc.current_file) throw new HttpError(409, 'missing_file', 'Phải upload file trước khi gửi duyệt');
    if (!['draft', 'rejected'].includes(doc.status)) throw new HttpError(409, 'invalid_state', `Không thể gửi duyệt từ trạng thái ${doc.status}`);
    json(res, 200, store.setDocumentStatus({ documentId: params.id, status: 'in_review', actor }));
  });

  /* ---------- moderation ---------- */
  route('GET', '/api/admin/moderation', ({ res, role }) => {
    if (role !== 'admin') throw new HttpError(403, 'forbidden', 'Chỉ moderator');
    json(res, 200, { items: store.listDocuments({ status: 'in_review' }) });
  });

  route('POST', '/api/documents/:id/decision', async ({ req, res, params, actor, role }) => {
    if (role !== 'admin') throw new HttpError(403, 'forbidden', 'Chỉ moderator');
    const b = await readJson(req);
    if (!['approve', 'reject'].includes(b.decision)) throw new HttpError(400, 'invalid_decision', 'decision phải là approve|reject');
    if (b.decision === 'reject' && !(b.reason || '').trim()) throw new HttpError(400, 'reason_required', 'Từ chối phải có lý do');
    const doc = store.getDocument(params.id);
    if (!doc) throw new HttpError(404, 'not_found', 'Không tìm thấy tài liệu');
    if (doc.status !== 'in_review') throw new HttpError(409, 'invalid_state', `Không ở trạng thái in_review (đang ${doc.status})`);

    if (b.decision === 'approve') {
      store.setDocumentStatus({ documentId: params.id, status: 'approved', actor });
      // Duyệt xong là publish luôn — ở production đây là 2 bước (approved → live theo lịch).
      const live = store.setDocumentStatus({ documentId: params.id, status: 'live', actor });
      return json(res, 200, live);
    }
    json(res, 200, store.setDocumentStatus({ documentId: params.id, status: 'rejected', actor, reason: b.reason }));
  });

  /* ---------- share links ---------- */
  route('POST', '/api/documents/:id/links', async ({ req, res, params, actor, role }) => {
    const doc = store.getDocument(params.id);
    if (!doc) throw new HttpError(404, 'not_found', 'Không tìm thấy tài liệu');
    assertCanManage(doc, actor, role);
    if (doc.status !== 'live') throw new HttpError(409, 'not_live', 'Chỉ tạo link cho tài liệu đã được duyệt');

    const b = await readJson(req);
    if (!['public', 'email', 'private'].includes(b.mode)) throw new HttpError(400, 'invalid_mode', 'mode phải là public|email|private');
    const expiresAt = b.expires_in_days ? new Date(Date.now() + Number(b.expires_in_days) * 86_400_000).toISOString() : null;
    const passcodeHash = b.passcode ? hashPasscode(String(b.passcode)) : null;
    const token = randomToken(32);

    const link = store.createLink({
      documentId: params.id, tokenHash: sha256(token), label: b.label || '',
      mode: b.mode, passcodeHash, expiresAt,
      maxViews: b.max_views ?? null,
      downloadAllowed: !!b.download_allowed,
      watermarkEnabled: b.watermark_enabled !== false,
      allowlistOnly: b.mode === 'private' || !!b.allowlist_only,
      actor,
    });
    if (Array.isArray(b.invite_emails)) {
      for (const raw of b.invite_emails) {
        const email = normalizeEmail(raw);
        if (!isValidEmail(email)) continue;
        store.upsertViewer({ linkId: link.link_id, email, domain: domainOf(email), state: 'pending_invite' });
      }
    }
    // Token gốc CHỈ trả về đúng một lần. DB chỉ giữ hash ⇒ không đọc lại được từ DB.
    json(res, 201, { ...link, token_hash: undefined, passcode_hash: undefined, url: `/v/${token}`, token });
  });

  route('GET', '/api/documents/:id/links', ({ res, params, actor, role }) => {
    const doc = store.getDocument(params.id);
    if (!doc) throw new HttpError(404, 'not_found', 'Không tìm thấy tài liệu');
    assertCanManage(doc, actor, role);
    json(res, 200, { items: store.listLinks(params.id).map((l) => ({ ...l, token_hash: undefined, passcode_hash: undefined })) });
  });

  route('POST', '/api/links/:id/revoke', ({ res, params, actor, role }) => {
    const link = store.getLink(params.id);
    if (!link) throw new HttpError(404, 'not_found', 'Không tìm thấy link');
    const doc = store.getDocument(link.document_id);
    assertCanManage(doc, actor, role);
    json(res, 200, store.revokeLink({ linkId: params.id, actor }));
  });

  route('POST', '/api/documents/:id/kill-switch', ({ res, params, actor, role }) => {
    const doc = store.getDocument(params.id);
    if (!doc) throw new HttpError(404, 'not_found', 'Không tìm thấy tài liệu');
    assertCanManage(doc, actor, role);
    const n = store.revokeAllLinks({ documentId: params.id, actor });
    json(res, 200, { revoked: n });
  });

  route('GET', '/api/links/:id/viewers', ({ res, params, actor, role }) => {
    const link = store.getLink(params.id);
    if (!link) throw new HttpError(404, 'not_found', 'Không tìm thấy link');
    assertCanManage(store.getDocument(link.document_id), actor, role);
    json(res, 200, { items: store.listViewers(params.id) });
  });

  route('POST', '/api/links/:id/viewers', async ({ req, res, params, actor, role }) => {
    const link = store.getLink(params.id);
    if (!link) throw new HttpError(404, 'not_found', 'Không tìm thấy link');
    assertCanManage(store.getDocument(link.document_id), actor, role);
    const b = await readJson(req);
    const email = normalizeEmail(b.email);
    if (!isValidEmail(email)) throw new HttpError(400, 'invalid_email', 'Email không hợp lệ');
    const viewer = store.upsertViewer({ linkId: params.id, email, domain: domainOf(email), state: 'pending_invite' });
    json(res, 201, viewer);
  });

  route('POST', '/api/links/:id/viewers/block', async ({ req, res, params, actor, role }) => {
    const link = store.getLink(params.id);
    if (!link) throw new HttpError(404, 'not_found', 'Không tìm thấy link');
    assertCanManage(store.getDocument(link.document_id), actor, role);
    const b = await readJson(req);
    const email = normalizeEmail(b.email);
    const v = store.setViewerState({ linkId: params.id, email, state: 'blocked', actor });
    if (!v) throw new HttpError(404, 'not_found', 'Email này chưa từng truy cập link');
    json(res, 200, v);
  });

  route('GET', '/api/documents/:id/analytics', ({ res, params, actor, role }) => {
    const doc = store.getDocument(params.id);
    if (!doc) throw new HttpError(404, 'not_found', 'Không tìm thấy tài liệu');
    assertCanManage(doc, actor, role);
    json(res, 200, store.analytics(params.id));
  });

  /* ---------- viewer: gate ---------- */
  route('GET', '/api/share/:token', ({ req, res, params }) => {
    rateLimit(LIMITS.view, clientIp(req));
    const link = store.findLinkByTokenHash(sha256(params.token));
    if (!link) throw new HttpError(404, 'not_found', REASON_MESSAGE.not_found);
    const doc = store.getDocument(link.document_id);

    // Không tiết lộ chi tiết: chỉ trả những gì người xem cần để vượt cổng.
    const gate = evaluateAccess({ link, document: doc, passcodeOk: () => true });
    const body = {
      requires: gate.ok ? [] : [gate.reason],
      mode: link.mode,
      document: doc && doc.status === 'live'
        ? { title: doc.title, kind: doc.kind, summary: doc.summary, page_count: doc.current_file?.page_count || 0 }
        : null,
      notice: PROTECTION_NOTICE.vi,
      watermark_enabled: !!link.watermark_enabled,
    };
    if (!gate.ok && !['passcode_required', 'email_required', 'email_unverified', 'not_invited'].includes(gate.reason)) {
      throw new HttpError(410, gate.reason, REASON_MESSAGE[gate.reason] || REASON_MESSAGE.not_found);
    }
    json(res, 200, body);
  });

  /**
   * Bước 1 của cổng email: xin mã. Luôn trả 200 (không tiết lộ email có trong
   * danh sách mời hay không) — chống dò danh sách nhà đầu tư.
   */
  route('POST', '/api/share/:token/verify', async ({ req, res, params }) => {
    const ip = clientIp(req);
    rateLimit(LIMITS.verify, ip);
    const link = store.findLinkByTokenHash(sha256(params.token));
    if (!link) throw new HttpError(404, 'not_found', REASON_MESSAGE.not_found);
    const doc = store.getDocument(link.document_id);

    const b = await readJson(req);
    const email = normalizeEmail(b.email || '');
    const needsEmail = link.mode !== 'public' || link.allowlist_only;
    if (needsEmail && !isValidEmail(email)) throw new HttpError(400, 'invalid_email', 'Email không hợp lệ');

    let viewer = null;
    if (needsEmail) {
      viewer = store.getViewer(link.link_id, email);
      // Link allowlist: người lạ KHÔNG được tự tạo dòng — nếu không, ai gõ email cũng thành "được mời".
      if (!viewer && link.allowlist_only) {
        return json(res, 200, {
          ok: false, reason: 'not_invited', message: REASON_MESSAGE.not_invited,
          mode: link.mode, code_sent: false,
        });
      }
      if (!viewer) {
        viewer = store.upsertViewer({
          linkId: link.link_id, email, domain: domainOf(email), state: 'pending_verification',
        });
      }
      if (viewer.state !== 'verified' && viewer.state !== 'blocked') {
        const code = String(crypto.randomInt(100000, 999999));
        store.db.prepare('UPDATE share_link_viewers SET verify_code = ? WHERE viewer_id = ?').run(code, viewer.viewer_id);
        outbox.push({
          to: email, subject: 'Mã xác thực để xem tài liệu',
          body: `Mã của bạn: ${code}. Hết hạn sau 10 phút.`,
          at: new Date().toISOString(), link_label: link.label,
        });
        viewer = store.getViewer(link.link_id, email);
      }
    }

    // Chỉ kiểm passcode ở đây; các điều kiện khác kiểm lại ở /open (không tin bước trước).
    const gate = evaluateAccess({
      link, document: doc, email, passcode: b.passcode, viewer,
      emailVerified: viewer ? viewer.state === 'verified' : false,
      passcodeOk: passcodeMatches,
    });
    json(res, 200, {
      ok: gate.ok, reason: gate.reason, message: REASON_MESSAGE[gate.reason],
      mode: link.mode,
      // Chỉ nói "đã gửi mã" khi thật sự có thể xem tiếp — tránh lộ allowlist.
      code_sent: !!(viewer && viewer.state !== 'blocked' && gate.reason !== 'not_invited'),
    });
  });

  /** Bước 2: nhập mã. Sai quá 10 lần / 10 phút / IP thì bị chặn (chống brute-force 6 số). */
  route('POST', '/api/share/:token/verify-code', async ({ req, res, params }) => {
    const ip = clientIp(req);
    rateLimit(LIMITS.verify, ip);
    const link = store.findLinkByTokenHash(sha256(params.token));
    if (!link) throw new HttpError(404, 'not_found', REASON_MESSAGE.not_found);
    const b = await readJson(req);
    const email = normalizeEmail(b.email || '');
    const viewer = store.getViewer(link.link_id, email);
    if (!viewer) throw new HttpError(403, 'not_invited', REASON_MESSAGE.not_invited);
    const r = store.verifyViewer({ viewerId: viewer.viewer_id, code: String(b.code || '') });
    if (!r.ok) {
      const status = r.reason === 'blocked' ? 403 : 400;
      return json(res, status, { ok: false, reason: r.reason, message: r.reason === 'bad_code' ? 'Mã không đúng.' : REASON_MESSAGE.blocked });
    }
    json(res, 200, { ok: true, email, state: r.viewer.state });
  });

  /* ---------- viewer: open a session ---------- */
  route('POST', '/api/share/:token/open', async ({ req, res, params }) => {
    const ip = clientIp(req);
    rateLimit(LIMITS.view, ip);
    const link = store.findLinkByTokenHash(sha256(params.token));
    if (!link) throw new HttpError(404, 'not_found', REASON_MESSAGE.not_found);
    const doc = store.getDocument(link.document_id);
    const b = await readJson(req);
    const email = normalizeEmail(b.email || '');
    const viewer = email ? store.getViewer(link.link_id, email) : null;

    const gate = evaluateAccess({
      link, document: doc, email, passcode: b.passcode, viewer,
      emailVerified: viewer ? viewer.state === 'verified' : false,
      passcodeOk: passcodeMatches,
    });
    if (!gate.ok) {
      const status = gate.reason === 'not_found' ? 404 : 403;
      return json(res, status, { ok: false, reason: gate.reason, message: REASON_MESSAGE[gate.reason] });
    }

    const file = doc.current_file;
    if (!file) throw new HttpError(409, 'missing_file', 'Tài liệu chưa có file');

    // Mỗi lượt xem có mã riêng — chính là thứ in lên watermark. Rò rỉ ⇒ truy được về lượt này.
    const watermarkId = `WM-${shortId(4)}-${shortId(4)}`;
    const viewToken = randomToken(24);
    const view = store.createView({
      linkId: link.link_id, documentId: doc.document_id, fileId: file.file_id,
      viewerId: viewer ? viewer.viewer_id : null,
      watermarkId, ipHash: hashIp(ip),
      uaHash: sha256(String(req.headers['user-agent'] || '')).slice(0, 32),
      viewTokenHash: sha256(viewToken),
    });

    json(res, 200, {
      ok: true,
      view_token: viewToken,
      watermark_id: watermarkId,
      watermark_text: `${email || 'khách ẩn danh'} · ${new Date().toISOString().replace('T', ' ').slice(0, 16)}Z · ${watermarkId}`,
      page_count: file.page_count,
      filename: file.filename,
      sha256: file.sha256,
      byte_size: file.byte_size,
      download_allowed: !!link.download_allowed,
      watermark_enabled: !!link.watermark_enabled,
      file_url: `/api/file/${viewToken}`,
      notice: PROTECTION_NOTICE.vi,
    });
  });

  /* ---------- viewer: the file itself ---------- */
  route('GET', '/api/file/:vtoken', ({ req, res, params }) => {
    const view = store.getViewByTokenHash(sha256(params.vtoken));
    if (!view) throw new HttpError(404, 'not_found', 'Phiên xem không hợp lệ');
    if (view.ended_at) throw new HttpError(410, 'view_ended', 'Phiên xem đã kết thúc');
    const file = store.db.prepare('SELECT * FROM document_files WHERE file_id = ?').get(view.file_id);
    if (!file) throw new HttpError(404, 'not_found', 'Không tìm thấy file');
    const abs = path.join(store.uploadDir, file.storage_key);
    if (!fs.existsSync(abs)) throw new HttpError(404, 'not_found', 'File không còn trên storage');
    const buf = fs.readFileSync(abs);

    res.writeHead(200, {
      'content-type': file.mime,
      'content-length': buf.length,
      // no-store: không để CDN/proxy/disk cache giữ bản sao.
      'cache-control': 'no-store, private, max-age=0',
      'content-disposition': `inline; filename="${sanitizeFilename(file.filename)}"`,
      'x-content-type-options': 'nosniff',
      // Chặn nhúng vào site khác.
      'x-frame-options': 'SAMEORIGIN',
      'content-security-policy': "default-src 'none'; frame-ancestors 'self'",
    });
    res.end(buf);
  });

  route('POST', '/api/file/:vtoken/heartbeat', async ({ req, res, params }) => {
    const view = store.getViewByTokenHash(sha256(params.vtoken));
    if (!view) throw new HttpError(404, 'not_found', 'Phiên xem không hợp lệ');
    const b = await readJson(req);
    const file = store.db.prepare('SELECT * FROM document_files WHERE file_id = ?').get(view.file_id);
    json(res, 200, store.heartbeat({ viewId: view.view_id, page: b.page, seconds: b.seconds, pageCount: file?.page_count }));
  });

  route('POST', '/api/file/:vtoken/close', ({ res, params }) => {
    const view = store.getViewByTokenHash(sha256(params.vtoken));
    if (!view) throw new HttpError(404, 'not_found', 'Phiên xem không hợp lệ');
    store.db.prepare('UPDATE document_views SET ended_at = ? WHERE view_id = ?').run(new Date().toISOString(), view.view_id);
    json(res, 200, { ok: true });
  });

  /* ---------- public profile ---------- */
  route('GET', '/api/public/games/:slug/profile', ({ res, params }) => {
    const game = store.db.prepare('SELECT * FROM games WHERE slug = ?').get(params.slug);
    if (!game) throw new HttpError(404, 'not_found', 'Không tìm thấy game');
    const studio = store.db.prepare('SELECT * FROM studios WHERE studio_id = ?').get(game.studio_id);
    const docs = store.listDocuments({ gameId: game.game_id, status: 'live' });
    json(res, 200, {
      game: { slug: game.slug, title: game.title },
      studio: studio ? { slug: studio.slug, display_name: studio.display_name } : null,
      // Chỉ tài liệu status=live, và không lộ link nào.
      documents: docs.map((d) => ({
        document_id: d.document_id, kind: d.kind, title: d.title, summary: d.summary,
        page_count: d.current_file?.page_count || 0, updated_at: d.updated_at,
        shareable: d.link_count > 0,
      })),
    });
  });

  /* ---------- internal (demo-only) ---------- */
  route('GET', '/api/_internal/trace/:watermarkId', ({ res, params, role }) => {
    if (role !== 'admin') throw new HttpError(403, 'forbidden', 'Chỉ admin');
    const r = store.traceWatermark(params.watermarkId);
    if (!r) throw new HttpError(404, 'not_found', 'Không tìm thấy mã watermark');
    store.appendAudit({ actor: 'admin', action: 'watermark.trace', targetType: 'view', targetId: r.view_id, detail: params.watermarkId });
    json(res, 200, r);
  });

  route('GET', '/api/_internal/audit', ({ res, role }) => {
    if (role !== 'admin') throw new HttpError(403, 'forbidden', 'Chỉ admin');
    json(res, 200, { items: store.auditTail(200), chain: store.verifyAuditChain() });
  });

  route('GET', '/api/_dev/outbox', ({ res }) => json(res, 200, { items: outbox.slice(-50).reverse() }));

  // Demo-only: cho UI biết studio/game/link mẫu để bấm thử ngay.
  route('GET', '/api/_dev/seed', ({ res }) => {
    const studios = store.db.prepare('SELECT * FROM studios').all().map((s) => ({ ...s, games: store.listGames(s.studio_id) }));
    json(res, 200, { studios, seed: seedInfo });
  });

  /* ------------------------------------------------------------ dispatch */

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/';
    const actor = String(req.headers['x-actor'] || '');
    const role = String(req.headers['x-role'] || '');

    // CSP nghiêm: mọi thứ từ cùng origin. Không CDN, không inline script.
    res.setHeader('content-security-policy',
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; " +
      "object-src 'self'; frame-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'");
    res.setHeader('referrer-policy', 'no-referrer');

    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = r.re.exec(pathname);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = m[i + 1]; });
      try {
        await r.handler({ req, res, params, url, actor, role });
      } catch (err) {
        if (res.headersSent) { res.end(); return; }
        if (err instanceof HttpError) return json(res, err.status, { error: err.code, message: err.message });
        // Không lộ stack ra ngoài (STRIDE I-06).
        console.error('[demo] lỗi không xử lý:', err);
        return json(res, 500, { error: 'internal_error', message: 'Lỗi hệ thống' });
      }
      return;
    }
    json(res, 404, { error: 'not_found', message: 'Không có route này' });
  });

  return { server, store, outbox, seedInfo };
}

/* -------------------------------------------------------------- utilities */

function serveStatic(ctx, file) {
  const abs = path.join(PUBLIC, file);
  if (!abs.startsWith(PUBLIC) || !fs.existsSync(abs)) throw new HttpError(404, 'not_found', 'Không tìm thấy');
  const ext = path.extname(abs);
  const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' }[ext] || 'application/octet-stream';
  const buf = fs.readFileSync(abs);
  ctx.res.writeHead(200, { 'content-type': type, 'content-length': buf.length, 'cache-control': 'no-store' });
  ctx.res.end(buf);
}

function requireStr(v, name) {
  if (typeof v !== 'string' || !v.trim()) throw new HttpError(400, 'missing_field', `Thiếu trường ${name}`);
}

function assertCanManage(doc, actor, role) {
  if (role === 'admin') return;
  if (role !== 'studio' || !doc || doc.studio_id !== actor) throw new HttpError(403, 'forbidden', 'Không có quyền với tài liệu này');
}

/* ------------------------------------------------------------------ seed */

/** Dữ liệu mẫu để mở lên là thấy ngay. Không phải nội dung thật của MetaPump. */
export function seedDemo(store) {
  const studio = store.upsertStudio({ slug: 'linh-games', displayName: 'Linh Games' });
  const game = store.upsertGame({ studioId: studio.studio_id, slug: 'neon-drift', title: 'Neon Drift' });

  const pdf = minimalPdf([
    'MetaPump — White paper cong nghe (ban demo)',
    'Trang 2: Van de thi truong',
    'Trang 3: Co che proof-of-play',
  ]);

  const doc = store.createDocument({
    studioId: studio.studio_id, gameId: game.game_id, kind: 'whitepaper',
    title: 'Neon Drift · White paper công nghệ',
    summary: 'Kiến trúc rollback-safe, netcode, và pipeline build cho bản 1.5.0.',
    actor: studio.studio_id,
  });
  store.addFile({
    documentId: doc.document_id, filename: 'neon-drift-whitepaper.pdf',
    mime: 'application/pdf', buffer: pdf, pageCount: countPdfPages(pdf), actor: studio.studio_id,
  });
  store.setDocumentStatus({ documentId: doc.document_id, status: 'in_review', actor: studio.studio_id });
  store.setDocumentStatus({ documentId: doc.document_id, status: 'approved', actor: 'admin' });
  store.setDocumentStatus({ documentId: doc.document_id, status: 'live', actor: 'admin' });

  // 3 link mẫu — mỗi mode một cái, in ra console để mở thử ngay.
  const mk = (mode, extra = {}) => {
    const token = randomToken(32);
    const link = store.createLink({
      documentId: doc.document_id, tokenHash: sha256(token), label: `demo-${mode}`,
      mode, passcodeHash: extra.passcode ? hashPasscode(extra.passcode) : null,
      expiresAt: null, maxViews: extra.maxViews ?? null,
      downloadAllowed: false, watermarkEnabled: true,
      allowlistOnly: mode === 'private', actor: studio.studio_id,
    });
    return { token, link };
  };
  const pub = mk('public');
  const em = mk('email');
  const priv = mk('private');
  store.upsertViewer({ linkId: priv.link.link_id, email: 'investor@fund.vc', domain: 'fund.vc', state: 'pending_invite' });

  return {
    studio, game, doc,
    links: {
      public: `/v/${pub.token}`,
      email: `/v/${em.token}`,
      private: `/v/${priv.token}`,
      private_invited_email: 'investor@fund.vc',
    },
  };
}

/**
 * Sinh PDF nhiều trang tối thiểu, đúng cấu trúc để trình duyệt mở được.
 * Không dùng thư viện ngoài — chỉ để demo có file thật mà test được.
 */
export function minimalPdf(lines) {
  const objs = [];               // 1-indexed object bodies
  const push = (body) => { objs.push(body); return objs.length; };

  const fontId = push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const contentIds = lines.map((line, i) => {
    const stream = [
      `BT /F1 18 Tf 56 760 Td (${escapePdf(line)}) Tj ET`,
      `BT /F1 11 Tf 56 720 Td (MetaPump demo - page ${i + 1} / ${lines.length}) Tj ET`,
    ].join('\n');
    return push(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`);
  });

  // Placeholder cho parent: điền sau khi biết số object của /Pages.
  const pageIds = contentIds.map((cId) => push(
    `<< /Type /Page /Parent @PAGES@ /MediaBox [0 0 595 842] ` +
    `/Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${cId} 0 R >>`
  ));
  const pagesId = push(`<< /Type /Pages /Kids [${pageIds.map((p) => `${p} 0 R`).join(' ')}] /Count ${pageIds.length} >>`);
  const catalogId = push(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let out = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out, 'latin1'));
    out += `${i + 1} 0 obj\n${body.replace('@PAGES@', `${pagesId} 0 R`)}\nendobj\n`;
  });
  const xrefPos = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

function escapePdf(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/* ------------------------------------------------------------------- main */

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const port = Number(process.env.PORT || 8787);
  const dbPath = process.env.DEMO_DB || path.join(HERE, 'data', 'demo.db');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  if (process.env.DEMO_FRESH === '1' && fs.existsSync(dbPath)) fs.rmSync(dbPath);

  const { server, seedInfo } = createServer({ dbPath, uploadDir: path.join(HERE, 'data', 'uploads') });
  server.listen(port, '0.0.0.0', () => {
    const base = `http://localhost:${port}`;
    console.log('');
    console.log('  MetaPump · demo "Ho so du an" (DocSend-style)');
    console.log(`  Studio console     ${base}/`);
    console.log(`  Admin duyet        ${base}/?role=admin`);
    console.log(`  Outbox (email gia) ${base}/api/_dev/outbox`);
    if (seedInfo) {
      console.log('');
      console.log('  Link mau (mo bang trinh duyet):');
      for (const [k, v] of Object.entries(seedInfo.links)) {
        if (!String(v).startsWith('/v/')) {
          console.log(`    ${k.padEnd(24)} ${v}`);
          continue;
        }
        console.log(`    ${k.padEnd(24)} ${base}${v}`);
      }
    } else {
      console.log('');
      console.log('  DB da co du lieu cu. Chay lai voi DEMO_FRESH=1 de tao lai link mau.');
    }
    console.log('');
  });
}
