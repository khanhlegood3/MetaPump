# Data Model & ERD — MetaPump

| | |
|---|---|
| Artifact | P03 · Data model |
| Nguồn sự thật | [`schema.sql`](schema.sql) (PostgreSQL 16, 45 bảng) · [`metapump.dbml`](metapump.dbml) (ERD tương tác) |
| Đã kiểm | `pglast` parse 136 statement OK · DBML → SQL 114 statement OK · cùng 45 bảng |
| Lược đồ | 1 schema `app` (+ `public` cho extension) |

**Quy ước vàng:**
1. Mọi đơn vị tiền on-chain là `NUMERIC(*,0)` theo đơn vị nhỏ nhất (lamport / token base unit). Không `float`, không `double`.
2. Ba bảng **append-only** được bảo vệ bằng trigger: `audit_log`, `point_ledger`, và mọi cột `hash_*` là bất biến.
3. Mọi bảng có `created_at`; bảng mutable có `updated_at` (trigger tự cập nhật).
4. Mọi khoá ngoại có index (Postgres không tự tạo).
5. Không cột nào chứa private key / seed phrase; IP được hash trước khi lưu.

---

## 1. ERD theo miền (logical)

### 1.1 Identity & Registry

```mermaid
erDiagram
  USERS ||--o{ AUTH_SESSIONS : "có phiên"
  USERS ||--o{ AUTH_CHALLENGES : "yêu cầu nonce"
  USERS ||--o{ USER_ROLES : "được gán"
  STUDIOS ||--o{ GAMES : "sở hữu"
  GAMES ||--o{ VERSIONS : "có nhiều bản"
  VERSIONS ||--o{ COMPLIANCE_RUNS : "được kiểm tra"
  GAMES ||--o{ AB_TESTS : "thử nghiệm"

  USERS {
    uuid user_id PK
    text wallet_address UK "NULL khi guest"
    bool is_guest
    smallint tier "0-4, từ PoPW"
    int verified_minutes
  }
  STUDIOS {
    uuid studio_id PK
    text slug UK
    text payout_wallet "multisig khuyến nghị"
    enum tier "guest..gold"
    enum kyc_status
  }
  GAMES {
    uuid game_id PK
    uuid studio_id FK
    text slug UK
    text title
    text_array tags
    text search_blob "generated, trigram"
  }
  VERSIONS {
    uuid version_id PK
    uuid game_id FK
    text version "semver"
    enum status
    text bundle_hash
    text changelog ">=40 chars"
    smallint traffic_percent "canary"
    numeric score_bayes
  }
  COMPLIANCE_RUNS {
    uuid run_id PK
    uuid version_id FK
    jsonb checks
    text status
  }
  AB_TESTS {
    uuid test_id PK
    uuid game_id FK
    uuid variant_a_version FK
    uuid variant_b_version FK
    int split_bps
  }
```

**Ghi chú thiết kế**
- `version` là *entity* thật, không phải thuộc tính: có score, có launch, có stats, có compliance. Đây là khác biệt cốt lõi so với portal thường.
- `versions.traffic_percent` cho phép canary/A-B mà không cần bảng routing riêng.
- `games.search_blob` là generated column + GIN trigram ⇒ tìm tiếng Việt không dấu (`hieu` khớp `Hiếu`) mà không cần extension nặng.

### 1.2 Play & Proof-of-Play

```mermaid
erDiagram
  USERS ||--o{ PLAY_SESSIONS : "chơi"
  VERSIONS ||--o{ PLAY_SESSIONS : "được chơi"
  PLAY_SESSIONS ||--o{ TELEMETRY_BATCHES : "gửi batch"
  VERSIONS ||--o{ VERSION_DAILY_STATS : "tổng hợp ngày"

  PLAY_SESSIONS {
    uuid session_id PK
    uuid user_id FK "nullable"
    text guest_id "khách"
    uuid version_id FK
    text session_key "ed25519 pubkey"
    bigint verified_ms
    numeric powp "0..1"
    text_array risk_flags
    text ip_hash
    text asn
  }
  TELEMETRY_BATCHES {
    text batch_id PK "idempotent"
    uuid session_id FK
    int sequence
    timestamptz captured_at
    int active_ms
    bool accepted
  }
  VERSION_DAILY_STATS {
    uuid version_id PK
    date day PK
    bigint verified_minutes
    int unique_players
    int sessions_flagged
  }
```

