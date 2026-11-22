/**
 * rng.mjs — Sinh số giả ngẫu nhiên TẤT ĐỊNH, có thể tái lập từ seed.
 *
 * VÌ SAO PHẢI TẤT ĐỊNH — đây là quyết định kiến trúc, không phải sở thích:
 *
 *   1. `PRD-game9k.md` §2.2 và `docs/12-decisions/2026-11-22-dua-vit-tiktok-va-phan-loai-game.md`
 *      loại "multiplayer real-time". Realtime phía client (WebSocket đồng bộ vị trí) đẩy game
 *      từ G2 sang G1 theo NĐ 147/2024 — nhóm cấp phép nặng nhất.
 *   2. Nếu kết quả tính TRƯỚC từ seed, mọi máy tính ra cùng một cuộc đua. Không cần đồng bộ.
 *      Không cần netcode. Không có G1.
 *   3. Tất định còn cho phép TRANH CHẤP ĐƯỢC: người xem có thể tự chạy lại seed và kiểm.
 *
 * RNG này là mulberry32 — 32-bit, 1 trạng thái, chu kỳ ~2^32. Đủ cho một cuộc đua 4 làn,
 * KHÔNG dùng cho mật mã. Tên hàm ghi rõ điều đó.
 */

/** Trạng thái RNG là một số nguyên 32-bit. Khởi tạo từ seed người dùng. */
export function makeRng(seed) {
  if (!Number.isInteger(seed)) throw new TypeError("seed phải là số nguyên");
  let s = seed >>> 0;
  return {
    /** Lấy [0, 1). */
    next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), 1 | t);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Lấy số nguyên trong [lo, hi]. */
    int(lo, hi) {
      return lo + Math.floor(this.next() * (hi - lo + 1));
    },
    /** Chọn phần tử. */
    pick(arr) {
      return arr[Math.floor(this.next() * arr.length)];
    },
  };
}

/**
 * Băm chuỗi thành seed 32-bit (FNV-1a).
 * Dùng để biến `raceId` công khai thành seed — người xem thấy `raceId` là tự kiểm được.
 */
export function seedFromString(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
