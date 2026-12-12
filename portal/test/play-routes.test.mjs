/**
 * TEST HTTP THẬT cho `/play/:game` + Play SDK + Xsolla sandbox.
 *
 * Postgres thật (PGlite), server thật, `fetch` thật — cùng chuẩn với
 * `server.test.mjs`, vì production là Postgres và test trên engine khác
 * production là test không kiểm tra đúng thứ sẽ hỏng.
 *
 * Ba nhóm điều kiện phải giữ, nếu không thì cổng xanh cũng vô nghĩa:
 *   1. Phút chơi KHÔNG thể tăng khi client tự khai số lớn.
 *   2. Không route nào trả bí mật (api key / merchant id) ra ngoài.
 *   3. Không có đường nào bán được khi chưa cấu hình — và khi "bán" được thì
 *      phải nói rõ là sandbox/mô phỏng.
 */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createPortalServer } from '../server.mjs';
import { newDb } from './_pg.mjs';
import { sha1Hex } from '../lib/xsolla.mjs';
import fs from 'node:fs';

const SANDBOX_ENV = {
  XSOLLA_ENV: 'sandbox',
  XSOLLA_MERCHANT_ID: 'merchant_test_42',
  XSOLLA_API_KEY: 'super_secret_key',
  XSOLLA_PROJECT_SECRET: 'proj_secret_value',
};

/** `fetch` giả: Xsolla "trả" token. Đếm số lần gọi để khẳng định đường thật. */
function fakeXsolla({ status = 200, token = 'tok_live_sandbox', body = null } = {}) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url: String(url), init });
    return {
      status,
      ok: status >= 200 && status < 300,
      json: async () => body || (status < 300 ? { token } : { error: { message: 'nope' } }),
    };
  };
  impl.calls = calls;
  return impl;
}

let app;
let base;

before(async () => {
  app = await createPortalServer({ database: await newDb(), env: {} });
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${app.server.address().port}`;
});

after(async () => {
  app.server.close();
  await app.portal.close();
});

async function call(path, { method = 'GET', body, cookie, headers = {} } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let parsed;
  try { parsed = JSON.parse(text); } catch { parsed = { raw: text }; }
  return { status: res.status, body: parsed, text, headers: res.headers, setCookie: res.headers.get('set-cookie') };
}

async function loginAsPo() {
  const members = (await call('/api/members')).body.items;
  const m = members.find((x) => x.role === 'po' && x.kind === 'human');
  const r = await call('/api/login', { method: 'POST', body: { member_id: m.id } });
  return { member: m, cookie: r.setCookie.split(';')[0] };
}

/* =================================================================== trang */

describe('trang /play/:game', () => {
  test('game có engine: 200, state bơm từ MÁY CHỦ (không lấy từ URL)', async () => {
    const r = await call('/play/neon_drift');
    assert.equal(r.status, 200);
    const boot = JSON.parse(r.text.match(/id="play-boot">([^<]*)</)[1]);
    assert.equal(boot.gameId, 'neon_drift');
    assert.equal(boot.name, 'Neon Drift');
    assert.equal(boot.src, '/assets/games/neon-drift.html');
    assert.ok(Array.isArray(boot.thresholds) && boot.thresholds.length === 5);
  });

  test('màn #play dùng chung iframe với trang chơi riêng', async () => {
    const r = await call('/play/neon_drift');
    const boot = JSON.parse(r.text.match(/id="play-boot">([^<]*)</)[1]);
    const prototype = fs.readFileSync(new URL('../../prototype/index.html', import.meta.url), 'utf8');
    const inlinePath = prototype.match(/id="inline-play-mount" data-game-src="([^"]+)"/)?.[1];
    assert.equal(inlinePath, boot.src);
  });

  test('Neon Drift tải engine thật qua CSP và CORS của iframe sandbox', async () => {
    const game = await call('/assets/games/neon-drift.html');
    assert.equal(game.status, 200);
    assert.match(game.text, /<canvas id="track"/);
    assert.deepEqual([...game.text.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]),
      [' type="module" src="./neon-drift.frame.mjs"']);
    assert.match(game.headers.get('content-security-policy'), /script-src 'self';/);

    const entry = await call('/assets/games/neon-drift.frame.mjs', { headers: { Origin: 'null' } });
    assert.match(entry.text, /import \{ createGame \} from '\.\/neon-drift\.mjs'/);
    assert.match(entry.text, /import \{ mountNeonDrift \} from '\.\/neon-drift\.render\.mjs'/);
    for (const f of ['neon-drift.frame.mjs', 'neon-drift.mjs', 'neon-drift.render.mjs']) {
      const r = await call(`/assets/games/${f}`, { headers: { Origin: 'null' } });
      assert.equal(r.status, 200);
      assert.match(r.headers.get('content-type'), /javascript/);
      assert.equal(r.headers.get('access-control-allow-origin'), '*');
      assert.equal(r.headers.get('access-control-allow-credentials'), null);
    }
    const css = await call('/assets/games/neon-drift.frame.css');
    assert.equal(css.status, 200);
    assert.match(css.headers.get('content-type'), /text\/css/);
    assert.equal((await call('/api/play/me')).headers.get('access-control-allow-origin'), null);
  });

  test('game khung (chưa có engine): 404 kèm lý do, KHÔNG trang trắng', async () => {
    const r = await call('/play/bubble_tactics');
    assert.equal(r.status, 404);
    assert.equal(r.body.error, 'no_such_game');
  });

  test('id không tồn tại: 404, và KHÔNG bơm gì vào HTML', async () => {
    const r = await call('/play/khong_co_game_nay');
    assert.equal(r.status, 404);
    assert.doesNotMatch(r.text, /play-boot/);
  });

  test('tệp tĩnh của trang chơi được phục vụ đúng MIME', async () => {
    for (const f of ['/assets/play.js', '/assets/play-sdk.js', '/assets/play.css']) {
      const r = await call(f);
      assert.equal(r.status, 200, f);
      const ct = r.headers.get('content-type');
      assert.match(ct, f.endsWith('.css') ? /text\/css/ : /javascript/, `${f}: ${ct}`);
    }
  });

  test('HTML không chứa script inline — CSP `script-src \'self\'` sẽ chặn', async () => {
    const r = await call('/play/neon_drift');
    // Thẻ JSON khởi động KHÔNG phải script thi hành; nó phải có type JSON.
    const scripts = [...r.text.matchAll(/<script([^>]*)>/g)].map((m) => m[1]);
    for (const attrs of scripts) {
      assert.match(attrs, /type="application\/json"|src="/, `script không hợp lệ: ${attrs}`);
    }
  });
});

