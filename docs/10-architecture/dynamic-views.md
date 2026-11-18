# C4 · Dynamic Views

> C4 bổ sung: **sơ đồ động** trả lời "một luồng chạy qua những container nào, theo thứ tự nào".
> Static diagram không cho thấy thứ tự, timeout, và điểm có thể fail.
>
> Mỗi view gắn với một **user flow** ở [`user-flows.md`](../02-ux/user-flows.md) và các BDD scenario tương ứng.

---

## D1 · Player chơi game (guest, không ví)

**Flow:** [F1](../02-ux/user-flows.md) · **BDD:** `PLAY-01`, `PLAY-05` · **Màn hình:** SCR-01 → SCR-02

```
Player      Portal       Play Runtime    Ingest      Valkey     Risk        CH        PG
  │           │              │             │           │         │          │        │
  ├─GET /────▶│              │             │           │         │          │        │
  │◀─HTML─────┤              │             │           │         │          │        │
  ├─click game▶              │             │           │         │          │        │
  │           ├─POST /play-sessions───────▶│           │         │          │        │
  │           │  (guest, fingerprint)      │           │         │          │        │
  │           │──────────────────────────────────────────────────────────────▶ insert │
  │◀─session_key + iframe url──────────────┤           │         │          │        │
  │           │              │             │           │         │          │        │
  ├────load iframe──────────▶│             │           │         │          │        │
  │           │              ├─gameLoadingFinished()   │         │          │        │
  │           │              ├─gameplayStart()         │         │          │        │
  │           │              │             │           │         │          │        │
  │           │              ├─batch 30s (signed)─────▶│         │          │        │
  │           │              │             ├─verify sig│         │          │        │
  │           │              │             ├─dedupe (sig|play_id)│          │        │
  │           │              │             ├─XADD ─────▶│         │          │        │
  │           │              │             │           ├─consume▶│          │        │
  │           │              │             │           │         ├─PoPW ────▶│ insert │
  │           │              │             │           │         │          │        │
  │◀── gameplayStop() ───────┤             │           │         │          │        │
  │           │◀─session summary (sync)─────┤           │         │          │        │
```

| Bước | Có thể fail ở đâu | Người dùng thấy gì |
|---|---|---|
| `POST /play-sessions` | API 5xx | "Không vào được game, thử lại" + retry |
| iframe load | Build 404 / CSP block | "Game không tải được" (không phải lỗi người chơi) |
| telemetry batch | Mất mạng | **Không hiện gì** — buffer localStorage, gửi lại |
| Valkey down | Ingest 503 | Game **vẫn chơi tiếp**; telemetry mất ⇒ PoPW thấp. **Chấp nhận được** |

**Quyết định thiết kế quan trọng:** telemetry fail **không** chặn gameplay.
Ngược lại (chặn chơi để đảm bảo đo) sẽ phá sản phẩm. Đây là lý do PoPW phải tính theo
"đã xác thực được bao nhiêu", không phải "đã ghi nhận được bao nhiêu".

---

## D2 · Player đánh giá version (có PoPW)

**Flow:** [F2](../02-ux/user-flows.md) · **BDD:** `RATE-01`, `RATE-02`, `RATE-04` · **Screen:** SCR-04

```
Player      Portal        API          Risk       PG         Chain
  │           │            │            │          │           │
  ├─mở rating sheet────────▶│           │          │           │
  │           │            ├─GET /versions/{id}/score───────────▶│
  │◀─score + n + trust──────┤            │          │           │
  │           │            ├─GET /me/play-proof───────────────▶│
  │◀─"bạn đã chơi 42', weight 0.73"──────┤          │           │
  ├─submit 4★ + 3 tag─────▶│            │          │           │
  │           │            ├─check: đã chơi ≥ 10'? │           │
  │           │            ├─check: 1 rating/version/30 ngày?   │
  │           │            ├─tính weight = f(PoPW, account_age,│
  │           │            │   device_history)   │          │           │
  │           │            ├─INSERT ratings ─────▶│          │           │
  │           │            ├─UPDATE version score (Bayesian)──▶│           │
  │◀─"Đã ghi, ảnh hưởng +0.03 điểm"───────┤          │           │
  │           │            │            │          │           │
  │  (mỗi giờ, Temporal)   │            │          │           │
  │           │            ├─build merkle root ────────────────▶ anchor_rating_root
```