**Ghi chú thiết kế**
- `verified_ms` / `idle_ms` / `hidden_ms` tách riêng: tranh chấp payout cần chứng minh *vì sao* phút bị loại.
- `telemetry_batches.batch_id` là PK tự nhiên ⇒ insert trùng bị chặn ở tầng DB, không phụ thuộc logic app.
- Raw events (từng input) **không** lưu ở Postgres; chúng ở ClickHouse (xem §5). Postgres chỉ giữ aggregate đã ký.

### 1.3 Ratings & Proof

```mermaid
erDiagram
  VERSIONS ||--o{ RATINGS : "được đánh giá"
  USERS ||--o{ RATINGS : "viết"
  RATINGS ||--o| RATING_REPLIES : "creator trả lời"
  RATINGS ||--o{ RATING_FLAGS : "bị report"
  VERSIONS ||--o{ RATING_SNAPSHOTS : "snapshot giờ"

  RATINGS {
    uuid rating_id PK
    uuid version_id FK
    uuid user_id FK
    smallint stars
    numeric weight "0..1 từ PoPW"
    text weight_reason "giải thích cho user"
    enum type "rating|comment"
    bool under_review
    bool hidden
  }
  RATING_SNAPSHOTS {
    uuid snapshot_id PK
    uuid version_id FK
    timestamptz captured_at
    text merkle_root
    text anchor_tx "neo on-chain"
    text commitment
  }
```

**Ràng buộc quan trọng**
```sql
CHECK ((weight = 0 AND type = 'comment') OR (weight > 0 AND type = 'rating'));
UNIQUE (version_id, user_id);
```
⇒ Không thể có "rating nặng 0" ảnh hưởng điểm; không thể spam nhiều đánh giá/version bằng cách chèn bản ghi.

### 1.4 Launchpad (Version Bond)

```mermaid
erDiagram
  VERSIONS ||--|| LAUNCHES : "1 version 1 bond"
  STUDIOS ||--o{ LAUNCHES : "khởi tạo"
  LAUNCHES ||--|| SUPPLY_SPLITS : "phân bổ"
  LAUNCHES ||--o{ LAUNCH_MILESTONES : "cam kết mốc"
  LAUNCHES ||--o{ TRADES : "giao dịch"
  LAUNCHES ||--o{ ESCROW_DISBURSEMENTS : "giải ngân"
  LAUNCHES ||--o{ REFUND_REQUESTS : "hoàn tiền"
  LAUNCH_MILESTONES ||--o{ ESCROW_DISBURSEMENTS : "sinh ra"

  LAUNCHES {
    uuid launch_id PK
    uuid version_id FK_UK
    enum status
    text mint_address
    text curve_pda
    text escrow_pda
    numeric virtual_sol_lamports
    numeric curve_supply
    numeric graduation_sol_lamports
    int epoch_cap_bps
    numeric tokens_sold
    numeric real_sol_lamports
    timestamptz opens_at
  }
  TRADES {
    uuid trade_id PK
    uuid launch_id FK
    text signature
    smallint instruction_idx
    text kind "buy|sell|graduate|refund"
    numeric sol_lamports
    numeric exit_fee_lamports
    bigint slot
    text commitment
  }
  LAUNCH_MILESTONES {
    uuid milestone_id PK
    uuid launch_id FK
    enum code "M0..M3"
    text verification
    jsonb params
    int payout_bps
    enum status
    numeric paid_lamports
  }
  SUPPLY_SPLITS {
    uuid launch_id PK
    int curve_bps
    int player_reward_bps
    int creator_bps
    int liquidity_bps
    int team_bps
  }
```

**Ràng buộc kinh tế nằm ngay trong schema**
```sql
-- tổng phân bổ phải khớp 10000 bps
CHECK (curve_bps + player_reward_bps + creator_bps + liquidity_bps + team_bps = 10000);
-- 1 version chỉ có 1 bond, không thể launch lại để "làm mới" uy tín
UNIQUE (version_id);
-- chống indexer replay
UNIQUE (signature, instruction_idx);
```
Client **không** được tin: các giới hạn (epoch cap, play gate) enforce **on-chain**; schema chỉ phản chiếu.

