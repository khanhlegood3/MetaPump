/**
 * adapters.mjs — Hai adapter: TikTok (không chính thức) và YouTube (chính thức).
 *
 * ⚠️ VỀ TIKTOK: adapter này KHÔNG đóng gói thư viện kết nối TikTok.
 * Lý do là LICENSE, không phải kỹ thuật:
 *
 *   - `zerodytrash/TikTok-Live-Connector` là **AGPL-3.0**. AGPL lây nhiễm với phần mềm
 *     phục vụ qua network (ADR-0016 đã kết luận điều này cho Redis/MinIO).
 *   - Một Starter Kit phát hành cho studio bên thứ ba KHÔNG THỂ chứa hoặc phụ thuộc AGPL.
 *   - Ba repo tham khảo khác (`vamnguyen/tiktok-live-games`, `livecade/marble-race-*`,
 *     `khanhlx6/TikTok-Chat-Reader`) **không có tệp LICENSE** ⇒ mặc định là giữ toàn bộ
 *     quyền, không được phép dùng.
 *
 * ⇒ QUYẾT ĐỊNH: chỉ HỌC Ý TƯỞNG (vòng đời, phân tầng quà), viết lại từ đầu.
 *    Adapter nhận sự kiện qua một cổng `feed` do HOST tự nối. Host muốn dùng AGPL thì
 *    đó là quyết định của host, ở tiến trình riêng, không nằm trong gói này.
 */

import { normalizeEvent } from "./types.mjs";

/**
 * TikTok Adapter — nhận sự kiện từ HOST (Node.js, OBS browser source, hoặc WebSocket tự viết).
 *
 * Hợp đồng: host gọi `adapter.ingest(rawTikTokEvent)`.
 * Adapter chỉ ĐỔI TÊN TRƯỜNG, không gọi mạng, không giữ khoá.
 */
export function createTikTokAdapter() {
  /** Bảng quà → coin. Tham khảo phân tầng 4 mức; ĐÂY LÀ CONFIG, không phải giá thật. */
  const giftTable = new Map([
    ["rose", 1],
    ["meat", 5],
    ["meteor", 20],
    ["crown", 99],
  ]);

  return {
    platform: "tiktok",
    /** Cho phép host thêm quà mới mà không sửa code. */
    setGiftValue(giftId, coins) {
      giftTable.set(String(giftId), Math.max(0, Math.floor(coins)));
    },
    /**
     * @param {object} e sự kiện thô của TikTok (chat/gift/like/member)
     * @returns {object|null} NormalizedEvent hoặc null
     */
    ingest(e) {
      if (!e) return null;
      const kind = e.type ?? e.msgType;
      const type =
        kind === "gift" || kind === "WebcastGiftMessage" ? "gift"
        : kind === "like" || kind === "WebcastLikeMessage" ? "like"
        : kind === "member" || kind === "WebcastMemberMessage" ? "join"
        : kind === "chat" || kind === "WebcastChatMessage" ? "chat"
        : null;
      if (!type) return null;

      const user = e.user ?? e.nickname ?? e.uniqueId ?? "unknown";
      const giftId = e.giftId ?? e.giftName ?? e.gift?.name;
      const coins = type === "gift" ? (giftTable.get(String(giftId)) ?? 0) : 0;

      // Lệnh chat: "!1" … "!4" chọn làn. Rất đơn giản, ai cũng làm được.
      let lane = null;
      if (type === "chat") {
        const m = String(e.comment ?? e.text ?? "").match(/^!([1-4])$/);
        if (m) lane = Number(m[1]);
      }

      return normalizeEvent({ type, platform: "tiktok", user, lane, coins, giftId, ts: e.ts ?? 0 });
    },
  };
}

/**
 * YouTube Adapter — nhận sự kiện Chat từ **YouTube Live Chat API** chính thức.
 *
 * VÌ SAO YOUTUBE DỄ HƠN TIKTOK VỀ MẶT ỔN ĐỊNH, KHÓ HƠN VỀ MẶT VẬN HÀNH:
 *   - Live Chat API là API chính thức ⇒ không sợ bị chặn như TikTok.
 *   - Nhưng cần **OAuth 2.0** + quota. Quota mặc định 10.000 unit/ngày;
 *     `liveChatMessages.list` tốn 5 unit/lần ⇒ ~2.000 lần gọi/ngày.
 *   - Polling 5 giây/lần ⇒ 17.280 lần/ngày ⇒ VƯỢT QUOTA mặc định.
 *
 *   ⇒ Phải xin tăng quota HOẶC dùng `liveChatMessages.streamList` (long-poll, ít unit hơn).
 *     Đây là điều PHẢI kiểm trước khi hứa "chạy 24/7 trên YouTube".
 *
 * Adapter này KHÔNG gọi API. Host gọi API và đẩy vào đây — giữ adapter không cần OAuth.
 */
export function createYouTubeAdapter() {
  /**
   * YouTube Super Chat / Super Sticker có `amountMicros` (USD × 1e6).
   * Quy đổi sang "coin" theo một tỉ lệ CẤU HÌNH ĐƯỢC — không hard-code tỉ giá.
   */
  let coinsPerUsd = 100;

  return {
    platform: "youtube",
    setCoinsPerUsd(v) {
      coinsPerUsd = Math.max(0, Number(v) || 0);
    },
    /**
     * @param {object} e `liveChatMessages.list` item (đã parse)
     * @returns {object|null}
     */
    ingest(e) {
      if (!e || !e.snippet) return null;
      const s = e.snippet;
      const type = s.type ?? "textMessageEvent";
      const user = s.authorDetails?.displayName ?? "unknown";

      if (type === "superChatEvent" || type === "superStickerEvent") {
        const usd = (s.superChatDetails?.amountMicros ?? 0) / 1_000_000;
        const coins = Math.min(99, Math.round(usd * coinsPerUsd));
        return normalizeEvent({ type: "gift", platform: "youtube", user, coins, giftId: type, ts: 0 });
      }
      if (type === "textMessageEvent") {
        const text = s.displayMessage ?? "";
        const m = text.match(/^!([1-4])$/);
        return normalizeEvent({
          type: "chat", platform: "youtube", user,
          lane: m ? Number(m[1]) : null, coins: 0, ts: 0,
        });
      }
      if (type === "newSponsorEvent" || type === "memberMilestoneChatEvent") {
        return normalizeEvent({ type: "join", platform: "youtube", user, coins: 0, ts: 0 });
      }
      return null;
    },
  };
}
