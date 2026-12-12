/**
 * TRANG CHƠI `/play/:game` — keo dán giữa SDK, iframe game và màn hình.
 *
 * Toàn bộ logic đếm phút nằm ở `play-sdk.js`; tệp này chỉ VẼ và BẮT TAY.
 * Tách như vậy để test SDK không phải dựng DOM, và để lỗi vẽ không làm hỏng
 * việc đếm.
 */

import * as sdk from '/assets/play-sdk.js';

const $ = (id) => document.getElementById(id);
const boot = (() => {
  try { return JSON.parse($('play-boot')?.textContent || '{}'); } catch { return {}; }
})();

/* Tên game phải khớp `GAME_CATALOG` phía máy chủ — máy chủ đã chặn game lạ,
 * nhưng 404 vẫn có thể xảy ra nếu ai đó sửa danh mục giữa hai lần deploy. */
$('play-title').textContent = boot.name || 'Chơi';
document.title = `Game9K · ${boot.name || 'Chơi'}`;

const frame = $('play-frame');
const status = $('play-status');

/* ------------------------------- iframe -------------------------------- */
/*
 * Game nội bộ nằm CÙNG origin với trang này, và `sandbox="allow-scripts"` mà
 * KHÔNG có `allow-same-origin` khiến tài liệu thành origin mờ ("opaque"):
 *   • nó KHÔNG đọc được cookie/localStorage của portal — đúng điều ta muốn;
 *   • `event.origin` sẽ là `"null"` ⇒ KHÔNG kiểm `origin` được.
 * Vì vậy kiểm theo thứ tự khác: `ev.source === frame.contentWindow` là điều
 * kiện duy nhất đủ mạnh ở đây, cộng với nonce cho phiên (REQ-M3-001).
 */
const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
  byte.toString(16).padStart(2, '0')).join('');
let ready = false;
let bridgeTimeout;

function warnIfNotReady() {
  clearTimeout(bridgeTimeout);
  bridgeTimeout = setTimeout(() => {
    if (!ready) status.textContent = 'Không kết nối được với khung game. Hãy thử tải lại trang.';
  }, 8000);
}

frame.addEventListener('load', () => {
  if (ready) sdk.stop();
  ready = false;
  status.textContent = 'Đang kết nối với game…';
  warnIfNotReady();
  frame.contentWindow?.postMessage({ type: 'bridge:hello', nonce }, '*');
});

window.addEventListener('message', (ev) => {
  // Opaque origin: xác thực cửa sổ của iframe và nonce trên mọi thông điệp.
  if (ev.source !== frame.contentWindow) return;
  const d = ev.data;
  if (!d || typeof d !== 'object' || d.nonce !== nonce) return;
  if (d.type === 'game9k:ready') {
    ready = true;
    clearTimeout(bridgeTimeout);
    status.textContent = 'Game đã sẵn sàng. Bấm Bắt đầu đua để chơi.';
  } else if (ready && d.type === 'game9k:run-start') {
    if (!document.hidden) sdk.start();
    status.textContent = 'Đang đua';
  } else if (ready && d.type === 'game9k:run-end') {
    sdk.stop();
    status.textContent = 'Hết lượt. Bấm Chơi lại để bắt đầu lượt mới.';
  }
});

/* ------------------------------- bảng số ------------------------------- */

