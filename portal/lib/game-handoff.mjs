/**
 * Bàn giao game giữa Portal và Studio — vòng 1.0 → 2.0.
 *
 * TÊN TỆP: `game-handoff.mjs`, KHÔNG phải `handoff.mjs`.
 *
 * `handoff.mjs` đã tồn tại từ trước và lo việc khác (sinh tên nhánh, commit
 * message, PR template cho issue). Lần đầu tôi viết tệp này tôi đã đặt trùng
 * tên và ghi đè mất nó — `git checkout` cứu lại được, nhưng đây là bài học:
 * trước khi tạo tệp mới trong thư mục đã có người dùng, phải `ls` trước.
 *
 * BỐI CẢNH NGHIỆP VỤ
 * ------------------
 * Portal cầm bản 1.0 của một game. Studio K nhận source, sửa, nộp lại bản 2.0.
 * Portal Admin (PO) duyệt để bản 2.0 lên môi trường Staging 1.
 *
 * BA THỨ KHÔNG ĐƯỢC SAI
 * ---------------------
 * 1. **Bản tải xuống phải tự chứng minh nó là bản gì.** Nếu studio sửa một
 *    byte rồi nộp lại, ta phải phát hiện được. Vì vậy mỗi gói có `sha256`; khi
 *    nộp lại, `base_sha256` của họ được kiểm với gói portal đã bàn giao. Không
 *    có bước này thì "version 2.0" chỉ là lời khai.
 *
 * 2. **Không ai tự duyệt bản nộp của mình.** Cùng luật với `can()`: người nộp
 *    ≠ người duyệt, và luật này áp cho cả PO.
 *
 * 3. **AI không được duyệt.** Kể cả khi mang vai trò `po` — nguyên tắc HITL,
 *    cùng họ với `gate.sign`. Tái dùng `can()` để chỉ có MỘT chỗ định nghĩa
 *    quyền trong toàn hệ thống.
 *
 * PHẦN LỚN TỆP NÀY LÀ HÀM THUẦN — test kiểm được mọi nhánh từ chối mà không
 * cần dựng server.
 */

import crypto from 'node:crypto';

/* ------------------------------------------------------------------ hằng số */

/**
 * Trạng thái một lần nộp.
 *
 * `in_review` là trạng thái MẶC ĐỊNH — không có đường nào tạo ra `approved`
 * trực tiếp từ lúc nộp. Đó là điểm mấu chốt: duyệt là hành động riêng.
 */
export const SUBMISSION_STATUS = ['in_review', 'approved', 'rejected'];

/** Nhãn tiếng Việt cho trạng thái. Tách riêng để UI và test dùng chung. */
export const STATUS_VI = {
  in_review: 'Chờ duyệt',
  approved: 'Đã duyệt',
  rejected: 'Bị từ chối',
};

/** Môi trường đích. `staging1` là môi trường studio làm việc. */
export const TARGET_ENV_VI = {
  staging1: 'Staging 1 · môi trường studio',
  dev: 'Development · dev nội bộ',
};

/* -------------------------------------------------------------- 1. gói tải */

/**
 * Mô tả gói bàn giao cho MỘT game.
 *
 * `files` là danh sách `{ path, content }`. Hàm này KHÔNG đọc đĩa — người gọi
 * truyền nội dung vào, nhờ vậy test kiểm được mà không cần tệp thật.
 */
export function describeBundle({ game, version, files, generatedAt = new Date() }) {
  if (!game || !game.id) throw new Error('Thiếu thông tin game.');
  if (!Array.isArray(files) || !files.length) throw new Error('Gói phải có ít nhất một tệp.');

  const ordered = [...files].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  // Băm trên (đường dẫn + nội dung) ĐÃ SẮP XẾP: cùng một gói luôn cho cùng một
  // sha, bất kể thứ tự tệp lúc dựng. Nếu hai bên tính ra hai mã khác nhau từ
  // cùng một gói thì mã đó vô dụng.
  const h = crypto.createHash('sha256');
  for (const f of ordered) {
    h.update(`${f.path}\u0000`);
    h.update(Buffer.isBuffer(f.content) ? f.content : Buffer.from(String(f.content), 'utf8'));
    h.update('\u0000');
  }
  const sha256 = h.digest('hex');

  return {
    game_id: game.id,
    game_name: game.name,
    version,
    sha256,
    bytes: ordered.reduce((n, f) => n + Buffer.byteLength(String(f.content)), 0),
    files: ordered,
    manifest: {
      game: game.id,
      name: game.name,
      version,
      sha256,
      file_count: ordered.length,
      generated_at: generatedAt.toISOString(),
      handed_off_to: 'studio',
      target_env: 'staging1',
      note: 'Nộp lại bản mới kèm base_sha256 = sha256 của gói này.',
      files: ordered.map((f) => ({ path: f.path, bytes: Buffer.byteLength(String(f.content)) })),
    },
  };
}

