/**
 * race.mjs — Lõi mô phỏng cuộc đua khủng long, TẤT ĐỊNH, không phụ thuộc thời gian thực.
 *
 * Nguyên tắc: `simulate(config)` là một HÀM THUẦN của `(config)`. Cùng `seed` ⇒ cùng kết quả,
 * trên mọi máy, mọi lúc. Không `Date.now()`, không `Math.random()`, không `performance.now()`.
 *
 * Đây là điều cho phép:
 *   - Không cần netcode ⇒ không vào G1 (NĐ 147/2024).
 *   - Người xem tự chạy lại seed và kiểm kết quả.
 *   - Render tách khỏi logic: renderer chỉ PHÁT LẠI các sự kiện đã tính.
 */

import { makeRng, seedFromString } from "./rng.mjs";

/** Bốn làn — tên loài, không phải "xe 1..4". Người xem nhớ tên, không nhớ số. */
export const LANES = Object.freeze([
  { id: 1, name: "Crocodilia", color: "#4f9d69" },
  { id: 2, name: "Carnotaurus", color: "#c1502e" },
  { id: 3, name: "Triceratops", color: "#3b6ea8" },
  { id: 4, name: "Baryonyx", color: "#9b6bb0" },
]);

/** Độ dài đường đua, tính bằng "mét" mô phỏng. Không phải pixel. */
export const TRACK_LENGTH = 1000;

/**
 * Cấu hình mặc định. MỌI thứ đổi được ở đây, không hard-code trong logic.
 * Đây là yêu cầu đứng của PO: "thứ có thể đổi về sau ⇒ config".
 */
export const DEFAULT_CONFIG = Object.freeze({
  seed: "game9k-demo",
  trackLength: TRACK_LENGTH,
  /** Số bước mô phỏng. Mỗi bước = 1 tick. 60 tick/giây mô phỏng, không phải giây thật. */
  ticks: 600,
  /** Tốc độ gốc mỗi tick (mét). 1000 / (600 × 1.7) ≈ 0.98 ⇒ về đích quanh tick ~590. */
  baseSpeed: 1.7,
  /** Nhiễu nền mỗi tick: ±speedJitter. */
  speedJitter: 0.45,
  /**
   * Bứt tốc: ngẫu nhiên nhưng ĐÃ TÍNH TRƯỚC. Đây là "kịch tính" mà không cần realtime.
   * Mỗi con có thể bứt tốc `surgeCount` lần trong cuộc đua.
   */
  surgeCount: 3,
  surgeMinTick: 80,
  surgeMultiplier: [2.2, 3.4],
  surgeDurationTicks: [14, 26],
  /**
   * Rubber-band: con đang sau được cộng nhẹ. Đây là chỗ DỄ BIẾN THÀNH GIAN LẬN nếu không
   * khai báo — nên nó là tham số công khai, có trong `raceId`.
   */
  rubberBand: 0.12,
  /**
   * Boost cộng thêm vào tốc độ gốc, theo làn: `{1: 0.1, 2: 0, ...}`.
   * Đây là một phần của INPUT, nên kết quả vẫn tất định: cùng (seed, boost) ⇒ cùng cuộc đua.
   * Lõi KHÔNG biết quà tặng là gì — nó chỉ nhận một con số. Việc quy đổi quà → số nằm ở
   * lớp chơi (game.html / PLAY.coinToSpeed), để lõi giữ được tính thuần.
   */
  boost: Object.freeze({}),
});

/**
 * Mô phỏng một cuộc đua.
 *
 * @param {object} [config] ghi đè DEFAULT_CONFIG
 * @returns {{raceId:string, config:object, lanes:Array, frames:Array, winner:number, finishTick:object}}
 */
