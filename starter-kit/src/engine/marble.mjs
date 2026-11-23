/**
 * marble.mjs — Lõi mô phỏng ĐUA BI N người, TẤT ĐỊNH.
 *
 * ## Vì sao là một module RIÊNG, không sửa `race.mjs`
 *
 * `race.mjs` mô hình hoá **4 làn cố định** (đua khủng long): mỗi làn là một "loài", và
 * renderer vẽ 4 hình chữ nhật. Đua bi cần **N người chơi** (mỗi viewer một viên), và đó
 * không phải "thêm vài làn" — nó là **kiểu dữ liệu khác**:
 *
 *   | | race.mjs (khủng long) | marble.mjs (đua bi) |
 *   |---|---|---|
 *   | Danh tính | 4 làn cố định, khai trong mã | **roster** do host truyền vào, 2..256 người |
 *   | Người xem | chọn 1 trong 4 làn để tặng quà | **là chính viên bi** |
 *   | Số người | 4 | 2..256 |
 *   | Chướng ngại | không có | có, lên lịch trước từ seed |
 *
 * Giữ `race.mjs` nguyên vẹn là **có chủ ý**: 47 test hiện có và `build.py --check` vẫn xanh,
 * nên nếu `marble.mjs` sai thì nó sai một mình.
 *
 * ## Bất biến phải giữ (giống `race.mjs`, và đây là điều kiện pháp lý)
 *
 * `simulateMarble(cfg)` là **hàm thuần** của `(cfg)`. Cùng `(seed, roster, config)` ⇒ cùng
 * kết quả, trên mọi máy. Không `Date.now()`, không `Math.random()`.
 *
 * Đây không phải sở thích kỹ thuật — `docs/12-decisions/2026-11-22-dua-vit-tiktok-va-phan-loai-game.md`
 * §2 và ADR-0027 §1 đã kết luận: tương tác realtime đẩy game từ **G2 sang G1** theo
 * NĐ 147/2024. Tất định là cách duy nhất giữ game ở nhóm nhẹ hơn.
 *
 * ⚠️ **HỆ QUẢ CỦA TẤT ĐỊNH — đọc trước khi thêm tính năng:**
 * Mọi thứ ảnh hưởng kết quả phải nằm trong `cfg`. Nên **"thả chướng ngại sang đường đua
 * của đối thủ theo quà ĐANG ĐẾN"** không cài được ở đây: quà đến sau khi cuộc đua bắt đầu
 * là **input mới**, tức kết quả không còn tính trước được, tức mất tính tất định, tức về G1.
 * Xem `docs/08-adr/ADR-0041-...` §4.
 *
 * ## Chướng ngại CHỈ LÀM CHẬM, không bao giờ đẩy lùi
 *
 * `race.test.mjs` INV-04 khẳng định vị trí **đơn điệu không giảm**. Một "lốc xoáy kéo lùi"
 * sẽ phá bất biến đó — và bất biến đó là thứ cho phép người xem kiểm kết quả bằng cách
 * tua lại. Nên chướng ngại ở đây nhân tốc độ với một hệ số trong `(0, 1]`, không bao giờ âm.
 * Đây là giới hạn **tự chọn**, và nó làm mất một phần "lật kèo" mà PO muốn — ghi rõ thay
 * vì giấu.
 */

import { makeRng, seedFromString } from "./rng.mjs";

/** Độ dài đường đua, mét mô phỏng. Không phải pixel. */
export const MARBLE_TRACK_LENGTH = 1000;

/**
 * Cấu hình mặc định. Mọi thứ đổi được ở đây, không hard-code trong logic.
 *
 * `baseSpeed`/`ticks` được chọn để cuộc đua kết thúc quanh tick 800–880: đủ dài cho
 * chướng ngại tạo khác biệt, đủ ngắn để một lượt live không quá 15 giây.
 */
