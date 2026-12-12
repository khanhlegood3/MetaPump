#!/usr/bin/env node
/**
 * Neon Drift renderer — canvas 2D, isometric-ish, không dependency.
 *
 * Tách khỏi `neon-drift.mjs` vì engine phải test được không cần trình duyệt.
 * File này chỉ vẽ và nhận input. Mọi luật chơi nằm ở engine.
 */

export function mountNeonDrift({ canvas, game, onEvent, onFrame, keyboardTarget = window }) {
  const ctx = canvas.getContext('2d');
  let raf = 0;
  let last = 0;
  let running = false;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
  };

  const W = () => canvas.width;
  const H = () => canvas.height;

  /* --------------------------------------------------------------- vẽ */

  function project(x, y) {
    // phối cảnh nhẹ: xa thì hẹp lại, tạo cảm giác đường chạy vào màn hình
    const scale = 0.34 + y * 0.66;
    const cx = W() * 0.5;
    return {
      x: cx + (x - 0.5) * W() * 0.72 * scale,
      y: H() * 0.14 + y * H() * 0.84,
      s: scale,
    };
  }

  function draw() {
    const w = W(); const h = H();
    const t = game.state.t;

    // nền: trời tối + horizon glow
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#070a12');
    sky.addColorStop(0.42, '#0b1220');
    sky.addColorStop(1, '#04060b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(w * 0.5, h * 0.16, 0, w * 0.5, h * 0.16, h * 0.62);
    glow.addColorStop(0, 'rgba(56,214,240,0.20)');
    glow.addColorStop(0.5, 'rgba(169,139,250,0.07)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // sao lấp lánh theo thời gian
    ctx.save();
    for (let i = 0; i < 46; i++) {
      const sx = ((i * 97.13) % 1) * w;
      const sy = ((i * 41.77) % 1) * h * 0.42;
      const a = 0.14 + 0.2 * Math.abs(Math.sin(t * 1.4 + i));
      ctx.fillStyle = `rgba(200,225,255,${a})`;
      ctx.fillRect(sx, sy, 1.4, 1.4);
    }
    ctx.restore();

    // mặt đường
    const left0 = project(0, 0); const right0 = project(1, 0);
    const left1 = project(0, 1); const right1 = project(1, 1);
    const road = ctx.createLinearGradient(0, left0.y, 0, left1.y);
    road.addColorStop(0, 'rgba(24,34,54,0.92)');
    road.addColorStop(1, 'rgba(12,17,28,0.98)');
    ctx.beginPath();
    ctx.moveTo(left0.x, left0.y); ctx.lineTo(right0.x, right0.y);
    ctx.lineTo(right1.x, right1.y); ctx.lineTo(left1.x, left1.y);
    ctx.closePath();
    ctx.fillStyle = road; ctx.fill();

    // vạch làn chạy về phía người chơi
    const n = game.config.laneCount;
    ctx.strokeStyle = 'rgba(56,214,240,0.20)';
    ctx.lineWidth = Math.max(1, w * 0.0018);
    for (let i = 1; i < n; i++) {
      const laneEdge = i / n;
      const a = project(laneEdge, 0); const b = project(laneEdge, 1);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // vạch đứt ở giữa (chuyển động)
    const dashPhase = (game.state.distance * 1.6) % 1;
    for (let i = 1; i < n; i += 2) {
      const laneEdge = i / n;
      for (let k = 0; k < 5; k++) {
        const y0 = (k + dashPhase) / 5;
        const y1 = y0 + 0.075;
        const a = project(laneEdge, Math.min(y0, 1)); const b = project(laneEdge, Math.min(y1, 1));
        ctx.strokeStyle = 'rgba(200,225,255,0.30)';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }

    // vật thể
    for (const o of game.state.obstacles) {
      const p = project(o.x, o.y);
      if (p.s <= 0) continue;
      const size = w * 0.085 * p.s;
      ctx.save();
      ctx.translate(p.x, p.y);
      const gd = ctx.createLinearGradient(0, -size, 0, size * 0.4);
      gd.addColorStop(0, '#ff8fa3');
      gd.addColorStop(1, '#b03149');
      ctx.fillStyle = gd;
      ctx.shadowColor = 'rgba(251,111,138,0.9)';
      ctx.shadowBlur = size * 0.7;
      roundRect(ctx, -size / 2, -size, size, size, size * 0.2);
      ctx.fill();
      // khe sáng trên khối
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,220,228,0.55)';
      ctx.fillRect(-size * 0.28, -size * 0.62, size * 0.56, Math.max(1, size * 0.06));
      ctx.restore();
    }

    for (const p0 of game.state.pickups) {
      const p = project(p0.x, p0.y);
      const size = w * 0.038 * p.s;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(t * 2.1);
      ctx.fillStyle = '#b8f24a';
      ctx.shadowColor = 'rgba(184,242,74,0.95)';
      ctx.shadowBlur = size * 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -size); ctx.lineTo(size, 0); ctx.lineTo(0, size); ctx.lineTo(-size, 0);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // xe người chơi
    const pp = project(game.state.x, game.config.playerY);
    const carW = w * 0.105 * pp.s;
    const carH = w * 0.075 * pp.s;
    ctx.save();
    ctx.translate(pp.x, pp.y);
    // vệt sáng dưới xe
    const tr = ctx.createRadialGradient(0, carH * 0.5, 0, 0, carH * 0.5, carW * 1.5);
    tr.addColorStop(0, 'rgba(56,214,240,0.38)');
    tr.addColorStop(1, 'rgba(56,214,240,0)');
    ctx.fillStyle = tr;
    ctx.fillRect(-carW * 1.6, carH * 0.2, carW * 3.2, carH * 1.9);

    const body = ctx.createLinearGradient(0, -carH, 0, carH * 0.5);
    body.addColorStop(0, '#7ef0ff');
    body.addColorStop(1, '#127a95');
    ctx.fillStyle = body;
    ctx.shadowColor = 'rgba(56,214,240,0.9)';
    ctx.shadowBlur = carW * 0.5;
    roundRect(ctx, -carW / 2, -carH, carW, carH * 1.5, carW * 0.18);
    ctx.fill();
    ctx.shadowBlur = 0;
    // buồng lái
    ctx.fillStyle = 'rgba(6,14,22,0.85)';
    roundRect(ctx, -carW * 0.28, -carH * 0.72, carW * 0.56, carH * 0.6, carW * 0.1);
    ctx.fill();
    // đèn hậu
    ctx.fillStyle = '#ff5d7a';
    ctx.fillRect(-carW * 0.42, carH * 0.3, carW * 0.2, Math.max(1.5, carH * 0.1));
    ctx.fillRect(carW * 0.22, carH * 0.3, carW * 0.2, Math.max(1.5, carH * 0.1));
    ctx.restore();

    // overlay trạng thái
    if (game.state.phase !== 'playing') {
      ctx.fillStyle = 'rgba(4,6,11,0.62)';
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8eef9';
      ctx.font = `600 ${Math.round(h * 0.062)}px system-ui, sans-serif`;
      ctx.fillText(game.state.phase === 'dead' ? 'Kết thúc' : 'Neon Drift', w / 2, h * 0.45);
      ctx.font = `500 ${Math.round(h * 0.028)}px ui-monospace, monospace`;
      ctx.fillStyle = '#b8f24a';
      const hint = game.state.phase === 'dead'
        ? `điểm ${game.state.score} · ${game.state.shards} shard`
        : 'Space / chạm để chạy · ← → đổi làn';
      ctx.fillText(hint, w / 2, h * 0.45 + h * 0.062);
      if (game.state.phase === 'dead') {
        ctx.fillStyle = '#7b8aa3';
        ctx.font = `500 ${Math.round(h * 0.024)}px ui-monospace, monospace`;
        ctx.fillText('Space để chạy lại', w / 2, h * 0.45 + h * 0.115);
      }
      ctx.textAlign = 'start';
    }

    // combo indicator
    if (game.state.combo > 1 && game.state.phase === 'playing') {
      ctx.fillStyle = 'rgba(184,242,74,0.9)';
      ctx.font = `700 ${Math.round(h * 0.038)}px ui-monospace, monospace`;
      ctx.fillText(`×${game.state.combo}`, w * 0.045, h * 0.12);
    }
  }

  function roundRect(c, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
  }

  /* ------------------------------------------------------------- vòng lặp */

  function loop(ts) {
    if (!running) return;
    if (!last) last = ts;
    const dt = Math.min((ts - last) / 1000, 0.1);
    last = ts;

    game.step(dt);
    const evs = game.drainEvents();
    if (evs.length && onEvent) for (const e of evs) onEvent(e);
    draw();
    if (onFrame) onFrame(game.state);
    raf = requestAnimationFrame(loop);
  }

  /* --------------------------------------------------------------- input */

  const onKey = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { game.steer(-1); e.preventDefault(); }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { game.steer(1); e.preventDefault(); }
    else if (e.key === ' ' || e.key === 'Enter') {
      if (game.state.phase !== 'playing') { game.start(); }
      e.preventDefault();
    }
  };

  let touchStartX = null;
  const onDown = (e) => {
    const p = e.touches ? e.touches[0] : e;
    touchStartX = p.clientX;
    if (game.state.phase !== 'playing') game.start();
  };
  const onUp = (e) => {
    if (touchStartX === null) return;
    const p = e.changedTouches ? e.changedTouches[0] : e;
    const dx = p.clientX - touchStartX;
    if (Math.abs(dx) > 24) game.steer(dx > 0 ? 1 : -1);
    touchStartX = null;
  };

  function start() {
    if (running) return;
    running = true; last = 0;
    resize();
    draw();
    raf = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  keyboardTarget.addEventListener('keydown', onKey);
  canvas.addEventListener('touchstart', onDown, { passive: true });
  canvas.addEventListener('touchend', onUp, { passive: true });
  canvas.addEventListener('mousedown', onDown);
  canvas.addEventListener('mouseup', onUp);
  window.addEventListener('resize', () => { resize(); draw(); });

  return { start, stop, redraw: draw, destroy() { stop(); keyboardTarget.removeEventListener('keydown', onKey); } };
}