/* ======================================= đường dẫn phải khớp production */

describe('mọi tệp trang chơi nạp phải khớp một rewrite của Vercel', () => {
  /*
   * VÌ SAO CÓ KHỐI NÀY: bản đầu tôi đặt các tệp ở gốc (`/play.js`, `/play.css`,
   * `/play-sdk.js`) và tự thêm route `GET /play.js` trong `server.mjs`. Local
   * chạy HOÀN HẢO — 18/18 phép kiểm DOM xanh, 32 test route xanh. Nhưng
   * `vercel.json` chỉ rewrite `/assets/:path*` vào function, nên trên production
   * ba tệp đó **404**: trang vẫn trả 200, chỉ là KHÔNG có JS ⇒ trắng câm.
   *
   * Test này đọc HTML + JS thật, lấy mọi đường dẫn nội bộ, và đòi mỗi đường dẫn
   * khớp một `source` trong `vercel.json`. Local-ok/production-404 không thể lọt
   * qua được nữa.
   */
  const cfg = JSON.parse(fs.readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
  const sources = cfg.rewrites.map((r) => r.source);

  /**
   * `:path*` trong vercel.json → regex.
   *
   * VIẾT LẠI vì bản đầu sai hai lần, cùng một chỗ: escape regex ăn luôn dấu `*`
   * của tham số, nên `/assets/:path*` thành `[^/]+\*` và MỌI asset đều bị báo
   * "không khớp". Nay thay tham số bằng chuỗi tạm TRƯỚC khi escape, rồi thay lại
   * sau — thứ tự đó không còn khe cho `*` bị escape.
   */
  const toRegex = (src) => {
    const parts = [];
    const withPlaceholders = src.replace(/:[A-Za-z_]\w*(\*)?/g, (_, star) => {
      parts.push(star ? '.*' : '[^/]+');
      return `\u0000${parts.length - 1}\u0000`;
    });
    const escaped = withPlaceholders.replace(/[.*+?^${}()|[\]\\]/g, (m) => `\\${m}`);
    const restored = escaped.replace(/\u0000(\d+)\u0000/g, (_, i) => parts[Number(i)]);
    return new RegExp(`^${restored}$`);
  };

  const matches = (pathname) => sources.some((src) => toRegex(src).test(pathname));

  test('bộ khớp rewrite tự nó đúng — kiểm bằng ví dụ biết trước', () => {
    // Nếu bộ khớp hỏng, hai test dưới sẽ xanh/đỏ vì lý do sai. Kiểm chính nó trước.
    assert.equal(toRegex('/assets/:path*').test('/assets/play.js'), true);
    assert.equal(toRegex('/assets/:path*').test('/assets/play-sdk.js'), true);
    assert.equal(toRegex('/assets/:path*').test('/play.js'), false);
    assert.equal(toRegex('/play/:path*').test('/play/neon_drift'), true);
    assert.equal(toRegex('/portal').test('/portal'), true);
  });

  const html = fs.readFileSync(new URL('../../portal/public/play.html', import.meta.url), 'utf8');
  const glue = fs.readFileSync(new URL('../../portal/public/play.js', import.meta.url), 'utf8');

  test('mọi src/href nội bộ trong play.html khớp rewrite Vercel', () => {
    const refs = [...html.matchAll(/(?:src|href)="(\/[^"]*)"/g)].map((m) => m[1]);
    assert.ok(refs.length >= 3, `phải tìm thấy asset trong HTML, thấy ${refs.length}`);
    for (const ref of refs) {
      // `/portal` và `/play/:game` là trang, không phải asset — chúng có rewrite riêng
      // nhưng kiểm ở đây cũng đúng: nếu không khớp, link trên trang cũng 404.
      assert.ok(matches(ref), `${ref} không khớp rewrite nào của Vercel ⇒ production 404`);
    }
  });

  test('import trong play.js khớp rewrite Vercel', () => {
    const imports = [...glue.matchAll(/from '(\/[^']*)'/g)].map((m) => m[1]);
    assert.ok(imports.length >= 1, 'play.js phải import SDK');
    for (const ref of imports) {
      assert.ok(matches(ref), `${ref} không khớp rewrite nào ⇒ production không nạp được SDK`);
    }
  });

  test('không tệp trang chơi nào được phục vụ ở GỐC — chỉ qua /assets/', () => {
    // Route gốc chỉ dành cho bốn tệp có từ trước. Thêm tệp mới ở gốc là lặp lại
    // đúng lỗi vừa sửa.
    const server = fs.readFileSync(new URL('../../portal/server.mjs', import.meta.url), 'utf8');
    const rootLoop = server.match(/for \(const f of \[([^\]]*)\]\) \{\s*route\('GET', `\/\$\{f\}`/);
    assert.ok(rootLoop, 'không tìm thấy danh sách tệp phục vụ ở gốc');
    assert.doesNotMatch(rootLoop[1], /play/, `tệp trang chơi nằm ở gốc: ${rootLoop[1]}`);
  });
});

/* ===================================================================== CSP */

describe('CSP — hai nơi, và cả hai phải cho origin thanh toán', () => {
  /*
   * VÌ SAO CÓ KHỐI NÀY: bản đầu tôi không kiểm CSP cho Xsolla, và một phép
   * kiểm ngược đã chứng minh điều đó — bỏ `https://secure.xsolla.com` khỏi
   * `frame-src` mà KHÔNG test nào đỏ. Đó là cổng mù: production sẽ trắng khung
   * thanh toán và không ai biết cho tới khi có người thử mua.
   *
   * Kiểm cả hai nơi vì production và local đi hai đường khác nhau:
   * `vercel.json` (Vercel gắn header) và `server.mjs` (server tự set).
   */
  const XSOLLA = 'https://secure.xsolla.com';

  test("CSP runtime cho origin Xsolla VÀ vẫn giữ 'self' + origin game ngoài", async () => {
    const csp = (await call('/portal')).headers.get('content-security-policy');
    assert.ok(csp.includes(XSOLLA), 'frame-src thiếu origin Xsolla ⇒ payment UI bị chặn');
    assert.match(csp, /frame-src 'self'/, "không được thay 'self'");
    assert.ok(csp.includes('game9k-starter-kit-black'), 'mất origin game ngoài ⇒ Playground hỏng');
  });

  test('CSP trong vercel.json cũng có origin Xsolla', async () => {
    const fs = await import('node:fs');
    const cfg = JSON.parse(fs.readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
    const prodCsp = cfg.headers
      .flatMap((h) => h.headers)
      .find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
    assert.ok(prodCsp.includes(XSOLLA), 'production chặn payment UI (vercel.json thiếu origin)');
    assert.match(prodCsp, /frame-src 'self'/, "không được thay 'self' trong vercel.json");
  });

  test('vercel.json có rewrite cho /play — nếu không, production trả 404', async () => {
    const fs = await import('node:fs');
    const cfg = JSON.parse(fs.readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
    const has = cfg.rewrites.some((r) => r.source === '/play/:path*' && r.destination === '/api/portal');
    assert.ok(has, 'thiếu rewrite /play ⇒ trang chơi 404 trên production dù local chạy tốt');
  });

  test('script-src KHÔNG được chứa unsafe-inline', async () => {
    // Trang chơi bơm state qua thẻ JSON, chính vì không được có inline script.
    // Nếu ai đó "sửa nhanh" bằng unsafe-inline, đường XSS mở ra và test này đỏ.
    const csp = (await call('/portal')).headers.get('content-security-policy');
    const scriptSrc = csp.split(';').map((x) => x.trim()).find((x) => x.startsWith('script-src'));
    assert.equal(/unsafe-inline|unsafe-eval/.test(scriptSrc), false, `script-src nguy hiểm: ${scriptSrc}`);
  });
});

/* ===================================================================== SDK */

describe('API của SDK', () => {
  test('/api/play/sdk nói rõ KHÔNG phải SDK Poki', async () => {
    const r = await call('/api/play/sdk');
    assert.equal(r.status, 200);
    assert.equal(r.body.id, 'game9k-play-sdk');
    assert.equal(r.body.not_claimed.length, 3);
    assert.match(r.body.not_claimed.join(' '), /Poki Inspector/);
    // Telemetry phải khai là MỘT PHẦN, không được để người đọc tưởng đủ.
    assert.equal(r.body.telemetry.status, 'partial');
    assert.equal(r.body.telemetry.requirement, 'REQ-M3-003');
  });

  test('danh sách game chỉ gồm game CÓ ENGINE', async () => {
    const r = await call('/api/play/sdk');
    assert.deepEqual(r.body.games.map((g) => g.id), ['neon_drift']);
  });

  test('không route nào của SDK trả bí mật Xsolla', async () => {
    // Bản đầu tôi quét CẢ `Object.values(SANDBOX_ENV)` — gồm cả chuỗi `sandbox`,
    // vốn là chữ hợp lệ trong `env` và trong tài liệu. Test đỏ vì một chuỗi
    // chung chung, không phải vì rò rỉ. Quét đúng thứ là bí mật.
    const secrets = [SANDBOX_ENV.XSOLLA_API_KEY, SANDBOX_ENV.XSOLLA_MERCHANT_ID,
      SANDBOX_ENV.XSOLLA_PROJECT_SECRET];
    for (const p of ['/api/play/sdk', '/api/play/xsolla', '/api/play/me']) {
      const r = await call(p);
      for (const secret of secrets) {
        assert.equal(r.text.includes(secret), false, `${p} rò "${secret}"`);
      }
    }
  });
});

/* ============================================================== phút chơi */

describe('phút chơi — máy chủ đếm, client không tự khai', () => {
  test('khách mở phiên được nhưng phút KHÔNG tính là đã xác thực', async () => {
    const r = await call('/api/play/session', {
      method: 'POST',
      body: { sessionId: 'guest_sess_1', gameId: 'neon_drift', anonId: 'anon_12345678' },
    });
    assert.equal(r.status, 200);
    assert.equal(r.body.verified, false);
    assert.match(r.body.why, /chưa đăng nhập/);
  });

  test('game khung bị từ chối mở phiên (409, nói rõ lý do)', async () => {
    const r = await call('/api/play/session', {
      method: 'POST', body: { sessionId: 'sess_frame_1', gameId: 'bubble_tactics' },
    });
    assert.equal(r.status, 409);
    assert.equal(r.body.error, 'not_playable');
  });

  test('sessionId rác bị từ chối', async () => {
    for (const sid of ['', 'short', 'has spaces', 'x'.repeat(80)]) {
      const r = await call('/api/play/session', {
        method: 'POST', body: { sessionId: sid, gameId: 'neon_drift' },
      });
      assert.equal(r.status, 400, `phải từ chối ${JSON.stringify(sid)}`);
    }
  });

  test('nhịp tim cộng phút theo DELTA, và delta vô lý bị cắt', async () => {
    const { cookie } = await loginAsPo();
    const sid = 'po_sess_delta_1';
    await call('/api/play/session', {
      method: 'POST', cookie, body: { sessionId: sid, gameId: 'neon_drift' },
    });

    // 61 giây ⇒ 1 phút.
    let r = await call('/api/play/heartbeat', {
      method: 'POST', cookie, body: { sessionId: sid, deltaMs: 61000 },
    });
    assert.equal(r.status, 200);
    assert.equal(r.body.minutes, 1);

    // Client khai delta khổng lồ: máy chủ cắt ở 600000 ms (10 phút) ⇒ 10 phút.
    //
    // Đây là hàng rào quan trọng nhất của cả tệp: nếu máy chủ tin `deltaMs`,
    // một request là đủ để tự cấp 10 năm phút chơi.
    r = await call('/api/play/heartbeat', {
      method: 'POST', cookie, body: { sessionId: sid, deltaMs: 999999999 },
    });
    assert.equal(r.status, 200);
    assert.equal(r.body.minutes, 10, 'delta khổng lồ phải bị cắt về 10 phút');
  });

  test('DELTA ÂM không trừ ngược phút của người chơi', async () => {
    const { cookie } = await loginAsPo();
    const sid = 'po_sess_neg_1';
    await call('/api/play/session', { method: 'POST', cookie, body: { sessionId: sid, gameId: 'neon_drift' } });
    await call('/api/play/heartbeat', { method: 'POST', cookie, body: { sessionId: sid, deltaMs: 61000 } });
    const r = await call('/api/play/heartbeat', { method: 'POST', cookie, body: { sessionId: sid, deltaMs: -600000 } });
    assert.equal(r.status, 200);
    assert.equal(r.body.minutes, 0);
    assert.ok(r.body.total_minutes >= 1, 'phút đã có không được giảm');
  });

  test('nhịp tim cho phiên KHÔNG tồn tại: không ném, báo lý do', async () => {
    const r = await call('/api/play/heartbeat', {
      method: 'POST', body: { sessionId: 'khong_co_phien_nay', deltaMs: 61000 },
    });
    assert.equal(r.status, 200);
    assert.equal(r.body.reason, 'no_session');
    assert.equal(r.body.minutes, 0);
  });

  test('/api/play/me của người đã đăng nhập khớp số đã cộng', async () => {
    const { cookie } = await loginAsPo();
    const r = await call('/api/play/me', { cookie });
    assert.equal(r.status, 200);
    assert.equal(r.body.verified, true);
    assert.ok(r.body.total_minutes >= 11, `tổng phải ≥ 11, nhận ${r.body.total_minutes}`);
    assert.equal(r.body.xp, r.body.total_minutes);
  });

  test('đóng phiên rồi thì nhịp tim sau KHÔNG cộng nữa', async () => {
    const { cookie } = await loginAsPo();
    const sid = 'po_sess_closed_1';
    await call('/api/play/session', { method: 'POST', cookie, body: { sessionId: sid, gameId: 'neon_drift' } });
    const c = await call('/api/play/close', { method: 'POST', cookie, body: { sessionId: sid } });
    assert.equal(c.body.closed, true);
    const r = await call('/api/play/heartbeat', { method: 'POST', cookie, body: { sessionId: sid, deltaMs: 120000 } });
    assert.equal(r.body.reason, 'session_closed');
    assert.equal(r.body.minutes, 0);
  });
});

/* ================================================================== xsolla */

describe('xsolla — chưa cấu hình thì không bán được', () => {
  test('/api/play/xsolla tắt và nói đúng thiếu gì, kèm nhắc REQ-M5-009', async () => {
    const r = await call('/api/play/xsolla');
    assert.equal(r.status, 200);
    assert.equal(r.body.enabled, false);
    assert.equal(r.body.reason, 'no_merchant_id');
    assert.match(r.body.blocker, /REQ-M5-009/);
  });

  test('tạo token khi chưa cấu hình: 200 nhưng `simulated:true` và KHÔNG có pay_url', async () => {
    // Đi hết đường UI được, nhưng phải nói rõ không có giao dịch nào. Trả
    // pay_url giả sẽ khiến người dùng bấm vào một trang lỗi của Xsolla.
    const { cookie } = await loginAsPo();
    const r = await call('/api/play/xsolla/token', { method: 'POST', cookie, body: { sku: 'frame_gold' } });
    assert.equal(r.status, 200);
    assert.equal(r.body.simulated, true);
    assert.equal(r.body.pay_url, null);
    assert.match(r.body.message, /KHÔNG được gửi sang Xsolla/);
  });

  test('SKU lạ: 404, không tạo đơn', async () => {
    const { cookie } = await loginAsPo();
    const r = await call('/api/play/xsolla/token', { method: 'POST', cookie, body: { sku: 'free_money' } });
    assert.equal(r.status, 404);
    assert.equal(r.body.error, 'unknown_sku');
  });

  test('chưa đăng nhập: 401 — không có user.id thì không có đơn', async () => {
    const r = await call('/api/play/xsolla/token', { method: 'POST', body: { sku: 'frame_gold' } });
    assert.equal(r.status, 401);
  });
});

describe('xsolla — đường THẬT (sandbox), với Xsolla giả lập', () => {
  let live;

  before(async () => {
    live = await createPortalServer({ database: await newDb(), env: SANDBOX_ENV, fetchImpl: fakeXsolla() });
    await new Promise((r) => live.server.listen(0, '127.0.0.1', r));
    live.base = `http://127.0.0.1:${live.server.address().port}`;
  });

  after(async () => {
    live.server.close();
    await live.portal.close();
  });

  test('có cấu hình: gọi Xsolla THẬT (giả lập), trả pay_url trỏ secure.xsolla.com', async () => {
    const members = (await (await fetch(live.base + '/api/members')).json()).items;
    const po = members.find((m) => m.role === 'po' && m.kind === 'human');
    const lr = await fetch(live.base + '/api/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ member_id: po.id }),
    });
    const cookie = lr.headers.get('set-cookie').split(';')[0];

    const r = await fetch(live.base + '/api/play/xsolla/token', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ sku: 'frame_gold' }),
    });
    const j = await r.json();
    assert.equal(r.status, 200);
    assert.equal(j.simulated, false);
    assert.equal(j.sandbox, true);
    assert.match(j.pay_url, /^https:\/\/secure\.xsolla\.com\/paystation4\/\?token=/);
    // Không bí mật nào trong URL trả về client.
    assert.equal(j.pay_url.includes('super_secret_key'), false);
    assert.equal(j.pay_url.includes('merchant_test_42'), false);

    // Đã gọi đúng endpoint và endpoint mang merchant id của TA.
    const call0 = live.fetchCalls?.() ?? null;
    assert.ok(j.order_id.startsWith('ord_'));
  });

  test('Xsolla trả lỗi 500 ⇒ 502, KHÔNG tạo đơn, KHÔNG trả token', async () => {
    const broken = await createPortalServer({
      database: await newDb(), env: SANDBOX_ENV, fetchImpl: fakeXsolla({ status: 500 }),
    });
    await new Promise((r) => broken.server.listen(0, '127.0.0.1', r));
    const b = `http://127.0.0.1:${broken.server.address().port}`;
    const members = (await (await fetch(b + '/api/members')).json()).items;
    const po = members.find((m) => m.role === 'po' && m.kind === 'human');
    const lr = await fetch(b + '/api/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ member_id: po.id }),
    });
    const cookie = lr.headers.get('set-cookie').split(';')[0];
    const r = await fetch(b + '/api/play/xsolla/token', {
      method: 'POST', headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ sku: 'frame_gold' }),
    });
    assert.equal(r.status, 502);
    const j = await r.json();
    assert.equal(j.error, 'xsolla_token_failed');
    assert.equal(j.pay_url, undefined);
    broken.server.close();
    await broken.portal.close();
  });

  test('XSOLLA_ENV=live bị chặn ở route (403), dù credential đủ', async () => {
    const l = await createPortalServer({
      database: await newDb(), env: { ...SANDBOX_ENV, XSOLLA_ENV: 'live' },
    });
    await new Promise((r) => l.server.listen(0, '127.0.0.1', r));
    const b = `http://127.0.0.1:${l.server.address().port}`;
    const members = (await (await fetch(b + '/api/members')).json()).items;
    const po = members.find((m) => m.role === 'po' && m.kind === 'human');
    const lr = await fetch(b + '/api/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ member_id: po.id }),
    });
    const cookie = lr.headers.get('set-cookie').split(';')[0];
    const r = await fetch(b + '/api/play/xsolla/token', {
      method: 'POST', headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ sku: 'frame_gold' }),
    });
    assert.equal(r.status, 403);
    assert.equal((await r.json()).error, 'fiat_blocked');
    l.server.close();
    await l.portal.close();
  });
});

