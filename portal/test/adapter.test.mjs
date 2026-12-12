/**
 * Kiểm tệp `api/portal.mjs` — tệp DUY NHẤT mà Vercel thật sự chạy.
 *
 * VÌ SAO CẦN TỆP NÀY
 *
 * Lần deploy production đầu tiên trả 500 ở mọi đường (`/portal`, `/doc/*`,
 * `/favicon.ico`). Nguyên nhân: `api/portal.mjs` import `'../server.mjs'`
 * trong khi tệp thật nằm ở `'../portal/server.mjs'`. Function chết ngay khi
 * nạp, trước cả khi chạy một dòng logic nào.
 *
 * Toàn bộ 244 test khi đó ĐỀU XANH, vì không test nào nạp `api/portal.mjs`.
 * Đây đúng là loại lỗi tệ nhất: bộ test xanh, production chết.
 *
 * Nên các test dưới đây nạp thật tệp adapter và kiểm những thứ chỉ hỏng khi
 * chạy trên Vercel: đường dẫn import, body của POST, và việc cache lỗi.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ADAPTER = path.join(ROOT, 'api', 'portal.mjs');

describe('adapter Vercel — tệp mà production thật sự chạy', () => {
  test('tệp phải tồn tại', () => {
    assert.ok(fs.existsSync(ADAPTER), `Không có ${ADAPTER}. Vercel sẽ không có function nào.`);
  });

  test('MỌI import tương đối phải trỏ tới tệp có thật', () => {
    // Đây chính là lỗi đã làm production trả 500. Kiểm tĩnh, không cần chạy.
    const src = fs.readFileSync(ADAPTER, 'utf8');
    const specs = [...src.matchAll(/from\s+'(\.\.?\/[^']+)'/g)].map((m) => m[1]);
    assert.ok(specs.length > 0, 'không tìm thấy import tương đối nào — kiểm tra lại chính test này');
    for (const spec of specs) {
      const abs = path.resolve(path.dirname(ADAPTER), spec);
      assert.ok(
        fs.existsSync(abs),
        `Import '${spec}' trỏ tới ${abs} — KHÔNG TỒN TẠI. Function sẽ chết ngay khi nạp.`,
      );
    }
  });

  test('nạp được thật (không chỉ kiểm cú pháp)', async () => {
    // `node --check` chấp nhận đường dẫn import sai; chỉ khi nạp mới lộ.
    const mod = await import(ADAPTER);
    assert.equal(typeof mod.default, 'function', 'phải export default một handler');
  });

  test('thiếu DATABASE_URL trên Vercel ⇒ handler trả JSON có hint, không 500 trống', async () => {
    // Không đặt VERCEL=1 (sẽ làm createPortalServer ném lỗi trước khi tới handler);
    // thay vào đó bơm DATABASE_URL sai để mô phỏng kết nối thất bại.
    const orig = process.env.DATABASE_URL;
    process.env.DATABASE_URL = 'postgresql://khong:ton@127.0.0.1:1/khong_co';
    process.env.VERCEL = '1';
    try {
      const { default: handler } = await import(ADAPTER);
      const res = makeRes();
      await handler({ method: 'GET', url: '/api/meta', headers: {}, body: undefined }, res);
      // Handler ghi lỗi bootstrap qua `res.statusCode` (đường của adapter),
      // không qua writeHead — nên phải đọc cả hai.
      const status = res.state.status !== 200 ? res.state.status : res.statusCode;
      assert.equal(status, 500);
      const body = JSON.parse(res.text());
      assert.equal(body.error, 'bootstrap_failed');
      assert.match(body.hint, /DATABASE_URL/);
    } finally {
      if (orig === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = orig;
      delete process.env.VERCEL;
    }
  });
});

function makeRes() {
  const state = { status: 200, headers: {}, chunks: [] };
  const res = {
    state,
    headersSent: false,
    statusCode: 200,
    setHeader(k, v) { state.headers[String(k).toLowerCase()] = v; },
    getHeader(k) { return state.headers[String(k).toLowerCase()]; },
    writeHead(code, headers) {
      state.status = code;
      res.headersSent = true;
      if (headers) for (const [k, v] of Object.entries(headers)) state.headers[String(k).toLowerCase()] = v;
      return res;
    },
    write(chunk) { state.chunks.push(Buffer.from(chunk)); return true; },
    end(body) { if (body) state.chunks.push(Buffer.from(body)); res.headersSent = true; },
    on() {},
    once() {},
    emit() {},
    text() { return Buffer.concat(state.chunks).toString(); },
  };
  return res;
}

/* ------------------------------------------------------------------------ *
 * Ba lỗi dưới đây đều đã LỌT ra production. Mỗi lỗi có một test riêng, và
 * mỗi test chạy đúng con đường mà production đi — nạp `api/portal.mjs` và
 * phát `request` qua nó, không gọi thẳng bộ định tuyến.
 * ------------------------------------------------------------------------ */

