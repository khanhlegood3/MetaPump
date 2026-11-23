# Open-source: dùng gì, đọc gì, không đụng gì

> Trả lời câu hỏi: *"Tìm open source để làm Game9K."*
>
> **Kết luận ngắn: không fork portal nào. Dùng open-source ở tầng hạ tầng/thư viện, tự viết ở tầng sản phẩm.**
> Lý do đầy đủ: [ADR-0015](../08-adr/ADR-0015-opensource-stack.md).
>
> **Mọi số liệu trong file này lấy từ GitHub API ngày 2026-11-18.** Không có số liệu ước lượng.
> Script kiểm lại: [`scripts/audit-opensource.sh`](../../scripts/audit-opensource.sh)

---

## 1. Bảng quyết định

| Repo | Stars | License (API) | Quyết định | Vì sao |
|---|---|---|---|---|
| `payloadcms/payload` | 45,883 | MIT | ✅ **Dùng** (CMS nội dung) | MIT, active, Next.js native. Chỉ cho metadata, không cho tiền |
| `anza-xyz/wallet-adapter` | 2,031 | Apache-2.0 | ✅ **Dùng** | Chuẩn de-facto cho ví Solana |
| `phantom/sign-in-with-solana` | 158 | MIT | ✅ **Dùng** (đọc + review) | Chuẩn SIWS/CAIP-122. Tự viết = tự tạo lỗ hổng replay |
| `altcha-org/altcha` | 2,910 | MIT | ✅ **Dùng** (CAPTCHA PoW) | GDPR/WCAG compliant, self-host, không phụ thuộc Google |
| `otter-sec/anchor` | 5,177 | Apache-2.0 | ✅ **Dùng** | Chuẩn Solana program. **Nâng lên 0.32.x** — [ADR-0017](../08-adr/ADR-0017-anchor-version.md) |
| `Ackee-Blockchain/trident` | 409 | MIT | ✅ **Dùng** (fuzz) | Fuzz cho Anchor program |
| `ClickHouse/ClickHouse` | 50,987 | Apache-2.0 | ✅ **Dùng** | OLAP |
| `valkey-io/valkey` | 27,738 | **BSD-3** | ✅ **Dùng thay Redis** | Redis 8 là RSALv2/SSPL/AGPL — [ADR-0016](../08-adr/ADR-0016-license-compliance.md) |
| `nestjs/nest` | 77,130 | MIT | ✅ **Dùng** | API framework |
| `seaweedfs/seaweedfs` | 36,134 | Apache-2.0 | 🟡 **Phương án B** | Nếu buộc self-host storage (MinIO là AGPL) |
| `Squads-Protocol/v4` | 205 | AGPL-3.0 | ✅ **Dùng program đã deploy** | Không fork ⇒ không nghĩa vụ AGPL |
| `Squads-Protocol/public-v4-client` | 28 | MIT | ✅ **Dùng** | Client SDK |
| `rpcpool/yellowstone-grpc` | 1,024 | AGPL-3.0 | ⚠️ **Dùng + legal review** | Rủi ro mở, đánh dấu **G-18** |
| `Playgama/bridge` | 99 | **LGPL-3.0** | 👀 **Chỉ đọc API** | LGPL: import = nghĩa vụ relink |
| `devoidinity/GamePulse` | 7 | MIT | 👀 **Chỉ đọc** | 7 star, commit cuối 2026-06-04 (5 tháng), 10 open issue |
| `afonsoft/gamehub` | **1** | ⚠️ **MIT / GPL-3.0 mâu thuẫn** | ❌ **Không fork** | Xem §2 |
| `codeplay-code/CloudArcade` | 21 | **GPL-3.0** | ❌ **Không** | GPL lây nhiễm |
| `theshaneobrien/tickle` | — | CC BY-NC-SA 4.0 ⚠️ *API: `null`* | ❌ **Không** | **Cấm dùng thương mại** — xem §2.1 |
| `arathianevasion/watson-games` | — | **Không có LICENSE** | ❌ **Không** | Mặc định "all rights reserved" |
| `redis/redis` | 77,532 | RSALv2/SSPL/AGPL | ❌ **Không (bản 8+)** | [ADR-0016](../08-adr/ADR-0016-license-compliance.md) |
| `minio/minio` | 61,244 | **AGPL-3.0** | ❌ **Không** | **ARCHIVED** (2026-04-24) + AGPL. Dùng R2 hoặc SeaweedFS |
| `grafana/grafana` | 77,981 | **AGPL-3.0** | 🟡 **Giữ, không expose** | Nội bộ, không fork, không public |
| `supabase/supabase` | 115,142 | Apache-2.0 | ❌ **Không cần** | Đã có PG + NestJS + Prisma; thêm = auth song song |
| `pocketbase/pocketbase` | 61,582 | MIT | ❌ **Không** | **ARCHIVED** (2026-10-26) + Go ⇒ ngôn ngữ thứ 4 |
| `dragonflydb/dragonfly` | 31,882 | NOASSERTION | ❌ **Không** | License không rõ ràng |
| `e2b-dev/awesome-ai-agents` (fork `lexuankhanh1612`) | — | **CC BY-NC-SA 4.0** | 👀 **Chỉ đọc** | Danh sách sản phẩm agent. **NC** ⇒ không dùng cho mục đích thương mại; **SA** ⇒ phái sinh phải cùng license. Đọc để hiểu, không chép bảng/câu chữ. ADR-0036 §1 |
| `e2b.dev/resources/the-state-of-ai-agents…` (bài viết) | — | © e2b (bài viết) | 👀 **Chỉ đọc + dẫn nguồn** | Ý tưởng không bị copyright, **câu chữ thì có**. Không dùng số liệu phỏng vấn làm số liệu của Game9K. ADR-0036 §4 |
| `e2b-dev/awesome-ai-sdks` (fork `lexuankhanh1612`) | — | ⚠️ **KHÔNG CÓ LICENSE** | ❌ **Không (nội dung)** | `license: null` — mặc định all-rights-reserved. **Khác** `awesome-ai-agents` (có LICENSE CC BY-NC-SA). Danh mục sản phẩm do e2b lập, có UTM referral. ADR-0037 |

