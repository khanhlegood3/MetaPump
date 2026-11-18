# Test Strategy (P04/P05)

> Nguyên tắc AI-Agile: **test sinh từ living docs**, không từ trí tưởng tượng của dev. Mỗi test mang ID của BDD scenario gốc ⇒ truy vết được 2 chiều.

---

## 1. Test pyramid cho MetaPump

```
                    ┌─────────────────────┐
                    │  E2E (Playwright)    │  14 kịch bản = 6 luồng chính
                    └──────────┬──────────┘
                 ┌─────────────▼──────────────┐
                 │ Contract tests (Prism/MSW)  │  OpenAPI ↔ client ↔ server
                 └──────────┬─────────────────┘
              ┌─────────────▼──────────────────┐
              │ Integration (supertest + PG)    │  62 endpoint, state machine
              └──────────┬────────────────────┘
          ┌───────────────▼───────────────────────┐
          │ Unit (jest / cargo test / pytest)      │  ≥ 80% / 90% money
          └───────────────┬───────────────────────┘
     ┌────────────────────▼──────────────────────────┐
     │ Property & fuzz (Trident, hypothesis)          │  invariants I1–I12
     └────────────────────┬──────────────────────────┘
                ┌─────────▼──────────┐
                │ Differential (Py vs Rust curve) │
                └────────────────────┘
```

---

## 2. Mapping BDD → test

| Feature | Scenario | Tầng test | Tên test (bắt buộc chứa ID) |
|---|---|---|---|
| play.feature | PLAY-01..11 | integration + e2e | `it('[PLAY-05] idempotent telemetry batch')` |
| rate.feature | RATE-01..08 | unit (score) + integration | `it('[RATE-04] discount burst 80%')` |
| auth.feature | AUTH-01..06 | integration | `it('[AUTH-02] reject reused nonce')` |
| publish.feature | PUBLISH-01..08 | integration + e2e | `it('[PUBLISH-02] fail ASSET_TOO_LARGE')` |
| fund.feature | FUND-01..10 | integration + anchor test | `it('[FUND-04] play gate on-chain')` |
| reward.feature | REWARD-01..09 | integration | `it('[REWARD-05] emission 0 below milestone')` |
| trust.feature | TRUST-01..08 | integration | `it('[TRUST-04] hash chain intact')` |
| ops.feature | OPS-01..06 | integration + CI job | `it('[OPS-06] docs drift fails build')` |

**CI check:** mỗi scenario ID phải xuất hiện trong ít nhất 1 tên test. Script `scripts/check_bdd_coverage.py` fail nếu thiếu.

---

## 3. Test theo module

### 3.1 API (NestJS)

| Loại | Công cụ | Phủ | Gate |
|---|---|---|---|
| Unit | Jest | service, pure logic (score, quote wrapper, ledger) | 80% dòng, 90% module tiền |
| Integration | Jest + supertest + testcontainers (PG 16, Redis) | Mỗi endpoint: happy + 4xx chính + idempotency | 62 endpoint có ≥ 3 case |
| Contract | Prism (spec) + MSW (frontend) | Request/response khớp OpenAPI | Không drift |
| Auth matrix | Jest | Mỗi role × mỗi endpoint nhạy cảm | Không có IDOR |

**Test bắt buộc đặc thù:**
- `idempotency.spec`: cùng key + payload khác ⇒ 422; cùng key + payload giống ⇒ replay.
- `studio-scoping.spec`: studio A không đọc được bất kỳ resource nào của studio B (liệt kê toàn bộ endpoint).
- `money-precision.spec`: mọi phép tính tiền dùng string/BigInt, không float; test case với `2^53+1`.

### 3.2 Score engine (rating)

Test theo bảng, không chỉ happy path:

| Case | Input | Expect |
|---|---|---|
| Bayesian với n nhỏ | 1 đánh giá 5 sao, prior 3.8, weight 100 | score ≈ 3.81 (không nhảy lên 5) |
| weight = 0 | 100 comment 1 sao | score không đổi |
| Burst | 200 rating trong 10' với 200 ví mới | batch weight giảm ≥ 80% |
| Mixed | 50 thật + 200 bot | score giảm < 0.2 |
| Recompute | Chạy 2 lần cùng input | cùng output (deterministic) |

### 3.3 PoPW / Risk Engine (Python)

| Loại | Phủ |
|---|---|
| Unit | Từng feature: duration, input entropy, visibility, ASN |
| Property | `powp ∈ [0,1]`, `verified_ms ≤ active_ms`, không âm |
| Golden set | 500 session đã gán nhãn tay (bot/thật); precision ≥ 0.95, recall ≥ 0.85 |
| Regression | Khi đổi công thức, chạy lại golden set; so sánh |
| Adversarial | Session giả lập: headless, no-input, replay, time-warp |

### 3.4 On-chain (Anchor + Trident)

