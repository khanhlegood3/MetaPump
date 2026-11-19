/**
 * Test cho công cụ xuất ZIP chuẩn Poki (`scripts/export_poki_bundle.mjs`).
 *
 * VÌ SAO CẦN TEST RIÊNG
 * ---------------------
 * Công cụ này ghi ra tệp mà studio sẽ nộp lên cổng game. Một gói hỏng ở đây
 * không chỉ làm CI đỏ — nó làm studio tưởng lỗi của họ và sửa sai chỗ. Vì vậy
 * phần lớn test dưới đây kiểm bằng CÔNG CỤ HỆ ĐIỀU HÀNH (`unzip`, `sha256sum`,
 * `node --check`), không kiểm bằng chính code của ta: nếu ta có bug trong
 * `buildZip`, một test tự kiểm bằng `buildZip` sẽ không bao giờ thấy.
 *
 * Ba nhóm:
 *   1. Chạy CLI thật, đọc ZIP thật bằng `unzip` — đường đi y như studio.
 *   2. Cấu trúc bắt buộc: index.html + game.js + assets/ phải cùng có mặt.
 *   3. Đường hỏng: tham số sai, game không tồn tại phải exit khác 0.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const CLI = path.join(ROOT, 'scripts', 'export_poki_bundle.mjs');

/** Chạy CLI. Trả `{ status, stdout, stderr }` — không ném khi exit khác 0. */
function runCli(args, opts = {}) {
  try {
    const stdout = execFileSync(process.execPath, [CLI, ...args], {
      cwd: ROOT, encoding: 'utf8', stdio: 'pipe', ...opts,
    });
    return { status: 0, stdout, stderr: '' };
  } catch (err) {
    return {
      status: err.status ?? 1,
      stdout: String(err.stdout || ''),
      stderr: String(err.stderr || ''),
    };
  }
}

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

