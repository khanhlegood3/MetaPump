/**
 * Engine Neon Drift. Không kiểm "hình có đẹp" — kiểm luật chơi có đúng,
 * vì đây là thứ duy nhất chứng minh game chạy thật chứ không phải ảnh động.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { createGame, CONFIG } from '../public/games/neon-drift.mjs';

const play = (g, seconds, dt = 1 / 60) => {
  for (let i = 0; i < Math.round(seconds / dt); i++) g.step(dt);
};

describe('khởi tạo', () => {
  test('bắt đầu ở trạng thái ready, chưa chạy', () => {
    const g = createGame({ seed: 1 });
    assert.equal(g.state.phase, 'ready');
    assert.equal(g.state.score, 0);
  });

  test('start đưa về làn giữa với đủ mạng', () => {
    const g = createGame({ seed: 1 });
    g.start();
    assert.equal(g.state.phase, 'playing');
    assert.equal(g.state.lane, Math.floor(CONFIG.laneCount / 2));
    assert.equal(g.state.lives, CONFIG.lives);
  });

  test('start lần hai giữa ván không reset điểm', () => {
    const g = createGame({ seed: 1 });
    g.start();
    play(g, 2);
    const before = g.state.score;
    g.start();
    assert.equal(g.state.score, before);
  });

  test('sau khi chết, start lại thì reset sạch', () => {
    const g = createGame({ seed: 2 });
    g.start();
    play(g, 60);
    assert.equal(g.state.phase, 'dead');
    g.start();
    assert.equal(g.state.score, 0);
    assert.equal(g.state.lives, CONFIG.lives);
    assert.equal(g.state.obstacles.length, 0);
  });
});

describe('lái xe', () => {
  test('không vượt được biên trái/phải', () => {
    const g = createGame({ seed: 1 });
    g.start();
    for (let i = 0; i < 10; i++) g.steer(-1);
    assert.equal(g.state.lane, 0);
    for (let i = 0; i < 10; i++) g.steer(1);
    assert.equal(g.state.lane, CONFIG.laneCount - 1);
  });

  test('khi chưa chạy thì không lái được', () => {
    const g = createGame({ seed: 1 });
    g.steer(1);
    assert.equal(g.state.lane, Math.floor(CONFIG.laneCount / 2));
  });

  test('vị trí x tiến về tâm làn, không nhảy tức thời', () => {
    const g = createGame({ seed: 1 });
    g.start();
    const x0 = g.state.x;
    g.steer(1);
    g.step(1 / 60);
    const x1 = g.state.x;
    const target = (g.state.lane + 0.5) / CONFIG.laneCount;
    assert.notEqual(x1, x0, 'có di chuyển');
    assert.equal(Math.abs(x1 - target) < Math.abs(x0 - target), true, 'tiến gần đích hơn');
  });
});

describe('vòng lặp thời gian', () => {
  test('dt âm hoặc 0 không làm hỏng trạng thái', () => {
    const g = createGame({ seed: 1 });
    g.start();
    const t0 = g.state.t;
    g.step(-1);
    g.step(0);
    assert.equal(g.state.t, t0);
  });

  test('dt cực lớn bị kẹp — tab chuyển nền không làm nhảy cóc', () => {
    const g = createGame({ seed: 1 });
    g.start();
    g.step(5);
    // kẹp ở 0.1s ⇒ quãng đường tăng không quá speed*0.1
    assert.equal(g.state.t <= 0.1 + 1e-9, true);
  });

  test('tốc độ tăng dần nhưng có trần', () => {
    const g = createGame({ seed: 1 });
    g.start();
    const s0 = g.state.speed;
    play(g, 3);
    const s1 = g.state.speed;
    assert.equal(s1 > s0, true, 'nhanh lên');
    assert.equal(s1 <= CONFIG.maxSpeed, true, 'không vượt trần');
  });

  test('quãng đường luôn tăng khi đang chơi', () => {
    const g = createGame({ seed: 1 });
    g.start();
    play(g, 1);
    const d0 = g.state.distance;
    play(g, 1);
    assert.equal(g.state.distance > d0, true);
  });
});

describe('va chạm & điểm', () => {
  test('đâm vào vật cản mất một mạng và reset combo', () => {
    const g = createGame({ seed: 4 });
    g.start();
    play(g, 8, 1 / 30);
    assert.equal(g.state.lives < CONFIG.lives, true, 'phải có va chạm trong 8 giây');
    assert.equal(g.state.combo, 1);
  });

  test('hết mạng thì kết thúc, không âm mạng', () => {
    const g = createGame({ seed: 2 });
    g.start();
    play(g, 90);
    assert.equal(g.state.phase, 'dead');
    assert.equal(g.state.lives <= 0, true);
    assert.equal(g.state.lives >= 0, true);
  });

  test('chết rồi thì step không làm gì thêm', () => {
    const g = createGame({ seed: 2 });
    g.start();
    play(g, 90);
    const score = g.state.score;
    const dist = g.state.distance;
    play(g, 5);
    assert.equal(g.state.score, score);
    assert.equal(g.state.distance, dist);
  });

  test('vật thể ra khỏi màn hình thì bị dọn (không rò rỉ bộ nhớ)', () => {
    const g = createGame({ seed: 3 });
    g.start();
    play(g, 20);
    assert.equal(g.state.obstacles.length < 40, true, `còn ${g.state.obstacles.length} vật cản`);
  });

  test('điểm không bao giờ âm', () => {
    const g = createGame({ seed: 5 });
    g.start();
    play(g, 40);
    assert.equal(g.state.score >= 0, true);
  });
});

describe('tất định', () => {
  test('cùng seed + cùng chuỗi thao tác ⇒ cùng kết quả', () => {
    const run = () => {
      const g = createGame({ seed: 42 });
      g.start();
      for (let i = 0; i < 900; i++) {
        if (i % 47 === 0) g.steer(i % 94 === 0 ? -1 : 1);
        g.step(1 / 60);
      }
      return { score: g.state.score, lives: g.state.lives, obs: g.state.obstacles.length, shards: g.state.shards };
    };
    assert.deepEqual(run(), run());
  });

  test('seed khác ⇒ kết quả khác', () => {
    const run = (seed) => {
      const g = createGame({ seed });
      g.start();
      play(g, 20);
      return g.state.score;
    };
    assert.notEqual(run(1), run(999));
  });
});

describe('sự kiện', () => {
  test('drainEvents trả và xoá — không trả trùng', () => {
    const g = createGame({ seed: 1 });
    g.start();
    play(g, 2);
    const first = g.drainEvents();
    const second = g.drainEvents();
    assert.equal(first.length > 0, true);
    assert.equal(second.length, 0);
  });

  test('có run.start và run.end trong một ván trọn vẹn', () => {
    // Phải drain TỪNG BƯỚC: `drainEvents` xoá mảng, nên chờ chết rồi mới đọc
    // là mất hết sự kiện giữa ván.
    const g = createGame({ seed: 2 });
    g.start();
    const all = [];
    for (let i = 0; i < 6000 && g.state.phase === 'playing'; i++) {
      g.step(1 / 60);
      all.push(...g.drainEvents());
    }
    assert.equal(all.some((e) => e.type === 'run.start'), true);
    assert.equal(all.some((e) => e.type === 'run.end'), true);
  });

  test('run.end mang điểm và số shard — dùng để ghi telemetry', () => {
    const g = createGame({ seed: 2 });
    g.start();
    let end = null;
    for (let i = 0; i < 6000 && !end; i++) {
      g.step(1 / 60);
      end = g.drainEvents().find((e) => e.type === 'run.end') || null;
    }
    assert.ok(end);
    assert.equal(typeof end.score, 'number');
    assert.equal(typeof end.shards, 'number');
    assert.equal(end.score, g.state.score);
  });

  test('kỷ lục phiên cập nhật khi chết', () => {
    const g = createGame({ seed: 2 });
    g.start();
    play(g, 90);
    assert.equal(g.state.best, g.state.score);
  });
});

describe('thao tác kiểu trình duyệt', () => {
  test('mô phỏng 60 fps trong 30 giây không ném lỗi', () => {
    const g = createGame({ seed: 11 });
    g.start();
    assert.doesNotThrow(() => {
      for (let i = 0; i < 1800; i++) { g.step(1 / 60); g.steer(i % 200 === 0 ? 1 : 0); }
    });
  });

  test('đổi làn liên tục 1000 lần không phá trạng thái', () => {
    const g = createGame({ seed: 11 });
    g.start();
    for (let i = 0; i < 1000; i++) {
      g.steer(i % 3 === 0 ? -1 : 1);
      g.step(1 / 60);
    }
    assert.equal(g.state.lane >= 0 && g.state.lane < CONFIG.laneCount, true);
  });
});