| Loại | Phủ | Gate |
|---|---|---|
| Unit (bankrun) | Mỗi instruction, mọi error code | 100% error code có test |
| Integration | buy→sell→graduate→escrow→refund→claim | Toàn bộ flow |
| Property (Trident) | I1–I12 | 10k runs, 0 panic |
| Differential | 1,000 scenario random: Rust on-chain vs Python model | Khớp ±1 lamport |
| Adversarial | Mọi threat trong `security.md` §2 | Pass (tấn công bị chặn) |
| Compute budget | Mỗi instruction | ≤ budget đã cam kết |

**Test quyết định (quan trọng nhất):**
```rust
#[test]
fn bot_cannot_snipe_without_play_proof() { /* FUND-04 */ }

#[test]
fn epoch_cap_limits_single_block_pump() { /* FUND-04b */ }

#[test]
fn exit_fee_flows_to_player_pool_not_protocol() { /* I8 */ }

#[test]
fn creator_cannot_withdraw_before_milestone() { /* FUND-05 */ }

#[test]
fn refund_after_partial_sell_pays_only_remaining() { /* §3.6 */ }

#[test]
fn vault_never_undercollateralized() { /* I1 */ }
```

### 3.5 Frontend (Next.js)

| Loại | Công cụ | Phủ |
|---|---|---|
| Unit | Vitest | Component thuần, format tiền, i18n |
| Visual | Chromatic | 32 screen × 4 state |
| A11y | axe-core trong Playwright | 0 violation serious trên 6 luồng |
| E2E | Playwright | F1–F7 |
| Performance | Lighthouse CI | Budget trong `ci-cd.md` |

**E2E phải chạy với API mock (MSW) và với staging thật** — hai lần. Mock để nhanh, staging để bắt drift.

### 3.6 Data integrity

Job `nightly-integrity` chạy 4 câu SQL trong [`erd.md` §7](../04-data/erd.md#7-câu-lệnh-kiểm-tra-tính-toàn-vẹn-chạy-hàng-ngày). Fail ⇒ P1 alert.

---

## 4. Môi trường test

| Môi trường | Dùng cho | Dữ liệu |
|---|---|---|
| Local (testcontainers) | Unit + integration | Seed script, reset mỗi lần |
| CI | Tất cả trừ E2E staging | Ephemeral |
| Staging | E2E, soak, DAST, pen-test | Synthetic + anonymized copy (không dùng data thật) |
| Devnet | Anchor integration | SOL giả |
| Mainnet staging | Smoke trước GA | Launch thật với ≤ 0.1 SOL |

**Không bao giờ** dùng dữ liệu production thật trên môi trường test. Nếu cần copy, phải anonymize (hash wallet, xoá PII).

---

## 5. Đo chất lượng

| Metric | Target | Nguồn |
|---|---|---|
| Line coverage | ≥ 80% | Jest/cargo |
| Money-module coverage | ≥ 90% | Jest/cargo |
| Branch coverage | ≥ 70% | |
| Mutation score (money) | ≥ 60% | Stryker (optional, S11) |
| BDD scenario có test | 100% | `check_bdd_coverage.py` |
| Error code có test | 100% | grep + annotation |
| Flaky test rate | < 2% | Lịch sử CI |
| Thời gian CI (PR) | < 12 phút | |
| Fuzz runs | 1k/PR, 10k/nightly | Trident |

---

## 6. Test không làm (và lý do)

| Không làm | Vì sao |
|---|---|
| 100% coverage | Đo dòng không đo hành vi; tập trung vào money & abuse |
| Snapshot test toàn bộ UI | Nhiễu cao, giá trị thấp; dùng visual test có kiểm soát |
| Test UI on-chain (chỉ test program) | Không chạy được validator trong browser; dùng bankrun |
| Load test hàng ngày | Tốn kém; chạy trước GA và mỗi major release |

---

## 9. Drill & chaos — kiểm chứng giả thuyết vận hành

Unit test không chứng minh được hệ thống chịu sự cố. Danh sách drill bắt buộc, mẫu ghi chép và tiêu chí pass nằm ở
[`drills/README.md`](drills/README.md) — mỗi drill phải có file `YYYY-MM-DD-*.md` với timeline lấy từ log thật.

| Drill | Kiểm chứng điều gì | ADR / gap liên quan |
|---|---|---|
| D1 Rollback | Version cũ vẫn chạy sau khi deploy hỏng | [ADR-0012](../08-adr/ADR-0012-modular-monolith.md) |
| D6 Restore PITR | RPO/RTO thực tế đúng cam kết | [ADR-0013](../08-adr/ADR-0013-single-region.md) |
| D9 Redis node loss | Telemetry không mất sau khi ACK | [ADR-0008](../08-adr/ADR-0008-redis-streams.md) |
| D10 ClickHouse down | Degrade đúng, không 500 | [gap G-11](../06-nfr/waf-review.md) |
| Chaos tổng thể | Hành vi dưới nhiễu ngẫu nhiên | [ADR-0014](../08-adr/ADR-0014-chaos-testing.md) |

**Nguyên tắc:** chaos test **thủ công trước GA** (ADR-0014); tự động hoá chỉ sau khi có ≥ 3 drill PASS và on-call quen quy trình.