| Luật | Lý do |
|---|---|
| **Không chơi đủ → chỉ comment, không tính điểm** | Chống review bomb không cần chơi |
| **1 rating / version / 30 ngày** | Chống lạm dụng bằng cách sửa rating liên tục |
| **Điểm dùng công thức Bayesian, không trung bình cộng** | Version có 3 rating 5★ không được xếp trên 500 rating 4.6★ |
| **Merkle root neo on-chain mỗi giờ** | Studio không thể nói "portal sửa điểm của tôi" |

**Điểm dễ hiểu sai:** rating **không** ảnh hưởng đến việc launch có được mở hay không.
Đó là hai đường tách biệt — đúng như yêu cầu "không để tiền quyết định điểm".
Xem [ADR-0001](../08-adr/ADR-0001-modular-phase-loop.md) và PRD §3.

---

## D3 · Investor mua token trên curve

**Flow:** [F4](../02-ux/user-flows.md) · **BDD:** `FUND-02`, `FUND-04` · **Screen:** SCR-10

```
Investor    Portal       API         RPC        Curve Prog      Ingest
  │           │            │           │            │            │
  ├─mở launch page────────▶│           │            │            │
  │           │            ├─GET /launches/{id}─────────────────▶ │
  │◀─curve % + play-gate status────────┤            │            │
  ├─nhập 1 SOL, bấm Buy───▶│           │            │            │
  │           │            ├─quote: tokens, fee, price impact      │
  │◀─"nhận 17.4M token, phí 0.01, impact 2.1%"──────────────────── │
  ├─confirm───────────────▶│           │            │            │
  │           │            ├─build unsigned tx (play-gate proof)  │
  │◀─serialized tx──────────────────────┤            │            │
  │           │            │           │            │            │
  ├────────sign in wallet──────────────▶│            │            │
  ├────────send tx───────────────────────────────▶  │            │
  │           │            │           │            ├─check play-gate on-chain
  │           │            │           │            ├─check epoch cap
  │           │            │           │            ├─check wallet cap
  │           │            │           │            ├─sell tokens from vault
  │           │            │           │            └─emit TradeEvent
  │           │            │           │            │            │
  │           │◀──────Geyser: TradeEvent────────────────────────┤
  │           │            │           │            │  (indexer) │
  │◀─"Thành công: 17.4M token"──────────┤            │            │
```

| Điều có thể xảy ra | Hành vi |
|---|---|
| Ví chưa chơi đủ 10 phút | Tx **fail on-chain** với `E_PLAY_GATE_NOT_SATISFIED` — **không** bị chặn ở UI |
| Vượt wallet cap epoch | Fail với `E_WALLET_EPOCH_CAP_EXCEEDED`, UI đã cảnh báo trước |
| Slippage vượt | Fail `E_SLIPPAGE_EXCEEDED` |
| Người dùng ký xong nhưng không gửi | UI poll `getTransactionStatus` theo signature |
| Indexer lag | UI hiển thị "đang đồng bộ", **không** hiển thị số liệu cũ như mới |

**Vì sao UI không chặn trước?** Vì chặn ở UI là **có thể bypass** — người dùng gọi RPC trực tiếp.
Play-gate **phải** nằm on-chain. UI chỉ hiển thị để tránh người dùng trả phí cho một tx chắc chắn fail.

---

## D4 · Studio publish version

**Flow:** [F5](../02-ux/user-flows.md) · **BDD:** `PUBLISH-03`, `PUBLISH-04`, `PUBLISH-05` · **Screen:** SCR-22 → SCR-24

```
Studio      Console       API         R2        Ingest      PG       Chain
  │           │            │           │          │          │         │
  ├─upload zip────────────▶│           │          │          │         │
  │           │            ├─validate: size ≤ 8MB, zip valid      │         │
  │           │            ├─PUT bundle─────────────────▶│          │         │
  │           │            ├─hash bundle (sha256)       │          │         │
  │           │            ├─INSERT versions(draft)───▶│─────────▶│         │
  │◀─"uploaded, hash 0x…"──┤            │          │          │         │
  │           │            │           │          │          │         │
  ├─run compliance check──▶│           │          │          │         │
  │           │            ├─static scan: external requests? SDK calls?   │
  │           │            ├─headless load + intercept network            │
  │◀─"3 cảnh báo: 1 CDN ngoài, thiếu gameplayStop, img > 2MB"────────────│
  ├─fix + resubmit────────▶│           │          │          │         │
  ├─submit for review─────▶│           │          │          │         │
  │           │            ├─INSERT moderation_case────▶│────────▶│         │
  │           │            ├─register_version on-chain (metadata hash)───▶│
  │◀─"chờ duyệt"───────────┤            │          │          │         │
  │           │            │           │          │          │         │
  │  (moderator duyệt — Trust Console)  │          │          │         │
  │           │            ├─publishVersion ─────▶│─────────▶│         │
  │           │            ├─publish merkle/metadata on-chain───▶│         │
  │◀─"live"────────────────┤            │          │          │         │
```

