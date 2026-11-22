# Game9K Launchpad — Product Requirements Document

| | |
|---|---|
| **Sản phẩm** | **Game9K Launchpad** — portal game + launchpad phiên bản (Solana) |
| **Phiên bản tài liệu** | v1.0 (AI-generated draft) |
| **Trạng thái gate** | 🟡 P01 AI-COMPLETE — chờ Product Owner ký ([`P01.signoff.md`](../gates/P01-signoff.md)) |
| **Owner** | Product Owner (chưa gán người — xem [Open Question Q-01](#11-assumptions--open-questions)) |
| **Ngày** | 2026-11-18 |
| **Framework** | AI-Agile P01 Requirement Intelligence ([cách vận hành](../00-framework/ai-agile-adoption.md)) |
| **Tham chiếu** | [Poki Developer Guide](https://developers.poki.com/guide/working-with-poki) · arena.io · pump.fun · Notcoin |

---

## 0. TL;DR cho người bận

Game9K là portal phân phối web game (đăng game HTML5, chơi trong iframe, kiếm tiền từ ads + IAP) **cộng** một launchpad trên Solana trong đó **đơn vị được launch là phiên bản game**. Mỗi version có: curve giá riêng, escrow ngân sách mở khoá theo milestone, bộ điểm uy tín riêng, và một phiên "arena" để người chơi đánh giá có trọng số.

Ba cơ chế chống lại thất bại đã biết của các sản phẩm tham chiếu:

1. **Chống bot snipe sớm (bệnh của pump.fun):** quyền mua trên curve bị **gate bởi lịch sử chơi thật** và **giới hạn theo epoch**; bán sớm chịu **exit fee tái phân phối về player pool của chính version đó**. Bot mua sớm rồi xả sẽ *tài trợ* cho người chơi thật.
2. **Chống xả lên đầu game thủ:** allocation của creator **vest theo play** — token không tồn tại cho tới khi cộng đồng chơi đủ. Không có cliff ẩn, không có unlock bất ngờ.
3. **Chống farm/airdrop nông (bệnh của Notcoin-clone):** emission chỉ mở khi version đạt **Traction Milestone**, và mỗi player bị cap theo version ⇒ phần thưởng chảy về người *thử version mới*, đúng mục tiêu tăng trưởng theo version.

---

## 1. Bối cảnh & cơ hội

### 1.1 Thị trường

Web game portal là thị trường lớn nhưng cấu trúc giá trị đang lệch: nền tảng giữ traffic và ad inventory, developer nhỏ (đặc biệt Đông Nam Á) nhận phần nhỏ và **không có cách nào huy động vốn cho từng bản cập nhật**. Ở chiều ngược lại, crypto launchpad cho phép huy động cực nhanh nhưng gần như không có tín hiệu chất lượng: ~98% token không hoàn thành curve, và phần lớn giá trị bị trích xuất bởi bot trước khi người dùng thật kịp tham gia.

Game9K đặt hai thị trường đó cạnh nhau và dùng **dữ liệu chơi thật** làm tài sản thế chấp cho dòng vốn.

### 1.2 Vì sao bây giờ

- Solana đủ rẻ & nhanh để làm micro-payout hàng tuần cho hàng chục nghìn player (chi phí < $0.001/tx).
- Token-2022 có **transfer hook** + **permanent delegate** ⇒ có thể cài logic vesting/giới hạn chuyển nhượng ngay ở tầng token, thay vì phải viết lại AMM.
- Mobile web gaming (Telegram mini-app) đã được Notcoin chứng minh có thể đạt hàng chục triệu người dùng không cần cài đặt.

### 1.3 Định vị một câu

> **Game9K = Poki (phân phối) × arena.io (rating theo version) × pump.fun (launch minh bạch) × Notcoin (tăng trưởng cộng đồng) — nhưng đơn vị kinh tế là VERSION và tài sản thế chấp là PLAY đã xác thực.**

---

## 2. Mục tiêu & phi mục tiêu

### 2.1 Mục tiêu 12 tháng (OKR)

| # | Objective | Key Result | Baseline → Target |
|---|---|---|---|
| O1 | Trở thành nơi dev Việt/SEA phát hành web game có doanh thu | KR1: số studio active phát hành ≥ 1 version/quý | 0 → 150 |
| | | KR2: số version được launch (curve hoặc free) | 0 → 600 |
| O2 | Chứng minh rating theo version đáng tin hơn review portal thường | KR1: % rating có proof-of-play ≥ 5 phút | — → ≥ 85% |
| | | KR2: tương quan rating ↔ D7 retention (Spearman ρ) | — → ≥ 0.5 |
| O3 | Chứng minh Version Bond không bị bóc lột bởi bot | KR1: % volume curve đến từ ví Tier ≥ 2 | — → ≥ 70% |
| | | KR2: median thời gian giữ của ví lãi nhiều nhất | — → ≥ 14 ngày |
| O4 | Tăng trưởng bền vững theo version | KR1: Verified Play Hours / tuần (north star) | 0 → 120k |
| | | KR2: % version mới đạt Traction Milestone 1 trong 30 ngày | — → ≥ 40% |
| O5 | Kinh tế đơn vị dương | KR1: contribution margin / 1k VPH | — → > 0 |
| | | KR2: cost/claim payout | — → < $0.02 |

### 2.2 Phi mục tiêu (Non-goals) — giai đoạn 1

- ❌ Không phát hành game native (iOS/Android); chỉ HTML5/WebGL/WASM.
- ❌ Không tự làm game; Game9K là bên phân phối & hạ tầng.
- ❌ Không mở curve cho **mọi** người ngay từ ngày 1 (permissioned launch — xem [ADR-0005](../08-adr/ADR-0005-permissioned-launch.md)).
- ❌ Không cung cấp dịch vụ lưu ký (custody) cho token của người dùng; chỉ embedded wallet không giữ private key.
- ❌ Không hứa lợi nhuận, không có "APY" marketing. Mọi tài liệu public phải qua review pháp lý ([ADR-0011](../08-adr/ADR-0011-legal-posture.md)).
- ❌ Không hỗ trợ game multiplayer real-time ở giai đoạn 1 (chỉ async leaderboard).

### 2.3 North-star & guardrail metrics

| Loại | Metric | Định nghĩa | Mục tiêu |
|---|---|---|---|
| **North star** | `VPH` — Verified Play Hours | Tổng phút chơi đã qua Risk Engine (xem §3.4), /60, theo tuần | 120k ở tháng 12 |
| Guardrail | `BotShare` | % VPH bị Risk Engine gắn nhãn `suspicious` | < 8% |
| Guardrail | `RatingTrust` | % rating có ≥ 5 phút play đã verify | ≥ 85% |
| Guardrail | `CreatorDumpRate` | % allocation creator được bán trong 7 ngày đầu sau unlock | < 10% |
| Guardrail | `PlayerRetentionD7` | % player quay lại trong 7 ngày | ≥ 22% |
| Guardrail | `P95 portal LCP` | Largest Contentful Paint, mobile 4G | < 2.5s |
| Guardrail | `ClaimSuccessRate` | % claim on-chain thành công lần đầu | ≥ 99% |

---

## 3. Cơ chế cốt lõi: 4 vòng lặp

Game9K không phải "portal có thêm token". Nó là **bốn vòng lặp khoá vào nhau**, mỗi vòng cho ăn vòng kế tiếp.

```
        ┌───────────────────────────── 1. PLAY ─────────────────────────────┐
        │  Player chơi version mới → telemetry → Proof-of-Play Weight (PoPW) │
        └───────────────┬───────────────────────────────────────────────────┘
                        │ PoPW (điểm uy tín) là *token quyền lực* trong mọi vòng sau
        ┌───────────────▼───────────── 2. RATE ─────────────────────────────┐
        │  Rating/review theo version, trọng số = PoPW → Version Score       │
        │  → Version Score là *tín hiệu chất lượng* cho vòng 3               │
        └───────────────┬───────────────────────────────────────────────────┘
                        │ Score + VPH là milestone có thể verify
        ┌───────────────▼───────────── 3. FUND ─────────────────────────────┐
        │  Version Bond: curve bán bond của version, gate theo PoPW/epoch     │
        │  → vốn vào escrow, mở khoá theo milestone, không phải theo lịch    │
        └───────────────┬───────────────────────────────────────────────────┘
                        │ vốn tài trợ version kế tiếp + trả thưởng player
        ┌───────────────▼───────────── 4. GROW ─────────────────────────────┐
        │  Emission theo season, chỉ mở khi version đạt Traction Milestone,   │
        │  cap theo player × version → kéo người chơi sang version MỚI       │
        └───────────────┬───────────────────────────────────────────────────┘
                        └────────► quay lại 1. (version kế tiếp, người chơi mới)
```

### 3.1 Vòng 1 — PLAY (đo lường trung thực)

**Mục tiêu:** biến "play" thành một đại lượng đo được, khó giả, và có thể dùng làm trọng số kinh tế.

- Game tích hợp **Game9K SDK** (API tương thích tập con Poki SDK ⇒ giảm chi phí port: `gameLoadingFinished`, `gameplayStart`, `gameplayStop`, `commercialBreak`, `rewardedBreak`, `measure`).
- SDK gửi **telemetry batch đã ký** (session key) mỗi 30s hoặc khi pause; payload ≤ 5KB.
- Server tính **PoPW** (§3.4) — không phải "số phút gửi lên", mà là điểm đã qua kiểm chứng độc lập.

**Acceptance:** một session chỉ được tính VPH khi có ≥ 2 tín hiệu độc lập (SDK heartbeat + server-side ad/analytics event) và không vi phạm anomaly rule.

### 3.2 Vòng 2 — RATE (uy tín có trọng số)

**Mục tiêu:** rating theo **version** (không phải theo game), và không thể bị review-bomb bởi người chưa chơi.

- Mỗi `version_id` có: `score_bayes` (Bayesian shrinkage), `score_raw`, `n_weighted`, histogram, `trend_7d`.
- **Trọng số rating** `w ∈ [0,1]` = hàm của PoPW: `w = 0` nếu không có play verified (bị đẩy sang "comment", không tính điểm).
- **Version diff view**: so sánh 2 version (`v1.4.2 → v1.5.0`): changelog, score delta, retention delta, top complaint tags.
- **Merkle anchor**: mỗi giờ publish root của snapshot rating lên on-chain (program `game9k_registry`) ⇒ chống sửa số liệu sau này.
- **Brigading defense:** burst detection theo (wallet age, PoPW distribution, rating variance, IP ASN clustering).

**Acceptance:** với 1 game nhận 200 rating trong 10 phút từ ví tạo cùng ngày → hệ thống giảm trọng số batch đó ≥ 80% và gắn cờ cho moderator.

### 3.3 Vòng 3 — FUND (Version Bond)

**Mục tiêu:** cho creator huy động vốn cho **một bản cập nhật cụ thể**, với nhà đầu tư được bảo vệ bởi cơ chế *không thể rút tiền trước khi giao hàng*.

Đơn vị: **Version Bond** — SPL token riêng cho mỗi version (mint do PDA của version kiểm soát), tổng cung cố định `1_000_000_000` đơn vị chia thành:

| Phần | % | Ghi chú |
|---|---|---|
| Curve (bán công khai) | 45% | bonding curve constant-product, virtual reserves |
| Player Reward Pool | 20% | trả cho người chơi thật của version (không bán được trên curve) |
| Creator (vest theo play) | 20% | mở khoá tuyến tính **chỉ khi** version đạt milestone tuần |
| Treasury/thanh khoản sau graduate | 10% | seed pool khi graduate |
| Team/Game9K | 5% | 12 tháng linear, 6 tháng cliff |

**Cơ chế chống bot & chống xả (chi tiết ở [anti-abuse-design](../09-tokenomics/anti-abuse-design.md)):**

1. **Play-gate + epoch cap:** epoch = 10 phút. **Global cap** 10% cung curve/epoch (chặn bơm vốn làm méo giá); **per-ví cap** 5% cung curve/epoch. Trong **24h đầu**, ví phải có **≥ 10 phút play verified** mới được mua (enforce on-chain, không chỉ API).
2. **Exit fee động:** bán trong 72h đầu hoặc từ ví Tier < 2 ⇒ phí 4% (thay vì 1%); **100% exit fee chảy vào Player Reward Pool của chính version đó** ⇒ bot xả = tài trợ player.
3. **Creator vest theo play:** allocation creator không phải "mở khoá theo lịch", mà theo `VPH × milestone`. Nếu version chết, token creator đơn giản **không tồn tại** ⇒ không thể xả.
4. **Escrow theo milestone:** số SOL huy động được **không** vào ví creator ngay. Nó nằm trong `game9k_escrow`, giải ngân theo milestone có thể kiểm chứng on-chain/off-chain (xem §5.5).
5. **Refund path:** nếu version không đạt Milestone 0 (build live) trong 14 ngày ⇒ bond holders được refund theo giá mua, trừ phí protocol.

**Curve tham số khởi điểm** (mô phỏng ở [tokenomics §7](../05-contracts/tokenomics.md#7-mô-phỏng--kiểm-chứng-tham-số)):

| Tham số | Giá trị khởi điểm | Lý do |
|---|---|---|
| `virtual_sol` | 60 SOL | 30 SOL (pump.fun) cho raise quá nhỏ (~$4.5k); 60 SOL ⇒ raise ~$11k, đủ cho 1 bản cập nhật thật |
| `virtual_tokens` | 1_073_000_000 | giữ nguyên hình dạng curve quen thuộc |
| `curve_supply` | 600_000_000 (60%) | 40% còn lại cho player reward + creator vest + LP |
| `graduation_real_sol` | 76.11 SOL | suy ra từ công thức; ràng buộc on-chain |
| `trade_fee_bps` | 100 (1%) | 50% protocol, 50% version treasury |
| `early_exit_fee_bps` | 400 (4%) | 72h đầu hoặc Tier < 2 |
| `epoch_cap_bps` | 50 (0.5% curve) | chống 1 ví hút hết curve |

### 3.4 Vòng 4 — GROW (emission có điều kiện chất lượng)

**Mục tiêu:** tăng trưởng *theo version*, không phải inflate điểm vô hạn (lỗi của các Notcoin-clone).

- **Season** = 2 tuần. Mỗi season có `emission_budget` tính bằng `$MPUMP` (token nền tảng, [tokenomics §2](../05-contracts/tokenomics.md#2-mpump-token-nền-tảng)).
- **Chỉ version đạt Traction Milestone** mới nhận emission weight (§5.6). Version rác không "hút" được ngân sách.
- **Quest theo version:** "chơi 15 phút version mới trong tuần này", "đánh giá có kèm ảnh chụp", "quay lại version đã bỏ sau 7 ngày". Phần thưởng cap theo `(player, version)`.
- **Sybil resistance:** Tier 0 không nhận token; Tier 2 mới nhận đủ; reward claim theo tuần, có thể gộp (batching) để giảm phí.
- **Burn/return:** emission không dùng hết quay lại treasury, không đốt mù.

---

## 4. Personas & JTBD

Chi tiết đầy đủ (kèm anti-persona và JTBD statements) ở [`personas-jtbd.md`](personas-jtbd.md).

| Persona | Mô tả ngắn | JTBD chính | Điều họ sợ |
|---|---|---|---|
| **Linh** — Indie dev VN (27) | Làm hyper-casual 1–2 người, doanh thu ads | "Ship version mới mà không cần xin vốn VC" | Bị portal khoá traffic / không được trả tiền |
| **Minh** — Studio lead (34) | 12 người, có 3 game live | "Biết version nào thực sự tốt hơn để dồn team" | Launchpad token làm loãng thương hiệu |
| **Khoa** — Player/Investor (22) | Chơi nhiều portal, có ví Solana | "Tìm game hay TRƯỚC khi nó viral, và được thưởng vì đã chơi thật" | Bị bot úp bô (mua đuổi rồi xả) |
| **Trang** — Player thuần (19) | Không biết crypto | "Chơi miễn phí, không cần hiểu ví" | Bị ép kết nối ví / bị bán dữ liệu |
| **Hải** — Moderator/Trust (30) | Vận hành nội dung | "Phân xử tranh chấp rating và takedown nhanh" | Bị kiện vì nội dung game |
| **Vy** — Compliance (31) | Pháp chế | "Không để sản phẩm thành sàn chứng khoán trá hình" | Vi phạm quy định VN/ EU |

---

## 5. Đặc tả chức năng theo module

Quy ước ID yêu cầu: `REQ-<module>-<số>`. Mỗi yêu cầu có mức ưu tiên MoSCoW và link tới story trong [backlog](backlog.md).

### M0 · Platform Core

| ID | Yêu cầu | MoSCoW |
|---|---|---|
| REQ-M0-001 | Đăng nhập bằng **Sign-In With Solana (SIWS)**: nonce challenge, verify ed25519, session JWT 15' + refresh 30d. | Must |
| REQ-M0-002 | Chế độ **guest** (không ví): chơi được, lưu tiến trình local, nâng cấp lên ví bất cứ lúc nào không mất dữ liệu. Bắt buộc — persona Trang. | Must |
| REQ-M0-003 | i18n `vi` (mặc định), `en`, `zh`, `id`; mọi chuỗi qua key, không hardcode. | Must |
| REQ-M0-004 | Feature flag theo (user cohort, version, region); có kill switch không cần deploy. | Must |
| REQ-M0-005 | Rate limit theo API key + wallet + IP; idempotency key bắt buộc cho mọi mutation tiền tệ. | Must |
| REQ-M0-006 | Audit log bất biến cho mọi hành động của moderator/admin (append-only + hash chain). | Must |

### M1 · Game Registry (studio, game, version, build)

| ID | Yêu cầu | MoSCoW |
|---|---|---|
| REQ-M1-001 | Studio profile: tên, logo, payout wallet (multisig khuyến nghị), KYC-lite state. | Must |
| REQ-M1-002 | Tạo `game` (metadata, category, tags, thumbnail 2 loại static/animated) và `version` (semver + build). | Must |
| REQ-M1-003 | Mỗi version gắn **build artifact** (hash SHA-256 của bundle) + danh sách external request ⇒ dùng cho moderation & integrity. | Must |
| REQ-M1-004 | **SDK compliance check**: tự động chạy Poki-style checker trên build (kích thước ≤ 8MB initial, 16:9, có gọi `gameLoadingFinished`, `gameplayStart/Stop`, không external request bị chặn). | Must |
| REQ-M1-005 | Version lifecycle: `draft → in_review → approved → live → paused → sunset`, mỗi transition có actor + lý do. | Must |
| REQ-M1-006 | Rollback tức thời về version trước nếu error rate > ngưỡng (auto-canary). | Should |
| REQ-M1-007 | Hỗ trợ game bundle self-host (CDN riêng của studio) với CSP allowlist. | Could |
| REQ-M1-008 | Changelog tự sinh từ git commit + dev điền "player-facing summary". | Should |

### M2 · Portal Discovery

| ID | Yêu cầu | MoSCoW |
|---|---|---|
| REQ-M2-001 | Home: "New Versions", "Trending Versions", "Top Rated by Verified Players", "Continue playing". | Must |
| REQ-M2-002 | Search theo tên game/studio/tag; gõ không dấu vẫn ra (tiếng Việt normalization). | Must |
| REQ-M2-003 | Game card hiển thị: thumbnail, tên, studio, **version hiện tại**, `score_bayes` + số rating có trọng số, VPH 7d, cờ "verified play". | Must |
| REQ-M2-004 | Trang game: list version (timeline), version nào live, changelog, rating theo version, chart VPH. | Must |
| REQ-M2-005 | Collections/curation do editor tạo (SEO surface). | Should |
| REQ-M2-006 | "Version feed": mỗi lần studio publish version mới, có item trong feed + landing page `/v/{game}/{version}`. | Must |
| REQ-M2-007 | Không hiển thị nội dung 18+/gambling; filter theo region policy. | Must |

### M3 · Play Runtime & Telemetry

| ID | Yêu cầu | MoSCoW |
|---|---|---|
| REQ-M3-001 | Iframe sandbox: `allow-scripts` không `allow-same-origin` khi khác origin; CSP nghiêm; postMessage protocol có nonce. | Must |
| REQ-M3-002 | SDK JS (≤ 12KB gzip) expose tập con Poki API + `game9k.earnReward()`; không chặn game nếu SDK fail (fail-open cho gameplay, fail-closed cho reward). | Must |
| REQ-M3-003 | Telemetry: batch 30s, gzip, chữ ký session key (ephemeral, rotate mỗi session), idempotent theo `batch_id`. | Must |
| REQ-M3-004 | Ad mediation: pre-roll/interstitial/rewarded; floor price theo region; đảm bảo "no ad during gameplay" như Poki. | Must |
| REQ-M3-005 | **Risk Engine**: chấm PoPW mỗi session; flags: `too_fast`, `impossible_input`, `asn_cluster`, `device_reuse`, `headless`, `background_tab`. | Must |
| REQ-M3-006 | Pause/resume chính xác: không tính phút khi tab hidden (Page Visibility API) hoặc khi không có input ≥ 3 phút (trừ idle-game có khai báo). | Must |
| REQ-M3-007 | Chơi offline/ mất mạng: buffer local ≤ 50 event, gửi lại khi online, server loại nếu quá hạn 10 phút (chống replay). | Should |

### M4 · Version Arena (rating theo version)

| ID | Yêu cầu | MoSCoW |
|---|---|---|
| REQ-M4-001 | Rating 1–5 **theo version**; review ≤ 1000 ký tự; tag lỗi (bug, balance, ads, performance, content). | Must |
| REQ-M4-002 | Trọng số theo PoPW, hiển thị minh bạch ("đánh giá này nặng 0.8 vì bạn đã chơi 42 phút"). | Must |
| REQ-M4-003 | Rating không có play verified ⇒ lưu thành `comment`, **không** ảnh hưởng score. | Must |
| REQ-M4-004 | Công thức điểm: Bayesian shrinkage về prior theo category; hiển thị raw + adjusted. | Must |
| REQ-M4-005 | Chống brigading: phát hiện burst, cohort mới, phân bố lệch; auto-discount batch + gắn cờ. | Must |
| REQ-M4-006 | Version diff view: so sánh 2 version (changelog, score delta, tag delta, VPH delta). | Should |
| REQ-M4-007 | Creator reply công khai cho review (tối đa 1 lần/review), không xoá được review. | Must |
| REQ-M4-008 | Merkle anchor snapshot rating mỗi giờ; API public trả `merkle_root` + proof. | Should |
| REQ-M4-009 | Leaderboard player theo tuần (theo VPH verified), reset theo season. | Should |
| REQ-M4-010 | Review chứa ảnh/video ngắn: upload vào object storage, moderate trước khi hiển thị. | Could |

### M5 · Version Bond Launchpad

| ID | Yêu cầu | MoSCoW |
|---|---|---|
| REQ-M5-001 | Tạo launch cho một version: chọn supply split, curve params trong biên cho phép, thời gian mở. Cần điều kiện: studio verified + version approved + playgate config. | Must |
| REQ-M5-002 | **Permissioned launch** giai đoạn 1: chỉ studio Tier Silver+ (xem [ADR-0005](../08-adr/ADR-0005-permissioned-launch.md)). | Must |
| REQ-M5-003 | Mua/bán trên curve với slippage guard, hiển thị **giá thực trả sau phí**, **price impact**, và "bạn sẽ nhận được bao nhiêu nếu bán ngay" (exit fee preview). | Must |
| REQ-M5-004 | Epoch cap + play gate (24h đầu) enforce on-chain, không chỉ ở API. | Must |
| REQ-M5-005 | Graduation → chuyển thanh khoản sang AMM pool (Game9K AMM hoặc Raydium CPMM), LP token burn hoặc lock 12 tháng. | Must |
| REQ-M5-006 | Escrow theo milestone: 3 milestone mặc định (M0 build live, M1 traction, M2 retention); giải ngân từng phần khi bằng chứng được verify. | Must |
| REQ-M5-007 | Refund path nếu fail M0 trong 14 ngày. | Must |
| REQ-M5-008 | Trang launch có: tiến độ curve, số ví unique (weighted theo tier), phân bố holder (top 10%), cảnh báo rủi ro bằng ngôn ngữ bình thường. | Must |
| REQ-M5-009 | Không cho phép mua bằng thẻ/fiat trong giai đoạn 1 (tránh tranh chấp chargeback + quy định). | Must |
| REQ-M5-010 | Cảnh báo "snipe risk" nếu < 60% volume từ ví Tier ≥ 2. | Should |

### M6 · Proof-of-Play Rewards

| ID | Yêu cầu | MoSCoW |
|---|---|---|
| REQ-M6-001 | PoPW calculator (off-chain, deterministic, versioned); mọi thay đổi công thức là một ADR + replay test. | Must |
| REQ-M6-002 | Quest engine: quest theo version/season; điều kiện máy kiểm được; phần thưởng cap `(player, version)`. | Must |
| REQ-M6-003 | Season scheduler: emission budget, snapshot cuối season, merkle claim tree. | Must |
| REQ-M6-004 | Traction Milestone gate: emission weight = 0 nếu version chưa đạt milestone. | Must |
| REQ-M6-005 | Claim on-chain theo merkle proof, hạn 90 ngày, hết hạn quay về treasury. | Must |
| REQ-M6-006 | Hiển thị "vì sao bạn nhận được X điểm" (breakdown từng dòng) — bắt buộc, chống khiếu nại. | Must |
| REQ-M6-007 | Streak/energy: **không** dùng tap-to-earn vô hạn; chỉ "daily quest" có nội dung (thử version mới). | Must |
| REQ-M6-008 | Chống multi-account: device graph + funding graph + behavior clustering; reward chỉ trả cho 1 identity/tín hiệu. | Must |

### M7 · Creator Console

| ID | Yêu cầu | MoSCoW |
|---|---|---|
| REQ-M7-001 | Dashboard: VPH, DAU/MAU, retention cohort theo version, revenue (ads/IAP), rating breakdown, ARPDAU. | Must |
| REQ-M7-002 | Publish wizard: validate build → SDK check → metadata → version note → submit review. | Must |
| REQ-M7-003 | A/B version: route traffic % theo version, so sánh retention/ARPDAU có ý nghĩa thống kê (hiển thị CI). | Should |
| REQ-M7-004 | Payout statement: kỳ, doanh thu, share, phí, thuế, trạng thái; export CSV. | Must |
| REQ-M7-005 | Cảnh báo chất lượng: "rating version mới giảm 0.6 so với version trước, 62% tag `performance`". | Should |
| REQ-M7-006 | Quản lý escrow: xem milestone, bằng chứng, yêu cầu giải ngân. | Must |

### M8 · Moderation & Trust

| ID | Yêu cầu | MoSCoW |
|---|---|---|
| REQ-M8-001 | Hàng đợi review: game mới, version mới, review bị report, tranh chấp payout. | Must |
| REQ-M8-002 | Takedown: tức thời (DMCA/CSAM/illegal) + trong 24h (policy khác); mọi takedown có record + appeal. | Must |
| REQ-M8-003 | Phân loại nội dung bằng AI (hình ảnh game, mô tả, review) + human confirm cho case biên. | Must |
| REQ-M8-004 | Dispute payout: creator khiếu nại số liệu VPH; SLA 5 ngày làm việc; kết quả công khai dạng ẩn danh. | Should |
| REQ-M8-005 | Công bố **Transparency Report** hàng quý (số takedown, số account bị ban, số token bị flag). | Should |

### M9 · Wallet & Payout

| ID | Yêu cầu | MoSCoW |
|---|---|---|
| REQ-M9-001 | Embedded wallet (không custody key): tạo/import, social recovery tuỳ chọn. | Must |
| REQ-M9-002 | Creator payout: USDC qua on-chain (khuyến nghị) hoặc off-ramp partner cho VN; KYC theo ngưỡng. | Must |
| REQ-M9-003 | Player reward claim: batching, sponsored fee (fee payer = protocol) cho lần claim đầu. | Must |
| REQ-M9-004 | Sổ cái kép (double-entry) off-chain cho mọi khoản phải trả; đối soát on-chain hàng ngày. | Must |
| REQ-M9-005 | Không lưu private key server-side; nếu dùng session key thì scope hẹp + TTL ≤ 1h. | Must |

### M10 · Indexer & Data Platform

| ID | Yêu cầu | MoSCoW |
|---|---|---|
| REQ-M10-001 | Indexer đọc Geyser/Yellowstone, replay được từ slot bất kỳ, idempotent theo `(signature, instruction_index)`. | Must |
| REQ-M10-002 | Read model Postgres cho UI (holder, trade, curve state, claim status) cập nhật < 3s p95. | Must |
| REQ-M10-003 | OLAP ClickHouse cho funnel/retention/cohort; raw event immutable 13 tháng. | Must |
| REQ-M10-004 | Public Transparency API: mọi trade của bond, mọi giải ngân escrow, mọi snapshot rating (signed). | Must |
| REQ-M10-005 | Reorg handling: chỉ finalize khi ≥ 32 slot commitment (`confirmed` + safety window). | Must |

---

### M11 · Project Dossier (Hồ sơ dự án)

Tài liệu của studio cho một game: white paper công nghệ, kiến trúc, pitch deck, báo cáo bảo mật.
Chia sẻ **có kiểm soát** (kiểu DocSend) — không phải upload file rồi để đó.

| ID | Yêu cầu | MoSCoW |
|---|---|---|
| REQ-M11-001 | Studio tạo tài liệu thuộc **một game** của mình, gồm `kind` (white paper / kiến trúc / pitch deck / báo cáo bảo mật / báo cáo traction), tiêu đề, tóm tắt. | Must |
| REQ-M11-002 | Upload PDF ≤ 40MB: kiểm **magic bytes** (không tin `Content-Type`), băm SHA-256, đếm trang, lưu phiên bản mới thay vì ghi đè. | Must |
| REQ-M11-003 | Vòng đời `draft → in_review → approved → live → sunset`; **chỉ `live` mới tạo được link**. Admin duyệt; studio **không** tự duyệt được. | Must |
| REQ-M11-004 | Link chia sẻ 3 chế độ: `public` (ai có link), `email` (nhập email + mã xác thực), `private` (chỉ email được mời + mã xác thực). | Must |
| REQ-M11-005 | Lớp cộng thêm cho mọi chế độ: passcode, hạn dùng, giới hạn lượt xem, allowlist, blocklist (blocklist thắng mọi chế độ). | Must |
| REQ-M11-006 | Token của link **chỉ hiện một lần**; DB chỉ lưu `sha256(token)`. Cùng nguyên tắc cho passcode (salt + hash). | Must |
| REQ-M11-007 | **Watermark động** trên mọi trang: email người xem + thời điểm + **mã phiên duy nhất**. Không chứa IP thô. | Must |
| REQ-M11-008 | Tra ngược từ mã watermark ra email/phiên/link/thời lượng đọc — **chỉ role admin**, và mỗi lần tra ghi audit. | Must |
| REQ-M11-009 | **Kill switch** thu hồi mọi link còn sống của một tài liệu trong một thao tác. | Must |
| REQ-M11-010 | Tắt tải xuống và in ở mức mặc định; bật tải xuống phải là hành động rõ ràng của chủ tài liệu và được ghi audit. | Should |
| REQ-M11-011 | Analytics theo trang: lượt xem, thời gian đọc, tỉ lệ đọc hết — chỉ chủ tài liệu và admin thấy. | Should |
| REQ-M11-012 | Hồ sơ công khai của game chỉ liệt kê tài liệu `live`; **không** trả về link, token hay đường dẫn storage. | Must |
| REQ-M11-013 | Nếu cần mức bảo vệ cao hơn (watermark đốt vào pixel), render PDF thành ảnh ở server — quyết định ghi ở [ADR-0018](../08-adr/ADR-0018-document-drm-posture.md). | Could |

> **Điều không hứa:** không có cách nào chặn screenshot trên web. Mục tiêu của M11 là **mọi bản rò rỉ đều truy được về người đã mở**, không phải "không copy được". Xem [ADR-0018](../08-adr/ADR-0018-document-drm-posture.md).

## 6. Yêu cầu phi chức năng (tóm tắt — chi tiết ở P05)

| Nhóm | Yêu cầu | SLO |
|---|---|---|
| Hiệu năng | Portal LCP p95 < 2.5s mobile 4G; API p95 < 300ms (read), < 800ms (write) | [NFR-P-01](../06-nfr/nfr-spec.md#21-hiệu-năng) |
| Khả dụng | Portal 99.9%/tháng; API 99.9%; claim 99.95% (batch retry) | NFR-A-01 |
| On-chain | Trade confirm p95 < 6s; claim confirm p95 < 20s; không có instruction panic | NFR-C-01 |
| Bảo mật | OWASP ASVS L2; STRIDE đầy đủ; không secret trong repo | [threat-model](../06-nfr/threat-model.md) |
| Tuân thủ | GDPR, COPPA-style cho < 13, luật VN về tài sản mã hoá, App Store 3.1.1 | [ADR-0011](../08-adr/ADR-0011-legal-posture.md) |
| Chi phí | Infra < $0.9 / 1k VPH; on-chain cost/claim < $0.02 | [WAF](../06-nfr/waf-review.md) |
| Khả năng chịu lỗi | Region failover RTO 30', RPO 5'; indexer replay ≤ 24h | runbook |

---

## 7. Kiến trúc thông tin & luồng người dùng (P02 preview)

Sáu luồng bắt buộc phải click được trong prototype:

1. **Play** — Home → game → version → chơi (guest) → hết màn → ad → tiếp tục.
2. **Rate** — chơi 8 phút → prompt rating → gửi → thấy điểm thay đổi + trọng số.
3. **Fund** — xem version mới → launch page → mua bond (curve) → thấy vesting/escrow.
4. **Earn** — vào season → quest "try new version" → hoàn thành → nhận điểm → claim.
5. **Publish** — studio → wizard → upload build → SDK check fail → sửa → submit.
6. **Trust** — moderator → xem batch rating bị flag → quyết định → audit log.

Chi tiết: [`user-flows.md`](../02-ux/user-flows.md) · [`screen-specs.md`](../02-ux/screen-specs.md) · prototype: [`prototype/index.html`](../../prototype/index.html).

---

## 8. Mô hình doanh thu

| Nguồn | Cách tính | Chia |
|---|---|---|
| **Ad revenue** (interstitial/rewarded) | eCPM × impression, mediation | Creator 70% / Game9K 30% (traffic nội bộ); 100% creator nếu self-sourced (giống Poki) |
| **IAP** (game pass, cosmetic) | Game9K Payments | Creator 85% / Game9K 15% |
| **Curve trade fee** | 1% mỗi trade | 50% protocol, 50% version treasury (chảy vào player reward pool) |
| **Exit fee** | 4% (điều kiện) | 100% → Player Reward Pool của version |
| **Graduation fee** | 2% lượng SOL migrate | 100% protocol (trả hạ tầng + audit) |
| **Creator subscription** | Creator Pro: analytics nâng cao, A/B, self-host bundle | SaaS |

Nguyên tắc: **không** lấy tiền từ phía người chơi để trả cho nhà đầu tư. Player reward pool đến từ ad/IAP revenue share + exit fee, **không** từ phát hành vô hạn `$MPUMP`.

---

## 9. Rủi ro & giảm thiểu (top)

| # | Rủi ro | Xác suất | Tác động | Giảm thiểu |
|---|---|---|---|---|
| R1 | Bond bị coi là chứng khoán ở một số nước | Trung bình | Cao | Không cam kết lợi nhuận; bond = quyền nhận % revenue share **có điều kiện**, geo-fence, legal opinion trước GA ([ADR-0011](../08-adr/ADR-0011-legal-posture.md)) |
| R2 | Sản phẩm lợi suất (dòng riêng) bị coi là quản lý quỹ — cần giấy phép CIMA/SIBA | **Cao** | Cao | Không tự vận hành: chỉ phân phối giao thức đã có giấy phép; không dùng tên "Foundation" cho thực thể thương mại ([ADR-0024](../08-adr/ADR-0024-san-pham-loi-suat-tach-roi.md), [ADR-0025](../08-adr/ADR-0025-game9k-foundation-san-pham-loi-suat.md)) |
| R2 | Bot vẫn lách được PoPW | Cao | Cao | Nhiều tín hiệu độc lập + human sampling 0.5% + payout delay 7 ngày + clawback |
| R3 | Creator rút escrow rồi bỏ dự án | Trung bình | Cao | Escrow theo milestone, không có "upfront", refund path |
| R4 | Rating bị mua bán (review farm) | Cao | Trung bình | Trọng số PoPW + brigading detection + merkle audit |
| R5 | Game bên thứ ba chứa nội dung vi phạm | Trung bình | Cao | Scan + human review + takedown SLA + bảo hiểm pháp lý |
| R6 | Chi phí on-chain tăng đột biến | Thấp | Trung bình | Batch claim, priority fee budget, fallback claim weekly |
| R7 | Apple/Google chặn mini-app có token | Trung bình | Trung bình | Web-first, không phát hành app store giai đoạn 1 |
| R8 | Thanh khoản bond sau graduation quá mỏng | Cao | Trung bình | Lock LP 12 tháng + market maker nhẹ + cảnh báo công khai |
| R9 | Phụ thuộc 1 RPC provider | Thấp | Cao | Multi-provider + self-host validator cho indexer |
| R10 | Team không đủ năng lực audit Anchor | Trung bình | Cao | Audit ngoài bắt buộc trước mainnet + Trident fuzz |
| R12 | White paper bị rò rỉ / copy trước khi gọi vốn xong | Cao | Trung bình | Watermark động theo phiên + thu hồi tức thì + truy vết ([M11](#m11--project-dossier-hồ-sơ-dự-án), [ADR-0018](../08-adr/ADR-0018-document-drm-posture.md)). **Không** hứa chặn được screenshot — chỉ hứa truy được nguồn |
| **R11** | **Nới play-gate / epoch cap để tăng volume ngắn hạn** — đây là rủi ro **tự gây ra**, không phải từ thị trường | **Cao** | **Cao** | Xem giải thích dưới. Play-gate và epoch cap là **ràng buộc kỹ thuật on-chain, không phải tham số kinh doanh**. Muốn nới = phải upgrade program qua Squads 4/7 + 48h timelock ⇒ **có người ký tên và có thời gian suy nghĩ**. Không có "nút tắt" nào trên dashboard |

### Vì sao R11 lại là rủi ro **số 1 về mặt kinh doanh** (giải thích cho người không làm kỹ thuật)

**Bối cảnh — một đối thủ đã thử cách ngược lại và thất bại có số liệu:**

Virtuals Protocol (AI agent launchpad trên Base) chọn cách **"thêm hạ tầng thay vì đặt cổng"**.
Khi thấy tỷ lệ dự án chết cao, họ xây thêm: agent thuê agent (Agent Commerce Protocol),
ví và thẻ cho agent (EconomyOS), chuẩn thanh toán cho máy (x402). Rất nhiều hạ tầng, rất nhiều kỹ thuật.

Kết quả công khai: **1.233 agent đã "tốt nghiệp" (graduate), 85% chết hoặc gần chết, chỉ 6 agent vượt $1M vốn hoá.**

```
Virtuals:  mở vốn  →  ai cũng vào được  →  85% chết  →  thêm hạ tầng  →  vẫn chết
Game9K:  đặt cổng  →  chỉ người chơi thật vào  →  ít dự án hơn  →  nhưng sống
```

**Điều này nghĩa là gì với một người làm kinh doanh?**

Hãy hình dung Game9K như một **quỹ đầu tư nhỏ cho game**. Bạn có hai lựa chọn:

| Cách A — "mở cửa tự do" (kiểu Virtuals) | Cách B — "có điều kiện" (Game9K) |
|---|---|
| Ai có tiền cũng mua được | Phải chơi thật ≥ 10 phút mới mua được |
| Số dự án gọi vốn được: **nhiều** | Số dự án gọi vốn được: **ít hơn** |
| Nhìn bề ngoài: sôi động, volume cao | Nhìn bề ngoài: ít sôi động hơn |
| Nhưng: **85% người mua mất tiền** | Nhưng: người mua là **người thật đã trải nghiệm** |
| Người mua lần 2: **gần như không có** | Người mua lần 2: **có, vì họ tin dữ liệu** |

Cách A tạo ra **doanh thu quý đầu tốt hơn và doanh thu các quý sau tệ hơn**. Cách B ngược lại.
Với một nền tảng cần sống 5 năm, Cách B là lựa chọn đúng — nhưng nó **luôn bị cám dỗ phá bỏ**,
vì có một lúc nào đó trong tháng, ai đó sẽ nói: *"nới điều kiện ra một chút thì volume tăng 3 lần"*.

**Vì sao rủi ro này đặc biệt nguy hiểm:** người đề xuất nới sẽ **đúng trong ngắn hạn**.
Volume tăng thật. Số liệu đẹp thật. Hậu quả chỉ hiện ra 2–3 quý sau, khi người mua thua lỗ bỏ đi
và không ai quay lại. Lúc đó không sửa được nữa, vì **niềm tin đã mất**.

**Cách Game9K tự khoá tay mình (quan trọng nhất):**

| Cơ chế | Tác dụng kinh doanh |
|---|---|
| Play-gate nằm **on-chain**, không ở UI | Muốn nới phải sửa code đã deploy, không phải sửa một con số trong config |
| Nâng cấp program qua **Squads 4/7 + timelock 48h** | Cần 4 trong 7 người ký. Không thể "sửa nhanh lúc 2h sáng" |
| Program **immutable sau 90 ngày** | Sau 90 ngày, **không ai** nới được — kể cả founder (ADR-0007) |
| Tham số khoá bằng **file mô phỏng có test** | Đổi tham số ⇒ phải chạy `sim/tokenomics_sim.py`, phải pass S1–S9. Không đổi bằng cảm tính |

> **Câu một dòng để đưa vào slide gọi vốn:**
> *"Chúng tôi không hứa sẽ không bao giờ nới điều kiện. Chúng tôi làm cho việc đó **không thể làm một mình, không thể làm nhanh, và sau 90 ngày là không thể làm nữa**."*

---

## 10. Chỉ số thành công theo giai đoạn

| Giai đoạn | Cửa kiểm | Điều kiện đi tiếp |
|---|---|---|
| **Alpha** (closed, 30 studio) | Chất lượng | 100% version publish qua được SDK check; 0 sự cố mất tiền |
| **Beta** (public, không token thật) | Niềm tin | RatingTrust ≥ 80%; BotShare < 12%; NPS creator ≥ 30 |
| **GA Phase 1** (bond thật, permissioned) | Kinh tế | 20 launch; median graduation time < 72h; không có exploit |
| **GA Phase 2** (mở quyền launch) | Bền vững | Contribution margin > 0 trong 2 quý liên tiếp |

---

## 11. Assumptions & Open Questions

Mọi giả định phải có **người quyết** và **ngày quyết**. AI không tự chốt các mục này.

| ID | Giả định / câu hỏi | Ảnh hưởng | Owner | Trạng thái |
|---|---|---|---|---|
| A-01 | Người dùng sẵn sàng chơi trong iframe có ad, không cần app | toàn bộ | PO | Giả định, kiểm ở Alpha |
| A-02 | Creator VN chấp nhận nhận USDC on-chain thay vì chuyển khoản | M9 | PO + Finance | Cần xác nhận |
| A-03 | Có thể dùng API tương thích Poki mà không vi phạm điều khoản của Poki | M3 | Legal | Cần legal review — **rủi ro cao** |
| A-04 | Player chấp nhận thời gian vest 30 ngày cho reward | M6 | PO | Giả định |
| Q-01 | Ai là Product Owner chính thức? | gate P01 | Founder | **BLOCKING** |
| Q-02 | Có phát hành `$MPUMP` ở GA Phase 1 hay chỉ dùng USDC + điểm off-chain? | tokenomics | Founder + Legal | Mở |
| Q-03 | Curve chạy trên AMM riêng hay Raydium CPMM sau graduate? | M5 | Architect | Mở |
| Q-04 | Có cho phép studio tự host bundle (self-host) ở phase 1? | M1 | Architect | Mở |
| Q-05 | Ngưỡng KYC cho creator payout? | M9 | Compliance | Mở |
| Q-06 | Có cần giấy phép trò chơi điện tử trực tuyến tại VN cho portal? | Legal | Compliance | **BLOCKING cho GA** |
| Q-07 | Có mở cho thị trường ngoài VN/SEA ở phase 1? | GTM | PO | Mở |

> **Quy tắc:** bất kỳ mục `BLOCKING` chưa đóng ⇒ gate P01 **không được ký**, và P04 không được deploy mainnet.

---

## 12. Phụ lục

- **A. Traceability matrix:** [`backlog.md#4-traceability`](backlog.md#4-traceability-req--story--screen--api)
- **B. BDD features:** [`bdd/`](bdd/) — 8 feature files, phủ 6 luồng chính
- **C. Thuật ngữ:** [`glossary.md`](glossary.md)
- **D. Đối chiếu sản phẩm tham chiếu:** [`competitive-reference.md`](competitive-reference.md) — Poki / arena.io / pump.fun / Notcoin: học gì, **không** copy gì
