/**
 * Tiện ích test — mở DB Postgres THẬT (PGlite) thay vì SQLite.
 *
 * VÌ SAO ĐỔI HẾT SANG POSTGRES
 *
 * Portal nay chạy production trên Postgres (Vercel không có ổ đĩa bền). Nếu
 * bộ test vẫn chạy SQLite thì nó không kiểm tra được đúng thứ sẽ hỏng trên
 * production: kiểu dữ liệu, `ON CONFLICT`, so sánh boolean, thứ tự NULL, cách
 * Postgres trả số cho `count(*)`. Test xanh trên SQLite mà production đỏ là
 * loại test tệ nhất — nó tạo cảm giác an toàn giả.
 *
 * PGlite là Postgres 18 thật, chạy trong WASM, nên vẫn không cần server ngoài
 * và vẫn chạy được trong CI.
 */
import { PgliteDatabase } from '../lib/sql.mjs';

/** Một DB Postgres mới, sạch, cho mỗi lần gọi. */
export async function newDb() {
  return PgliteDatabase.create();
}

/**
 * DB dùng lại giữa các test — dựng một lần, xoá sạch bảng trước mỗi test.
 * Nhanh hơn nhiều so với khởi tạo PGlite mỗi test (mỗi lần ~300 ms).
 */
const TABLES = [
  'issue_events', 'branches', 'gate_items', 'signoffs', 'sessions', 'issues', 'members',
  'dossier_audit', 'dossier_views', 'dossier_links',
];

let shared = null;
let chain = Promise.resolve();

export async function sharedDb() {
  if (!shared) shared = await PgliteDatabase.create();
  return shared;
}

/**
 * Xoá dữ liệu giữa các test, TUẦN TỰ.
 *
 * Phải tuần tự: hai test chạy song song trên cùng một DB sẽ xoá dữ liệu của
 * nhau và tạo ra lỗi ngẫu nhiên không tái hiện được. Đây là bẫy đã gặp với
 * SQLite dùng chung.
 */
export function resetDb(db) {
  chain = chain.then(async () => {
    for (const t of TABLES) {
      try { await db.exec(`DELETE FROM ${t}`); } catch { /* bảng chưa tồn tại */ }
    }
    // Bảng có IDENTITY: đưa bộ đếm về 1 để test không phụ thuộc thứ tự chạy.
    try { await db.exec('ALTER SEQUENCE issue_events_event_id_seq RESTART WITH 1'); } catch { /* ignore */ }
    try { await db.exec('ALTER SEQUENCE signoffs_signoff_id_seq RESTART WITH 1'); } catch { /* ignore */ }
    try { await db.exec('ALTER SEQUENCE dossier_audit_audit_id_seq RESTART WITH 1'); } catch { /* ignore */ }
  });
  return chain;
}

export async function closeSharedDb() {
  if (shared) { await shared.close(); shared = null; }
}
