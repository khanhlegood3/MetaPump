/* Studio console + hàng đợi duyệt. Không framework, không bundler. */
'use strict';

const qs = new URLSearchParams(location.search);
const state = {
  actor: qs.get('actor') || 'std_' + 'linh-games'.slice(0, 0) || '',
  role: qs.get('role') || 'studio',
  studios: [],
  seed: null,
  selected: null,
};

const $ = (id) => document.getElementById(id);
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

const esc = (s) => String(s ?? '');

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: { 'content-type': 'application/json', 'x-actor': state.actor, 'x-role': state.role },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text }; }
  if (!res.ok) throw Object.assign(new Error(data.message || res.statusText), { status: res.status, data });
  return data;
}

function msg(node, text, kind = 'ok') {
  node.className = kind === 'ok' ? 'okbox' : 'errbox';
  node.textContent = text;
  if (kind === 'ok') setTimeout(() => { node.className = ''; node.textContent = ''; }, 4000);
}

/* ------------------------------------------------------------------ boot */

async function boot() {
  const info = await api('/api/_dev/seed');
  state.studios = info.studios;
  state.seed = info.seed;
  const studio = state.studios[0];
  if (studio && !qs.get('actor')) state.actor = studio.studio_id;
  $('whoami').textContent = `${state.role} · ${state.actor.slice(0, 12)}…`;
  $('studioLine').textContent = studio
    ? `Studio: ${studio.display_name} · game: ${(studio.games || []).map((g) => g.title).join(', ') || '—'}`
    : 'Chưa có studio.';
  renderSeed();
  await refresh();
}

function renderSeed() {
  const box = $('seedLinks');
  box.replaceChildren();
  if (!state.seed) {
    box.append(el('p', { class: 'hint', text: 'DB đã có dữ liệu cũ; chạy lại với DEMO_FRESH=1 để tạo link mẫu.' }));
    return;
  }
  for (const [k, v] of Object.entries(state.seed.links)) {
    if (!v.startsWith('/v/')) continue;
    box.append(el('div', { class: 'kv' },
      el('span', { text: k }),
      el('a', { href: v, target: '_blank', class: 'mono', text: v.slice(0, 18) + '…' }),
    ));
  }
  box.append(el('p', { class: 'hint', text: `Link private chỉ mời sẵn: ${state.seed.links.private_invited_email}` }));
}

/* ---------------------------------------------------------------- listing */

async function refresh() {
  const box = $('docList');
  box.replaceChildren(el('p', { class: 'hint', text: 'Đang tải…' }));
  try {
    const studioId = state.role === 'admin' ? (state.studios[0] || {}).studio_id : state.actor;
    const path = state.role === 'admin' ? '/api/admin/moderation' : `/api/studios/${studioId}/documents`;
    const { items } = await api(path);
    box.replaceChildren();
    if (!items.length) {
      box.append(el('p', { class: 'hint', text: state.role === 'admin' ? 'Không có tài liệu chờ duyệt.' : 'Chưa có tài liệu.' }));
      return;
    }
    for (const d of items) {
      const badge = el('span', { class: 'chip ' + statusClass(d.status), text: d.status });
      box.append(el('div', { class: 'kv', style: 'cursor:pointer', onclick: () => select(d.document_id) },
        el('span', {}, el('b', { text: d.title }), el('div', { class: 'hint', text: `${d.kind} · ${d.current_file ? d.current_file.page_count + ' trang' : 'chưa có file'}` })),
        el('span', { class: 'row', style: 'gap:6px' }, badge),
      ));
    }
  } catch (e) {
    box.replaceChildren(el('div', { class: 'errbox', text: e.message }));
  }
}

const statusClass = (s) => ({
  draft: 'warn', in_review: 'brand', approved: 'ok', live: 'ok', rejected: 'bad',
}[s] || '');

/* ---------------------------------------------------------------- detail */