let moduleSeq = 0;

/** Dựng một HTTP server thật, chuyển mọi request qua adapter Vercel. */
async function withAdapter(env, fn) {
  const http = await import('node:http');
  const saved = {};
  for (const [k, v] of Object.entries(env)) {
    saved[k] = process.env[k];
    if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
  // `getServer()` cache server theo tiến trình — đúng như trên Vercel. Nên mỗi
  // test phải nạp lại module với query khác nhau, nếu không test sau sẽ dùng
  // server của test trước và biến môi trường mới KHÔNG có tác dụng.
  const { default: handler } = await import(`${ADAPTER}?case=${++moduleSeq}`);
  const srv = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', async () => {
      const raw = Buffer.concat(chunks);
      if (raw.length) req.body = raw.toString();
      await handler(req, res);
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    return await fn(base);
  } finally {
    await new Promise((r) => srv.close(r));
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  }
}

const TOKEN = 'game9k-nha-dau-tu-2026-link-chinh-x9f3kq';

describe('adapter Vercel — lỗi đã lọt ra production', () => {
  test('Vercel giữ nguyên đường dẫn khi rewrite ⇒ /portal phải trả 200, không 404', async () => {
    // `vercel.json` rewrite `/portal → /api/portal` KHÔNG chuyển path, nên
    // function nhận req.url='/portal'. Bộ định tuyến cũ không có route đó.
    await withAdapter({ PORTAL_DB: ':memory:', DATABASE_URL: undefined }, async (base) => {
      const r = await fetch(`${base}/portal`);
      assert.equal(r.status, 200, '/portal phải trả trang chủ portal');
      assert.match(await r.text(), /<html/i);
    });
  });

  test('link nhà đầu tư tồn tại khi chỉ có SEED+TOKEN — KHÔNG cần chạy CLI', async () => {
    // `seedDossierLink` từng nằm trong `main()` của CLI, khối không bao giờ
    // chạy trên Vercel ⇒ link chưa bao giờ được tạo ⇒ 404 ở production.
    await withAdapter(
      { PORTAL_DB: ':memory:', DATABASE_URL: undefined, PORTAL_DOSSIER_SEED: '1', PORTAL_DOSSIER_TOKEN: TOKEN },
      async (base) => {
        const meta = await fetch(`${base}/api/doc/${TOKEN}`);
        assert.equal(meta.status, 200, 'link đã seed phải tra được');
        const body = await meta.json();
        assert.match(body.title, /Game9K/i);
      },
    );
  });

  test('POST có body không được nổ (readableEnded chỉ-đọc)', async () => {
    // Gán `req.readableEnded` ném TypeError ⇒ MỌI POST thành 500.
    await withAdapter(
      { PORTAL_DB: ':memory:', DATABASE_URL: undefined, PORTAL_DOSSIER_SEED: '1', PORTAL_DOSSIER_TOKEN: TOKEN, PORTAL_DOSSIER_PASSCODE: 'khanhle' },
      async (base) => {
        const wrong = await fetch(`${base}/api/doc/${TOKEN}/open`, {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ passcode: 'sai-hoan-toan' }),
        });
        assert.equal(wrong.status, 403, 'sai mật khẩu phải là 403, không phải 500');

        const right = await fetch(`${base}/api/doc/${TOKEN}/open`, {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ passcode: 'khanhle' }),
        });
        assert.equal(right.status, 200);
        const opened = await right.json();
        assert.ok(opened.view_token, 'phải trả view_token');

        // PDF phải tải được thật và là PDF thật.
        const file = await fetch(`${base}/api/doc/file/${opened.view_token}`);
        assert.equal(file.status, 200);
        const buf = Buffer.from(await file.arrayBuffer());
        assert.equal(buf.subarray(0, 4).toString(), '%PDF', 'phải là tệp PDF thật');
      },
    );
  });
});

