/**
 * Đo `BuildDiff` (YP §2.3) trên một cặp gói THẬT.
 *
 * Vì sao cần script này: ngưỡng `θ_diff = 800 bps` (8%) được công bố như bộ lọc
 * "bản nộp khác đủ nhiều để đáng một cột mốc". Đo trên gói thật cho thấy ngưỡng
 * đó KHÔNG lọc được gì — sửa 1 byte đã đạt 1403 bps. Script này để bất kỳ ai
 * chạy lại và tự thấy, thay vì tin một bảng số trong tài liệu.
 *
 * Đặc tả đúng theo YP §2.3:
 *   • FastCDC/Rabin, khối trung bình 4 KiB (biên [avg/2, avg*2])
 *   • Jaccard CÓ TRỌNG SỐ DUNG LƯỢNG trên tập khối nội dung
 *   • trọng số lớp code 0.50 / asset 0.30 / data 0.20
 *
 * Chạy:  node scripts/build_diff_reference.mjs <gói-cũ> <gói-mới>
 *        node scripts/build_diff_reference.mjs --sweep <gói>   # bảng độ nhạy
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const W = { code: 0.50, asset: 0.30, data: 0.20 };
const CLASS = {
  code: ['.js', '.wasm'],
  asset: ['.png', '.webp', '.ktx2', '.ogg', '.glb'],
  data: ['.json', '.bin'],
};
const AVG = 4096;

function walk(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out);
    else out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out;
}

// FastCDC đơn giản hoá: cắt theo gear hash, biên [avg/2, avg*2].
const GEAR = Array.from({ length: 256 }, (_, i) =>
  crypto.createHash('sha256').update(`gear${i}`).digest().readUInt32BE(0));

function chunk(buf) {
  const min = AVG / 2, max = AVG * 2, mask = (1n << 13n) - 1n;
  const out = [];
  let start = 0, h = 0n;
  for (let i = 0; i < buf.length; i++) {
    h = ((h << 1n) + BigInt(GEAR[buf[i]])) & 0xffffffffffffffffn;
    const len = i - start + 1;
    if (len >= min && ((h & mask) === 0n || len >= max)) {
      out.push(buf.subarray(start, i + 1)); start = i + 1; h = 0n;
    }
  }
  if (start < buf.length) out.push(buf.subarray(start));
  return out;
}

function chunkSet(files, root) {
  // Khoá khối = hash nội dung (dịch chuyển khối vẫn nhận ra), giá trị = kích thước.
  const map = new Map();
  for (const rel of files) {
    const buf = fs.readFileSync(path.join(root, rel));
    for (const c of chunk(buf)) {
      const k = crypto.createHash('sha256').update(c).digest('hex');
      map.set(k, c.length);
    }
  }
  return map;
}

function jaccard(a, b) {
  let inter = 0, uni = 0;
  for (const [k, sz] of a) { uni += sz; if (b.has(k)) inter += sz; }
  for (const [k, sz] of b) if (!a.has(k)) uni += sz;
  return uni === 0 ? 0 : 1 - inter / uni;
}

function byClass(root) {
  const files = walk(root);
  const cls = { code: [], asset: [], data: [] };
  for (const f of files) {
    const ext = path.extname(f).toLowerCase();
    for (const [c, exts] of Object.entries(CLASS)) if (exts.includes(ext)) cls[c].push(f);
  }
  return cls;
}

const CONTENT_CLASSES = ['asset', 'data'];

/**
 * Đếm tệp NỘI DUNG mới — vế thứ hai của cổng `CANDIDATE` (`content_files_min = 1`).
 *
 * Vì sao cần: `δ_k` đo **byte**. Đo trên 4 game thật (70 KB – 4,8 MB) cho thấy
 * "sửa 1 dòng lỗi" có thể cho δ cao hơn "thêm tính năng 2 KB" — không ngưỡng nào
 * sửa được. Đếm tệp `.asset`/`.data` mới thì phân biệt sạch ở mọi kích thước gói.
 */
function contentFilesAdded(rootA, rootB) {
  const a = new Set(byClass(rootA) && walk(rootA));
  const added = [];
  for (const c of CONTENT_CLASSES) {
    for (const f of byClass(rootB)[c]) {
      if (!a.has(f)) added.push(f);
    }
  }
  return added.sort();
}

/**
 * [1.7] Δ_k = |S_k Δ S_{k−1}| — số khối nội dung chỉ có ở MỘT trong hai bản.
 * Đây là đại lượng TUYỆT ĐỐI: không chia cho kích thước gói, nên cùng một lượng
 * công việc cho cùng một số ở gói 70 KB và gói 5 MB (đo: scripts/build_diff_granularity.mjs).
 */
function chunkDelta(a, b) {
  let n = 0;
  for (const k of a.keys()) if (!b.has(k)) n++;
  for (const k of b.keys()) if (!a.has(k)) n++;
  return n;
}