async function select(id) {
  state.selected = id;
  const card = $('detailCard');
  card.replaceChildren(el('p', { class: 'hint', text: 'Đang tải…' }));
  let doc;
  try { doc = await api(`/api/documents/${id}`); }
  catch (e) { card.replaceChildren(el('div', { class: 'errbox', text: e.message })); return; }

  card.replaceChildren(
    el('h2', { text: doc.title }),
    el('div', { class: 'row', style: 'gap:6px;margin-bottom:10px' },
      el('span', { class: 'chip ' + statusClass(doc.status), text: doc.status }),
      el('span', { class: 'chip', text: doc.kind }),
      doc.reject_reason ? el('span', { class: 'chip bad', text: 'lý do: ' + doc.reject_reason }) : null,
    ),
    el('p', { class: 'hint', text: doc.summary || '(không có tóm tắt)' }),
  );

  if (doc.current_file) {
    card.append(el('div', { style: 'margin:10px 0' },
      el('div', { class: 'kv' }, el('span', { text: 'File' }), el('span', { class: 'mono', text: doc.current_file.filename })),
      el('div', { class: 'kv' }, el('span', { text: 'Số trang' }), el('span', { class: 'mono', text: doc.current_file.page_count })),
      el('div', { class: 'kv' }, el('span', { text: 'SHA-256' }), el('span', { class: 'mono', text: doc.current_file.sha256.slice(0, 16) + '…' })),
    ));
  }

  /* upload */
  const fileInput = el('input', { type: 'file', accept: 'application/pdf', class: 'input' });
  const upMsg = el('div', { style: 'margin-top:8px' });
  card.append(el('div', { style: 'margin-top:12px' },
    el('h3', { text: 'Upload PDF' }),
    fileInput,
    el('button', {
      class: 'btn btn-primary', style: 'margin-top:8px', text: 'Upload',
      onclick: async () => {
        const f = fileInput.files && fileInput.files[0];
        if (!f) return msg(upMsg, 'Chọn một file PDF trước.', 'err');
        if (f.size > 40 * 1024 * 1024) return msg(upMsg, 'File quá 40MB.', 'err');
        const buf = new Uint8Array(await f.arrayBuffer());
        let bin = '';
        for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
        try {
          const r = await api(`/api/documents/${id}/file`, {
            method: 'POST',
            body: { filename_base64: btoa(unescape(encodeURIComponent(f.name))), content_base64: btoa(bin), mime: f.type || 'application/pdf' },
          });
          msg(upMsg, `Đã upload: ${r.filename} · ${r.page_count} trang · v${r.version_no}`);
          await refresh(); await select(id);
        } catch (e) { msg(upMsg, e.message, 'err'); }
      },
    }),
    upMsg,
  ));

  /* lifecycle actions */
  const actions = el('div', { class: 'row', style: 'gap:8px;margin-top:14px' });
  if (doc.status === 'draft' || doc.status === 'rejected') {
    actions.append(el('button', {
      class: 'btn btn-ghost', text: 'Gửi duyệt', disabled: doc.current_file ? null : 'disabled',
      onclick: async () => {
        try { await api(`/api/documents/${id}/submit`, { method: 'POST' }); await refresh(); await select(id); }
        catch (e) { alert(e.message); }
      },
    }));
  }
  if (state.role === 'admin' && doc.status === 'in_review') {
    actions.append(el('button', {
      class: 'btn btn-primary', text: 'Duyệt + publish',
      onclick: async () => {
        try { await api(`/api/documents/${id}/decision`, { method: 'POST', body: { decision: 'approve' } }); await refresh(); await select(id); }
        catch (e) { alert(e.message); }
      },
    }));
    actions.append(el('button', {
      class: 'btn btn-danger', text: 'Từ chối',
      onclick: async () => {
        const reason = prompt('Lý do từ chối (bắt buộc):');
        if (!reason) return;
        try { await api(`/api/documents/${id}/decision`, { method: 'POST', body: { decision: 'reject', reason } }); await refresh(); await select(id); }
        catch (e) { alert(e.message); }
      },
    }));
  }
  if (actions.children.length) card.append(actions);

  if (doc.status === 'live') card.append(linkSection(doc), analyticsSection(doc), killSwitch(doc));
}

/* ------------------------------------------------------------- share links */

