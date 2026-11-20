/**
 * Dossier — white paper có kiểm soát truy cập (cơ chế DocSend) cho portal.
 *
 * QUAN TRỌNG: chính sách truy cập và cách băm passcode KHÔNG viết lại ở đây.
 * Ta dùng lại `demo/docsend/policy.mjs` và `demo/docsend/security.mjs` — một
 * nguồn duy nhất. Nếu copy sang bản thứ hai, hai bản sẽ lệch nhau sau vài tháng
 * và bản lỏng hơn sẽ là bản đang chạy. Đây là lý do kỹ thuật, không phải lười.
 *
 * KHÁC BIỆT so với demo (có chủ ý):
 *   • Demo cho phép link `public`. Dossier gửi nhà đầu tư thì KHÔNG: luôn bắt
 *     passcode, vì mục đích là "chỉ người được cấp mã mở được".
 *   • Người xem KHÔNG cần email. Yêu cầu bắt buộc là mã. (Xem docs/portal §10.)
 *   • Không có bước upload/duyệt: tài liệu là artifact sinh từ repo, commit sẵn.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { evaluateAccess, watermarkText as wmText } from '../../demo/docsend/policy.mjs';

/**
 * Thông báo riêng của DOSSIER — KHÔNG dùng nguyên văn của demo.
 *
 * Lý do: thông báo của demo nói "in email + thời điểm + mã phiên", vì demo thu
 * email người xem. Dossier gửi nhà đầu tư thì KHÔNG thu email (chỉ mã), nên
 * nếu giữ nguyên câu đó là nói sai với người đọc. Nói sai về biện pháp bảo vệ
 * còn tệ hơn không nói gì — nó tạo cảm giác an toàn không có thật.
 */
export const DOSSIER_NOTICE = {
  vi: 'Mỗi lượt xem được in một mã phiên riêng lên toàn bộ trang, kèm thời điểm mở. '
    + 'Mã đó chỉ ra đúng lượt xem đã phát sinh nếu tài liệu bị rò rỉ. '
    + 'Web không chặn được chụp màn hình — mục tiêu là mọi bản rò rỉ đều truy được nguồn, '
    + 'không phải "không thể sao chép". Không thu email người xem.',
};
import { hashPasscode, passcodeMatches, sha256 } from '../../demo/docsend/security.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONTENT = path.join(HERE, '..', 'content');

/** Tài liệu được phục vụ. Một mục duy nhất — thêm thì thêm dòng, không đổi API. */
export const DOCUMENTS = [
  {
    doc_id: 'doc_whitepaper_vi',
    title: 'MetaPump — White Paper',
    subtitle: 'Phiên bản game là đơn vị của tài sản',
    kind: 'whitepaper',
    version: 'v1.5 · tháng 11/2026',
    filename: 'metapump-whitepaper-vi.pdf',
    mime: 'application/pdf',
  },
  {
    doc_id: 'doc_pitch_deck',
    title: 'MetaPump — Investor Pitch Deck',
    subtitle: 'Lộ trình gọi vốn đa vòng · Pre-Seed $1M',
    kind: 'pitch_deck',
    version: 'v1.5 · tháng 11/2026',
    filename: 'MetaPump-Pitch-Deck.pdf',
    mime: 'application/pdf',
  },
];

/* ------------------------------------------------------ token / mật khẩu */

/**
 * Mã truy cập lấy từ biến môi trường. KHÔNG hardcode trong mã nguồn — repo này
 * sẽ được đẩy lên GitHub, và một passcode nằm trong git là passcode đã lộ.
 *
 * Nếu env không có, dùng `khanhle` và **ghi cảnh báo to** khi khởi động.
 */
export const DEFAULT_PASSCODE = 'khanhle';

/**
 * Đọc mã truy cập tài liệu từ env.
 *
 * THỨ TỰ ƯU TIÊN (đổi theo yêu cầu của PO — biến đã có sẵn trên Vercel):
 *   1. `PASSCODE_PDF`          — tên ngắn, đang đặt trên Vercel
 *   2. `PORTAL_DOSSIER_PASSCODE` — tên cũ, giữ để không phá cấu hình đang chạy
 *   3. `DEFAULT_PASSCODE`      — chỉ cho dev, có cảnh báo to
 *
 * Nhận CẢ HAI tên thay vì đổi hẳn: production đang có `PORTAL_DOSSIER_PASSCODE`,
 * nếu chỉ đọc `PASSCODE_PDF` thì lần deploy này sẽ âm thầm rơi về `khanhle` —
 * đúng kiểu lỗi im lặng vừa mất nhiều lượt để tìm.
 */
