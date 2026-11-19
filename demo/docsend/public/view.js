/* Trình xem tài liệu có cổng truy cập + watermark động. */
'use strict';

const token = location.pathname.split('/v/')[1] || '';
const $app = document.getElementById('app');
const mine = { email: '', passcode: '', view: null, timer: null, seconds: 0, page: 1 };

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
    headers: { 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text }; }
  return { ok: res.ok, status: res.status, data };
}

function card(...kids) {
  $app.replaceChildren(
    el('div', { class: 'gate' },
      el('div', { class: 'logo-big' }, el('span', { class: 'dot' }), 'MetaPump'),
      el('div', { class: 'card pad' }, ...kids),
    ),
  );
}

function errorScreen(message, retry) {
  card(
    el('h1', { text: 'Không mở được tài liệu' }),
    el('div', { class: 'errbox', style: 'margin:12px 0', text: message }),
    el('p', { class: 'hint', text: 'Nếu bạn cho rằng đây là nhầm lẫn, liên hệ người đã gửi link.' }),
    retry ? el('button', { class: 'btn btn-ghost', text: 'Thử lại', onclick: retry }) : null,
  );
}

/* ------------------------------------------------------------------- gate */

async function boot() {
  const r = await api('/api/share/' + encodeURIComponent(token));
  if (!r.ok) return errorScreen(r.data.message || 'Link không hợp lệ.', boot);
  const info = r.data;

  if (!info.requires.length) return openViewer();

  const needs = info.requires[0];
  const title = info.document ? info.document.title : 'Tài liệu được bảo vệ';
  const modeLine = {
    public: 'Ai có link đều xem được. Mọi trang đều in mã phiên của bạn.',
    email: 'Cần email để xem. Bạn sẽ nhận một mã xác thực.',
    private: 'Chỉ email được mời mới xem được.',
  }[info.mode] || '';

  const emailInput = el('input', { class: 'input', type: 'email', placeholder: 'email@congty.com' });
  const passInput = el('input', { class: 'input', type: 'password', placeholder: 'Mã truy cập' });
  const status = el('div', { style: 'margin:10px 0' });
  const verifyBlock = el('div', { style: 'display:none;margin-top:12px' });
  const codeInput = el('input', { class: 'input', placeholder: '123456', inputmode: 'numeric', autocomplete: 'one-time-code' });

  const submit = async () => {
    mine.email = emailInput.value.trim();
    mine.passcode = passInput.value;
    status.className = 'hint';
    status.textContent = 'Đang kiểm tra…';
    const v = await api('/api/share/' + token + '/verify', {
      method: 'POST', body: { email: mine.email, passcode: mine.passcode },
    });
    if (!v.ok) { status.className = 'errbox'; status.textContent = v.data.message || 'Lỗi'; return; }
    if (v.data.ok) return openViewer();
    if (v.data.reason === 'email_unverified') {
      verifyBlock.style.display = '';
      status.className = 'okbox';
      status.textContent = v.data.code_sent
        ? 'Nếu email này có quyền xem, một mã 6 số đã được gửi. (Demo: mã nằm ở /api/_dev/outbox)'
        : 'Không thể xem tài liệu này bằng email đó.';
      return;
    }
    status.className = 'errbox';
    status.textContent = v.data.message || 'Không có quyền xem.';
  };

  verifyBlock.append(
    el('label', { text: 'Mã xác thực (6 số)' }),
    codeInput,
    el('button', {
      class: 'btn btn-primary', style: 'margin-top:8px', text: 'Xác thực và mở',
      onclick: async () => {
        const r = await api('/api/share/' + token + '/verify-code', {
          method: 'POST', body: { email: mine.email, code: codeInput.value.trim() },
        });
        if (!r.ok) { status.className = 'errbox'; status.textContent = r.data.message || 'Mã không đúng.'; return; }
        await openViewer();
      },
    }),
  );

  card(
    el('h1', { text: title }),
    el('p', { class: 'hint', text: modeLine }),
    el('div', { class: 'warnbox', style: 'margin:12px 0', text: info.notice }),
    (info.mode !== 'public' || needs === 'not_invited')
      ? el('div', { class: 'field' }, el('label', { text: 'Email của bạn' }), emailInput)
      : null,
    (needs === 'passcode_required')
      ? el('div', { class: 'field' }, el('label', { text: 'Mã truy cập' }), passInput)
      : null,
    el('button', { class: 'btn btn-primary', text: 'Tiếp tục', onclick: submit }),
    status,
    verifyBlock,
    el('p', { class: 'hint', style: 'margin-top:14px' },
      'Trình duyệt chỉ nhận bản PDF đã gắn mã phiên của bạn; tải xuống và in đã bị tắt. Không có cách chặn screenshot trên web — mã phiên là thứ khiến mọi ảnh chụp vẫn truy được nguồn.',
    ),
  );
}