const START_CLOCK = performance.now();
function fmt(ms) {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s} s`;
  return `${Math.floor(s / 60)} ph ${s % 60} s`;
}

sdk.onChange((s) => {
  $('play-minutes').textContent = String(s.minutes);
  $('play-xp').textContent = `${s.xp} XP · khung ${s.frame}`;

  // Thanh tiến độ tới khung kế. Không có ngưỡng thì giữ 100%.
  const th = boot.thresholds || [];
  const next = th.find((t) => t.xp > s.xp);
  if (!next) {
    $('play-bar-fill').style.width = '100%';
    $('play-next').textContent = 'đã ở khung cao nhất';
  } else {
    const prev = [...th].reverse().find((t) => t.xp <= s.xp)?.xp ?? 0;
    const pct = next.xp === prev ? 100 : Math.round(((s.xp - prev) / (next.xp - prev)) * 100);
    $('play-bar-fill').style.width = `${Math.max(0, Math.min(100, pct))}%`;
    $('play-next').textContent = `còn ${next.xp - s.xp} XP nữa lên khung ${next.frame}`;
  }

  const badge = $('play-badge');
  if (s.capped) {
    badge.hidden = false;
    badge.textContent = s.capReason === 'daily_cap'
      ? 'đã đạt giới hạn phút hôm nay'
      : 'không tính thêm được';
  } else if (s.offline) {
    badge.hidden = false;
    badge.textContent = 'mất kết nối — phút chơi đang chờ';
  } else {
    badge.hidden = true;
  }
});

/* Đồng hồ trên màn hình: số GIÂY của lượt hiện tại. Đây là con số client tự
 * đếm để có phản hồi tức thì; nó KHÔNG phải số đã ghi nhận. */
setInterval(() => {
  const el = $('sdk-clock');
  if (el) el.textContent = fmt(performance.now() - START_CLOCK);
}, 1000);

/* -------------------------------- SDK ---------------------------------- */

async function loadSdkInfo() {
  try {
    const r = await fetch('/api/play/sdk');
    const j = await r.json();
    if (!r.ok) throw new Error(j.message || `HTTP ${r.status}`);
    $('sdk-version').textContent = j.version || '—';
    $('sdk-state').textContent = sdk.state.offline ? 'máy chủ không nhận' : 'đang chạy';
    $('sdk-note').textContent = `Giống TÊN ${j.poki_subset.length} hàm của Poki — nhưng KHÔNG phải SDK Poki `
      + 'và chưa qua Poki Inspector. Xem ADR-0033.';
    if (Array.isArray(j.not_claimed) && j.not_claimed.length) {
      const ul = document.createElement('ul');
      ul.className = 'play-tiny play-list';
      for (const t of j.not_claimed) {
        const li = document.createElement('li');
        li.textContent = t;
        ul.appendChild(li);
      }
      $('sdk-note').after(ul);
    }
  } catch (err) {
    $('sdk-state').textContent = 'không đọc được';
    $('sdk-note').textContent = `Không đọc được mô tả SDK: ${err.message}`;
  }
}

/* ------------------------------ Xsolla -------------------------------- */

async function loadXsolla() {
  const box = $('xsolla-body');
  let j;
  try {
    const r = await fetch('/api/play/xsolla');
    j = await r.json();
    if (!r.ok) throw new Error(j.message || `HTTP ${r.status}`);
  } catch (err) {
    box.textContent = `Không đọc được trạng thái cửa hàng: ${err.message}`;
    return;
  }

  // Chưa cấu hình ⇒ nói LÝ DO. Không ẩn thẻ, không hiện nút giả.
  if (!j.enabled) {
    box.innerHTML = '';
    const p = document.createElement('p');
    p.textContent = j.message || 'Chưa cấu hình.';
    const why = document.createElement('p');
    why.className = 'play-tiny';
    why.textContent = j.blocker || '';
    box.append(p, why);
    return;
  }

  // Có cấu hình ⇒ danh mục. Nút mua vẫn tạo đơn SANDBOX và phải nói rõ.
  const rows = (j.catalog || []).map((c) => {
    const row = document.createElement('div');
    row.className = 'play-buy';
    const name = document.createElement('span');
    name.textContent = `${c.name} — ${c.amount} ${c.currency}`;
    const b = document.createElement('button');
    b.className = 'play-btn';
    b.textContent = 'Mua (sandbox)';
    b.addEventListener('click', () => buy(c.sku, b));
    row.append(name, b);
    return row;
  });
  box.innerHTML = '';
  box.append(...rows);
  const note = document.createElement('p');
  note.className = 'play-tiny';
  note.textContent = 'Chạy trên môi trường SANDBOX của Xsolla. Không có tiền thật nào bị trừ.';
  box.appendChild(note);
}

async function buy(sku, btn) {
  btn.disabled = true;
  const old = btn.textContent;
  btn.textContent = '…';
  try {
    const r = await fetch('/api/play/xsolla/token', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ sku }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.message || `HTTP ${r.status}`);

    if (j.simulated) {
      // KHÔNG mở payment UI: không có token thật. Nói đúng chuyện đã xảy ra.
      alert(`Đơn ${j.order_id} chỉ là MÔ PHỎNG.\n\n${j.message}`);
      return;
    }
    // Mở payment UI Xsolla trong tab mới. Dùng tab mới thay vì iframe để
    // người chơi không mất phiên chơi nếu Xsolla cần chuyển trang ngân hàng
    // (3-D Secure). CSP chỉ cho iframe, không chặn window.open.
    window.open(j.pay_url, '_blank', 'noopener');
  } catch (err) {
    alert(`Không tạo được đơn: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = old;
  }
}

/* ------------------------------- khởi động ----------------------------- */

sdk.wireVisibility();
loadSdkInfo();
loadXsolla();
sdk.init();
if (boot.src) {
  warnIfNotReady();
  frame.src = boot.src;
} else {
  status.textContent = 'Không tìm thấy tệp game.';
}
