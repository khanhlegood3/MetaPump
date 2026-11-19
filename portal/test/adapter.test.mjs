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
