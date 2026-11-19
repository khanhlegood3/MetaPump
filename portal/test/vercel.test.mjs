/**
 * Adapter Vercel: kiểm đúng cơ chế mà Vercel dùng — KHÔNG có `listen`, chỉ
 * `server.emit('request', …)`.
 *
 * Vì sao phải test riêng: đây là chỗ duy nhất khác biệt giữa "chạy local" và
 * "chạy trên Vercel". Nếu nó hỏng, mọi thứ khác vẫn xanh trong test và trang
 * thật trả 500 — kiểu lỗi chỉ phát hiện khi đã deploy.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Readable, Writable } from 'node:stream';

import { createPortalServer } from '../server.mjs';
import { newDb } from './_pg.mjs';

/** Một response giả đủ giống `http.ServerResponse` cho tầng route dùng. */
function fakeResponse() {
  const state = { status: 200, headers: {}, chunks: [], finished: false };
  const res = new Writable({
    write(chunk, _enc, cb) { state.chunks.push(chunk); cb(); },
  });
  res.statusCode = 200;
  res.setHeader = (k, v) => { state.headers[String(k).toLowerCase()] = v; };
  res.getHeader = (k) => state.headers[String(k).toLowerCase()];
  res.writeHead = (code, headers) => {
    state.status = code;
    if (headers) for (const [k, v] of Object.entries(headers)) state.headers[String(k).toLowerCase()] = v;
    return res;
  };
  res.end = (body) => {
    if (body) state.chunks.push(Buffer.isBuffer(body) ? body : Buffer.from(String(body)));
    state.finished = true;
    res.emit('finish');
    return res;
  };
  res.state = state;
  res.text = () => Buffer.concat(state.chunks).toString();
  return res;
}

function fakeRequest({ method = 'GET', url = '/', body = null, headers = {} } = {}) {
  const req = Readable.from([body ? Buffer.from(body) : Buffer.alloc(0)]);
  Object.assign(req, { method, url, headers });
  return req;
}

/** Gọi server đúng cách Vercel/Node gọi: phát sự kiện 'request'. */
async function invoke(app, opts) {
  const res = fakeResponse();
  app.server.emit('request', fakeRequest(opts), res);
  for (let i = 0; i < 200 && !res.state.finished; i++) await new Promise((r) => setTimeout(r, 10));
  return { status: res.state.status, headers: res.state.headers, body: res.text() };
}

describe('adapter serverless (Vercel)', () => {
  test('không listen vẫn phục vụ được — đây là điều kiện để chạy trên Vercel', async () => {
    const app = await createPortalServer({ database: await newDb(), env: {} });
    // Không gọi app.server.listen ở đâu cả.
    assert.equal(app.server.listening, false, 'server không được listen');
    const r = await invoke(app, { url: '/api/meta' });
    assert.equal(r.status, 200);
    assert.match(r.headers['content-type'], /application\/json/);
    await app.portal.close();
  });

  test('GET / trả HTML của portal', async () => {
    const app = await createPortalServer({ database: await newDb(), env: {} });
    const r = await invoke(app, { url: '/' });
    assert.equal(r.status, 200);
    assert.match(r.headers['content-type'], /text\/html/);
    assert.match(r.body, /MetaPump/);
    await app.portal.close();
  });

  test('POST có body đọc được (Vercel đọc body sẵn rồi chuyển vào)', async () => {
    const app = await createPortalServer({ database: await newDb(), env: {} });
    const link = await app.dossier.createLink({ label: 'vercel' });

    const bad = await invoke(app, {
      method: 'POST', url: `/api/doc/${link.token}/open`,
      body: JSON.stringify({ passcode: 'sai-ma' }), headers: { 'content-type': 'application/json' },
    });
    assert.equal(bad.status, 403, 'mã sai phải bị chặn qua adapter');

    const good = await invoke(app, {
      method: 'POST', url: `/api/doc/${link.token}/open`,
      body: JSON.stringify({ passcode: 'khanhle' }), headers: { 'content-type': 'application/json' },
    });
    assert.equal(good.status, 200);
    const d = JSON.parse(good.body);
    assert.match(d.watermark_id, /^WM-/);
    await app.portal.close();
  });

  test('trang /doc/:token phục vụ được qua adapter (rewrite của Vercel trỏ vào đây)', async () => {
    const app = await createPortalServer({ database: await newDb(), env: {} });
    const link = await app.dossier.createLink({});
    const r = await invoke(app, { url: `/doc/${link.token}` });
    assert.equal(r.status, 200);
    assert.match(r.body, /dossier\.js/);
    await app.portal.close();
  });

  test('404 vẫn là 404, không phải 500', async () => {
    const app = await createPortalServer({ database: await newDb(), env: {} });
    const r = await invoke(app, { url: '/khong-co-route-nay' });
    assert.equal(r.status, 404);
    await app.portal.close();
  });

  test('thiếu DATABASE_URL trên Vercel ⇒ báo lỗi rõ, KHÔNG rơi về SQLite', async () => {
    await assert.rejects(
      async () => createPortalServer({ env: { VERCEL: '1' } }),
      /DATABASE_URL/,
      'phải ném lỗi thay vì âm thầm dùng ổ đĩa tạm',
    );
  });
});