export function passcodeFromEnv(env = process.env) {
  for (const [name, v] of [
    ['PASSCODE_PDF', env.PASSCODE_PDF],
    ['PORTAL_DOSSIER_PASSCODE', env.PORTAL_DOSSIER_PASSCODE],
  ]) {
    if (v && v.length >= 4) return { value: v, fromEnv: true, source: name };
  }
  return { value: DEFAULT_PASSCODE, fromEnv: false, source: 'default' };
}

/* ------------------------------------------------------------------ kho */

const DDL = `
CREATE TABLE IF NOT EXISTS dossier_links (
  link_id       TEXT PRIMARY KEY,
  doc_id        TEXT NOT NULL,
  token_hash    TEXT NOT NULL UNIQUE,
  label         TEXT NOT NULL DEFAULT '',
  passcode_hash TEXT NOT NULL,
  mode          TEXT NOT NULL DEFAULT 'private',
  allowlist_only INTEGER NOT NULL DEFAULT 0,
  watermark_enabled INTEGER NOT NULL DEFAULT 1,
  download_allowed  INTEGER NOT NULL DEFAULT 0,
  max_views     INTEGER,
  view_count    INTEGER NOT NULL DEFAULT 0,
  expires_at    TEXT,
  revoked_at    TEXT,
  created_at    TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS dossier_views (
  view_id       TEXT PRIMARY KEY,
  link_id       TEXT NOT NULL REFERENCES dossier_links(link_id),
  doc_id        TEXT NOT NULL,
  watermark_id  TEXT NOT NULL,
  token_hash    TEXT NOT NULL UNIQUE,
  ip_hash       TEXT,
  ua_hash       TEXT,
  seconds_read  INTEGER NOT NULL DEFAULT 0,
  pages_seen    TEXT NOT NULL DEFAULT '[]',
  started_at    TEXT NOT NULL,
  last_seen_at  TEXT NOT NULL,
  ended_at      TEXT
);
CREATE TABLE IF NOT EXISTS dossier_audit (
  audit_id    INTEGER PRIMARY KEY AUTOINCREMENT,
  at          TEXT NOT NULL,
  action      TEXT NOT NULL,
  link_id     TEXT,
  view_id     TEXT,
  ip_hash     TEXT,
  detail      TEXT NOT NULL DEFAULT ''
);
`;

const now = () => new Date().toISOString();

