/**
 * GAME9K PLAY SDK — bản chạy trong trang game (`/play/:game` ĐÃ bơm sẵn state,
 * nên SDK KHÔNG mở iframe thứ hai; nó chỉ điều khiển khung đang có).
 *
 * TẠI SAO TÁCH KHỎI app.js: trang chơi là trang riêng. Nếu SDK nằm trong app.js
 * thì mọi lỗi ở đó kéo theo cả portal trắng. Ở đây nó chết một mình.
 *
 * BA LUẬT, KHÔNG ĐƯỢC PHÁ
 * -----------------------
 * 1. FAIL-OPEN. Không có mạng, route lỗi 500, JSON hỏng — game vẫn phải chơi.
 *    Không có `await` nào chặn việc vẽ khung hình. Mọi lời gọi máy chủ đều
 *    `.catch(() => {})` và đếm số lần hỏng để hiển thị trung thực.
 *
 * 2. KHÔNG TIN ĐỒNG HỒ CỦA MÁY CHỦ để hiển thị: hiển thị số phút máy chủ trả về,
 *    nhưng con số "đang chơi" trên màn hình do client đếm để người chơi thấy
 *    phản hồi tức thì. Hai con số khác nhau là chuyện bình thường — và giao diện
 *    phải nói rõ con số nào là "đã ghi nhận".
 *
 * 3. KHÔNG GỬI GÌ KHI TAB ẨN. `document.hidden` ⇒ `stop()` ngay. Đây là
 *    REQ-M3-006 và cũng là điều kiện để "phút đã xác thực" có nghĩa.
 */

const FLUSH_MS = 5000;

