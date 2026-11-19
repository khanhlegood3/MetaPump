/**
 * Test cho gói chuẩn cổng game (Poki): index.html + game.js + assets/.
 *
 * Bốn quy tắc cấu trúc, và mỗi quy tắc có một test DƯƠNG (gói đúng phải qua)
 * lẫn một test ÂM (gói sai phải bị bắt). Test âm mới là thứ chứng minh cổng
 * thật sự chặn — không có nó thì validator chỉ là một hàm luôn trả về true.
 *
 * Nhóm cuối chạy gói trong DOM giả để khẳng định nó CHẠY, không chỉ đúng hình
 * thức. Bài học từ lần trước: shebang lẫn trong game.js qua được mọi kiểm tra
 * cấu trúc mà vẫn làm cả gói chết.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

import {
  validateBundleStructure, buildPokiBundle, buildIndexHtml, bundleIntoOneFile,
  BUNDLE_LAYOUT,
} from '../lib/game-bundle.mjs';
import { runBundleInFakePage, buildSpecBundle, BUNDLE_SPECS } from '../../scripts/check_poki_bundle.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SPEC = BUNDLE_SPECS[0];

/* ------------------------- 1. bốn quy tắc cấu trúc ------------------------ */

describe('cấu trúc gói — bốn quy tắc', () => {
  const base = [
    { path: 'index.html', content: buildIndexHtml({ title: 'T' }) },
    { path: 'game.js', content: 'var a = 1;' },
  ];

  test('DƯƠNG: gói đúng thì không vi phạm gì', () => {
    const r = validateBundleStructure([
      ...base,
      { path: 'assets/tex.png', content: 'x' },
      { path: 'manifest.json', content: '{}' },
    ]);
    assert.equal(r.ok, true, JSON.stringify(r.violations));
  });

  test('ÂM: thiếu index.html hoặc game.js', () => {
    assert.equal(
      validateBundleStructure([{ path: 'game.js', content: '' }])
        .violations.some((v) => v.rule === 'missing_file' && v.file === 'index.html'),
      true,
    );
    assert.equal(
      validateBundleStructure([{ path: 'index.html', content: '' }])
        .violations.some((v) => v.rule === 'missing_file' && v.file === 'game.js'),
      true,
    );
  });

  test('ÂM: đường dẫn tuyệt đối (quy tắc 1) — cả trong tên tệp lẫn trong nội dung', () => {
    const a = validateBundleStructure([...base, { path: '/assets/x.png', content: '' }]);
    assert.ok(a.violations.some((v) => v.rule === 'absolute_path'));

    const b = validateBundleStructure([
      { path: 'index.html', content: '<script src="/game.js"></script>' },
      { path: 'game.js', content: '' },
    ]);
    assert.ok(b.violations.some((v) => v.rule === 'absolute_path' && v.file === 'index.html'));
  });

  test('ÂM: tham chiếu ra ngoài gói (quy tắc 2) — CDN, http, protocol-relative', () => {
    for (const ref of [
      'https://cdn.example.com/lib.js',
      'http://example.com/x.js',
      '//cdn.example.com/x.js',
    ]) {
      const r = validateBundleStructure([
        { path: 'index.html', content: `<script src="${ref}"></script>` },
        { path: 'game.js', content: '' },
      ]);
      assert.ok(
        r.violations.some((v) => v.rule === 'external_reference'),
        `phải bắt: ${ref}`,
      );
    }
  });

  test('ÂM: tham chiếu ngoài trong import và import() động', () => {
    const r = validateBundleStructure([
      { path: 'index.html', content: '' },
      { path: 'game.js', content: 'import x from "https://evil.example/x.js";' },
    ]);
    assert.ok(r.violations.some((v) => v.rule === 'external_reference'));

    const r2 = validateBundleStructure([
      { path: 'index.html', content: '' },
      { path: 'game.js', content: 'const m = import("https://evil.example/y.js");' },
    ]);
    assert.ok(r2.violations.some((v) => v.rule === 'external_reference'));
  });

  test('ÂM: đường dẫn viết hoa (quy tắc 3)', () => {
    const r = validateBundleStructure([...base, { path: 'assets/Tex.png', content: '' }]);
    assert.ok(r.violations.some((v) => v.rule === 'uppercase_path'));
  });

  test('ÂM: script inline trong index.html (quy tắc 4)', () => {
    const r = validateBundleStructure([
      { path: 'index.html', content: '<script>var x = 1;</script>' },
      { path: 'game.js', content: '' },
    ]);
    assert.ok(r.violations.some((v) => v.rule === 'inline_script'));
  });

  test('script rỗng KHÔNG bị coi là inline — tránh báo sai', () => {
    const r = validateBundleStructure([
      { path: 'index.html', content: '<script src="game.js"></script>' },
      { path: 'game.js', content: '' },
    ]);
    assert.equal(r.ok, true, JSON.stringify(r.violations));
  });

  test('ÂM: tệp ngoài gốc và ngoài assets/ (quy tắc vị trí)', () => {
    const r = validateBundleStructure([...base, { path: 'src/deep/a.js', content: '' }]);
    assert.ok(r.violations.some((v) => v.rule === 'unexpected_location'));
  });

  test('ÂM: thoát khỏi gói bằng ..', () => {
    const r = validateBundleStructure([...base, { path: 'assets/../../etc/passwd', content: '' }]);
    assert.ok(r.violations.some((v) => v.rule === 'outside_bundle'));
  });
});

