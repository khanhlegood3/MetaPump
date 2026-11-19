/**
 * Fitness function cho UI của demo — bắt lỗi mà test HTTP không thấy:
 *   1. mọi thẻ <script>/<link> của HTML đều tồn tại thật (bắt 404)
 *   2. JS của trang không ném lỗi cú pháp (node --check)
 *   3. HTML không tham chiếu tài nguyên ngoài (offline-safe, giống P02 gate)
 *   4. server thật phục vụ được từng asset với content-type đúng
 *
 * Chạy: node demo/docsend/test/ui.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from '../server.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const PUBLIC = path.join(ROOT, 'public');

const htmlFiles = fs.readdirSync(PUBLIC).filter((f) => f.endsWith('.html'));
const badScript = {};

test('có đủ 2 trang HTML (studio console + trình xem)', () => {
  assert.deepEqual(htmlFiles.sort(), ['index.html', 'view.html']);
});

test('mọi asset mà HTML tham chiếu đều tồn tại trên đĩa', () => {
  for (const f of htmlFiles) {
    const html = fs.readFileSync(path.join(PUBLIC, f), 'utf8');
    const refs = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
    assert.ok(refs.length > 0, `${f} phải có ít nhất một asset`);
    for (const r of refs) {
      const abs = path.join(PUBLIC, r.replace('/assets/', ''));
      assert.ok(fs.existsSync(abs), `${f} trỏ tới ${r} nhưng file không tồn tại`);
    }
  }
});

test('HTML không gọi ra ngoài (không CDN, không font ngoài, không analytics)', () => {
  for (const f of htmlFiles) {
    const html = fs.readFileSync(path.join(PUBLIC, f), 'utf8');
    assert.doesNotMatch(html, /(src|href)="https?:\/\//, `${f} có tài nguyên ngoài`);
  }
});

test('JS của demo hợp lệ cú pháp (node --check)', () => {
  const files = fs.readdirSync(PUBLIC).filter((f) => f.endsWith('.js'))
    .concat(['server.mjs', 'store.mjs', 'policy.mjs', 'security.mjs'])
    .map((f) => (['server.mjs', 'store.mjs', 'policy.mjs', 'security.mjs'].includes(f) ? path.join(ROOT, f) : path.join(PUBLIC, f)));
  for (const abs of files) {
    try { execFileSync(process.execPath, ['--check', abs], { stdio: 'pipe' }); }
    catch (e) { badScript[abs] = String(e.stderr || e.message); }
  }
  assert.deepEqual(badScript, {});
});

test('server phục vụ /, /v/:token và /assets/* với content-type đúng', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-ui-'));
  const { server, store, seedInfo } = createServer({ dbPath: ':memory:', uploadDir: dir });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => { server.close(); store.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  const root = await fetch(base + '/');
  assert.equal(root.status, 200);
  assert.match(root.headers.get('content-type'), /text\/html/);
  assert.match(await root.text(), /Studio console/);

  const viewer = await fetch(base + seedInfo.links.public);
  assert.equal(viewer.status, 200);
  assert.match(await viewer.text(), /view\.js/);

  for (const [asset, type] of [['style.css', /text\/css/], ['app.js', /javascript/], ['view.js', /javascript/]]) {
    const r = await fetch(base + '/assets/' + asset);
    assert.equal(r.status, 200, asset);
    assert.match(r.headers.get('content-type'), type, asset);
  }
});

test('CSP phục vụ tới trình duyệt chặn script ngoài + chặn nhúng site khác', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-ui-'));
  const { server, store } = createServer({ dbPath: ':memory:', uploadDir: dir });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => { server.close(); store.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  const r = await fetch(base + '/');
  const csp = r.headers.get('content-security-policy');
  assert.match(csp, /script-src 'self'/);
  assert.match(csp, /object-src 'self'/);
  assert.doesNotMatch(csp, /unsafe-inline/);
  assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
});

test('path traversal trên route tĩnh bị chặn', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-ui-'));
  const { server, store } = createServer({ dbPath: ':memory:', uploadDir: dir });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => { server.close(); store.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  for (const p of ['/assets/..%2f..%2fserver.mjs', '/assets/../../server.mjs', '/assets/app.js%00.png']) {
    const r = await fetch(base + p);
    assert.ok([400, 404].includes(r.status), `${p} → ${r.status}`);
  }
});