/** Số ngẫu nhiên đủ dài cho sessionId/anonId; không cần crypto mạnh. */
function randomId(prefix) {
  const bytes = new Uint8Array(12);
  (globalThis.crypto || {}).getRandomValues?.(bytes);
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}${hex || Math.random().toString(36).slice(2, 14)}`;
}

function readBoot() {
  const el = document.getElementById('play-boot');
  if (!el) return null;
  try { return JSON.parse(el.textContent || '{}'); } catch { return null; }
}

const boot = readBoot();

/**
 * Trạng thái công khai. Mọi trường ở đây đều được hiển thị hoặc dùng để quyết
 * định; không giữ state ẩn nào khác.
 */
export const state = {
  gameId: boot?.gameId || null,
  sessionId: null,
  verified: false,
  /** ms HOẠT ĐỘNG kể từ lần gửi trước. Gửi xong thì về 0. */
  pendingMs: 0,
  lastTick: 0,
  running: false,
  /** Số phút MÁY CHỦ đã xác nhận. Nguồn sự thật. */
  minutes: 0,
  xp: 0,
  frame: 1,
  capped: false,
  capReason: null,
  failures: 0,
  /** true khi máy chủ không nhận được gì — UI phải nói, không được giả vờ. */
  offline: false,
  sdkReady: false,
};

const listeners = new Set();
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() { for (const fn of listeners) { try { fn(state); } catch { /* một listener hỏng không được chặn cả UI */ } } }

async function postJson(url, body) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || `HTTP ${r.status}`);
  return j;
}

/* ------------------------------- vòng đời ------------------------------- */

/**
 * Mở phiên. KHÔNG ném: nếu lỗi, SDK vẫn "chạy" nhưng `offline = true` và UI
 * nói "chưa ghi nhận được phút chơi". Game vẫn chơi được — đó là fail-open.
 */
export async function init() {
  if (!state.gameId) return state;
  state.sessionId = randomId('ps_');
  try {
    const r = await postJson('/api/play/session', {
      sessionId: state.sessionId,
      gameId: state.gameId,
      anonId: randomId('an_'),
    });
    state.verified = !!r.verified;
    state.sdkReady = true;
    state.offline = false;
    state.capReason = r.why || null;
  } catch (err) {
    state.sdkReady = false;
    state.offline = true;
    state.failures += 1;
    console.warn('[play-sdk] không mở được phiên, vẫn chơi bình thường:', err.message);
  }
  // Nạp tổng phút đã có để người chơi thấy tiến độ ngay, không phải chơi 1 phút
  // mới thấy số.
  try {
    const me = await fetch('/api/play/me', { credentials: 'same-origin' });
    const j = await me.json();
    if (me.ok) {
      state.minutes = Number(j.total_minutes || 0);
      state.xp = Number(j.xp || 0);
      state.frame = Number(j.frame || 1);
      state.verified = !!j.verified;
      if (!j.verified && j.why) state.capReason = j.why;
    }
  } catch { /* không có tổng thì thôi — không chặn gì */ }
  emit();
  return state;
}

/** Mốc thời gian của nhịp tim. `performance.now()` để không lệch khi đồng hồ hệ thống đổi. */
let timer = null;

export function start() {
  if (state.running) return;              // gọi hai lần liên tiếp KHÔNG đặt lại mốc
  state.running = true;
  state.lastTick = performance.now();
  if (!timer) timer = setInterval(() => { flush(); }, FLUSH_MS);
  emit();
}

export function stop() {
  if (!state.running) return;
  // Ghi phần cuối của lượt TRƯỚC khi thôi chạy: nếu bỏ qua, mỗi lượt chơi mất
  // tới 5 giây cuối — và với game nhiều lượt ngắn, đó là phần lớn thời gian.
  tick();
  state.running = false;
  flush();
  emit();
}

/** Cộng thời gian đã trôi vào `pendingMs`. Không gửi gì. */
function tick() {
  if (!state.running) return;
  const now = performance.now();
  const dt = now - state.lastTick;
  state.lastTick = now;
  // Chặn dt vô lý: máy bị sleep rồi thức dậy cho dt hàng giờ. Nếu tin nó, một
  // lần gập máy là người chơi được cộng hàng trăm phút "chơi".
  if (dt > 0 && dt < 60000) state.pendingMs += dt;
}

/** Gửi phần đang giữ lên máy chủ. Không ném bao giờ. */
export async function flush() {
  if (!state.sessionId) return;
  tick();
  const delta = Math.floor(state.pendingMs);
  if (delta < 1000) return;               // dưới 1 s thì gộp vào lần sau
  state.pendingMs -= delta;
  try {
    const r = await postJson('/api/play/heartbeat', { sessionId: state.sessionId, deltaMs: delta });
    state.failures = 0;
    state.offline = false;
    if (Number.isFinite(Number(r.minutes))) {
      // Máy chủ trả số phút CỘNG THÊM trong nhịp này; tổng đã có sẵn trong
      // `total_minutes`. Dùng tổng của máy chủ, không tự cộng dồn ở client.
      state.minutes = Number(r.total_minutes ?? state.minutes);
      state.xp = Number(r.xp ?? state.xp);
      state.frame = Number(r.frame ?? state.frame);
    }
    state.capped = !!r.capped;
    state.capReason = r.reason || null;
  } catch (err) {
    // ĐẨY THỜI GIAN TRỞ LẠI pending: mất mạng không được biến thành mất phút.
    // Trần: giữ tối đa 2 phút để một lần offline dài không dồn thành một cú
    // gửi khổng lồ mà máy chủ sẽ cắt (và người chơi mất phút oan).
    state.pendingMs = Math.min(state.pendingMs + delta, 120000);
    state.failures += 1;
    state.offline = state.failures >= 3;
    if (state.failures === 1) console.warn('[play-sdk] nhịp tim lỗi:', err.message);
  }
  emit();
}

/** Đóng phiên khi rời trang. `keepalive` vì trang có thể đang bị huỷ. */
export function close() {
  if (!state.sessionId) return;
  try {
    fetch('/api/play/close', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
      keepalive: true,
      body: JSON.stringify({ sessionId: state.sessionId }),
    }).catch(() => {});
  } catch { /* trang đang đóng — không còn gì để làm */ }
}

/* --------------------- tự nối với vòng đời trang ------------------------ */

export function wireVisibility() {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    // KHÔNG tự `start()` khi tab hiện lại: người chơi có thể đã bỏ đi. Trang
    // gọi start() khi họ bấm nút chơi.
  });
  window.addEventListener('pagehide', close);
}