/* ------------------------------------------------------------------------ *
 * Lỗi từ ảnh Console lần thứ ba: portal mất CSS/JS, watermark bị CSP chặn,
 * và khung xem PDF trắng. Cả ba đều KHÔNG lộ khi chạy server local, vì local
 * không đi qua `vercel.json` và không bị tầng biên chèn CSP.
 * ------------------------------------------------------------------------ */

describe('adapter Vercel — asset, CSP và khung xem PDF', () => {
  test('mọi asset portal phải qua được function (vercel.json phải phủ /assets/*)', async () => {
    // vercel.json chỉ rewrite dossier.js/dossier.css ⇒ /assets/app.css rơi vào
    // handle:filesystem, trả 404 text/plain, portal mất toàn bộ CSS/JS.
    const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
    const srcs = (cfg.rewrites || []).map((r) => r.source);
    assert.ok(
      srcs.includes('/assets/:path*'),
      'vercel.json phải có rewrite /assets/:path* — nếu không, app.css/app.js không tới được function',
    );

    await withAdapter({ PORTAL_DB: ':memory:', DATABASE_URL: undefined }, async (base) => {
      for (const [p, type] of [
        ['/assets/app.css', 'text/css'],
        ['/assets/app.js', 'javascript'],
        ['/assets/dossier.css', 'text/css'],
        ['/assets/dossier.js', 'javascript'],
      ]) {
        const r = await fetch(`${base}${p}`);
        assert.equal(r.status, 200, p);
        assert.match(r.headers.get('content-type'), new RegExp(type), p);
      }
    });
  });

  test('CSP phải cho inline style nhưng vẫn khoá script + cho frame-src', async () => {
    await withAdapter({ PORTAL_DB: ':memory:', DATABASE_URL: undefined }, async (base) => {
      const csp = (await fetch(`${base}/portal`)).headers.get('content-security-policy');
      // Watermark là data-URL sinh lúc chạy ⇒ không thể có hash tĩnh.
      assert.match(csp, /style-src[^;]*'unsafe-inline'/, 'thiếu unsafe-inline ⇒ watermark + thanh tiến độ bị chặn');
      assert.match(csp, /script-src 'self'/, "script phải khoá về 'self'");
      assert.match(csp, /frame-src 'self'/, 'thiếu frame-src ⇒ iframe PDF không tải');
    });
  });

  test('CSP phải khai origin game ngoài — nếu không iframe Playground bị chặn im lặng', async () => {
    // `frame-src 'self'` từ chối MỌI origin khác. Nhúng game ngoài mà quên khai origin
    // thì iframe trắng, console chỉ có một dòng CSP — không ai thấy khi chỉ đọc code.
    //
    // Cổng này kiểm HAI nơi, vì production và local đi hai đường khác nhau:
    //   • `vercel.json`  → header do Vercel gắn (production)
    //   • `server.mjs`   → header do server tự set (local + test)
    // Sửa một nơi mà quên nơi kia là lỗi chỉ lộ sau khi deploy.
    const ORIGIN = 'https://game9k-starter-kit-black.vercel.app';

    await withAdapter({ PORTAL_DB: ':memory:', DATABASE_URL: undefined }, async (base) => {
      const csp = (await fetch(`${base}/portal`)).headers.get('content-security-policy');
      assert.ok(csp.includes(ORIGIN), `CSP runtime thiếu ${ORIGIN}`);
      // Vẫn phải giữ 'self' cho khung PDF — thêm origin KHÔNG được thay 'self'.
      assert.match(csp, /frame-src 'self' [^;]*game9k-starter-kit-black/, "đã thay 'self' thay vì thêm");
    });

    const cfg = JSON.parse(fs.readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
    const prodCsp = cfg.headers
      .flatMap((h) => h.headers)
      .find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
    assert.ok(prodCsp.includes(ORIGIN), `CSP trong vercel.json thiếu ${ORIGIN} ⇒ production chặn iframe`);
  });

  test('tệp PDF KHÔNG được mang CSP — kể cả CSP "riêng cho PDF"', async () => {
    // Đã sai HAI lần ở đúng chỗ này:
    //   1. CSP của trang (`default-src 'self'`) áp lên PDF ⇒ chặn plugin.
    //   2. Thêm CSP "riêng": `default-src 'none'; object-src 'self';
    //      plugin-types application/pdf` ⇒ VẪN trắng. `default-src 'none'`
    //      chặn plugin, `plugin-types` đã bị gỡ khỏi CSP3, và khung xem PDF
    //      nội bộ không có origin để khớp `'self'`.
    // Kết luận: đúng là KHÔNG có CSP. Tài liệu được bảo vệ bằng view token,
    // cổng mã và watermark — không phải bằng CSP trên tệp PDF.
    await withAdapter(
      { PORTAL_DB: ':memory:', DATABASE_URL: undefined, PORTAL_DOSSIER_SEED: '1', PORTAL_DOSSIER_TOKEN: TOKEN, PORTAL_DOSSIER_PASSCODE: 'khanhle' },
      async (base) => {
        const opened = await (await fetch(`${base}/api/doc/${TOKEN}/open`, {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ passcode: 'khanhle' }),
        })).json();
        const r = await fetch(`${base}/api/doc/file/${opened.view_token}`);
        assert.equal(r.status, 200);
        assert.equal(r.headers.get('content-security-policy'), null,
          'CSP trên tệp PDF chặn khung xem của Chrome ⇒ phải bỏ hẳn');
        // Vẫn phải chặn nhúng từ site khác.
        assert.equal(r.headers.get('x-frame-options'), 'SAMEORIGIN');
      },
    );
  });
});

