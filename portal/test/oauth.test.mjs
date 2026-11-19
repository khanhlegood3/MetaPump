/**
 * OAuth GitHub. Trọng tâm: ba thứ nếu sai thì cả hệ quyền vô nghĩa —
 * state (CSRF), kiểm org, và KHÔNG tự cấp vai trò `po`.
 *
 * Không test nào chạm mạng: mọi lời gọi GitHub đều qua `fetchImpl` bơm vào.
 */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createPortalServer } from '../server.mjs';
import { newDb } from './_pg.mjs';
import {
  oauthConfig, authorizeUrl, validateCallback, isValidState, roleOnFirstLogin,
  checkOrgMembership, OAUTH_SCOPES, REASON_VI,
} from '../lib/oauth.mjs';

/* ------------------------------------------------------------ hàm thuần */

describe('cấu hình', () => {
  test('thiếu bất kỳ biến nào ⇒ TẮT hẳn, và nói rõ thiếu gì', () => {
    const c = oauthConfig({});
    assert.equal(c.enabled, false);
    assert.deepEqual(c.missing, ['GITHUB_OAUTH_CLIENT_ID', 'GITHUB_OAUTH_CLIENT_SECRET', 'PORTAL_OAUTH_ORG']);
  });

  test('chỉ thiếu org vẫn là tắt — không cho "đăng nhập được mà không kiểm org"', () => {
    const c = oauthConfig({ GITHUB_OAUTH_CLIENT_ID: 'a', GITHUB_OAUTH_CLIENT_SECRET: 'b' });
    assert.equal(c.enabled, false);
    assert.deepEqual(c.missing, ['PORTAL_OAUTH_ORG']);
  });

  test('đủ ba biến ⇒ bật', () => {
    const c = oauthConfig({ GITHUB_OAUTH_CLIENT_ID: 'a', GITHUB_OAUTH_CLIENT_SECRET: 'b', PORTAL_OAUTH_ORG: 'org' });
    assert.equal(c.enabled, true);
    assert.deepEqual(c.missing, []);
  });

  test('redirect_uri suy từ PORTAL_BASE_URL, bỏ dấu / cuối', () => {
    const c = oauthConfig({
      GITHUB_OAUTH_CLIENT_ID: 'a', GITHUB_OAUTH_CLIENT_SECRET: 'b', PORTAL_OAUTH_ORG: 'o',
      PORTAL_BASE_URL: 'https://portal.example.org/',
    });
    assert.equal(c.redirectUri, 'https://portal.example.org/auth/github/callback');
  });
});

describe('URL uỷ quyền', () => {
  const config = oauthConfig({
    GITHUB_OAUTH_CLIENT_ID: 'cid', GITHUB_OAUTH_CLIENT_SECRET: 'cs', PORTAL_OAUTH_ORG: 'o',
    PORTAL_BASE_URL: 'https://p.example',
  });
  const url = new URL(authorizeUrl({ config, state: 'abc123' }));

  test('trỏ đúng endpoint GitHub', () => {
    assert.equal(url.origin + url.pathname, 'https://github.com/login/oauth/authorize');
  });

  test('có đủ client_id, state, redirect_uri', () => {
    assert.equal(url.searchParams.get('client_id'), 'cid');
    assert.equal(url.searchParams.get('state'), 'abc123');
    assert.equal(url.searchParams.get('redirect_uri'), 'https://p.example/auth/github/callback');
  });

  test('scope tối thiểu, tắt tự đăng ký', () => {
    assert.equal(url.searchParams.get('scope'), OAUTH_SCOPES);
    assert.equal(url.searchParams.get('allow_signup'), 'false');
  });

  test('KHÔNG chứa client_secret — secret không bao giờ ra trình duyệt', () => {
    assert.equal(authorizeUrl({ config, state: 'x' }).includes('cs'), false);
    assert.equal(authorizeUrl({ config, state: 'x' }).includes('client_secret'), false);
  });
});

