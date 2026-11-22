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

Game đã có sẵn cầu nối, và cầu nối đó **bắt buộc handshake bằng nonce** (`REQ-M3-001`).

### 3.1. Trình tự bắt buộc

```js
// 1. Cổng sinh nonce ngẫu nhiên ≥ 16 ký tự, giữ kín trong script của cổng.
const nonce = crypto.randomUUID();           // 36 ký tự, đủ ngưỡng

// 2. Gửi hello. Đây là thông điệp DUY NHẤT không cần nonce đi kèm sẵn —
//    vì nonce nằm trong chính nó.
iframe.contentWindow.postMessage({ type: "bridge:hello", nonce }, "*");

// 3. Game khoá phiên và trả lời, kèm raceId hiện tại để cổng kiểm.
//    { type: "race:ready", nonce, raceId: "demo-81" }

// 4. Từ đây mọi lệnh PHẢI kèm đúng nonce đó:
iframe.contentWindow.postMessage({ type: "race:seed",  nonce, seed: "abc123" }, "*");
iframe.contentWindow.postMessage({ type: "race:start", nonce }, "*");
iframe.contentWindow.postMessage({ type: "tiktok:event", nonce, event: normalized }, "*");
iframe.contentWindow.postMessage({ type: "ad:break", nonce, kind: "reward" }, "*");
```

Trước khi handshake, game gửi `{ type: "race:loaded" }`. Thông điệp này **không** kèm
nonce — lúc đó chưa có phiên.

> ⚠️ **Breaking change so với bản #147.** Bản #147 nhận `race:start` không cần nonce.
> Bản hiện tại **từ chối** mọi lệnh không có nonce đúng, và `console.warn` lý do.
> Nếu cổng nào đang gửi lệnh trần, nó sẽ im lặng không chạy — hãy sửa cổng, đừng nới game.

### 3.2. Vì sao game KHÔNG tự sinh nonce

Nếu game sinh nonce trước, kẻ tấn công chỉ cần gửi `bridge:hello` sớm hơn cổng thật là
chiếm phiên — game sẽ khoá vào nonce của kẻ đó. Vì vậy:

- Nonce **do khung cha sinh**. Game chỉ **echo lại**.
- `hello` chỉ được chấp nhận **một lần**. Lần thứ hai bị từ chối (`locked`).
- Game **không** nhận nonce mới sau khi đã khoá phiên. Muốn phiên mới thì phải nạp lại iframe.

### 3.3. Lớp bảo vệ, và giới hạn đã biết

| Lớp | Trạng thái |
|---|---|
| `event.source === window.parent` | ✅ Bắt buộc — chứng minh đến từ khung cha |
| `BRIDGE_ALLOWED` (5 loại) | ✅ Danh sách trắng |
| Nonce ≥ 16, ≤ 128 ký tự | ✅ `REQ-M3-001` |
| Khoá phiên sau `hello` đầu tiên | ✅ Chống chiếm phiên |
| Cắt `seed` về 64 ký tự | ✅ |
| Chặn script **trong cùng trang cha** | ❌ **Không.** Nonce chỉ tách *phiên*, không tách *script*. Script khác chạy trong cùng trang cha vẫn đọc được nonce nếu nó chạy cùng origin. Cách duy nhất để chặn là origin allowlist **ở phía cổng** — game không tự làm được vì iframe có thể có origin `null` |

> Giới hạn cuối bảng là **thật**, không phải lỗi cần sửa. Ghi ra để người tích hợp biết
> mình phải tự bảo vệ trang cha thế nào.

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
