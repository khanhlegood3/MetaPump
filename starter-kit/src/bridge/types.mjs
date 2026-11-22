/**
 * types.mjs — Hợp đồng sự kiện TRUNG LẬP giữa nền tảng live và game.
 *
 * VÌ SAO TRUNG LẬP — quyết định của PO: "cả TikTok và YouTube Live".
 * Hai nền tảng có mô hình sự kiện KHÁC NHAU, và cả hai đều thay đổi không báo trước:
 *
 *   | Nền tảng  | Nguồn sự kiện                  | Tính chính thức            |
 *   |-----------|--------------------------------|----------------------------|
 *   | TikTok    | thư viện cộng đồng (không chính thức) | KHÔNG — có thể hỏng bất kỳ lúc nào |
 *   | YouTube   | Live Chat API chính thức       | CÓ — nhưng cần OAuth + quota |
 *
 * Nếu game đọc trực tiếp sự kiện của nền tảng, thì:
 *   - TikTok đổi API ⇒ phải sửa game.
 *   - Thêm YouTube ⇒ phải sửa game.
 *
 * Nên game CHỈ đọc `NormalizedEvent` bên dưới. Adapter chịu trách nhiệm dịch.
 * Thêm nền tảng mới = thêm một adapter, KHÔNG sửa game.
 */

/**
 * @typedef {object} NormalizedEvent
 * @property {'chat'|'gift'|'like'|'join'|'control'} type
 * @property {string} platform     'tiktok' | 'youtube' | 'sim'
 * @property {string} user         tên hiển thị, ĐÃ cắt tối đa 40 ký tự
 * @property {number} [lane]       1..4 — làn người xem chọn (chỉ với gift/chat có lệnh)
 * @property {number} [coins]      giá trị quy đổi, số nguyên >= 0
 * @property {string} [giftId]     id quà của nền tảng, để tra bảng
 * @property {number} ts           mili-giây, do ADAPTER điền — game không dùng để tính kết quả
 * @property {string} [raw]        KHÔNG đưa vào mô phỏng; chỉ để gỡ lỗi
 */

/** Giới hạn cứng, áp ở MỌI adapter — không tin nền tảng, không tin client. */
export const LIMITS = Object.freeze({
  userMaxLen: 40,
  /** Tối đa sự kiện nhận trong 1 giây. Chặn "gift bomb" làm sập OBS. */
  eventsPerSecond: 40,
  /** Một sự kiện không được đóng góp quá số coin này vào bứt tốc. Chặn 1 quà 99xu phá game. */
  maxCoinsPerEvent: 99,
  /** Tối đa số người xem được theo dõi cùng lúc (chống tràn bộ nhớ). */
  maxViewers: 5000,
});

/**
 * Chuẩn hoá + kiểm tra một sự kiện thô. Trả `null` nếu không hợp lệ.
 * Mọi adapter PHẢI đi qua hàm này — đây là ranh giới tin cậy duy nhất.
 *
 * @param {Partial<NormalizedEvent>} raw
 * @returns {NormalizedEvent|null}
 */
export function normalizeEvent(raw) {
  if (!raw || typeof raw !== "object") return null;
  const type = raw.type;
  if (!["chat", "gift", "like", "join", "control"].includes(type)) return null;

  const user = String(raw.user ?? "").slice(0, LIMITS.userMaxLen).trim();
  if (!user) return null;

  let coins = Number.isFinite(raw.coins) ? Math.floor(raw.coins) : 0;
  if (coins < 0) coins = 0;
  if (coins > LIMITS.maxCoinsPerEvent) coins = LIMITS.maxCoinsPerEvent;

  let lane = Number.isFinite(raw.lane) ? Math.floor(raw.lane) : null;
  if (lane !== null && (lane < 1 || lane > 4)) lane = null;

  return {
    type,
    platform: String(raw.platform ?? "unknown").slice(0, 16),
    user,
    ...(lane !== null ? { lane } : {}),
    coins,
    ...(raw.giftId ? { giftId: String(raw.giftId).slice(0, 32) } : {}),
    ts: Number.isFinite(raw.ts) ? raw.ts : 0,
    // `raw` CỐ Ý không được truyền vào mô phỏng — chỉ để gỡ lỗi.
  };
}

/** Bộ đếm tốc độ, để áp `eventsPerSecond`. */
export function makeRateLimiter(maxPerSecond = LIMITS.eventsPerSecond) {
  let windowStart = 0;
  let count = 0;
  return function allow(now) {
    if (now - windowStart >= 1000) {
      windowStart = now;
      count = 0;
    }
    if (count >= maxPerSecond) return false;
    count++;
    return true;
  };
}
