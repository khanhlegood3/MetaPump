/**
 * Test cho vòng bàn giao studio: 1.0 → 2.0 → duyệt → Staging 1.
 *
 * Trọng tâm KHÔNG phải "tải được ZIP" mà là **bốn thứ không được sai**:
 *   1. ZIP phải mở được bằng công cụ hệ điều hành (không tự kiểm bằng mắt).
 *   2. `base_sha256` phải khớp gói đã bàn giao — nếu không, "2.0" là lời khai.
 *   3. Không ai tự duyệt bản mình nộp; AI không duyệt; chỉ PO duyệt.
 *   4. Bản CHƯA duyệt không được đổi `current_version`.
 */

import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

import {
  describeBundle, buildZip, compareVersion, parseManifest, validateSubmission,
  canApproveSubmission, REASON_VI, STATUS_VI,
} from '../lib/game-handoff.mjs';
import { can } from '../lib/policy.mjs';
import { openDatabase } from '../lib/sql.mjs';
import { createPortalServer, GAME_CATALOG } from '../server.mjs';

/* ------------------------------- 1. hàm thuần ------------------------------ */

describe('gói bàn giao — hàm thuần', () => {
  const game = { id: 'neon_drift', name: 'Neon Drift' };
  const files = [
    { path: 'game/a.mjs', content: 'export const a = 1;' },
    { path: 'game/b.mjs', content: 'export const b = 2;' },
  ];

  test('sha256 ổn định bất kể thứ tự tệp', () => {
    const x = describeBundle({ game, version: '1.0', files });
    const y = describeBundle({ game, version: '1.0', files: [...files].reverse() });
    assert.equal(x.sha256, y.sha256, 'cùng nội dung thì cùng sha, thứ tự không được ảnh hưởng');
    assert.match(x.sha256, /^[0-9a-f]{64}$/);
  });

  test('đổi một byte ⇒ sha đổi', () => {
    const x = describeBundle({ game, version: '1.0', files });
    const y = describeBundle({
      game, version: '1.0',
      files: [files[0], { path: 'game/b.mjs', content: 'export const b = 3;' }],
    });
    assert.notEqual(x.sha256, y.sha256);
  });

  test('manifest tự mô tả: có game, version, sha, đích staging1', () => {
    const b = describeBundle({ game, version: '1.0', files });
    assert.equal(b.manifest.game, 'neon_drift');
    assert.equal(b.manifest.version, '1.0');
    assert.equal(b.manifest.sha256, b.sha256);
    assert.equal(b.manifest.handed_off_to, 'studio');
    assert.equal(b.manifest.target_env, 'staging1');
    assert.equal(b.manifest.file_count, 2);
  });

  test('gói rỗng bị từ chối ngay từ lúc dựng', () => {
    assert.throws(() => describeBundle({ game, version: '1.0', files: [] }), /ít nhất một tệp/);
    assert.throws(() => describeBundle({ version: '1.0', files }), /Thiếu thông tin game/);
  });

  test('compareVersion so SỐ, không so chuỗi', () => {
    // `"10.0" < "9.0"` theo chuỗi — nếu so chuỗi thì bản 10 bị chặn oan.
    assert.equal(compareVersion('10.0', '9.0'), 1);
    assert.equal(compareVersion('2.0', '1.0'), 1);
    assert.equal(compareVersion('2.0', '2.0'), 0);
    assert.equal(compareVersion('1.0', '2.0'), -1);
    assert.equal(compareVersion('v2.1', '2.0'), 1);
    assert.equal(compareVersion('2.0.1', '2.0'), 1);
  });

  test('parseManifest: mọi lý do thiếu đều có mã riêng', () => {
    assert.equal(parseManifest('không phải json').reason, 'manifest_not_json');
    assert.equal(parseManifest(null).reason, 'manifest_missing');
    assert.equal(parseManifest({}).reason, 'manifest_no_game');
    assert.equal(parseManifest({ game: 'x' }).reason, 'manifest_no_version');
    assert.equal(parseManifest({ game: 'x', version: '2.0' }).reason, 'manifest_no_base');
    assert.equal(parseManifest({ game: 'x', version: '2.0', base_sha256: 'a' }).ok, true);
  });

  test('validateSubmission: SÁU nhánh từ chối, mỗi nhánh một mã', () => {
    const base = 'a'.repeat(64);
    const ok = { game: 'neon_drift', version: '2.0', base_sha256: base };
    const cases = [
      [{ manifest: null }, 'manifest_missing'],
      [{ manifest: { ...ok, base_sha256: 'b'.repeat(64) } }, 'base_mismatch'],
      [{ manifest: { ...ok, version: '1.0' } }, 'version_same'],
      [{ manifest: { ...ok, version: '0.9' } }, 'version_older'],
      [{ manifest: ok, submittedSha256: base }, 'identical_to_base'],
      [{ manifest: ok, targetEnv: 'production' }, 'bad_target_env'],
    ];
    for (const [p, reason] of cases) {
      const r = validateSubmission({
        baseSha256: base, currentVersion: '1.0', targetEnv: 'staging1', ...p,
      });
      assert.equal(r.ok, false, `${reason}: phải từ chối`);
      assert.equal(r.reason, reason);
      assert.ok(REASON_VI[reason], `${reason} phải có câu tiếng Việt cho người dùng`);
    }
  });

  test('validateSubmission: chưa bàn giao gói nào ⇒ từ chối', () => {
    const r = validateSubmission({
      manifest: { game: 'x', version: '2.0', base_sha256: 'a' },
      baseSha256: null, currentVersion: '1.0',
    });
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'no_bundle_issued');
  });

  test('validateSubmission: hợp lệ thì bỏ tiền tố v', () => {
    const r = validateSubmission({
      manifest: { game: 'x', version: 'v2.0', base_sha256: 'a'.repeat(64) },
      baseSha256: 'a'.repeat(64), currentVersion: '1.0',
    });
    assert.equal(r.ok, true);
    assert.equal(r.version, '2.0');
  });
});

