#!/usr/bin/env node
/**
 * XUẤT GÓI ZIP CHUẨN POKI — từ dòng lệnh, không cần đăng nhập portal.
 *
 * VÌ SAO CẦN TỆP NÀY
 * ------------------
 * Portal đã có route `GET /api/games/:id/source` trả ZIP đúng chuẩn, nhưng
 * route đó yêu cầu đăng nhập và đang chạy trong tiến trình server. Studio ngồi
 * ở máy khác không có cách nào tạo gói mà không dựng cả portal lên. Và người
 * kiểm toán / người review gói không nên phải có tài khoản chỉ để xem bên
 * trong ZIP có gì.
 *
 * Ba tình huống cần công cụ này:
 *   1. Studio tải gói mẫu để biết phải nộp đúng cấu trúc nào.
 *   2. CI dựng gói và đính kèm vào release — không dựng server.
 *   3. Người review giải nén, kiểm sha256, đọc mã — không tin lời khai.
 *
 * ĐIỀU QUAN TRỌNG NHẤT: gói xuất ra phải CHẠY ĐƯỢC, không chỉ đúng cấu trúc.
 * Vì vậy sau khi ghi ZIP, script tự kiểm lại ba tầng:
 *   a. Cấu trúc (validator của game-bundle.mjs) — không đường dẫn tuyệt đối…
 *   b. Cú pháp `game.js` bằng `node --check` — bắt lỗi ghép module
 *   c. Chạy trong trang giả (check_poki_bundle.mjs) — bắt game im lặng
 * Nếu bất kỳ tầng nào hỏng, script KHÔNG ghi tệp và trả exit 1. Ghi ra một
 * gói hỏng còn tệ hơn không ghi gì, vì studio sẽ tưởng lỗi của mình.
 *
 * DÙNG
 * ----
 *   node scripts/export_poki_bundle.mjs                    # tất cả game → dist/
 *   node scripts/export_poki_bundle.mjs --game neon_drift   # một game
 *   node scripts/export_poki_bundle.mjs --out /tmp/goi     # đổi thư mục ra
 *   node scripts/export_poki_bundle.mjs --no-run           # bỏ bước chạy thử
 *   node scripts/export_poki_bundle.mjs --check            # chỉ kiểm, không ghi
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

import { buildPokiBundle, validateBundleStructure } from '../portal/lib/game-bundle.mjs';
import { buildZip } from '../portal/lib/game-handoff.mjs';
import {
  BUNDLE_SPECS, buildSpecBundle, runBundleInFakePage,
} from './check_poki_bundle.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

/* --------------------------------------------------------------- tiện ích */

const c = {
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
};