/* ----------------------------------------------------------------- 2. ZIP */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Dựng ZIP không nén (method 0 = stored).
 *
 * VÌ SAO KHÔNG NÉN: nén cần zlib, mà không có cách đồng bộ gọn trong mọi môi
 * trường chạy được ở đây. Tệp nguồn cỡ chục KB nên không nén không phải vấn đề.
 * Đổi lại: ~60 dòng, không thêm dependency, và kiểm được bằng `unzip` của hệ
 * điều hành trong test.
 */
export function buildZip(files) {
  const chunks = [];
  const central = [];
  let offset = 0;

  for (const f of files) {
    const name = Buffer.from(f.path, 'utf8');
    const data = Buffer.isBuffer(f.content) ? f.content : Buffer.from(String(f.content), 'utf8');
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);       // UTF-8 flag
    local.writeUInt16LE(0, 8);            // method: stored
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);

    chunks.push(local, name, data);

    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0x0800, 8);
    c.writeUInt16LE(0, 10);
    c.writeUInt16LE(0, 12);
    c.writeUInt16LE(0, 14);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(data.length, 20);
    c.writeUInt32LE(data.length, 24);
    c.writeUInt16LE(name.length, 28);
    c.writeUInt16LE(0, 30);
    c.writeUInt16LE(0, 32);
    c.writeUInt16LE(0, 34);
    c.writeUInt16LE(0, 36);
    c.writeUInt32LE(0, 38);
    c.writeUInt32LE(offset, 42);
    central.push(c, name);

    offset += local.length + name.length + data.length;
  }

  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...chunks, centralBuf, end]);
}

/* ------------------------------------------------- 3. kiểm gói nộp lại */

/**
 * Đọc manifest studio gửi kèm.
 *
 * Chấp nhận cả JSON string và object. Trả `{ ok, manifest }` hoặc
 * `{ ok:false, reason }` — KHÔNG ném, để route trả 400 kèm câu đọc được.
 */
export function parseManifest(raw) {
  let m = raw;
  if (typeof raw === 'string') {
    try { m = JSON.parse(raw); } catch { return { ok: false, reason: 'manifest_not_json' }; }
  }
  if (!m || typeof m !== 'object') return { ok: false, reason: 'manifest_missing' };
  if (!m.game) return { ok: false, reason: 'manifest_no_game' };
  if (!m.version) return { ok: false, reason: 'manifest_no_version' };
  if (!m.base_sha256) return { ok: false, reason: 'manifest_no_base' };
  return { ok: true, manifest: m };
}

/**
 * So sánh phiên bản kiểu `2.0` / `2.1.3` / `v2.0`.
 *
 * KHÔNG so sánh chuỗi: theo chuỗi thì `"10.0" < "9.0"`, điều đó sai và sẽ chặn
 * nhầm một bản nâng cấp hợp lệ ở phiên bản 10.
 */
