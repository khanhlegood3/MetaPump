/**
 * GAME9K PLAY SDK — phần LÕI thuần hàm (không DOM, không mạng, không thời gian thật).
 *
 * VÌ SAO CÓ TỆP NÀY
 * -----------------
 * `ADR-0032` nhúng game ngoài vào Playground bằng iframe. Nhưng tới giờ game chơi
 * trong portal **không có SDK nào**: nó không báo "tôi tải xong", không báo "đang
 * chơi", không có chỗ nào phát quảng cáo, và không có chỗ nào gắn phần thưởng.
 * `portal/lib/poki-sdk.mjs` sinh cầu nối Poki — nhưng chỉ cho **gói ZIP xuất ra**,
 * không chạy bên trong portal.
 *
 * Tệp này là lõi của SDK đó. Nó KHÔNG phụ thuộc gì để test được bằng `node --test`:
 * mọi thứ phụ thuộc đồng hồ đều nhận `nowMs` từ ngoài, nên phép kiểm tất định.
 *
 * QUAN HỆ VỚI POKI — QUAN TRỌNG, ĐỪNG HIỂU SAI
 * --------------------------------------------
 * Tập con API **giống tên** Poki: `gameLoadingFinished`, `gameplayStart`,
 * `gameplayStop`, `commercialBreak`, `rewardedBreak`. Giống tên để studio port
 * game sang Poki (hoặc ngược lại) không phải viết lại chỗ gọi.
 *
 * NHƯNG: "giống tên" KHÔNG phải "tương thích", và cái gói này KHÔNG được Poki
 * chứng nhận. Poki Inspector kiểm cả hành vi (không quảng cáo giữa lượt chơi,
 * không cuộn trang, tắt tiếng khi quảng cáo…). Ở đây:
 *   • `commercialBreak` / `rewardedBreak` KHÔNG hiển thị quảng cáo nào. Chưa có
 *     ad mediation (REQ-M3-004). Chúng chỉ chặn gameplay-clock trong lúc chờ.
 *   • Không có `measure()` — Poki có, ta chưa có số liệu để đo.
 * Nói thẳng ra ở UI và ở ADR-0033 thay vì để người đọc tưởng đã qua Poki.
 *
 * PHẦN THƯỞNG = PHÚT CHƠI ĐÃ XÁC THỰC (quyết định của PO, 2026-11-18)
 * -------------------------------------------------------------------
 * `rewardedBreak` thưởng bằng **phút chơi thật**, không phải token, không phải tiền.
 * Đây là PoPW thô: máy chủ đếm thời gian có tương tác, không đếm thời gian tab mở.
 * Vì vậy mọi phép tính ở đây đều xoay quanh `activeMs` — và mọi trần (cap) đều
 * phải áp ở MÁY CHỦ, không tin số client gửi.
 */

/** Phiên bản SDK. Đổi khi tập sự kiện hoặc ngữ nghĩa phần thưởng đổi. */
export const PLAY_SDK_VERSION = '0.1.0';

/**
 * Năm sự kiện của tập con Poki. Dùng cho test đối chiếu với `poki-sdk.mjs`:
 * nếu ai đổi tên ở một bên, bên kia lệch ngay và test đỏ.
 */
export const POKI_SUBSET_EVENTS = [
  'gameLoadingFinished',
  'gameplayStart',
  'gameplayStop',
  'commercialBreak',
  'rewardedBreak',
];

/** Loại sự kiện SDK được phép gửi lên máy chủ. Danh sách trắng, không nhận chuỗi lạ. */
export const PLAY_EVENTS = ['loading_finished', 'start', 'stop', 'resume', 'commercial', 'rewarded'];

/**
 * Nhịp gửi số liệu. 5 giây: đủ thưa để không tạo tải, đủ dày để một tab bị đóng
 * đột ngột không mất quá 5 giây công chơi. Batch 30 s của REQ-M3-003 là cho
 * telemetry đầy đủ; ở đây chỉ có nhịp tim của phút chơi.
 */
export const FLUSH_INTERVAL_MS = 5000;

/**
 * Trần phút được cộng cho MỘT lượt chơi (một `gameplayStart` → `gameplayStop`).
 *
 * Vì sao cần: nếu client bị sửa để gửi `activeMs` khổng lồ, máy chủ vẫn chỉ cộng
 * tối đa chừng này. 60 phút cho một lượt là rộng rãi cho game casual; game dài
 * hơn thì gửi nhiều lượt — và mỗi lượt lại chịu trần.
 */
export const MAX_MINUTES_PER_RUN = 60;

/**
 * Trần phút/ngày/phiên. Người chơi thật hiếm khi vượt; bot thì vượt ngay.
 * Con số này PHẢI khớp `params.toml` nếu sau này có tham số chính thức — hiện
 * chưa có, nên nó là hằng số và là một câu hỏi mở trong ADR-0033.
 */
export const MAX_MINUTES_PER_DAY = 240;

/** 1 phút chơi được xác thực = 1 XP. Không có tỷ giá nào khác ở đây. */
export const XP_PER_MINUTE = 1;

/** Bậc khung (frame) theo XP. Chỉ để hiển thị; KHÔNG cấp quyền gì. */
const FRAME_LADDER = [0, 5, 15, 30, 60];

/**
 * Khung theo XP — thang bậc cố định, không phải hàm mũ.
 *
 * Cố ý tuyến tính và công khai: người chơi phải tự tính được mình cần bao nhiêu
 * phút nữa. Một công thức mũ "hấp dẫn" hơn nhưng không ai kiểm được.
 */
