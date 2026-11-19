/**
 * Adapter Vercel — biến portal Node (`http.createServer`) thành một function
 * serverless.
 *
 * VẤN ĐỀ PHẢI GIẢI
 *
 * `portal/server.mjs` dựng một HTTP server và gọi `server.listen(...)`. Vercel
 * không chạy tiến trình thường trực: nó gọi một hàm cho mỗi request. Nên ta
 * KHÔNG listen, mà đưa từng request vào đúng bộ định tuyến đã có.
 *
 * CÁCH LÀM
 *
 * `createPortalServer` trả về `server` (một `http.Server` chưa listen). Node
 * cho phép gọi `server.emit('request', req, res)` trực tiếp — đúng cơ chế mà
 * một socket thật sẽ kích hoạt. Nhờ vậy TOÀN BỘ route, header, CSP, và logic
 * xác thực được dùng lại nguyên vẹn; không có bản sao thứ hai để lệch.
 *
 * GIỚI HẠN PHẢI NÓI RÕ (đã ghi trong docs/portal §12):
 *   • Body của `POST` do Vercel đọc sẵn; ta chuyển thành stream để `readJson`
 *     dùng lại được.
 *   • Rate-limit cổng passcode nằm trong bộ nhớ tiến trình ⇒ mỗi instance có
 *     bộ đếm riêng. Với Vercel, giới hạn thật phải dựa vào bảng trong DB.
 *     Xem `docs/portal` — đây là hạn chế ĐÃ BIẾT, không phải đã sửa.
 *   • Function nguội sau ~vài phút ⇒ không được giữ state nào ngoài DB.
 */
import { Readable } from 'node:stream';
import { createPortalServer } from '../portal/server.mjs';

/**
 * Tiền tố route của Vercel phải bỏ đi trước khi tới bộ định tuyến của portal.
 *
 * LỖI ĐÃ MẮC: `vercel.json` viết `rewrite: /portal → /api/portal` mà không có
 * cú pháp `/api/portal/:path*`, nên Vercel KHÔNG chuyển đường dẫn — function
 * nhận `req.url = '/portal'`. Bộ định tuyến của portal lại không có route
 * `/portal` (nó phục vụ trang chủ ở `/`), nên trả 404. Trang `/doc/…` hiện
 * được chỉ vì tình cờ nó ĐÃ có route `/doc/:token` trùng tên.
 *
 * Bản này: bỏ tiền tố `/api/portal` để function lại nhận đúng đường dẫn gốc
 * và mọi route sẵn có được dùng nguyên vẹn.
 */
function normalizeUrl(raw) {
  if (!raw) return '/';
  const q = raw.indexOf('?');
  const path = q === -1 ? raw : raw.slice(0, q);
  const query = q === -1 ? '' : raw.slice(q);
  const stripped = path.replace(/^\/api\/portal(?=\/|$)/, '');
  return (stripped || '/') + query;
}

/**
 * Cache instance theo tiến trình. Vercel tái dùng container ấm, nên lần gọi
 * thứ hai không phải mở lại DB (mỗi lần mở Postgres ~200–400 ms).
 */
let cached = null;
let inflight = null;

/**
 * Dựng portal một lần cho mỗi tiến trình ấm.
 *
 * BẪY ĐÃ MẮC: bản trước cache `cached.promise = Promise.resolve(cached)` —
 * gán một Promise đã resolve vào chính object đã cache, nên lần gọi thứ hai
 * đọc `cached.promise` của object CŨ. Nếu lần đầu lỗi, mọi request sau vẫn
 * nhận đúng lỗi đó mãi mãi, kể cả khi nguyên nhân đã được sửa.
 *
 * Bản này: chỉ cache khi dựng THÀNH CÔNG. Lỗi thì không cache, lần sau thử lại.
 * `inflight` gộp các request đến cùng lúc để không mở nhiều pool song song.
 */
async function getServer() {
  if (cached) return cached;
  if (!inflight) {
    inflight = (async () => {
      const app = await createPortalServer({ env: process.env });
      cached = app;
      return app;
    })().finally(() => { inflight = null; });
  }
  return inflight;
}

/** Chuyển body đã đọc sẵn của Vercel thành stream để `readBody` dùng lại được. */
function reqWithBody(req, body) {
  const raw = body == null ? Buffer.alloc(0)
    : Buffer.isBuffer(body) ? body
      : typeof body === 'string' ? Buffer.from(body)
        : Buffer.from(JSON.stringify(body));

  const stream = Readable.from([raw]);
  // `readBody` chỉ cần `on('data'|'end'|'error')`; gán thẳng các listener.
  req.on = stream.on.bind(stream);
  req.destroy = stream.destroy.bind(stream);
  // `readableEnded` là getter chỉ-đọc trên Readable — gán thẳng sẽ ném
  // TypeError và biến MỌI request có body thành 500. Không cần đặt: `readBody`
  // lắng nghe sự kiện 'end' của stream mới nên vẫn đọc đủ.
  return req;
}

export default async function handler(req, res) {
  let app;
  try {
    app = await getServer();
  } catch (err) {
    // Lỗi cấu hình (thiếu DATABASE_URL, thiếu `pg`) phải hiện ra rõ ràng —
    // không được trả 500 trống để người vận hành phải đoán.
    console.error('[vercel] không khởi tạo được portal:', err.message);
    res.statusCode = 500;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({
      error: 'bootstrap_failed',
      message: err.message,
      hint: 'Đặt DATABASE_URL (Postgres) trong Environment Variables của project.',
    }));
    return;
  }
  // Vercel đọc body sẵn CHỈ khi request là JSON/form. Với trường hợp còn lại
  // `req.body` là undefined — nếu ta thay stream bằng buffer rỗng, `readJson`
  // đọc được `{}` và mọi POST âm thầm mất dữ liệu. Nên chỉ thay khi có body.
  if (req.body !== undefined && req.body !== null) reqWithBody(req, req.body);

  // Vercel giữ nguyên đường dẫn khi rewrite (xem normalizeUrl).
  req.url = normalizeUrl(req.url);

  try {
    app.server.emit('request', req, res);
  } catch (err) {
    console.error('[vercel] lỗi khi xử lý request:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'internal_error', message: 'Lỗi hệ thống' }));
    }
  }
}