---

## 2. `afonsoft/gamehub` — vì sao đây là cái bẫy

Đây là repo **sát nhất về chức năng**: portal + iframe player + build management + analytics + moderation.
Rất dễ nghĩ "fork cái này cho nhanh". Nhưng dữ liệu thật nói ngược lại.

### Vấn đề 1: license mâu thuẫn — không thể xác định

| Nguồn | Ghi là |
|---|---|
| GitHub API `/repos/afonsoft/gamehub` → `license.spdx_id` | **MIT** |
| File `LICENSE` (đọc trực tiếp, 1,084 bytes) | **MIT License**, Copyright (c) 2026 Afonso Dutra Nogueira Filho |
| `README.md` badge | **GPL-3.0** (`img.shields.io/badge/license-GPL--3.0`) |

Đọc file `LICENSE` thật (base64 decode qua API):
```
MIT License

Copyright (c) 2026 Afonso Dutra Nogueira Filho

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software...
```

⇒ File LICENSE và GitHub API khớp (MIT), **README sai**. Nhưng đây vẫn là **dấu hiệu quản lý license
không cẩn thận** — và với một dự án ta định đặt code giữ tiền lên trên, đó là tín hiệu xấu.

**Bài học:** một repo tự mâu thuẫn về license thì **không thể** là nền móng pháp lý. Phải hỏi tác giả
bằng văn bản trước khi dùng bất kỳ dòng nào.

### 2.1. Cột license CHƯA được xác minh máy — và đã tìm ra một chỗ lệch

Cột `License (API)` là **người đọc rồi ghi**. Cho đến 2026-11-23 **chưa ai đối chiếu nó với API**
một cách hệ thống. Đã đối chiếu 25 repo (Q-ADR37-b):

| Kết quả | Số repo |
|---|---|
| Khớp với `license.spdx_id` của GitHub API | **21** |
| Ghi "không có LICENSE" / `NOASSERTION` — API cũng trả `null` | 3 (`watson-games`, `dragonfly`, `redis`) |
| **Lệch** | **1** (`tickle`) |
| Đã kiểm tay từ trước | 1 (`gamehub`, §2) |

**Chỗ lệch — `theshaneobrien/tickle`.** Bảng ghi `CC BY-NC-SA 4.0`. GitHub API trả `license: null`,
`/license` trả 404, và **không có file `LICENSE`** trong cây tệp. Nhưng `README.md` dòng 185–187 ghi:

```
## License

[CC BY-NC-SA](https://creativecommons.org/licenses/by-nc-sa/4.0/)
```