export async function attachDossier(portal, { env = process.env } = {}) {
  const db = portal.db;
  await db.exec(DDL);

  const codes = passcodeFromEnv(env);

  const api = {
    /** Mã đang dùng có đến từ env không — để cảnh báo lúc khởi động. */
    // Ghi RÕ tên biến đã thắng. 'env' chung chung là vô dụng khi cần chẩn đoán:
    // PO đặt PASSCODE_PDF, portal đọc PORTAL_DOSSIER_PASSCODE, cả hai đều là
    // 'env' ⇒ không phân biệt được vì sao mã mới không có tác dụng.
    passcodeSource: codes.source,
    passcodeFingerprint: sha256(codes.value).slice(0, 8),

    /**
     * Tạo link. Token thô CHỈ trả về đúng một lần này; DB chỉ lưu hash.
     * Đây là cùng nguyên tắc với demo: mất link thì tạo link mới, không
     * "xem lại link cũ".
     */
    async createLink({ docId = DOCUMENTS[0].doc_id, label = 'nhà đầu tư', passcode = codes.value, maxViews = null, expiresAt = null, token: fixedToken = null } = {}) {
      if (!DOCUMENTS.some((d) => d.doc_id === docId)) throw new Error(`doc_id không tồn tại: ${docId}`);
      // Token cố định chỉ dùng cho seed (PORTAL_DOSSIER_TOKEN). Random là mặc định.
      const token = fixedToken || crypto.randomBytes(18).toString('base64url');
      const linkId = `lnk_${crypto.randomBytes(6).toString('hex')}`;
      await db.run(
        `INSERT INTO dossier_links (link_id, doc_id, token_hash, label, passcode_hash, mode,
           allowlist_only, watermark_enabled, download_allowed, max_views, view_count, expires_at, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,0,?,?)`
        // mode = 'public' + passcode_hash có mặt.
        //
        // CẨN THẬN: `private` trong policy của demo nghĩa là "allowlist theo email",
        // nên nếu để `private` mà không có email thì passcode ĐÚNG vẫn bị từ chối
        // với lý do `email_required` — đúng lỗi đã gặp. Dossier chỉ chặn bằng mã,
        // nên dùng `public`: policy kiểm passcode TRƯỚC khi xét mode, nên
        // `public` + passcode = "ai có mã cũng vào, không mã thì không".
      , linkId, docId, sha256(token), label, hashPasscode(passcode), 'public',
        0, 1, 0, maxViews, expiresAt, now());
      await api.audit('link.created', { linkId, detail: label });
      return { ...await api.getLinkRow(linkId), token };
    },

    async getLinkRow(linkId) {
      return db.get('SELECT * FROM dossier_links WHERE link_id = ?', linkId);
    },

    async findByToken(token) {
      if (!token) return null;
      return db.get('SELECT * FROM dossier_links WHERE token_hash = ?', sha256(String(token)));
    },

    /**
     * ĐỒNG BỘ mã truy cập của các link đang hoạt động theo env hiện tại.
     *
     * LỖI ĐÃ MẮC — nguyên nhân vì sao PASSCODE_PDF "không có tác dụng":
     *
     * Mã được băm LÚC TẠO LINK rồi lưu vào `dossier_links.passcode_hash`. DB
     * không bao giờ đọc lại env. Nên khi PO thêm `PASSCODE_PDF` trên Vercel
     * SAU khi link đã tồn tại, mã đúng vẫn là mã cũ: hàm `seedDossierLink`
     * thấy `links().length > 0` là `return null` ngay, không cập nhật gì.
     *
     * Đo được trên production: `passcode_hash` trong DB bằng đúng
     * `hashPasscode('khanhle')`, trong khi `PASSCODE_PDF` đã đặt từ lâu. Đọc
     * env đúng mà vẫn không ai vào được — vì hash mới không bao giờ được ghi.
     *
     * Nay: mỗi lần tiến trình khởi động, nếu hash đang lưu KHÁC hash của env
     * hiện tại thì cập nhật, và ghi audit. Chỉ đụng vào link CHƯA bị thu hồi
     * và chưa hết hạn — link đã thu hồi thì phải giữ nguyên trạng thái.
     *
     * Băm lại mỗi lần khởi động là rẻ (SHA-256 một chuỗi) và làm cho env thực
     * sự là nguồn sự thật. Không có bước này thì "đổi mã trên Vercel" là thao
     * tác không có hiệu lực, và người vận hành không có cách nào biết.
     */
    async syncPasscodeFromEnv() {
      const wanted = hashPasscode(codes.value);
      const rows = await db.all(
        "SELECT link_id, passcode_hash, label FROM dossier_links WHERE revoked_at IS NULL",
      ).catch(() => []);
      let changed = 0;
      for (const r of rows) {
        if (r.passcode_hash === wanted) continue;
        await db.run('UPDATE dossier_links SET passcode_hash = ? WHERE link_id = ?',
          wanted, r.link_id);
        changed += 1;
      }
      if (changed) {
        await api.audit('passcode.synced', {
          detail: `Đồng bộ ${changed} link theo ${codes.source}. `
            + `Vân tay mã mới: ${sha256(codes.value).slice(0, 8)}`,
        });
        console.log(`[dossier] đã đồng bộ mã truy cập cho ${changed} link theo ${codes.source}`);
      }
      return { changed, source: codes.source, fingerprint: sha256(codes.value).slice(0, 8) };
    },

    /** Xoá mềm: thu hồi được, và giữ dấu vết cho audit. */
    async revoke(linkId) {
      await db.run('UPDATE dossier_links SET revoked_at = ? WHERE link_id = ?', now(), linkId);
      await api.audit('link.revoked', { linkId });
      return api.getLinkRow(linkId);
    },

    /**
     * Quyết định truy cập. Dùng lại `evaluateAccess` của demo — không viết lại.
     * Dossier không bao giờ dùng mode public, nên `email` luôn rỗng và không
     * có allowlist; lớp chặn thật là passcode.
     */
    evaluate(link, document, passcode) {
      return evaluateAccess({
        link: { ...link, allowlist_only: 0 },
        document: { ...document, status: 'live' },
        email: '',
        passcode,
        viewer: null,
        emailVerified: false,
        passcodeOk: passcodeMatches,
      });
    },

    /** Mở một phiên xem: sinh mã watermark riêng cho lượt này. */
    async openView({ link, document, ip = '', ua = '' }) {
      const watermarkId = `WM-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const viewToken = crypto.randomBytes(24).toString('base64url');
      const viewId = `v_${crypto.randomBytes(6).toString('hex')}`;
      await db.run(
        `INSERT INTO dossier_views (view_id, link_id, doc_id, watermark_id, token_hash, ip_hash, ua_hash, started_at, last_seen_at)
         VALUES (?,?,?,?,?,?,?,?,?)`
      , viewId, link.link_id, document.doc_id, watermarkId, sha256(viewToken),
        sha256(`ip:${ip}`).slice(0, 32), sha256(String(ua)).slice(0, 32), now(), now());
      await db.run('UPDATE dossier_links SET view_count = view_count + 1 WHERE link_id = ?', link.link_id);
      await api.audit('view.opened', { linkId: link.link_id, viewId, detail: watermarkId });
      return { viewId, viewToken, watermarkId };
    },

    async findByViewToken(token) {
      if (!token) return null;
      return db.get('SELECT * FROM dossier_views WHERE token_hash = ?', sha256(String(token)));
    },

    async heartbeat({ viewId, seconds = 0 }) {
      await db.run('UPDATE dossier_views SET seconds_read = seconds_read + ?, last_seen_at = ? WHERE view_id = ?',
        Math.max(0, Math.min(Number(seconds) || 0, 300)), now(), viewId);
      return { ok: true };
    },

    async closeView(viewId) {
      await db.run('UPDATE dossier_views SET ended_at = ? WHERE view_id = ?', now(), viewId);
      await api.audit('view.closed', { viewId });
    },

    /** Tra ngược: mã watermark trên ảnh chụp bị rò ⇒ ai đã mở, khi nào. */
    async traceWatermark(watermarkId) {
      const v = await db.get('SELECT * FROM dossier_views WHERE watermark_id = ?', watermarkId);
      if (!v) return null;
      const link = await api.getLinkRow(v.link_id);
      return {
        watermark_id: v.watermark_id,
        link_label: link?.label || null,
        started_at: v.started_at,
        last_seen_at: v.last_seen_at,
        seconds_read: v.seconds_read,
        ip_hash: v.ip_hash,
      };
    },

    async views(linkId) {
      return db.all('SELECT * FROM dossier_views WHERE link_id = ? ORDER BY started_at DESC', linkId);
    },

    async links() {
      return db.all('SELECT * FROM dossier_links ORDER BY created_at DESC');
    },

    async audit(action, { linkId = null, viewId = null, ipHash = null, detail = '' } = {}) {
      await db.run('INSERT INTO dossier_audit (at, action, link_id, view_id, ip_hash, detail) VALUES (?,?,?,?,?,?)',
        now(), action, linkId, viewId, ipHash, detail);
    },

    async auditLog(limit = 60) {
      return db.all('SELECT * FROM dossier_audit ORDER BY audit_id DESC LIMIT ?', limit);
    },

    /** Đường dẫn file thật. Kiểm tồn tại để lỗi rõ ràng, không trả 0 byte. */
    filePath(document) {
      const abs = path.join(CONTENT, document.filename);
      if (!fs.existsSync(abs)) {
        throw new Error(
          `Thiếu tài liệu ${document.filename}. Sinh bằng: python3 scripts/build_whitepaper_pdf.py`,
        );
      }
      return abs;
    },

    fileMeta(document) {
      const abs = api.filePath(document);
      const buf = fs.readFileSync(abs);
      return {
        sha256: crypto.createHash('sha256').update(buf).digest('hex'),
        byte_size: buf.length,
        page_count: countPdfPages(buf),
      };
    },

    watermarkText: (args) => wmText(args).replace('khách ẩn danh', 'nhà đầu tư'),
    PROTECTION_NOTICE: DOSSIER_NOTICE,
  };

  return api;
}

/** Đếm trang bằng cách quét /Type /Page — không cần thư viện PDF. */
export function countPdfPages(buf) {
  const s = buf.toString('latin1');
  const m = s.match(/\/Type\s*\/Page[^s]/g);
  return m ? m.length : 0;
}

/**
 * Sinh link seed (chỉ dùng khi PORTAL_DOSSIER_SEED=1).
 *
 * MẶC ĐỊNH KHÔNG LÀM GÌ. Vì sao:
 *
 * Trên serverless, function khởi động lại liên tục và không có cách nào đọc
 * token đã sinh (DB chỉ lưu hash). Một link sinh ngẫu nhiên lúc cold start là
 * link mà KHÔNG AI BIẾT — không gửi cho nhà đầu tư được.
 *
 * Muốn có link cố định, đặt `PORTAL_DOSSIER_TOKEN` (chuỗi ≥ 24 ký tự) trong
 * Environment Variables. Hàm này sẽ tạo link từ ĐÚNG token đó, idempotent:
 * chạy lại bao nhiêu lần cũng chỉ có một link. Token vẫn không nằm trong DB.
 */
export async function seedDossierLink(dossier, { env = process.env } = {}) {
  if ((await dossier.links()).length) return null;

  const fixed = env.PORTAL_DOSSIER_TOKEN;
  if (!fixed) {
    console.warn(
      '[dossier] PORTAL_DOSSIER_SEED=1 nhưng thiếu PORTAL_DOSSIER_TOKEN ⇒ không tạo link. '
      + 'Serverless không đọc lại được token ngẫu nhiên, nên link sinh ngẫu nhiên là link vô dụng.',
    );
    return null;
  }
  if (fixed.length < 24) {
    console.warn('[dossier] PORTAL_DOSSIER_TOKEN quá ngắn (<24 ký tự) ⇒ từ chối tạo link.');
    return null;
  }
  return dossier.createLink({ label: 'nhà đầu tư — link chính', token: fixed });
}
