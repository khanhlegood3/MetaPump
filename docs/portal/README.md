# Portal đóng góp mở + Playground

Cửa vào cho người đóng góp bên ngoài Game9K: nộp việc, nhận việc, tạo nhánh, và theo dõi tiến độ **mà không cần đọc mã nguồn**.

- Mã nguồn: [`portal/`](../../portal/)
- Chạy: `node portal/server.mjs` → `http://localhost:8890`
- Test: `node --test "portal/test/*.test.mjs"` → **168 test**
- Kiểm giao diện thật: `node scripts/check_portal_ui.mjs` → **39 kiểm tra**
- Kiểm khớp tài liệu: `python3 scripts/check_portal_gates.py`
- **Bảng việc** `/tasks`: xem [§13](#13-bảng-việc-tasks--lớp-đọc-không-phải-app-thứ-hai) · [`ADR-0044`](../08-adr/ADR-0044-bang-viec-doc-tu-repo.md)

> **Đây là công cụ phát triển, không phải sản phẩm.** User đã chốt: Game9K **không tự làm game**. Playground chỉ để đo tiến độ bằng thứ bấm được, và nó nằm tách khỏi phạm vi sản phẩm (M0–M11). Game duy nhất chơi được là Neon Drift — dùng làm mẫu tích hợp SDK.

---

## 1. Vì sao có portal này

Framework AI-Agile ở [docs/00-framework](../00-framework/ai-agile-adoption.md) định nghĩa 6 cổng P01→P06 với checklist có người chịu trách nhiệm. Vấn đề: checklist đó nằm trong một tệp Markdown. Ba hệ quả:

| Vấn đề | Portal giải quyết thế nào |
|---|---|
| Không ai biết cổng nào đang chặn, vì sao | Dashboard đọc thẳng từ checklist; mỗi mục đỏ là một câu "vì sao chưa xong" |
| Nhà đầu tư / business user không đọc được tiến độ | Màn hình tổng quan + thanh tiến độ, không cần đọc code |
| "Đã duyệt" là một câu nói, không phải bằng chứng | Ký cổng chỉ được khi 100% mục đạt; ghi tên + thời điểm |

Portal **không** thay GitHub. Nguyên tắc 04 của framework: GitHub là nguồn duy nhất. Portal là lớp đọc + điều phối; mọi issue, nhánh, PR nó tạo ra đều là artifact thật trên GitHub.

---

## 2. Phân quyền: 5 vai trò, và một ràng buộc nằm ngoài vai trò

| Vai trò | Là ai | Làm được | Không làm được |
|---|---|---|---|
| `po` — Project Owner | Người quyết cuối (user) | Tất cả, gồm ký cổng và merge | Tự duyệt PR của mình; merge khi CI đỏ; ký cổng thiếu mục |
| `maintainer` | Người duyệt kỹ thuật | Duyệt PR của người khác, đánh dấu checklist | Merge, ký cổng |
| `dev` | Lập trình viên | Tạo issue, tạo nhánh, mở PR | Duyệt, merge, ký cổng |
| `ai_agent` — AI Agent Dev | Claude Code, agent khác | Như `dev`, và **phải** khai prompt + mức tin cậy | **Duyệt, merge, ký cổng, đóng issue — bất kể vai trò** |
| `business` | Business analyst, đối tác | Đọc, theo dõi checklist, bình luận | Tạo issue, tạo nhánh, mọi thao tác ghi |

**Điểm quan trọng nhất:** quyền thực tế = giao của **vai trò** và **bản chất chủ thể**. Một AI được cấp vai trò `maintainer` vẫn bị chặn ở tầng hàm, và lý do từ chối là `ai_cannot_review` — chỉ đúng chỗ chặn, không phải `role_denied`.

Kiểm chứng: `portal/test/policy.test.mjs` (54 test) và `portal/test/server.test.mjs` — có một thành viên `AI Reviewer` mang vai trò `maintainer`, `kind: 'ai'`, để chứng minh luật này là thật chứ không phải ẩn nút.

### Ba luật không thể lách

| Luật | Kiểm ở đâu | Test |
|---|---|---|
| AI không merge / ký cổng / đóng issue | `can()` kiểm **trước** khi kiểm vai trò | `ai_cannot_*` |
| Owner là tác giả ⇒ cần người khác duyệt trước khi merge | `pr.merge` + `reviewed_by_other` | `po_self_merge_needs_review` |
| Cổng chỉ ký khi 100% mục đạt | `gate.sign` + `checklist_incomplete` | `checklist_incomplete` |

---

## 3. Vòng làm việc của một người đóng góp

```
Báo việc  →  Portal sinh mã (MP-xxxx)
          →  Portal sinh gói bàn giao: tên nhánh + commit message + lệnh gh
          →  Dev/AI tạo nhánh (thật hoặc mô phỏng)
          →  Code, commit, push
          →  Mở PR (draft) — AI tạo PR thì phải ghi prompt_ref
          →  Maintainer duyệt
          →  PO merge TRÊN GITHUB (portal không merge)
          →  PO đóng issue trong portal
```

Vòng này đã có từ trước và **không đổi**. Điểm cần nói rõ vì đã có hai repo ngoài đề xuất
thay nó bằng vòng của họ (`fx-dev-cycle`: tự tạo issue → tự tạo nhánh → PR): repo này
**không** cần thêm vòng làm việc thứ hai. Điều đáng thiếu nằm ở chỗ khác — **quyết định**
không có cổng kiểm nội dung, xem
[`ADR-0045`](../08-adr/ADR-0045-ba-cong-adr.md): phương án bị loại, cái giá phải trả, ngôn
ngữ quy phạm, và chặn trùng số ADR.

### Gói bàn giao

Portal sinh sẵn, dev bấm copy rồi chạy:

```bash
git switch -c feat/mp-1004-watermark-dong-theo-phien-xem
git add -A && git commit -m 'feat(m11): Watermark động theo phiên xem' -m 'Refs: MP-1004'
git push -u origin feat/mp-1004-watermark-dong-theo-phien-xem
gh pr create --repo khanhlegood3/MetaPump --base main --head feat/mp-1004-... --body-file /tmp/pr-mp-1004.md
```

Quy ước tên nhánh: `<type>/<mã-issue-thường>-<slug>`. Issue do AI làm dùng tiền tố `ai/` để người duyệt thấy ngay. **Server kiểm lại** rằng tên nhánh chứa mã issue trước khi tạo — không thể sinh nhánh lạc.

Slug cắt theo **ranh giới từ** (không cắt giữa từ), bỏ dấu tiếng Việt đúng (`Đặng` → `Dang`, không phải `dang`).

### Definition of Ready — kiểm bằng máy, không bằng cảm giác

Trước khi tạo nhánh, server bắt buộc issue phải có: mã, tiêu đề ≥ 8 ký tự, `gate`, `module`, tiêu chí nghiệm thu, và (nếu AI tạo) `prompt_ref`. Thiếu ⇒ HTTP 409 kèm danh sách thiếu.

---

## 4. Kết nối GitHub: mô phỏng mặc định, thật khi bật rõ ràng

| Biến môi trường | Kết quả |
|---|---|
| *(không có gì)* | **Mô phỏng.** API trả cùng hình dạng dữ liệu, DB ghi lại, UI không đổi |
| `GITHUB_TOKEN=...` (chỉ có token) | **Vẫn mô phỏng.** |
| `GITHUB_TOKEN=...` + `PORTAL_GITHUB=live` | Gọi GitHub thật: tạo nhánh, mở PR **draft** |

Đây là quyết định có chủ ý: một biến môi trường tình cờ có token **không đủ** để cấp quyền ghi ra ngoài. Phải bật bằng một cờ riêng. Quên ⇒ không có gì bị ghi nhầm.

- Token **chỉ** đọc từ `process.env`, **không** nhận từ request, **không** trả về client, **không** ghi DB.
- Portal **không có** ô nhập token. Không có route nào merge PR.
- PR luôn tạo ở dạng `draft: true`.

Kiểm chứng: `portal/test/github.test.mjs` (18 test) dùng `fetchImpl` giả — **không test nào chạm mạng**.

---

## 5. Cổng chất lượng: bản sao cơ học của tài liệu

`portal/lib/gates.mjs` chứa đúng 25 mục của [docs/00-framework §4](../00-framework/ai-agile-adoption.md), nguyên văn.

`scripts/check_portal_gates.py` đọc **cả hai bên** và fail nếu lệch một chữ, sai số mục, sai owner, hay sai SLA. Đây là cách duy nhất để "hiến pháp" không bị sản phẩm bỏ lại phía sau.

| Cổng | Tên | Người chịu (theo tài liệu) | Số mục |
|---|---|---|---:|
| P01 | Requirement sign-off | Product Owner | 5 |
| P02 | UX sign-off | PO + Lead Designer | 5 |
| P03 | API + Data model sign-off | Tech Lead + Architect | 5 |
| P04 | Backend PR approval | Dev Lead | 4 |
| P05 | Architecture review board | Principal Architect + Security Lead | 3 |
| P06 | Go-live approval | Release Manager + PO | 3 |

Ba trạng thái mỗi mục — phân biệt được **"chưa chạy"** và **"chạy và hỏng"**:

| Trạng thái | Nghĩa | Màu |
|---|---|---|
| `pass: true` | Có bằng chứng chạy được | xanh |
| `pass: false` | Chạy và hỏng | đỏ |
| `pass: null` | **Chưa ai chạy** | viền đứt |

Mục `null` **không** được tính là đạt. Đây là chỗ dễ tự lừa nhất.

---

## 6. Playground

6 game lấy từ [game9k.vercel.app](https://game9k.vercel.app/). Chỉ **Neon Drift** (Linh Games, v1.5.0) có engine thật; 5 game còn lại là khung, hiện rõ nhãn "khung".

| Thành phần | Tệp | Vì sao tách |
|---|---|---|
| Engine (luật chơi) | `public/games/neon-drift.mjs` | Thuần, không DOM ⇒ `node --test` chạy được 24 test |
| Renderer (canvas) | `public/games/neon-drift.render.mjs` | Cần canvas ⇒ chỉ chạy trong trình duyệt |
| SDK | xem §6.2 | Để studio khác thêm game |

Engine có: 5 làn, tốc độ tăng có trần, 3 mạng, combo ×1–×5, shard, PRNG có hạt giống (tất định), `dt` bị kẹp để tab chuyển nền không nhảy cóc, vật thể ra khỏi màn hình bị dọn.

### 6.1 Vì sao tách engine khỏi renderer

Nếu viết chung, cách duy nhất để kiểm "game có chạy thật không" là mở trình duyệt và nhìn. Tách ra thì `node --test` khẳng định được: va chạm trừ đúng 1 mạng, hết mạng thì dừng, cùng seed cho cùng kết quả, điểm không âm.

Test UI (`scripts/check_portal_ui.mjs`) chỉ kiểm phần renderer không nổ và HUD cập nhật — nó không thể kiểm "chơi có vui".

### 6.2 Hợp đồng SDK cho studio khác

Một game mới cần đúng ba thứ:

```js
// 1. engine: hàm thuần, không DOM
export function createGame({ seed }) {
  return { state, start, step, steer, drainEvents };
}
// state.phase ∈ 'ready' | 'playing' | 'dead'
// step(dt) tính bằng giây
// drainEvents() trả VÀ xoá mảng sự kiện

// 2. renderer: nhận canvas, không tự quyết luật
export function mount({ canvas, game, onEvent, onFrame }) {
  return { start, stop, destroy };
}

// 3. đăng ký trong portal/public/app.js → GAMES[]
```

Sự kiện chuẩn: `run.start`, `steer`, `crash`, `shard`, `pass`, `combo.reset`, `run.end`. `run.end` mang `{score, shards, distance}` — đó là thứ portal ghi vào tiến độ.

### 6.2b Ranh giới giữa portal và game (ADR-0034)

Mỗi game có một **hồ sơ sandbox** trong `GAME_CATALOG`:

```js
{ id: 'neon_drift', …, sandbox: ['scripts', 'autoplay'] }
```

- Danh sách **đóng**: `scripts`, `autoplay`, `fullscreen`, `pointer_lock`, `storage`.
  Không khai báo ⇒ chỉ `scripts`. Gõ sai tên ⇒ 500 kèm lý do, **không** lặng lẽ
  hạ xuống "không có quyền".
- `sandbox=` và `allow=` của iframe, cùng header `Permissions-Policy`, đều sinh từ
  **cùng một** hồ sơ ⇒ không thể lệch nhau.
- **Không bao giờ** cấp `allow-same-origin`: cấp nó cùng `allow-scripts` là game
  đọc được cookie của portal. Khung game vì thế là origin mờ.
- Header khoá **tường minh** camera, micro, vị trí, clipboard, `payment`, usb,
  serial, bluetooth, midi, hid, display-capture, screen-wake-lock, idle-detection
  — trước bản này máy chủ **không gửi header nào**, tức là game nhận mặc định của
  trình duyệt.

Thêm quyền cho một game = **một dòng** trong `GAME_CATALOG`, và đó là dòng phải
đọc kỹ khi review. Trước đây không có dòng nào để đọc.

### 6.3 Trang chơi riêng + Play SDK (ADR-0033)

Từ 2026-11-18, mỗi game có engine còn có **trang chơi riêng**: `/play/:id`.
Đây là mô hình cổng game (Poki), không phải tab Playground.

| | Tab Playground (`/portal`) | Trang chơi (`/play/:id`) |
|---|---|---|
| Việc của nó | xem danh mục, tiến độ, bàn giao | dựng khung game + đếm phút chơi |
| SDK | không | **có** (`/assets/play-sdk.js`) |
| CSP cần thêm | origin game ngoài | origin game ngoài **và** `secure.xsolla.com` |
| Lỗi ở đây ảnh hưởng | cả portal | chỉ trang này |

**Play SDK giống TÊN Poki, không phải SDK Poki.** Năm hàm trùng tên
(`gameLoadingFinished`, `gameplayStart`, `gameplayStop`, `commercialBreak`,
`rewardedBreak`) để studio port game không phải viết lại. Nhưng:

- **không có quảng cáo nào** (ad mediation REQ-M3-004 chưa làm);
- **chưa qua Poki Inspector**;
- **không có `measure()`**.

`GET /api/play/sdk` trả mảng `not_claimed` và UI in ra. Đừng bỏ câu đó đi cho gọn.

> **Mọi tệp tĩnh phải nằm dưới `/assets/`.** Trên Vercel chỉ `/assets/:path*` được
> rewrite vào function; một tệp ở `/play.js` trả 404 và trang trắng câm dù local
> vẫn 200 (local và production phục vụ tệp tĩnh bằng hai cơ chế khác nhau).
> Có ba test giữ điều này — xem ADR-0033 §5.0.

**Phút chơi do MÁY CHỦ đếm.** Client gửi delta 5 giây; máy chủ cắt `deltaMs` ≤ 600 000,
bỏ delta âm, và áp trần 240 phút/ngày. Ba hàng rào, mỗi cái chặn một kịch bản khác nhau —
xem ADR-0033 §3. SDK **fail-open**: máy chủ chết thì game vẫn chơi, và thời gian chưa gửi
được giữ lại.

**Xsolla Pay Station chỉ ở sandbox.** Ba tầng từ chối `XSOLLA_ENV=live`, vì REQ-M5-009
(Must) cấm fiat ở giai đoạn 1. Không có biến môi trường nào một mình bật được. Đảo lập
trường đó phải là **một ADR** — xem ADR-0033 §7.

Bốn biến môi trường, tất cả đều là **sandbox credential của Xsolla**:

```
XSOLLA_ENV=sandbox                 # giá trị khác ⇒ 403 fiat_blocked
XSOLLA_MERCHANT_ID=…               # thiếu ⇒ route trả simulated:true, KHÔNG gọi Xsolla
XSOLLA_API_KEY=…                   # chỉ dùng ở server; không route nào trả ra ngoài
XSOLLA_PROJECT_SECRET=…            # thiếu ⇒ webhook trả 501 (không kiểm được thì không nhận)
```

---

## 7. Chạy & kiểm

```bash
# chạy (mặc định cổng 8890, DB ở portal/data/portal.db)
node portal/server.mjs

# dữ liệu sạch
PORTAL_FRESH=1 node portal/server.mjs

# toàn bộ test lõi
node --test "portal/test/*.test.mjs"

# kiểm giao diện thật bằng jsdom (cần: npm i --no-save jsdom)
node scripts/check_portal_ui.mjs

# kiểm checklist khớp tài liệu
python3 scripts/check_portal_gates.py

# bật GitHub thật
GITHUB_TOKEN=... PORTAL_GITHUB=live node portal/server.mjs
```

| Bộ kiểm | Số lượng | Kiểm cái gì |
|---|---:|---|
| `portal/test/policy.test.mjs` | 54 | Quyền: từng vai trò, từng luật chặn |
| `portal/test/handoff.test.mjs` | 30 | Tên nhánh, commit, PR body, lệnh `gh`, DoR |
| `portal/test/github.test.mjs` | 18 | Adapter, mô phỏng vs thật, token không rò |
| `portal/test/store.test.mjs` | 26 | Bất biến dữ liệu, token chỉ lưu hash, FK |
| `portal/test/server.test.mjs` | 46 | HTTP thật: mọi đường từ chối + đường thành công |
| `portal/test/game.test.mjs` | 24 | Luật chơi, tất định, không rò rỉ |
| `portal/test/dossier.test.mjs` | 35 | Cổng passcode, watermark truy ngược, thu hồi, trần heartbeat |
| `portal/test/oauth.test.mjs` | 30 | state/CSRF, kiểm org, không tự cấp `po`, luồng HTTP thật |
| `scripts/check_portal_ui.mjs` | 45 | Bấm từng nút trên DOM thật |
| `scripts/check_dossier_ui.mjs` | 21 | Cổng → trình xem trên DOM thật: file không lộ trước khi nhập mã |
| `scripts/check_portal_gates.py` | 25 mục | Checklist ↔ tài liệu |

---

## 8. Giới hạn đã biết

Ghi rõ để không ai tưởng portal đã production-ready:

| Giới hạn | Hệ quả | Đường sửa |
|---|---|---|
| Đăng nhập demo vẫn bật khi **chưa** cấu hình OAuth | Ai vào được URL cũng chọn được vai trò `po` | Đặt `GITHUB_OAUTH_CLIENT_ID` + `GITHUB_OAUTH_CLIENT_SECRET` + `PORTAL_OAUTH_ORG`; khi đủ ba biến, `/api/login` tự trả `403 demo_login_disabled` |
| `state` OAuth lưu trong bộ nhớ tiến trình | Nhiều instance thì callback có thể rơi vào máy khác | Redis, hoặc giữ 1 instance |
| Portal không merge PR | Người vẫn phải bấm merge trên GitHub | Cố ý — xem ADR-0019 §5 |
| DB là SQLite một tệp | Không chạy nhiều instance | Postgres, hoặc giữ 1 instance |
| Playground không ghi telemetry lên server | Phiên chơi chỉ nằm trong bộ nhớ trình duyệt | Thêm endpoint + bảng `play_sessions` |
| 5 game còn lại chỉ là khung | Không chơi được | Việc mới, cần ID riêng |
| Không có thông báo email/Slack | Người dùng phải tự mở portal xem | Việc mới |
| Dossier không thu email người xem | Mã truy cập dùng chung: một người lộ mã là cả nhóm vào được | Thu email từng người (demo M11 đã làm) — đổi lại thêm một bước cho người xem |
| Watermark là lớp phủ, không burn vào PDF | Người rành kỹ thuật gỡ lớp phủ rồi chụp | Chấp nhận: mục tiêu là *truy được nguồn*, không phải chặn tuyệt đối |

---

## 8a. Triển khai production (Vercel + Postgres)

Portal KHÔNG chạy được trên Vercel với SQLite: Vercel không có ổ đĩa bền (chỉ `/tmp`
của từng instance, mất khi function nguội). Vì vậy tầng lưu trữ đã đổi sang Postgres.

| Hạng mục | Cách làm |
|---|---|
| Backend | `portal/lib/sql.mjs` — một giao diện, hai backend: Postgres (`pg`) cho production, SQLite cho dev local |
| Test | Chạy trên **Postgres 18 thật** (PGlite/WASM), không phải SQLite. Test trên engine khác production là test không kiểm tra đúng thứ sẽ hỏng |
| Serverless | `api/portal.mjs` — dùng `server.emit('request', …)`, không `listen`; toàn bộ route/CSP/xác thực dùng lại nguyên vẹn |
| Thiếu `DATABASE_URL` trên Vercel | **Ném lỗi ngay khi khởi động.** Rơi âm thầm về SQLite trong `/tmp` nghĩa là hệ thống trông như chạy được nhưng mất dữ liệu sau vài phút |
| Vercel project | Monorepo: `outputDirectory: prototype` giữ nguyên 6 game ở `/`; portal ở `/portal`; `/doc/*`, `/api/*`, `/auth/*`, `/assets/dossier.*` → function |

### Biến môi trường production

| Biến | Bắt buộc | Ý nghĩa |
|---|---|---|
| `DATABASE_URL` | ✅ | Chuỗi kết nối Postgres (Supabase pooler, cổng 6543) |
| `PASSCODE_PDF` | ✅ | Mã truy cập tài liệu. **Ưu tiên cao nhất** — tên biến đang dùng trên Vercel |
| `PORTAL_DOSSIER_PASSCODE` | — | Tên cũ, vẫn được đọc (sau `PASSCODE_PDF`) để không phá cấu hình đang chạy |
| `GOOGLE_CLIENT_ID` | ⬜ | Client ID của Google Cloud (OAuth 2.0 Client, loại Web) |
| `GOOGLE_CLIENT_SECRET` | ⬜ | Client secret tương ứng |
| `PORTAL_BASE_URL` | ✅ | `https://game9k.vercel.app` — để dựng `redirect_uri` |
| `PORTAL_OWNER_EMAILS` | ✅ | Email nhận diện PO. **Chỉ để hiển thị** — không tự cấp quyền |
| `PORTAL_DOSSIER_SEED` | — | `1` để tạo link tài liệu khi DB còn trống |
| `PORTAL_DOSSIER_TOKEN` | cùng `SEED` | Token **cố định** của link nhà đầu tư |
| `GITHUB_OAUTH_CLIENT_ID` / `_SECRET` / `PORTAL_OAUTH_ORG` | — | Bật đăng nhập GitHub (xem §8c) |

### Vì sao cần `PORTAL_DOSSIER_TOKEN`

Trên serverless, function khởi động lại liên tục và DB chỉ lưu `sha256(token)` —
**không có cách nào đọc lại token đã sinh**. Một link sinh ngẫu nhiên lúc cold start
là link không ai biết, nên cũng không gửi cho nhà đầu tư được. Đặt token cố định
trong env thì link **ổn định qua mọi lần deploy**, và token vẫn không nằm trong DB.

### Bốn lỗi riêng của môi trường Vercel (đã sửa, có test giữ)

Đây là những thứ **không lộ khi chạy local**, vì local không đi qua `vercel.json`
và không bị tầng biên chèn header. Mỗi lỗi có một test trong
`portal/test/adapter.test.mjs` và test đã được chứng minh đỏ khi hoàn nguyên bản sửa.

| Triệu chứng trên production | Nguyên nhân | Cách sửa |
|---|---|---|
| Portal trắng, `/assets/app.css` trả `text/plain` + 404, `/assets/app.js` 404 | `vercel.json` chỉ rewrite `dossier.js`/`dossier.css`. `/assets/app.*` rơi vào `handle: filesystem`, không thấy tệp (output là `prototype/`) | Rewrite `/assets/:path*` → function, giữ `:path*` để không mất đường dẫn con |
| 30+ lỗi `Applying inline style violates … 'style-src 'self''` | Watermark là data-URL **sinh lúc chạy** từ mã phiên ⇒ không thể có hash tĩnh; `app.js` đặt thanh tiến độ bằng `.style` | `style-src 'self' 'unsafe-inline'`. **Script vẫn khoá `'self'`**; CSP không cho hash áp lên thuộc tính style nên chuyển hết sang class là refactor lớn mà lợi ích an ninh ~0 |
| Khung xem PDF trắng, chỉ còn icon giấy | CSP `default-src 'self'` của **trang** bị áp lên chính tài liệu PDF trong `<iframe>`, chặn plugin của Chrome | Tệp PDF trả CSP **riêng**: `default-src 'none'; object-src 'self'; plugin-types application/pdf`. Vẫn giữ `X-Frame-Options: SAMEORIGIN` |
| `/portal` 404 dù function sống | Rewrite `/portal → /api/portal` **không** chuyển path; function nhận `req.url='/portal'` | Adapter bỏ tiền tố `/api/portal`; thêm route `GET /portal` (không redirect) |
| Asset vẫn 404, lần này là trang 404 **của Vercel** (mã `hkg1::…`) | "Sửa" bằng `destination: '/api/portal/:path*'`. Vercel coi destination là **đường dẫn tệp** ⇒ đi tìm `/api/portal/assets/app.css`, không có, trả 404 của chính nó. Function không hề chạy | Destination phải **phẳng**: `/api/portal`. Vercel gọi function và **giữ nguyên `req.url` gốc** |

### Bốn lỗi ở tầng ứng dụng (ảnh Console lần 4)

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Portal sập: `Cannot read properties of undefined (reading 'id')` | DB chưa có thành viên ⇒ `state.members[0]` undefined ⇒ `target.id` ném lỗi, toàn bộ portal không khởi động | Client kiểm tra danh sách rỗng và **báo lỗi nói rõ** ("DB chưa có thành viên, đặt `PORTAL_DOSSIER_SEED=1`") thay vì sập |
| Seed im lặng thất bại | `seed()` ném lỗi chỉ in một dòng `console.error`; production chạy tiếp với DB rỗng | Bọc try/catch, log rõ, và trả `seed_error` trong `/api/meta` để chẩn đoán từ xa |
| `POST /api/doc/<token>/open` trả **403 dù mã đúng** | `throttle()` tăng bộ đếm ở **mọi** lần thử, kể cả lần **thành công** ⇒ mở 9 lần/10 phút là bị khoá | Tách `assertNotThrottled()` (chỉ kiểm) và `recordFailure()` (chỉ ghi khi **sai**). Chống dò mã phải đếm lần sai |
| Trang tài liệu trắng, chỉ thấy watermark và icon giấy | Vẫn còn CSP trên tệp PDF: `default-src 'none'` chặn plugin; `plugin-types` đã bị gỡ khỏi CSP3; khung xem nội bộ không có origin để khớp `'self'` | **Không đặt CSP lên tệp PDF.** Dùng `res.removeHeader('content-security-policy')`. Bảo vệ bằng view token + cổng mã + watermark |

### Gói tải xuống theo CẤU TRÚC CỔNG GAME (Poki)

Gói bàn giao **không phải** hai tệp `.mjs` của ta — nó là gói chạy độc lập được
ở nơi khác:

```
index.html          điểm vào duy nhất, đường dẫn TƯƠNG ĐỐI
game.js             mã game đã ghép thành một tệp tự chứa (IIFE) + cầu nối SDK
assets/             tài nguyên tĩnh (có README.txt để thư mục sống sót sau giải nén)
manifest.json       mô tả gói + sha256
SHA256.txt          sha256 TỪNG tệp, định dạng sha256sum
```

> **`assets/` phải có mặt kể cả khi rỗng.** ZIP không lưu thư mục rỗng một cách
> đáng tin qua mọi công cụ giải nén, nên ta đặt `assets/README.txt` bên trong.
> Lý do không phải hình thức: studio mở gói không thấy `assets/` sẽ tưởng gói
> thiếu, rồi tự tạo thư mục ở sai vị trí — hoặc tệ hơn, nhúng base64 vào `game.js`.
> Test `export-poki-bundle.test.mjs` khẳng định `assets/` tồn tại sau giải nén.

#### Xuất gói từ dòng lệnh — không cần đăng nhập portal

Route `GET /api/games/:id/source` yêu cầu đăng nhập và cần server đang chạy.
Studio ở máy khác, người review gói, và CI đều không có điều kiện đó. Dùng:

```bash
node scripts/export_poki_bundle.mjs                    # tất cả game → dist/poki/
node scripts/export_poki_bundle.mjs --game neon_drift   # một game
node scripts/export_poki_bundle.mjs --check             # kiểm, KHÔNG ghi tệp
node scripts/export_poki_bundle.mjs --out /tmp/goi      # đổi thư mục ra
```

Công cụ kiểm **ba tầng trước khi ghi**, và **không ghi gì** nếu một tầng hỏng —
ghi ra một gói hỏng còn tệ hơn không ghi, vì studio sẽ tưởng lỗi của mình:

| Tầng | Kiểm gì | Bắt được lỗi gì |
|---|---|---|
| a. Cấu trúc | `validateBundleStructure()` | đường dẫn tuyệt đối, script inline, tham chiếu ngoài |
| b. Cú pháp | `node --check game.js` | shebang lẫn, ghép module sai |
| c. Chạy thử | 120 khung trong DOM giả | game im lặng, sai thứ tự SDK |

Kiểm lại sau khi giải nén — lệnh y hệt studio sẽ chạy:

```bash
cd <thư mục đã giải nén> && sha256sum -c SHA256.txt
```

`dist/` nằm trong `.gitignore`: gói là **sản phẩm của mã nguồn**, không phải mã
nguồn. Commit gói ZIP vào repo sẽ khiến người ta sửa ZIP thay vì sửa game.

**Bốn quy tắc, mỗi quy tắc một test dương và một test âm:**

| # | Quy tắc | Vì sao |
|---|---|---|
| 1 | Không đường dẫn tuyệt đối (`/game.js`, `http://`, `//`) | gói đặt trong thư mục con trên cổng của người khác vẫn phải chạy |
| 2 | Không tham chiếu ra ngoài gói — **một ngoại lệ: `https://game-cdn.poki.com/scripts/v2/poki-sdk.js`** | gọi CDN = game chết khi mạng chậm. Nhưng Poki **bắt buộc** nạp chính URL SDK của họ; không có nó thì game không qua Inspector. Whitelist so khớp **chuỗi đầy đủ**: `...poki-sdk.js?v=2`, `...poki-sdk.js/evil`, hay `game-cdn.poki.com` với đường dẫn khác **đều bị từ chối** |
| 3 | Đường dẫn viết thường toàn bộ | host Linux phân biệt hoa/thường; lỗi chỉ lộ trên server người khác |
| 4 | Không script inline trong `index.html` | CSP của cổng thường chặn; tách ra `game.js` là cách chắc chắn |

**Studio kiểm toàn vẹn bằng một lệnh**, ngay trong thư mục đã giải nén:

```bash
cd <thư mục đã giải nén> && sha256sum -c SHA256.txt
```

### Ba lỗi tự bắt được, cả ba đều "qua được kiểm tra hình thức"

| Lỗi | Vì sao nguy hiểm | Bắt bằng gì |
|---|---|---|
| `gameport` inline trong `index.html` | vi phạm chính quy tắc 4 của mình | validator tự báo, vì gói phải qua bộ kiểm của nó |
| **shebang lẫn trong `game.js`** | `neon-drift.render.mjs` mở đầu `#!/usr/bin/env node`; ghép vào giữa tệp ⇒ cả gói chết, trình duyệt chỉ báo `SyntaxError` không kèm tệp nguồn | `node --check` trên `game.js` đã ghép |
| `SHA256.txt` trỏ tên tệp `.zip` | vô dụng sau giải nén — không còn tệp zip nào | `sha256sum -c` chạy thật trong test |

Bài học chung: **kiểm hình thức không đủ.** Phải chạy gói trong DOM giả
(`scripts/check_poki_bundle.mjs`) để biết nó thật sự chạy — 240 khung hình,
33 258 lệnh vẽ, HUD cập nhật.

### Poki SDK thật — hợp đồng và bằng chứng

Gói phải gọi đúng **năm hàm** và đúng **thứ tự** trong tài liệu `sdk.poki.com`.
Đây là bảng chuỗi sự kiện, và bài kiểm in ra chính chuỗi đó ở mỗi lần chạy CI:

| Luồng | Thứ tự bắt buộc | Bằng chứng (`check_poki_bundle`) |
|---|---|---|
| Khởi động | `init` → `gameLoadingFinished` → `gameplayStart` | ✓ |
| Chết → chơi lại | `gameplayStop` → `commercialBreak` → `gameplayStart` | ✓ |
| Hồi sinh | `gameplayStop` → `rewardedBreak` → `gameplayStart` | ✓ |
| Ẩn tab | `gameplayStop` | ✓ |
| Chặn cuộn trang | `keydown` + `wheel {passive:false}` + `touchmove` | ✓ |

**Ba nhánh phải chạy được, và đều có test riêng:**

1. **SDK vắng mặt** (mở thẳng `index.html`, hoặc chạy offline) ⇒ game **vẫn chạy**,
   không gọi hàm SDK nào. Đây là điều kiện để gói "chạy độc lập được" — yêu cầu
   gốc của studio.
2. **`PokiSDK.init()` lỗi** ⇒ game **vẫn chạy**. Tài liệu Poki nói rõ điều này;
   nhánh `.catch` là nhánh dễ quên nhất, nên nó có test riêng.
3. **SDK thiếu một hàm** (khác phiên bản) ⇒ `sdkCall` kiểm `typeof` trước khi
   gọi, không ném `TypeError` giữa lượt.

**Ba lỗi thật đã mắc trong chính việc lắp SDK** — cả ba đều không ném lỗi:

| Lỗi | Triệu chứng | Vì sao test bắt được |
|---|---|---|
| Cầu nối SDK không được chèn vào `game.js` | game chạy, vẽ 33 258 lệnh, nhưng nhật ký SDK chỉ có `init` | khẳng định **chuỗi** sự kiện, không khẳng định "có chuỗi trong mã nguồn" |
| `ad()` nuốt giá trị resolve | `rewardedBreak` chạy, người chơi xem xong, **game không hồi sinh** | khẳng định **giá trị trả về** là `true`, không chỉ thứ tự |
| `gameplayStop` gọi **hai lần** cho một lần chết | Poki đếm cặp start/stop để tính giờ chơi ⇒ số đo lệch, Inspector báo "Unexpected Behavior" | đếm **số lần** xuất hiện trong chuỗi |

Bài học: **không có lỗi nào trong ba lỗi trên làm CI đỏ vì "gói không chạy".**
Gói chạy hoàn hảo. Nó chỉ không tuân hợp đồng. Vì vậy phải khẳng định hợp đồng,
không khẳng định "không ném lỗi".

### Bàn giao studio: vòng 1.0 → 2.0 → Staging 1### Bàn giao studio: vòng 1.0 → 2.0 → Staging 1

**Playground là môi trường development của dev và studio — không phải sản phẩm
cho người chơi cuối.** Portal giữ bản 1.0; studio K nhận source, sửa, nộp 2.0;
Portal Admin duyệt để bản 2.0 lên Staging 1.

| Bước | Ai làm | Đường đi | Ghi vào đâu |
|---|---|---|---|
| 1. Ban hành gói 1.0 | dev hoặc PO | `GET /api/games/:id/source` | `game_handoffs` (`kind='issued'`, `sha256`) |
| 2. Studio tải, sửa | studio K | — | — |
| 3. Studio nộp 2.0 | studio K | `POST /api/games/:id/submissions` | `game_handoffs` (`kind='submission'`, `status='in_review'`) |
| 4. CI kiểm hình thức | GitHub Actions | `.github/workflows/studio-handoff.yml` | nhận xét trên PR |
| 5. Duyệt lên Staging 1 | **chỉ Portal Admin** | `POST /api/submissions/:id/decide` | `status='approved'`, `decided_by`, `decided_at` |

**Không có bước nào tự động đưa bản nộp lên staging.** CI xanh chỉ nghĩa là
"hình thức hợp lệ"; câu "có được lên staging không" do người trả lời, và câu
trả lời được ghi kèm tên người đó.

**Bốn thứ không được sai, mỗi thứ một test:**

1. `base_sha256` phải khớp gói portal đã bàn giao. Không có bước này thì
   "version 2.0" chỉ là lời khai.
2. Nộp lại **y nguyên** gói gốc mà chỉ đổi số phiên bản ⇒ `identical_to_base`.
3. Người nộp ≠ người duyệt. PO cũng không tự duyệt bản mình nộp.
4. AI không duyệt, kể cả khi vai trò là `po` — nguyên tắc HITL.

**Bản chưa duyệt không đổi `current_version`.** Đã kiểm: nộp xong version vẫn
là 1.0, chỉ sau khi Portal Admin bấm Duyệt mới thành 2.0.

**Game khung không có nút tải.** Năm game chưa có engine trả `409 no_source`
kèm lý do, thay vì một ZIP rỗng khiến studio tưởng mình làm hỏng bước nào.

### ZIP tự viết — không thêm dependency

`buildZip()` dựng ZIP **không nén** (method 0, stored) trong ~60 dòng. Lý do:
nén cần zlib, mà không có cách đồng bộ gọn trong mọi môi trường chạy được ở
đây; tệp nguồn cỡ chục KB nên không nén không phải vấn đề. Test kiểm bằng
`unzip -t` của hệ điều hành — **không tự kiểm bằng mắt**, vì một ZIP sai định
dạng vẫn "trông giống" ZIP.

### Bài học: đừng ghi đè tệp đã có người dùng

Tệp này ban đầu định đặt tên `portal/lib/handoff.mjs`. Tệp đó **đã tồn tại**
và lo việc khác (sinh tên nhánh, commit message, PR template). Tôi ghi đè mất
nó; `git checkout` cứu lại được nhưng đây là lỗi quy trình: **phải `ls` thư
mục trước khi tạo tệp mới trong thư mục có sẵn**. Tên đúng là
`game-handoff.mjs`.

### Đăng nhập Google + PO duyệt vai trò

**Luồng:** user bấm "Đăng nhập bằng Google" → Google xác thực → ta ghi thành viên
với vai trò **thấp nhất** (`business`) và trạng thái **`pending`** → chỉ PO nâng
được vai trò trong tab Phân quyền.

| Bước | Ai làm | Ghi vào đâu |
|---|---|---|
| Tạo tài khoản | user (Google OAuth) | `members` với `status='pending'`, `auth_provider='google'` |
| Duyệt vai trò | **chỉ PO** (`member.grant_role`) | `members.role`, `approved_by`, `approved_at` |
| Từ chối | chỉ PO | `members.status='rejected'` — không xoá, còn dấu vết |
| Đăng nhập lại | bất kỳ | người `rejected` nhận `auth_error=rejected`, không mở phiên |

**Ba bất biến, có test cho từng cái:**

1. Người mới **luôn** `business` + `pending`. Không có nhánh nào trả `po`.
2. Email nằm trong `PORTAL_OWNER_EMAILS` **vẫn** phải chờ PO bấm duyệt. Env không
   tự cấp quyền — một lần sửa env sai mà tự động thành PO là mất repo.
3. PO không tự duyệt và **không tự từ chối chính mình** (tự khoá mình ra ngoài,
   và nếu chỉ có một PO thì không còn ai duyệt được ai).

**Phạm vi OAuth tối thiểu:** `openid email profile`. Không xin Gmail, Drive,
Calendar — cổng xác thực không cần đọc thư của người dùng, và xin thừa quyền là
cách nhanh nhất để bị Google cảnh báo "ứng dụng chưa được xác minh".

**Không tin tham số URL.** Email chỉ lấy từ `id_token` (kiểm `aud`,
`email_verified`) hoặc `userinfo` gọi bằng access token vừa đổi được. Không bao
giờ đọc `?email=`.

### Ba lỗi hạ tầng phát hiện khi làm phần này

Cả ba đều **test local xanh, Postgres thật hỏng** — cùng họ với lỗi `count(*)`
trả chuỗi.

| Lỗi | Triệu chứng trên production | Vì sao test không thấy |
|---|---|---|
| `INTEGER` cho `created_at` | mọi INSERT ném `value "1795…" is out of range for type integer` | `INTEGER` của Postgres là int4 (tối đa 2,1 tỷ); mili-giây là 1,79 **nghìn** tỷ. SQLite không phân biệt |
| `INTEGER` cho `reset_at` | rate limit **âm thầm không chạy** (ghi bộ đếm luôn lỗi) | như trên, và lỗi bị nuốt trong `catch` |
| `state` trong `Map` | "State không khớp" với người dùng **thật** | mỗi request Vercel vào instance khác nhau ⇒ `Map` rỗng |

Bài học chung: **`Date.now()` phải nằm trong `BIGINT`**, và trạng thái dùng chung
giữa hai request phải nằm trong DB. Đã có test đọc DDL để chặn tái diễn.

### Lỗi BIGINT — loại lỗi tệ nhất trong cả loạt

`pg` trả `count(*)` (`bigint`/`int8`) dưới dạng **chuỗi `"0"`**, còn PGlite (dùng
trong test) trả **số**. Nên dòng `if ((await db.get('SELECT count(*) …')).n === 0)`
chạy **đúng trong test** nhưng **sai trên Supabase**: `"0" === 0` là `false` ⇒
`seed()` không bao giờ chạy, và **không có lỗi nào để đọc**. Portal chạy với DB
rỗng; client sập vì không có thành viên để đăng nhập.

Triệu chứng nhận ra: `/api/meta` trả `seed_error: null` **nhưng** `members = 0`.
Hai điều đó không thể cùng đúng — nếu seed chạy mà seed_error null thì phải có
thành viên.

Sửa hai lớp:

1. `pg.types.setTypeParser(20, Number)` và `(1700, Number)` — ép ngay tại driver.
2. `Number(rawCount)` + kiểm `Number.isFinite` trong `createPortalServer`.

**Bài học:** test chạy trên engine khác production (PGlite vs Supabase) không
bắt được khác biệt ở tầng driver. Chỗ nào đọc số từ DB phải ép kiểu tường minh.

### Vì sao `PASSCODE_PDF` "không có tác dụng" — lỗi tệ nhất của loạt này

Mã được băm **lúc tạo link** rồi lưu vào `dossier_links.passcode_hash`. DB không
bao giờ đọc lại env. Nên khi PO thêm `PASSCODE_PDF` trên Vercel **sau** khi link
đã tồn tại (10:37 so với 20:14), mã đúng vẫn là mã cũ.

Đo trực tiếp trên Supabase: `passcode_hash` = `hashPasscode('khanhle')`, trong
khi `PASSCODE_PDF` đã có trong danh sách env. **Đọc env đúng mà vẫn không ai vào
được**, vì hash mới không bao giờ được ghi.

Thêm nữa, `seedDossierLink` thấy `links().length > 0` là `return null` — nên
đường seed cũng không cập nhật gì.

Sửa hai lớp:

1. `syncPasscodeFromEnv()` chạy **mỗi lần khởi động**, không phụ thuộc seed.
   Hash nào khác env hiện tại thì cập nhật, ghi audit `passcode.synced`.
2. `/api/meta` trả `passcode.source` (tên biến đã thắng) và
   `passcode.fingerprint` (8 ký tự đầu của sha256). PO so được với DB mà không
   cần đọc mã ra, và biết **biến nào** đang thắng — `'env'` chung chung là vô
   dụng khi cần chẩn đoán.

Kèm một lỗi phụ: khối seed đọc `process.env.PORTAL_DOSSIER_SEED` thay vì `env`
truyền vào, nên `env` bị bỏ qua ở đúng một dòng. Test bơm `env` thấy seed không
chạy, production thì chạy được — loại lỗi chỉ lộ khi ai đó cố kiểm nó.

### Chống dò mã phải nằm trong DB, không trong bộ nhớ

Bộ đếm dò mã đặt trong `Map` của tiến trình. Trên Vercel mỗi request có thể vào
một instance khác nhau ⇒ 8 lần sai có thể rơi vào 8 instance và **không bao giờ**
chạm ngưỡng; ngược lại instance ấm giữ bộ đếm cũ của người khác ⇒ người dùng
nhập **đúng** mã vẫn bị 403. Nay bộ đếm ở bảng `passcode_attempts` do DB quyết
định thời hạn, mọi instance thấy cùng một con số.

**Về CSP trên tệp PDF — đã sai hai lần:** lần đầu là CSP của trang, lần hai là
CSP "riêng cho PDF". Cả hai đều chặn khung xem của Chrome. Đáp án đúng là
**không có CSP** ở đó: tệp PDF không chứa script nên CSP không bảo vệ thêm gì.

**Quy tắc đã rút ra (đừng quên):** trong `vercel.json`, `:path*` chỉ dùng ở
`source` để khớp nhiều đường; `destination` phải là một đường dẫn cố định.
Vercel **không** chuyển tham số qua destination — nó giữ nguyên path gốc.
Có test `mô phỏng router Vercel` đọc thẳng `vercel.json` để giữ quy tắc này.

Bài học chung: **một rewrite không có `:path*` là một rewrite chỉ đúng cho đúng
một đường dẫn.** Đã có test đọc thẳng `vercel.json` để bắt lỗi này.

### Giới hạn còn lại (nói rõ, không giấu)

| Giới hạn | Hệ quả |
|---|---|
| Rate-limit cổng passcode nằm trong bộ nhớ tiến trình | Mỗi instance serverless đếm riêng ⇒ giới hạn 8 lần/10 phút không đúng toàn cục. Muốn chặt: chuyển bộ đếm vào bảng Postgres |
| `state` OAuth trong bộ nhớ tiến trình | Callback có thể rơi vào instance khác ⇒ đăng nhập hỏng. Production nhiều instance phải dùng Redis hoặc bảng DB |
| Không có transaction bao quanh tạo issue + ghi event | Hai bước có thể lệch nhau nếu một bước lỗi |

---

## 8b. Tài liệu gửi nhà đầu tư (dossier)

White paper bản gửi nhà đầu tư nằm sau một cổng giống DocSend, và **chỉ xuất hiện
trong menu "Tài liệu dự án"** — không có trong playground, không có trong bản demo.

| Hạng mục | Cách làm | Kiểm chứng |
|---|---|---|
| PDF | Sinh từ `docs/11-whitepaper/whitepaper-vi.md` bằng `scripts/build_whitepaper_pdf.py` (ReportLab). 16 trang, có bookmark + số trang + dòng "Tài liệu có kiểm soát" | `python3 scripts/build_whitepaper_pdf.py` |
| Font | `DejaVuSansMono` thiếu 25 glyph tiếng Việt ⇒ `scripts/build_mono_font.py` vá thêm 56 glyph, giữ nguyên độ rộng ô (advance `1233`) | `portal/content/fonts/DejaVuSansMono-Vietnamese.ttf` |
| Cổng | Mã truy cập, mặc định `khanhle`, đổi được bằng `PORTAL_DOSSIER_PASSCODE` | `portal/test/dossier.test.mjs` |
| Link | Token 32 ký tự trả **một lần**; DB chỉ lưu `sha256`. Mất link ⇒ tạo link mới | `dossier.test.mjs` ("token thô không nằm trong DB") |
| File | Chỉ phục vụ qua `/api/doc/file/:vtoken`; `no-store`, `inline`, `nosniff`, không cho tải | `check_dossier_ui.mjs` |
| Watermark | Mỗi lượt xem một mã `WM-XXXX-XXXX` in lặp lên mọi trang + thời điểm mở | `dossier.test.mjs` ("mỗi lượt xem có mã riêng") |
| Truy ngược | Dán mã in trên ảnh rò ⇒ ra link, giờ mở, số giây đã đọc | `GET /api/dossier/trace/:wm` |
| Chống dò mã | 8 lần / 10 phút, khoá theo `sha256(IP socket) | link_id`; **bỏ qua** `X-Forwarded-For` | `server.test.mjs` |
| Giới hạn | **Không** chặn được chụp màn hình | Nói thẳng trên trang, không hứa sai |

Quản lý link: menu **Tài liệu dự án** → tạo link kèm nhãn, thu hồi, xem nhật ký.
Không có nút "xem lại link cũ" — cố ý, vì link chỉ tồn tại dưới dạng hash.

---

## 8c. Đăng nhập GitHub OAuth

Bật bằng ba biến môi trường; thiếu bất kỳ biến nào thì OAuth **tắt hẳn** và
đăng nhập demo vẫn dùng được (đúng cho máy dev).

| Biến | Ý nghĩa |
|---|---|
| `GITHUB_OAUTH_CLIENT_ID` | Client ID của OAuth App |
| `GITHUB_OAUTH_CLIENT_SECRET` | Client Secret — chỉ sống trong env máy chủ |
| `PORTAL_OAUTH_ORG` | Tổ chức GitHub được phép vào |
| `PORTAL_BASE_URL` | Gốc URL công khai, để dựng `redirect_uri` |
| `PORTAL_ALLOW_DEMO_LOGIN=1` | Giữ đăng nhập chọn-tay kể cả khi OAuth bật (chỉ dùng khi dev) |

Ba điều bắt buộc, đều có test:

1. **state** dùng một lần, gắn với trình duyệt bằng cookie `HttpOnly` + `SameSite=Lax`. Sai/thiếu/khác ⇒ từ chối và **không gọi GitHub**.
2. **Kiểm org** qua `GET /orgs/{org}/members/{login}` (204 = thành viên). `403`/`401` ⇒ `cannot_verify` (từ chối), *không* đoán là thành viên.
3. **Không tự cấp `po`.** Đăng nhập lần đầu luôn là `business` (chỉ đọc + bình luận). Nâng quyền là thao tác riêng của PO, có ghi nhật ký.

Khi OAuth bật, `/api/login` trả `403 demo_login_disabled`. Đây không phải chi tiết
nhỏ: nếu để mở, toàn bộ hệ quyền chỉ còn là trang trí.

---

## 9. Truy vết

| Hạng mục | ID |
|---|---|
| Quyết định không fork | [ADR-0019](../08-adr/ADR-0019-portal-khong-fork.md) |
| Chuẩn checklist, gate, DoR/DoD | [docs/00-framework §4–§5](../00-framework/ai-agile-adoption.md) |
| Chính sách license | [ADR-0016](../08-adr/ADR-0016-license-compliance.md) |
| Module trong kiến trúc | M12 (portal), M3 (playground) |
| Cơ chế DocSend gốc (M11) | [`demo/docsend/`](../../demo/docsend/) — portal tái dùng `policy.mjs` + `security.mjs`, không sao chép |
| White paper nguồn | [`docs/11-whitepaper/whitepaper-vi.md`](../11-whitepaper/whitepaper-vi.md) |

---

## 13. Bảng việc `/tasks` — lớp đọc, không phải app thứ hai

`https://game9k.vercel.app/tasks` (local: `http://localhost:8890/tasks`).

Trả lời một câu cụ thể: **"còn gì chưa xong?"** — đọc thẳng từ `docs/08-adr`, không nhập tay.

| Cột | Nguồn | Số hiện tại |
|---|---|---|
| Chờ ký quyết định | ADR có `Proposed` | 26 |
| Câu hỏi chưa trả lời | mã `Q-ADR*` trong ADR | 53 |
| Chưa đo được | dòng tự khai "chưa đo / chưa chạy" | 14 |
| Ngoài phạm vi | bảng "Điều ADR này KHÔNG bao gồm" | 24 |

Dữ liệu: `node scripts/extract_work_items.mjs` → `portal/public/work-items.generated.mjs`.

**Hướng thiết kế:** dùng hệ giấy ấm, serif cho tiêu đề, navy/amber làm trục nhận diện và thẻ nguồn có cấp bậc — đồng bộ với portal thay vì một dashboard xanh đen riêng. Cách tiếp cận tham khảo nguyên tắc thiết kế theo công việc và kiểm soát “AI slop” của [`hallmark-designai`](https://github.com/khanhlx6/hallmark-designai) (MIT); không chép mã, theme, ảnh hay component.

**Trang KHÔNG làm gì:** không tạo/sửa/đóng việc · không giữ trạng thái riêng · không gọi API ·
không gọi GitHub · không tự gán người phụ trách · **không có cột `Done`** (ADR `Accepted` tự rời bảng).

Lý do ở [`ADR-0044`](../08-adr/ADR-0044-bang-viec-doc-tu-repo.md): `ADR-0042` đã từ chối dựng app
quản lý dự án thứ hai. Hai nguồn sự thật về cùng một việc thì không nguồn nào đúng.

Kiểm: `node scripts/check_tasks_page.mjs` (jsdom, **55 kiểm tra**, đếm thẻ trên DOM thật) ·
`python3 scripts/check_work_items_sync.py` (bảng phải khớp `docs/08-adr`).