| Luật | Lý do |
|---|---|
| **Kiểm tra kích thước + SDK trước khi upload xong** | Để studio biết ngay, không chờ moderator |
| **Bundle hash lưu cả on-chain** | Người chơi verify được build họ đang chơi |
| **Compliance check tự động, nhưng quyết định là người** | AI đề xuất, moderator quyết ([HITL](../00-framework/ai-agile-adoption.md)) |
| **Publish = 2 bước (draft → live)** | Rollback cần có version cũ để quay về |

---

## D5 · Claim thưởng mùa

**Flow:** [F6](../02-ux/user-flows.md) · **BDD:** `REWARD-08`, `REWARD-09` · **Screen:** SCR-14

```
Player      Portal       API         PG       Temporal    Rewards Prog   RPC
  │           │            │          │          │            │          │
  │  (cuối mùa)            │          │          │            │          │
  │           │            │          │          ├─settle season            │
  │           │            │          │◀─────────┤ tính VPH/player          │
  │           │            │          │          ├─build merkle tree        │
  │           │            │          │          ├─anchor root on-chain────▶│
  │           │            │          │          │            │          │
  ├─mở /rewards───────────▶│          │          │            │          │
  │◀─"mùa 3: bạn được 1,240 điểm"─────┤          │            │          │
  ├─bấm Claim─────────────▶│          │          │            │          │
  │           │            ├─check claim window mở?               │          │
  │           │            ├─build claim tx (merkle proof)        │          │
  │◀─tx để ký──────────────┤          │          │            │          │
  ├───sign + send──────────────────────────────────────────────▶ │          │
  │           │            │          │          │            ├─verify proof on-chain
  │           │            │          │          │            ├─mint token
  │           │            │          │          │            └─emit ClaimEvent
  │◀─"đã nhận"─────────────────────────┤          │            │          │
```

| Luật | Lý do |
|---|---|
| **Merkle proof, không phải danh sách** | 40k người chơi × 1 claim = không thể ghi từng dòng on-chain |
| **Cửa sổ claim có hạn (90 ngày)** | Token không ai claim sẽ bị khoá về treasury theo rule công bố |
| **Không claim thay người khác** | Mint đi thẳng vào ví người chơi, không qua server |
| **Pool thiếu ⇒ không mở claim** | Kiểm tra trước khi anchor root, không để người chơi ký tx fail |

---

## D6 · Indexer phát hiện reorg / lag

Đây là luồng **sự cố**, không phải luồng người dùng. Quan trọng ngang các luồng trên.

```
Indexer        PG          Prometheus      Alertmanager     On-call
   │            │              │                │              │
   ├─nhận slot 250,000,000     │                │              │
   ├─thấy slot < checkpoint ⇒ reorg  │           │              │
   ├─KHÔNG ghi; rollback về checkpoint cuối finalized │          │
   ├─export metric indexer_lag_seconds─▶│        │              │
   │            │              ├─lag > 60s ──────▶│              │
   │            │              │                ├─A07 (P0) ────▶│
   │            │              │                │              ├─freeze launch (feature flag)
   │            │              │                │              ├─kiểm tra chữ ký
   │            │              │                │              └─runbook §2
```

**Quyết định:** indexer **không** tự sửa số liệu khi lag. Nó dừng và báo.
Lý do: tự "đoán" trạng thái đúng là cách tạo ra số liệu sai mà không ai biết.
Xem [runbook §2](../07-delivery/runbook.md) và alert A07.

---

## Tổng hợp: luồng nào phụ thuộc cái gì

| Luồng | Phụ thuộc cứng | Nếu phụ thuộc chết |
|---|---|---|
| D1 Play | PG, Valkey | PG chết ⇒ không vào được game. Valkey chết ⇒ chơi được, mất telemetry |
| D2 Rating | PG, Risk | Risk chết ⇒ rating vẫn ghi nhưng weight mặc định thấp (an toàn) |
| D3 Buy | RPC, Curve program, PG | RPC chết ⇒ không mua được (không thể workaround, on-chain là bắt buộc) |
| D4 Publish | R2, PG, Chain | R2 chết ⇒ không upload được, nhưng version cũ vẫn chạy |
| D5 Claim | RPC, Rewards program, PG | RPC chết ⇒ không claim; **không có hạn chót ngay** nên chờ được |
| D6 Indexer | Geyser, PG | Geyser chết ⇒ số liệu đứng, alert A07 |
