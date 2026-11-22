# Tích hợp: nối vào cổng Game9K, và nối TikTok/YouTube thật

**Ngày:** 2026-11-22 · **Trạng thái:** hướng dẫn, chưa thực hiện lần nào

> ⚠️ **Tài liệu này mô tả việc CHƯA LÀM.** Không có bước nào dưới đây đã được chạy thử với
> TikTok hoặc YouTube thật. Đọc như kế hoạch, không phải như hướng dẫn đã kiểm.

---

## 1. Nối TikTok Live thật

### 1.1. Vấn đề license — đọc trước

Thư viện phổ biến nhất (`TikTok-Live-Connector`) là **AGPL-3.0**. Ba lựa chọn, và chỉ một trong
đó an toàn cho gói phát hành:

| Cách | License | Dùng được trong Starter Kit? |
|---|---|---|
| Nhúng `TikTok-Live-Connector` vào gói | AGPL-3.0 | ❌ **Không.** AGPL lây nhiễm toàn bộ phần mềm phục vụ qua network |
| Tự viết client kết nối | Của bạn | ✅ Nhưng phải tự theo dõi thay đổi của TikTok |
| **Host tự chạy connector ở tiến trình riêng**, đẩy sự kiện vào adapter | Của host | ✅ **Khuyến nghị** |

Cách thứ ba: connector là **tiến trình riêng** của host, giao tiếp qua HTTP/WebSocket. Gói Starter
Kit không chứa và không phụ thuộc nó. Trách nhiệm license thuộc host — và được nêu rõ trong
[`README`](../README.md) §3.

### 1.2. Khung tiến trình (host tự viết)

```js
// TIẾN TRÌNH RIÊNG của host — không nằm trong gói Starter Kit.
// Đây là chỗ DUY NHẤT được phép chạm thư viện AGPL, nếu host chọn dùng nó.

import { WebcastPushConnection } from "tiktok-live-connector"; // AGPL — trách nhiệm của host
import { createServer } from "node:http";

const conn = new WebcastPushConnection("@kenh_cua_ban");
await conn.connect();

const clients = new Set();
conn.on("gift", (d) => {
  const ev = { type: "gift", user: d.nickname, giftId: d.giftName, ts: Date.now() };
  for (const c of clients) c.write(JSON.stringify(ev) + "\n");
});
conn.on("chat", (d) => {
  const ev = { type: "chat", user: d.nickname, comment: d.comment, ts: Date.now() };
  for (const c of clients) c.write(JSON.stringify(ev) + "\n");
});

createServer((req, res) => {
  res.writeHead(200, { "content-type": "application/x-ndjson" });
  clients.add(res);
  req.on("close", () => clients.delete(res));
}).listen(8787);
```

### 1.3. Nối vào adapter

```js
import { createTikTokAdapter } from "./src/bridge/adapters.mjs";

const adapter = createTikTokAdapter();
const res = await fetch("http://127.0.0.1:8787");
const reader = res.body.getReader();
const dec = new TextDecoder();
let buf = "";

while (true) {
  const { value, done } = await reader.read();
  if (done) break;
  buf += dec.decode(value, { stream: true });
  let i;
  while ((i = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    if (!line) continue;
    const ev = adapter.ingest(JSON.parse(line));   // → NormalizedEvent | null
    if (ev) ingest(ev);                            // ingest() của game
  }
}
```

### 1.4. Điều chưa kiểm

| | |
|---|---|
| TikTok có chặn IP máy chủ không | **Chưa biết** |
| Connector có sống qua nhiều giờ không | **Chưa biết** — TikTok đổi giao thức không báo trước |
| Có vi phạm Điều khoản TikTok không | **Chưa tư vấn pháp lý** |

> Điều cuối là điều nghiêm trọng nhất. Đọc chat/gift của một phiên live **của người khác** có thể
> vi phạm điều khoản nền tảng. Việc này phải hỏi luật sư **trước** khi thương mại hoá, không phải sau.

---

## 2. Nối YouTube Live thật

Đây là nền tảng **dễ hơn về ổn định** vì có API chính thức, nhưng **khó hơn về vận hành** vì quota.

### 2.1. Quota — con số quyết định

| | |
|---|---|
| Quota mặc định | **10.000 unit/ngày** (chung cho cả project) |
| `liveChatMessages.list` | **5 unit/lần gọi** |
| ⇒ Số lần gọi/ngày | **~2.000** |
| Polling mỗi 5 giây | **17.280 lần/ngày** |

> **Polling 5 giây vượt quota mặc định hơn 8 lần.** Đây là chỗ hầu hết dự án hứa "chạy 24/7 trên
> YouTube" rồi dừng sau vài giờ.