/* ------------------------------------------------------------------------ *
 * TEST MÔ PHỎNG ROUTER CỦA VERCEL
 *
 * Đây là loại test ĐÃ THIẾU, và vì thiếu nó tôi sai hai lần liên tiếp:
 *
 *   Lần 1: rewrite `/portal → /api/portal` không có `:path*`. Tôi tưởng Vercel
 *          chuyển path thành `/api/portal`. SAI — Vercel giữ nguyên path gốc.
 *   Lần 2: "sửa" bằng `destination: '/api/portal/:path*'`. Vercel coi đó là
 *          ĐƯỜNG DẪN TỆP `/api/portal/assets/app.css`, không tìm thấy, trả
 *          404 của chính Vercel (trang "This page doesn't exist", mã
 *          `hkg1::qkpc`) — function KHÔNG hề chạy.
 *
 * Cả hai lần các test cũ đều xanh, vì chúng gọi thẳng function và bỏ qua
 * `vercel.json` hoàn toàn. Test dưới đây đọc `vercel.json`, so khớp source
 * như Vercel, rồi gọi function với `req.url` GỐC.
 * ------------------------------------------------------------------------ */

describe('mô phỏng router Vercel — vercel.json thật sự định tuyến đúng', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  /** Chuyển source của Vercel thành RegExp, giữ nguyên `:path*` = "mọi thứ". */
  // Đơn giản nhưng đúng: tách ở ':path*' rồi escape từng phần, ghép lại.
  // (Đã hai lần tự bắn vào chân bằng cách viết regex để escape regex.)
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const toRe = (src) => {
    const parts = String(src).split(':path*');
    return new RegExp('^' + parts.map(esc).join('.*') + '$');
  };
  const rules = (cfg.rewrites || []).map((r) => ({ source: r.source, dest: r.destination, re: toRe(r.source) }));

  test('marker: regex chuyển đổi phải khớp đúng vài đường mẫu', () => {
    const assets = rules.find((r) => r.source === '/assets/:path*');
    assert.ok(assets, 'phải có rewrite /assets/:path*');
    assert.ok(assets.re.test('/assets/app.css'), 'phải khớp /assets/app.css');
    assert.ok(assets.re.test('/assets/games/neon-drift.mjs'), 'phải khớp đường con');
  });

  test('destination phải là đường dẫn PHẲNG — ":path*" ở destination làm Vercel đi tìm tệp', () => {
    // Đây chính là lỗi lần 2. Vercel không "truyền tham số" qua destination;
    // nó coi destination là đường dẫn đích. Có `:path*` ⇒ đi tìm tệp.
    for (const r of rules) {
      assert.doesNotMatch(
        r.dest, /:path\*/,
        `rewrite '${r.source}' có destination '${r.dest}' chứa ':path*' — Vercel sẽ đi tìm TỆP đó và trả 404 của chính nó`,
      );
      assert.match(r.dest, /^\/api\/portal$/, `rewrite '${r.source}' phải trỏ tới /api/portal`);
    }
  });

  test('mọi đường public phải có rewrite — thiếu là 404 tĩnh của Vercel', () => {
    for (const p of ['/portal', '/doc/x', '/assets/app.css', '/assets/app.js', '/assets/dossier.css', '/assets/dossier.js', '/assets/games/a.mjs', '/api/meta', '/auth/github', '/favicon.ico']) {
      assert.ok(rules.some((r) => r.re.test(p)), `KHÔNG có rewrite nào khớp '${p}' ⇒ 404 tĩnh của Vercel`);
    }
  });

  test('chạy thật qua router: asset, trang, API đều 200 với MIME đúng', async () => {
    const http = await import('node:http');
    const saved = { PORTAL_DB: process.env.PORTAL_DB, DATABASE_URL: process.env.DATABASE_URL };
    process.env.PORTAL_DB = ':memory:';
    delete process.env.DATABASE_URL;
    try {
      const { default: handler } = await import(`${ADAPTER}?router=1`);
      const srv = http.createServer((req, res) => {
        const pathname = req.url.split('?')[0];
        const hit = rules.find((r) => r.re.test(pathname));
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', async () => {
          const raw = Buffer.concat(chunks);
          if (raw.length) req.body = raw.toString();
          // KHÔNG rewrite req.url — đúng như Vercel.
          if (!hit) { res.statusCode = 404; res.setHeader('content-type', 'text/plain'); res.end('Vercel static 404'); return; }
          await handler(req, res);
        });
      });
      await new Promise((r) => srv.listen(0, '127.0.0.1', r));
      const base = `http://127.0.0.1:${srv.address().port}`;
      try {
        // Lấy danh sách tài nguyên từ CHÍNH các trang HTML, không viết tay.
        //
        // Lỗi lần này (ảnh Console 2026-11-24): `/tasks` 200, nhưng `/tasks.css`
        // và `/tasks.js` **404** — vì `vercel.json` có rewrite `/tasks/:path*`
        // nuốt luôn hai tệp đó. Trang hiện ra HTML trơn, không CSS, không JS.
        // Test cũ xanh vì nó chỉ kiểm `/assets/*` mà tôi tự liệt kê, bỏ qua
        // đúng đường HTML thật sự dùng.
        const pages = ['/tasks', '/portal'];
        const referenced = new Set();
        for (const page of pages) {
          const r = await fetch(`${base}${page}`);
          assert.equal(r.status, 200, `${page} phải 200`);
          const html = await r.text();
          for (const m of html.matchAll(/(?:<link[^>]+href|<script[^>]+src|<img[^>]+src)="(\/[^"]+)"/g)) {
            referenced.add(m[1]);
          }
        }
        assert.ok(referenced.size >= 4, `phải tìm thấy tài nguyên trong HTML (thấy ${referenced.size})`);
        for (const u of referenced) {
          const r = await fetch(`${base}${u}`);
          assert.equal(r.status, 200, `tài nguyên HTML trỏ tới phải 200: ${u} (${r.status})`);
          const ct = r.headers.get('content-type') || '';
          const want = /\.css$/.test(u) ? 'text/css'
            : /\.(js|mjs)$/.test(u) ? 'javascript' : null;
          if (want) assert.match(ct, new RegExp(want), `${u} MIME: ${ct}`);
        }

        // Font được CSS yêu cầu, không xuất hiện trong danh sách URL của HTML.
        const css = await (await fetch(`${base}/assets/app.css`)).text();
        const fontUrls = [...css.matchAll(/url\(['"]?(\/assets\/[^'"\s)]+\.woff2)['"]?\)/g)].map((m) => m[1]);
        assert.ok(fontUrls.includes('/assets/manrope.woff2'), 'CSS phải tải Manrope có bộ ký tự tiếng Việt');
        for (const url of fontUrls) {
          const font = await fetch(`${base}${url}`);
          assert.equal(font.status, 200, url);
          assert.equal(font.headers.get('content-type'), 'font/woff2', url);
          assert.equal(Buffer.from(await font.arrayBuffer()).toString('ascii', 0, 4), 'wOF2', url);
        }

        for (const [p, type] of [
          ['/assets/app.css', 'text/css'],
          ['/assets/app.js', 'javascript'],
          ['/assets/dossier.css', 'text/css'],
          ['/assets/dossier.js', 'javascript'],
          ['/assets/games/neon-drift.mjs', 'javascript'],
          ['/portal', 'text/html'],
          ['/doc/x', 'text/html'],
        ]) {
          const r = await fetch(`${base}${p}`);
          assert.equal(r.status, 200, `${p} phải 200 (đang là 404 của Vercel nếu router sai)`);
          assert.match(r.headers.get('content-type') || '', new RegExp(type), p);
        }
        const meta = await fetch(`${base}/api/meta`);
        assert.equal(meta.status, 200);
        assert.ok((await meta.json()).repo, '/api/meta phải trả JSON của portal');
      } finally {
        await new Promise((r) => srv.close(r));
      }
    } finally {
      for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    }
  });
});

