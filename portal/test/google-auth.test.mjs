/**
 * Test cho đăng nhập Google + duyệt vai trò.
 *
 * Trọng tâm KHÔNG phải "luồng chạy được" mà là "không ai tự nâng được quyền".
 * Ba nhóm:
 *   1. Hàm thuần (không mạng): quyết định vai trò, kiểm id_token, chuẩn hoá email.
 *   2. Luồng HTTP đầy đủ với `fetchImpl` giả — không chạm Google thật.
 *   3. Bất biến bảo mật: người chưa duyệt không duyệt được ai; PO không tự
 *      duyệt/từ chối chính mình; đăng nhập demo phải tắt khi có OAuth thật.
 */

import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  googleConfig, authorizeUrl, decideNewMember, validateIdToken,
  normalizeEmail, codeChallenge, decodeJwtPayload, GOOGLE_SCOPES,
} from '../../portal/lib/google.mjs';
import { openDatabase } from '../../portal/lib/sql.mjs';
import { createPortalServer } from '../../portal/server.mjs';

/* ------------------------------- 1. hàm thuần ------------------------------ */

describe('Google — hàm thuần', () => {
  test('chỉ xin phạm vi danh tính, không xin Gmail/Drive', () => {
    assert.equal(GOOGLE_SCOPES, 'openid email profile');
    assert.doesNotMatch(GOOGLE_SCOPES, /gmail|drive|calendar|sheets/i);
  });

  test('bật chỉ khi có ĐỦ client id và secret', () => {
    assert.equal(googleConfig({}).enabled, false);
    assert.equal(googleConfig({ GOOGLE_CLIENT_ID: 'x' }).enabled, false);
    const ok = googleConfig({ GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'y' });
    assert.equal(ok.enabled, true);
    assert.deepEqual(ok.missing, []);
    assert.match(ok.redirectUri, /\/auth\/google\/callback$/);
  });

  test('URL uỷ quyền có state + PKCE', () => {
    const config = googleConfig({
      GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'sec', PORTAL_BASE_URL: 'https://p.dev',
    });
    const u = new URL(authorizeUrl({ config, state: 's'.repeat(32), codeChallenge: 'CH' }));
    assert.equal(u.origin, 'https://accounts.google.com');
    assert.equal(u.searchParams.get('state'), 's'.repeat(32));
    assert.equal(u.searchParams.get('code_challenge'), 'CH');
    assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
    assert.equal(u.searchParams.get('redirect_uri'), 'https://p.dev/auth/google/callback');
  });

  test('PKCE: challenge là base64url(sha256(verifier))', () => {
    assert.match(codeChallenge('abc'), /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(codeChallenge('abc'), codeChallenge('abd'));
    assert.equal(codeChallenge('abc'), codeChallenge('abc'));
  });

  test('BẤT BIẾN: người mới LUÔN là business + pending', () => {
    const d = decideNewMember({ email: 'a@b.co', name: 'A' });
    assert.equal(d.role, 'business');
    assert.equal(d.status, 'pending');
  });

  test('BẤT BIẾN: email nằm trong PORTAL_OWNER_EMAILS cũng KHÔNG được cấp po', () => {
    const d = decideNewMember({
      email: 'lexuankhanh1612@gmail.com', name: 'K',
      ownerEmails: ['lexuankhanh1612@gmail.com'],
    });
    assert.equal(d.ok, true);
    assert.equal(d.role, 'business', 'env không bao giờ tự cấp quyền PO');
    assert.equal(d.status, 'pending');
    assert.match(d.note, /PO bấm duyệt/);
  });

  test('chuẩn hoá email: hoa/thường, khoảng trắng; từ chối rác', () => {
    assert.equal(normalizeEmail('  A@B.CO '), 'a@b.co');
    assert.equal(normalizeEmail('khong-phai-email'), '');
    assert.equal(normalizeEmail(''), '');
    assert.equal(normalizeEmail(null), '');
    assert.equal(decideNewMember({ email: 'rac' }).ok, false);
  });

  test('id_token: kiểm aud, email_verified, email hợp lệ', () => {
    const base = { email: 'a@b.co', email_verified: true, aud: 'cid', name: 'A' };
    assert.equal(validateIdToken({ payload: base, clientId: 'cid' }).ok, true);
    assert.equal(validateIdToken({ payload: { ...base, aud: 'khac' }, clientId: 'cid' }).ok, false);
    assert.equal(validateIdToken({ payload: { ...base, email_verified: false }, clientId: 'cid' }).ok, false);
    assert.equal(validateIdToken({ payload: { ...base, email: 'rac' }, clientId: 'cid' }).ok, false);
    assert.equal(validateIdToken({ payload: null, clientId: 'cid' }).ok, false);
  });

  test('decodeJwtPayload: giải mã đúng, trả null với rác', () => {
    const payload = { email: 'x@y.z', sub: '1' };
    const jwt = `h.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.s`;
    assert.deepEqual(decodeJwtPayload(jwt), payload);
    assert.equal(decodeJwtPayload('khong-phai-jwt'), null);
    assert.equal(decodeJwtPayload(''), null);
  });
});

/* ------------------------------- 2. luồng HTTP ----------------------------- */

const ENV = {
  GOOGLE_CLIENT_ID: 'cid.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'sec',
  PORTAL_BASE_URL: 'http://127.0.0.1:8971',
  PORTAL_OWNER_EMAILS: 'lexuankhanh1612@gmail.com',
  PORTAL_DB: ':memory:',
};

/** Email mà Google "trả về" trong lần chạy này — đổi được giữa các test. */
let googleEmail = 'nguoimoi@gmail.com';
let googleVerified = true;

const fakeFetch = async (url) => {
  if (String(url).includes('oauth2.googleapis.com/token')) {
    const payload = Buffer.from(JSON.stringify({
      email: googleEmail, email_verified: googleVerified, name: 'Người Mới',
      sub: 'sub-1', aud: 'cid.apps.googleusercontent.com',
    })).toString('base64url');
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ access_token: 'at', id_token: `h.${payload}.s` }),
    };
  }
  throw new Error(`Test không được gọi mạng: ${url}`);
};

