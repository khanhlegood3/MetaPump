/**
 * Neon Drift — engine thuần, không DOM, không canvas.
 *
 * Tách khỏi renderer để test được thật: `node --test` chạy hàng nghìn bước
 * mô phỏng và khẳng định luật chơi, không cần trình duyệt.
 * Toạ độ chuẩn hoá 0..1: x ngang, y dọc (0 = xa, 1 = gần người chơi).
 */

/** PRNG có hạt giống — để test tái lập được. */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CONFIG = {
  laneCount: 5,
  playerY: 0.84,
  playerW: 0.115,
  hitBand: 0.075,        // cửa sổ va chạm theo trục y
  baseSpeed: 0.42,       // đơn vị y / giây
  speedRampPerSec: 0.016,
  maxSpeed: 1.35,
  spawnEvery: 0.62,      // giây
  shardChance: 0.28,
  lives: 3,
  comboWindow: 2.2,      // giây giữ combo
};

export function createGame({ seed = 1, config = {} } = {}) {
  const C = { ...CONFIG, ...config };
  const rnd = mulberry32(seed);

  const state = {
    phase: 'ready',        // ready | playing | dead
    t: 0,
    lane: Math.floor(C.laneCount / 2),
    x: 0.5,
    speed: C.baseSpeed,
    distance: 0,
    score: 0,
    shards: 0,
    lives: C.lives,
    combo: 1,
    comboTimer: 0,
    obstacles: [],
    pickups: [],
    spawnTimer: 0,
    nearmiss: 0,
    events: [],
    best: 0,
  };

  const laneX = (i) => (i + 0.5) / C.laneCount;
  const emit = (type, data = {}) => state.events.push({ type, at: state.t, ...data });

  function start() {
    if (state.phase === 'playing') return state;
    Object.assign(state, {
      phase: 'playing', t: 0, lane: Math.floor(C.laneCount / 2), x: laneX(Math.floor(C.laneCount / 2)),
      speed: C.baseSpeed, distance: 0, score: 0, shards: 0, lives: C.lives, combo: 1,
      comboTimer: 0, obstacles: [], pickups: [], spawnTimer: 0, nearmiss: 0, events: [],
    });
    emit('run.start');
    return state;
  }

  function steer(dir) {
    if (state.phase !== 'playing') return;
    const next = Math.max(0, Math.min(C.laneCount - 1, state.lane + dir));
    if (next !== state.lane) {
      state.lane = next;
      emit('steer', { lane: next });
    }
  }

  /** Một bước mô phỏng. `dt` tính bằng giây; kẹp để tab bị treo không nhảy cóc. */
  function step(dt) {
    if (state.phase !== 'playing') return state;
    const d = Math.min(Math.max(dt, 0), 0.1);
    state.t += d;

    state.speed = Math.min(C.maxSpeed, C.baseSpeed + state.t * C.speedRampPerSec);
    state.distance += state.speed * d;

    // trượt mượt về tâm làn
    const target = laneX(state.lane);
    state.x += (target - state.x) * Math.min(1, d * 14);

    // combo hết hạn
    if (state.comboTimer > 0) {
      state.comboTimer -= d;
      if (state.comboTimer <= 0) { state.combo = 1; emit('combo.reset'); }
    }

    // sinh vật thể
    state.spawnTimer -= d;
    if (state.spawnTimer <= 0) {
      state.spawnTimer = C.spawnEvery * (0.72 + rnd() * 0.62);
      const lane = Math.floor(rnd() * C.laneCount);
      const isShard = rnd() < C.shardChance;
      const obj = {
        id: `${state.t.toFixed(3)}-${lane}`, lane, x: laneX(lane), y: 0,
        w: isShard ? 0.05 : 0.1, kind: isShard ? 'shard' : 'block',
      };
      (isShard ? state.pickups : state.obstacles).push(obj);
    }

    // di chuyển + va chạm
    for (const list of [state.obstacles, state.pickups]) {
      for (const o of list) o.y += state.speed * d;
    }

    const px = state.x;
    const pw = C.playerW;

    for (const o of state.obstacles) {
      if (o.dead) continue;
      if (Math.abs(o.y - C.playerY) < C.hitBand && Math.abs(o.x - px) < (pw + o.w) / 2) {
        o.dead = true;
        state.lives -= 1;
        state.combo = 1;
        state.comboTimer = 0;
        emit('crash', { lives: state.lives, score: state.score });
        if (state.lives <= 0) { end(); return state; }
      } else if (!o.passed && o.y > C.playerY + C.hitBand) {
        o.passed = true;
        state.nearmiss += 1;
        state.score += 1;
        emit('pass');
      }
    }

    for (const p of state.pickups) {
      if (p.dead) continue;
      if (Math.abs(p.y - C.playerY) < C.hitBand && Math.abs(p.x - px) < (pw + p.w) / 2) {
        p.dead = true;
        state.shards += 1;
        state.combo = Math.min(5, state.combo + 1);
        state.comboTimer = C.comboWindow;
        state.score += 10 * state.combo;
        emit('shard', { combo: state.combo, score: state.score });
      }
    }

    state.obstacles = state.obstacles.filter((o) => !o.dead && o.y < 1.25);
    state.pickups = state.pickups.filter((p) => !p.dead && p.y < 1.25);

    // điểm theo quãng đường
    state.score += Math.floor(state.speed * d * 6);
    return state;
  }

  function end() {
    state.phase = 'dead';
    state.best = Math.max(state.best, state.score);
    emit('run.end', { score: state.score, shards: state.shards, distance: Math.round(state.distance * 100), nearmiss: state.nearmiss });
  }

  function drainEvents() {
    const e = state.events;
    state.events = [];
    return e;
  }

  return { state, start, step, steer, drainEvents, config: C };
}
