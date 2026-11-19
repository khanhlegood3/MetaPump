/* Trình xem tài liệu có cổng passcode + watermark động.
 *
 * Nguyên tắc: KHÔNG BAO GIỜ gửi file gốc trước khi qua cổng. File chỉ được
 * phục vụ qua `/api/doc/file/<view-token>`, và mỗi lượt xem sinh token + mã
 * watermark riêng.
 *
 * Điều phải nói thật: web không chặn được screenshot. Watermark là thứ khiến
 * ảnh chụp vẫn TRUY ĐƯỢC về lượt xem đã phát sinh — không phải khiến nó
 * không tồn tại.
 */
'use strict';

const token = (location.pathname.split('/doc/')[1] || '').split('?')[0];
const $app = document.getElementById('app');
const mine = { passcode: '', view: null, timer: null, seconds: 0 };

const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== null && v !== undefined) n.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid) n.append(kid.nodeType ? kid : document.createTextNode(kid));
  return n;
};

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'content-type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text.slice(0, 200) }; }
  return { ok: res.ok, status: res.status, data };
}

const shell = (...kids) => $app.replaceChildren(
  el('div', { class: 'gate' },
    el('div', { class: 'brand' }, el('span', { class: 'dot' }), 'MetaPump'),
    el('div', { class: 'card' }, ...kids),
  ),
);

/* --------------------------------------------------------------- cổng */

async function boot() {
  const r = await api('/api/doc/' + encodeURIComponent(token));
  if (!r.ok) {
    shell(
      el('h1', { text: 'Không mở được tài liệu' }),
      el('p', { class: 'sub', text: r.data.message || 'Link không hợp lệ hoặc đã bị thu hồi.' }),
      el('p', { class: 'hint', text: 'Nếu anh/chị cho rằng đây là nhầm lẫn, liên hệ người đã gửi link.' }),
    );
    return;
  }
  const info = r.data;
  if (!info.requires.length) return openViewer();   // không bao giờ xảy ra với dossier, để phòng

  const input = el('input', {
    type: 'password', placeholder: 'Nhập mã truy cập', autocomplete: 'current-password',
    'aria-label': 'Mã truy cập',
  });
  const msg = el('div', { class: 'msg' });
  const btn = el('button', { text: 'Mở tài liệu' });

  const submit = async () => {
    const code = input.value;
    if (!code) { msg.className = 'msg bad'; msg.textContent = 'Chưa nhập mã.'; return; }
    btn.disabled = true; btn.textContent = 'Đang kiểm tra…';
    msg.className = 'msg';
    msg.textContent = '';
    const o = await api('/api/doc/' + token + '/open', { method: 'POST', body: { passcode: code } });
    btn.disabled = false; btn.textContent = 'Mở tài liệu';
    if (!o.ok) {
      msg.className = 'msg bad';
      msg.textContent = o.data.message || 'Mã không đúng.';
      input.select();
      return;
    }
    mine.passcode = code;
    renderViewer(o.data);
  };

  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
  btn.addEventListener('click', submit);
  setTimeout(() => input.focus(), 60);

  shell(
    el('div', { class: 'ver', text: info.version }),
    el('h1', { text: info.title }),
    el('p', { class: 'sub', text: info.subtitle }),
    el('div', { class: 'notice', text: info.notice }),
    el('label', { text: 'Mã truy cập' }),
    input,
    btn,
    msg,
    el('p', { class: 'hint',
      text: 'Tài liệu này không có link công khai. Mã do người gửi cung cấp riêng.' }),
  );
}

/* ------------------------------------------------------------- viewer */