describe('ZIP — kiểm bằng công cụ hệ điều hành', () => {
  test('unzip đọc được và CRC đúng', () => {
    const files = [
      { path: 'game/a.mjs', content: 'export const a = 1;\n' },
      { path: 'manifest.json', content: '{"x":1}' },
    ];
    const zip = buildZip(files);
    assert.equal(zip.slice(0, 2).toString(), 'PK');

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-zip-'));
    const p = path.join(dir, 't.zip');
    fs.writeFileSync(p, zip);
    try {
      // `unzip -t` kiểm CRC từng tệp — nếu mã ZIP sai, nó báo lỗi.
      const out = execFileSync('unzip', ['-t', p], { encoding: 'utf8' });
      assert.match(out, /No errors detected/);
      const list = execFileSync('unzip', ['-l', p], { encoding: 'utf8' });
      assert.match(list, /game\/a\.mjs/);
      assert.match(list, /manifest\.json/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

/* --------------------------- 2. bất biến duyệt ----------------------------- */

describe('canApproveSubmission — bất biến', () => {
  const po = { id: 'mem_po', role: 'po', kind: 'human' };
  const dev = { id: 'mem_dev', role: 'dev', kind: 'human' };
  const ai = { id: 'mem_ai', role: 'ai_agent', kind: 'ai' };
  const aiMaintainer = { id: 'mem_aim', role: 'maintainer', kind: 'ai' };
  const sub = { id: 'sub_1', submitted_by: 'mem_k', status: 'in_review' };

  test('PO duyệt được', () => {
    assert.equal(canApproveSubmission({ actor: po, submission: sub, can }).ok, true);
  });

  test('dev không duyệt được', () => {
    const r = canApproveSubmission({ actor: dev, submission: sub, can });
    assert.equal(r.ok, false);
  });

  test('BẤT BIẾN: AI không duyệt được, KỂ CẢ khi vai trò là maintainer', () => {
    for (const actor of [ai, aiMaintainer]) {
      const r = canApproveSubmission({ actor, submission: sub, can });
      assert.equal(r.ok, false);
      assert.equal(r.reason, 'ai_cannot_approve');
    }
    // AI mang vai trò po cũng không — kiểm luôn cho chắc.
    const aiPo = { id: 'mem_aipo', role: 'po', kind: 'ai' };
    assert.equal(canApproveSubmission({ actor: aiPo, submission: sub, can }).reason,
      'ai_cannot_approve');
  });

  test('BẤT BIẾN: PO không tự duyệt bản mình nộp', () => {
    const r = canApproveSubmission({
      actor: po, submission: { ...sub, submitted_by: po.id }, can,
    });
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'cannot_approve_own');
  });

  test('đã quyết định rồi thì không quyết lại', () => {
    for (const status of ['approved', 'rejected']) {
      const r = canApproveSubmission({ actor: po, submission: { ...sub, status }, can });
      assert.equal(r.ok, false);
      assert.equal(r.reason, 'already_decided');
    }
  });

  test('chưa đăng nhập / không có bản nộp', () => {
    assert.equal(canApproveSubmission({ actor: null, submission: sub, can }).reason, 'no_actor');
    assert.equal(canApproveSubmission({ actor: po, submission: null, can }).reason, 'not_found');
  });
});

/* ------------------------------ 3. qua HTTP ------------------------------- */

const ENV = { PORTAL_DB: ':memory:' };
let app;
let base;
const S = {};

after(async () => { if (app) await new Promise((r) => app.server.close(r)); });

async function boot() {
  if (app) return;
  const db = await openDatabase({ env: ENV });
  app = await createPortalServer({ database: db, env: ENV, doSeed: false });
  await new Promise((r) => app.server.listen(8977, '127.0.0.1', r));
  base = 'http://127.0.0.1:8977';
  for (const [key, name, role, kind] of [
    ['dev', 'Dev', 'dev', 'human'],
    ['studio', 'Studio K', 'business', 'human'],
    ['po', 'Portal Admin', 'po', 'human'],
    ['ai', 'AI Reviewer', 'ai_agent', 'ai'],
  ]) {
    const m = await app.portal.addMember({ name, role, kind });
    S[key] = (await app.portal.createSession(m.id)).token;
    S[`${key}_id`] = m.id;
  }
}

const H = (who) => ({ 'x-session': S[who] });
const J = (who) => ({ ...H(who), 'content-type': 'application/json' });

describe('vòng bàn giao qua HTTP', () => {
  test('chưa đăng nhập không tải được gói', async () => {
    await boot();
    const r = await fetch(`${base}/api/games/neon_drift/source`);
    assert.equal(r.status, 401);
  });

  test('dev tải gói: ZIP thật, tên tệp đúng, ghi nhận bàn giao', async () => {
    await boot();
    const r = await fetch(`${base}/api/games/neon_drift/source`, { headers: H('dev') });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'application/zip');
    // Tên tệp phải có version VÀ nói rõ đây là gói chuẩn cổng game — studio
    // cần biết mình đang cầm bản nào, theo cấu trúc nào.
    assert.match(r.headers.get('content-disposition'), /neon_drift-v1\.0-poki\.zip/);

    const buf = Buffer.from(await r.arrayBuffer());
    assert.equal(buf.slice(0, 2).toString(), 'PK');
    assert.ok(buf.length > 5000, `gói phải có nội dung thật, nhận ${buf.length} bytes`);

    const hf = await (await fetch(`${base}/api/games/neon_drift/handoff`)).json();
    assert.equal(hf.latest_issued.version, GAME_CATALOG[0].version);
    assert.match(hf.latest_issued.sha256, /^[0-9a-f]{64}$/);
    assert.equal(hf.target_env, 'staging1');
  });

  test('game khung không có source ⇒ 409 kèm lý do, không trả ZIP rỗng', async () => {
    await boot();
    const r = await fetch(`${base}/api/games/tile_zen/source`, { headers: H('dev') });
    assert.equal(r.status, 409);
    const j = await r.json();
    assert.equal(j.error, 'no_source');
    assert.match(j.message, /khung/);
  });

  test('nộp thiếu manifest / base sai / version không tiến đều 400', async () => {
    await boot();
    const hf = await (await fetch(`${base}/api/games/neon_drift/handoff`)).json();
    const baseSha = hf.latest_issued.sha256;

    const attempt = async (body) => {
      const r = await fetch(`${base}/api/games/neon_drift/submissions`, {
        method: 'POST', headers: J('studio'), body: JSON.stringify(body),
      });
      return { status: r.status, body: await r.json() };
    };

    assert.equal((await attempt({})).status, 400);
    assert.match((await attempt({})).body.error, /manifest/);

    const badBase = await attempt({ manifest: { game: 'neon_drift', version: '2.0', base_sha256: 'sai' } });
    assert.match(badBase.body.error, /base_mismatch/);

    const sameVer = await attempt({ manifest: { game: 'neon_drift', version: '1.0', base_sha256: baseSha } });
    assert.match(sameVer.body.error, /version_same/);
  });

  test('nộp hợp lệ ⇒ 201, in_review, CHƯA đổi version', async () => {
    await boot();
    const hf = await (await fetch(`${base}/api/games/neon_drift/handoff`)).json();
    const baseSha = hf.latest_issued.sha256;

    const r = await fetch(`${base}/api/games/neon_drift/submissions`, {
      method: 'POST', headers: J('studio'),
      body: JSON.stringify({
        manifest: { game: 'neon_drift', version: '2.0', base_sha256: baseSha },
        sha256: 'sha-cua-ban-2-0', file_count: 3, bytes: 20000, target_env: 'staging1',
      }),
    });
    assert.equal(r.status, 201);
    const j = await r.json();
    assert.equal(j.submission.status, 'in_review');
    assert.equal(j.submission.submitted_by, S.studio_id);
    assert.equal(j.status_vi, STATUS_VI.in_review);

    // Điểm mấu chốt: nộp xong KHÔNG có nghĩa là đã lên staging.
    const after = await (await fetch(`${base}/api/games/neon_drift/handoff`)).json();
    assert.equal(after.current_version, hf.current_version,
      'bản chưa duyệt không được đổi version hiện tại');
  });

  test('ba nhánh bị chặn duyệt: dev, AI, tự duyệt bản mình', async () => {
    await boot();
    const hf = await (await fetch(`${base}/api/games/neon_drift/handoff`)).json();
    const baseSha = hf.latest_issued.sha256;
    const sub = await (await fetch(`${base}/api/games/neon_drift/submissions`, {
      method: 'POST', headers: J('studio'),
      body: JSON.stringify({
        manifest: { game: 'neon_drift', version: '2.1', base_sha256: baseSha },
        sha256: 'khac-goc', file_count: 1, bytes: 1,
      }),
    })).json();

    const decide = async (who) => {
      const r = await fetch(`${base}/api/submissions/${sub.submission.id}/decide`, {
        method: 'POST', headers: J(who), body: JSON.stringify({ decision: 'approved' }),
      });
      return r.status;
    };
    assert.equal(await decide('dev'), 403, 'dev không được duyệt');
    assert.equal(await decide('ai'), 403, 'AI không được duyệt');
    assert.equal(await decide('studio'), 403, 'studio tự duyệt bản mình phải bị chặn');
  });

  test('PO duyệt ⇒ approved, ghi ai duyệt, version lên 2.0', async () => {
    await boot();
    const hf = await (await fetch(`${base}/api/games/neon_drift/handoff`)).json();
    const sub = await (await fetch(`${base}/api/games/neon_drift/submissions`, {
      method: 'POST', headers: J('studio'),
      body: JSON.stringify({
        manifest: { game: 'neon_drift', version: '2.0', base_sha256: hf.latest_issued.sha256 },
        sha256: 'sha-2-0', file_count: 3, bytes: 15000,
      }),
    })).json();

    const pending = await (await fetch(`${base}/api/submissions/pending`,
      { headers: H('po') })).json();
    assert.ok(pending.items.some((x) => x.id === sub.submission.id));

    // dev không đọc được hàng chờ
    assert.equal((await fetch(`${base}/api/submissions/pending`, { headers: H('dev') })).status, 403);

    const r = await fetch(`${base}/api/submissions/${sub.submission.id}/decide`, {
      method: 'POST', headers: J('po'), body: JSON.stringify({ decision: 'approved' }),
    });
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.submission.status, 'approved');
    assert.equal(j.submission.decided_by, S.po_id, 'phải ghi ai duyệt');
    assert.match(j.note, /Staging 1/);

    const after = await (await fetch(`${base}/api/games/neon_drift/handoff`)).json();
    assert.equal(after.current_version, '2.0');

    // Duyệt lại lần hai phải bị chặn.
    const again = await fetch(`${base}/api/submissions/${sub.submission.id}/decide`, {
      method: 'POST', headers: J('po'), body: JSON.stringify({ decision: 'approved' }),
    });
    assert.equal(again.status, 403);
  });

  test('từ chối ⇒ version KHÔNG đổi', async () => {
    await boot();
    const hf = await (await fetch(`${base}/api/games/neon_drift/handoff`)).json();
    const before = hf.current_version;
    const sub = await (await fetch(`${base}/api/games/neon_drift/submissions`, {
      method: 'POST', headers: J('studio'),
      body: JSON.stringify({
        manifest: { game: 'neon_drift', version: '3.0', base_sha256: hf.latest_issued.sha256 },
        sha256: 'sha-3-0', file_count: 1, bytes: 1,
      }),
    })).json();
    const r = await fetch(`${base}/api/submissions/${sub.submission.id}/decide`, {
      method: 'POST', headers: J('po'), body: JSON.stringify({ decision: 'rejected' }),
    });
    assert.equal(r.status, 200);
    assert.match((await r.json()).note, /từ chối/i);
    const after = await (await fetch(`${base}/api/games/neon_drift/handoff`)).json();
    assert.equal(after.current_version, before, 'từ chối thì version phải giữ nguyên');
  });

  test('quyết định rác bị 400', async () => {
    await boot();
    const r = await fetch(`${base}/api/submissions/bat-ky/decide`, {
      method: 'POST', headers: J('po'), body: JSON.stringify({ decision: 'chac-chac' }),
    });
    assert.equal(r.status, 400);
  });
});

/* ------------------- gói tải xuống đúng cấu trúc cổng game ----------------- */

describe('gói tải xuống theo cấu trúc cổng game', () => {
  test('ZIP có index.html + game.js + manifest.json, không còn game/*.mjs', async () => {
    await boot();
    const r = await fetch(`${base}/api/games/neon_drift/source`, { headers: H('dev') });
    const buf = Buffer.from(await r.arrayBuffer());

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-dl-'));
    const zipPath = path.join(dir, 'g.zip');
    fs.writeFileSync(zipPath, buf);
    try {
      const list = execFileSync('unzip', ['-l', zipPath], { encoding: 'utf8' });
      for (const f of ['index.html', 'game.js', 'manifest.json']) {
        assert.match(list, new RegExp(f.replace('.', '\\.')), `thiếu ${f}`);
      }
      assert.doesNotMatch(list, /game\/neon-drift/, 'không còn cấu trúc nguồn thô cũ');

      execFileSync('unzip', ['-o', '-q', zipPath, '-d', path.join(dir, 'x')]);
      const html = fs.readFileSync(path.join(dir, 'x', 'index.html'), 'utf8');
      assert.doesNotMatch(html, /(src|href)="\//, 'không đường dẫn tuyệt đối');
      assert.doesNotMatch(html, /<script(?![^>]*src)/i, 'không script inline');

      // Lệnh studio sẽ chạy ngay sau khi giải nén.
      const verify = execFileSync('sha256sum', ['-c', 'SHA256.txt'],
        { cwd: path.join(dir, 'x'), encoding: 'utf8' });
      assert.match(verify, /OK/);
      assert.doesNotMatch(verify, /FAILED/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