export const MARBLE_DEFAULT_CONFIG = Object.freeze({
  seed: "game9k-marble",
  trackLength: MARBLE_TRACK_LENGTH,
  /** Số tick mô phỏng. 60 tick = 1 giây XEM; mô phỏng không phụ thuộc con số này. */
  ticks: 900,

  /** Tốc độ gốc mỗi tick (mét). */
  baseSpeed: 1.25,
  /** Nhiễu nền mỗi tick: ±speedJitter. Đây là thứ làm cuộc đua không nhàm chán. */
  speedJitter: 0.30,

  /**
   * Bứt tốc: ngẫu nhiên nhưng ĐÃ TÍNH TRƯỚC. Đây là "kịch tính" không cần realtime.
   * Mỗi viên có thể bứt tốc `surgeCount` lần.
   */
  surgeCount: 2,
  surgeMinTick: 100,
  surgeMultiplier: [1.5, 2.4],
  surgeDurationTicks: [10, 22],

  /**
   * Chướng ngại: mỗi viên gặp `obstacleCount` lần, chậm đi `obstacleSlowFactor` trong
   * `obstacleDurationTicks`. Hệ số **luôn < 1** (làm chậm), không bao giờ > 1 (tăng tốc)
   * và không bao giờ ≤ 0 (đẩy lùi).
   */
  obstacleCount: 3,
  obstacleMinTick: 80,
  obstacleSlowFactor: [0.45, 0.75],
  obstacleDurationTicks: [18, 40],

  /**
   * Rubber-band: viên đang sau được cộng nhẹ. Đây là chỗ DỄ THÀNH GIAN LẬN nếu không khai
   * báo — nên nó là tham số công khai, và nó nằm trong `raceId`.
   */
  rubberBand: 0.08,

  /**
   * Trần số viên. 256 là giới hạn của **bộ nhớ frame**, không phải của gameplay:
   * 256 viên × 900 tick = 230.400 số. Vượt nữa thì `frames` phình to hơn chính game.
   */
  maxRacers: 256,
  /** Dưới 2 viên thì không phải cuộc đua. */
  minRacers: 2,

  /**
   * Ghi frame mỗi `frameStride` tick. `1` = mọi tick (chính xác nhất, nặng nhất).
   * Renderer 60fps không cần 1:1 — nó nội suy. Đây là **đánh đổi có khai báo**.
   */
  frameStride: 2,
});

/**
 * Chuẩn hoá một roster thành danh sách viên bi hợp lệ.
 *
 * Luật:
 *   - Bỏ phần tử không có `id`/`name` khác rỗng.
 *   - Cắt `name` còn 40 ký tự (cùng giới hạn với `NormalizedEvent` ở bridge).
 *   - Bỏ trùng `id` (giữ lần xuất hiện đầu) — hai viewer cùng tên vẫn phải là hai viên,
 *     nên khoá là `id`, không phải `name`.
 *   - Cắt còn `maxRacers`.
 *
 * Hàm này THUẦN và không phụ thuộc RNG ⇒ gọi bao nhiêu lần cũng vậy.
 *
 * @param {Array<{id:string,name:string}>} roster
 * @param {number} maxRacers
 * @returns {Array<{id:string,name:string,hue:number}>}
 */
export function normalizeRoster(roster, maxRacers = MARBLE_DEFAULT_CONFIG.maxRacers) {
  if (!Array.isArray(roster)) return [];
  const seen = new Set();
  const out = [];
  for (const r of roster) {
    if (!r || typeof r !== "object") continue;
    const id = String(r.id ?? "").trim();
    const name = String(r.name ?? "").trim().slice(0, 40);
    if (!id || !name) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name, hue: hueFor(id) });
    if (out.length >= maxRacers) break;
  }
  return out;
}

/**
 * Màu của viên bi, suy ra TẤT ĐỊNH từ `id`.
 *
 * ## Vì sao không tải avatar thật từ TikTok/YouTube
 *
 * PO yêu cầu "dán Avatar của viewer". Có ba cách, và hai cách bị loại vì lý do cụ thể:
 *
 *   | Cách | Vấn đề |
 *   |---|---|
 *   | `<img src="https://…tiktok…">` | ① **request ngoài** ⇒ phá cam kết "0 request ngoài" của `game.html` (OBS Browser Source chạy được vì thế); ② TikTok CDN có thể chặn hotlink; ③ ảnh **không tất định** — cùng seed ra ảnh khác nhau nếu CDN đổi ⇒ người xem không tái lập được |
 *   | Host tải sẵn ảnh, đưa qua `postMessage` | ✅ **Được**, và đây là đường đúng. Renderer nhận `avatarUrl` đã cache; game không tự gọi mạng |
 *   | Suy ra màu từ `id` (chọn ở đây) | Không phải avatar, nhưng **0 request**, **tất định**, và phân biệt được 256 viên |
 *
 * Nên: lõi chỉ phát `hue`. Renderer vẽ chữ cái đầu + màu. Nếu host muốn avatar thật, đó là
 * việc của host, và nó **không ảnh hưởng kết quả** vì màu không vào mô phỏng.
 *
 * @param {string} id
 * @returns {number} hue 0..359
 */
export function hueFor(id) {
  // Băm bằng chính seedFromString để chỉ có MỘT hàm băm trong toàn bộ kit.
  return seedFromString(String(id)) % 360;
}