/* --------------------------------------------------------------- viewer */

async function openViewer() {
  const o = await api('/api/share/' + token + '/open', {
    method: 'POST', body: { email: mine.email, passcode: mine.passcode },
  });
  if (!o.ok) return errorScreen(o.data.message || 'Không mở được tài liệu.', boot);
  const v = o.data;
  mine.view = v;
  document.title = v.filename + ' · ' + v.watermark_id;

  const wm = el('div', { class: 'wm' });
  // Watermark: ảnh SVG data-URI sinh tại chỗ, lặp lại toàn trang.
  if (v.watermark_enabled) {
    wm.style.backgroundImage = `url("${watermarkSvg(v.watermark_text)}")`;
  }

  const frame = el('iframe', {
    src: v.file_url + '#toolbar=0&navpanes=0&scrollbar=1&view=FitH',
    title: v.filename,
    // Không cho tải: sandbox bỏ 'allow-downloads'. Vẫn không chặn được screenshot.
  });
  frame.setAttribute('sandbox', 'allow-same-origin allow-scripts allow-popups');

  // Chặn tải trực tiếp file text/ảnh bằng cách phủ watermark; chặn menu chuột phải trên khung.
  const body = el('div', { class: 'vbody' },
    el('div', { class: 'pdf-wrap' }, frame),
    v.watermark_enabled ? wm : null,
    el('div', { class: 'wm-tag', text: v.watermark_id + (mine.email ? ' · ' + mine.email : '') }),
  );

  const pagesLine = el('span', { class: 'hint', text: `trang ${mine.page} / ${v.page_count}` });
  const bar = el('div', { class: 'vbar' },
    el('div', { class: 'logo' }, el('span', { class: 'dot' }), 'MetaPump'),
    el('span', { class: 'chip brand', text: v.filename }),
    el('span', { class: 'chip', text: v.page_count + ' trang' }),
    pagesLine,
    el('span', { class: 'spacer', style: 'flex:1' }),
    v.download_allowed
      ? el('a', { class: 'btn btn-ghost', href: v.file_url, download: v.filename }, 'Tải xuống')
      : el('span', { class: 'chip bad', text: 'Tải xuống đã tắt' }),
  );

  $app.replaceChildren(el('div', { class: 'viewer' }, bar, body));

  // Heartbeat: đếm thời gian thật sự đọc + trang đang xem. Đây là dữ liệu cho analytics.
  mine.timer = setInterval(async () => {
    mine.seconds += 5;
    await fetch('/api/file/' + v.view_token + '/heartbeat', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ page: mine.page, seconds: 5 }),
    }).catch(() => {});
  }, 5000);

  // Đóng tab ⇒ kết thúc phiên (best-effort; dùng sendBeacon để không bị chặn khi unload).
  window.addEventListener('beforeunload', () => {
    navigator.sendBeacon && navigator.sendBeacon('/api/file/' + v.view_token + '/close');
  });

  // Đổi trang khi người dùng bấm vào khung: đọc hash nếu PDF viewer cập nhật.
  frame.addEventListener('load', () => {
    try {
      const h = frame.contentWindow.location.hash;
      const m = /page=(\d+)/.exec(h || '');
      if (m) mine.page = Number(m[1]);
    } catch { /* cross-origin: bỏ qua */ }
  });
}

function watermarkSvg(text) {
  const safe = String(text).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="200">
    <g transform="translate(170,100) rotate(-28)">
      <text x="0" y="0" fill="#ffffff" font-size="11" font-family="monospace" text-anchor="middle">${safe}</text>
    </g></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

window.addEventListener('beforeprint', () => {
  // Không chặn được print dialog, nhưng CSS @media print đã làm trang in trắng.
  clearInterval(mine.timer);
});

boot();