### 1.5 Season, Rewards & Payout

```mermaid
erDiagram
  SEASONS ||--o{ QUESTS : "có"
  USERS ||--o{ QUEST_PROGRESS : "tiến độ"
  QUESTS ||--o{ QUEST_PROGRESS : "theo dõi"
  USERS ||--o{ POINT_LEDGER : "nhận điểm"
  SEASONS ||--o{ POINT_LEDGER : "trong mùa"
  SEASONS ||--o{ SEASON_EMISSION_WEIGHTS : "phân bổ"
  VERSIONS ||--o{ SEASON_EMISSION_WEIGHTS : "được chấm"
  USERS ||--o{ CLAIMS : "claim"
  STUDIOS ||--o{ PAYOUTS : "được trả"
  PAYOUTS ||--o{ DISPUTES : "bị khiếu nại"
  PAYOUTS ||--o{ LEDGER_ENTRIES : "ghi sổ"

  POINT_LEDGER {
    bigint entry_id PK
    uuid user_id FK
    text season_id FK
    uuid version_id FK
    int base_points
    numeric multiplier
    int points
    text reason "append-only"
  }
  SEASON_EMISSION_WEIGHTS {
    text season_id PK
    uuid version_id PK
    int vph
    bool milestone_met
    numeric emission_weight "0 nếu chưa đạt"
    text reason_if_zero
  }
  CLAIMS {
    uuid claim_id PK
    uuid user_id FK
    text_array season_ids
    numeric amount
    text fee_payer "protocol|user"
    enum status
    text merkle_root
  }
  LEDGER_ENTRIES {
    bigint entry_id PK
    uuid txn_id "SUM(debit)=SUM(credit)"
    enum account
    numeric debit_usdc
    numeric credit_usdc
    text ref_type
  }
```

**Vì sao sổ cái kép:** khi creator khiếu nại, ta phải chứng minh từng đồng. Một bảng `payouts` đơn lẻ không làm được điều đó — `ledger_entries` với `txn_id` nhóm cho phép chạy `SUM(debit) = SUM(credit)` mỗi ngày và đối soát với on-chain.

### 1.6 Trust, Audit & Ops

```mermaid
erDiagram
  MODERATION_CASES ||--o{ AUDIT_LOG : "sinh ra"
  DISPUTES ||--o{ DISPUTE_MESSAGES : "trao đổi"
  TAKEDOWNS }o--|| AUDIT_LOG : "được ghi"
  TX_INTENTS ||--o{ IDEMPOTENCY_KEYS : "chống trùng"

  MODERATION_CASES {
    uuid case_id PK
    enum kind
    enum status
    text subject_type
    text subject_id
    jsonb evidence
    text evidence_hash
    timestamptz sla_due_at
    enum decision
  }
  AUDIT_LOG {
    bigint audit_id PK
    text actor_label
    text action
    text target_type
    text target_id
    text hash_prev
    text hash_self "hash chain"
  }
  TX_INTENTS {
    uuid intent_id PK
    text signature UK
    enum intent
    enum status
    bigint slot
    text error_code
  }
```

### 1.7 Platform & Infrastructure tables

Bốn bảng hạ tầng — không thuộc miền nghiệp vụ nhưng bắt buộc phải có để hệ thống chạy đúng.
Chúng thường bị bỏ quên trong thiết kế, và đó chính là lý do chúng được nêu riêng ở đây.

```mermaid
erDiagram
  AUTH_CHALLENGES {
    uuid challenge_id PK
    text wallet_address "index"
    text nonce UK
    text intent "login | link | revoke"
    timestamptz used_at "NULL = chưa dùng"
    timestamptz expires_at "TTL 5 phút"
  }
  IDEMPOTENCY_KEYS {
    text key PK "client sinh (UUIDv7)"
    text route PK "phần của composite PK"
    uuid user_id FK
    text payload_hash "SHA-256 body"
    smallint status_code
    jsonb response "replay nguyên văn"
    timestamptz expires_at "TTL 24h"
  }
  FEATURE_FLAGS {
    text flag_key PK
    boolean enabled
    int rollout_bps "0..10000, deterministic theo user hash"
    jsonb cohorts "allowlist / denylist"
    timestamptz updated_at
  }
  INDEXER_CHECKPOINTS {
    text stream PK "ví dụ curve:global"
    bigint last_slot
    text last_signature
    timestamptz updated_at
  }
```