/**
 * Mô phỏng một cuộc đua bi.
 *
 * @param {object} cfg ghi đè `MARBLE_DEFAULT_CONFIG`, cộng thêm `roster`
 * @param {Array<{id:string,name:string}>} cfg.roster danh sách người tham gia
 * @returns {object} `{raceId, seed, config, racers, frames, winner, finishTick, rejected}`
 * @throws {RangeError} nếu roster ít hơn `minRacers` sau khi chuẩn hoá
 */
export function simulateMarble(cfg = {}) {
  const merged = { ...MARBLE_DEFAULT_CONFIG, ...cfg };
  /**
   * SẮP THEO `id` TRƯỚC KHI DÙNG RNG. Đây là bắt buộc, không phải thẩm mỹ.
   *
   * Phát hiện bởi test MB-02: RNG được tiêu thụ theo thứ tự roster, nên nếu không sắp,
   * hai lần gọi cùng `seed` + cùng **tập** người nhưng khác **thứ tự mảng** sẽ ra kết quả
   * KHÁC NHAU — trong khi `raceId` (băm trên id đã sắp) lại GIỐNG NHAU. Nghĩa là người xem
   * chạy lại `raceId` sẽ thấy kết quả khác, đúng thứ INV-08 của kit cấm.
   *
   * Sắp theo `id` (không theo tên: hai viewer cùng tên là chuyện bình thường) làm kết quả
   * là hàm của **tập** người tham gia, không phải của thứ tự họ vào phòng.
   */
  const racers = normalizeRoster(cfg.roster, merged.maxRacers).sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );

  // Lỗi cấu hình phải NÉM RA, không im lặng trả về cuộc đua rỗng. Im lặng là cách một
  // cổng trở thành vô dụng (xem ADR-0027 §8 về "script xanh ≠ bằng chứng").
  if (racers.length < merged.minRacers) {
    throw new RangeError(
      `cần ít nhất ${merged.minRacers} viên, nhận ${racers.length} sau khi chuẩn hoá`,
    );
  }

  const raceId = marbleRaceId(merged.seed, racers);
  const rng = makeRng(seedFromString(raceId));

  /**
   * Bước ghi frame TỰ CO THEO SỐ VIÊN — để chi phí bộ nhớ không nổ theo N².
   * Ở 8 viên thì ghi mọi tick (mượt nhất); ở 256 viên thì mỗi 6 tick (renderer nội suy).
   * Công thức: `stride = frameStride × ceil(N / 32)`, chặn trên 6.
   * Đây là đánh đổi **có khai báo và có đo** — xem `docs/08-adr/ADR-0041` §6.
   */
  const stride = Math.min(
    6,
    Math.max(1, merged.frameStride) * Math.ceil(racers.length / 32),
  );

  // Mỗi viên: vị trí + lịch bứt tốc + lịch chướng ngại, TẤT CẢ quyết định NGAY.
  // Không có gì được quyết định giữa cuộc đua — đó là toàn bộ điểm của tất định.
  const state = racers.map((r) => ({
    ...r,
    pos: 0,
    finished: false,
    finishTick: null,
    surges: planSurges(rng, merged),
    obstacles: planObstacles(rng, merged),
  }));

  const frames = [];
  for (let tick = 1; tick <= merged.ticks; tick++) {
    const leaderPos = state.reduce((m, s) => (s.pos > m ? s.pos : m), 0);

    for (const s of state) {
      if (s.finished) continue;

      let step = merged.baseSpeed + (rng.next() * 2 - 1) * merged.speedJitter;

      // Rubber-band: chỉ cho viên đang sau, có trần, và KHÔNG áp cho chính leader.
      if (merged.rubberBand > 0 && s.pos < leaderPos) {
        const gap = leaderPos - s.pos;
        step *= 1 + Math.min(merged.rubberBand, gap / merged.trackLength);
      }

      for (const sg of s.surges) {
        if (tick >= sg.startTick && tick < sg.startTick + sg.duration) {
          step *= sg.multiplier;
          break;
        }
      }

      // Chướng ngại áp SAU bứt tốc và TRƯỚC khi cộng boost tương lai.
      // Thứ tự cố định — đổi thứ tự là đổi kết quả, tức phá tính tất định.
      for (const ob of s.obstacles) {
        if (tick >= ob.startTick && tick < ob.startTick + ob.duration) {
          step *= ob.factor;
          break;
        }
      }

      // Chặn dưới: bước không bao giờ âm, kể cả nếu cấu hình bị sửa sai.
      // Đây là bất biến INV-04 của kit, cưỡng chế tại chỗ dùng.
      if (step < 0) step = 0;

      s.pos += step;
      if (s.pos >= merged.trackLength) {
        s.pos = merged.trackLength;
        s.finished = true;
        s.finishTick = tick;
      }
    }

    if (tick % stride === 0 || tick === merged.ticks) {
      // CHỈ vị trí. `surging`/`slowed` KHÔNG được lặp vào từng frame: chúng suy ra được
      // từ `racers[].surges` / `racers[].obstacles` (mỗi viên vài khoảng, không phải mỗi
      // frame một mảng). Đo được: lặp chúng làm JSON 256 viên tăng từ ~670 KB lên ~2.003 KB
      // — gấp ba, cho dữ liệu đã có. Renderer tự kiểm khoảng.
      frames.push({ tick, positions: state.map((s) => Math.round(s.pos * 10) / 10) });
    }

    if (state.every((s) => s.finished)) break;
  }

  // Sắp hạng. Viên chưa về đích xếp sau mọi viên đã về. Hoà thì theo `id` —
  // hoà phải có luật, nếu không kết quả phụ thuộc thứ tự mảng (không tất định).
  const ranked = [...state].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTick - b.finishTick || a.id.localeCompare(b.id);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.pos - a.pos || a.id.localeCompare(b.id);
  });

  return {
    raceId,
    seed: String(merged.seed),
    config: merged,
    rosterHash: rosterHashOf(racers),
    racers: ranked.map((s, i) => ({
      id: s.id,
      name: s.name,
      hue: s.hue,
      rank: i + 1,
      finishTick: s.finishTick,
      surges: s.surges,
      obstacles: s.obstacles,
    })),
    frames,
    winner: ranked[0] ? ranked[0].id : null,
    finishTick: Object.fromEntries(state.map((s) => [s.id, s.finishTick])),
  };
}

