#!/usr/bin/env node
/**
 * Game9K · Portal đóng góp mở (AI-Agile) — ZERO-DEPENDENCY server.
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
import { buildPokiBundle, BUNDLE_LAYOUT } from './lib/game-bundle.mjs';
import {
  describeBundle, buildZip, validateSubmission, canApproveSubmission,
  REASON_VI as HANDOFF_REASON_VI, STATUS_VI as HANDOFF_STATUS_VI, TARGET_ENV_VI,
} from './lib/game-handoff.mjs';
import { branchName, commitMessage, prTemplate, ghCommands, validateHandoff } from './lib/handoff.mjs';
import { makeGithub, githubMode, repoFromEnv } from './lib/github.mjs';
import { OPEN_QUESTIONS } from './lib/open-questions.generated.mjs';
import {
  buildReviewPacket, readReviewFindings, describeReviewPacket, PACKET_QUESTIONS,
  fetchReviewAnswers, OR_DEFAULT_MODEL,
} from './lib/review-packet.mjs';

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
import {
  describeSdk, frameFor, frameThresholds, PLAY_SDK_VERSION,
  MAX_MINUTES_PER_DAY, MAX_MINUTES_PER_RUN, XP_PER_MINUTE,
} from './lib/play-sdk.mjs';
import {
  describeXsolla, xsollaConfig, buildTokenRequest, buildPaystationUrl, catalogItem,
  verifyWebhook, nextOrderState, CATALOG, TOKEN_ENDPOINT,
} from './lib/xsolla.mjs';
import { openPortal } from './lib/store.mjs';
import { seed } from './lib/seed.mjs';
import { openDatabase } from './lib/sql.mjs';
import { attachDossier, DOCUMENTS, seedDossierLink, DEFAULT_PASSCODE } from './lib/dossier.mjs';
import {
  oauthConfig, authorizeUrl, exchangeCode, fetchViewer, checkOrgMembership,
  roleOnFirstLogin, validateCallback, REASON_VI, isValidState,
} from './lib/oauth.mjs';
import {
  googleConfig, authorizeUrl as googleAuthorizeUrl, exchangeCode as googleExchangeCode,
  fetchIdentity, validateIdToken, decideNewMember, normalizeEmail, codeChallenge,
} from './lib/google.mjs';
const DEFAULT_PASSCODE_HINT = DEFAULT_PASSCODE;
import { profileFor, describeSandbox, permissionsPolicy, ProfileError } from './lib/sandbox-profile.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/**
 * DANH MỤC GAME — nguồn sự thật DUY NHẤT phía server.
 *
 * `bundleFiles` là những tệp thực sự tạo nên một game ở phiên bản 1.0. Danh
 * sách này phải khớp với những gì playground nạp, nếu không studio sẽ nhận một
 * gói thiếu tệp và bản dựng lại của họ không chạy được — họ sẽ tưởng lỗi của mình.
 *
 * Chỉ `neon_drift` có engine thật. Năm game còn lại là khung: chúng KHÔNG có
 * nút tải, vì bàn giao một thư mục rỗng là lừa studio.
 */
// Opaque sandbox frames fetch modules with Origin: null. Only these public,
// credential-free scripts can be read across origins; do not open the API.
const FRAME_MODULES = new Set(['neon-drift.frame.mjs', 'neon-drift.mjs', 'neon-drift.render.mjs']);

export const GAME_CATALOG = [
  {
    id: 'neon_drift', name: 'Neon Drift', version: '1.0', playable: true,
    frameFile: 'neon-drift.html',
    bundleFiles: ['neon-drift.mjs', 'neon-drift.render.mjs'],
    mountName: 'mountNeonDrift', factoryName: 'createGame',
    // Hồ sơ sandbox — xem lib/sandbox-profile.mjs. Neon Drift có nhạc nền nên
    // xin `autoplay`; nó KHÔNG xin toàn màn hình vì game không có nút đó.
    // Thêm một dòng ở đây là thêm quyền cho một game của studio bên ngoài, nên
    // đây là chỗ phải đọc kỹ trong review.
    sandbox: ['scripts', 'autoplay'],
  },
  { id: 'bubble_tactics', name: 'Bubble Tactics', version: '2.1.0', playable: false, bundleFiles: [] },
  { id: 'paper_kingdom', name: 'Paper Kingdom', version: '0.9.4', playable: false, bundleFiles: [] },
  { id: 'rush_hour_9', name: 'Rush Hour 9', version: '3.0.1', playable: false, bundleFiles: [] },
  { id: 'tile_zen', name: 'Tile Zen', version: '1.2.3', playable: false, bundleFiles: [] },
  { id: 'mecha_brawl', name: 'Mecha Brawl', version: '0.4.0', playable: false, bundleFiles: [] },
];

/** Tên tệp an toàn: bỏ dấu, chỉ giữ [a-z0-9._-]. */
function slug(v) {
  return String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'x';
}

const PUBLIC = path.join(HERE, 'public');
// KHÔNG có `ROOT`: portal không đọc được `docs/` lúc chạy (`.vercelignore` không ship
// docs/), nên mọi dữ liệu từ tài liệu phải đến qua module đã sinh (ADR-0031).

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

/**
 * Khung kế tiếp còn cách bao nhiêu XP. Trả `null` khi đã ở khung cao nhất —
 * UI cần phân biệt "khung cuối" với "còn 0 XP nữa", nếu không sẽ hiện
 * "còn 0 phút nữa" mãi mãi.
 */
function nextFrameOf(xp) {
  const th = frameThresholds();
  const next = th.find((t) => t.xp > xp);
  if (!next) return null;
  return { frame: next.frame, xp_needed: next.xp - xp };
}

/* ------------------------------------------------------------------ server */