/* ------------------------------------------------------------------------ *
 * Lỗi từ ảnh Console lần thứ tư: portal sập vì members rỗng, cổng tài liệu
 * trả 403 khi mã ĐÚNG, và khung PDF vẫn trắng.
 * ------------------------------------------------------------------------ */

describe('adapter Vercel — cổng tài liệu và khung xem PDF', () => {
  const T = 'kiem-tra-cong-tai-lieu-24-ky-tu';
  const baseEnv = {
    PORTAL_DB: ':memory:', DATABASE_URL: undefined,
    PORTAL_DOSSIER_SEED: '1', PORTAL_DOSSIER_TOKEN: T, PORTAL_DOSSIER_PASSCODE: 'khanhle',
  };
  const open = (base, passcode) => fetch(`${base}/api/doc/${T}/open`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });

  test('mở ĐÚNG mã nhiều lần không được bị khoá (chống dò chỉ đếm lần SAI)', async () => {
    // Bản cũ tăng bộ đếm ở MỌI lần thử ⇒ nhà đầu tư mở 9 lần trong 10 phút bị
    // 429 dù chưa từng nhập sai. Đo trên production: lượt 1 đúng, lượt 2 sai,
    // lượt 3 đúng — bộ đếm đã là 3 và sẽ khoá người dùng hợp lệ.
    await withAdapter(baseEnv, async (base) => {
      for (let i = 1; i <= 10; i += 1) {
        const r = await open(base, 'khanhle');
        assert.equal(r.status, 200, `lần mở ĐÚNG thứ ${i} phải 200, không được 429`);
      }
    });
  });

  test('dò SAI mã vẫn phải bị chặn — nới lỗi trên không được phá chống dò', async () => {
    await withAdapter(baseEnv, async (base) => {
      let blocked = false;
      for (let i = 0; i < 12; i += 1) {
        const r = await open(base, `sai-${i}`);
        if (r.status === 429) { blocked = true; break; }
      }
      assert.ok(blocked, 'sai mã liên tiếp phải bị 429');
    });
  });

  test('tệp PDF KHÔNG được mang CSP chặn plugin xem PDF', async () => {
    // `default-src 'self'` (hoặc 'none') áp lên tài liệu PDF trong <iframe> sẽ
    // chặn khung xem của Chrome ⇒ trang trắng, chỉ còn icon giấy.
    await withAdapter(baseEnv, async (base) => {
      const opened = await (await open(base, 'khanhle')).json();
      const r = await fetch(`${base}/api/doc/file/${opened.view_token}`);
      assert.equal(r.status, 200);
      assert.equal(r.headers.get('content-security-policy'), null,
        'PDF không được mang CSP — nó chặn plugin xem PDF');
      assert.equal(r.headers.get('x-frame-options'), 'SAMEORIGIN', 'vẫn chặn nhúng site khác');
      assert.match(r.headers.get('content-type'), /application\/pdf/);
    });
  });

  test('/api/meta phải nói ra lỗi nạp dữ liệu thay vì để client sập', async () => {
    await withAdapter(baseEnv, async (base) => {
      const meta = await (await fetch(`${base}/api/meta`)).json();
      assert.ok('seed_error' in meta, '/api/meta phải có trường seed_error để chẩn đoán từ xa');
      assert.equal(meta.seed_error, null, 'seed chạy được thì seed_error phải null');
      // Portal có thành viên để đăng nhập — nếu không, client sập ở `target.id`.
      const members = await (await fetch(`${base}/api/members`)).json();
      assert.ok(Array.isArray(members.items) && members.items.length > 0,
        'phải có thành viên, nếu không portal không có ai để đăng nhập');
    });
  });
});