function parseArgs(argv) {
  const out = { games: [], outDir: path.join(ROOT, 'dist', 'poki'), run: true, write: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') out.outDir = path.resolve(argv[++i]);
    else if (a === '--game') out.games.push(argv[++i]);
    else if (a === '--no-run') out.run = false;
    else if (a === '--check') out.write = false;
    else if (a === '--help' || a === '-h') {
      console.log(fs.readFileSync(import.meta.filename, 'utf8')
        .split('DÙNG\n * ----')[1].split('*/')[0]
        .replace(/^ \* ?/gm, ''));
      process.exit(0);
    } else {
      console.error(`tham số lạ: ${a}\nDùng --help để xem cách dùng.`);
      process.exit(2);
    }
  }
  return out;
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/* --------------------------------------------------- 3 tầng kiểm trước khi ghi */

/**
 * Tầng (b): kiểm cú pháp game.js bằng chính Node.
 *
 * Vì sao phải có: validator cấu trúc kiểm ĐƯỜNG DẪN, không kiểm CÚ PHÁP. Một
 * shebang lọt vào giữa game.js cho ra gói "đúng cấu trúc" mà chết ngay khi nạp.
 * `node --check` phát hiện điều đó trong 20ms.
 */
function checkSyntax(js) {
  const tmp = path.join(ROOT, 'dist', '.syntax-check.js');
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  fs.writeFileSync(tmp, js);
  try {
    execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' });
    return { ok: true };
  } catch (err) {
    return { ok: false, detail: String(err.stderr || err.message).split('\n').slice(0, 4).join(' ') };
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

/**
 * Tầng (c): chạy trong trang giả. Chỉ kiểm những gì chắc chắn là lỗi.
 *
 * "Chưa kết thúc lượt" KHÔNG phải lỗi, nên không đưa vào đây — bước chạy thử
 * đầy đủ ở check_poki_bundle.mjs đã kiểm luồng chết→chơi lại.
 */
async function checkRuns(js) {
  const r = await runBundleInFakePage({ js, frames: 120 });
  const problems = [];
  if (!r.started) problems.push('không có window.__metapumpStart — game không có đường khởi động');
  if (r.framesRan < 10) problems.push(`chỉ chạy ${r.framesRan} khung hình — vòng lặp đã dừng`);
  if (r.drawCalls < 1) problems.push('không có lệnh vẽ nào — game im lặng');
  const want = ['init', 'gameLoadingFinished', 'gameplayStart'];
  if (r.sdkLog.join('>') !== want.join('>')) {
    problems.push(`thứ tự SDK sai: [${r.sdkLog.join(', ')}] thay vì [${want.join(', ')}]`);
  }
  return { ok: problems.length === 0, problems, framesRan: r.framesRan, drawCalls: r.drawCalls };
}

/* ------------------------------------------------------------------- chính */

async function exportOne(spec, opts) {
  console.log(`\n${c.bold(`▶ ${spec.name} v${spec.version}`)} ${c.dim(`(${spec.id})`)}`);

  // ── dựng gói
  let built;
  try {
    built = buildSpecBundle(spec);
  } catch (err) {
    console.error(`  ${c.red('❌')} dựng gói thất bại: ${err.message}`);
    return { ok: false };
  }

  // ── (a) cấu trúc
  const structure = validateBundleStructure(built.files);
  if (!structure.ok) {
    for (const v of structure.violations) {
      console.error(`  ${c.red('❌')} cấu trúc: ${v.rule} — ${v.file} (${v.detail})`);
    }
    return { ok: false };
  }
  console.log(`  ${c.green('✓')} cấu trúc chuẩn Poki: ${built.files.map((f) => f.path).join(', ')}`);

  // ── manifest có sha256 của chính gói, tính TRƯỚC khi thêm nó vào gói
  const codeFiles = built.files.filter((f) => f.path !== 'manifest.json');
  const codeSha = sha256(codeFiles.map((f) => `${f.path}\n${f.content}`).join('\n'));

  const manifest = {
    format: 'metapump-poki-bundle',
    format_version: 1,
    game: spec.id,
    name: spec.name,
    version: spec.version,
    entry: 'index.html',
    sdk: {
      provider: 'poki',
      url: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js',
      required: true,
      note: 'Ngoại lệ DUY NHẤT của quy tắc "không tham chiếu ra ngoài gói".',
    },
    layout: {
      'index.html': 'điểm vào, đường dẫn tương đối, không script inline',
      'game.js': 'mã đã ghép thành IIFE tự chứa + cầu nối SDK',
      'assets/': 'tài nguyên tĩnh (có README.txt để thư mục tồn tại sau giải nén)',
      'SHA256.txt': 'băm từng tệp — kiểm bằng `sha256sum -c`',
    },
    sha256: codeSha,
    bytes: codeFiles.reduce((n, f) => n + Buffer.byteLength(String(f.content)), 0),
    files: codeFiles.map((f) => ({
      path: f.path,
      bytes: Buffer.byteLength(String(f.content)),
      sha256: sha256(String(f.content)),
    })),
  };

  /**
   * `assets/` PHẢI CÓ MẶT, kể cả khi rỗng.
   *
   * Cấu trúc nộp Poki là `index.html` + `game.js` + `assets/`. Một ZIP không có
   * thư mục `assets/` vẫn chạy, nhưng studio mở ra sẽ không thấy chỗ nào để đặt
   * hình/âm thanh và thường kết luận "gói này thiếu" — rồi tự tạo thư mục ở sai
   * vị trí, hoặc tệ hơn là nhúng base64 vào game.js.
   *
   * ZIP không lưu thư mục rỗng một cách đáng tin qua mọi công cụ giải nén, nên
   * ta đặt một tệp giải thích bên trong. Nó vô hại lúc chạy và tự trả lời câu
   * hỏi "thư mục này để làm gì".
   */
  const assetsReadme = [
    'Thư mục này chứa tài nguyên tĩnh của game: hình, âm thanh, font.',
    '',
    'QUY TẮC (giống quy tắc của cả gói):',
    '  - đường dẫn viết thường toàn bộ',
    '  - tham chiếu TƯƠNG ĐỐI từ index.html/game.js, ví dụ: assets/sprite.png',
    '  - không tham chiếu ra ngoài gói',
    '',
    'Hiện game chưa có tệp nhị phân nào nên thư mục này trống. Giữ lại để cấu',
    'trúc gói luôn đủ ba phần: index.html + game.js + assets/.',
  ].join('\n') + '\n';

  const files = [
    ...codeFiles,
    { path: 'assets/README.txt', content: assetsReadme },
    { path: 'manifest.json', content: JSON.stringify(manifest, null, 2) + '\n' },
  ];

  // ── (b) cú pháp
  const js = files.find((f) => f.path === 'game.js').content;
  const syntax = checkSyntax(js);
  if (!syntax.ok) {
    console.error(`  ${c.red('❌')} game.js sai cú pháp: ${syntax.detail}`);
    return { ok: false };
  }
  console.log(`  ${c.green('✓')} game.js hợp lệ cú pháp ${c.dim('(node --check)')}`);

  // ── (c) chạy thử
  if (opts.run) {
    const runs = await checkRuns(js);
    if (!runs.ok) {
      for (const p of runs.problems) console.error(`  ${c.red('❌')} ${p}`);
      return { ok: false };
    }
    console.log(`  ${c.green('✓')} chạy thử: ${runs.framesRan} khung · ${runs.drawCalls} lệnh vẽ · SDK đúng thứ tự`);
  } else {
    console.log(`  ${c.dim('· bỏ bước chạy thử (--no-run)')}`);
  }

  // ── SHA256.txt: băm TỪNG TỆP, để `sha256sum -c` chạy được sau khi giải nén
  const sums = files
    .map((f) => `${sha256(String(f.content))}  ${f.path}`)
    .join('\n');
  const withSums = [...files, { path: 'SHA256.txt', content: sums + '\n' }];

  const zip = buildZip(withSums);
  const name = `${spec.id}-v${spec.version}-poki.zip`;

  if (!opts.write) {
    console.log(`  ${c.dim(`· --check: không ghi tệp (sẽ là ${name}, ${zip.length} byte)`)}`);
    return { ok: true, name, zip, manifest };
  }

  fs.mkdirSync(opts.outDir, { recursive: true });
  const dest = path.join(opts.outDir, name);
  fs.writeFileSync(dest, zip);
  console.log(`  ${c.green('✓')} đã ghi ${c.bold(path.relative(ROOT, dest))} `
    + c.dim(`(${withSums.length} tệp, ${zip.length} byte)`));
  console.log(`  ${c.dim(`  sha256 gói: ${sha256(zip)}`)}`);

  return { ok: true, name, zip, manifest, dest };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  const specs = opts.games.length
    ? BUNDLE_SPECS.filter((s) => opts.games.includes(s.id))
    : BUNDLE_SPECS;

  if (opts.games.length && specs.length !== opts.games.length) {
    const known = BUNDLE_SPECS.map((s) => s.id).join(', ');
    console.error(`Không có game: ${opts.games.filter((g) => !specs.some((s) => s.id === g)).join(', ')}`);
    console.error(`Game có sẵn: ${known}`);
    process.exit(2);
  }

  console.log(c.bold('XUẤT GÓI ZIP CHUẨN POKI'));
  console.log(c.dim('Kiểm 3 tầng trước khi ghi: cấu trúc → cú pháp → chạy thử.'));

  const results = [];
  for (const spec of specs) {
    results.push({ spec, ...(await exportOne(spec, opts)) });
  }

  const failed = results.filter((r) => !r.ok);
  console.log();
  if (failed.length) {
    console.error(c.red(`❌ ${failed.length}/${results.length} gói KHÔNG xuất được`));
    for (const f of failed) console.error(`   - ${f.spec.id}`);
    process.exit(1);
  }

  console.log(c.green(`✅ ${results.length}/${results.length} gói sẵn sàng nộp Poki`));
  if (opts.write) {
    console.log(c.dim(`   Thư mục: ${path.relative(ROOT, opts.outDir)}/`));
    console.log(c.dim('   Kiểm lại: cd <thư mục giải nén> && sha256sum -c SHA256.txt'));
  }
}

await main();