describe('state — chống CSRF', () => {
  test('state hợp lệ phải dài và chỉ chứa ký tự an toàn', () => {
    assert.equal(isValidState('a'.repeat(30)), true);
    assert.equal(isValidState('short'), false);
    assert.equal(isValidState('a'.repeat(30) + '!'), false);
    assert.equal(isValidState(undefined), false);
    assert.equal(isValidState(''), false);
  });

  test('state khớp ⇒ ok', () => {
    const s = 'A'.repeat(28);
    assert.equal(validateCallback({ stateFromQuery: s, stateFromCookie: s, code: 'c' }).ok, true);
  });

  test('state lệch ⇒ từ chối', () => {
    const r = validateCallback({ stateFromQuery: 'A'.repeat(28), stateFromCookie: 'B'.repeat(28), code: 'c' });
    assert.equal(r.reason, 'state_mismatch');
  });

  test('thiếu cookie state ⇒ từ chối (kể cả khi query có state)', () => {
    const r = validateCallback({ stateFromQuery: 'A'.repeat(28), stateFromCookie: null, code: 'c' });
    assert.equal(r.reason, 'no_state_cookie');
  });

  test('thiếu code ⇒ từ chối', () => {
    const s = 'A'.repeat(28);
    assert.equal(validateCallback({ stateFromQuery: s, stateFromCookie: s, code: null }).reason, 'missing_code');
  });

  test('state độ dài khác nhau ⇒ từ chối, không so lệch', () => {
    const r = validateCallback({ stateFromQuery: 'A'.repeat(28), stateFromCookie: 'A'.repeat(20), code: 'c' });
    assert.equal(r.reason, 'state_mismatch');
  });
});

describe('vai trò khi đăng nhập lần đầu', () => {
  test('LUÔN là business — không có ngoại lệ', () => {
    assert.equal(roleOnFirstLogin(), 'business');
    assert.equal(roleOnFirstLogin({ login: 'lexuankhanh1612' }), 'business');
    assert.equal(roleOnFirstLogin({ admin: true }), 'business');
  });
});

describe('kiểm tư cách thành viên org', () => {
  const mk = (status) => async () => ({ status, ok: status < 400, json: async () => ({}), text: async () => '' });

  test('204 ⇒ là thành viên', async () => {
    assert.equal((await checkOrgMembership({ token: 't', org: 'o', login: 'u', fetchImpl: mk(204) })).member, true);
  });

  test('404 ⇒ không phải thành viên', async () => {
    const r = await checkOrgMembership({ token: 't', org: 'o', login: 'u', fetchImpl: mk(404) });
    assert.equal(r.member, false);
    assert.equal(r.reason, 'not_member');
  });

  test('403/401 ⇒ cannot_verify, KHÔNG được coi là thành viên', async () => {
    for (const s of [401, 403]) {
      const r = await checkOrgMembership({ token: 't', org: 'o', login: 'u', fetchImpl: mk(s) });
      assert.equal(r.member, false);
      assert.equal(r.reason, 'cannot_verify');
    }
  });

  test('không có org cấu hình ⇒ từ chối', async () => {
    const r = await checkOrgMembership({ token: 't', org: '', login: 'u', fetchImpl: mk(204) });
    assert.equal(r.member, false);
  });

  test('login có ký tự lạ được encode vào URL', async () => {
    let seen = '';
    await checkOrgMembership({
      token: 't', org: 'org name', login: 'a b',
      fetchImpl: async (url) => { seen = url; return { status: 404 }; },
    });
    assert.equal(seen.includes('org%20name'), true);
    assert.equal(seen.includes('a%20b'), true);
  });
});

describe('thông điệp lỗi', () => {
  test('mọi lý do từ chối đều có câu tiếng Việt', () => {
    for (const k of ['missing_code', 'bad_state_format', 'no_state_cookie', 'state_mismatch', 'not_member', 'cannot_verify']) {
      assert.ok(REASON_VI[k] && REASON_VI[k].length > 10, `thiếu thông điệp cho ${k}`);
    }
  });
});