function linkSection(doc) {
  const box = el('div', { style: 'margin-top:18px' });
  const out = el('div', { style: 'margin-top:8px' });

  const mode = el('select', {}, ...[
    ['public', 'Công khai — ai có link cũng xem (có watermark)'],
    ['email', 'Cần email — nhập email rồi xác thực mã'],
    ['private', 'Riêng tư — chỉ email được mời'],
  ].map(([v, t]) => el('option', { value: v }, t)));

  const passcode = el('input', { class: 'input', placeholder: 'Passcode (tuỳ chọn)' });
  const invite = el('textarea', { rows: '2', placeholder: 'Email được mời (cách nhau dấu phẩy) — cho chế độ riêng tư' });
  const expiry = el('input', { class: 'input', type: 'number', min: '0', placeholder: 'Hết hạn sau … ngày (trống = không hết hạn)' });
  const maxViews = el('input', { class: 'input', type: 'number', min: '0', placeholder: 'Số lượt xem tối đa (trống = không giới hạn)' });

  const resultBox = el('div', { style: 'margin-top:10px' });

  box.append(
    el('h3', { text: 'Chia sẻ có kiểm soát' }),
    el('div', { class: 'field' }, el('label', { text: 'Chế độ' }), mode),
    el('div', { class: 'field' }, el('label', { text: 'Passcode (áp dụng cho mọi chế độ)' }), passcode),
    el('div', { class: 'field', id: 'inviteField', style: 'display:none' }, el('label', { text: 'Email được mời' }), invite),
    el('div', { class: 'grid g2' },
      el('div', { class: 'field' }, el('label', { text: 'Hết hạn (ngày)' }), expiry),
      el('div', { class: 'field' }, el('label', { text: 'Số lượt xem tối đa' }), maxViews),
    ),
    el('button', {
      class: 'btn btn-primary', text: 'Tạo link',
      onclick: async () => {
        try {
          const r = await api(`/api/documents/${doc.document_id}/links`, {
            method: 'POST',
            body: {
              mode: mode.value,
              passcode: passcode.value || undefined,
              expires_in_days: expiry.value ? Number(expiry.value) : undefined,
              max_views: maxViews.value ? Number(maxViews.value) : undefined,
              invite_emails: invite.value.split(',').map((s) => s.trim()).filter(Boolean),
              watermark_enabled: true,
              download_allowed: false,
            },
          });
          resultBox.replaceChildren(
            el('div', { class: 'okbox' },
              el('div', { text: 'Link chỉ hiện MỘT LẦN. DB chỉ lưu hash của token — mất là tạo lại.' }),
              el('div', { class: 'mono', style: 'margin-top:6px;word-break:break-all', text: location.origin + r.url }),
              el('a', { href: r.url, target: '_blank', class: 'btn btn-ghost', style: 'margin-top:8px;display:inline-flex' }, 'Mở link →'),
            ),
          );
          await select(doc.document_id);
        } catch (e) { resultBox.replaceChildren(el('div', { class: 'errbox', text: e.message })); }
      },
    }),
    resultBox,
  );

  mode.addEventListener('change', () => {
    $('inviteField').style.display = mode.value === 'private' ? '' : 'none';
  });

  /* danh sách link hiện có */
  const list = el('div', { style: 'margin-top:14px' });
  if (doc.links && doc.links.length) {
    const table = el('table', {},
      el('tr', {}, ['Nhãn', 'Chế độ', 'Lượt xem', 'Hết hạn', ''].map((h) => el('th', { text: h }))),
    );
    for (const l of doc.links) {
      table.append(el('tr', {},
        el('td', { class: 'mono', text: l.label || '—' }),
        el('td', { text: l.mode }),
        el('td', { class: 'mono', text: `${l.view_count}${l.max_views ? '/' + l.max_views : ''}` }),
        el('td', { class: 'mono', text: l.expires_at ? l.expires_at.slice(0, 10) : '∞' }),
        el('td', {}, l.revoked_at
          ? el('span', { class: 'chip bad', text: 'đã thu hồi' })
          : el('button', {
            class: 'btn btn-danger', style: 'padding:4px 9px;font-size:12px', text: 'Thu hồi',
            onclick: async () => {
              try { await api(`/api/links/${l.link_id}/revoke`, { method: 'POST' }); await select(doc.document_id); }
              catch (e) { alert(e.message); }
            },
          })),
      ));
    }
    list.append(table);

    const viewers = doc.links.filter((l) => l.mode !== 'public');
    if (viewers.length) {
      list.append(el('p', { class: 'hint', style: 'margin-top:10px' },
        'Danh sách người xem / chặn: mở link rồi vào tab “Người xem” ở trang xem, hoặc gọi API /api/links/:id/viewers.'));
    }
  } else {
    list.append(el('p', { class: 'hint', text: 'Chưa có link nào.' }));
  }
  box.append(list);
  return box;
}

/* --------------------------------------------------------------- analytics */

