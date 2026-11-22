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
frame.src = boot.src || '/assets/games/dino-race.html';

const nonce = (crypto.randomUUID
  ? crypto.randomUUID()
  : `${Date.now()}${Math.random()}`).replace(/-/g, '').slice(0, 32);

let ready = false;

frame.addEventListener('load', () => {
  // `load` bắn cả khi bên trong là trang lỗi. Không khẳng định "thành công".
  status.textContent = 'đã nạp iframe — đang bắt tay…';
  try {
    frame.contentWindow.postMessage({ type: 'bridge:hello', nonce }, '*');
  } catch (err) {
    status.textContent = `không gửi được hello: ${err.message}`;
  }
});

window.addEventListener('message', (ev) => {
  // Điều kiện 1: phải từ khung của TA. Không kiểm `origin` vì khung là origin mờ.
  if (ev.source !== frame.contentWindow) return;
  const d = ev.data;
  if (!d || typeof d !== 'object') return;

  if (d.type === 'race:loaded') {
    status.textContent = 'game đã tải, đang bắt tay…';
    return;
  }
  if (d.type === 'race:ready') {
    if (d.nonce !== nonce) {
      // Nonce lệch ⇒ KHÔNG nhận phiên. Nói ra thay vì im.
      status.textContent = 'bắt tay thất bại: nonce không khớp';
      return;
    }
    ready = true;
    status.textContent = `đã bắt tay · raceId ${d.raceId || '—'}`;
    startPlaying();
    return;
  }
  if (d.type === 'game9k:run-start') startPlaying();
  if (d.type === 'game9k:run-end') {
    // Hết lượt: DỪNG đếm. Người chơi đang đọc kết quả, không đang chơi.
    sdk.stop();
    status.textContent = 'hết lượt — đã dừng tính giờ';
  }
});

/**
 * Bắt đầu tính phút.
 *
 * Chỉ bắt đầu khi ĐÃ bắt tay (hoặc game báo run-start): đếm từ lúc iframe nạp
 * nghiã là cộng cả thời gian màn hình trắng/đang tải — thời gian người chơi
 * không chơi gì.
 */
function startPlaying() {
  sdk.start();
}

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