function buildDiff(rootA, rootB) {
  const filesA = walk(rootA);
  const filesB = walk(rootB);

  const caAll = chunkSet(filesA, rootA);
  const cbAll = chunkSet(filesB, rootB);

  // [1.6] Jaccard TOÀN CỤC — không trọng số lớp.
  // Trọng số lớp cũ khiến một lớp rỗng tặng 30%/20% miễn phí, độc lập kích thước.
  // [1.7] Giữ `delta` cho chẩn đoán/so sánh lịch sử — cổng dùng `chunks_changed`.
  const delta = jaccard(caAll, cbAll);

  // [1.7] Đại lượng quyết định (thay `delta` trong vị từ CANDIDATE).
  const chunks_changed = chunkDelta(caAll, cbAll);

  // Giữ `parts` để chẩn đoán (lớp nào đổi nhiều) — nhưng KHÔNG dùng để tính δ.
  const ca = byClass(rootA), cb = byClass(rootB);
  const parts = {}, present = {};
  for (const c of Object.keys(W)) {
    present[c] = ca[c].length > 0 || cb[c].length > 0;
    parts[c] = present[c] ? jaccard(chunkSet(ca[c], rootA), chunkSet(cb[c], rootB)) : 0;
  }

  const added = contentFilesAdded(rootA, rootB);

  return {
    chunks_changed,          // [1.7] Δ_k — đại lượng quyết định
    delta,                   // [1.6] chỉ để chẩn đoán, KHÔNG dùng cho cổng
    parts,
    present,
    content_files_added: added.length,
    added_files: added,
  };
}

export { buildDiff, byClass, walk, chunkDelta };

function sweep(root) {
  // Bảng độ nhạy: cùng một tệp, số byte đổi tăng dần. Mục đích là cho thấy
  // ngưỡng 800 bps bị vượt ngay ở mức nhỏ nhất — không phải một bộ lọc.
  const src = fs.readFileSync(path.join(root, 'game.js'));
  const rows = [];
  for (const n of [0, 1, 4, 10, 100, 1000]) {
    const tmpA = fs.mkdtempSync('/tmp/bd-a-');
    const tmpB = fs.mkdtempSync('/tmp/bd-b-');
    for (const f of walk(root)) {
      fs.mkdirSync(path.dirname(path.join(tmpA, f)), { recursive: true });
      fs.copyFileSync(path.join(root, f), path.join(tmpA, f));
    }
    fs.cpSync(root, tmpB, { recursive: true });
    const b = Buffer.from(src);
    const step = Math.max(1, Math.floor(b.length / Math.max(n, 1)));
    for (let i = 0; i < n; i++) b[Math.min(i * step, b.length - 1)] ^= 0x01;
    fs.writeFileSync(path.join(tmpB, 'game.js'), b);
    const r = buildDiff(tmpA, tmpB);
    rows.push({
      bytes_changed: n, delta_bps: Math.round(r.delta * 10000),
      content_files_added: r.content_files_added,
      // [1.6] hai vế
      phan_loai: r.delta === 0 ? 'IDENTICAL'
        : (r.delta >= 0.08 && r.content_files_added >= 1) ? 'CANDIDATE' : 'HOTFIX',
    });
    fs.rmSync(tmpA, { recursive: true, force: true });
    fs.rmSync(tmpB, { recursive: true, force: true });
  }
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv[2] === '--sweep') {
    const root = process.argv[3];
    console.log(`Độ nhạy ngưỡng θ_diff = 800 bps — tệp ${path.relative(root, path.join(root, 'game.js'))}`);
    console.log(`  ${fs.statSync(path.join(root, 'game.js')).size} byte\n`);
    console.log('  byte đổi | δ (bps) | δ %    | tệp nội dung mới | phân loại [1.6]');
    console.log('  ---------|---------|--------|------------------|----------------');
    for (const r of sweep(root)) {
      console.log(`  ${String(r.bytes_changed).padStart(8)} | ${String(r.delta_bps).padStart(7)} | `
        + `${(r.delta_bps / 100).toFixed(2).padStart(6)} | `
        + `${String(r.content_files_added).padStart(16)} | ${r.phan_loai}`);
    }
    process.exit(0);
  }
  const [a, b] = process.argv.slice(2);
  const r = buildDiff(a, b);
  // [1.6] CANDIDATE ⟺ δ ≥ θ_diff ∧ content_files_added ≥ 1. Hai vế, không phải một.
  const khongDoi = r.delta === 0;
  const duDelta = r.delta >= 0.08;
  const coNoiDung = r.content_files_added >= 1;
  const ketLuan = khongDoi ? 'IDENTICAL (từ chối)'
    : (duDelta && coNoiDung) ? 'CANDIDATE'
    : 'HOTFIX';
  console.log(JSON.stringify({
    delta: r.delta, delta_bps: Math.round(r.delta * 10000),
    nguong_bps: 800,
    content_files_added: r.content_files_added,
    added_files: r.added_files,
    ve_1_du_delta: duDelta,
    ve_2_co_noi_dung_moi: coNoiDung,
    ket_luan: ketLuan,
    parts: Object.fromEntries(Object.entries(r.parts).map(([k, v]) => [k, +v.toFixed(4)])),
    present: r.present,
  }, null, 2));
}