export function frameFor(xp) {
  const x = Math.max(0, Math.floor(Number(xp) || 0));
  let frame = 1;
  for (let i = 0; i < FRAME_LADDER.length; i++) {
    if (x >= FRAME_LADDER[i]) frame = i + 1;
  }
  return frame;
}

/** Ngưỡng của từng khung, để UI nói được "còn 4 phút nữa lên khung 2". */
export function frameThresholds() {
  return FRAME_LADDER.map((xp, i) => ({ frame: i + 1, xp }));
}

/**
 * Phút được cộng từ một khoảng thời gian hoạt động.
 *
 * CHỈ LẤY PHẦN NGUYÊN. Một lượt chơi 50 giây cộng 0 phút — nghe khắt khe, nhưng
 * nếu cộng phần lẻ thì hai lần chơi 30 giây thành 1 phút và con số "phút đã xác
 * thực" không còn là thời gian thật nữa.
 *
 * Âm hoặc không phải số ⇒ 0. Không bao giờ ném: một SDK ném lỗi làm chết game
 * là lỗi tệ hơn mọi lỗi khác ở đây.
 */
export function minutesFromMs(activeMs) {
  const ms = Number(activeMs);
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.floor(ms / 60000);
}

/**
 * Cộng phút cho một phiên, có trần.
 *
 * Trả về CẢ ba con số, vì người gọi cần phân biệt ba chuyện khác nhau:
 *   • `granted` — thực sự cộng bao nhiêu
 *   • `capped`  — có bị chặn bởi trần không (để UI nói "đã đạt giới hạn", thay vì
 *                 im lặng trông như lỗi)
 *   • `total`   — tổng sau khi cộng
 *
 * Nếu gộp lại chỉ trả `total`, người chơi không bao giờ biết mình bị chặn.
 */
export function accrue({ activeMs, usedMinutesToday = 0, totalMinutes = 0 }) {
  const candidate = minutesFromMs(activeMs);
  const cappedByRun = Math.min(candidate, MAX_MINUTES_PER_RUN);
  const roomToday = Math.max(0, MAX_MINUTES_PER_DAY - (Number(usedMinutesToday) || 0));
  const granted = Math.max(0, Math.min(cappedByRun, roomToday));
  const capped = granted < candidate;
  const total = Math.max(0, (Number(totalMinutes) || 0) + granted);
  return {
    minutes: granted,
    xp: granted * XP_PER_MINUTE,
    capped,
    reason: capped ? (roomToday <= 0 ? 'daily_cap' : (cappedByRun < candidate ? 'run_cap' : 'daily_cap')) : null,
    total_minutes: total,
    frame: frameFor(total * XP_PER_MINUTE),
  };
}

/**
 * Máy trạng thái của một lượt chơi trong SDK.
 *
 * Vì sao cần máy trạng thái thay vì gọi thẳng: `gameplayStart` gọi hai lần liên
 * tiếp (đổi cảnh, chơi lại) sẽ làm máy chủ nhận hai mốc bắt đầu và **mất** khoảng
 * giữa. Cùng lý do với cờ `playing` trong `poki-sdk.mjs` — ở đó cũng đã mắc đúng
 * lỗi này và đã ghi lại.
 *
 * Hàm thuần: cùng chuỗi sự kiện + cùng `nowMs` ⇒ cùng kết quả.
 */
export function createClock(startMs = 0) {
  let playing = false;
  let since = startMs;
  let accumulated = 0;

  return {
    get playing() { return playing; },
    /** Bắt đầu tính giờ. Đang chạy rồi thì KHÔNG đặt lại mốc. */
    start(nowMs) {
      if (playing) return false;
      playing = true;
      since = nowMs;
      return true;
    },
    /** Dừng và trả số ms của khoảng vừa dừng. Chưa chạy thì trả 0, không ném. */
    stop(nowMs) {
      if (!playing) return 0;
      playing = false;
      const run = Math.max(0, nowMs - since);
      accumulated += run;
      return run;
    },
    /**
     * Số ms đã tích trong lượt hiện tại, KHÔNG dừng đồng hồ.
     * Tab bị ẩn thì người gọi phải tự `stop()` — clock không đọc được visibility.
     */
    elapsed(nowMs) {
      return accumulated + (playing ? Math.max(0, nowMs - since) : 0);
    },
  };
}

/**
 * Mô tả công khai của SDK — thứ portal hiển thị và thứ test đối chiếu.
 * Một nguồn duy nhất cho "SDK này có gì", tránh ba chỗ ghi ba kiểu.
 */
export function describeSdk() {
  return {
    version: PLAY_SDK_VERSION,
    poki_subset: POKI_SUBSET_EVENTS,
    events: PLAY_EVENTS,
    reward_unit: 'phút chơi đã xác thực',
    xp_per_minute: XP_PER_MINUTE,
    max_minutes_per_run: MAX_MINUTES_PER_RUN,
    max_minutes_per_day: MAX_MINUTES_PER_DAY,
    frame_ladder: frameThresholds(),
    // Phải nói rõ: đây KHÔNG phải SDK của Poki và chưa qua Inspector.
    not_claimed: [
      'không hiển thị quảng cáo nào (chưa có ad mediation)',
      'chưa qua Poki Inspector — chỉ giống TÊN hàm',
      'phần thưởng là phút chơi, chưa phải token',
    ],
  };
}