/* --------------------------- 2. ghép mã thành game.js --------------------- */

describe('ghép module thành một tệp', () => {
  test('bỏ export, giữ nguyên thân hàm', () => {
    const js = bundleIntoOneFile({
      modules: [
        { path: 'a.mjs', content: 'export const X = 1;\nexport function makeGame() { return { X }; }' },
      ],
      mountName: 'mount', factoryName: 'makeGame',
    });
    assert.doesNotMatch(js, /^export\s/m);
    assert.match(js, /const X = 1;/);
    assert.match(js, /function makeGame\(\)/);
  });

  test('CẮT shebang — lỗi đã mắc, làm cả gói chết mà validator cấu trúc không thấy', () => {
    const js = bundleIntoOneFile({
      modules: [{ path: 'cli.mjs', content: '#!/usr/bin/env node\nexport function f() {}' }],
      mountName: 'mount', factoryName: 'f',
    });
    assert.equal(/^#!/m.test(js), false, 'shebang phải bị cắt');
    // Và kết quả phải là JS hợp lệ — kiểm bằng chính V8.
    assert.doesNotThrow(() => new vm.Script(js));
  });

  test('gói sinh ra phải parse được bằng V8', () => {
    const js = bundleIntoOneFile({
      modules: [{ path: 'a.mjs', content: 'export function makeGame() { return {}; }' }],
      mountName: 'mountNeonDrift', factoryName: 'makeGame',
    });
    assert.doesNotThrow(() => new vm.Script(js));
  });

  test('nguồn có import ⇒ NÉM LỖI, không lặng lẽ tạo gói hỏng', () => {
    assert.throws(
      () => bundleIntoOneFile({
        modules: [{ path: 'a.mjs', content: 'import x from "./b.mjs";\nexport const y = 1;' }],
        mountName: 'mount', factoryName: 'f',
      }),
      /có câu lệnh import/,
    );
  });
});

/* ------------------------- 3. index.html và manifest --------------------- */

describe('index.html và manifest', () => {
  test('index.html nạp game.js bằng đường dẫn TƯƠNG ĐỐI', () => {
    const html = buildIndexHtml({ title: 'Neon Drift', version: '1.0' });
    assert.match(html, /<script src="game\.js"><\/script>/);
    assert.doesNotMatch(html, /src="\//);
    assert.doesNotMatch(html, /<script(?![^>]*src)/i, 'không được có script inline');
  });

  test('index.html có canvas#stage và HUD mà game.js cần', () => {
    const html = buildIndexHtml({ title: 'X' });
    for (const id of ['stage', 'hud-score', 'hud-shards', 'hud-lives', 'hud-dist', 'hud-best', 'btn-play']) {
      assert.match(html, new RegExp(`id="${id}"`), `thiếu #${id}`);
    }
  });

  test('manifest tự mô tả đủ để studio biết mình cầm gì', () => {
    const { manifest } = buildPokiBundle({
      game: { id: 'g', name: 'G' }, version: '1.0',
      modules: [{ path: 'a.mjs', content: 'function f(){}' }],
      mountName: 'mount', factoryName: 'f',
    });
    assert.equal(manifest.format, 'poki-bundle');
    assert.equal(manifest.entry, BUNDLE_LAYOUT.html);
    assert.equal(manifest.script, BUNDLE_LAYOUT.js);
    assert.equal(manifest.assets_dir, 'assets/');
    assert.equal(manifest.target_env, 'staging1');
    assert.ok(Array.isArray(manifest.rules) && manifest.rules.length === 4);
  });

  test('gói dựng ra KHÔNG vi phạm chính bộ quy tắc của nó', () => {
    // Đây là test bắt lỗi thật: bản đầu tôi để cầu nối `gameport` inline trong
    // index.html, và chính validator của mình báo lỗi.
    const { violations } = buildPokiBundle({
      game: { id: 'g', name: 'G' }, version: '1.0',
      modules: [{ path: 'a.mjs', content: 'function f(){}' }],
      mountName: 'mount', factoryName: 'f',
    });
    assert.deepEqual(violations, [], JSON.stringify(violations));
  });
});

/* --------------------- 4. gói THẬT chạy được (DOM giả) ------------------- */

describe('gói Neon Drift chạy thật trong DOM giả', () => {
  test('cấu trúc đúng chuẩn', () => {
    const { violations, files } = buildSpecBundle(SPEC);
    assert.deepEqual(violations, []);
    assert.deepEqual(files.map((f) => f.path).sort(),
      ['game.js', 'index.html', 'manifest.json']);
  });

  test('nạp được, chạy liên tục, có vẽ, HUD cập nhật', () => {
    const { files } = buildSpecBundle(SPEC);
    const js = files.find((f) => f.path === 'game.js').content;

    const r = runBundleInFakePage({ js, frames: 240 });
    assert.ok(r.framesRan >= 100, `phải chạy được nhiều khung, nhận ${r.framesRan}`);
    assert.ok(r.drawCalls > 1000, `phải vẽ thật, nhận ${r.drawCalls} lệnh`);
    assert.notEqual(r.hud.score, undefined, 'HUD điểm phải được cập nhật');
    assert.equal(r.hud.lives, '3', 'số mạng ban đầu là 3');
  });

  test('thiếu canvas ⇒ báo lỗi rõ ràng, không im lặng', () => {
    const { files } = buildSpecBundle(SPEC);
    const js = files.find((f) => f.path === 'game.js').content;
    const errors = [];
    const stubDoc = { getElementById: () => null };
    const ctx = vm.createContext({
      window: { gameport: { postMessage() {} }, addEventListener() {} },
      document: stubDoc,
      console: { ...console, error: (m) => errors.push(m) },
      Date, Math, requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    });
    vm.runInContext(js, ctx);
    assert.ok(errors.some((e) => /canvas/i.test(String(e))),
      'phải nói rõ thiếu canvas');
  });
});

/* --------------------- 5. ZIP thật và kiểm toàn vẹn ---------------------- */

describe('ZIP gói chuẩn — kiểm bằng công cụ hệ điều hành', () => {
  test('unzip + sha256sum -c đều đạt', async () => {
    const fsMod = await import('node:fs');
    const os = await import('node:os');
    const { buildZip } = await import('../lib/game-handoff.mjs');
    const crypto = await import('node:crypto');

    const { files } = buildSpecBundle(SPEC);
    // Dựng SHA256.txt GIỐNG route tải: băm từng tệp, không băm tên zip.
    const manifest = JSON.parse(files.find((f) => f.path === 'manifest.json').content);
    const shaTxt = files
      .map((f) => `${crypto.createHash('sha256').update(f.content).digest('hex')}  ${f.path}`)
      .join('\n') + '\n';

    const zip = buildZip([...files, { path: 'SHA256.txt', content: shaTxt }]);
    const dir = fsMod.mkdtempSync(path.join(os.tmpdir(), 'mp-poki-'));
    try {
      fsMod.writeFileSync(path.join(dir, 'g.zip'), zip);
      const t = execFileSync('unzip', ['-t', path.join(dir, 'g.zip')], { encoding: 'utf8' });
      assert.match(t, /No errors detected/);

      execFileSync('unzip', ['-o', '-q', path.join(dir, 'g.zip'), '-d', path.join(dir, 'x')]);
      // Chính là lệnh studio sẽ chạy sau khi giải nén.
      const check = execFileSync('sha256sum', ['-c', 'SHA256.txt'],
        { cwd: path.join(dir, 'x'), encoding: 'utf8' });
      assert.match(check, /OK/);
      assert.doesNotMatch(check, /FAILED/);
      // Và game.js phải parse được.
      assert.doesNotThrow(() => execFileSync('node', ['--check', path.join(dir, 'x', 'game.js')]));
      assert.equal(manifest.format, 'poki-bundle');
    } finally {
      fsMod.rmSync(dir, { recursive: true, force: true });
    }
  });
});