⇒ License **có**, nhưng ở README chứ không ở file `LICENSE`. Nhãn ❌ **Không** vì NC vẫn **đúng** —
nhưng lý do *tại sao API không thấy nó* thì trước đây bảng không ghi.

**Điểm đáng lo hơn cả con số 1/25:** chỗ lệch duy nhất rơi vào **đúng một dòng mà nhãn vẫn tình cờ
đúng**. Nếu nhãn đã sai thay vì tình cờ đúng, **không có phép kiểm nào trong repo bắt được** —
`check_license_table.py` kiểm *nhãn có hợp với license đã ghi*, không kiểm *license đã ghi có đúng*.

**Bài học thứ hai:** "không có LICENSE" không đồng nghĩa "không có license". README, badge, và một
dòng trong `package.json` đều có thể là nơi tác giả khai báo. Với repo dùng thương mại, phải đọc
**cả ba** trước khi kết luận.

**Chưa làm, và không nên làm bằng script trong repo:** gọi GitHub API từ CI cần token, dễ bị rate
limit, và license của một repo **thay đổi được** — một lần kiểm không khoá được tương lai. Đây là
việc **rà soát định kỳ có người ký**, không phải cổng CI.

### Vấn đề 2: không có ai dùng

| Chỉ số | Giá trị | Ý nghĩa |
|---|---|---|
| Stars | **1** | Gần như không ai biết |
| Forks | **0** | Không ai build trên nó |
| Subscribers | **0** | Không ai theo dõi |
| Open issues | 13 | Có issue nhưng không có cộng đồng |
| Created | 2026-07-21 | Rất mới (4 tháng) |

Với một dự án cần chạy 5 năm và giữ tiền người dùng, chọn nền móng 1 star là đặt cược vào
một người. Nếu tác giả dừng commit, ta tự maintain 4.8M dòng code lạ.

### Vấn đề 3: stack không khớp