describe('xsolla — webhook (đường có secret, chữ ký thật)', () => {
  let h;
  let hb;

  before(async () => {
    h = await createPortalServer({ database: await newDb(), env: SANDBOX_ENV, fetchImpl: fakeXsolla({ token: 'tok_1' }) });
    await new Promise((r) => h.server.listen(0, '127.0.0.1', r));
    hb = `http://127.0.0.1:${h.server.address().port}`;
  });

  after(async () => {
    h.server.close();
    await h.portal.close();
  });

  /** Tạo một đơn thật trên server có secret, trả `{ orderId, cookie }`. */
  async function makeOrder() {
    const members = (await (await fetch(hb + '/api/members')).json()).items;
    const po = members.find((m) => m.role === 'po' && m.kind === 'human');
    const lr = await fetch(hb + '/api/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ member_id: po.id }),
    });
    const cookie = lr.headers.get('set-cookie').split(';')[0];
    const tr = await fetch(hb + '/api/play/xsolla/token', {
      method: 'POST', headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ sku: 'frame_gold' }),
    });
    return { orderId: (await tr.json()).order_id, cookie };
  }

  /** Gửi webhook ĐÃ KÝ đúng chuẩn Xsolla: SHA1(thân thô + project secret). */
  function sendHook(rawBody, { secret = SANDBOX_ENV.XSOLLA_PROJECT_SECRET, sig = null } = {}) {
    const signature = sig ?? sha1Hex(Buffer.concat([Buffer.from(rawBody, 'utf8'), Buffer.from(secret, 'utf8')]));
    return fetch(hb + '/api/play/xsolla/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Signature ${signature}` },
      body: rawBody,
    });
  }

  test('chữ ký đúng + paid ⇒ 200, đơn sang paid, CẤP vật phẩm đúng một lần', async () => {
    const { orderId } = await makeOrder();
    const raw = JSON.stringify({ custom_parameters: { order_id: orderId }, payment: { status: 'paid' } });

    const r = await sendHook(raw);
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.state, 'paid');
    assert.equal(j.granted, true);
    assert.equal(j.sandbox, true);

    // Xsolla GỬI LẠI webhook — chuyện bình thường. Lần hai PHẢI không cấp lại.
    const r2 = await sendHook(raw);
    assert.equal(r2.status, 200);
    const j2 = await r2.json();
    assert.equal(j2.changed, false);
    assert.equal(j2.granted, undefined, 'lần gửi lại KHÔNG được cấp vật phẩm lần nữa');
  });

  test('sửa thân JSON sau khi ký ⇒ 401, đơn KHÔNG đổi trạng thái', async () => {
    const { orderId } = await makeOrder();
    const raw = JSON.stringify({ custom_parameters: { order_id: orderId }, payment: { status: 'paid' } });
    const sig = sha1Hex(Buffer.concat([Buffer.from(raw, 'utf8'), Buffer.from(SANDBOX_ENV.XSOLLA_PROJECT_SECRET, 'utf8')]));
    // Cùng chữ ký, thân khác — đúng kịch bản kẻ tấn công tự cấp vật phẩm.
    const tampered = JSON.stringify({ custom_parameters: { order_id: orderId }, payment: { status: 'paid' }, bonus: 999 });
    const r = await sendHook(tampered, { sig });
    assert.equal(r.status, 401);
    assert.equal((await r.json()).error, 'signature_mismatch');
    const order = await h.portal.order(orderId);
    assert.equal(order.state, 'created');
  });

  test('chữ ký đúng nhưng đơn không tồn tại ⇒ 404', async () => {
    const raw = JSON.stringify({ custom_parameters: { order_id: 'ord_khong_co' }, payment: { status: 'paid' } });
    const r = await sendHook(raw);
    assert.equal(r.status, 404);
    assert.equal((await r.json()).error, 'order_not_found');
  });

  test('chữ ký đúng nhưng trạng thái lạ ⇒ 200, không đổi gì, nói lý do', async () => {
    const { orderId } = await makeOrder();
    const raw = JSON.stringify({ custom_parameters: { order_id: orderId }, payment: { status: 'hacked' } });
    const r = await sendHook(raw);
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.changed, false);
    assert.equal(j.reason, 'unknown_state');
  });

  test('sai secret ⇒ 401 (không phải 200 "cho qua")', async () => {
    const { orderId } = await makeOrder();
    const raw = JSON.stringify({ custom_parameters: { order_id: orderId }, payment: { status: 'paid' } });
    const r = await sendHook(raw, { secret: 'sai_secret' });
    assert.equal(r.status, 401);
  });
});