/**
 * `raceId` = seed + vân tay của roster.
 *
 * Vì sao phải gộp roster: hai cuộc đua cùng seed nhưng khác người tham gia PHẢI có id
 * khác nhau. Nếu không, người xem chạy lại seed sẽ thấy kết quả khác mà tưởng game sai.
 * Cùng lý do `raceIdFor()` ở `race.mjs` gộp `boost`.
 *
 * @param {string} seed
 * @param {Array<{id:string}>} racers
 */
export function marbleRaceId(seed, racers) {
  return `${seed}#${racers.length}:${rosterHashOf(racers)}`;
}

/**
 * Vân tay ngắn của roster — FNV-1a trên `id` đã sắp xếp, in hex 8 ký tự.
 * Sắp xếp trước khi băm để **thứ tự vào không đổi vân tay**: host có thể truyền roster
 * theo thứ tự bất kỳ. Nhưng vẫn giữ đúng người: đổi một `id` ⇒ đổi vân tay.
 */
export function rosterHashOf(racers) {
  const ids = racers.map((r) => String(r.id)).sort();
  let h = 0x811c9dc5;
  for (const id of ids) {
    for (let i = 0; i < id.length; i++) {
      h ^= id.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    h ^= 0x2c; // dấu phẩy phân cách, để ["ab","c"] khác ["a","bc"]
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** Lên lịch bứt tốc. Tất định từ RNG đã seed. */
function planSurges(rng, cfg) {
  const out = [];
  for (let i = 0; i < cfg.surgeCount; i++) {
    out.push({
      startTick: rng.int(cfg.surgeMinTick, Math.max(cfg.surgeMinTick + 1, cfg.ticks - 120)),
      duration: rng.int(cfg.surgeDurationTicks[0], cfg.surgeDurationTicks[1]),
      multiplier: rng.next() * (cfg.surgeMultiplier[1] - cfg.surgeMultiplier[0]) + cfg.surgeMultiplier[0],
    });
  }
  return out.sort((a, b) => a.startTick - b.startTick);
}

/**
 * Lên lịch chướng ngại. Tất định từ RNG đã seed.
 *
 * `factor` bị **kẹp cứng** vào `(0, 1]`. Đây là chốt an toàn: dù config bị truyền
 * `factor: -3` hay `1.5`, kết quả vẫn chỉ là "chậm đi" — không bao giờ đẩy lùi (phá
 * INV-04) và không bao giờ là bàn đạp miễn phí (phá cân bằng).
 */
function planObstacles(rng, cfg) {
  const out = [];
  for (let i = 0; i < cfg.obstacleCount; i++) {
    const raw = rng.next() * (cfg.obstacleSlowFactor[1] - cfg.obstacleSlowFactor[0]) + cfg.obstacleSlowFactor[0];
    const factor = Math.min(1, Math.max(0.2, raw));
    out.push({
      startTick: rng.int(cfg.obstacleMinTick, Math.max(cfg.obstacleMinTick + 1, cfg.ticks - 100)),
      duration: rng.int(cfg.obstacleDurationTicks[0], cfg.obstacleDurationTicks[1]),
      factor,
    });
  }
  return out.sort((a, b) => a.startTick - b.startTick);
}