let app;
let base;
let poSession;

async function bootOnce() {
  if (app) return;
  const db = await openDatabase({ env: ENV });
  app = await createPortalServer({ database: db, env: ENV, fetchImpl: fakeFetch, doSeed: false });
  await new Promise((r) => app.server.listen(8971, '127.0.0.1', r));
  base = 'http://127.0.0.1:8971';
  const po = await app.portal.addMember({ name: 'Khanh PO', role: 'po', kind: 'human' });
  poSession = await app.portal.createSession(po.id);
}

after(async () => { if (app) await new Promise((r) => app.server.close(r)); });

/** Chạy trọn một lần đăng nhập Google, trả về response của callback. */
async function doLogin() {
  await bootOnce();
  const r1 = await fetch(`${base}/auth/google`, { redirect: 'manual' });
  const u = new URL(r1.headers.get('location'));
  const state = u.searchParams.get('state');
  return fetch(`${base}/auth/google/callback?code=ma&state=${state}`, {
    redirect: 'manual', headers: { cookie: `mp_oauth_state=${state}` },
  });
}

describe('Google — luồng HTTP', () => {
  test('/auth/google → 302 sang Google, state đủ mạnh, cookie HttpOnly', async () => {
    await bootOnce();
    const r = await fetch(`${base}/auth/google`, { redirect: 'manual' });
    assert.equal(r.status, 302);
    const loc = r.headers.get('location');
    assert.match(loc, /^https:\/\/accounts\.google\.com\//);
    const state = new URL(loc).searchParams.get('state');
    assert.match(state, /^[A-Za-z0-9_-]{24,}$/);
    const cookies = r.headers.getSetCookie().join(';');
    assert.match(cookies, /mp_oauth_state=.*HttpOnly/);
    assert.match(cookies, /mp_pkce=.*HttpOnly/);
  });

  test('callback tạo thành viên business + pending', async () => {
    googleEmail = 'moi1@gmail.com';
    const r = await doLogin();
    assert.equal(r.status, 302);
    assert.match(r.headers.get('location'), /login=new/);
    const m = await app.portal.memberByEmail('moi1@gmail.com');
    assert.ok(m, 'phải tạo thành viên');
    assert.equal(m.role, 'business');
    assert.equal(m.status, 'pending');
    assert.equal(m.auth_provider, 'google');
  });

  test('email chưa xác minh bị từ chối', async () => {
    googleEmail = 'chuaxacminh@gmail.com';
    googleVerified = false;
    const r = await doLogin();
    assert.match(r.headers.get('location'), /auth_error=email_not_verified/);
    assert.equal(await app.portal.memberByEmail('chuaxacminh@gmail.com'), null);
    googleVerified = true;
  });

  test('state dùng lại bị chặn (chống replay)', async () => {
    await bootOnce();
    const r1 = await fetch(`${base}/auth/google`, { redirect: 'manual' });
    const state = new URL(r1.headers.get('location')).searchParams.get('state');
    const first = await fetch(`${base}/auth/google/callback?code=m&state=${state}`, {
      redirect: 'manual', headers: { cookie: `mp_oauth_state=${state}` },
    });
    assert.match(first.headers.get('location'), /login=/);
    const again = await fetch(`${base}/auth/google/callback?code=m&state=${state}`, {
      redirect: 'manual', headers: { cookie: `mp_oauth_state=${state}` },
    });
    assert.match(again.headers.get('location'), /auth_error/);
  });

  test('thiếu cookie state ⇒ từ chối', async () => {
    await bootOnce();
    const r1 = await fetch(`${base}/auth/google`, { redirect: 'manual' });
    const state = new URL(r1.headers.get('location')).searchParams.get('state');
    const r = await fetch(`${base}/auth/google/callback?code=m&state=${state}`, { redirect: 'manual' });
    assert.match(r.headers.get('location'), /auth_error=no_state_cookie/);
  });

  test('đăng nhập lần hai KHÔNG tạo trùng', async () => {
    googleEmail = 'moi1@gmail.com';
    const before = (await app.portal.members()).length;
    const r = await doLogin();
    assert.match(r.headers.get('location'), /login=ok/);
    assert.equal((await app.portal.members()).length, before);
  });
});

/* --------------------------- 3. bất biến bảo mật --------------------------- */

describe('duyệt vai trò — bất biến bảo mật', () => {
  test('BẤT BIẾN: đăng nhập demo TẮT khi có Google, và /api/login bị chặn', async () => {
    await bootOnce();
    const mode = await (await fetch(`${base}/api/auth/mode`)).json();
    assert.equal(mode.google_enabled, true);
    assert.equal(mode.demo_login, false,
      'còn demo_login thì ai cũng chọn được Project Owner từ danh sách');

    // Đây là lỗ hổng thật đã suýt lọt: điều kiện cũ chỉ xét GitHub.
    const po = (await app.portal.members()).find((m) => m.role === 'po');
    const r = await fetch(`${base}/api/login`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ member_id: po.id }),
    });
    assert.equal(r.status, 403, 'phải chặn, không được cấp phiên PO');
  });

  test('người chưa duyệt KHÔNG duyệt được ai (403)', async () => {
    googleEmail = 'chuaduyet@gmail.com';
    await doLogin();
    const me = await app.portal.memberByEmail('chuaduyet@gmail.com');
    const sess = await app.portal.createSession(me.id);
    const po = (await app.portal.members()).find((m) => m.role === 'po');
    const r = await fetch(`${base}/api/members/${po.id}/approve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-session': sess.token },
      body: JSON.stringify({ role: 'po' }),
    });
    assert.equal(r.status, 403);
  });

  test('PO duyệt được, và ghi lại ai duyệt', async () => {
    googleEmail = 'duocduyet@gmail.com';
    await doLogin();
    const m = await app.portal.memberByEmail('duocduyet@gmail.com');
    const po = (await app.portal.members()).find((x) => x.role === 'po');
    const r = await fetch(`${base}/api/members/${m.id}/approve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-session': poSession.token },
      body: JSON.stringify({ role: 'dev' }),
    });
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.member.role, 'dev');
    assert.equal(j.member.status, 'active');
    assert.equal(j.member.approved_by, po.id);
  });

  test('vai trò không tồn tại bị từ chối 400 (không ghi bừa)', async () => {
    const m = await app.portal.memberByEmail('duocduyet@gmail.com');
    const r = await fetch(`${base}/api/members/${m.id}/approve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-session': poSession.token },
      body: JSON.stringify({ role: 'superadmin' }),
    });
    assert.equal(r.status, 400);
    assert.equal((await app.portal.getMember(m.id)).role, 'dev', 'không được đổi');
  });

  test('PO không tự duyệt và không tự từ chối chính mình', async () => {
    const po = (await app.portal.members()).find((x) => x.role === 'po');
    for (const verb of ['approve', 'reject']) {
      const r = await fetch(`${base}/api/members/${po.id}/${verb}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-session': poSession.token },
        body: JSON.stringify({ role: 'business' }),
      });
      assert.equal(r.status, 400, `${verb} chính mình phải bị chặn`);
    }
  });

  test('người bị từ chối không mở được phiên mới', async () => {
    googleEmail = 'bituchoi@gmail.com';
    await doLogin();
    const m = await app.portal.memberByEmail('bituchoi@gmail.com');
    await fetch(`${base}/api/members/${m.id}/reject`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-session': poSession.token },
    });
    const r = await doLogin();
    assert.match(r.headers.get('location'), /auth_error=rejected/);
  });

  test('hàng chờ chỉ trả người pending, và chỉ PO đọc được', async () => {
    const r = await fetch(`${base}/api/members/pending`, {
      headers: { 'x-session': poSession.token },
    });
    assert.equal(r.status, 200);
    const j = await r.json();
    for (const m of j.items) assert.equal(m.status, 'pending');

    const dev = await app.portal.memberByEmail('duocduyet@gmail.com');
    const devSess = await app.portal.createSession(dev.id);
    const denied = await fetch(`${base}/api/members/pending`, {
      headers: { 'x-session': devSess.token },
    });
    assert.equal(denied.status, 403);
  });
});