| Bảng | Vì sao không thể thiếu | Nếu thiếu thì hỏng cái gì |
|---|---|---|
| `auth_challenges` | SIWS cần nonce dùng-một-lần, có TTL | Replay signature ⇒ chiếm session (threat T-02) |
| `idempotency_keys` | Mọi POST tiền tệ phải replay được nguyên văn | Double-spend khi client retry sau timeout (threat R-02) |
| `feature_flags` | Tắt launchpad/rating theo cohort khi sự cố | Không có kill-switch ⇒ phải deploy để tắt (runbook §4) |
| `indexer_checkpoints` | Indexer phải resume đúng slot sau restart | Mất sự kiện hoặc replay trùng ⇒ lệch sổ on-chain (A07) |

> `indexer_checkpoints` là bảng duy nhất **được phép** UPDATE tại chỗ (không append-only) — nó là con trỏ, không phải sự kiện.

---


### 1.8 Hồ sơ dự án (M11)

Sáu bảng cho tài liệu chia sẻ có kiểm soát: `dossiers`, `dossier_files`, `share_links`, `share_link_viewers`, `document_views`, `document_page_views`. Ba bất biến phải giữ, và cả ba đều là **ràng buộc ở tầng dữ liệu**, không phải quy ước:

1. `share_links` **không** có cột chứa token gốc — chỉ `token_hash`. Lộ DB không mở được link nào.
2. `document_views.watermark_id` là `UNIQUE` và được in lên trang ⇒ mỗi ảnh chụp truy được về đúng một phiên.
3. `dossier_files` **không ghi đè**: mỗi lần upload là `version_no` mới, và partial unique index bảo đảm **đúng một** bản `is_current`.

```mermaid
erDiagram
  STUDIOS ||--o{ DOSSIERS : "sở hữu"
  GAMES ||--o{ DOSSIERS : "có hồ sơ"
  DOSSIERS ||--o{ DOSSIER_FILES : "nhiều phiên bản file"
  DOSSIERS ||--o{ SHARE_LINKS : "có link"
  SHARE_LINKS ||--o{ SHARE_LINK_VIEWERS : "danh sách mời"
  SHARE_LINKS ||--o{ DOCUMENT_VIEWS : "sinh phiên xem"
  SHARE_LINK_VIEWERS ||--o{ DOCUMENT_VIEWS : "xem"
  DOCUMENT_VIEWS ||--o{ DOCUMENT_PAGE_VIEWS : "theo trang"

  DOSSIERS {
    uuid dossier_id PK
    uuid studio_id FK
    uuid game_id FK
    enum kind "whitepaper..traction_report"
    enum status "draft..sunset"
    text reject_reason "bắt buộc khi rejected"
  }
  DOSSIER_FILES {
    uuid file_id PK
    int version_no "không ghi đè"
    text sha256 "64 hex"
    bigint byte_size "≤ 40MB"
    bool is_current "đúng 1 bản"
  }
  SHARE_LINKS {
    uuid link_id PK
    text token_hash UK "sha256, không phải token"
    enum mode "public/email/private"
    text passcode_hash
    timestamptz expires_at
    int max_views
    bool allowlist_only
    timestamptz revoked_at
  }
  SHARE_LINK_VIEWERS {
    uuid viewer_id PK
    text email "lowercase"
    enum state "pending_invite..blocked"
  }
  DOCUMENT_VIEWS {
    uuid view_id PK
    text watermark_id UK "in lên trang"
    text ip_hash "không lưu IP thô"
    int seconds
    bool completed
  }
```

**Vì sao `document_views` tách khỏi `share_link_viewers`:** một người có thể xem 10 lần. Gộp lại thì mất khả năng truy vết từng lần, mà truy vết từng lần chính là mục đích của watermark.

**Vì sao `document_page_views` là bảng riêng:** analytics theo trang là câu hỏi chính của studio ("nhà đầu tư đọc kỹ phần nào"). Để trong JSONB thì không index được theo `page_no`.

**Bảng `document_views` không có cột `email`:** email lấy qua `viewer_id` → `share_link_viewers`. Một nguồn sự thật, không nhân bản PII.

