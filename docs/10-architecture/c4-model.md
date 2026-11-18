# C4 Architecture — MetaPump

> **P05 artifact**, dựa trên [Structurizr C4 model](https://c4model.com) (Simon Brown).
> Bốn tầng: **Context (L1) → Container (L2) → Component (L3) → Code (L4)**.
> Mỗi sơ đồ có **bảng thành phần** giải thích *trách nhiệm* và *quyết định* — sơ đồ một mình không đủ.
>
> Nguồn đồng bộ: [`schema.sql`](../04-data/schema.sql) (39 bảng) · [`openapi.yaml`](../03-api/openapi.yaml) (78 operation)
> · [`ADR-0001…0017`](../08-adr/) · [`deployment.md`](deployment.md) (C4 tầng deploy)
>
> **Trạng thái:** 🟡 AI-COMPLETE — chờ ký [P05](../gates/P05-signoff.md)

---

## Đọc bộ tài liệu này theo thứ tự nào

| Tầng | Câu hỏi nó trả lời | Ai nên đọc | File |
|---|---|---|---|
| **L1 Context** | Ai dùng, hệ thống nói chuyện với ai, ngoài scope là gì | PO, investor, đối tác game studio | dưới đây |
| **L2 Container** | Có mấy process/service, cái nào giao tiếp cái nào, qua giao thức gì | Architect, DevOps, dev mới | dưới đây |
| **L3 Component** | Bên trong một container có module nào, ranh giới ở đâu | Dev backend/on-chain | dưới đây |
| **L4 Code** | Class / account / bảng thật | Dev implement | dưới đây + [`schema.sql`](../04-data/schema.sql), [`accounts.md`](../05-contracts/accounts.md) |
| Deploy | Chạy ở đâu, mấy region, mấy env | DevOps, SRE | [`deployment.md`](deployment.md) |
| Dynamic | Một luồng chạy qua những container nào, theo thứ tự nào | Dev, QA | [`dynamic-views.md`](dynamic-views.md) |

**Cảnh báo về L4:** C4 nói L4 thường không nên vẽ bằng tay vì nó lệch ngay sau 1 sprint.
Với MetaPump, L4 **được sinh từ code/schema thật**:
bảng = `schema.sql`, account on-chain = `accounts.md`, endpoint = `openapi.yaml`.
Ta không vẽ lại chúng bằng hình — ta **trích dẫn** và để CI kiểm tính khớp
(`scripts/check_dbml_parity.py`, `scripts/check_traceability.py`).

---

## L1 · System Context

### Ai là người dùng, và họ dùng gì

```
                                  ┌──────────────────────────────┐
                                  │  Player (P1,P3,P4)           │
                                  │  chơi game, đánh giá version │
                                  │  nhận thưởng mùa             │
                                  └───────────────┬──────────────┘
                                                  │ HTTPS (không cần ví để chơi)
┌──────────────────────────────┐                  │        ┌──────────────────────────────┐
│  Game Studio (P2)            │                  │        │  Moderator / Trust (P5)      │
│  publish game, quản version  │                  │        │  duyệt nội dung, xử lý report│
│  nhận payout                 │                  │        │  audit quyết định            │
└───────────────┬──────────────┘                  │        └───────────────┬──────────────┘
                │ HTTPS                             │                        │ HTTPS
                │                                   ▼                        ▼
                │                 ┌─────────────────────────────────────────────────────┐
                │                 │                                                     │
                └────────────────▶│                  MetaPump Platform                  │
                                  │                                                     │
                                  │   Portal · Studio Console · Trust Console           │
                                  │   Public Data API (minh bạch, không cần auth)       │
                                  └──┬──────────┬───────────┬──────────┬────────────┬───┘
                                     │          │           │          │            │
                     ┌───────────────▼──┐  ┌────▼──────┐  ┌─▼────────┐ ┌▼─────────┐ ┌▼──────────┐
                     │ Solana mainnet   │  │ Ad        │  │ Payment  │ │ Object   │ │ KYC       │
                     │ 4 program        │  │ mediation │  │ / off-   │ │ storage  │ │ provider  │
                     │ (registry,curve, │  │ (network  │  │ ramp     │ │ (R2/S3)  │ │ (payout   │
                     │  escrow,rewards) │  │  bên thứ 3)│ │ (chưa bật│ │          │ │  > ngưỡng)│
                     └──────────────────┘  └───────────┘  └──────────┘ └──────────┘ └───────────┘
```

### Bảng actor & external system

| Thành phần | Loại | Trách nhiệm với MetaPump | Giao thức | Ghi chú |
|---|---|---|---|---|
| **Player** | Person | Chơi game, đánh giá version, nhận thưởng | HTTPS | **Không cần ví để chơi** ([ADR-0004](../08-adr/ADR-0004-guest-first.md)) |
| **Game Studio** | Person (org) | Upload build, quản version, chạy launch, nhận payout | HTTPS | Silver+ mới được launch ([ADR-0005](../08-adr/ADR-0005-permissioned-launch.md)) |
| **Moderator / Trust** | Person (nội bộ) | Duyệt game/version, xử lý report, takedown, audit | HTTPS | Không được là tác giả nội dung |
| **Solana mainnet-beta** | Hệ thống ngoài | Nguồn sự thật cho token, curve, escrow, reward | RPC + Geyser | Xem [overview](../05-contracts/overview.md) |
| **Ad mediation** | Hệ thống ngoài | Chọn quảng cáo theo region/floor | HTTPS server-side | Player **không** thấy SDK quảng cáo trực tiếp (giống Poki) |
| **Payment / off-ramp** | Hệ thống ngoài | Chỉ dùng cho payout USDC → fiat | HTTPS | **Chưa bật GA1**; không có fiat on-ramp ([REQ-M5-009](../01-requirements/PRD-metapump.md)) |
| **Object storage** | Hệ thống ngoài | Game bundle, thumbnail, evidence pack | S3 API | Cloudflare R2 ([ADR-0016](../08-adr/ADR-0016-license-compliance.md)) |
| **KYC provider** | Hệ thống ngoài | Xác minh danh tính khi payout > ngưỡng | HTTPS | Bắt buộc theo [REQ-M9-001](../01-requirements/PRD-metapump.md) |

### Ngoài phạm vi (quan trọng — nêu rõ để tránh hiểu sai)

| Không làm | Vì sao |
|---|---|
| **Không tự phát triển game** | MetaPump là nền tảng phân phối, không phải studio. Xem [personas §anti-persona](../01-requirements/personas-jtbd.md) |
| **Không làm trọng tài đầu tư** | Portal không phán quyết milestone, không giữ tiền. Escrow on-chain + verifier độc lập |
| **Không giữ khoá người dùng** | Non-custodial ([ADR-0003](../08-adr/ADR-0003-non-custodial.md)) |
| **Không hứa lợi nhuận / APY** | Yêu cầu pháp lý, ghi trong PRD §non-goals |
| **Không có fiat on-ramp GA1** | Chargeback + quy định ([REQ-M5-009](../01-requirements/PRD-metapump.md)) |
| **Không expose Grafana ra internet** | [ADR-0016](../08-adr/ADR-0016-license-compliance.md) |

---

## L2 · Container

### Sơ đồ

```
┌─────────────────────────── NGƯỜI DÙNG (browser) ────────────────────────────┐
│                                                                             │
│  ┌─────────────────────┐  ┌──────────────────────┐  ┌────────────────────┐ │
│  │ Portal Web          │  │ Studio Console       │  │ Trust Console      │ │
│  │ Next.js 14 RSC      │  │ Next.js route group  │  │ Next.js route group│ │
│  │ SCR-01..08,10..15   │  │ SCR-20..29           │  │ SCR-30..32         │ │
│  └──────────┬──────────┘  └──────────┬───────────┘  └─────────┬──────────┘ │
│             │                        │                        │            │
│  ┌──────────▼──────────────────────────────────────┐         │            │
│  │ Play Runtime — iframe sandbox (origin riêng)     │         │            │
│  │ + @metapump/sdk (postMessage bridge)             │         │            │
│  │ KHÔNG có quyền truy cập ví / token / DOM portal  │         │            │
│  └──────────┬───────────────────────────────────────┘         │            │
└─────────────┼──────────────────────────┬──────────────────────┼────────────┘
              │ REST /v1                   │ telemetry (đã ký)    │
              │                            │ 5KB batch            │
┌─────────────▼──────────────────┐  ┌──────▼─────────────────────────────────┐
│ EDGE (Cloudflare)              │  │ INGEST EDGE (Node, tách riêng)         │
│ WAF · rate limit · CDN · R2    │  │ verify ed25519 sig · dedupe · clamp 5KB│
└─────────────┬──────────────────┘  └──────┬─────────────────────────────────┘
              │                            │ XADD
┌─────────────▼──────────────────┐  ┌──────▼─────────────────────────────────┐
│ API — NestJS (HPA 3–20 pods)   │  │ Valkey Streams (event bus)             │
│ auth · registry · ratings      │  │ consumer group: risk-engine            │
│ launchpad BFF · rewards        │  └──────┬─────────────────────────────────┘
│ moderation · payouts           │         │
└──┬──────┬─────────┬────────┬───┘  ┌──────▼─────────────────────────────────┐
   │      │         │        │      │ RISK ENGINE — Python (FastAPI worker)  │
   │      │         │        │      │ PoPW · anomaly · sybil graph           │
   │      │         │        │      └──┬──────────────────────┬──────────────┘
   │      │         │        │         │                      │
┌──▼───┐ ┌▼──────┐ ┌▼──────┐ ┌▼─────┐ │        ┌─────────────▼──────────────┐
│ PG16 │ │Valkey │ │ClickH │ │ R2   │◄┘        │ Scheduler — Temporal       │
│ truth│ │cache  │ │OLAP   │ │bundle│          │ season rollover · milestone│
│39 tbl│ │+strm  │ │raw ev │ │+thumb│          │ merkle publish · reconcile │
└──┬───┘ └───────┘ └───────┘ └──────┘          └────────────┬───────────────┘
   │                                                        │
   │        ┌───────────────────────────────────────────────┘
   │        │
┌──▼────────▼─────────────────────────────────┐   ┌─────────────────────────┐
│ INDEXER — Rust (Yellowstone gRPC)           │   │ PAYOUT SERVICE (worker) │
│ decode 4 program → read model + webhook     │   │ double-entry ledger     │
└──┬──────────────────────────────────────────┘   │ batch USDC · reconcile  │
   │                                              └───────────┬─────────────┘
   │                                                          │
┌──▼──────────────────────────────────────────────────────────▼─────────────┐
│ SOLANA: metapump_registry · metapump_curve · metapump_escrow · metapump_rewards│
└───────────────────────────────────────────────────────────────────────────┘
```

### Bảng container

| # | Container | Công nghệ | Trách nhiệm (một câu) | State | Scale | ADR |
|---|---|---|---|---|---|---|
| 1 | **Portal Web** | Next.js 14 App Router, RSC + islands | Discover → play → rate → claim | Không state tiền | CDN + SSR | — |
| 2 | **Studio Console** | Next.js route group `/(studio)` | Publish, version, analytics, escrow, payout | — | CDN | — |
| 3 | **Trust Console** | Next.js route group `/(trust)` | Moderation queue, evidence, audit trail | — | CDN | — |
| 4 | **Play Runtime** | iframe + `@metapump/sdk` | Chạy game trong sandbox, bridge telemetry | Ephemeral | CDN | — |
| 5 | **API** | NestJS 10 + Prisma, Node 22 | Contract trong `openapi.yaml`, 78 operation | Stateless | HPA 3–20 | [0012](../08-adr/ADR-0012-modular-monolith.md) |
| 6 | **Ingest Edge** | Node worker, tách deployment | Nhận telemetry đã ký, dedupe, clamp size | Stateless | 2–8 | — |
| 7 | **Event Bus** | **Valkey Streams** (không phải Redis 8) | Fan-out telemetry → risk engine | Persist AOF | Cluster | [0008](../08-adr/ADR-0008-redis-streams.md), [0016](../08-adr/ADR-0016-license-compliance.md) |
| 8 | **Risk Engine** | Python FastAPI worker | PoPW, anomaly, sybil cluster | Stateless + cache | 2–6 | — |
| 9 | **Scheduler** | Temporal | Season rollover, milestone check, merkle publish, reconcile | Durable workflow | 2 | — |
| 10 | **Indexer** | Rust, Yellowstone gRPC | On-chain → Postgres read model | Checkpoint | 1–2 | [0010](../08-adr/ADR-0010-rust-indexer.md) |
| 11 | **Payout Service** | NestJS worker | Double-entry ledger, batch USDC, đối soát | Ledger in PG | 1 worker | [0003](../08-adr/ADR-0003-non-custodial.md) |
| 12 | **Ad Proxy** | Edge function | Chọn ad network theo region/floor (server-side) | Stateless | Edge | — |

### Bảng datastore

| Store | Vai trò | Là nguồn sự thật cho | KHÔNG chứa | ADR |
|---|---|---|---|---|
| **PostgreSQL 16** | OLTP | User, studio, version, rating, launch metadata, **sổ cái kép** | Raw telemetry | [0012](../08-adr/ADR-0012-modular-monolith.md) |
| **Valkey 8** | Cache + Streams | Session cache, rate-limit counter, event bus | Sự thật vĩnh viễn | [0008](../08-adr/ADR-0008-redis-streams.md) |
| **ClickHouse 24** | OLAP | Raw play events, aggregation cho PoPW/analytics | Tiền, quyết định | [0009](../08-adr/ADR-0009-clickhouse-olap.md) |
| **Cloudflare R2** | Object | Game bundle, thumbnail, evidence | Metadata (chỉ URI) | [0016](../08-adr/ADR-0016-license-compliance.md) |
| **Solana** | Ledger công khai | Token, curve reserve, escrow, reward mint | PII, nội dung game | [0002](../08-adr/ADR-0002-four-programs.md) |

> **Luật bất biến:** *"Postgres là sự thật về tiền; Solana là sự thật về token."*
> Không có container nào được tự quyết định số dư. Xem [NFR-S-04](../06-nfr/nfr-spec.md).

### Ma trận giao tiếp

| Từ → Đến | Giao thức | Sync? | Timeout | Nếu fail thì sao |
|---|---|---|---|---|
| Browser → Edge | HTTPS | sync | 30s | Retry client |
| Edge → API | HTTPS | sync | 10s | 502 + error code |
| Play Runtime → Ingest | `fetch` POST 5KB | sync | 5s | Buffer localStorage, retry batch |
| API → PG | TCP 5432 pool | sync | 2s | 503, circuit breaker |
| API → Valkey | TCP 6379 | sync | 200ms | Degrade: bỏ cache, đọc PG |
| API → Solana RPC | HTTPS | sync | 8s | 503 + `E_RPC_UNAVAILABLE` |
| Ingest → Valkey Streams | TCP XADD | sync | 1s | 503 (client retry) |
| Streams → Risk Engine | consumer group | **async** | — | Backlog, alert A05 |
| Risk Engine → ClickHouse | TCP 8123 | sync | 5s | Buffer, retry |
| Indexer → Solana | gRPC Geyser | stream | — | Reconnect exponential |
| Indexer → PG | TCP | sync | 2s | Retry, checkpoint không tiến |
| Scheduler → API | HTTPS nội bộ | sync | 30s | Temporal retry policy |
| Payout → RPC | HTTPS | sync | 30s | Không gửi lại mù (**idempotency key on-chain**) |

### Ranh giới & quy tắc phụ thuộc

```
     ┌──── Portal / Studio / Trust (read-only với tiền) ────┐
     │                                                      │
     ▼                                                      ▼
   API ──────────► PG (write)                    Payout ──► PG (ledger) ──► RPC
     │                                                      │
     └──► Valkey ──► Risk ──► ClickHouse                    └──► phải qua double-entry
```

**Ba luật không được vi phạm:**

1. **Console không gọi trực tiếp PG.** Mọi thứ qua API. Lý do: một bug authorization ở console
   không được phép thành một câu SQL.
2. **Chỉ Payout Service được ghi vào bảng ledger.** API không được `INSERT` vào `ledger_entries`.
   Lý do: một đường ghi duy nhất thì đối soát mới có nghĩa.
3. **Chỉ Indexer được ghi vào bảng `onchain_*`.** API chỉ đọc. Lý do: hai nguồn ghi vào cùng trạng thái
   on-chain = không bao giờ biết cái nào đúng.

---

## L3 · Component

### 3.1 API container (NestJS)

```
┌────────────────────────────── API (NestJS) ──────────────────────────────┐
│                                                                           │
│  ┌─ Cross-cutting ──────────────────────────────────────────────────────┐ │
│  │ AuthGuard (SIWS)  ·  RateLimit  ·  Idempotency  ·  AuditInterceptor  │ │
│  │ FeatureFlag  ·  ErrorMapper (→ error code catalogue)                 │ │
│  └──────────────────────────────────────────────────────────────────────┘ │
│                                                                           │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐             │
│  │ AuthModule │ │RegistryMod │ │ PlayModule │ │RatingModule│             │
│  │ SIWS nonce │ │ game/ver   │ │ session    │ │ create/upd │             │
│  │ session    │ │ publish    │ │ telemetry  │ │ PoPW weight│             │
│  │ upgrade    │ │ rollback   │ │ proof      │ │ merkle     │             │
│  └─────┬──────┘ └─────┬──────┘ └─────┬──────┘ └─────┬──────┘             │
│        │              │              │              │                    │
│  ┌─────▼──────┐ ┌─────▼──────┐ ┌─────▼──────┐ ┌─────▼──────┐             │
│  │LaunchpadBFF│ │EscrowModule│ │RewardModule│ │PayoutModule│             │
│  │ quote      │ │ milestone  │ │ season     │ │ ledger(RO) │             │
│  │ build tx   │ │ evidence   │ │ quest      │ │ statement  │             │
│  │ submit sig │ │ release RO │ │ claim prep │ │ KYC gate   │             │
│  └─────┬──────┘ └─────┬──────┘ └─────┬──────┘ └─────┬──────┘             │
│        │              │              │              │                    │
│  ┌─────▼──────────────▼──────────────▼──────────────▼──────┐             │
│  │ Persistence (Prisma) — 39 bảng, 8 domain                │             │
│  └─────────────────────────────────────────────────────────┘             │
│                                                                           │
│  ┌────────────────────┐  ┌───────────────────┐  ┌──────────────────────┐│
│  │ ChainClient        │  │ TelemetryPublisher│  │ ModerationModule     ││
│  │ (RPC, build tx)    │  │ (→ Valkey Stream) │  │ queue/decide/audit   ││
│  └────────────────────┘  └───────────────────┘  └──────────────────────┘│
└───────────────────────────────────────────────────────────────────────────┘
```

| Component | Trách nhiệm | Bảng nó ghi | Endpoint nó phục vụ | Được phép gọi |
|---|---|---|---|---|
| **AuthGuard** | Xác thực SIWS, gắn `userId` + `role` vào request | `auth_sessions` | mọi endpoint có auth | PG, Valkey |
| **AuthModule** | Challenge nonce, verify signature, refresh, guest upgrade | `auth_challenges`, `users` | `createAuthChallenge`, `verifyAuthSignature`, `refreshSession` | PG, Valkey |
| **RegistryModule** | CRUD game/version, publish state machine, compliance check | `games`, `versions`, `builds` | `createGame`, `createVersion`, `publishVersion`, `rollbackVersion` | PG, R2, ChainClient |
| **PlayModule** | Mở/đóng session, nhận telemetry, tính proof | `play_sessions` | `startPlaySession`, `endPlaySession`, `postTelemetryBatch` | PG, TelemetryPublisher |
| **RatingModule** | Tạo/sửa rating, trọng số PoPW, snapshot merkle | `ratings`, `rating_snapshots` | `createRating`, `updateRating`, `getVersionScore`, `getRatingMerkleProof` | PG, ChainClient (anchor root) |
| **LaunchpadBFF** | Quote, build unsigned tx, nhận signature | `launches`, `tx_intents` | `quoteBuy`, `quoteSell`, `prepareBuyTransaction`, `postTransactionSignature` | PG, ChainClient |
| **EscrowModule** | Trạng thái milestone (**chỉ đọc on-chain**), evidence upload | `escrows`, `milestones` | `getEscrow`, `listEscrowMilestones`, `submitMilestoneEvidence` | PG, R2 |
| **RewardModule** | Season, quest, prepare claim | `seasons`, `claims`, `quests` | `getSeason`, `prepareClaim`, `listQuests` | PG, ChainClient |
| **PayoutModule** | Statement, KYC gate — **không ghi ledger** | `payouts` (read) | `listPayouts`, `getPayout`, `requestPayout` | PG (read), KYC |
| **ModerationModule** | Queue, decision, audit | `moderation_cases`, `audit_log` | `listModerationQueue`, `decideModerationCase`, `takedownContent` | PG |
| **ChainClient** | Build instruction, gửi RPC, parse error → error code | `tx_intents` | (nội bộ) | RPC |
| **TelemetryPublisher** | Đẩy batch vào Valkey Streams | — | (nội bộ) | Valkey |

**Cross-cutting không được tuỳ nghi:**
`IdempotencyInterceptor` **bắt buộc** trên mọi POST tiền tệ — nó là lý do bảng `idempotency_keys` tồn tại
(xem [ERD §1.7](../04-data/erd.md)).

### 3.2 Risk Engine (Python)

```
┌──────────────────── Risk Engine ─────────────────────┐
│                                                       │
│  ┌──────────────┐   ┌───────────────┐   ┌──────────┐ │
│  │ Stream       │──▶│ PoPW Scorer   │──▶│ Writeback│ │
│  │ Consumer     │   │ (play proof)  │   │ PG+CH    │ │
│  └──────────────┘   └───────┬───────┘   └──────────┘ │
│                             │                         │
│  ┌──────────────┐   ┌───────▼───────┐   ┌──────────┐ │
│  │ Anomaly      │──▶│ Sybil Graph   │──▶│ Alert    │ │
│  │ Detector     │   │ (union-find)  │   │ Emitter  │ │
│  └──────────────┘   └───────────────┘   └──────────┘ │
└───────────────────────────────────────────────────────┘
```

| Component | Trách nhiệm | Nếu nó sai thì hỏng gì |
|---|---|---|
| **Stream Consumer** | Đọc batch từ consumer group, ack sau khi ghi xong | Ack sớm ⇒ mất telemetry, PoPW thấp giả |
| **PoPW Scorer** | Tính weight từ minutes, retention, anomaly flags | Sai ⇒ bot có trọng số cao, thao túng rating |
| **Anomaly Detector** | Phát hiện nhịp chơi bất thường, replay, headless | Bỏ sót ⇒ BotShare vượt 8% guardrail |
| **Sybil Graph** | Union-find trên tín hiệu chung (IP/ASN/timing/wallet funding) | Bỏ sót ⇒ một người 100 ví |
| **Alert Emitter** | Bắn alert A05/A06 theo [catalog](../07-delivery/observability.md) | Alert không tới ⇒ phát hiện muộn |

### 3.3 Indexer (Rust)

```
┌─────────────────────── Indexer ────────────────────────┐
│  Geyser gRPC ──▶ Decoder ──▶ Reorg Guard ──▶ Writer    │
│                    │            │              │       │
│                    │            │              ▼       │
│                 per-program   slot depth     PG txn    │
│                 handler       (finalized)    + checkpoint│
│                    │                                    │
│                    └──▶ Webhook Emitter (HMAC)          │
└─────────────────────────────────────────────────────────┘
```

| Component | Trách nhiệm | Luật |
|---|---|---|
| **Decoder** | Decode instruction của **đúng 4 program**, không decode program khác | Sai discriminator ⇒ drop, không panic |
| **Reorg Guard** | Chỉ ghi khi slot đã `finalized` | Ghi trước finalized ⇒ số liệu nhảy ([OPS-03](../01-requirements/bdd/ops.feature)) |
| **Writer** | Upsert read model theo `signature` (idempotent) | Không idempotent ⇒ double count |
| **Checkpoint** | Ghi `indexer_checkpoints` trong **cùng transaction** | Ghi riêng ⇒ mất hoặc trùng event |
| **Webhook Emitter** | Báo studio khi version live / milestone paid | Phải HMAC, có retry |

### 3.4 Payout Service

```
┌──────────────── Payout Service ────────────────┐
│  Scheduler ──▶ Ledger Builder ──▶ Batch Sender │
│                 (double-entry)      │           │
│                        │            ▼           │
│                        │      RPC + idempotency │
│                        ▼                       │
│                 Reconcile Job (daily)          │
└────────────────────────────────────────────────┘
```

| Component | Trách nhiệm | Bất biến |
|---|---|---|
| **Ledger Builder** | Ghi cặp bút toán (debit/credit) trong 1 transaction | Tổng debit == tổng credit, luôn luôn |
| **Batch Sender** | Gửi SPL USDC transfer, mỗi payout 1 memo unique | Không gửi lại nếu chưa xác định trạng thái tx cũ |
| **Reconcile Job** | So ledger với on-chain balance hằng ngày | Lệch ⇒ P0 alert (A12) |

### 3.5 On-chain: 4 program

Chi tiết đầy đủ ở [`docs/05-contracts/`](../05-contracts/). Ở đây chỉ ánh xạ **component ↔ program**.

```
┌─────────────────────────── Solana ─────────────────────────────┐
│                                                                 │
│  metapump_registry        metapump_curve                       │
│  ┌──────────────────┐     ┌──────────────────────────────┐     │
│  │ VersionAccount   │     │ LaunchAccount                │     │
│  │ register_version │     │ register_launch / open       │     │
│  │ anchor_rating_rt │     │ buy / sell  (play-gate+cap)  │     │
│  │ update_play_proof│     │ graduate                     │     │
│  └──────────────────┘     └──────────────────────────────┘     │
│                                                                 │
│  metapump_escrow          metapump_rewards                      │
│  ┌──────────────────┐     ┌──────────────────────────────┐     │
│  │ EscrowAccount    │     │ SeasonAccount                │     │
│  │ fund_escrow      │     │ init_season / claim          │     │
│  │ verify_milestone │     │ expire_season                │     │
│  │ release_milestone│     │ player_reward_claim          │     │
│  │ request_refund   │     │                              │     │
│  └──────────────────┘     └──────────────────────────────┘     │
│                                                                 │
│  Authority: Squads v4 4/7  ·  Token-2022  ·  timelock 48h      │
└─────────────────────────────────────────────────────────────────┘
```

> **Vì sao 4 program, không phải 1?** Vì vòng đời tiền khác nhau: registry không giữ tiền,
> curve giữ SOL, escrow giữ SOL theo milestone, rewards mint token.
> Tách ⇒ mỗi program có authority riêng, audit scope riêng, upgrade riêng.
> Xem [ADR-0002](../08-adr/ADR-0002-four-programs.md).

---

## L4 · Code

### Nguyên tắc: L4 không vẽ tay

C4 khuyến nghị L4 (class diagram) thường **không đáng vẽ tay** vì lệch sau 1 sprint.
MetaPump dùng cách khác: **L4 là artifact máy sinh, có CI kiểm khớp**.

| L4 view | Nguồn sự thật | Sinh/kiểm bởi | Cập nhật khi |
|---|---|---|---|
| **Data model (39 bảng)** | [`schema.sql`](../04-data/schema.sql) | `pglast` parse (122 stmt) | đổi schema → sửa SQL trước |
| **ERD tương tác** | [`metapump.dbml`](../04-data/metapump.dbml) | `scripts/check_dbml_parity.py` (SQL ↔ DBML) | cùng lúc với SQL |
| **On-chain account layout** | [`accounts.md`](../05-contracts/accounts.md) | review tay (10 account) | khi đổi struct |
| **Instruction spec** | [`instructions.md`](../05-contracts/instructions.md) | review tay (20 instruction) | khi đổi handler |
| **API shape** | [`openapi.yaml`](../03-api/openapi.yaml) | Redocly lint + `scripts/check_traceability.py` | contract-first |

### Bảng ↔ domain ↔ module (L4 cho data)

| Domain | Bảng | Module ghi | Ghi chú |
|---|---|---|---|
| **Identity** | `users`, `auth_challenges`, `auth_sessions`, `studios`, `studio_members` | Auth, Registry | — |
| **Registry** | `games`, `versions`, `builds`, `featured_slots` | Registry | `versions` là **đơn vị trung tâm** của hệ thống |
| **Play** | `play_sessions`, `play_proofs`, `telemetry_batches` | Play | proof neo on-chain |
| **Rating** | `ratings`, `rating_weights`, `rating_snapshots` | Rating | snapshot → merkle root on-chain |
| **Launch** | `launches`, `trades`, `holders`, `epoch_caps`, `tx_intents` | Launchpad | curve state là **cache**, on-chain là sự thật |
| **Escrow** | `escrows`, `milestones`, `evidence` | Escrow (read) | on-chain là sự thật |
| **Rewards** | `seasons`, `quests`, `claims`, `player_rewards` | Reward | — |
| **Trust/Ops** | `moderation_cases`, `audit_log`, `idempotency_keys`, `feature_flags`, `indexer_checkpoints` | Moderation, cross-cutting | `audit_log` append-only |

Đầy đủ 39 bảng: [`erd.md`](../04-data/erd.md) §1.1–§1.7.

---

## Vì sao kiến trúc này (tổng hợp quyết định)

| Quyết định | Vì sao | Bỏ nó thì hỏng gì | ADR |
|---|---|---|---|
| Ingest **tách** khỏi API | Telemetry là ~90% traffic | Một đợt bot làm sập API, người chơi thật không vào được | — |
| **Valkey** không Redis 8 | License | Rủi ro pháp lý với event bus toàn hệ thống | [0016](../08-adr/ADR-0016-license-compliance.md) |
| **ClickHouse** cho raw event | PG không chịu được 140 msg/s ghi liên tục + aggregate | Query rating chậm dần, PG phình | [0009](../08-adr/ADR-0009-clickhouse-olap.md) |
| Indexer **Rust** | 1k+ tx/s, không GIL | Indexer tụt, UI hiển thị giá cũ | [0010](../08-adr/ADR-0010-rust-indexer.md) |
| **4 program** tách | Authority + audit scope riêng | Một bug ở curve ảnh hưởng cả escrow | [0002](../08-adr/ADR-0002-four-programs.md) |
| Non-custodial | Không giữ khoá | Trở thành custodial ⇒ nghĩa vụ pháp lý khác hẳn | [0003](../08-adr/ADR-0003-non-custodial.md) |
| Guest-first | Conversion | Mất ~70% người chơi ở bước nối ví | [0004](../08-adr/ADR-0004-guest-first.md) |
| Modular monolith | Deploy đơn giản ở giai đoạn này | 10 microservice cho 265 điểm = chết vận hành | [0012](../08-adr/ADR-0012-modular-monolith.md) |

## Rủi ro kiến trúc còn lại

| Rủi ro | Mức | Chấp nhận vì | Giảm thiểu |
|---|---|---|---|
| Single region, RTO 30' | Trung bình | Tiết kiệm ~40% hạ tầng | [ADR-0013](../08-adr/ADR-0013-single-region.md), drill D6 |
| Redis/Valkey mất dữ liệu | Trung bình | Double-write sang ClickHouse | AOF everysec |
| Indexer tụt (lag) | **Cao** | Số liệu gần đúng đủ cho rating | Alert A07, freeze launch khi lag > 60s |
| AGPL `yellowstone-grpc` | Trung bình | Chưa có lựa chọn tốt tương đương | G-18, legal review |
| Risk engine là single point cho rating trust | Cao | Cần tính lại toàn cục | Có thể replay từ ClickHouse |