/* ------------------------------------------------------------------------ *
 * LỖI KIỂU SỐ TRÊN POSTGRES — cùng họ với lỗi bigint của `count(*)`.
 *
 * `INTEGER` của Postgres là int4 (tối đa 2 147 483 647). Mili-giây hiện tại
 * ~1 795 000 000 000, vượt xa ngưỡng ⇒ mọi INSERT ném "out of range for type
 * integer". SQLite không phân biệt kiểu số nên test local vẫn xanh trong khi
 * production không đăng nhập được.
 * ------------------------------------------------------------------------ */
import fs from 'node:fs';
import path from 'node:path';

describe('kiểu số phải chịu được timestamp mili-giây', () => {
  test('bảng oauth_states dùng BIGINT cho created_at', () => {
    const src = fs.readFileSync(path.join(import.meta.dirname, '..', 'server.mjs'), 'utf8');
    const block = src.match(/CREATE TABLE IF NOT EXISTS oauth_states[\s\S]{0,220}/);
    assert.ok(block, 'phải tìm thấy DDL của oauth_states');
    assert.match(block[0], /created_at\s+BIGINT/i,
      'INTEGER chỉ tới 2.1 tỷ; mili-giây là 1.79 nghìn tỷ');
    assert.doesNotMatch(block[0], /created_at\s+INTEGER/i);
  });

  test('bảng passcode_attempts cũng dùng BIGINT cho reset_at', () => {
    const src = fs.readFileSync(path.join(import.meta.dirname, '..', 'server.mjs'), 'utf8');
    const block = src.match(/CREATE TABLE IF NOT EXISTS passcode_attempts[\s\S]{0,200}/);
    assert.ok(block, 'phải tìm thấy DDL của passcode_attempts');
    assert.match(block[0], /reset_at\s+(BIGINT|INTEGER)/i);
    // reset_at = now + 10 phút ⇒ cũng là mili-giây, cũng vượt int4.
    assert.match(block[0], /reset_at\s+BIGINT/i,
      'reset_at là mili-giây nên cũng phải BIGINT');
  });

  test('mili-giây hiện tại THẬT SỰ vượt int4 — không phải lo xa', () => {
    assert.ok(Date.now() > 2147483647,
      'nếu điều này sai thì máy đang chạy trước năm 1970');
  });
});
