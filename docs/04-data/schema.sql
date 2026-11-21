-- =====================================================================
-- MetaPump · PostgreSQL 16 schema (OLTP)
-- P03 artifact — nguồn sự thật cho data model, sinh từ ERD + OpenAPI
-- =====================================================================
-- Nguyên tắc:
--   * Mọi số tiền on-chain lưu NUMERIC(20,0) (lamports / base units), KHÔNG dùng float.
--   * Mọi bảng có created_at; bảng mutable có updated_at.
--   * Mọi FK có index (Postgres không tự tạo).
--   * Bảng audit là append-only (REVOKE UPDATE/DELETE).
--   * Không có cột nào lưu private key / seed phrase.
-- =====================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";   -- gen_random_uuid, digest
CREATE EXTENSION IF NOT EXISTS "pg_trgm";    -- tìm kiếm mờ (không dấu)

CREATE SCHEMA IF NOT EXISTS app;
SET search_path = app, public;

-- ---------------------------------------------------------------------
-- ENUMS
-- ---------------------------------------------------------------------
CREATE TYPE user_role        AS ENUM ('player','studio_owner','studio_editor','studio_finance','moderator','admin');
CREATE TYPE studio_tier      AS ENUM ('guest','bronze','silver','gold');
CREATE TYPE kyc_status       AS ENUM ('not_started','pending','verified','rejected');
CREATE TYPE version_status   AS ENUM ('draft','in_review','approved','live','paused','sunset','rejected');
CREATE TYPE launch_status    AS ENUM ('pending_review','scheduled','open','graduated','refunding','closed','cancelled');
CREATE TYPE milestone_status AS ENUM ('pending','evidence_submitted','verified','paid','failed');
CREATE TYPE milestone_code   AS ENUM ('M0','M1','M2','M3');
CREATE TYPE rating_type      AS ENUM ('rating','comment');
CREATE TYPE session_state    AS ENUM ('active','ended','revoked');
CREATE TYPE season_status    AS ENUM ('upcoming','active','ended','settled');
CREATE TYPE quest_status     AS ENUM ('locked','active','completed','expired');
CREATE TYPE claim_status     AS ENUM ('prepared','submitted','confirmed','finalized','failed','expired');
CREATE TYPE tx_status        AS ENUM ('received','submitted','confirmed','finalized','failed');
CREATE TYPE case_status      AS ENUM ('open','in_review','decided','escalated');
CREATE TYPE case_kind        AS ENUM ('new_game','new_version','rating_report','rating_burst','payout_dispute','sybil_cluster','abuse');
CREATE TYPE decision_kind    AS ENUM ('keep','remove','discount_batch','ban_wallet','escalate','request_more_info');
CREATE TYPE payout_status    AS ENUM ('pending_kyc','approved','paid','failed','on_hold');
CREATE TYPE dispute_status   AS ENUM ('open','in_review','upheld','rejected','withdrawn');
CREATE TYPE dossier_kind       AS ENUM ('whitepaper','tech_architecture','pitch_deck','security_review','traction_report');
CREATE TYPE dossier_status     AS ENUM ('draft','in_review','approved','live','rejected','sunset');
CREATE TYPE share_mode         AS ENUM ('public','email','private');
CREATE TYPE viewer_state       AS ENUM ('pending_invite','pending_verification','verified','blocked');
CREATE TYPE ledger_account   AS ENUM ('player_payable','studio_payable','protocol_revenue','treasury','escrow_clearing','fee_expense');

-- ---------------------------------------------------------------------
-- 1. IDENTITY
-- ---------------------------------------------------------------------
CREATE TABLE users (
  user_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address     TEXT UNIQUE,
  display_name       TEXT,
  is_guest           BOOLEAN NOT NULL DEFAULT TRUE,
  locale             TEXT NOT NULL DEFAULT 'vi',
  tier               SMALLINT NOT NULL DEFAULT 0 CHECK (tier BETWEEN 0 AND 4),
  verified_minutes   INTEGER NOT NULL DEFAULT 0 CHECK (verified_minutes >= 0),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT users_guest_or_wallet CHECK (is_guest = TRUE OR wallet_address IS NOT NULL)
);
COMMENT ON TABLE users IS 'Người dùng. Khách (is_guest) có thể nâng cấp, wallet_address được gán sau.';
CREATE INDEX users_wallet_idx ON users (wallet_address) WHERE wallet_address IS NOT NULL;