/** Xuất gói vào thư mục tạm, giải nén, trả đường dẫn. Tự dọn sau khi dùng. */
function exportAndUnzip(args = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-export-'));
  const out = path.join(dir, 'out');
  const r = runCli(['--out', out, ...args]);
  return { dir, out, r, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

describe('export_poki_bundle — gói thật, kiểm bằng công cụ hệ điều hành', () => {
  test('CLI tạo ZIP, unzip đọc được, sha256sum -c đạt', () => {
    const { dir, out, r, cleanup } = exportAndUnzip();
    try {
      assert.equal(r.status, 0, `CLI phải exit 0. stderr: ${r.stderr}`);
      const zips = fs.readdirSync(out).filter((f) => f.endsWith('.zip'));
      assert.equal(zips.length, 1, 'phải có đúng một tệp .zip');
      assert.match(zips[0], /^neon_drift-v1\.0-poki\.zip$/,
        'tên ZIP phải nói rõ đây là gói chuẩn Poki');

      const zipPath = path.join(out, zips[0]);
      // `unzip -t` kiểm CRC của mọi entry — đây là kiểm toàn vẹn thật.
      const t = execFileSync('unzip', ['-t', zipPath], { encoding: 'utf8' });
      assert.match(t, /No errors detected/, 'CRC mọi entry phải đúng');

      const x = path.join(dir, 'x');
      execFileSync('unzip', ['-o', '-q', zipPath, '-d', x]);
      // Lệnh y hệt studio chạy sau khi giải nén.
      const check = execFileSync('sha256sum', ['-c', 'SHA256.txt'], { cwd: x, encoding: 'utf8' });
      assert.match(check, /OK/);
      assert.doesNotMatch(check, /FAILED/, 'không tệp nào được lệch băm');
      // game.js phải parse được — bắt lỗi ghép module / shebang lẫn.
      assert.doesNotThrow(() => execFileSync('node', ['--check', path.join(x, 'game.js')]));
    } finally {
      cleanup();
    }
  });

  test('gói có ĐỦ ba thành phần: index.html + game.js + assets/', () => {
    const { dir, out, cleanup } = exportAndUnzip();
    try {
      const zip = fs.readdirSync(out).find((f) => f.endsWith('.zip'));
      const x = path.join(dir, 'x');
      execFileSync('unzip', ['-o', '-q', path.join(out, zip), '-d', x]);

      assert.ok(fs.existsSync(path.join(x, 'index.html')), 'thiếu index.html');
      assert.ok(fs.existsSync(path.join(x, 'game.js')), 'thiếu game.js');
      // Đây là điểm từng hỏng: game chưa có tài nguyên nên ZIP không có assets/,
      // và studio mở ra không thấy chỗ đặt hình. Thư mục phải tồn tại kể cả rỗng.
      assert.ok(fs.existsSync(path.join(x, 'assets')), 'thiếu thư mục assets/');
      assert.ok(fs.statSync(path.join(x, 'assets')).isDirectory(), 'assets phải là thư mục');
    } finally {
      cleanup();
    }
  });

  test('index.html không có đường dẫn tuyệt đối, và chỉ nạp đúng SDK Poki', () => {
    const { dir, out, cleanup } = exportAndUnzip();
    try {
      const zip = fs.readdirSync(out).find((f) => f.endsWith('.zip'));
      const x = path.join(dir, 'x');
      execFileSync('unzip', ['-o', '-q', path.join(out, zip), '-d', x]);
      const html = fs.readFileSync(path.join(x, 'index.html'), 'utf8');

      const refs = [...html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/g)].map((m) => m[1]);
      assert.ok(refs.length > 0, 'phải có ít nhất một tham chiếu');
      for (const ref of refs) {
        if (ref === 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js') continue;
        assert.doesNotMatch(ref, /^[a-z]+:\/\//i, `tham chiếu ra ngoài gói: ${ref}`);
        assert.doesNotMatch(ref, /^\//, `đường dẫn tuyệt đối: ${ref}`);
      }
      assert.ok(refs.includes('https://game-cdn.poki.com/scripts/v2/poki-sdk.js'),
        'phải nạp ĐÚNG URL SDK Poki — không có nó thì không qua Inspector');
      // Không script inline: CSP của cổng thường chặn.
      assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?\S[\s\S]*?<\/script>/i,
        'không được có script inline');
    } finally {
      cleanup();
    }
  });

  test('manifest.json tự mô tả và băm khớp tệp thật trong gói', () => {
    const { dir, out, cleanup } = exportAndUnzip();
    try {
      const zip = fs.readdirSync(out).find((f) => f.endsWith('.zip'));
      const x = path.join(dir, 'x');
      execFileSync('unzip', ['-o', '-q', path.join(out, zip), '-d', x]);
      const m = JSON.parse(fs.readFileSync(path.join(x, 'manifest.json'), 'utf8'));

      assert.equal(m.format, 'metapump-poki-bundle');
      assert.equal(m.entry, 'index.html');
      assert.equal(m.sdk.provider, 'poki');
      assert.equal(m.sdk.url, 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js');

      // Băm trong manifest phải khớp nội dung thật — không phải số trang trí.
      for (const f of m.files) {
        const actual = sha(fs.readFileSync(path.join(x, f.path)));
        assert.equal(actual, f.sha256, `sha256 của ${f.path} trong manifest phải khớp tệp thật`);
        assert.equal(fs.statSync(path.join(x, f.path)).size, f.bytes,
          `bytes của ${f.path} phải khớp`);
      }
    } finally {
      cleanup();
    }
  });
});

describe('export_poki_bundle — đường hỏng phải bị chặn', () => {
  test('game không tồn tại ⇒ exit 2, không ghi tệp nào', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-bad-'));
    try {
      const r = runCli(['--game', 'khong_co_game_nay', '--out', path.join(dir, 'o')]);
      assert.equal(r.status, 2, 'phải exit 2 (dùng sai), không phải 0');
      assert.match(r.stderr, /Không có game/);
      // Không được tạo thư mục ra gói rỗng — studio sẽ tưởng đã xuất được.
      assert.equal(fs.existsSync(path.join(dir, 'o')), false, 'không được ghi gì');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('tham số lạ ⇒ exit 2, không im lặng bỏ qua', () => {
    const r = runCli(['--tham-so-la']);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /tham số lạ/);
  });

  test('--check chỉ kiểm, KHÔNG ghi tệp', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-chk-'));
    try {
      const out = path.join(dir, 'o');
      const r = runCli(['--check', '--out', out]);
      assert.equal(r.status, 0, `--check phải đạt. stderr: ${r.stderr}`);
      assert.equal(fs.existsSync(out), false, '--check không được tạo thư mục');
      assert.match(r.stdout, /không ghi tệp/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('--help in cách dùng và exit 0', () => {
    const r = runCli(['--help']);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /--game/);
    assert.match(r.stdout, /--out/);
  });
});
