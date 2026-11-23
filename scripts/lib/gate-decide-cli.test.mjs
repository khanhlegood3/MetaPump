/**
 * Test CLI `gate_decide.mjs` — kiểm **mã thoát**, vì đó là thứ CI và người dùng
 * thực sự dựa vào. In ra chữ đúng mà exit sai là lỗi tệ nhất trong loại này:
 * con người đọc "ổn" trong khi script chặn merge thấy hỏng.
 *
 * Mọi lần chạy đều bằng `spawnSync` với `fetch` bị chặn qua env rỗng — không có
 * lần nào ra Internet.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.join(HERE, '..', 'gate_decide.mjs');
const ROOT = path.join(HERE, '..', '..');
const SIGNOFF = path.join(ROOT, 'docs', 'gates', 'P05-signoff.md');

/** Chạy CLI với env CHO TRƯỚC, xoá sạch khoá thừa. */
function run(args, env = {}) {
  const base = { PATH: process.env.PATH };
  const r = spawnSync(process.execPath, [CLI, ...args], {
    env: { ...base, ...env },
    encoding: 'utf8',
    timeout: 20000,
  });
  return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
}

describe('gate_decide.mjs — mã thoát', () => {
  test('--help ⇒ 0', () => {
    const r = run(['--help']);
    assert.equal(r.code, 0);
    assert.match(r.out, /KHÔNG ký hộ/);
  });

  test('--dry-run trên tệp signoff ⇒ 0 và KHÔNG gọi mạng', () => {
    const r = run(['--dry-run', SIGNOFF]);
    assert.equal(r.code, 0);
    const j = JSON.parse(r.out);
    assert.equal(j.dryRun, true);
    assert.equal(j.questions.length, 4, 'bốn câu hỏi gate');
    assert.ok(j.artifactBytes > 0);
  });

  test('--dry-run KHÔNG cần khoá — đó là toàn bộ điểm của nó', () => {
    const r = run(['--dry-run', SIGNOFF]);
    assert.equal(r.code, 0);
  });

  test('tệp không phải P0x-signoff ⇒ 1, và nói rõ vì sao', () => {
    const r = run(['README.md']);
    assert.equal(r.code, 1);
    assert.match(r.err, /không phải tệp signoff/);
  });

  test('tệp không tồn tại ⇒ 1', () => {
    const r = run(['docs/gates/P99-signoff.md']);
    assert.equal(r.code, 1);
  });

  test('cờ lạ ⇒ 1, không im lặng bỏ qua', () => {
    const r = run(['--khong-co-co-nay', SIGNOFF]);
    assert.equal(r.code, 1);
    assert.match(r.err, /cờ lạ/);
  });
});

describe('gate_decide.mjs — chặn CI đúng THỨ TỰ', () => {
  // Đây là lỗi đã mắc một lần ở `decide_gate.mjs` (ADR-0029 §6.6): đặt khối
  // chặn CI TRƯỚC nhánh --dry-run ⇒ chính bước CI `--dry-run` chết với exit 2.
  test('CI=true + --dry-run ⇒ 0 (KHÔNG bị chặn)', () => {
    const r = run(['--dry-run', SIGNOFF], { CI: 'true' });
    assert.equal(r.code, 0, `--dry-run phải chạy được trong CI, nhận: ${r.err}`);
  });

  test('CI=true + gọi thật ⇒ 2, và nói rõ lý do', () => {
    const r = run([SIGNOFF], { CI: 'true', OPENROUTER_API_KEY: 'sk-or-gia' });
    assert.equal(r.code, 2);
    assert.match(r.err, /Từ chối chạy trong CI/);
  });

  test('CI=true + gọi thật KHÔNG được ra mạng (không có key hợp lệ nào được dùng)', () => {
    // Nếu nó chọc ra mạng thì sandbox sẽ treo/timeout, không trả nhanh thế này.
    const r = run([SIGNOFF], { CI: 'true' });
    assert.equal(r.code, 2);
    assert.doesNotMatch(r.err, /network|ECONN/i);
  });
});

describe('gate_decide.mjs — chọn provider', () => {
  test('không có key nào ⇒ 2 kèm tên biến cần đặt', () => {
    const r = run([SIGNOFF]);
    assert.equal(r.code, 2);
    assert.match(r.err, /no_key/);
    assert.match(r.err, /OPENROUTER_API_KEY/);
  });

  test('CẢ HAI key mà không --provider ⇒ 2 ambiguous, KHÔNG chọn hộ', () => {
    const r = run([SIGNOFF], { OPENROUTER_API_KEY: 'a', GEMINI_API_KEY: 'b' });
    assert.equal(r.code, 2);
    assert.match(r.err, /ambiguous_provider/);
  });

  test('--provider openrouter chỉ định rõ ⇒ qua được cửa chọn provider', () => {
    // Không kiểm kết quả mạng (sandbox không ra Internet). Chỉ kiểm rằng nó
    // KHÔNG bị chặn ở cửa chọn provider — nó đi tới bước gọi và hỏng ở mạng.
    const r = run(['--provider', 'openrouter', SIGNOFF], { OPENROUTER_API_KEY: 'sk-or-gia' });
    assert.doesNotMatch(r.err, /ambiguous_provider|no_key/);
    assert.match(r.err, /không đo được|network/);
  });

  test('lỗi mạng phải nói KỸ THUẬT, không được để hiểu là "đạt"', () => {
    const r = run(['--provider', 'openrouter', SIGNOFF], { OPENROUTER_API_KEY: 'sk-or-gia' });
    assert.equal(r.code, 1);
    assert.match(r.err, /KỸ THUẬT/);
    assert.match(r.err, /không phải nội dung đạt/);
  });
});

describe('gate_decide.mjs — không in khoá bao giờ', () => {
  test('khoá giả không xuất hiện trong stdout lẫn stderr', () => {
    const SECRET = 'sk-or-BAY-DAT-MA-NAY-LA-BI-MAT';
    for (const args of [['--dry-run', SIGNOFF], [SIGNOFF], ['--provider', 'openrouter', SIGNOFF]]) {
      const r = run(args, { OPENROUTER_API_KEY: SECRET });
      assert.ok(!r.out.includes(SECRET), `stdout lộ khoá ở ${args.join(' ')}`);
      assert.ok(!r.err.includes(SECRET), `stderr lộ khoá ở ${args.join(' ')}`);
    }
  });
});

describe('gate_decide.mjs — CI của repo chạy được nó', () => {
  test('tệp signoff thật có trong repo, để test trên không bị vô nghĩa', () => {
    assert.ok(fs.existsSync(SIGNOFF), `thiếu ${SIGNOFF} — test trên sẽ là test rỗng`);
  });

  test('--dry-run trên MỌI tệp signoff đều 0 — không chỉ P05', () => {
    const dir = path.join(ROOT, 'docs', 'gates');
    const files = fs.readdirSync(dir).filter((f) => /^P\d{2}-signoff\.md$/.test(f));
    assert.ok(files.length >= 5, `chỉ thấy ${files.length} tệp signoff`);
    for (const f of files) {
      const r = run(['--dry-run', path.join(dir, f)]);
      assert.equal(r.code, 0, `${f} đỏ: ${r.err}`);
      const j = JSON.parse(r.out);
      assert.equal(j.questions.length, 4, `${f}: phải đủ 4 câu hỏi`);
    }
  });
});