export function simulate(config = {}) {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  // raceId gộp cả boost: hai cuộc đua cùng seed nhưng khác quà PHẢI có id khác nhau,
  // nếu không người xem chạy lại seed sẽ thấy kết quả khác mà tưởng game sai.
  const raceId = raceIdFor(cfg.seed, cfg.boost);
  const seed = seedFromString(raceId);
  const rng = makeRng(seed);

  const lanes = LANES.map((l) => ({
    ...l,
    pos: 0,
    finished: false,
    finishTick: null,
    // Lịch bứt tốc được quyết ĐỊNH NGAY, trước khi chạy. Không phải "ngẫu nhiên lúc chạy".
    surges: planSurges(rng, cfg),
  }));

  const frames = [];
  for (let tick = 1; tick <= cfg.ticks; tick++) {
    const leader = lanes.reduce((a, b) => (b.pos > a.pos ? b : a), lanes[0]);

    for (const lane of lanes) {
      if (lane.finished) continue;

      let step = cfg.baseSpeed + (rng.next() * 2 - 1) * cfg.speedJitter;

      // Rubber-band: chỉ áp cho con đang sau leader, có trần.
      if (cfg.rubberBand > 0 && lane !== leader) {
        const gap = leader.pos - lane.pos;
        if (gap > 0) step *= 1 + Math.min(cfg.rubberBand, gap / cfg.trackLength);
      }

      // Bứt tốc đã lên lịch.
      for (const s of lane.surges) {
        if (tick >= s.startTick && tick < s.startTick + s.duration) {
          step *= s.multiplier;
          break;
        }
      }

      // Boost là hằng số theo làn, cộng vào SAU khi nhân bứt tốc.
      // Thứ tự này phải cố định — đổi thứ tự là đổi kết quả, tức phá tính tất định.
      step += cfg.boost[lane.id] || 0;

      lane.pos += step;
      if (lane.pos >= cfg.trackLength) {
        lane.pos = cfg.trackLength;
        lane.finished = true;
        lane.finishTick = tick;
      }
    }

    frames.push({
      tick,
      positions: lanes.map((l) => Math.round(l.pos * 100) / 100),
      surging: lanes.map((l) =>
        l.surges.some((s) => tick >= s.startTick && tick < s.startTick + s.duration),
      ),
    });

    if (lanes.every((l) => l.finished)) break;
  }

  const ranked = [...lanes].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTick - b.finishTick;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.pos - a.pos;
  });

  return {
    raceId,
    seed: String(cfg.seed),
    config: cfg,
    lanes: ranked.map((l, i) => ({
      id: l.id,
      name: l.name,
      color: l.color,
      rank: i + 1,
      finishTick: l.finishTick,
      surges: l.surges,
    })),
    frames,
    winner: ranked[0] ? ranked[0].id : null,
    finishTick: Object.fromEntries(lanes.map((l) => [l.id, l.finishTick])),
  };
}

/**
 * Sinh `raceId` từ seed + boost. Tất định, ngắn, đọc được bằng mắt.
 * Dạng: `<seed>@<boost gọn>` — vd `demo-123@0,0.2,0,0`
 */
export function raceIdFor(seed, boost = {}) {
  const parts = LANES.map((l) => {
    const v = boost[l.id] || 0;
    return v === 0 ? "0" : String(Math.round(v * 1000) / 1000);
  });
  const nonzero = parts.some((p) => p !== "0");
  return nonzero ? `${seed}@${parts.join(",")}` : String(seed);
}

/** Lên lịch bứt tốc. Tất định từ RNG đã seed. */
function planSurges(rng, cfg) {
  const out = [];
  for (let i = 0; i < cfg.surgeCount; i++) {
    out.push({
      startTick: rng.int(cfg.surgeMinTick, Math.max(cfg.surgeMinTick + 1, cfg.ticks - 80)),
      duration: rng.int(cfg.surgeDurationTicks[0], cfg.surgeDurationTicks[1]),
      multiplier: rng.next() * (cfg.surgeMultiplier[1] - cfg.surgeMultiplier[0]) + cfg.surgeMultiplier[0],
    });
  }
  return out.sort((a, b) => a.startTick - b.startTick);
}