function analyticsSection(doc) {
  const box = el('div', { style: 'margin-top:18px' }, el('h3', { text: 'Tương tác' }), el('p', { class: 'hint', text: 'Đang tải…' }));
  api(`/api/documents/${doc.document_id}/analytics`).then((a) => {
    const rows = (a.pages || []).map((p) => el('tr', {},
      el('td', { class: 'mono', text: 'tr.' + p.page_no }),
      el('td', { class: 'mono', text: p.visits }),
      el('td', { class: 'mono', text: p.seconds + 's' }),
    ));
    box.replaceChildren(
      el('h3', { text: 'Tương tác' }),
      el('div', { class: 'grid g3', style: 'margin-bottom:10px' },
        el('div', {}, el('div', { class: 'hint', text: 'Lượt xem' }), el('b', { text: String(a.views) })),
        el('div', {}, el('div', { class: 'hint', text: 'Người xem riêng biệt' }), el('b', { text: String(a.unique_viewers) })),
        el('div', {}, el('div', { class: 'hint', text: 'TB mỗi lượt' }), el('b', { text: a.avg_seconds + 's' })),
      ),
      el('table', {},
        el('tr', {}, ['Trang', 'Lượt xem', 'Thời gian'].map((h) => el('th', { text: h }))),
        rows.length ? rows : el('tr', {}, el('td', { colspan: '3', class: 'hint', text: 'Chưa có ai xem.' })),
      ),
      a.by_link && a.by_link.length ? el('table', { style: 'margin-top:10px' },
        el('tr', {}, ['Link', 'Chế độ', 'Lượt xem', 'Người xem'].map((h) => el('th', { text: h }))),
        a.by_link.map((l) => el('tr', {},
          el('td', { class: 'mono', text: l.label || l.link_id.slice(0, 10) }),
          el('td', { text: l.mode }),
          el('td', { class: 'mono', text: l.view_count }),
          el('td', { class: 'mono', text: l.unique_viewers }),
        )),
      ) : null,
    );
  }).catch((e) => box.replaceChildren(el('div', { class: 'errbox', text: e.message })));
  return box;
}

/* ------------------------------------------------------------- kill switch */

function killSwitch(doc) {
  return el('div', { style: 'margin-top:18px' },
    el('h3', { text: 'Khi bị rò rỉ' }),
    el('p', { class: 'hint', text: 'Thu hồi mọi link còn sống ngay lập tức. Sau đó dùng mã watermark in trên trang bị rò để truy ngược người đã mở.' }),
    el('button', {
      class: 'btn btn-danger', text: 'Thu hồi TẤT CẢ link của tài liệu này',
      onclick: async () => {
        if (!confirm('Thu hồi mọi link đang sống? Người đang xem sẽ bị chặn ở lần tải trang tiếp theo.')) return;
        try { const r = await api(`/api/documents/${doc.document_id}/kill-switch`, { method: 'POST' }); alert(`Đã thu hồi ${r.revoked} link.`); await select(doc.document_id); }
        catch (e) { alert(e.message); }
      },
    }),
  );
}

/* ------------------------------------------------------------------ misc */

$('switchRole').addEventListener('click', async () => {
  state.role = state.role === 'admin' ? 'studio' : 'admin';
  const studio = state.studios[0];
  state.actor = state.role === 'admin' ? 'admin' : (studio ? studio.studio_id : '');
  const url = new URL(location.href);
  url.searchParams.set('role', state.role);
  url.searchParams.set('actor', state.actor);
  history.replaceState(null, '', url);
  $('whoami').textContent = `${state.role} · ${state.actor.slice(0, 12)}…`;
  state.selected = null;
  $('detailCard').replaceChildren(el('h2', { text: 'Chi tiết' }), el('p', { class: 'hint', text: 'Chọn một tài liệu bên trái.' }));
  await refresh();
});

$('createDoc').addEventListener('click', async () => {
  const studio = state.studios[0];
  if (!studio) return msg($('createMsg'), 'Chưa có studio.', 'err');
  try {
    const doc = await api(`/api/studios/${studio.studio_id}/documents`, {
      method: 'POST',
      body: { kind: $('newKind').value, title: $('newTitle').value, summary: $('newSummary').value },
    });
    msg($('createMsg'), `Đã tạo: ${doc.title}`);
    $('newTitle').value = '';
    $('newSummary').value = '';
    await refresh();
    await select(doc.document_id);
  } catch (e) { msg($('createMsg'), e.message, 'err'); }
});

boot().catch((e) => {
  document.body.prepend(el('div', { class: 'errbox', style: 'margin:20px', text: 'Không kết nối được server demo: ' + e.message }));
});