/* ------------------------------------------------------- tích hợp HTTP */

function fakeGithub({ member = true, exchangeOk = true } = {}) {
  const calls = [];
  const impl = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET' });
    const mk = (status, obj) => ({ ok: status < 400, status, json: async () => obj, text: async () => JSON.stringify(obj) });
    if (url.includes('login/oauth/access_token')) {
      return exchangeOk
        ? mk(200, { access_token: 'gho_test' })
        : mk(200, { error: 'bad_verification_code', error_description: 'sai' });
    }
    if (url.endsWith('/user')) return mk(200, { login: 'tester', name: 'Tester', id: 7, avatar_url: '' });
    if (url.includes('/orgs/')) return { ok: member, status: member ? 204 : 404, json: async () => ({}), text: async () => '' };
    return mk(404, {});
  };
  return { impl, calls };
}

const ENV = {
  GITHUB_OAUTH_CLIENT_ID: 'cid',
  GITHUB_OAUTH_CLIENT_SECRET: 'csecret',
  PORTAL_OAUTH_ORG: 'metapump-org',
  PORTAL_BASE_URL: 'http://127.0.0.1:9001',
};

let app;
let base;
before(async () => {
  const fake = fakeGithub({ member: true });
  app = await createPortalServer({ database: await newDb(), env: ENV, fetchImpl: fake.impl });
  app.fake = fake;
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${app.server.address().port}`;
});
after(async () => { app.server.close(); await app.portal.close(); });

const noRedirect = (u, o = {}) => fetch(u, { ...o, redirect: 'manual' });

describe('luồng OAuth qua HTTP', () => {
  test('/api/auth/mode báo OAuth bật và org', async () => {
    const r = await (await fetch(base + '/api/auth/mode')).json();
    assert.equal(r.oauth_enabled, true);
    assert.equal(r.org, 'metapump-org');
    assert.equal(r.demo_login, false, 'khi OAuth bật thì đăng nhập demo phải tắt');
  });

  test('/auth/github chuyển hướng kèm state cookie HttpOnly', async () => {
    const r = await noRedirect(base + '/auth/github');
    assert.equal(r.status, 302);
    assert.ok(r.headers.get('location').startsWith('https://github.com/login/oauth/authorize'));
    const sc = r.headers.get('set-cookie') || '';
    assert.match(sc, /mp_oauth_state=/);
    assert.match(sc, /HttpOnly/);
    assert.match(sc, /SameSite=Lax/);
  });

  test('luồng đủ: thành viên org ⇒ tạo phiên, vai trò business', async () => {
    const start = await noRedirect(base + '/auth/github');
    const state = new URL(start.headers.get('location')).searchParams.get('state');
    const ck = start.headers.get('set-cookie').split(';')[0];

    const cb = await noRedirect(`${base}/auth/github/callback?code=abc&state=${state}`, { headers: { cookie: ck } });
    assert.equal(cb.status, 302);
    assert.match(cb.headers.get('location'), /login=ok/);

    const session = (cb.headers.get('set-cookie') || '').split(';')[0];
    const me = await (await fetch(base + '/api/me', { headers: { cookie: session } })).json();
    assert.equal(me.actor.name, 'Tester');
    assert.equal(me.actor.role, 'business', 'không được tự cấp quyền cao hơn');
    assert.equal(me.actor.kind, 'human');
    assert.equal(me.actions.includes('gate.sign'), false);
    assert.equal(me.actions.includes('pr.merge'), false);
  });

  test('state dùng lại lần hai bị từ chối', async () => {
    const start = await noRedirect(base + '/auth/github');
    const state = new URL(start.headers.get('location')).searchParams.get('state');
    const ck = start.headers.get('set-cookie').split(';')[0];
    await noRedirect(`${base}/auth/github/callback?code=abc&state=${state}`, { headers: { cookie: ck } });
    const replay = await noRedirect(`${base}/auth/github/callback?code=abc&state=${state}`, { headers: { cookie: ck } });
    const u = new URL(replay.headers.get('location'), base);
    assert.equal(u.searchParams.get('auth_error'), 'state_mismatch');
  });

  test('không có cookie state ⇒ từ chối, KHÔNG gọi GitHub', async () => {
    const before = app.fake.calls.length;
    const start = await noRedirect(base + '/auth/github');
    const state = new URL(start.headers.get('location')).searchParams.get('state');
    const cb = await noRedirect(`${base}/auth/github/callback?code=abc&state=${state}`);
    const u = new URL(cb.headers.get('location'), base);
    assert.equal(u.searchParams.get('auth_error'), 'no_state_cookie');
    assert.equal(app.fake.calls.length, before + 0, 'không được gọi exchange khi state sai');
  });

  test('đăng nhập demo bị TẮT khi OAuth bật — đây là lỗ hổng nếu để mở', async () => {
    const r = await fetch(base + '/api/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ member_id: 'bat-ky' }),
    });
    assert.equal(r.status, 403);
    assert.equal((await r.json()).error, 'demo_login_disabled');
  });
});

describe('luồng thất bại', () => {
  test('không phải thành viên org ⇒ không có phiên', async () => {
    const fake = fakeGithub({ member: false });
    const srv = await createPortalServer({ database: await newDb(), env: ENV, fetchImpl: fake.impl });
    await new Promise((r) => srv.server.listen(0, '127.0.0.1', r));
    const b2 = `http://127.0.0.1:${srv.server.address().port}`;

    const start = await noRedirect(b2 + '/auth/github');
    const state = new URL(start.headers.get('location')).searchParams.get('state');
    const ck = start.headers.get('set-cookie').split(';')[0];
    const cb = await noRedirect(`${b2}/auth/github/callback?code=abc&state=${state}`, { headers: { cookie: ck } });
    const u = new URL(cb.headers.get('location'), b2);
    assert.equal(u.searchParams.get('auth_error'), 'not_member');
    assert.equal((cb.headers.get('set-cookie') || '').includes('mp_session'), false);

    srv.server.close(); await srv.portal.close();
  });

  test('đổi code thất bại ⇒ exchange_failed, không lộ chi tiết GitHub', async () => {
    const fake = fakeGithub({ exchangeOk: false });
    const srv = await createPortalServer({ database: await newDb(), env: ENV, fetchImpl: fake.impl });
    await new Promise((r) => srv.server.listen(0, '127.0.0.1', r));
    const b2 = `http://127.0.0.1:${srv.server.address().port}`;
    const start = await noRedirect(b2 + '/auth/github');
    const state = new URL(start.headers.get('location')).searchParams.get('state');
    const ck = start.headers.get('set-cookie').split(';')[0];
    const cb = await noRedirect(`${b2}/auth/github/callback?code=abc&state=${state}`, { headers: { cookie: ck } });
    const u = new URL(cb.headers.get('location'), b2);
    assert.equal(u.searchParams.get('auth_error'), 'exchange_failed');
    assert.equal(u.searchParams.get('auth_msg').includes('bad_verification_code'), false);
    srv.server.close(); await srv.portal.close();
  });

  test('OAuth chưa cấu hình ⇒ /auth/github trả 503 kèm danh sách thiếu', async () => {
    const srv = await createPortalServer({ database: await newDb(), env: {} });
    await new Promise((r) => srv.server.listen(0, '127.0.0.1', r));
    const b2 = `http://127.0.0.1:${srv.server.address().port}`;
    const r = await noRedirect(b2 + '/auth/github');
    assert.equal(r.status, 503);
    srv.server.close(); await srv.portal.close();
  });
});