Hai cách xử lý:

1. **Xin tăng quota** qua YouTube API Services audit — cần thời gian, cần mô tả use case.
2. **Dùng `liveChatMessages.streamList`** (long-poll) — ít request hơn nhiều, nhưng phải giữ kết
   nối và xử lý reconnect.

**Chưa kiểm con số nào ở trên với project thật.** Chúng là tài liệu chính thức, nhưng quota có
thể khác theo project.

### 2.2. Nối vào adapter

```js
import { createYouTubeAdapter } from "./src/bridge/adapters.mjs";

const yt = createYouTubeAdapter();
yt.setCoinsPerUsd(100);   // CẤU HÌNH, không hard-code

async function poll(liveChatId, pageToken) {
  const url = new URL("https://www.googleapis.com/youtube/v3/liveChat/messages");
  url.search = new URLSearchParams({
    liveChatId, part: "snippet,authorDetails", maxResults: "200",
    ...(pageToken ? { pageToken } : {}),
  });
  const r = await fetch(url, { headers: { authorization: `Bearer ${TOKEN}` } });
  const j = await r.json();
  for (const item of j.items ?? []) {
    const ev = yt.ingest(item);
    if (ev) ingest(ev);
  }
  // j.pollingIntervalMillis là con số YouTube YÊU CẦU — đừng tự chọn ngắn hơn.
  setTimeout(() => poll(liveChatId, j.nextPageToken), j.pollingIntervalMillis ?? 5000);
}
```

> `pollingIntervalMillis` do YouTube trả về. Tự polling nhanh hơn là tự bỏ quota.

---

## 3. Nối vào cổng Game9K qua `postMessage`

Game đã có sẵn cầu nối. Cổng gửi:

```js
iframe.contentWindow.postMessage({ type: "race:seed", seed: "abc123" }, "*");
iframe.contentWindow.postMessage({ type: "race:start" }, "*");
iframe.contentWindow.postMessage({ type: "tiktok:event", event: normalized }, "*");
iframe.contentWindow.postMessage({ type: "ad:break", kind: "reward" }, "*");
```

Game gửi lại:

```js
{ type: "race:ready", seed: "abc123" }
```

### 3.1. Bảo vệ đã có, và một chỗ còn thiếu

| | |
|---|---|
| ✅ Kiểm `event.source === window.parent` | Đúng, vì iframe có thể chạy origin mờ (`null`) — khi đó `event.origin` vô dụng |
| ✅ Danh sách `BRIDGE_ALLOWED` | Chỉ 4 loại thông điệp được nhận |
| ✅ Cắt `seed` về 64 ký tự | Chặn seed khổng lồ |
| ❌ **Chưa có nonce** | `REQ-M3-001` của repo yêu cầu *"postMessage protocol có nonce"*. Bản mẫu **chưa làm** |

> Thiếu nonce nghĩa là: một script khác trong cùng khung cha có thể gửi `race:start` và game
> không phân biệt được. Với bản mẫu thì chấp nhận được; **trước khi phát hành cho studio thì
> không**. Đây là **Q60**.

---

## 4. Ranh giới pháp lý — đọc trước khi nối

Bản mẫu **chưa** có quà → tiền. Nếu một ngày có, ba điều dưới đây phải giải xong:

| Vấn đề | Vì sao |
|---|---|
| **Quà ảo → giá trị quy đổi** | Ở Việt Nam, đây có thể là **hoạt động kinh doanh có điều kiện**, không phải "tính năng game" |
| **Nhóm dịch vụ G1/G2/G3/G4** | Bản mẫu ghi điểm lên server ⇒ **G2**. Không bao giờ được ghi G4 — xem [`dua-vit-tiktok`](../../docs/12-decisions/2026-11-22-dua-vit-tiktok-va-phan-loai-game.md) §2 |
| **Xác thực số điện thoại** | NĐ 174/2026 bắt buộc với **cả bốn nhóm**. Xem cùng tài liệu §2.2 |

> Không có câu nào ở đây là kết luận pháp lý. Chúng là **câu phải hỏi luật sư**.

---

## 5. Điều chưa kiểm được, nói thẳng

1. **Chưa chạy với TikTok thật** — toàn bộ §1 là kế hoạch.
2. **Chưa chạy với YouTube thật** — adapter viết theo tài liệu API, chưa gọi API lần nào.
3. **Chưa kiểm trong TikTok in-app browser** — chỉ mới tránh `<video>` theo khuyến nghị.
4. **Chưa kiểm trong OBS** — mới giả định nó chạy được vì là canvas thuần.
5. **Chưa nối vào cổng Game9K** — cổng chưa có endpoint nhận telemetry của game mẫu.