---

## 2. Sơ đồ quan hệ đầy đủ (physical, rút gọn)

```
users ─┬─< auth_sessions
       ├─< user_roles
       ├─< play_sessions ──< telemetry_batches
       ├─< ratings ──┬─< rating_replies
       │             └─< rating_flags
       ├─< quest_progress
       ├─< point_ledger
       ├─< claims
       ├─< ledger_entries
       ├─< moderation_cases (assignee)
       └─< tx_intents

studios ─┬─< games ─┬─< versions ─┬─< compliance_runs
         │          │             ├─< rating_snapshots
         │          │             ├─< play_sessions
         │          │             ├─< ratings
         │          │             ├─< version_daily_stats
         │          │             └─|| launches ─┬─|| supply_splits
         │          │                             ├─< launch_milestones ──< escrow_disbursements
         │          │                             ├─< trades
         │          │                             └─< refund_requests
         │          └─< ab_tests
         ├─< payouts ─┬─< ledger_entries
         │            └─< disputes ──< dispute_messages
         └─< rating_replies

seasons ─┬─< quests ──< quest_progress
         ├─< point_ledger
         └─< season_emission_weights

moderation_cases ──< audit_log ; takedowns ──> audit_log
```

---

## 3. Data dictionary (các cột dễ hiểu sai)

| Bảng.cột | Kiểu | Ý nghĩa chính xác | Cạm bẫy |
|---|---|---|---|
| `versions.traffic_percent` | smallint 0–100 | % traffic route sang version này khi đang canary. Nhiều version cộng lại có thể > 100 nếu dùng A/B có trọng số. | Không dùng để tính "market share"; dùng `ab_tests.split_bps`. |
| `versions.changelog` | text ≥ 40 | Mô tả **cho người chơi**, không phải commit message. | Đây là input cho `getVersionDiff`; rỗng ⇒ chặn publish. |
| `play_sessions.verified_ms` | bigint | Thời gian đã qua 2 tín hiệu + không bị flag. | Không phải `ended_at - started_at`. |
| `play_sessions.powp` | numeric(4,3) | Trọng số 0–1, tính bởi Risk Engine, versioned (`powp-v3`). | Đổi công thức ⇒ replay toàn bộ (xem §6). |
| `ratings.weight` | numeric(4,3) | Trọng số server tính, **không** nhận từ client. | `weight=0` bắt buộc `type='comment'` (có CHECK). |
| `launches.virtual_sol_lamports` | numeric(20,0) | Thanh khoản **ảo** dùng cho công thức giá; không phải SOL thật. | Không được cộng vào `real_sol_lamports`. |
| `launches.real_sol_lamports` | numeric(20,0) | SOL thật đã vào escrow của curve. | Quyết định graduation. |
| `trades.exit_fee_lamports` | numeric(20,0) | Phần phí bán sớm, chảy vào Player Reward Pool của version. | Không phải doanh thu protocol; không ghi vào `protocol_revenue`. |
| `point_ledger.points` | integer | Điểm **sau** nhân tier. | `base_points × multiplier` phải xấp xỉ `points` (làm tròn); UI hiển thị cả hai. |
| `season_emission_weights.emission_weight` | numeric(8,4) | 0 nếu version chưa đạt traction milestone. | 0 là *quyết định*, không phải lỗi; luôn kèm `reason_if_zero`. |
| `claims.merkle_root` | text | Root của cây gộp nhiều kỳ. | Nhiều claim có thể cùng root nếu claim trong cùng kỳ snapshot. |
| `audit_log.hash_self` | text | `sha256(hash_prev ‖ canonical_json(row))`. | Sửa 1 bản ghi ⇒ chain verify fail toàn bộ sau đó. |

---

## 4. Chiến lược index & hiệu năng

| Truy vấn | Index dùng | Ghi chú |
|---|---|---|
| Discovery `sort=new_versions` | `versions_game_idx (game_id, released_at DESC NULLS LAST)` | Kèm `versions_live_idx` partial |
| Trending | `version_daily_stats_day_idx (day DESC)` + aggregate | Materialized refresh mỗi 5' |
| Tìm kiếm không dấu | `games_search_trgm_idx` (GIN trigram) | `pg_trgm` similarity |
| Lịch sử trade của launch | `trades_launch_idx (launch_id, block_time DESC)` | Public API phân trang cursor |
| Hàng đợi moderation | `moderation_cases_open_idx` (partial) | Chỉ index case chưa xong ⇒ nhỏ |
| Telemetry theo session | `telemetry_batches_session_idx` | Hot path ghi; partition theo tháng khi > 500M dòng |
| Claim chờ xử lý | `claims_status_idx` (partial) | Worker poll |
| Audit theo actor | `audit_log_actor_idx` | Điều tra |