function renderViewer(v) {
  mine.view = v;
  document.title = v.title + ' · ' + v.watermark_id;

  const wm = el('div', { class: 'wm' });
  if (v.watermark_enabled) {
    wm.style.backgroundImage = `url("${watermarkSvg(v.watermark_text)}")`;
  }

  const frame = el('iframe', {
    src: v.file_url + '#toolbar=0&navpanes=0&scrollbar=1&view=FitH&zoom=page-width',
    title: v.filename,
  });
  // KHÔNG đặt `sandbox` trên khung này — đây là lỗi đã mắc.
  //
  // `sandbox` đặt cả khung vào một "opaque origin", và trình xem PDF tích hợp
  // của Chrome (PDFium) không chạy được trong opaque origin ⇒ khung hiện đúng
  // dòng chữ hệ thống **"Trang này bị Chrome chặn"**. Đó không phải lỗi máy chủ:
  // tệp PDF vẫn trả 200 `application/pdf` (xem Network), chỉ là khung bị chặn.
  //
  // Bảo vệ tài liệu KHÔNG đến từ `sandbox` — nó đến từ: view token chỉ dùng
  // một lần cho mỗi phiên xem, cổng mã, watermark đè lên từng trang, và
  // `X-Frame-Options: SAMEORIGIN` (site khác không nhúng được). Muốn tắt nút
  // tải thì dùng CSS chặn thanh công cụ của PDFium, không dùng `sandbox`.
  //
  // Đánh đổi phải nói rõ: bỏ `sandbox` thì nút tải của trình xem PDF hoạt động
  // trở lại trên một số trình duyệt. Ta chọn "tài liệu đọc được" hơn "nút tải
  // bị khoá nhưng không ai đọc được". Chặn tải thật sự cần chữ ký số/DRM —
  // ngoài phạm vi, và đã ghi trong docs/portal §8b.

  const bar = el('div', { class: 'vbar' },
    el('div', { class: 'brand', style: 'margin:0' }, el('span', { class: 'dot', style: 'width:7px;height:7px' }), 'MetaPump'),
    el('span', { class: 'name', text: v.title }),
    el('span', { class: 'chip', text: v.page_count + ' trang' }),
    el('span', { class: 'chip lime', text: v.watermark_id }),
    el('span', { style: 'flex:1' }),
    v.download_allowed
      ? el('a', { class: 'chip', href: v.file_url, download: v.filename }, 'Tải xuống')
      : el('span', { class: 'chip bad', text: 'Tải xuống đã tắt' }),
  );

  $app.replaceChildren(el('div', { class: 'viewer' },
    bar,
    el('div', { class: 'vbody' }, frame, v.watermark_enabled ? wm : null,
      el('div', { class: 'wm-tag', text: v.watermark_id })),
  ));

  // Nhịp tim: đếm thời gian đọc thật. Đây là dữ liệu để biết ai đọc bao lâu.
  mine.timer = setInterval(() => {
    mine.seconds += 10;
    fetch('/api/doc/file/' + v.view_token + '/heartbeat', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ seconds: 10 }),
    }).catch(() => {});
  }, 10000);

  // Đóng tab ⇒ kết thúc phiên.
  window.addEventListener('beforeunload', () => {
    if (navigator.sendBeacon) navigator.sendBeacon('/api/doc/file/' + v.view_token + '/close');
  });

  // Chặn chuột phải trên khung xem (giảm tải nhầm; không phải bảo mật).
  document.addEventListener('contextmenu', (e) => {
    if (e.target.closest('.vbody')) e.preventDefault();
  });
}

/**
 * Watermark SVG: lặp toàn trang, mờ, chứa mã phiên + thời điểm.
 * Mã phiên là thứ duy nhất khiến ảnh chụp truy được nguồn.
 */
function watermarkSvg(text) {
  const safe = String(text).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="240">
    <g transform="translate(210,120) rotate(-26)">
      <text x="0" y="0" fill="#1a1a1a" font-size="12" font-family="monospace" text-anchor="middle">MetaPump</text>
      <text x="0" y="17" fill="#1a1a1a" font-size="9.5" font-family="monospace" text-anchor="middle">${safe}</text>
    </g></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

boot();