/* ------------------------------------------------------------------------ *
 * LỖI BIGINT — loại lỗi tệ nhất: test xanh, production chết, không log.
 *
 * `pg` trả `count(*)` (bigint/int8) dưới dạng CHUỖI "0"; PGlite trả SỐ. Nên
 * `if (count === 0)` đúng trong test nhưng SAI trên Supabase ⇒ seed không bao
 * giờ chạy ⇒ portal sập vì không có thành viên để đăng nhập.
 *
 * Test dưới đây không kiểm PGlite (nó vốn trả số). Nó kiểm ĐÚNG thứ đã hỏng:
 * rằng code so sánh có ép kiểu, và rằng driver thật được cấu hình ép int8.
 * ------------------------------------------------------------------------ */

describe('kiểu dữ liệu trả về của driver Postgres', () => {
  test('driver `pg` phải ép int8 (count(*) ) về Number, không để chuỗi', async () => {
    // Đọc mã nguồn: `setTypeParser(20, …)` là thứ bắt buộc phải có.
    const src = fs.readFileSync(path.join(ROOT, 'portal', 'lib', 'sql.mjs'), 'utf8');
    assert.match(src, /setTypeParser\(20/, 'thiếu ép int8 ⇒ count(*) trả chuỗi "0" trên Supabase');
    assert.match(src, /setTypeParser\(1700/, 'thiếu ép numeric ⇒ SUM/AVG trả chuỗi');
  });

  test('code đếm thành viên phải ép Number tường minh (hàng rào thứ hai)', async () => {
    const src = fs.readFileSync(path.join(ROOT, 'portal', 'server.mjs'), 'utf8');
    // Không được so sánh thẳng `=== 0` trên giá trị thô từ DB.
    assert.doesNotMatch(src, /\(await portal\.db\.get\('SELECT count\(\*\) AS n FROM members'\)\)\.n === 0/,
      'so sánh thẳng `.n === 0` sẽ sai khi driver trả chuỗi — phải bọc Number()');
    assert.match(src, /Number\(rawCount\)/, 'phải ép Number tường minh khi đếm thành viên');
  });

  test('mô phỏng driver trả CHUỖI: seed vẫn phải chạy', async () => {
    // Đây chính là điều kiện trên Supabase. Ta giả lập một DB mà count(*) trả
    // chuỗi "0", rồi khẳng định portal vẫn nạp được thành viên.
    const { newDb } = await import('./_pg.mjs');
    const db = await newDb();
    const realGet = db.get.bind(db);
    let calls = 0;
    db.get = async (sql, ...args) => {
      const r = await realGet(sql, ...args);
      // Chỉ đổi hành vi cho đúng truy vấn đếm thành viên, và chỉ lần đầu.
      if (/count\(\*\) AS n FROM members/.test(sql) && r && calls++ === 0) {
        return { ...r, n: String(r.n) };
      }
      return r;
    };
    try {
      const { createPortalServer } = await import('../../portal/server.mjs');
      const app = await createPortalServer({ database: db, env: { ...process.env, PORTAL_DB: ':memory:' } });
      assert.ok(app.seedError === null, `seed phải chạy được, lỗi: ${app.seedError}`);
      const items = await app.portal.members();
      assert.ok(items.length > 0, 'phải có thành viên dù count(*) trả chuỗi "0"');
    } finally {
      await db.close?.();
    }
  });
});
