/**
 * bundle.test.mjs — cổng chặn lỗi "chạy local xanh, production 500".
 *
 * VÌ SAO CỔNG NÀY TỒN TẠI
 * `vercel.json` khai
 *
 *     includeFiles: "{portal/**,demo/docsend/**,package.json}"
 *
 * Tức là **chỉ những đường dẫn đó được upload**. Ngày 2026-11-18, khi thêm route
 * `/api/open-questions`, tôi viết `import { clarificationsFor } from
 * '../scripts/lib/belief.mjs'` trong `portal/server.mjs`. Chạy local: xanh, 364 test
 * xanh. Lên Vercel: `ERR_MODULE_NOT_FOUND` — và vì đây là import ở **cấp module**,
 * không phải trong một handler, nên **toàn bộ function chết**, mọi route 500, không
 * riêng route mới.
 *
 * Test cũ không bắt được vì chúng chạy trên cây làm việc đầy đủ, nơi `scripts/` có mặt.
 *
 * CÁCH CỔNG NÀY LÀM
 * Dựng một thư mục tạm CHỈ chứa những gì `includeFiles` thật sự ship (suy ra từ
 * chính `vercel.json`, không chép tay danh sách), chép `api/` + các path đó vào,
 * rồi `import()` `api/portal.mjs` từ đó. Nếu có import nào trỏ ra ngoài vùng ship,
 * nó ném `ERR_MODULE_NOT_FOUND` và test đỏ — đúng lỗi sẽ xảy ra trên production.
 *
 * Đây là bản sao gần đúng của cơ chế Vercel, không phải mô phỏng đầy đủ: nó KHÔNG
 * kiểm biến môi trường, runtime, hay bundling của esbuild. Nó kiểm đúng một thứ:
 * mọi import tĩnh của entry point có nằm trong vùng được ship hay không.
 */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');

/**
 * Quét mọi câu `import … from '<spec>'` / `export … from '<spec>'` trong một file,
 * trả về các specifier **tương đối** (bắt đầu bằng `.`). Import gói npm bị bỏ qua:
 * Vercel tự lo `node_modules`.
 *
 * @param {string} file đường dẫn tuyệt đối
 * @returns {string[]} specifier tương đối
 */
function relativeImports(file) {
  const src = fs.readFileSync(file, 'utf8');
  const out = [];
  // Bắt cả `import x from '…'`, `import '…'`, `export … from '…'`, và `import('…')` tĩnh.
  const re = /(?:^|\n)\s*(?:import|export)[^'"\n]*?(?:from\s*)?['"]([^'"]+)['"]/g;
  for (const m of src.matchAll(re)) {
    if (m[1].startsWith('.')) out.push(m[1]);
  }
  for (const m of src.matchAll(/\bimport\(\s*['"](\.[^'"]+)['"]\s*\)/g)) out.push(m[1]);
  return out;
}

/**
 * Đọc `includeFiles` của `vercel.json` và biến nó thành danh sách đường dẫn cụ thể
 * để chép. Hỗ trợ dạng brace mở rộng mà repo đang dùng (`{a/**,b/**,c.json}`), và
 * dừng lại (ném) nếu gặp dạng lạ — thà đỏ còn hơn bỏ qua âm thầm.
 *
 * @param {string} root gốc repo
 * @returns {string[]} các đường dẫn tương đối so với gốc
 */
function shippedPaths(root) {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  const fn = cfg.functions?.['api/portal.mjs'];
  assert.ok(fn, 'vercel.json không khai functions["api/portal.mjs"] — cổng này cần cập nhật');
  const spec = fn.includeFiles;
  assert.equal(typeof spec, 'string', 'includeFiles phải là một chuỗi cho cổng này đọc được');

  const inner = spec.startsWith('{') ? spec.slice(1, -1) : spec;
  const parts = inner.split(',').map((s) => s.trim()).filter(Boolean);
  assert.ok(parts.length > 0, 'includeFiles rỗng');

  const out = [];
  for (const p of parts) {
    if (p.endsWith('/**')) out.push(p.slice(0, -3));      // "portal/**" → "portal"
    else if (p.includes('*')) {
      throw new Error(`includeFiles có mẫu glob lạ mà cổng chưa hiểu: ${p}`);
    } else out.push(p);                                    // "package.json"
  }
  return out;
}

/**
 * Chép đệ quy `src` → `dst`, bỏ `node_modules` và thư mục test (Vercel không cần
 * và chép vào chỉ làm chậm).
 *
 * @param {string} src
 * @param {string} dst
 */
function copyTree(src, dst) {
  const st = fs.statSync(src);
  if (st.isFile()) {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
    return;
  }
  const name = path.basename(src);
  if (name === 'node_modules' || name === 'test' || name === '.git') return;
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src)) copyTree(path.join(src, e), path.join(dst, e));
}