| | gamehub | Game9K |
|---|---|---|
| Backend | .NET 10 (C#) — **1.9M dòng** | NestJS (TypeScript) |
| Frontend | Angular 20 — **2.9M dòng TS** | Next.js 14 |
| Ngôn ngữ | C#, TS, HTML, CSS, Shell, Python | TS, Rust, Python |

Fork = nhận 2 ngôn ngữ mới vào hệ thống + phải học ABP/EAF framework (một framework .NET của bên thứ ba).

### Vấn đề 4: không có thứ ta cần nhất

| Game9K cần | gamehub có? |
|---|---|
| Rating **theo version** | ❌ (chỉ rating theo game) |
| Proof-of-play có trọng số | ❌ |
| Version launchpad | ❌ |
| Bonding curve on-chain | ❌ |
| Escrow theo milestone | ❌ |
| Merkle anchor cho rating | ❌ |

Tức là **~5% code dùng được**, 95% phải gỡ hoặc bỏ. Tỷ lệ học/hại quá xấu.

### Kết luận

> Đọc `gamehub` để **học cách tổ chức module** (họ tách bounded context khá rõ).
> **Không** copy code, **không** fork, **không** dùng làm nền.

---

## 3. Ba repo để ĐỌC (không import)

Đọc code của người khác là cách học rẻ nhất — miễn là không copy.

| Repo | Đọc phần nào | Học được gì | Không copy gì |
|---|---|---|---|
| `Playgama/bridge` | `src/` — event lifecycle, `postMessage` protocol | Chuỗi `gameLoadingFinished → gameplayStart → gameplayStop` giống Poki; cách xử lý `visibilitychange` | Code (LGPL) |
| `devoidinity/GamePulse` | `schema/`, event ingestion | Mô hình event telemetry cho game (retention, progression) | Code (dù MIT, nhưng non-maintained) |
| `afonsoft/gamehub` | `docs/`, cấu trúc bounded context | Cách chia module portal, moderation workflow | Code (license mâu thuẫn) |

**Vì sao đọc `Playgama/bridge` mà không dùng:** LGPL-3.0. Nếu ta import vào bundle và build,
ta phải cho phép người dùng **thay thế** phần LGPL đó (relink). Với một SDK nhúng trong 8MB bundle
của game, điều này gần như không khả thi về mặt kỹ thuật.

Nhưng **API surface thì không được bảo hộ bởi copyright** — tên event, thứ tự gọi, semantics là ý tưởng,
không phải biểu hiện. Ta đọc để **đặt tên giống** (tương thích Poki) chứ không copy implementation.

---

## 4. Cái ta PHẢI tự viết (đây là lợi thế cạnh tranh)

> **Nói cho chính xác** (bản trước của mục này viết sai):
> *"Không portal nào làm version"* là **không đúng**. Có đối thủ đã làm **một phần**:
> Virtuals có validator so **hai version ẩn danh** (nhưng kết quả nội bộ, không gắn vốn),
> arena.io có rating theo version (nhưng không có kinh tế theo version).
>
> Đúng phải là: **không ai dùng version làm đơn vị cho CẢ BA thứ cùng lúc — rating + vốn + tăng trưởng.**
> Bảng so sánh chi tiết 6 mô hình: [`competitive-reference.md §6`](../01-requirements/competitive-reference.md#6-ba-đối-thủ-năm-2026--ai-có-version-ai-không).

| Module | Vì sao không có bản clone dùng được | Độ khó | Sprint |
|---|---|---|---|
| **Version Registry** (version là entity trung tâm) | Có portal làm version (Poki, arena.io) nhưng **không ai công khai lịch sử rating + kinh tế theo từng version** | Trung bình | S2–S3 |
| **Verified Play Rating (PoPW)** | Đây là **toàn bộ** giá trị của Game9K. BSMNT xếp hạng "most plays" không có proof ⇒ farm được | **Cao** | S3–S5 |
| **Version Comparison** | arena.io có diff cơ bản; ta thêm delta score + delta retention + changelog | Thấp | S5 |
| **Review Trust Score** | Không có. Cần sybil graph | **Cao** | S4–S5 |
| **Version Launchpad** | pump.fun clone có, B3 có "fund games", Virtuals có curve cho agent — **nhưng không ai gắn vốn với MỘT version + milestone** | **Cao** | S6–S8 |
| **Anti-snipe / anti-bundle** | Không có bản mở nào làm đúng cho mô hình này | **Cao** | S6 |
| **Merkle rating anchor** | Không có | Trung bình | S5 |
| **Funding transparency dashboard** | Không có | Thấp | S8 |

---

## 5. Vì sao KHÔNG fork pump.fun clone

Tìm kiếm `bonding curve solana` trả về vài repo (`justFiveDev/Solana-Pumpfun-Smart-Contract` 67 star,
`rally-dfs/token-bonding-curve` 86 star, `nirholas/pump-fun-sdk` 150 star). Không fork vì:

| Vấn đề | Chi tiết |
|---|---|
| **Không có license rõ** | `rally-dfs/token-bonding-curve` = NOASSERTION; `justFiveDev/...` = None |
| **Mô hình sai** | pump.fun cho phép **bất kỳ ai** launch **bất kỳ token nào**. Game9K yêu cầu: chỉ version đã duyệt, chỉ studio Silver+, có play-gate |
| **Không có play-gate** | Đây là toàn bộ cơ chế chống snipe của Game9K. Không clone nào có |
| **Không có escrow theo milestone** | pump.fun không có milestone — token launch xong là xong |
| **Code giữ tiền, không rõ tác giả** | Với 67 star và không license, đây là rủi ro không thể chấp nhận |

**Nhưng** ta dùng chúng để **kiểm chứng tham số**: `virtual_sol=60`, `curve_supply=600M`,
công thức `x*y=k` là chuẩn. Tham số của Game9K đã được chọn lại bằng
[`sim/tokenomics_sim.py`](../../sim/tokenomics_sim.py) với 9 kịch bản — không copy từ pump.fun.

---

## 6. Thứ tự tích hợp (thực tế, không lý thuyết)

```
S1  ── NestJS + Prisma + PG           ← nền, không phụ thuộc open-source đặc biệt
    ── wallet-adapter + SIWS           ← auth ví
    ── Valkey (không Redis 8)          ← ADR-0016 phải ký trước bước này

S2  ── Payload CMS (schema cms.*)      ← chỉ metadata, KHÔNG đụng app.*
    ── ALTCHA ở 4 endpoint            ← đăng ký, review, launch request, report

S3  ── @game9k/sdk (tự viết)         ← đọc API surface từ Playgama/bridge

S5  ── merkle anchor                ← tự viết

S6  ── Anchor 0.32.x (nâng)           ← ADR-0017 phải ký trước
    ── Trident fuzz
    ── game9k_curve

S7  ── yellowstone-grpc               ← G-18 legal review phải xong trước
    ── game9k_escrow

S9  ── Squads v4 (program có sẵn)     ← chuyển authority, không fork
```

**Điểm chặn:** S1 **không thể** bắt đầu nếu [ADR-0016](../08-adr/ADR-0016-license-compliance.md) chưa ký,
vì nó quyết định Valkey hay Redis. Đừng để đến lúc code rồi mới đổi event bus.

---

## 6b. Hai repo vừa bị ARCHIVED — đây là lý do phải audit định kỳ

Script `scripts/audit-opensource.sh` phát hiện **hai repo lớn đã bị archive** mà không có thông báo rõ ràng:

| Repo | Stars | Archived | Push cuối | Hệ quả |
|---|---|---|---|---|
| `minio/minio` | 61,244 | **true** | 2026-04-24 | Storage server phổ biến nhất đã dừng phát triển công khai |
| `pocketbase/pocketbase` | 61,582 | **true** | 2026-10-26 | Backend 1-file nổi tiếng đã dừng |

**Vì sao điều này quan trọng với Game9K:**

1. **Xác nhận quyết định bỏ MinIO là đúng** — không chỉ vì AGPL, mà còn vì nó không còn được maintain.
   Dùng một object store archived cho game bundle của hàng nghìn studio là rủi ro bảo mật trực tiếp.
2. **Chứng minh "nhiều star" không có nghĩa "an toàn"**. 61k star mà vẫn archived. Tiêu chí chọn
   dependency phải là **license + hoạt động + ai maintain**, không phải số star.
3. **Đây chính là lý do có `audit-opensource.sh`** — nếu không chạy định kỳ, ta sẽ phát hiện
   điều này sau 2 năm khi đã deploy.

> **Bài học cho team:** trước khi thêm bất kỳ dependency nào, kiểm 3 thứ theo thứ tự:
> (1) license, (2) `archived == false`, (3) commit trong 6 tháng gần nhất. Stars là chỉ số cuối cùng.

---

## 7. Những gì KHÔNG dùng dù hấp dẫn

| Thứ | Vì sao hấp dẫn | Vì sao không |
|---|---|---|
| Supabase | Auth + realtime + storage miễn phí | Ta đã có Postgres + NestJS. Thêm Supabase = 2 hệ auth, 2 nguồn user ID ⇒ không bao giờ đối soát được |
| PocketBase | 1 file backend, cực nhanh setup | **Đã archived** + Go ⇒ ngôn ngữ thứ 4 + không đủ cho ledger |
| MedusaJS | E-commerce sẵn | Game9K không bán hàng vật lý; marketplace cosmetic là P2 |
| Ghostfolio | Portfolio tracking | Đây là **đầu tư tài chính** — đúng thứ Game9K **không** làm (xem non-goals) |
| Cloudflare Workers cho toàn backend | Rẻ, edge | Không chạy được indexer gRPC long-lived, không có TCP tới PG pool hiệu quả |
| MinIO self-host | 61k star, S3 chuẩn | **Archived 2026-04** + AGPL. Dùng R2 hoặc SeaweedFS |

---

## 8. Kiểm lại số liệu

Số liệu trong file này có thể lệch sau vài tháng. Chạy lại:

```bash
bash scripts/audit-opensource.sh
```

Script in bảng stars/license/pushed_at cho toàn bộ repo trong danh sách, để phát hiện:
- repo đổi license (như Redis 7→8) → script **exit 1** nếu license khác bảng mong đợi
- repo bị archive → cột FLAGS hiện `ARCHIVED`
- repo ngừng commit > 12 tháng → đọc cột PUSHED

Kết quả lần chạy đầu (2026-11-18): 23 repo, license khớp 100%, **2 repo archived**
(`minio/minio`, `pocketbase/pocketbase`) — cả hai đều đã nằm trong danh sách "không dùng".

**Luật:** mỗi quý chạy lại một lần và ghi kết quả vào PR của quý đó.
License của dependency thay đổi là **sự kiện pháp lý**, không phải chuyện kỹ thuật.

---

## 9. Tài liệu liên quan

- [ADR-0015 — chọn open-source stack](../08-adr/ADR-0015-opensource-stack.md)
- [ADR-0016 — license compliance (Redis/MinIO/Grafana)](../08-adr/ADR-0016-license-compliance.md)
- [ADR-0017 — nâng Anchor lên 0.32.x](../08-adr/ADR-0017-anchor-version.md)
- [C4 model](../10-architecture/c4-model.md) — kiến trúc mà các repo này phục vụ
- [Roadmap](../07-delivery/roadmap.md) — sprint nào tích hợp cái gì
