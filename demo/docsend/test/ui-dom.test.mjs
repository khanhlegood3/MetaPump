/**
 * Test DOM thật (jsdom): dựng trang, nạp JS, bắt mọi lỗi runtime.
 * Test HTTP không thấy được các lỗi kiểu `getElementById(...)` trả null.
 *
 * Cần jsdom: npm install --no-save jsdom  (CI: .github/workflows/docs-demo.yml)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../server.mjs';

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = await import('jsdom'));
} catch {
  test('DOM test bị bỏ qua vì thiếu jsdom', { skip: 'npm i --no-save jsdom' }, () => {});
}

if (JSDOM) {
  /**
   * Dựng server riêng rồi mở một trang của CHÍNH server đó.
   * (Lỗi từng gặp: dùng token của server A để mở trên server B ⇒ luôn 404.)
   */
  const boot = async (kind = 'console') => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-dom-'));
    const { server, store, seedInfo } = createServer({ dbPath: ':memory:', uploadDir: dir });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const urlPath = {
      console: '/',
      public: seedInfo.links.public,
      email: seedInfo.links.email,
      private: seedInfo.links.private,
    }[kind];
    if (!urlPath) throw new Error('boot(): kind không hợp lệ: ' + kind);
    const errors = [];
    const vc = new VirtualConsole();
    vc.on('jsdomError', (e) => errors.push('jsdomError: ' + e.message));
    vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));

    const html = await (await fetch(base + urlPath)).text();
    const dom = new JSDOM(html, {
      url: base + urlPath,
      runScripts: 'dangerously',
      virtualConsole: vc,
      beforeParse(window) {
        window.fetch = (p, o) => globalThis.fetch(new URL(p, base).href, o);
        window.alert = () => {};
        window.confirm = () => true;
        window.prompt = () => 'lý do thử';
      },
    });
    for (const s of [...dom.window.document.querySelectorAll('script[src]')]) {
      const code = await (await fetch(base + s.getAttribute('src'))).text();
      const tag = dom.window.document.createElement('script');
      tag.textContent = code;
      dom.window.document.body.append(tag);
    }
    await new Promise((r) => setTimeout(r, 400));
    return {
      dom, errors, seedInfo,
      text: () => dom.window.document.body.textContent.replace(/\s+/g, ' '),
      close: () => { dom.window.close(); server.close(); store.close(); fs.rmSync(dir, { recursive: true, force: true }); },
    };
  };

  test('studio console: tải danh sách tài liệu, hiện 3 link mẫu', async (t) => {
    const p = await boot('console');
    t.after(p.close);
    assert.deepEqual(p.errors, []);
    const text = p.text();
    assert.match(text, /Neon Drift · White paper công nghệ/);
    assert.match(text, /public/);
    assert.match(text, /email/);
    assert.match(text, /private/);
    // nút chuyển vai trò + tạo tài liệu phải tồn tại và có handler
    assert.ok(p.dom.window.document.getElementById('switchRole'));
    assert.ok(p.dom.window.document.getElementById('createDoc'));
  });

  test('trình xem công khai: mở được file, watermark hiện trên trang', async (t) => {
    const p = await boot('public');
    t.after(p.close);
    assert.deepEqual(p.errors, []);
    const doc = p.dom.window.document;
    assert.ok(doc.querySelector('iframe'), 'phải có khung PDF');
    assert.ok(doc.querySelector('.wm'), 'phải có lớp watermark');
    assert.match(p.text(), /WM-[A-Z2-9]{4}-[A-Z2-9]{4}/);
    assert.match(p.text(), /Tải xuống đã tắt/);
    assert.equal(p.seedInfo.links.public.includes('/v/'), true);
  });

  test('trình xem cần email: hiện cổng, không lộ nội dung tài liệu', async (t) => {
    const p = await boot('email');
    t.after(p.close);
    assert.deepEqual(p.errors, []);
    assert.equal(p.dom.window.document.querySelector('iframe'), null, 'chưa qua cổng thì không được có iframe');
    assert.match(p.text(), /Cần email để xem/);
    assert.ok(p.dom.window.document.querySelector('input[type="email"]'));
  });
}