/** @type {string} */
let bundleDir;

before(() => {
  bundleDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-bundle-'));

  // `api/` LUÔN được ship — entry point của function.
  copyTree(path.join(ROOT, 'api'), path.join(bundleDir, 'api'));
  assert.ok(fs.existsSync(path.join(bundleDir, 'api', 'portal.mjs')), 'không chép được api/portal.mjs');

  for (const rel of shippedPaths(ROOT)) {
    const src = path.join(ROOT, rel);
    assert.ok(fs.existsSync(src), `includeFiles khai "${rel}" nhưng không tồn tại trong repo`);
    copyTree(src, path.join(bundleDir, rel));
  }
});

after(() => {
  if (bundleDir) fs.rmSync(bundleDir, { recursive: true, force: true });
});

describe('Bundle production — chỉ những gì includeFiles ship', () => {
  test('B-01 · mọi import tương đối của entry point đều nằm trong vùng ship', () => {
    const seen = new Set();
    const missing = [];

    /** Duyệt đồ thị import từ entry, chỉ đi theo file tương đối. */
    function walk(file) {
      if (seen.has(file)) return;
      seen.add(file);
      for (const spec of relativeImports(file)) {
        const target = path.resolve(path.dirname(file), spec);
        // Thử .mjs/.js/.json để khớp cách Node phân giải, không đoán bừa.
        const cand = [target, `${target}.mjs`, `${target}.js`, `${target}.json`]
          .find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
        if (!cand) { missing.push(`${path.relative(bundleDir, file)} → ${spec}`); continue; }
        if (!cand.startsWith(bundleDir + path.sep)) {
          missing.push(`${path.relative(bundleDir, file)} → ${spec} (ra ngoài vùng ship)`);
          continue;
        }
        walk(cand);
      }
    }

    walk(path.join(bundleDir, 'api', 'portal.mjs'));
    assert.deepEqual(missing, [], `import trỏ ra ngoài includeFiles:\n  ${missing.join('\n  ')}`);
    assert.ok(seen.size >= 3, `chỉ duyệt được ${seen.size} tệp — cổng có vẻ không chạy`);
  });

  test('B-02 · entry point NẠP ĐƯỢC từ bundle tách rời (không có scripts/, docs/)', async () => {
    // Đây là khẳng định mạnh hơn B-01: chạy thật `import()` trong tiến trình riêng,
    // nơi `scripts/` và `docs/` KHÔNG tồn tại. Import cấp module nào trỏ ra ngoài
    // sẽ ném ngay ở đây thay vì ở production.
    assert.equal(fs.existsSync(path.join(bundleDir, 'scripts')),
      false, 'bundle có scripts/ — includeFiles đã đổi, cổng này cần xem lại');

    const entry = pathToFileURL(path.join(bundleDir, 'api', 'portal.mjs')).href;
    // Nạp trong tiến trình con để không làm bẩn tiến trình test và để cache module
    // của lần chạy trước không che lỗi.
    const { execFileSync } = await import('node:child_process');
    try {
      execFileSync(process.execPath, ['-e', `import(${JSON.stringify(entry)}).then(() => console.log('OK'))`], {
        cwd: bundleDir,
        stdio: 'pipe',
        timeout: 30_000,
      });
    } catch (e) {
      const err = String(e.stderr || e.message);
      assert.fail(`entry point không nạp được từ bundle production:\n${err.slice(0, 1200)}`);
    }
  });

  test('B-03 · module sinh sẵn trong bundle, route trả 11 mục', async () => {
    const gen = path.join(bundleDir, 'portal', 'lib', 'open-questions.generated.mjs');
    assert.ok(fs.existsSync(gen), 'portal/lib/open-questions.generated.mjs không được ship');
    const mod = await import(pathToFileURL(gen).href);
    const d = mod.OPEN_QUESTIONS;
    assert.equal(d.items.length, 11, 'số mục §11 đã đổi');
    // Câu hỏi phải được "nướng" sẵn — server không được tự sinh (xem ADR-0031 §2.1).
    for (const it of d.items) {
      assert.ok(Array.isArray(it.clarifications), `${it.id} thiếu clarifications trong bundle`);
      if (it.state !== 'dong') {
        assert.ok(it.clarifications.length > 0, `${it.id} chưa đóng nhưng không có câu hỏi`);
        for (const c of it.clarifications) {
          assert.ok(Array.isArray(c.options) && c.options.length >= 2, `${it.id}/${c.slot} <2 lựa chọn`);
        }
      }
    }
    assert.ok(d.disclaimer, 'thiếu disclaimer — người đọc API phải biết đây là gợi ý');
  });
});