export function compareVersion(a, b) {
  const norm = (v) => String(v || '').trim().replace(/^v/i, '').split('.').map((n) => Number(n) || 0);
  const pa = norm(a);
  const pb = norm(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

/**
 * Kiểm một lần nộp TRƯỚC khi ghi DB — hàm quan trọng nhất của tệp.
 *
 * Mỗi lý do từ chối có mã riêng để route trả câu tiếng Việt chính xác và test
 * khẳng định đúng nhánh nào chạy.
 */
export function validateSubmission({
  manifest, baseSha256, currentVersion, targetEnv = 'staging1', submittedSha256 = null,
}) {
  const parsed = parseManifest(manifest);
  if (!parsed.ok) return { ok: false, reason: parsed.reason };
  const m = parsed.manifest;

  // Gói nền phải ĐÚNG là gói portal đã bàn giao. Sai ⇒ studio đang sửa một bản
  // khác, và mọi so sánh sau đó vô nghĩa.
  if (!baseSha256) return { ok: false, reason: 'no_bundle_issued' };
  if (String(m.base_sha256).toLowerCase() !== String(baseSha256).toLowerCase()) {
    return { ok: false, reason: 'base_mismatch' };
  }

  const cmp = compareVersion(m.version, currentVersion);
  if (cmp < 0) return { ok: false, reason: 'version_older' };
  if (cmp === 0) return { ok: false, reason: 'version_same' };

  if (!TARGET_ENV_VI[targetEnv]) return { ok: false, reason: 'bad_target_env' };

  // Studio khai sha của gói họ nộp, và nó TRÙNG gói nền ⇒ họ nộp lại nguyên bản
  // 1.0 mà chỉ đổi số phiên bản. Chặn: nếu không, "2.0" là lời khai suông.
  if (submittedSha256 && String(submittedSha256).toLowerCase() === String(baseSha256).toLowerCase()) {
    return { ok: false, reason: 'identical_to_base' };
  }

  return { ok: true, manifest: m, version: String(m.version).replace(/^v/i, '') };
}

/**
 * Kiểm quyền duyệt một lần nộp.
 *
 * TÁI DÙNG `can()` từ policy.mjs — không định nghĩa lại luật. Nếu tệp này tự
 * viết "po thì được duyệt", hai chỗ định nghĩa quyền sẽ lệch nhau và chỗ yếu
 * hơn sẽ thắng.
 *
 * Hai luật riêng của bàn giao:
 *   • người duyệt ≠ người nộp (kể cả PO cũng không tự duyệt bản mình nộp)
 *   • AI không bao giờ duyệt
 */
export function canApproveSubmission({ actor, submission, can }) {
  if (!actor) return { ok: false, reason: 'no_actor', message: 'Chưa đăng nhập.' };
  if (!submission) return { ok: false, reason: 'not_found', message: 'Không có lần nộp này.' };

  // AI bị chặn TRƯỚC khi xét vai trò — cùng thứ tự với policy.mjs, và cùng lý
  // do: nếu báo "thiếu vai trò", người sửa sẽ đi cấp thêm quyền rồi vẫn hỏng.
  if (actor.kind === 'ai') {
    return {
      ok: false, reason: 'ai_cannot_approve',
      message: 'AI không được duyệt bản nộp. Đây là nguyên tắc HITL.',
    };
  }

  const verdict = can({ actor, action: 'release.publish', subject: {}, context: {} });
  if (!verdict.ok) return { ok: false, reason: verdict.reason, message: verdict.message };

  if (submission.submitted_by && submission.submitted_by === actor.id) {
    return {
      ok: false, reason: 'cannot_approve_own',
      message: 'Không tự duyệt bản mình nộp. Cần người khác duyệt.',
    };
  }

  if (submission.status !== 'in_review') {
    return {
      ok: false, reason: 'already_decided',
      message: `Bản nộp này đã ở trạng thái "${STATUS_VI[submission.status] || submission.status}".`,
    };
  }

  return { ok: true };
}

/** Câu tiếng Việt cho từng lý do từ chối, để route và UI dùng chung. */
export const REASON_VI = {
  manifest_missing: 'Thiếu manifest. Gói nộp phải kèm manifest.json.',
  manifest_not_json: 'manifest.json không phải JSON hợp lệ.',
  manifest_no_game: 'manifest.json thiếu trường "game".',
  manifest_no_version: 'manifest.json thiếu trường "version".',
  manifest_no_base: 'manifest.json thiếu "base_sha256" — không biết bản này dựa trên gói nào.',
  no_bundle_issued: 'Game này chưa được bàn giao gói nào. Tải gói 1.0 trước.',
  base_mismatch: 'base_sha256 không khớp gói portal đã bàn giao. Có thể bạn đang sửa bản khác.',
  version_older: 'Phiên bản mới phải lớn hơn bản đang có.',
  version_same: 'Phiên bản phải khác bản đang có. Đổi số phiên bản rồi nộp lại.',
  bad_target_env: 'Môi trường đích không hợp lệ.',
  identical_to_base: 'Gói nộp giống hệt gói gốc — chỉ đổi số phiên bản là chưa đủ.',
  ai_cannot_approve: 'AI không được duyệt bản nộp.',
  cannot_approve_own: 'Không tự duyệt bản mình nộp.',
  already_decided: 'Bản nộp này đã được quyết định rồi.',
  no_actor: 'Chưa đăng nhập.',
  not_found: 'Không có lần nộp này.',
};