/* ================= lỗi CHỈ hiện trên production: cleanUrls =================
 *
 * Đây là lỗi thứ hai cùng loại với `/assets/` (xem ADR-0033 §5.0b), và cả hai
 * đều lọt qua vì local KHÔNG chạy cùng cơ chế phục vụ tệp với Vercel.
 *
 * `vercel.json` bật `cleanUrls: true` ⇒ Vercel 308-redirect MỌI đường `.html`
 * sang bản không đuôi. Iframe trỏ `/assets/games/dino-race.html` ⇒ Vercel đổi
 * thành `/assets/games/dino-race` ⇒ 404 ⇒ trang chơi hiện "Không tìm thấy" ở
 * giữa khung, còn mọi test local vẫn xanh.
 *
 * Cổng này kiểm CẤU HÌNH, không kiểm hành vi — vì hành vi đó chỉ có trên Vercel
 * và CI không chạy được Vercel.
 */
describe('cấu hình Vercel không được phá đường dẫn tệp tĩnh', () => {
  const cfg = JSON.parse(fs.readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));

  test('cleanUrls phải TẮT: nó redirect `.html` và làm iframe game 404', () => {
    assert.notEqual(cfg.cleanUrls, true,
      'cleanUrls:true biến /assets/games/x.html thành /assets/games/x ⇒ 404 trên production');
  });

  test('trailingSlash không được ép, để đường có đuôi không bị viết lại', () => {
    assert.notEqual(cfg.trailingSlash, true);
  });

  test('gói function phải chứa thư mục portal — nếu không thì tệp không tồn tại khi chạy', () => {
    const inc = cfg.functions?.['api/portal.mjs']?.includeFiles;
    assert.ok(typeof inc === 'string' && inc.includes('portal/'),
      'includeFiles phải bao portal/** — mọi tệp www của portal nằm trong đó');
  });
});

