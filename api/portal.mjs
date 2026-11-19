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
import { createPortalServer } from '../server.mjs';

/**
 * Cache instance theo tiến trình. Vercel tái dùng container ấm, nên lần gọi
 * thứ hai không phải mở lại DB (mỗi lần mở Postgres ~200–400 ms).
 */
let cached = null;

async function getServer() {
  if (!cached) {
    cached = await createPortalServer({ env: process.env });
    // Không listen: server chỉ dùng để phát sự kiện 'request'.
    // Bắt lỗi khởi tạo để lần gọi sau thử lại thay vì cache một Promise hỏng.
    cached.promise = Promise.resolve(cached);
  }
  return cached.promise;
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
  req.readableEnded = true;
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
  reqWithBody(req, req.body);
  app.server.emit('request', req, res);
}