export async function createPortalServer({
  dbPath = ':memory:', database = null, doSeed = true, env = process.env, fetchImpl = fetch,
} = {}) {
  // Backend: `database` bơm sẵn (test Postgres), hoặc mở theo env.
  // Trên Vercel chỉ có Postgres — openDatabase() ném lỗi nếu thiếu DATABASE_URL,
  // thay vì lặng lẽ dùng SQLite trong /tmp rồi mất dữ liệu.
  const db = database || await openDatabase({ env: { ...env, PORTAL_DB: env.PORTAL_DB || dbPath } });
  const portal = await openPortal({ database: db });
  const github = makeGithub({ env, fetchImpl });

  // NẠP DỮ LIỆU BAN ĐẦU — phải KHÔNG BAO GIỜ im lặng.
  //
  // LỖI ĐÃ MẮC: seed chạy trong `createPortalServer` nhưng nếu nó ném lỗi thì
  // chỉ có một dòng console.error, và production cứ thế chạy với DB rỗng ⇒
  // portal sập ở client với "Cannot read properties of undefined". Người vận
  // hành không có manh mối nào.
  //
  // Nay: nếu chưa có thành viên mà seed không chạy được, GHI RÕ ra log VÀ trả
  // về cờ `seedError` để mọi request đều nói được lý do thật.
  let seedError = null;
  const rawCount = (await portal.db.get('SELECT count(*) AS n FROM members')).n;
  // ÉP SỐ TƯỜNG MINH. `pg` trả bigint dưới dạng CHUỖI; PGlite trả số. Nếu so
  // sánh thẳng `=== 0`, bản chạy trên Supabase sẽ coi "0" khác 0 ⇒ bỏ qua seed
  // mà KHÔNG báo gì. Number() ở đây là hàng rào thứ hai sau setTypeParser.
  const memberCount = Number(rawCount);
  if (!Number.isFinite(memberCount)) {
    throw new Error(`count(*) trả về giá trị không phải số: ${JSON.stringify(rawCount)}`);
  }
  if (memberCount === 0) {
    if (doSeed) {
      try {
        const t0 = Date.now();
        await seed(portal);
        const after = (await portal.db.get('SELECT count(*) AS n FROM members')).n;
        console.log(`[seed] đã nạp ${after} thành viên trong ${Date.now() - t0}ms`);
      } catch (err) {
        seedError = err.message;
        console.error('[seed] NẠP DỮ LIỆU BAN ĐẦU THẤT BẠI:', err.message);
        console.error('[seed] Portal sẽ chạy nhưng chưa có thành viên. Nguyên nhân thường gặp: '
          + 'schema chưa được tạo trên DB đích, hoặc DB chỉ đọc.');
      }
    } else {
      seedError = 'doSeed=false (chế độ test)';
    }
  }

  const dossier = await attachDossier(portal, { env });

  // Rate limit cho cổng passcode: chống dò mã. Bộ đếm nằm TRONG createPortalServer
  // (không ở phạm vi module) — đúng bài học từ demo: đặt ngoài thì các instance
  // trong test ăn quota của nhau.
  const attempts = new Map();
  const MAX_ATTEMPTS = 8;
  const WINDOW_MS = 10 * 60 * 1000;
  /**
   * Chống DÒ mã. Chỉ đếm lần SAI — đây là bẫy đã mắc.
   *
   * Bản cũ tăng bộ đếm ở MỌI lần thử, kể cả lần mở THÀNH CÔNG. Hệ quả: một
   * nhà đầu tư mở tài liệu 9 lần trong 10 phút (bình thường) sẽ bị chặn 429 dù
   * chưa từng nhập sai. Đo trên production: lượt mở #1 đúng, lượt #2 SAI mã,
   * lượt #3 đúng — nhưng bộ đếm đã là 3, và nếu tiếp tục thì người dùng đúng
   * cũng bị khoá. Chống dò mã phải đếm lần sai, không phải lần thành công.
   */
  /**
   * Bộ đếm dò mã dùng CHUNG giữa các instance — dựa vào DB, không dựa vào
   * bộ nhớ tiến trình.
   *
   * VÌ SAO PHẢI ĐỔI: trên Vercel, mỗi request có thể vào một instance khác
   * nhau, nên bộ đếm trong bộ nhớ (Map) bị chia rải: 8 lần sai có thể rơi vào
   * 8 instance khác nhau và KHÔNG BAO GIỜ chạm ngưỡng. Ngược lại, một instance
   * ấm lại giữ bộ đếm cũ của người khác. Kết quả đo được trên production:
   * người dùng nhập ĐÚNG mã vẫn bị 403 vì bộ đếm của instance đó đã đầy.
   *
   * Nay khoá là `throttle:<hash>` trong bảng `sessions`-không-dùng… không:
   * dùng bảng riêng `passcode_attempts` (tạo tự động, IF NOT EXISTS).
   * Thời gian hết hạn do DB quyết định ⇒ mọi instance thấy CÙNG một con số.
   */
  const ensureAttemptsTable = async () => {
    // `reset_at` là MILI-GIÂY ⇒ BIGINT. `INTEGER` (int4) chỉ tới 2.1 tỷ và
    // mili-giây hiện tại là 1.79 nghìn tỷ, nên để INTEGER là mọi lần ghi bộ đếm
    // đều ném "out of range" — nghĩa là rate limit âm thầm không hoạt động.
    await portal.db.run(`CREATE TABLE IF NOT EXISTS passcode_attempts (
      key TEXT PRIMARY KEY, n INTEGER NOT NULL, reset_at BIGINT NOT NULL
    )`);
  };
  let attemptsTableReady = null;
  const ensureOnce = () => {
    if (!attemptsTableReady) attemptsTableReady = ensureAttemptsTable().catch((e) => { attemptsTableReady = null; throw e; });
    return attemptsTableReady;
  };

  async function assertNotThrottled(key) {
    const t = Date.now();
    try {
      await ensureOnce();
      const rec = await portal.db.get('SELECT n, reset_at FROM passcode_attempts WHERE key = ?', key);
      if (!rec || t > Number(rec.reset_at)) return;
      if (Number(rec.n) >= MAX_ATTEMPTS) {
        const mins = Math.max(1, Math.ceil((Number(rec.reset_at) - t) / 60000));
        throw new HttpError(429, 'too_many_attempts',
          `Sai quá ${MAX_ATTEMPTS} lần. Thử lại sau ${mins} phút.`);
      }
    } catch (err) {
      // Nếu chính bảng đếm không dùng được, ĐỪNG chặn người dùng thật vì lỗi
      // hạ tầng. Ghi log để biết, rồi cho qua — cổng mã vẫn còn đó.
      if (err instanceof HttpError) throw err;
      console.error('[throttle] không đọc được bộ đếm, cho qua:', err.message);
    }
  }

  async function recordFailure(key) {
    const t = Date.now();
    try {
      await ensureOnce();
      const rec = await portal.db.get('SELECT n, reset_at FROM passcode_attempts WHERE key = ?', key);
      if (!rec || t > Number(rec.reset_at)) {
        await portal.db.run(
          'INSERT INTO passcode_attempts (key, n, reset_at) VALUES (?,?,?) '
          + 'ON CONFLICT(key) DO UPDATE SET n = 1, reset_at = excluded.reset_at',
          key, 1, t + WINDOW_MS);
        return;
      }
      await portal.db.run('UPDATE passcode_attempts SET n = n + 1 WHERE key = ?', key);
    } catch (err) {
      console.error('[throttle] không ghi được bộ đếm:', err.message);
    }
  }

  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:([a-zA-Z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    routes.push({ method, re, keys, handler });
  };

  /** Lấy actor từ session cookie hoặc header `x-session` (demo). */
  const actorOf = async (req) => {
    const token = cookie(req, 'mp_session') || req.headers['x-session'];
    return await portal.sessionActor(token);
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
  // Người dùng đã được gửi nhầm địa chỉ `/portal`; giữ nó hoạt động (KHÔNG
  // redirect) để link cũ vẫn dùng được. Cùng một trang chủ, một route thứ hai.
  route('GET', '/portal', (ctx) => serve(ctx, 'index.html'));

  /* ------------------------------- bảng việc ----------------------------- */
  //
  // Màn hình RIÊNG, không phải tab thứ tám của portal. Lý do: người đọc nó là
  // nhà đầu tư muốn thấy "còn gì chưa xong" trong một lần mở; portal có 7 tab
  // và mỗi tab trả lời một câu khác. Nhét bảng việc vào đó là bắt họ bấm.
  //
  // `/tasks` chứ không phải `/portal/tasks`: `vercel.json` đã rewrite
  // `/portal/:path*` ⇒ `/api/portal`, và `api/portal.mjs` bóc tiền tố
  // `/api/portal` rồi mới đưa vào bộ định tuyến này. Một đường dẫn hai tầng sẽ
  // phải bóc hai lần — đã có tiền lệ sai ở đúng chỗ này (xem chú thích trong
  // `api/portal.mjs` về lỗi rewrite đầu tiên).
  //
  // Trang KHÔNG tự gọi API: dữ liệu là module tĩnh `work-items.generated.mjs`,
  // sinh lúc build từ `docs/08-adr`. Bảng việc là lớp ĐỌC, không phải nguồn sự
  // thật thứ hai (ADR-0044).
  route('GET', '/tasks', (ctx) => serve(ctx, 'tasks.html'));

  /* --------------------------- câu hỏi còn mở ---------------------------- */
  //
  // Đọc bảng §11 của PRD và trả về dạng máy đọc được. Đây là bản API của
  // `scripts/open_questions.mjs`, dùng CÙNG một module lõi (`scripts/lib/belief.mjs`)
  // nên portal và CLI không thể nói khác nhau.
  //
  // CHỈ ĐỌC. Không route nào ở đây ghi câu trả lời vào PRD. Lý do: bảng §11 là
  // nơi PO quyết, không phải nơi một cú bấm chuột quyết. Xem ADR-0030 §2.
  route('GET', '/api/open-questions', async ({ res }) => {
    // Dữ liệu đến từ `portal/lib/open-questions.generated.mjs`, KHÔNG đọc docs/.
    // Vì sao: Vercel không upload docs/ (.vercelignore) ⇒ đọc trực tiếp sẽ 503 ở
    // production. Tệp sinh chỉ chứa 11 mục §11, không phải toàn văn PRD.
    // Đồng bộ: `node scripts/gen_portal_data.mjs` (có --check trong CI).
    // `clarifications` đã được sinh sẵn trong module — server KHÔNG import gì từ
    // `scripts/`. `vercel.json` chỉ ship `portal/`, nên import chéo sang `scripts/`
    // là `ERR_MODULE_NOT_FOUND` ở production và chết CẢ function, không riêng route này.
    json(res, 200, OPEN_QUESTIONS);
  });

  // Trình duyệt luôn tự hỏi /favicon.ico. Không trả thì console đỏ một dòng 404
  // và người xem tưởng trang hỏng. Trả 204 (không có icon) là hợp lệ và im lặng.
  route('GET', '/favicon.ico', ({ res }) => {
    res.writeHead(204, { 'cache-control': 'public, max-age=86400' });
    res.end();
  });
  // Chỉ phục vụ tên tệp phẳng trong public/, danh sách trắng theo đúng các tệp
  // đang có. Không dùng `/:file` chung vì sẽ nuốt cả `/portal`.
  for (const f of ['app.css', 'app.js', 'hero.css', 'dossier.css', 'dossier.js', 'tasks.css', 'tasks.js']) {
    route('GET', `/${f}`, (ctx) => serve(ctx, f));
  }
  route('GET', '/assets/:file', (ctx) => {
    if (!/^[a-z0-9._-]+$/i.test(ctx.params.file)) throw new HttpError(404, 'not_found', 'Không tìm thấy');
    return serve(ctx, ctx.params.file);
  });
  // thư mục con (games/*.mjs) — vẫn chỉ nhận tên file an toàn, không nhận `..`
  route('GET', '/assets/games/:file', (ctx) => {
    if (!/^[a-z0-9._-]+$/i.test(ctx.params.file)) throw new HttpError(404, 'not_found', 'Không tìm thấy');
    // LỖI ĐÃ MẮC, chỉ hiện trên production: `vercel.json` từng bật
    // `cleanUrls: true`, tức Vercel 308-redirect MỌI đường `.html` sang bản
    // không đuôi. Iframe trỏ `/assets/games/dino-race.html` ⇒ Vercel đổi thành
    // `/assets/games/dino-race` ⇒ rơi vào chính route này ⇒ 404 ⇒ khung game
    // hiện "Không tìm thấy". Local không redirect nên mọi cổng local xanh.
    // Đã bỏ `cleanUrls`. Dòng dưới chỉ để đường không đuôi vẫn phục vụ được nếu
    // ai đó bật lại hoặc gõ tay — không phải đường chính.
    const name = ctx.params.file.includes('.') ? ctx.params.file : `${ctx.params.file}.html`;
    if (FRAME_MODULES.has(name)) ctx.res.setHeader('access-control-allow-origin', '*');
    return serve(ctx, path.join('games', name));
  });

  /* --------------------------- bàn giao studio --------------------------- */
  //
  // VÒNG ĐỜI: portal ban hành gói 1.0 → studio tải về → studio nộp 2.0 →
  // Portal Admin duyệt → 2.0 lên Staging 1.
  //
  // Điểm quan trọng: ba route GHI đều kiểm quyền ở TẦNG HÀM qua `can()`, không
  // ẩn nút trên giao diện. Gọi thẳng API cũng bị chặn.

  /** Nội dung gói bàn giao của một game — đọc từ đĩa, tính sha mỗi lần. */
  const buildGameBundle = (gameId) => {
    const g = GAME_CATALOG.find((x) => x.id === gameId);
    if (!g) throw new HttpError(404, 'not_found', 'Không có game này.');
    return g.mountName ? buildPokiGameBundle(g) : buildSourceBundle(g);
  };

  /**
   * Gói CHUẨN CỔNG GAME (Poki): index.html + game.js + assets/ + manifest.json.
   *
   * Đây là bản studio cần nhận, vì bản nộp lại của họ phải chạy được ở nơi
   * khác chứ không chỉ trong portal này. `bundleIntoOneFile` ghép hai module
   * nguồn thành một game.js tự chứa — nếu ghép không được (nguồn có import),
   * nó NÉM LỖI thay vì lặng lẽ tạo gói hỏng.
   */
  const buildPokiGameBundle = (g) => {
    const modules = g.bundleFiles.map((f) => ({
      path: f, content: fs.readFileSync(path.join(PUBLIC, 'games', f), 'utf8'),
    }));
    let built;
    try {
      built = buildPokiBundle({
        game: g, version: g.version, modules,
        mountName: g.mountName, factoryName: g.factoryName,
      });
    } catch (err) {
      console.error('[bundle]', err.message);
      throw new HttpError(500, 'bundle_failed', `Không đóng gói được ${g.name}: ${err.message}`);
    }
    // Cấu trúc sai thì TỪ CHỐI phát hành. Gửi một gói ta biết là sai chuẩn còn
    // tệ hơn không gửi: studio sẽ build trên nền hỏng rồi bị từ chối ở cổng.
    if (built.violations.length) {
      console.error('[bundle] vi phạm cấu trúc:', built.violations);
      throw new HttpError(500, 'bundle_invalid',
        `Gói ${g.name} vi phạm cấu trúc chuẩn: ${built.violations[0].detail}`);
    }
    // Băm sau khi đã có đủ tệp, rồi GHI sha vào manifest để studio đối chiếu.
    const described = describeBundle({ game: g, version: g.version, files: built.files });
    const manifest = { ...built.manifest, sha256: described.sha256 };
    const files = built.files.map((f) => (f.path === BUNDLE_LAYOUT.manifest
      ? { path: f.path, content: JSON.stringify(manifest, null, 2) + '\n' }
      : f));
    return { ...describeBundle({ game: g, version: g.version, files }), files, manifest };
  };

  /** Gói nguồn thô — dùng cho game chưa đóng gói theo chuẩn cổng. */
  const buildSourceBundle = (g) => {
    // Game khung KHÔNG có engine ⇒ không có gì để bàn giao. Trả ZIP rỗng sẽ
    // khiến studio tải về một thư mục trống rồi tưởng mình làm hỏng bước nào.
    // Từ chối kèm lý do rõ ràng là hành vi đúng.
    if (!g.bundleFiles.length) {
      throw new HttpError(409, 'no_source',
        `${g.name} mới là khung, chưa có source để bàn giao. `
        + 'Chỉ game đã có engine mới tải được gói.');
    }
    const files = [];
    for (const f of g.bundleFiles) {
      const abs = path.join(PUBLIC, 'games', f);
      if (!fs.existsSync(abs)) throw new HttpError(500, 'bundle_incomplete', `Thiếu tệp nguồn: ${f}`);
      files.push({ path: `game/${f}`, content: fs.readFileSync(abs) });
    }
    files.push({
      path: 'manifest.json',
      content: JSON.stringify({
        game: g.id, name: g.name, version: g.version,
        handed_off_to: 'studio', target_env: 'staging1',
        note: 'Nộp lại bản mới kèm base_sha256 = sha256 trong tệp SHA256.txt',
      }, null, 2),
    });
    const bundle = describeBundle({ game: g, version: g.version, files });
    // Thêm chính sha vào gói để studio đối chiếu được sau khi giải nén. Tệp này
    // KHÔNG tham gia tính sha (nếu không sẽ tự quy chiếu).
    return bundle;
  };

/** 1. Tải gói source — chỉ người đã đăng nhập (dev/PO) mới tải được. */
  route('GET', '/api/games/:id/source', auth(async (ctx) => {
    const b = buildGameBundle(ctx.params.id);
    // Tên tệp nói rõ đây là gói chuẩn cổng game, để studio không nhầm với bản
    // nguồn thô cũ. Khai báo TRƯỚC khối dùng nó — lần đầu tôi để sau và nhận
    // "Cannot access 'kind' before initialization" (const không hoisted).
    const kind = GAME_CATALOG.find((x) => x.id === b.game_id)?.mountName ? 'poki' : 'source';
    const zip = buildZip([
      ...b.files,
      {
        path: 'SHA256.txt',
        /**
         * Băm TỪNG TỆP + băm nội dung gói, định dạng `sha256sum` chuẩn.
         *
         * Lần đầu tôi ghi mỗi dòng trỏ tới tên tệp .zip — vô dụng sau khi giải
         * nén: studio không còn tệp .zip nào để `sha256sum -c`. Băm từng tệp
         * thì kiểm được ngay trong thư mục đã giải nén, bằng một lệnh, không
         * cần tin vào lời khai của ai:
         *
         *     cd <thư mục đã giải nén> && sha256sum -c SHA256.txt
         */
        content: b.files
          .map((f) => `${crypto.createHash('sha256').update(f.content).digest('hex')}  ${f.path}`)
          .join('\n')
          + `\n# sha256 của toàn gói (manifest.json): ${b.sha256}\n`,
      },
    ]);
    // Ghi lại lần bàn giao để có `base_sha256` cho lần nộp sau.
    await portal.recordHandoff({
      gameId: b.game_id, gameName: b.game_name, version: b.version,
      sha256: b.sha256, files: b.files.length, bytes: b.bytes, manifest: b.manifest,
    });
    const name = `${slug(b.game_id)}-v${slug(b.version)}-${kind}.zip`;
    ctx.res.writeHead(200, {
      'content-type': 'application/zip',
      'content-length': zip.length,
      'content-disposition': `attachment; filename="${name}"`,
      'cache-control': 'no-store',
    });
    ctx.res.end(zip);
  }));

  /**
   * TRANG CHƠI RIÊNG — `/play/:game`.
   *
   * Vì sao tách khỏi tab Playground thay vì nhúng thẳng vào portal (quyết định
   * của PO, 2026-11-18): đây là mô hình của mọi cổng game thật. Trang host có
   * ĐÚNG ba việc — dựng iframe game, bắt tay nonce, đếm phút chơi — và không
   * dính gì tới bảng issue, cổng chất lượng hay tài liệu nhà đầu tư.
   *
   * Tách ra cũng có nghĩa: một lỗi trong SDK không thể làm trắng cả portal.
   */
  route('GET', '/play/:game', (ctx) => {
    const g = GAME_CATALOG.find((x) => x.id === ctx.params.game);
    if (!g || !g.playable || !g.frameFile) {
      throw new HttpError(404, 'no_such_game',
        'Chưa có game này ở dạng chơi được. /play chỉ nhận game đã có engine.');
    }
    // JSON phải được escape khi nhét vào HTML: một `</script>` trong chuỗi là
    // cách thoát thẻ kinh điển. `JSON.stringify` KHÔNG escape `<`.
    // Hồ sơ sandbox của RIÊNG game này. Không khai báo ⇒ mức tối thiểu.
    // Hồ sơ hỏng phải nổ thành 500 kèm lý do — không được lặng lẽ hạ xuống
    // "không có quyền": game sẽ chạy thiếu thứ nó cần và người ta đi tìm lỗi ở
    // chỗ khác.
    let profile;
    try {
      profile = profileFor(g);
    } catch (err) {
      if (err instanceof ProfileError) {
        console.error(`[play] hồ sơ sandbox của "${g.id}" hỏng:`, err.message);
        throw new HttpError(500, 'bad_sandbox_profile',
          `Hồ sơ sandbox của game "${g.id}" không hợp lệ: ${err.message}`);
      }
      throw err;
    }
    const bootJson = JSON.stringify({
      gameId: g.id,
      name: g.name,
      src: `/assets/games/${g.frameFile}`,
      thresholds: frameThresholds(),
      sdkVersion: PLAY_SDK_VERSION,
      // Cho chính trang chơi biết nó KHÔNG có gì — để in ra, không phải đoán.
      sandboxDenied: profile.denied,
    }).replace(/</g, '\u003c').replace(/>/g, '\u003e');
    return serve(ctx, 'play.html', {
      BOOT: bootJson,
      // Chỉ token cố định do `profileFor` sinh, không phải chuỗi người dùng.
      SANDBOX: escapeAttr(profile.sandbox),
      ALLOW: escapeAttr(profile.allow),
    });
  });

  // Trang chơi KHÔNG có route tĩnh riêng ở gốc. Ba tệp của nó được phục vụ qua
  // `/assets/:file` như mọi tệp khác — vì trên Vercel chỉ `/assets/:path*` được
  // rewrite vào function. Đặt ở `/play.js` thì production 404 dù local 200.

  /* ==================== PLAY SDK + XSOLLA SANDBOX (ADR-0033) ====================
   *
   * Ba nhóm route: SDK công khai (trang /play), nhịp tim phút chơi, và đường
   * thanh toán SANDBOX của Xsolla.
   *
   * BẤT BIẾN 1 — SDK này fail-open. Nếu máy chủ lỗi, game vẫn phải chơi được.
   * Client không được chờ `await` một route nào trước khi vẽ khung hình đầu.
   *
   * BẤT BIẾN 2 — phút chơi do MÁY CHỦ đếm lại từ delta client gửi, áp trần ở
   * đây. Client chỉ giữ con số để hiển thị.
   *
   * BẤT BIẾN 3 — không route nào được trả API key/merchant id ra ngoài. Có test
   * quét toàn bộ thân response để chắc chắn.
   */

  /** Mô tả SDK: công khai, để trang /play và test đọc cùng một nguồn. */
  route('GET', '/api/play/sdk', ({ res }) => json(res, 200, {
    ...describeSdk(),
    // Nhãn đích danh: đây là SDK của Game9K, KHÔNG phải SDK của Poki.
    id: 'game9k-play-sdk',
    games: GAME_CATALOG.filter((g) => g.playable).map((g) => ({ id: g.id, name: g.name })),
    telemetry: {
      // Nói thẳng: nhịp tim 5 s chỉ để đếm phút. Telemetry 30 s có chữ ký của
      // REQ-M3-003 CHƯA làm — và nếu im lặng, người đọc tài liệu sẽ tưởng có.
      status: 'partial',
      what: 'nhịp tim 5 giây để đếm phút chơi; KHÔNG có batch 30 s có chữ ký session key',
      requirement: 'REQ-M3-003',
    },
    // Ranh giới giữa portal và game, nói bằng máy đọc được. Game nào nhận gì thì
    // `sandbox` trong GAME_CATALOG quyết định; ở đây chỉ công bố luật chung.
    sandbox: describeSandbox(),
  }));

  /**
   * Mở phiên chơi.
   *
   * `gameId` phải nằm trong GAME_CATALOG và `playable` — nếu không, ghi phiên
   * cho một game không tồn tại sẽ làm bảng thống kê có dòng ma.
   *
   * Người chưa đăng nhập vẫn mở được (guest-first, ADR-0004): khi đó đếm theo
   * `anonId` và KHÔNG cộng phút đã xác thực.
   */
  route('POST', '/api/play/session', async ({ req, res, actor }) => {
    const body = await readJson(req);
    const game = GAME_CATALOG.find((g) => g.id === String(body.gameId || ''));
    if (!game || !game.playable) {
      throw new HttpError(409, 'not_playable',
        'Chỉ game có engine mới mở được phiên chơi. Game khung không có gì để đo.');
    }
    const sessionId = String(body.sessionId || '').trim();
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(sessionId)) {
      throw new HttpError(400, 'bad_session_id', 'sessionId phải là 8–64 ký tự [A-Za-z0-9_-].');
    }
    const anonId = String(body.anonId || '').trim();
    const row = await portal.openPlaySession({
      sessionId,
      memberId: actor?.id || null,
      anonId: actor ? null : (/^[A-Za-z0-9_-]{8,64}$/.test(anonId) ? anonId : null),
      gameId: game.id,
    });
    return json(res, 200, {
      session_id: row.session_id,
      // `verified: false` cho khách vì phút của họ không gắn được với một người.
      verified: !!actor,
      why: actor ? null : 'chưa đăng nhập — phút chơi vẫn hiện nhưng không tính là đã xác thực',
      max_minutes_per_day: MAX_MINUTES_PER_DAY,
      max_minutes_per_run: MAX_MINUTES_PER_RUN,
      xp_per_minute: XP_PER_MINUTE,
    });
  });

  /**
   * Nhịp tim: cộng ms HOẠT ĐỘNG của 5 giây vừa qua.
   *
   * Nhận DELTA, không nhận tổng. Đây là điểm khác biệt quyết định: với tổng,
   * client tự khai "tôi đã chơi 10 tiếng" và máy chủ không có cách nào biết.
   */
  route('POST', '/api/play/heartbeat', async ({ req, res }) => {
    const body = await readJson(req);
    const sessionId = String(body.sessionId || '').trim();
    if (!sessionId) throw new HttpError(400, 'bad_session_id', 'Thiếu sessionId.');
    const r = await portal.addPlayMs({
      sessionId,
      deltaMs: body.deltaMs,
      maxMinutesPerDay: MAX_MINUTES_PER_DAY,
    });
    const total = await portal.totalMinutesFor((await portal.playSession(sessionId))?.member_id);
    return json(res, 200, {
      ...r,
      total_minutes: total,
      xp: total * XP_PER_MINUTE,
      frame: frameFor(total * XP_PER_MINUTE),
      next_frame: nextFrameOf(total * XP_PER_MINUTE),
    });
  });

  /** Đóng phiên — không bắt buộc; tab bị đóng thì phiên tự hết hạn theo `last_seen_at`. */
  route('POST', '/api/play/close', async ({ req, res }) => {
    const body = await readJson(req);
    const sessionId = String(body.sessionId || '').trim();
    if (!sessionId) throw new HttpError(400, 'bad_session_id', 'Thiếu sessionId.');
    const row = await portal.closePlaySession(sessionId);
    return json(res, 200, { closed: !!row?.closed_at, minutes: Number(row?.minutes || 0) });
  });

  /** Tổng phút của người đang đăng nhập. Khách nhận số 0 kèm lý do. */
  route('GET', '/api/play/me', async ({ res, actor }) => {
    if (!actor) {
      return json(res, 200, {
        verified: false, total_minutes: 0, xp: 0, frame: 1,
        why: 'chưa đăng nhập — không có gì ràng buộc phút chơi với một người',
        thresholds: frameThresholds(),
      });
    }
    const total = await portal.totalMinutesFor(actor.id);
    return json(res, 200, {
      verified: true,
      total_minutes: total,
      xp: total * XP_PER_MINUTE,
      frame: frameFor(total * XP_PER_MINUTE),
      today_minutes: await portal.minutesToday(actor.id),
      max_minutes_per_day: MAX_MINUTES_PER_DAY,
      thresholds: frameThresholds(),
    });
  });

  /**
   * TRẠNG THÁI XSOLLA — công khai, và trả về `enabled:false` khi chưa cấu hình.
   *
   * Tuyệt đối không trả `merchantId`/`apiKey`: chỉ `enabled`, `env`, `reason`.
   */
  route('GET', '/api/play/xsolla', ({ res }) => json(res, 200, {
    ...describeXsolla(env),
    // Danh mục hiện để xem giá; KHÔNG có nghĩa là mua được.
    catalog: CATALOG.map((c) => ({ sku: c.sku, name: c.name, amount: c.amount, currency: c.currency })),
    blocker: 'REQ-M5-009 (Must): giai đoạn 1 không cho mua bằng thẻ/fiat.',
  }));

  /**
   * Tạo token Pay Station — CHỈ SANDBOX.
   *
   * Ba lần từ chối rõ ràng, mỗi lần một lý do khác nhau:
   *   503 — thiếu cấu hình (nói đúng thiếu gì)
   *   403 — XSOLLA_ENV không phải sandbox (đây là hàng rào REQ-M5-009)
   *   401 — chưa đăng nhập (không có user.id thì không có đơn)
   *
   * Có cấu hình ĐẦY ĐỦ thì mới gọi Xsolla thật; không có thì vẫn trả một token
   * GIẢ kèm `simulated:true`, để đường UI kiểm được mà không cần credential.
   * Đây là điều kiện để test chạy trong CI không cần bí mật.
   */
  route('POST', '/api/play/xsolla/token', auth(async ({ req, res, actor }) => {
    const body = await readJson(req);
    const item = catalogItem(String(body.sku || ''));
    if (!item) throw new HttpError(404, 'unknown_sku', 'SKU không có trong danh mục.');
    const cfg = xsollaConfig(env);
    if (cfg.reason === 'live_not_allowed') {
      throw new HttpError(403, 'fiat_blocked',
        'Giai đoạn 1 không cho mua bằng thẻ/fiat (REQ-M5-009). Chỉ sandbox.');
    }

    const orderId = `ord_${crypto.randomBytes(8).toString('hex')}`;
    const payload = buildTokenRequest({
      user: { id: actor.id, email: actor.email },
      purchase: { sku: item.sku, amount: item.amount, currency: item.currency },
      sandbox: true,
    });

    if (!cfg.enabled) {
      // KHÔNG gọi Xsolla. Vẫn tạo đơn ở trạng thái `created` để UI đi hết đường,
      // và nói thẳng là mô phỏng — bán được một đơn giả mà im lặng còn tệ hơn.
      await portal.createOrder({
        orderId, memberId: actor.id, sku: item.sku,
        amountCents: Math.round(item.amount * 100), currency: item.currency,
        token: null, sandbox: true,
      });
      return json(res, 200, {
        order_id: orderId, simulated: true, reason: cfg.reason,
        message: `${cfg.message} Đơn này KHÔNG được gửi sang Xsolla; không có giao dịch nào.`,
        pay_url: null,
      });
    }

    // ---- Đường thật (vẫn sandbox) ----
    const url = TOKEN_ENDPOINT.replace('{merchant_id}', encodeURIComponent(cfg.merchantId));
    let token = null;
    let upstream = 0;
    try {
      const r = await fetchImpl(url, {
        method: 'POST',
        headers: {
          // Basic: `merchant_id:api_key` theo tài liệu Pay Station. Không log
          // header này ở bất cứ đâu — xem `assertNoSecretInUrl` và README.
          authorization: 'Basic ' + Buffer.from(`${cfg.merchantId}:${cfg.apiKey}`).toString('base64'),
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });
      upstream = r.status;
      const j = await r.json().catch(() => ({}));
      token = j?.token || null;
      if (!r.ok || !token) {
        throw new HttpError(502, 'xsolla_token_failed',
          `Xsolla trả HTTP ${r.status}. Không có token ⇒ không mở payment UI.`);
      }
    } catch (err) {
      if (err instanceof HttpError) throw err;
      throw new HttpError(502, 'xsolla_unreachable',
        `Không gọi được Xsolla (${err.message}). Đơn chưa được tạo.`);
    }

    await portal.createOrder({
      orderId, memberId: actor.id, sku: item.sku,
      amountCents: Math.round(item.amount * 100), currency: item.currency,
      token: null, sandbox: true,   // KHÔNG lưu token: nó là bearer của đơn.
    });
    return json(res, 200, {
      order_id: orderId, simulated: false, sandbox: true, upstream,
      pay_url: buildPaystationUrl(token),
    });
  }));

  /**
   * WEBHOOK XSOLLA — nguồn DUY NHẤT được đổi trạng thái đơn.
   *
   * Phải đọc THÂN THÔ để kiểm chữ ký: parse rồi stringify lại là hash khác, và
   * mọi webhook hợp lệ bị từ chối. `readBody` trả Buffer đúng vì lý do này.
   *
   * Chưa có `XSOLLA_PROJECT_SECRET` ⇒ trả 501, KHÔNG trả 200: trả 200 cho một
   * webhook không kiểm được chữ ký là dạy Xsolla rằng mọi thứ đều ổn.
   */
  route('POST', '/api/play/xsolla/webhook', async ({ req, res }) => {
    const raw = await readBody(req);
    const sig = req.headers.authorization || '';
    const check = verifyWebhook({
      rawBody: raw, signature: sig, secret: env.XSOLLA_PROJECT_SECRET,
    });
    if (!check.ok) {
      return json(res, check.status, { error: check.reason, message: 'Webhook bị từ chối.' });
    }
    let payload;
    try { payload = JSON.parse(raw.toString('utf8')); } catch { payload = {}; }
    // `order_id` nằm trong `custom_parameters` — đó là cách duy nhất nối một
    // webhook về đơn của TA; Xsolla không biết id nội bộ của mình.
    const orderId = String(payload?.custom_parameters?.order_id || payload?.order_id || '');
    const incoming = String(payload?.payment?.status || payload?.status || '').toLowerCase();
    const order = orderId ? await portal.order(orderId) : null;
    if (!order) {
      return json(res, 404, { error: 'order_not_found', message: 'Không có đơn này.' });
    }
    const step = nextOrderState(order.state, incoming);
    if (!step.changed) {
      // Không đổi trạng thái là OK: Xsolla gửi lại webhook là chuyện bình thường.
      return json(res, 200, { ok: true, state: step.state, changed: false, reason: step.reason });
    }
    await portal.setOrderState({ orderId, state: step.state, grant: step.grant });
    return json(res, 200, {
      ok: true, state: step.state, changed: true,
      // `granted` nói rõ vật phẩm có được cấp hay không, và luôn đúng MỘT lần.
      granted: step.grant,
      sandbox: !!order.sandbox,
    });
  });

  /** 2. Xem trạng thái bàn giao của một game (không tải gì). */
  route('GET', '/api/games/:id/handoff', async (ctx) => {
    const gameId = ctx.params.id;
    const g = GAME_CATALOG.find((x) => x.id === gameId);
    if (!g) throw new HttpError(404, 'not_found', 'Không có game này.');
    const [latest, current, list] = await Promise.all([
      portal.latestIssuedHandoff(gameId),
      portal.currentVersion(gameId),
      portal.listHandoffs(gameId),
    ]);
    json(ctx.res, 200, {
      game: { id: g.id, name: g.name, version: g.version },
      current_version: current || g.version,
      latest_issued: latest,
      history: list.slice(0, 20),
      target_env: 'staging1',
      target_env_vi: TARGET_ENV_VI.staging1,
    });
  });

  /** 3. Studio nộp bản mới. */
  route('POST', '/api/games/:id/submissions', auth(async (ctx) => {
    const gameId = ctx.params.id;
    const g = GAME_CATALOG.find((x) => x.id === gameId);
    if (!g) throw new HttpError(404, 'not_found', 'Không có game này.');

    const b = await readJson(ctx.req);
    const base = await portal.latestIssuedHandoff(gameId);
    const current = (await portal.currentVersion(gameId)) || g.version;

    const verdict = validateSubmission({
      manifest: b.manifest,
      baseSha256: base?.sha256 || null,
      currentVersion: current,
      targetEnv: b.target_env || 'staging1',
      submittedSha256: b.sha256 || null,
    });
    if (!verdict.ok) {
      throw new HttpError(400, `bad_submission:${verdict.reason}`,
        HANDOFF_REASON_VI[verdict.reason] || 'Bản nộp không hợp lệ.');
    }

    const sub = await portal.createSubmission({
      gameId, gameName: g.name, version: verdict.version,
      sha256: b.sha256 || null, baseSha256: base.sha256,
      files: Number(b.file_count) || 0, bytes: Number(b.bytes) || 0,
      manifest: verdict.manifest, targetEnv: b.target_env || 'staging1',
      submittedBy: ctx.actor.id,
    });
    json(ctx.res, 201, { submission: sub, status_vi: HANDOFF_STATUS_VI.in_review });
  }));

  /** 4. Hàng chờ duyệt — chỉ người có quyền duyệt. */
  route('GET', '/api/submissions/pending', requirePerm('release.publish', async (ctx) => {
    json(ctx.res, 200, { items: await portal.pendingSubmissions() });
  }));

  /**
   * 5. Duyệt hoặc từ chối.
   *
   * `canApproveSubmission` tái dùng `can()` — không định nghĩa lại luật. Hai
   * luật riêng của bàn giao (không tự duyệt bản mình nộp, AI không duyệt) nằm
   * trong hàm thuần đó và có test riêng.
   */
  route('POST', '/api/submissions/:id/decide', auth(async (ctx) => {
    const b = await readJson(ctx.req);
    const decision = String(b.decision || '');
    if (!['approved', 'rejected'].includes(decision)) {
      throw new HttpError(400, 'bad_decision', 'Quyết định phải là "approved" hoặc "rejected".');
    }
    const sub = await portal.getHandoff(ctx.params.id);
    const check = canApproveSubmission({ actor: ctx.actor, submission: sub, can });
    if (!check.ok) {
      throw new HttpError(403, `denied:${check.reason}`,
        HANDOFF_REASON_VI[check.reason] || check.message || 'Không có quyền duyệt.');
    }
    const decided = await portal.decideHandoff({
      handoffId: sub.id, decision, decidedBy: ctx.actor.id,
    });
    json(ctx.res, 200, {
      submission: decided,
      status_vi: HANDOFF_STATUS_VI[decided.status],
      // Nói rõ hệ quả để người duyệt biết mình vừa làm gì.
      note: decision === 'approved'
        ? `Đã duyệt. Phiên bản ${decided.version} trở thành bản hiện tại của Staging 1.`
        : `Đã từ chối. Phiên bản vẫn là bản cũ; studio cần nộp lại.`,
    });
  }));

  /**
   * 6. ĐỌC bản nộp — gợi ý cho người duyệt. **Không ghi gì vào DB.**
   *
   * Route này tồn tại vì ADR-0038 §3: `validateSubmission` chỉ kiểm so khớp và
   * bất biến, không kiểm nội dung có mâu thuẫn không. PO đọc thủ công, và đó là
   * chỗ trôi.
   *
   * BỐN THỨ ĐƯỢC GIỮ, và mỗi thứ có test riêng:
   *
   *   1. **Không ghi DB.** Không `decideHandoff`, không `createSubmission`, không
   *      UPDATE nào. Gọi route này 100 lần thì bản nộp vẫn `in_review`.
   *   2. **Không tự chạy khi thiếu key.** Trả `configured: false` kèm mô tả phạm
   *      vi, KHÔNG ném 500 và KHÔNG đoán.
   *   3. **Chỉ người có quyền duyệt mới gọi được.** Người duyệt là đối tượng duy
   *      nhất mà gợi ý này phục vụ; studio gọi cũng không được gì.
   *   4. **Đầu ra không có trường nào mang nghĩa quyết định** — `mayQuyet: false`
   *      là hằng số trong `review-packet.mjs`, không phải tham số.
   */
  route('GET', '/api/submissions/:id/review', requirePerm('release.publish', async (ctx) => {
    const sub = await portal.getHandoff(ctx.params.id);
    if (!sub || sub.kind !== 'submission') {
      throw new HttpError(404, 'not_found', 'Không có bản nộp này.');
    }

    // Chỉ đọc manifest đã lưu, không đụng trạng thái.
    let manifest = {};
    try { manifest = JSON.parse(sub.manifest || '{}'); } catch { manifest = {}; }

    const packet = buildReviewPacket({
      manifest,
      // Studio viết gì trong `changelog` của manifest thì gửi đúng thứ đó —
      // không thêm, không bớt, không diễn giải.
      changelog: manifest.changelog || '',
      // KHÔNG có nội dung tệp trong bảng: `game_handoffs` chỉ lưu manifest,
      // số tệp và số byte. Nghĩa là route này *không thể* gửi mã nguồn dù
      // muốn — ranh giới của ADR-0038 §3.3 được DB thi hành, không phải lời hứa.
      changedFiles: Array.isArray(manifest.files) ? manifest.files : [],
      baseSha256: sub.baseSha256 || null,
      submittedSha256: sub.sha256 || null,
    });

    const apiKey = env.OPENROUTER_API_KEY;
    if (!apiKey) {
      // Thiếu key KHÔNG phải lỗi hệ thống. Nói rõ phạm vi và để người dùng quyết
      // có đọc thủ công hay không.
      return json(ctx.res, 200, {
        configured: false,
        packet: { chars: packet.chars, truncated: packet.truncated, sent: packet.sent, not_sent: packet.not_sent },
        spec: describeReviewPacket(),
        note: 'Chưa cấu hình OPENROUTER_API_KEY. Bản nộp vẫn đọc được thủ công; '
          + 'không có gì bị chặn và không có gì được duyệt tự động.',
      });
    }

    // Transport nằm TRONG `portal/`. Bản đầu tôi import
    // `../scripts/lib/decisions-openrouter.mjs` — `bundle.test.mjs` B-01 đỏ ngay:
    // `vercel.json` chỉ ship `{portal/**,…}`, nên import đó chạy được trên máy
    // nhưng 500 trên production. Test đó tồn tại đúng vì lần này.
    const out = await fetchReviewAnswers({
      state: packet.state,
      questions: PACKET_QUESTIONS,
      model: env.OPENROUTER_MODEL || OR_DEFAULT_MODEL,
      apiKey,
      fetchImpl,
    });

    if (!out.ok) {
      return json(ctx.res, 502, {
        configured: true,
        error: 'openrouter_failed',
        errors: out.errors,
        // Gợi ý hỏng KHÔNG được chặn việc duyệt — người duyệt đọc thủ công.
        note: 'Không đọc được gợi ý. Việc duyệt không bị ảnh hưởng: bản nộp vẫn ở trạng thái chờ.',
        submission_status: sub.status,
      });
    }

    json(ctx.res, 200, {
      configured: true,
      // HAI trường mang nghĩa, và cả hai chỉ để đọc.
      ...readReviewFindings(out.answers),
      usage: out.usage,
      model: out.model,
      provider: out.provider,
      packet: {
        chars: packet.chars, truncated: packet.truncated,
        content_bearing_files_not_sent: packet.content_bearing_files_not_sent,
        sent: packet.sent, not_sent: packet.not_sent,
      },
      // Nhắc lại trạng thái THẬT của bản nộp, để không ai đọc gợi ý thành kết quả.
      submission_status: sub.status,
      status_vi: HANDOFF_STATUS_VI[sub.status],
    });
  }));

  /* ------------------------------ OAuth GitHub ------------------------------ */
  const oauth = oauthConfig(env);
  oauth.status = () => ({ enabled: oauth.enabled, missing: oauth.missing, org: oauth.org });
  // state dùng một lần, gắn với trình duyệt qua cookie HttpOnly. Bộ nhớ trong
  // tiến trình là đủ cho một instance; nhiều instance thì cần Redis — đã ghi
  // trong docs/portal §11.
  //
  // STATE LƯU TRONG DB, KHÔNG TRONG Map — đây là lỗi đã mắc ở luồng GitHub.
  //
  // Trên Vercel, request `/auth/google` và request `/auth/google/callback` là
  // hai lần gọi độc lập. Chúng thường KHÔNG vào cùng một instance, và instance
  // vừa xử lý request đầu có thể đã bị thu hồi. `Map` trong bộ nhớ khi đó rỗng
  // ⇒ cookie state hợp lệ nhưng tra không thấy ⇒ người dùng thật bị báo
  // "State không khớp (có thể bị tấn công CSRF)". Đúng cái cớ tệ nhất để từ
  // chối một người dùng hợp lệ.
  //
  // Nay state nằm trong bảng `oauth_states`, DB quyết định hết hạn. Vẫn dùng
  // MỘT LẦN: xoá ngay khi đọc, trước cả khi đổi mã.
  const STATE_TTL_MS = 10 * 60 * 1000;

  let stateTableReady = null;
  const ensureStateTable = () => {
    if (!stateTableReady) {
      // BIGINT, KHÔNG phải INTEGER — lỗi đã mắc.
      //
      // `INTEGER` của Postgres là int4, tối đa 2 147 483 647. Mili-giây hiện tại
      // là ~1 795 094 410 110, vượt xa ngưỡng ⇒ mọi INSERT ném
      // "value ... is out of range for type integer" và người dùng thật không
      // đăng nhập được. SQLite thì không phân biệt nên test local vẫn xanh.
      // Cùng họ với lỗi bigint lúc trước: kiểu số phải kiểm trên Postgres.
      stateTableReady = portal.db.exec(`CREATE TABLE IF NOT EXISTS oauth_states (
        state TEXT PRIMARY KEY, provider TEXT NOT NULL, created_at BIGINT NOT NULL
      )`).catch((e) => { stateTableReady = null; throw e; });
    }
    return stateTableReady;
  };

  async function issueState(provider) {
    await ensureStateTable();
    const state = crypto.randomBytes(24).toString('base64url');
    const t = Date.now();
    await portal.db.run('INSERT INTO oauth_states (state, provider, created_at) VALUES (?,?,?)',
      state, provider, t);
    // Dọn state cũ để bảng không phình.
    await portal.db.run('DELETE FROM oauth_states WHERE created_at < ?', t - STATE_TTL_MS);
    return state;
  }

  /** Đọc VÀ xoá — dùng một lần, kể cả khi bước sau thất bại. */
  async function consumeState(state, provider) {
    if (!state) return false;
    await ensureStateTable();
    const row = await portal.db.get(
      'SELECT created_at FROM oauth_states WHERE state = ? AND provider = ?', state, provider);
    if (!row) return false;
    await portal.db.run('DELETE FROM oauth_states WHERE state = ?', state);
    return Date.now() - Number(row.created_at) <= STATE_TTL_MS;
  }

  route('GET', '/auth/github', async ({ res }) => {
    if (!oauth.enabled) {
      throw new HttpError(503, 'oauth_disabled',
        `Đăng nhập GitHub chưa bật. Thiếu: ${oauth.missing.join(', ')}`);
    }
    const state = await issueState('github');

    res.writeHead(302, {
      location: authorizeUrl({ config: oauth, state }),
      'set-cookie': `mp_oauth_state=${state}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600`,
      'cache-control': 'no-store',
    });
    res.end();
  });

  route('GET', '/auth/github/callback', async ({ req, res, url }) => {
    if (!oauth.enabled) throw new HttpError(503, 'oauth_disabled', 'Đăng nhập GitHub chưa bật.');

    const check = validateCallback({
      stateFromQuery: url.searchParams.get('state'),
      stateFromCookie: cookie(req, 'mp_oauth_state'),
      code: url.searchParams.get('code'),
    });
    if (!check.ok) {
      return redirectWithError(res, check.reason);
    }
    // State dùng MỘT LẦN — xoá trước khi xử lý tiếp.
    const state = url.searchParams.get('state');
    if (!await consumeState(state, 'github')) return redirectWithError(res, 'state_mismatch');

    let viewer;
    let membership;
    try {
      const token = await exchangeCode({ config: oauth, code: url.searchParams.get('code'), fetchImpl });
      viewer = await fetchViewer({ token, fetchImpl });
      membership = await checkOrgMembership({ token, org: oauth.org, login: viewer.login, fetchImpl });
    } catch (err) {
      console.error('[oauth]', err.message);
      return redirectWithError(res, 'exchange_failed');
    }

    if (!membership.member) {
      return redirectWithError(res, membership.reason);
    }

    // Vai trò LUÔN là thấp nhất khi đăng nhập lần đầu. Không tự cấp po.
    const role = roleOnFirstLogin();
    const member = await portal.addMember({ name: viewer.name, role, kind: 'human' });
    // Gắn danh tính GitHub vào hồ sơ để lần sau tra được. Dùng `db.run` của
    // tầng SQL (không phải `db.prepare`) — tầng này bất đồng bộ cho cả hai backend.
    await portal.db.run('UPDATE members SET email = ? WHERE member_id = ?',
      `github:${viewer.login}`, member.id);

    const session = await portal.createSession(member.id);
    res.writeHead(302, {
      location: '/?login=ok',
      'set-cookie': [
        `mp_session=${session.token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200`,
        'mp_oauth_state=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
      ],
      'cache-control': 'no-store',
    });
    res.end();
  });

  /* ------------------------------ OAuth Google ------------------------------ */
  //
  // LUỒNG: user bấm "Đăng nhập bằng Google" → Google xác thực → ta ghi thành viên
  // với vai trò THẤP NHẤT và trạng thái `pending` → PO duyệt vai trò trong tab
  // Phân quyền. Người chưa duyệt vẫn vào được nhưng chỉ thấy phần đọc.
  const google = googleConfig(env);
  google.status = () => ({ enabled: google.enabled, missing: google.missing });

  route('GET', '/auth/google', async ({ res }) => {
    if (!google.enabled) {
      throw new HttpError(503, 'oauth_disabled',
        `Đăng nhập Google chưa bật. Thiếu: ${google.missing.join(', ')}`);
    }
    const state = await issueState('google');

    // PKCE: giữ `code_verifier` trong cookie HttpOnly, gửi `challenge` đi.
    // Không bắt buộc với confidential client, nhưng rẻ và chặn được kiểu tấn
    // công chèn mã uỷ quyền nếu mã bị lộ qua log/referrer.
    const verifier = crypto.randomBytes(32).toString('base64url');
    res.writeHead(302, {
      location: googleAuthorizeUrl({ config: google, state, codeChallenge: codeChallenge(verifier) }),
      'set-cookie': [
        `mp_oauth_state=${state}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600`,
        `mp_pkce=${verifier}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600`,
      ],
      'cache-control': 'no-store',
    });
    res.end();
  });

  route('GET', '/auth/google/callback', async ({ req, res, url }) => {
    if (!google.enabled) throw new HttpError(503, 'oauth_disabled', 'Đăng nhập Google chưa bật.');

    const state = url.searchParams.get('state');
    const check = validateCallback({
      stateFromQuery: state,
      stateFromCookie: cookie(req, 'mp_oauth_state'),
      code: url.searchParams.get('code'),
    });
    if (!check.ok) return redirectWithError(res, check.reason);

    // Dùng MỘT LẦN. Xoá trước khi đổi mã: nếu bước sau hỏng, state này cũng
    // không dùng lại được — đúng ý đồ chống replay.
    if (!await consumeState(state, 'google')) return redirectWithError(res, 'state_mismatch');

    let identity;
    try {
      const tokens = await googleExchangeCode({
        config: google, code: url.searchParams.get('code'),
        codeVerifier: cookie(req, 'mp_pkce'), fetchImpl,
      });
      identity = await fetchIdentity({ tokens, config: google, fetchImpl });
    } catch (err) {
      console.error('[google]', err.message);
      return redirectWithError(res, 'exchange_failed');
    }

    const v = validateIdToken({ payload: identity.payload, clientId: google.clientId });
    if (!v.ok) return redirectWithError(res, v.reason);

    // Ghi nhận. Người mới ⇒ `business` + `pending`; PO duyệt sau.
    // KHÔNG có nhánh nào ở đây cấp quyền cao hơn.
    const d = decideNewMember({
      email: v.email, name: v.name,
      ownerEmails: google.ownerEmails,
    });
    if (!d.ok) return redirectWithError(res, d.reason);

    const { member, created } = await portal.upsertGoogleMember({
      email: d.email, name: d.name, picture: v.picture, subject: v.subject,
    });

    // Người bị từ chối trước đó thì không mở phiên — nếu không, "từ chối" vô nghĩa.
    if (member.status === 'rejected') return redirectWithError(res, 'rejected');

    const session = await portal.createSession(member.id);
    const q = created ? '?login=new' : '?login=ok';
    res.writeHead(302, {
      location: `/${q}`,
      'set-cookie': [
        `mp_session=${session.token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200`,
        'mp_oauth_state=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
        'mp_pkce=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
      ],
      'cache-control': 'no-store',
    });
    res.end();
  });

  /* --------------------------- duyệt thành viên (PO) --------------------------- */
  //
  // Ba route dưới đây là ĐƯỜNG DUY NHẤT nâng quyền, và tất cả đều qua
  // `requirePerm('member.grant_role')` — tức chỉ PO. Việc kiểm quyền nằm ở
  // tầng hàm, không phải ẩn nút trên giao diện: gọi thẳng API cũng bị chặn.

  route('GET', '/api/members/pending', requirePerm('member.grant_role', async ({ res }) => {
    json(res, 200, { items: await portal.pendingMembers() });
  }));

  route('POST', '/api/members/:id/approve', requirePerm('member.grant_role', async (ctx) => {
    const { req, res, params, actor } = ctx;
    const b = await readJson(req);
    const role = String(b.role || '');
    if (!ROLES.includes(role)) {
      throw new HttpError(400, 'bad_role',
        `Vai trò "${role}" không tồn tại. Chọn một trong: ${ROLES.join(', ')}.`);
    }
    try {
      const m = await portal.approveMember({ memberId: params.id, role, approverId: actor.id });
      json(res, 200, { member: m });
    } catch (err) {
      throw new HttpError(400, 'approve_failed', err.message);
    }
  }));

  route('POST', '/api/members/:id/reject', requirePerm('member.grant_role', async (ctx) => {
    const { res, params, actor } = ctx;
    try {
      const m = await portal.rejectMember({ memberId: params.id, approverId: actor.id });
      json(res, 200, { member: m });
    } catch (err) {
      throw new HttpError(400, 'reject_failed', err.message);
    }
  }));

  /** Trạng thái đăng nhập — frontend dùng để chọn giữa OAuth và chọn-thành-viên. */
  route('GET', '/api/auth/mode', ({ res }) => json(res, 200, {
    oauth_enabled: oauth.enabled,
    org: oauth.enabled ? oauth.org : null,
    missing: oauth.missing,
    demo_login: env.PORTAL_ALLOW_DEMO_LOGIN === '1' || !oauth.enabled,
    // Google là đường CHÍNH để user tự tạo tài khoản. `google_enabled` tách
    // riêng khỏi `oauth_enabled` (GitHub) vì hai bên bật/tắt độc lập.
    google_enabled: google.enabled,
    google_missing: google.missing,
    // Đăng nhập demo phải tắt khi có BẤT KỲ đường OAuth thật nào, nếu không
    // người ta chỉ việc chọn "Project Owner" từ danh sách là xong.
    demo_login: (env.PORTAL_ALLOW_DEMO_LOGIN === '1'
      || !(oauth.enabled || google.enabled)),
  }));

  /* ------------------------------- auth (demo) ------------------------------- */
  route('GET', '/api/members', async ({ res }) => json(res, 200, { items: await portal.members() }));

  route('POST', '/api/login', async ({ req, res }) => {
    // Chọn-thành-viên là đường DEMO. Khi OAuth đã bật, đường này phải tắt —
    // nếu để mở, nó chính là lỗ hổng: ai cũng chọn được vai trò `po`.
    // LỖ HỔNG ĐÃ SUÝT MẮC: điều kiện này chỉ xét GitHub. Khi bật Google mà
    // GitHub chưa cấu hình, `!oauth.enabled` là true ⇒ đường chọn-thành-viên
    // VẪN MỞ, và bất kỳ ai cũng chọn được "Project Owner" trong danh sách.
    // Phải xét CẢ HAI đường OAuth.
    const demoAllowed = env.PORTAL_ALLOW_DEMO_LOGIN === '1'
      || !(oauth.status().enabled || google.status().enabled);
    if (!demoAllowed) {
      throw new HttpError(403, 'demo_login_disabled',
        'Đăng nhập demo đã tắt vì đã có đăng nhập thật. Dùng "Đăng nhập bằng Google" hoặc GitHub ở góc phải.');
    }
    const b = await readJson(req);
    const m = await portal.getMember(String(b.member_id || ''));
    if (!m) throw new HttpError(404, 'not_found', 'Không có thành viên này.');
    const s = await portal.createSession(m.id);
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
  route('GET', '/api/issues', async ({ res, url }) => {
    const q = url.searchParams;
    json(res, 200, {
      items: await portal.listIssues({
        status: q.get('status') || undefined,
        gate: q.get('gate') || undefined,
        module: q.get('module') || undefined,
        assignee: q.get('assignee') || undefined,
        authorKind: q.get('author_kind') || undefined,
        type: q.get('type') || undefined,
      }),
    });
  });

  route('GET', '/api/issues/:key', async ({ res, params }) => {
    const issue = await portal.getIssue(params.key);
    if (!issue) throw new HttpError(404, 'not_found', 'Không có issue này.');
    json(res, 200, { issue, events: await portal.events(params.key), branches: await portal.branches(params.key) });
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

    const issue = await portal.createIssue({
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
    const issue = await portal.getIssue(ctx.params.key);
    if (!issue) throw new HttpError(404, 'not_found', 'Không có issue này.');
    const to = String(b.to || '');
    const allowed = ['backlog', 'in_progress', 'in_review', 'done', 'blocked'];

    if (to === 'done') {
      const v = can({ actor: ctx.actor, action: 'issue.close', context: { has_open_linked_pr: !!issue.pr_number && issue.status !== 'in_review' } });
      if (!v.ok) throw new HttpError(403, `denied:${v.reason}`, EXPLAIN[v.reason] || v.message);
    }
    if (!allowed.includes(to)) throw new HttpError(400, 'bad_status', `Trạng thái không hợp lệ: ${to}`);

    await portal.updateIssue(issue.issue_key, { status: to });
    await portal.addEvent({
      issueKey: issue.issue_key, actorId: ctx.actor.id, actorKind: ctx.actor.kind,
      action: 'status.changed', fromStatus: issue.status, toStatus: to, detail: String(b.note || ''),
    });
    json(ctx.res, 200, await portal.getIssue(issue.issue_key));
  }));

  /** Gói bàn giao: nhánh + commit + PR body + lệnh gh. Không gọi mạng. */
  route('GET', '/api/issues/:key/handoff', auth(async (ctx) => {
    const issue = await portal.getIssue(ctx.params.key);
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
    const issue = await portal.getIssue(ctx.params.key);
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
    const row = await portal.addBranch({
      issueKey: issue.issue_key, name, actorId: ctx.actor.id, actorKind: ctx.actor.kind,
      mode: created.mode, sha: created.sha, url: created.url,
    });
    await portal.addEvent({
      issueKey: issue.issue_key, actorId: ctx.actor.id, actorKind: ctx.actor.kind,
      action: `branch.created.${created.mode}`, detail: name,
    });
    json(ctx.res, 201, { branch: row, github: created });
  }));

  /** Mở PR — cố ý TÁCH khỏi merge. */
  route('POST', '/api/issues/:key/pr', auth(async (ctx) => {
    const issue = await portal.getIssue(ctx.params.key);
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

    await portal.updateIssue(issue.issue_key, { pr_number: pr.number, pr_url: pr.url });
    await portal.addEvent({
      issueKey: issue.issue_key, actorId: ctx.actor.id, actorKind: ctx.actor.kind,
      action: `pr.opened.${pr.mode}`, detail: `#${pr.number}`, toStatus: 'in_review',
    });
    await portal.updateIssue(issue.issue_key, { status: 'in_review' });
    json(ctx.res, 201, pr);
  }));

  /**
   * Merge — route này LUÔN từ chối, kể cả với PO.
   * Lý do: merge là thao tác không thể hoàn tác về mặt lịch sử git, và portal
   * không có đủ ngữ cảnh (conflict, branch protection, required reviews).
   * Portal chỉ nói "đủ điều kiện merge chưa", người merge trên GitHub.
   */
  route('POST', '/api/issues/:key/merge', auth(async (ctx) => {
    const issue = await portal.getIssue(ctx.params.key);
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
    const issue = await portal.getIssue(ctx.params.key);
    if (!issue) throw new HttpError(404, 'not_found', 'Không có issue này.');
    const v = can({ actor: ctx.actor, action: 'pr.review', subject: { author_id: issue.author_id } });
    if (!v.ok) throw new HttpError(403, `denied:${v.reason}`, EXPLAIN[v.reason] || v.message);
    await portal.updateIssue(issue.issue_key, { reviewed_by: ctx.actor.id });
    await portal.addEvent({ issueKey: issue.issue_key, actorId: ctx.actor.id, actorKind: ctx.actor.kind, action: 'pr.reviewed' });
    json(ctx.res, 200, await portal.getIssue(issue.issue_key));
  }));

  /* -------------------------------- gates -------------------------------- */
  route('GET', '/api/gates', async ({ res }) => {
    const all = {};
    // `await portal.signoff()` đã trả dạng {signedBy, signedAt} mà gateStatus cần.
    for (const g of GATES) {
      all[g.id] = { results: await portal.gateResults(g.id), signoff: await portal.signoff(g.id) };
    }
    json(res, 200, programmeStatus(all));
  });

  route('GET', '/api/gates/:id', async ({ res, params }) => {
    const g = gateById(params.id);
    if (!g) throw new HttpError(404, 'not_found', 'Không có gate này.');
    json(res, 200, gateStatus(g.id, await portal.gateResults(g.id), await portal.signoff(g.id)));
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
    await portal.setGateItem({
      gateId: g.id, itemId: item.id,
      pass: b.pass === null ? null : !!b.pass,
      evidence: String(b.evidence || ''), by: ctx.actor.id,
    });
    json(ctx.res, 200, gateStatus(g.id, await portal.gateResults(g.id), await portal.signoff(g.id)));
  }));

  route('POST', '/api/gates/:id/sign', auth(async (ctx) => {
    const g = gateById(ctx.params.id);
    if (!g) throw new HttpError(404, 'not_found', 'Không có gate này.');
    const st = gateStatus(g.id, await portal.gateResults(g.id), await portal.signoff(g.id));
    const b = await readJson(ctx.req);
    const v = can({
      actor: ctx.actor, action: 'gate.sign',
      context: {
        gate_owner: null, // hiện chỉ một PO
        checklist_incomplete: st.total - st.passed,
      },
    });
    if (!v.ok) throw new HttpError(403, `denied:${v.reason}`, EXPLAIN[v.reason] || v.message);
    const s = await portal.addSignoff({
      gateId: g.id, actorId: ctx.actor.id, actorKind: ctx.actor.kind,
      note: String(b.note || ''), commitRef: b.commit_ref || null,
    });
    await portal.addEvent({
      issueKey: 'WK-005', actorId: ctx.actor.id, actorKind: ctx.actor.kind,
      action: `gate.signed.${g.id}`, detail: String(b.commit_ref || ''),
    });
    json(ctx.res, 201, { signoff: s, gate: gateStatus(g.id, await portal.gateResults(g.id), s) });
  }));

  /* ------------------------------- dossier ------------------------------- */
  // Trang xem tài liệu. KHÔNG nằm trong playground/demo: đây là tài liệu gửi
  // nhà đầu tư, vào từ menu "Tài liệu dự án" của portal.
  route('GET', '/doc/:token', (ctx) => serve(ctx, "dossier.html"));
  route('GET', '/assets/dossier.js', (ctx) => serve(ctx, "dossier.js"));
  route('GET', '/assets/dossier.css', (ctx) => serve(ctx, "dossier.css"));

  /** Thông tin cổng: cho biết cần gì, KHÔNG tiết lộ nội dung. */
  route('GET', '/api/doc/:token', async ({ res, params }) => {
    const link = await dossier.findByToken(params.token);
    if (!link) throw new HttpError(404, 'not_found', 'Link không tồn tại hoặc đã bị thu hồi.');
    const doc = DOCUMENTS.find((d) => d.doc_id === link.doc_id);
    if (!doc) throw new HttpError(404, 'not_found', 'Không tìm thấy tài liệu.');

    const gate = await dossier.evaluate(link, doc, undefined);
    const body = {
      requires: gate.ok ? [] : [gate.reason],
      mode: link.mode,
      title: doc.title,
      subtitle: doc.subtitle,
      version: doc.version,
      watermark_enabled: !!link.watermark_enabled,
      notice: dossier.PROTECTION_NOTICE.vi,
    };
    if (!['passcode_required', 'public'].includes(gate.reason)) {
      throw new HttpError(410, gate.reason, 'Tài liệu không còn mở.');
    }
    json(res, 200, body);
  });

  /** Nhập mã. Sai thì 403, quá nhiều lần thì 429. */
  route('POST', '/api/doc/:token/open', async ({ req, res, params }) => {
    const link = await dossier.findByToken(params.token);
    if (!link) throw new HttpError(404, 'not_found', 'Link không tồn tại hoặc đã bị thu hồi.');
    const doc = DOCUMENTS.find((d) => d.doc_id === link.doc_id);
    if (!doc) throw new HttpError(404, 'not_found', 'Không tìm thấy tài liệu.');

    const ip = clientIp(req);
    const throttleKey = `${sha256hex(ip)}|${link.link_id}`;
    // Chặn TRƯỚC khi đọc mã; chỉ GHI khi sai (xem assertNotThrottled).
    await assertNotThrottled(throttleKey);

    const b = await readJson(req);
    const gate = await dossier.evaluate(link, doc, String(b.passcode || ''));
    if (!gate.ok) {
      await recordFailure(throttleKey);
      await dossier.audit('gate.denied', { linkId: link.link_id, ipHash: sha256hex(ip).slice(0, 32), detail: gate.reason });
      // Thông điệp phải NÓI ĐÚNG lý do. Trước đây mọi lý do đều hiện
      // "Mã truy cập không đúng" ⇒ người dùng nhập lại mã đúng mà vẫn hỏng
      // thì không có manh mối nào để hiểu tại sao.
      const reasonText = {
        passcode_required: 'Mã truy cập không đúng. Kiểm tra lại mã được gửi kèm link.',
        link_revoked: 'Link này đã bị thu hồi. Liên hệ người gửi để lấy link mới.',
        link_expired: 'Link này đã hết hạn.',
        view_limit: 'Link này đã đạt số lượt xem tối đa.',
        email_required: 'Link này yêu cầu email đã được cho phép.',
      }[gate.reason] || `Không mở được: ${gate.reason}`;
      throw new HttpError(403, gate.reason, reasonText);
    }

    const meta = await dossier.fileMeta(doc);
    const view = await dossier.openView({ link, document: doc, ip, ua: req.headers['user-agent'] || '' });
    json(res, 200, {
      ok: true,
      view_token: view.viewToken,
      watermark_id: view.watermarkId,
      watermark_text: await dossier.watermarkText({ watermarkId: view.watermarkId, mode: link.mode }),
      page_count: meta.page_count,
      filename: doc.filename,
      title: doc.title,
      subtitle: doc.subtitle,
      version: doc.version,
      sha256: meta.sha256,
      byte_size: meta.byte_size,
      download_allowed: !!link.download_allowed,
      watermark_enabled: !!link.watermark_enabled,
      file_url: `/api/doc/file/${view.viewToken}`,
      notice: dossier.PROTECTION_NOTICE.vi,
    });
  });

  /** File thật — chỉ phục vụ khi có view token hợp lệ. Không cho cache, không cho nhúng ngoài. */
  route('GET', '/api/doc/file/:vtoken', async ({ res, params }) => {
    const view = await dossier.findByViewToken(params.vtoken);
    if (!view) throw new HttpError(404, 'not_found', 'Phiên xem không hợp lệ.');
    if (view.ended_at) throw new HttpError(410, 'view_ended', 'Phiên xem đã kết thúc.');
    const doc = DOCUMENTS.find((d) => d.doc_id === view.doc_id);
    if (!doc) throw new HttpError(404, 'not_found', 'Không tìm thấy tài liệu.');
    const buf = fs.readFileSync(await dossier.filePath(doc));
    // XOÁ CSP toàn cục cho riêng tệp PDF. CSP đã đặt ở đầu dispatcher; nếu để
    // nguyên, `default-src 'self'` bị áp lên chính tài liệu PDF trong <iframe>
    // ⇒ chặn plugin xem PDF của Chrome ⇒ khung trắng. Tệp PDF không có script
    // nên CSP không bảo vệ thêm được gì; thứ bảo vệ là view token + cổng mã.
    res.removeHeader('content-security-policy');
    res.writeHead(200, {
      'content-type': doc.mime,
      'content-length': buf.length,
      'cache-control': 'no-store, private, max-age=0',
      'content-disposition': `inline; filename="${doc.filename}"`,
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'SAMEORIGIN',
      // KHÔNG đặt CSP lên tệp PDF — đây là bẫy đã mắc HAI lần.
      //
      // Lần 1: CSP của trang (`default-src 'self'`) bị trình duyệt áp lên chính
      //        tài liệu PDF trong <iframe> ⇒ chặn plugin ⇒ icon giấy trắng.
      // Lần 2: tôi thêm CSP riêng `default-src 'none'; object-src 'self';
      //        plugin-types application/pdf`. Vẫn trắng. Vì `default-src 'none'`
      //        chặn luôn plugin, `plugin-types` đã bị gỡ khỏi CSP3 (Chrome bỏ
      //        qua), và khung xem PDF nội bộ KHÔNG có origin để khớp `'self'`.
      //
      // Sự thật: tệp PDF là nội dung nhúng không có script. CSP ở đây không bảo
      // vệ được gì thêm — thứ bảo vệ tài liệu là view token + cổng mã + watermark.
      // Để trống là ĐÚNG. `X-Frame-Options: SAMEORIGIN` vẫn giữ để site khác
      // không nhúng được.
    });
    res.end(buf);
  });

  route('POST', '/api/doc/file/:vtoken/heartbeat', async ({ req, res, params }) => {
    const view = await dossier.findByViewToken(params.vtoken);
    if (!view) throw new HttpError(404, 'not_found', 'Phiên xem không hợp lệ.');
    const b = await readJson(req);
    json(res, 200, await dossier.heartbeat({ viewId: view.view_id, seconds: b.seconds }));
  });

  route('POST', '/api/doc/file/:vtoken/close', async ({ res, params }) => {
    const view = await dossier.findByViewToken(params.vtoken);
    if (!view) throw new HttpError(404, 'not_found', 'Phiên xem không hợp lệ.');
    await dossier.closeView(view.view_id);
    json(res, 200, { ok: true });
  });

  /** Quản lý link — chỉ PO. Không trả token thô ở đây: token chỉ hiện một lần lúc tạo. */
  route('GET', '/api/dossier/links', requirePerm('audit.read', async (ctx) => {
    const rows = await dossier.links();
    const links = [];
    for (const l of rows) {
      links.push({
        link_id: l.link_id,
        label: l.label,
        mode: l.mode,
        view_count: l.view_count,
        max_views: l.max_views,
        revoked_at: l.revoked_at,
        created_at: l.created_at,
        views: (await dossier.views(l.link_id)).length,
      });
    }
    json(ctx.res, 200, {
      documents: DOCUMENTS,
      links,
      audit: await dossier.auditLog(30),
      passcode_source: dossier.passcodeSource,
    });
  }));

  /** Tạo link mới. Token trả về ĐÚNG MỘT LẦN. */
  route('POST', '/api/dossier/links', requirePerm('member.grant_role', async (ctx) => {
    const b = await readJson(ctx.req);
    const link = await dossier.createLink({ label: String(b.label || 'nhà đầu tư') });
    json(ctx.res, 201, {
      link_id: link.link_id,
      url: `/doc/${link.token}`,
      label: link.label,
      note: 'Link này chỉ hiện một lần. Sao chép ngay — DB chỉ lưu hash.',
    });
  }));

  route('POST', '/api/dossier/links/:id/revoke', requirePerm('member.grant_role', async (ctx) => {
    await dossier.revoke(ctx.params.id);
    json(ctx.res, 200, { ok: true, link: await dossier.getLinkRow(ctx.params.id) });
  }));

  /** Tra ngược mã watermark: trên ảnh chụp bị rò, mã này chỉ ra lượt xem nào. */
  route('GET', '/api/dossier/trace/:wm', requirePerm('audit.read', async (ctx) => {
    const r = await dossier.traceWatermark(ctx.params.wm);
    if (!r) throw new HttpError(404, 'not_found', 'Không có lượt xem nào mang mã này.');
    json(ctx.res, 200, r);
  }));

  /* ------------------------------- activity ------------------------------- */
  route('GET', '/api/activity', async ({ res }) => json(res, 200, { items: await portal.recentEvents(40) }));

  /** "Tôi được làm gì" — để UI ẩn/hiện nút, không phải để quyết định quyền. */
  route('GET', '/api/permissions', ({ res, actor }) => {
    if (!actor) return json(res, 200, { actions: [] });
    json(res, 200, { role: actor.role, actions: actionsFor(actor.role), roles: ROLES });
  });

  route('GET', '/api/meta', ({ res }) => json(res, 200, {
    github_mode: github.mode,
    repo: repoFromEnv(env),
    // Chẩn đoán từ xa: nếu DB chưa có thành viên và seed hỏng, nói RÕ ra đây.
    // Không chứa bí mật — chỉ là thông điệp lỗi của bước nạp dữ liệu đầu.
    seed_error: seedError,
    // CHẨN ĐOÁN MÃ TRUY CẬP — không lộ mã, chỉ vân tay + nguồn.
    //
    // Đây là thứ đã thiếu suốt hai lượt: PO đổi env mà không có cách nào biết
    // portal có thật sự dùng giá trị mới hay không. Với vân tay 8 ký tự, ta
    // so được với hash trong DB mà không cần ai đọc mã ra.
    passcode: {
      source: dossier.passcodeSource,
      fingerprint: dossier.passcodeFingerprint,
      synced_links: passcodeSync?.changed ?? 0,
      sync_error: passcodeSync?.error || null,
    },
    note: githubMode(env) === 'live'
      ? 'Đang gọi GitHub thật (GITHUB_TOKEN có). PR tạo ở dạng draft.'
      : 'Chưa có GITHUB_TOKEN ⇒ mọi thao tác GitHub là MÔ PHỎNG. Tạo nhánh/PR thật cần đặt biến môi trường trên server.',
  }));

  /**
   * Tạo link tài liệu cố định NGAY KHI DỰNG SERVER, không phải trong `main()`.
   *
   * BẪY ĐÃ MẮC: `seedDossierLink` từng nằm trong khối khởi động CLI
   * (`node portal/server.mjs`) — khối đó KHÔNG BAO GIỜ chạy trên Vercel, vì
   * Vercel chỉ gọi handler theo từng request. Kết quả: link nhà đầu tư chưa
   * bao giờ được tạo, nên production trả 404 dù DB đã kết nối tốt.
   * Đặt ở đây thì mọi đường khởi động (CLI, Vercel, test) đều tạo link.
   */
  let seededToken = null;
  // `env` (tham số) chứ KHÔNG phải `process.env`.
  //
  // Lỗi đã mắc: đọc `process.env.PORTAL_DOSSIER_SEED` nghĩa là `env` truyền
  // vào bị bỏ qua ở đúng một dòng — test bơm `env` thấy seed không chạy, còn
  // production thì chạy được (vì ở đó env trùng process.env). Loại lỗi chỉ lộ
  // ra khi ai đó cố kiểm nó.
  if (env.PORTAL_DOSSIER_SEED === '1') {
    const seeded = await seedDossierLink(dossier, { env });
    if (seeded) seededToken = seeded.token;
  }

  // ĐỒNG BỘ MÃ TRUY CẬP THEO ENV — chạy NGOÀI điều kiện seed.
  //
  // `seedDossierLink` chỉ tạo link KHI CHƯA CÓ link nào. Trên production link
  // đã có từ 10:37, nên seed là no-op, và `passcode_hash` giữ nguyên mã cũ
  // bất kể PO đặt `PASSCODE_PDF` gì. Đo được: hash trong DB = hash('khanhle').
  //
  // Vì vậy bước đồng bộ phải chạy mỗi lần khởi động, không phụ thuộc seed —
  // nếu không thì "đổi mã trên Vercel" là thao tác không có hiệu lực và người
  // vận hành không có cách nào biết.
  let passcodeSync = null;
  try {
    passcodeSync = await dossier.syncPasscodeFromEnv();
  } catch (err) {
    // Không được làm sập khởi động vì việc này; nhưng phải hét lên.
    console.error('[dossier] KHÔNG đồng bộ được mã truy cập:', err.message);
    passcodeSync = { changed: 0, error: err.message };
  }

  /* ------------------------------ dispatch ------------------------------ */
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/';

    // CSP: giữ CHẶT script (không inline, không eval). Nới ĐÚNG MỘT chỗ là
    // style, và nới vì lý do kỹ thuật không tránh được:
    //   • `background-image` của watermark là data-URL dài sinh LÚC CHẠY từ mã
    //     phiên ⇒ không thể có hash tĩnh, và CSP không cho hash áp lên thuộc
    //     tính style.
    //   • app.js/dossier.js đặt vị trí/thanh tiến độ bằng `.style` trực tiếp;
    //     chuyển hết sang class tĩnh là việc lớn mà lợi ích an ninh ~0: script
    //     vẫn bị chặn inline nên không ai chèn được style qua XSS.
    // `frame-src` phải cho phép 'self' để khung xem PDF tải được — VÀ phải khai
    // origin của game ngoài, nếu không iframe trong Playground bị chặn im lặng.
    // Giữ khớp với `vercel.json`; `adapter.test.mjs` kiểm cả hai.
    // XSOLLA: payment UI mở trong iframe ⇒ `frame-src` phải cho origin của họ.
    // Chỉ MỘT origin, đúng như PAYSTATION_ORIGIN trong lib/xsolla.mjs.
    const XSOLLA_ORIGIN = 'https://secure.xsolla.com';
    const EXTERNAL_GAME_ORIGIN = 'https://game9k-starter-kit-black.vercel.app';    // `frame-src` phải cho phép 'self' để khung xem PDF tải được.
    res.setHeader('content-security-policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
      + `img-src 'self' data:; frame-src 'self' ${EXTERNAL_GAME_ORIGIN} ${XSOLLA_ORIGIN}; `
      + "connect-src 'self'; "
      + "base-uri 'none'; form-action 'self'; frame-ancestors 'self'");
    // Cấp cho TRANG (không phải cho game): chỉ những gì portal tự cần. Game nằm
    // trong iframe nên phải xin qua hồ sơ riêng — header này không cấp hộ.
    const SANDBOX_POLICY_BASE = permissionsPolicy([]);
    // PERMISSIONS-POLICY: trước bản này máy chủ KHÔNG gửi header này, nghĩa là
    // mọi iframe game nhận mặc định của trình duyệt — kể cả camera/micro/vị trí.
    // Nay khoá tường minh những gì portal không bao giờ cấp (xem NEVER_GRANTED),
    // và chỉ cho chính origin này dùng những gì có trong danh sách trắng.
    res.setHeader('permissions-policy', SANDBOX_POLICY_BASE);
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('x-content-type-options', 'nosniff');

    const actor = await actorOf(req);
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

  return { server, portal, github, dossier, db, seededToken, seedError, passcodeSync };
}

/* -------------------------------------------------------------- helpers */

/**
 * Chuyển về trang đăng nhập kèm mã lỗi — KHÔNG hiển thị chi tiết lỗi OAuth
 * trên URL cho người lạ (tránh dò cấu hình hệ thống).
 */
function redirectWithError(res, reason) {
  const msg = REASON_VI[reason] || 'Đăng nhập thất bại. Thử lại.';
  res.writeHead(302, {
    location: `/?auth_error=${encodeURIComponent(reason)}&auth_msg=${encodeURIComponent(msg)}`,
    'cache-control': 'no-store',
  });
  res.end();
}

function clientIp(req) {
  // Chỉ lấy IP từ kết nối. KHÔNG tin X-Forwarded-For trừ khi có proxy tin cậy —
  // giả header đó là cách vượt rate limit dễ nhất.
  return req.socket?.remoteAddress || '';
}

function sha256hex(s) {
  return crypto.createHash('sha256').update(String(s)).digest('hex');
}

function cookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

/**
 * BƠM STATE VÀO HTML — không dùng script inline.
 *
 * Vì sao phải bơm chứ không để client tự đoán: `script-src 'self'` chặn inline
 * script, nên mọi biến khởi động phải đến qua một thẻ JSON. Và phải bơm TỪ MÁY
 * CHỦ vì `gameId` không được lấy từ URL rồi tin — nó phải là id đã đối chiếu
 * với `GAME_CATALOG`.
 *
 * Thay bằng `split/join` chứ KHÔNG `replace` với chuỗi: `replace` hiểu `$&`,
 * `$1`… trong chuỗi thay thế, nên một tên game chứa `$&` sẽ chèn cả khớp vào.
 * Đây là loại lỗi im lặng chỉ lộ ra khi dữ liệu có ký tự đặc biệt.
 */
function escapeAttr(v) {
  return String(v)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Thay `{{KEY}}`. CỐ Ý không escape giá trị: call site phải tự escape theo ngữ
 * cảnh (`escapeAttr` cho thuộc tính, escape `<` cho JSON trong `<script>`).
 *
 * Nhưng nếu một chỗ giữ chỗ còn sót lại, ta KHÔNG render ra `{{SANDBOX}}` trong
 * HTML — một thuộc tính `sandbox="{{SANDBOX}}"` sẽ bị trình duyệt hiểu thành
 * một token rác, tức là chặn tất cả, và game trắng mà không ai biết vì sao.
 * Thà nổ ở máy chủ với tên chỗ giữ chỗ còn thiếu.
 */
function renderTemplate(html, vars) {
  let out = html;
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`{{${k}}}`).join(v);
  }
  const left = out.match(/\{\{[A-Z0-9_]+\}\}/);
  if (left) throw new Error(`renderTemplate: chỗ giữ chỗ chưa được bơm: ${left[0]}`);
  return out;
}

function serve(ctx, file, vars = null) {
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
    '.woff2': 'font/woff2',
    '.json': 'application/json; charset=utf-8',
  }[ext] || 'application/octet-stream';
  let buf = fs.readFileSync(abs);
  if (vars) buf = Buffer.from(renderTemplate(buf.toString('utf8'), vars), 'utf8');
  ctx.res.writeHead(200, { 'content-type': type, 'content-length': buf.length, 'cache-control': 'no-store' });
  ctx.res.end(buf);
}

/* ----------------------------------------------------------------- main */

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const port = Number(process.env.PORT || 8890);
  const dbPath = process.env.PORTAL_DB || path.join(HERE, 'data', 'portal.db');
  if (process.env.PORTAL_FRESH === '1' && !process.env.DATABASE_URL) {
    for (const f of [dbPath, `${dbPath}-wal`, `${dbPath}-shm`]) fs.rmSync(f, { force: true });
  }
  // `createPortalServer` nay bất đồng bộ: mở Postgres (nếu có DATABASE_URL)
  // trước khi dựng route. Trên Vercel không có DATABASE_URL ⇒ ném lỗi ngay,
  // thay vì lặng lẽ dùng SQLite trong /tmp rồi mất dữ liệu.
  const { server, github, dossier, seededToken } = await createPortalServer({ dbPath });

  // Việc seed đã làm trong `createPortalServer` (xem chú thích ở đó). Ở đây
  // chỉ in ra nếu lần này vừa tạo link mới.
  if (seededToken) {
    console.log('');
    console.log('  Link tài liệu (in MỘT LẦN — DB chỉ lưu hash):');
    console.log(`  http://localhost:${port}/doc/${seededToken}`);
    console.log(`  Mã truy cập: ${dossier.passcodeSource === 'env' ? '(theo PORTAL_DOSSIER_PASSCODE)' : DEFAULT_PASSCODE_HINT}`);
    console.log('');
  }
  server.listen(port, '0.0.0.0', () => {
    console.log('');
    console.log('  Game9K · Portal đóng góp mở (AI-Agile)');
    console.log(`  Portal        http://localhost:${port}/`);
    console.log(`  GitHub        ${github.mode.toUpperCase()} → ${repoFromEnv()}`);
    if (github.mode === 'simulated') {
      console.log('  (mô phỏng: đặt GITHUB_TOKEN trong env để tạo nhánh/PR thật)');
    }
    console.log('');
  });
}