CREATE TABLE auth_challenges (
  challenge_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address     TEXT NOT NULL,
  nonce              TEXT NOT NULL UNIQUE,
  intent             TEXT NOT NULL DEFAULT 'login',
  used_at            TIMESTAMPTZ,
  expires_at         TIMESTAMPTZ NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX auth_challenges_expiry_idx ON auth_challenges (expires_at);
CREATE INDEX auth_challenges_wallet_idx ON auth_challenges (wallet_address, created_at DESC);

CREATE TABLE auth_sessions (
  session_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL UNIQUE,
  rotated_to         UUID REFERENCES auth_sessions(session_id),
  user_agent         TEXT,
  ip_hash            TEXT,                        -- hash, không lưu IP thô
  revoked_at         TIMESTAMPTZ,
  expires_at         TIMESTAMPTZ NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX auth_sessions_user_idx ON auth_sessions (user_id, created_at DESC);

-- role gắn theo studio hoặc hệ thống
CREATE TABLE user_roles (
  user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  role        user_role NOT NULL,
  studio_id   UUID,                               -- NULL cho role hệ thống
  granted_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role, studio_id)
);

-- ---------------------------------------------------------------------
-- 2. STUDIO & GAME REGISTRY
-- ---------------------------------------------------------------------
CREATE TABLE studios (
  studio_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{3,40}$'),
  display_name     TEXT NOT NULL,
  description      TEXT,
  logo_url         TEXT,
  payout_wallet    TEXT NOT NULL,
  country          TEXT NOT NULL DEFAULT 'VN',
  tier             studio_tier NOT NULL DEFAULT 'guest',
  tier_reason      TEXT,
  kyc_status       kyc_status NOT NULL DEFAULT 'not_started',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE games (
  game_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  studio_id           UUID NOT NULL REFERENCES studios(studio_id) ON DELETE RESTRICT,
  slug                TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{3,60}$'),
  title               TEXT NOT NULL,
  description         TEXT,
  category            TEXT NOT NULL,   -- genre_id: 1 trong 6 nhóm (yp-1.8), khoá sau M2
  genre_source        TEXT NOT NULL DEFAULT 'studio',  -- studio | curator
  tags                TEXT[] NOT NULL DEFAULT '{}',
  thumbnail_url       TEXT NOT NULL,
  animated_thumb_url  TEXT,
  languages           TEXT[] NOT NULL DEFAULT '{vi}',
  status              TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','takedown')),
  search_blob         TEXT GENERATED ALWAYS AS (lower(title || ' ' || coalesce(description,''))) STORED,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX games_studio_idx ON games (studio_id);
CREATE INDEX games_category_idx ON games (category);
CREATE INDEX games_search_trgm_idx ON games USING gin (search_blob gin_trgm_ops);
CREATE INDEX games_tags_idx ON games USING gin (tags);

CREATE TABLE versions (
  version_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id           UUID NOT NULL REFERENCES games(game_id) ON DELETE CASCADE,
  version           TEXT NOT NULL CHECK (version ~ '^\d+\.\d+\.\d+$'),
  status            version_status NOT NULL DEFAULT 'draft',
  bundle_url        TEXT NOT NULL,
  bundle_hash       TEXT NOT NULL CHECK (bundle_hash ~ '^sha256:[a-f0-9]{64}$'),
  bundle_bytes      BIGINT NOT NULL DEFAULT 0 CHECK (bundle_bytes >= 0),
  changelog         TEXT NOT NULL CHECK (char_length(changelog) >= 40),
  internal_notes    TEXT,
  traffic_percent   SMALLINT NOT NULL DEFAULT 100 CHECK (traffic_percent BETWEEN 0 AND 100),
  auto_rollback_bps INTEGER NOT NULL DEFAULT 300,
  released_at       TIMESTAMPTZ,
  paused_at         TIMESTAMPTZ,
  score_bayes       NUMERIC(3,2),
  score_raw         NUMERIC(3,2),
  n_weighted        INTEGER NOT NULL DEFAULT 0,
  n_total           INTEGER NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (game_id, version)
);
CREATE INDEX versions_game_idx ON versions (game_id, released_at DESC NULLS LAST);
CREATE INDEX versions_live_idx ON versions (game_id) WHERE status = 'live';

COMMENT ON COLUMN versions.traffic_percent IS 'Canary. >0 và <100 nghĩa là đang chia traffic với version khác.';
COMMENT ON COLUMN versions.changelog IS 'Bắt buộc >= 40 ký tự: người chơi cần hiểu cái gì đã đổi.';

CREATE TABLE compliance_runs (
  run_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id    UUID NOT NULL REFERENCES versions(version_id) ON DELETE CASCADE,
  bundle_hash   TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running','passed','failed')),
  checks        JSONB NOT NULL DEFAULT '[]'::jsonb,   -- [{code,label,status,detail,locations[]}]
  started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at   TIMESTAMPTZ
);
CREATE INDEX compliance_runs_version_idx ON compliance_runs (version_id, started_at DESC);

CREATE TABLE ab_tests (
  test_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id             UUID NOT NULL REFERENCES games(game_id) ON DELETE CASCADE,
  variant_a_version   UUID NOT NULL REFERENCES versions(version_id),
  variant_b_version   UUID NOT NULL REFERENCES versions(version_id),
  split_bps           INTEGER NOT NULL CHECK (split_bps BETWEEN 1000 AND 9000),
  primary_metric      TEXT NOT NULL DEFAULT 'retention_d7',
  status              TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running','paused','concluded')),
  result              JSONB,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ab_tests_game_idx ON ab_tests (game_id, status);

-- ---------------------------------------------------------------------
-- 3. PLAY SESSION & TELEMETRY
-- ---------------------------------------------------------------------
CREATE TABLE play_sessions (
  session_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID REFERENCES users(user_id) ON DELETE SET NULL,
  guest_id          TEXT,
  version_id        UUID NOT NULL REFERENCES versions(version_id) ON DELETE RESTRICT,
  session_key       TEXT NOT NULL,          -- ed25519 public key (không phải secret)
  key_expires_at    TIMESTAMPTZ NOT NULL,
  state             session_state NOT NULL DEFAULT 'active',
  started_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at          TIMESTAMPTZ,
  verified_ms       BIGINT NOT NULL DEFAULT 0 CHECK (verified_ms >= 0),
  idle_ms           BIGINT NOT NULL DEFAULT 0,
  hidden_ms         BIGINT NOT NULL DEFAULT 0,
  powp              NUMERIC(4,3) NOT NULL DEFAULT 0 CHECK (powp BETWEEN 0 AND 1),
  risk_flags        TEXT[] NOT NULL DEFAULT '{}',
  risk_detail       JSONB,
  ip_hash           TEXT,
  asn               TEXT,
  device_fingerprint TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT play_sessions_owner CHECK (user_id IS NOT NULL OR guest_id IS NOT NULL)
);
CREATE INDEX play_sessions_user_idx ON play_sessions (user_id, started_at DESC);
CREATE INDEX play_sessions_guest_idx ON play_sessions (guest_id) WHERE guest_id IS NOT NULL;
CREATE INDEX play_sessions_version_idx ON play_sessions (version_id, started_at DESC);
CREATE INDEX play_sessions_flagged_idx ON play_sessions (version_id) WHERE cardinality(risk_flags) > 0;

CREATE TABLE telemetry_batches (
  batch_id        TEXT PRIMARY KEY,                 -- do client sinh, dùng cho idempotency
  session_id      UUID NOT NULL REFERENCES play_sessions(session_id) ON DELETE CASCADE,
  sequence        INTEGER NOT NULL,
  captured_at     TIMESTAMPTZ NOT NULL,
  received_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  active_ms       INTEGER NOT NULL DEFAULT 0,
  idle_ms         INTEGER NOT NULL DEFAULT 0,
  hidden_ms       INTEGER NOT NULL DEFAULT 0,
  event_count     SMALLINT NOT NULL DEFAULT 0,
  signature       TEXT NOT NULL,
  accepted        BOOLEAN NOT NULL,
  reject_reason   TEXT,
  UNIQUE (session_id, sequence)
);
CREATE INDEX telemetry_batches_session_idx ON telemetry_batches (session_id, captured_at);

-- ---------------------------------------------------------------------
-- 4. RATINGS
-- ---------------------------------------------------------------------
CREATE TABLE ratings (
  rating_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id    UUID NOT NULL REFERENCES versions(version_id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  stars         SMALLINT NOT NULL CHECK (stars BETWEEN 1 AND 5),
  weight        NUMERIC(4,3) NOT NULL CHECK (weight BETWEEN 0 AND 1),
  weight_reason TEXT NOT NULL,
  type          rating_type NOT NULL DEFAULT 'rating',
  tags          TEXT[] NOT NULL DEFAULT '{}',
  body          TEXT CHECK (char_length(body) <= 1000),
  under_review  BOOLEAN NOT NULL DEFAULT FALSE,
  hidden        BOOLEAN NOT NULL DEFAULT FALSE,
  hidden_reason TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (version_id, user_id)
);
CREATE INDEX ratings_version_idx ON ratings (version_id, created_at DESC) WHERE hidden = FALSE;
CREATE INDEX ratings_user_idx ON ratings (user_id, created_at DESC);
COMMENT ON COLUMN ratings.weight IS 'Trọng số do server tính từ PoPW. weight=0 => type=comment, không ảnh hưởng điểm.';

CREATE TABLE rating_replies (
  rating_id   UUID PRIMARY KEY REFERENCES ratings(rating_id) ON DELETE CASCADE,
  studio_id   UUID NOT NULL REFERENCES studios(studio_id) ON DELETE CASCADE,
  body        TEXT NOT NULL CHECK (char_length(body) <= 600),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE rating_flags (
  flag_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rating_id   UUID NOT NULL REFERENCES ratings(rating_id) ON DELETE CASCADE,
  reported_by UUID REFERENCES users(user_id) ON DELETE SET NULL,
  reason      TEXT NOT NULL,
  detail      TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX rating_flags_rating_idx ON rating_flags (rating_id);

CREATE TABLE rating_snapshots (
  snapshot_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id      UUID NOT NULL REFERENCES versions(version_id) ON DELETE CASCADE,
  captured_at     TIMESTAMPTZ NOT NULL,
  merkle_root     TEXT NOT NULL,
  rating_count    INTEGER NOT NULL,
  score_bayes     NUMERIC(3,2) NOT NULL,
  anchor_tx       TEXT,
  commitment      TEXT NOT NULL DEFAULT 'processed',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (version_id, captured_at)
);
CREATE INDEX rating_snapshots_version_idx ON rating_snapshots (version_id, captured_at DESC);

-- ---------------------------------------------------------------------
-- 5. LAUNCHPAD (Version Bond)
-- ---------------------------------------------------------------------
CREATE TABLE launches (
  launch_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id            UUID NOT NULL UNIQUE REFERENCES versions(version_id) ON DELETE RESTRICT,
  studio_id             UUID NOT NULL REFERENCES studios(studio_id) ON DELETE RESTRICT,
  status                launch_status NOT NULL DEFAULT 'pending_review',
  mint_address          TEXT UNIQUE,
  curve_pda             TEXT UNIQUE,
  escrow_pda            TEXT UNIQUE,
  virtual_sol_lamports  NUMERIC(20,0) NOT NULL,
  virtual_tokens        NUMERIC(20,0) NOT NULL,
  curve_supply          NUMERIC(20,0) NOT NULL,
  graduation_sol_lamports NUMERIC(20,0) NOT NULL,
  trade_fee_bps         INTEGER NOT NULL DEFAULT 100,
  early_exit_fee_bps    INTEGER NOT NULL DEFAULT 400,
  global_epoch_cap_bps  INTEGER NOT NULL DEFAULT 1000,
  wallet_epoch_cap_bps  INTEGER NOT NULL DEFAULT 500,
  epoch_seconds         INTEGER NOT NULL DEFAULT 600,
  tokens_sold           NUMERIC(20,0) NOT NULL DEFAULT 0,
  real_sol_lamports     NUMERIC(20,0) NOT NULL DEFAULT 0,
  opens_at              TIMESTAMPTZ NOT NULL,
  graduated_at          TIMESTAMPTZ,
  refund_window_ends_at TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT launches_supply_positive CHECK (curve_supply > 0 AND virtual_tokens > curve_supply),
  CONSTRAINT launches_cap_sane CHECK (wallet_epoch_cap_bps <= global_epoch_cap_bps
                                     AND global_epoch_cap_bps <= 10000)
);
CREATE INDEX launches_status_idx ON launches (status, opens_at DESC);
CREATE INDEX launches_studio_idx ON launches (studio_id);

CREATE TABLE supply_splits (
  launch_id           UUID PRIMARY KEY REFERENCES launches(launch_id) ON DELETE CASCADE,
  curve_bps           INTEGER NOT NULL DEFAULT 4500,
  player_reward_bps   INTEGER NOT NULL DEFAULT 2000,
  creator_bps         INTEGER NOT NULL DEFAULT 2000,
  liquidity_bps       INTEGER NOT NULL DEFAULT 1000,
  team_bps            INTEGER NOT NULL DEFAULT 500,
  CONSTRAINT supply_split_sums_10000 CHECK (
    curve_bps + player_reward_bps + creator_bps + liquidity_bps + team_bps = 10000
  )
);

CREATE TABLE launch_milestones (
  milestone_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  launch_id         UUID NOT NULL REFERENCES launches(launch_id) ON DELETE CASCADE,
  code              milestone_code NOT NULL,
  title             TEXT NOT NULL,
  description       TEXT,
  verification      TEXT NOT NULL CHECK (verification IN ('build_live','vph_threshold','retention_threshold','rating_threshold','manual')),
  params            JSONB NOT NULL DEFAULT '{}'::jsonb,
  payout_bps        INTEGER NOT NULL CHECK (payout_bps BETWEEN 0 AND 10000),
  deadline_days     INTEGER NOT NULL,
  status            milestone_status NOT NULL DEFAULT 'pending',
  evidence          JSONB,
  verified_at       TIMESTAMPTZ,
  paid_lamports     NUMERIC(20,0),
  paid_signature    TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (launch_id, code)
);
CREATE INDEX launch_milestones_launch_idx ON launch_milestones (launch_id, code);

CREATE TABLE trades (
  trade_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  launch_id       UUID NOT NULL REFERENCES launches(launch_id) ON DELETE CASCADE,
  signature       TEXT NOT NULL,
  instruction_idx SMALLINT NOT NULL DEFAULT 0,
  wallet_address  TEXT NOT NULL,
  kind            TEXT NOT NULL CHECK (kind IN ('buy','sell','graduate','refund')),
  sol_lamports    NUMERIC(20,0) NOT NULL,
  tokens          NUMERIC(20,0) NOT NULL,
  fee_lamports    NUMERIC(20,0) NOT NULL DEFAULT 0,
  exit_fee_lamports NUMERIC(20,0) NOT NULL DEFAULT 0,
  price_lamports_per_token NUMERIC(30,0),
  slot            BIGINT NOT NULL,
  block_time      TIMESTAMPTZ NOT NULL,
  commitment      TEXT NOT NULL DEFAULT 'confirmed',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (signature, instruction_idx)
);
CREATE INDEX trades_launch_idx ON trades (launch_id, block_time DESC);
CREATE INDEX trades_wallet_idx ON trades (wallet_address, block_time DESC);

CREATE TABLE escrow_disbursements (
  disbursement_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  launch_id       UUID NOT NULL REFERENCES launches(launch_id) ON DELETE CASCADE,
  milestone_id    UUID NOT NULL REFERENCES launch_milestones(milestone_id),
  amount_lamports NUMERIC(20,0) NOT NULL CHECK (amount_lamports > 0),
  signature       TEXT NOT NULL UNIQUE,
  at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX escrow_disbursements_launch_idx ON escrow_disbursements (launch_id, at DESC);

CREATE TABLE refund_requests (
  refund_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  launch_id       UUID NOT NULL REFERENCES launches(launch_id) ON DELETE CASCADE,
  wallet_address  TEXT NOT NULL,
  amount_lamports NUMERIC(20,0) NOT NULL,
  fee_lamports    NUMERIC(20,0) NOT NULL,
  status          tx_status NOT NULL DEFAULT 'received',
  signature       TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (launch_id, wallet_address)
);

-- ---------------------------------------------------------------------
-- 6. SEASON & REWARDS
-- ---------------------------------------------------------------------
CREATE TABLE seasons (
  season_id          TEXT PRIMARY KEY,
  title              TEXT NOT NULL,
  starts_at          TIMESTAMPTZ NOT NULL,
  ends_at            TIMESTAMPTZ NOT NULL,
  budget_points      INTEGER NOT NULL CHECK (budget_points > 0),
  distributed_points INTEGER NOT NULL DEFAULT 0,
  status             season_status NOT NULL DEFAULT 'upcoming',
  traction_params    JSONB NOT NULL DEFAULT '{"vph":5000,"ratings":200,"window_days":14}'::jsonb,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT season_dates CHECK (ends_at > starts_at)
);

CREATE TABLE quests (
  quest_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id   TEXT NOT NULL REFERENCES seasons(season_id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('try_new_version','return_after_days','rate_with_media','explore_n_versions','daily_quest')),
  version_id  UUID REFERENCES versions(version_id),
  target      INTEGER NOT NULL CHECK (target > 0),
  points      INTEGER NOT NULL CHECK (points > 0),
  max_per_user_per_season INTEGER NOT NULL DEFAULT 1,
  expires_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX quests_season_idx ON quests (season_id);

CREATE TABLE quest_progress (
  user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  quest_id    UUID NOT NULL REFERENCES quests(quest_id) ON DELETE CASCADE,
  progress    INTEGER NOT NULL DEFAULT 0,
  status      quest_status NOT NULL DEFAULT 'active',
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, quest_id)
);

CREATE TABLE point_ledger (
  entry_id    BIGSERIAL PRIMARY KEY,
  user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  season_id   TEXT NOT NULL REFERENCES seasons(season_id),
  quest_id    UUID REFERENCES quests(quest_id),
  version_id  UUID REFERENCES versions(version_id),
  base_points INTEGER NOT NULL,
  multiplier  NUMERIC(4,2) NOT NULL DEFAULT 1.0,
  points      INTEGER NOT NULL,
  reason      TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX point_ledger_user_season_idx ON point_ledger (user_id, season_id);
COMMENT ON TABLE point_ledger IS 'Append-only. Tổng points theo (user, season) phải khớp reward_summary hiển thị cho người dùng.';

CREATE TABLE season_emission_weights (
  season_id          TEXT NOT NULL REFERENCES seasons(season_id) ON DELETE CASCADE,
  version_id         UUID NOT NULL REFERENCES versions(version_id) ON DELETE CASCADE,
  vph                INTEGER NOT NULL DEFAULT 0,
  rating_count_weighted INTEGER NOT NULL DEFAULT 0,
  milestone_met      BOOLEAN NOT NULL DEFAULT FALSE,
  emission_weight    NUMERIC(8,4) NOT NULL DEFAULT 0,
  reason_if_zero     TEXT,
  computed_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (season_id, version_id)
);

CREATE TABLE claims (
  claim_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  season_ids      TEXT[] NOT NULL,
  amount          NUMERIC(30,0) NOT NULL,
  fee_payer       TEXT NOT NULL CHECK (fee_payer IN ('protocol','user')),
  status          claim_status NOT NULL DEFAULT 'prepared',
  signature       TEXT,
  merkle_root     TEXT,
  prepared_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at      TIMESTAMPTZ NOT NULL,
  finalized_at    TIMESTAMPTZ
);
CREATE INDEX claims_user_idx ON claims (user_id, prepared_at DESC);
CREATE INDEX claims_status_idx ON claims (status) WHERE status IN ('prepared','submitted','confirmed');

-- ---------------------------------------------------------------------
-- 7. PAYOUT & LEDGER (double-entry)
-- ---------------------------------------------------------------------
CREATE TABLE payouts (
  payout_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  studio_id        UUID NOT NULL REFERENCES studios(studio_id) ON DELETE RESTRICT,
  period           TEXT NOT NULL,                 -- '2026-11'
  gross_usdc       NUMERIC(20,2) NOT NULL,
  share_pct        NUMERIC(5,2) NOT NULL,
  fees_usdc        NUMERIC(20,2) NOT NULL DEFAULT 0,
  tax_withheld_usdc NUMERIC(20,2) NOT NULL DEFAULT 0,
  net_usdc         NUMERIC(20,2) NOT NULL,
  status           payout_status NOT NULL DEFAULT 'pending_kyc',
  signature        TEXT,
  paid_at          TIMESTAMPTZ,
  line_items       JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (studio_id, period)
);
CREATE INDEX payouts_studio_idx ON payouts (studio_id, period DESC);

CREATE TABLE ledger_entries (
  entry_id      BIGSERIAL PRIMARY KEY,
  txn_id        UUID NOT NULL,                    -- nhóm các dòng của 1 giao dịch kế toán
  account       ledger_account NOT NULL,
  studio_id     UUID REFERENCES studios(studio_id),
  user_id       UUID REFERENCES users(user_id),
  debit_usdc    NUMERIC(20,2) NOT NULL DEFAULT 0,
  credit_usdc   NUMERIC(20,2) NOT NULL DEFAULT 0,
  ref_type      TEXT NOT NULL,                    -- payout | claim | curve_fee | iap | ads
  ref_id        TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ledger_one_side CHECK (
    (debit_usdc > 0 AND credit_usdc = 0) OR (credit_usdc > 0 AND debit_usdc = 0)
  )
);
CREATE INDEX ledger_txn_idx ON ledger_entries (txn_id);
CREATE INDEX ledger_studio_idx ON ledger_entries (studio_id, created_at DESC);
COMMENT ON TABLE ledger_entries IS 'Double-entry: mỗi txn_id phải có tổng debit = tổng credit. Job reconcile kiểm tra hàng ngày.';

-- ---------------------------------------------------------------------
-- 8. MODERATION & AUDIT
-- ---------------------------------------------------------------------
CREATE TABLE moderation_cases (
  case_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind        case_kind NOT NULL,
  status      case_status NOT NULL DEFAULT 'open',
  priority    TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  subject_type TEXT NOT NULL,
  subject_id  TEXT NOT NULL,
  summary     TEXT NOT NULL,
  evidence    JSONB,
  evidence_hash TEXT,
  assignee    UUID REFERENCES users(user_id),
  sla_due_at  TIMESTAMPTZ NOT NULL,
  decided_at  TIMESTAMPTZ,
  decision    decision_kind,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX moderation_cases_open_idx ON moderation_cases (status, sla_due_at) WHERE status IN ('open','in_review');
CREATE INDEX moderation_cases_subject_idx ON moderation_cases (subject_type, subject_id);

CREATE TABLE audit_log (
  audit_id      BIGSERIAL PRIMARY KEY,
  at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_id      UUID,
  actor_label   TEXT NOT NULL,
  action        TEXT NOT NULL,
  target_type   TEXT NOT NULL,
  target_id     TEXT NOT NULL,
  reason        TEXT,
  evidence_hash TEXT,
  meta          JSONB NOT NULL DEFAULT '{}'::jsonb,
  hash_prev     TEXT NOT NULL,
  hash_self     TEXT NOT NULL
);
CREATE INDEX audit_log_at_idx ON audit_log (at DESC);
CREATE INDEX audit_log_actor_idx ON audit_log (actor_id, at DESC);
CREATE INDEX audit_log_target_idx ON audit_log (target_type, target_id);
COMMENT ON TABLE audit_log IS 'Append-only. hash_self = sha256(hash_prev || canonical_json(row)). Job verify chain chạy hàng ngày.';

CREATE TABLE disputes (
  dispute_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payout_id   UUID NOT NULL REFERENCES payouts(payout_id) ON DELETE CASCADE,
  studio_id   UUID NOT NULL REFERENCES studios(studio_id) ON DELETE CASCADE,
  status      dispute_status NOT NULL DEFAULT 'open',
  statement   TEXT NOT NULL,
  session_ids UUID[] NOT NULL DEFAULT '{}',
  attachments TEXT[] NOT NULL DEFAULT '{}',
  sla_due_at  TIMESTAMPTZ NOT NULL,
  outcome     JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX disputes_studio_idx ON disputes (studio_id, created_at DESC);

CREATE TABLE dispute_messages (
  message_id  BIGSERIAL PRIMARY KEY,
  dispute_id  UUID NOT NULL REFERENCES disputes(dispute_id) ON DELETE CASCADE,
  actor       TEXT NOT NULL CHECK (actor IN ('studio','moderator','system')),
  actor_id    UUID,
  body        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE takedowns (
  takedown_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type   TEXT NOT NULL,
  target_id     TEXT NOT NULL,
  reason_code   TEXT NOT NULL,
  legal_basis   TEXT NOT NULL,
  immediate     BOOLEAN NOT NULL DEFAULT TRUE,
  effective_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  by_user_id    UUID REFERENCES users(user_id),
  audit_id      BIGINT REFERENCES audit_log(audit_id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- 9. TRANSACTION TRACKING & IDEMPOTENCY
-- ---------------------------------------------------------------------
CREATE TABLE tx_intents (
  intent_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  signature     TEXT NOT NULL UNIQUE,
  user_id       UUID REFERENCES users(user_id),
  intent        TEXT NOT NULL CHECK (intent IN ('bond_buy','bond_sell','claim','refund','payout')),
  context_id    TEXT,
  status        tx_status NOT NULL DEFAULT 'received',
  slot          BIGINT,
  error_code    TEXT,
  error_message TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX tx_intents_status_idx ON tx_intents (status) WHERE status NOT IN ('finalized','failed');

CREATE TABLE idempotency_keys (
  key          TEXT NOT NULL,
  user_id      UUID,
  route        TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  status_code  SMALLINT NOT NULL,
  response     JSONB NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at   TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (key, route)
);
CREATE INDEX idempotency_expiry_idx ON idempotency_keys (expires_at);

CREATE TABLE feature_flags (
  flag_key    TEXT PRIMARY KEY,
  enabled     BOOLEAN NOT NULL DEFAULT FALSE,
  rollout_bps INTEGER NOT NULL DEFAULT 0 CHECK (rollout_bps BETWEEN 0 AND 10000),
  cohorts     JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE indexer_checkpoints (
  stream          TEXT PRIMARY KEY,
  last_slot       BIGINT NOT NULL,
  last_signature  TEXT,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- 10. READ MODEL: VPH aggregate (materialized, refresh theo lịch)
-- ---------------------------------------------------------------------
CREATE TABLE version_daily_stats (
  version_id        UUID NOT NULL REFERENCES versions(version_id) ON DELETE CASCADE,
  day               DATE NOT NULL,
  verified_minutes  BIGINT NOT NULL DEFAULT 0,
  sessions          INTEGER NOT NULL DEFAULT 0,
  unique_players    INTEGER NOT NULL DEFAULT 0,
  sessions_flagged  INTEGER NOT NULL DEFAULT 0,
  ratings_new       INTEGER NOT NULL DEFAULT 0,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (version_id, day)
);
CREATE INDEX version_daily_stats_day_idx ON version_daily_stats (day DESC);

-- ---------------------------------------------------------------------
-- 11. TRIGGERS
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['users','studios','games','versions','launches','ratings','disputes','tx_intents','dossiers']
  LOOP
    EXECUTE format('CREATE TRIGGER %I_touch BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION touch_updated_at()', t, t);
  END LOOP;
END $$;

-- audit_log: bất biến
CREATE OR REPLACE FUNCTION audit_log_immutable() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only';
END $$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_no_update BEFORE UPDATE OR DELETE ON audit_log
FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();

-- point_ledger: append-only
CREATE TRIGGER point_ledger_no_update BEFORE UPDATE OR DELETE ON point_ledger
FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();

-- ratings.weight phải khớp type
ALTER TABLE ratings ADD CONSTRAINT ratings_weight_type_consistent
  CHECK ((weight = 0 AND type = 'comment') OR (weight > 0 AND type = 'rating'));

-- claim phải có ít nhất 1 season
ALTER TABLE claims ADD CONSTRAINT claims_seasons_not_empty CHECK (cardinality(season_ids) > 0);


-- ---------------------------------------------------------------------
-- 13. Hồ sơ dự án (M11) — tài liệu chia sẻ có kiểm soát
-- Bất biến quan trọng:
--   • share_links KHÔNG lưu token gốc, chỉ sha256(token)
--   • document_views.watermark_id là UNIQUE và in lên mọi trang ⇒ truy vết được
--   • document_files không bị ghi đè: mỗi lần upload là một version_no mới
-- ---------------------------------------------------------------------
CREATE TABLE dossiers (
  dossier_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  studio_id        UUID NOT NULL REFERENCES studios(studio_id) ON DELETE RESTRICT,
  game_id          UUID REFERENCES games(game_id) ON DELETE SET NULL,
  kind             dossier_kind NOT NULL,
  title            TEXT NOT NULL CHECK (length(title) BETWEEN 3 AND 160),
  summary          TEXT CHECK (summary IS NULL OR length(summary) <= 600),
  status           dossier_status NOT NULL DEFAULT 'draft',
  reject_reason    TEXT,
  created_by       TEXT NOT NULL,
  approved_by      TEXT,
  approved_at      TIMESTAMPTZ,
  published_at     TIMESTAMPTZ,
  sunset_at        TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- từ chối phải có lý do; các trạng thái khác không được có lý do
  CONSTRAINT dossiers_reject_reason_required
    CHECK ((status = 'rejected') = (reject_reason IS NOT NULL)),
  CONSTRAINT dossiers_approved_has_actor
    CHECK (status NOT IN ('approved','live') OR approved_by IS NOT NULL)
);

CREATE TABLE dossier_files (
  file_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id       UUID NOT NULL REFERENCES dossiers(dossier_id) ON DELETE RESTRICT,
  version_no       INTEGER NOT NULL CHECK (version_no > 0),
  filename         TEXT NOT NULL,
  mime             TEXT NOT NULL CHECK (mime = 'application/pdf'),
  byte_size        BIGINT NOT NULL CHECK (byte_size BETWEEN 800 AND 41943040),
  sha256           TEXT NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  page_count       INTEGER NOT NULL CHECK (page_count >= 0),
  storage_key      TEXT NOT NULL,
  is_current       BOOLEAN NOT NULL DEFAULT true,
  uploaded_by      TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (dossier_id, version_no)
);
-- đúng một bản hiện hành cho mỗi hồ sơ
CREATE UNIQUE INDEX dossier_files_one_current
  ON dossier_files (dossier_id) WHERE is_current;

CREATE TABLE share_links (
  link_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id       UUID NOT NULL REFERENCES dossiers(dossier_id) ON DELETE CASCADE,
  token_hash       TEXT NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  label            TEXT NOT NULL DEFAULT '' CHECK (length(label) <= 80),
  mode             share_mode NOT NULL,
  passcode_hash    TEXT,
  expires_at       TIMESTAMPTZ,
  max_views        INTEGER CHECK (max_views IS NULL OR max_views > 0),
  view_count       INTEGER NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  download_allowed BOOLEAN NOT NULL DEFAULT false,
  watermark_enabled BOOLEAN NOT NULL DEFAULT true,
  allowlist_only   BOOLEAN NOT NULL DEFAULT false,
  revoked_at       TIMESTAMPTZ,
  created_by       TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT share_links_private_is_allowlist CHECK (mode <> 'private' OR allowlist_only),
  CONSTRAINT share_links_count_within_max CHECK (max_views IS NULL OR view_count <= max_views)
);

CREATE TABLE share_link_viewers (
  viewer_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id          UUID NOT NULL REFERENCES share_links(link_id) ON DELETE CASCADE,
  email            TEXT NOT NULL CHECK (position('@' in email) > 1 AND email = lower(email)),
  domain           TEXT NOT NULL,
  state            viewer_state NOT NULL DEFAULT 'pending_invite',
  verify_code      TEXT,
  verified_at      TIMESTAMPTZ,
  first_seen_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at     TIMESTAMPTZ,
  view_count       INTEGER NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  UNIQUE (link_id, email)
);

CREATE TABLE document_views (
  view_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id          UUID NOT NULL REFERENCES share_links(link_id) ON DELETE CASCADE,
  dossier_id       UUID NOT NULL REFERENCES dossiers(dossier_id) ON DELETE CASCADE,
  file_id          UUID NOT NULL REFERENCES dossier_files(file_id) ON DELETE RESTRICT,
  viewer_id        UUID REFERENCES share_link_viewers(viewer_id) ON DELETE SET NULL,
  watermark_id     TEXT NOT NULL UNIQUE CHECK (watermark_id ~ '^WM-[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  ip_hash          TEXT NOT NULL,
  ua_hash          TEXT NOT NULL,
  view_token_hash  TEXT NOT NULL UNIQUE,
  started_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_page        INTEGER NOT NULL DEFAULT 1,
  pages_viewed     INTEGER NOT NULL DEFAULT 0,
  seconds          INTEGER NOT NULL DEFAULT 0 CHECK (seconds >= 0),
  completed        BOOLEAN NOT NULL DEFAULT false,
  ended_at         TIMESTAMPTZ
);
CREATE INDEX document_views_dossier_time ON document_views (dossier_id, started_at DESC);
CREATE INDEX document_views_viewer ON document_views (viewer_id) WHERE viewer_id IS NOT NULL;

CREATE TABLE document_page_views (
  view_id          UUID NOT NULL REFERENCES document_views(view_id) ON DELETE CASCADE,
  page_no          INTEGER NOT NULL CHECK (page_no > 0),
  seconds          INTEGER NOT NULL DEFAULT 0 CHECK (seconds >= 0),
  first_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (view_id, page_no)
);

-- ---------------------------------------------------------------------
-- 12. VIEWS cho UI (read model)
-- ---------------------------------------------------------------------
CREATE VIEW v_game_cards AS
SELECT
  g.game_id,
  g.slug,
  g.title,
  s.slug           AS studio_slug,
  s.display_name   AS studio_name,
  s.tier           AS studio_tier,
  v.version        AS current_version,
  v.version_id     AS current_version_id,
  g.thumbnail_url,
  v.score_bayes,
  v.n_weighted     AS rating_count_weighted,
  coalesce(sum(ds.verified_minutes) FILTER (WHERE ds.day >= current_date - 7), 0) / 60 AS vph_7d,
  (v.released_at IS NOT NULL AND v.released_at > now() - interval '7 days') AS is_new_version,
  v.released_at
FROM games g
JOIN studios s ON s.studio_id = g.studio_id
JOIN LATERAL (
  SELECT * FROM versions
   WHERE game_id = g.game_id AND status IN ('live','paused')
   ORDER BY released_at DESC NULLS LAST, created_at DESC
   LIMIT 1
) v ON TRUE
LEFT JOIN version_daily_stats ds ON ds.version_id = v.version_id
WHERE g.status = 'active'
GROUP BY g.game_id, g.slug, g.title, s.slug, s.display_name, s.tier,
         v.version, v.version_id, g.thumbnail_url, v.score_bayes, v.n_weighted, v.released_at;

-- v_dossier_public: hồ sơ công khai, KHÔNG chứa token/link/storage_key
CREATE VIEW v_dossier_public AS
SELECT
  d.dossier_id,
  d.kind,
  d.title,
  d.summary,
  g.slug          AS game_slug,
  s.slug          AS studio_slug,
  s.display_name  AS studio_name,
  f.page_count,
  f.sha256,
  d.published_at,
  d.updated_at
FROM dossiers d
JOIN studios s ON s.studio_id = d.studio_id
LEFT JOIN games g ON g.game_id = d.game_id
JOIN dossier_files f ON f.dossier_id = d.dossier_id AND f.is_current
WHERE d.status = 'live';

COMMIT;