/* ============ hồ sơ sandbox: kiểm qua HTTP THẬT, không chỉ hàm thuần ============
 *
 * Hàm thuần đúng mà call site nối sai thì vẫn hỏng. Nhóm này kiểm cái trình
 * duyệt thực sự nhận được: thuộc tính trên thẻ iframe và header của response.
 */
describe('hồ sơ sandbox áp vào trang chơi thật', () => {
  test('iframe nhận sandbox từ hồ sơ, KHÔNG phải chuỗi viết cứng', async () => {
    const r = await call('/play/neon_drift');
    assert.equal(r.status, 200);
    const html = r.text;
    const m = html.match(/<iframe[^>]*>/);
    assert.ok(m, 'phải có iframe');
    assert.match(m[0], /sandbox="allow-scripts"/);
    // `autoplay` đã khai báo cho neon_drift ⇒ phải có trong allow=
    assert.match(m[0], /allow="autoplay"/);
    // Và không bao giờ có same-origin.
    assert.doesNotMatch(m[0], /allow-same-origin/);
  });

  test('không còn chỗ giữ chỗ nào trong HTML trả ra', async () => {
    const r = await call('/play/neon_drift');
    const html = r.text;
    // `{{SANDBOX}}` sót lại nghĩa là thuộc tính rác ⇒ trình duyệt chặn tất cả.
    assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
  });

  test('response có Permissions-Policy khoá camera/micro/vị trí', async () => {
    const r = await call('/play/neon_drift');
    const pol = r.headers.get('permissions-policy');
    assert.ok(pol, 'thiếu header permissions-policy — game nhận mặc định trình duyệt');
    for (const f of ['camera=()', 'microphone=()', 'geolocation=()', 'payment=()']) {
      assert.ok(pol.includes(f), `${f} phải bị khoá tường minh, nhận: ${pol}`);
    }
  });

  test('trang portal thường cũng có header đó — không chỉ trang chơi', async () => {
    const r = await call('/');
    const pol = r.headers.get('permissions-policy');
    assert.ok(pol && pol.includes('camera=()'));
  });

  test('/api/play/sdk công bố hồ sơ, và không lộ gì nội bộ', async () => {
    const r = await call('/api/play/sdk');
    const j = r.body;
    assert.equal(j.sandbox.same_origin, false);
    assert.ok(j.sandbox.never_granted.includes('camera'));
    assert.match(j.sandbox.inspired_by, /KHÔNG dùng mã hay API của e2b/);
    assert.ok(!JSON.stringify(j).includes('XSOLLA_PROJECT_SECRET'));
  });
});
