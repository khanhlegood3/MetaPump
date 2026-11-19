#!/usr/bin/env node
/**
 * Cổng CI cho bản nộp của studio — chạy được ở HAI chỗ:
 *
 *   1. GitHub Actions (nơi studio mở PR) — chặn trước khi vào repo
 *   2. Portal (nút Duyệt)                — chặn lần hai, bằng cùng một mã
 *
 * VÌ SAO CÙNG MỘT MÃ Ở HAI CHỖ: nếu CI và portal kiểm bằng hai bộ luật khác
 * nhau, studio sẽ qua được một bên rồi bị chặn ở bên kia mà không hiểu vì sao.
 * Một nguồn sự thật, hai cửa.
 *
 * CÁCH DÙNG
 * ---------
 *   node scripts/check_studio_submission.mjs --game neon_drift \
 *        --manifest studio/k/manifest.json [--sha <sha256-studio-khai>]
 *
 * Thoát 0 = đạt, 1 = không đạt (in lý do tiếng Việt).
 *
 * CỔNG NÀY KHÔNG DUYỆT GÌ CẢ. Nó chỉ nói "bản nộp có hợp lệ về hình thức
 * không". Việc duyệt vẫn là thao tác của Portal Admin trên portal — HITL, và
 * ghi lại ai duyệt. CI xanh KHÔNG có nghĩa là đã được duyệt.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  validateSubmission, parseManifest, REASON_VI, STATUS_VI,
} from '../portal/lib/game-handoff.mjs';

const args = process.argv.slice(2);
const arg = (name, fallback = null) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const gameId = arg('game');
const manifestPath = arg('manifest');
const claimedSha = arg('sha');
const json = args.includes('--json');

const fail = (reason, detail = '') => {
  const msg = REASON_VI[reason] || reason;
  if (json) {
    console.log(JSON.stringify({ ok: false, reason, message: msg, detail }));
  } else {
    console.error(`\n❌ KHÔNG ĐẠT — ${msg}`);
    console.error(`   mã: ${reason}`);
    if (detail) console.error(`   chi tiết: ${detail}`);
    console.error('\nBản nộp KHÔNG được đưa lên Staging 1.');
  }
  process.exit(1);
};

if (!gameId) fail('manifest_no_game', 'thiếu --game');
if (!manifestPath) fail('manifest_missing', 'thiếu --manifest <đường dẫn>');
if (!fs.existsSync(manifestPath)) fail('manifest_missing', `không thấy ${manifestPath}`);

let raw;
try {
  raw = fs.readFileSync(manifestPath, 'utf8');
} catch (err) {
  fail('manifest_missing', err.message);
}

const parsed = parseManifest(raw);
if (!parsed.ok) fail(parsed.reason);

// Gói nền: đọc bản portal đã ban hành. Trong CI, thông tin này lấy từ chính
// bản ghi đã commit; nếu chưa có thì không thể kiểm ⇒ phải nói rõ, không được
// im lặng cho qua.
const baselinePath = path.join(
  process.cwd(), 'portal', 'content', 'handoff', `${gameId}.json`,
);
let baseline = null;
if (fs.existsSync(baselinePath)) {
  try {
    baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
  } catch (err) {
    fail('no_bundle_issued', `không đọc được ${baselinePath}: ${err.message}`);
  }
}

if (!baseline) {
  fail('no_bundle_issued',
    `chưa có bản ghi bàn giao cho "${gameId}" tại portal/content/handoff/${gameId}.json`);
}

if (baseline.game_id !== gameId) {
  fail('base_mismatch', `bản ghi nền là của "${baseline.game_id}", không phải "${gameId}"`);
}

const verdict = validateSubmission({
  manifest: parsed.manifest,
  baseSha256: baseline.sha256,
  currentVersion: baseline.version,
  targetEnv: parsed.manifest.target_env || 'staging1',
  submittedSha256: claimedSha,
});

if (!verdict.ok) fail(verdict.reason);

if (json) {
  console.log(JSON.stringify({
    ok: true,
    game: gameId,
    from_version: baseline.version,
    to_version: verdict.version,
    target_env: parsed.manifest.target_env || 'staging1',
    status: 'in_review',
    status_vi: STATUS_VI.in_review,
    note: 'Hình thức hợp lệ. Vẫn cần Portal Admin duyệt trên portal — CI xanh không phải là đã duyệt.',
  }));
} else {
  console.log(`\n✅ ĐẠT — ${gameId}: ${baseline.version} → ${verdict.version}`);
  console.log(`   đích:      ${parsed.manifest.target_env || 'staging1'} (Staging 1)`);
  console.log(`   trạng thái: ${STATUS_VI.in_review}`);
  console.log('\n⚠  Cổng này CHỈ kiểm hình thức. Bản nộp chưa được duyệt.');
  console.log('   Portal Admin phải bấm Duyệt trên portal để đưa lên Staging 1.');
}