**Ngưỡng scale (dự kiến năm 1):**

| Bảng | Dòng/năm | Chiến lược |
|---|---|---|
| `telemetry_batches` | ~1.7 tỷ | Partition theo tháng (`PARTITION BY RANGE (captured_at)`), drop sau 13 tháng (raw ở ClickHouse) |
| `play_sessions` | ~120 triệu | Partition theo tháng |
| `point_ledger` | ~50 triệu | Không partition; append-only, index theo (user, season) |
| `trades` | ~15 triệu | Không partition; archive trade > 24 tháng sang cold storage |
| `audit_log` | ~2 triệu | Giữ nguyên vĩnh viễn (compliance) |

---

## 5. Ranh giới OLTP / OLAP

| Dữ liệu | Nơi lưu | Retention | Lý do |
|---|---|---|---|
| Entity + tiền + audit | PostgreSQL | vĩnh viễn (audit), 24 tháng (trades) | Giao dịch cần ACID |
| Raw event (input, level, ad) | ClickHouse | 13 tháng | Truy vấn funnel/cohort nặng |
| Aggregate ngày | PostgreSQL `version_daily_stats` | vĩnh viễn | UI cần đọc nhanh |
| Cache nóng (launch state) | Redis | TTL 10s | Tránh query DB mỗi giây |
| Blob (bundle, ảnh) | Object storage + CDN | theo lifecycle | Không đưa vào DB |

**Quy tắc:** Postgres **không** bao giờ chứa raw event; ClickHouse **không** bao giờ là nguồn sự thật về tiền.

---

## 6. Migration & tiến hoá schema

- Công cụ: Prisma Migrate (dev) + SQL thuần trong `docs/04-data/migrations/` (prod). Không sửa `schema.sql` mà không thêm migration.
- **Expand/contract** cho mọi thay đổi breaking: thêm cột nullable → backfill theo batch → đổi code → drop cột cũ (≥ 2 sprint).
- Đổi công thức PoPW ⇒ bắt buộc:
  1. bump `powp-vN`,
  2. chạy `recompute` trên dữ liệu 90 ngày vào bảng shadow,
  3. so sánh phân bố (KS test) trước khi cutover,
  4. ADR ghi lại.
- Không bao giờ `DELETE` dữ liệu tiền; chỉ `status` / cột `voided_at`.

## 7. Câu lệnh kiểm tra tính toàn vẹn (chạy hàng ngày)

```sql
-- 1) audit hash chain
WITH chk AS (
  SELECT audit_id, hash_self,
         lag(hash_self) OVER (ORDER BY audit_id) AS prev,
         hash_prev
  FROM app.audit_log
)
SELECT count(*) AS broken_links
FROM chk WHERE prev IS NOT NULL AND prev <> hash_prev;

-- 2) sổ cái kép cân
SELECT txn_id, sum(debit_usdc) AS d, sum(credit_usdc) AS c
FROM app.ledger_entries
GROUP BY txn_id
HAVING sum(debit_usdc) <> sum(credit_usdc);

-- 3) điểm mùa khớp ledger
SELECT p.user_id, p.season_id, sum(p.points) AS ledger_sum
FROM app.point_ledger p
GROUP BY 1,2
HAVING sum(p.points) < 0;

-- 4) rating không hợp lệ (phải trả 0 dòng)
SELECT count(*) FROM app.ratings
WHERE (weight = 0 AND type <> 'comment') OR (weight > 0 AND type <> 'rating');

-- 5) supply split không đủ 100%
SELECT launch_id FROM app.supply_splits
WHERE curve_bps + player_reward_bps + creator_bps + liquidity_bps + team_bps <> 10000;
```

Bốn câu đầu chạy trong job `nightly-integrity`; fail ⇒ alert on-call + chặn payout mới.
