# Instruction Specs — MetaPump Programs

> 14 instruction. Mỗi instruction ghi: accounts, args, validation, effect, lỗi, CU budget.
> Quy ước mã lỗi: `#[error_code] E_*` — liệt kê trong [`security.md`](security.md#7-lỗi-và-cách-client-xử-lý).

---

## A. `metapump_registry`

### A1. `register_version`
**Mục đích:** ghi một version đã approved lên chain, tạo danh tính bất biến cho nó.

| Account | Loại | Ghi chú |
|---|---|---|
| `version` | init, PDA `["version", game_id, semver]` | |
| `studio` | signer | Phải khớp `studio` trong game off-chain |
| `launch_authority` | signer | Squads; chỉ cần khi `allow_launch = true` |
| `system_program` | | |

```rust
pub struct RegisterVersionArgs {
    pub game_id: [u8;16],
    pub version: [u8;16],
    pub bundle_hash: [u8;32],
    pub allow_launch: bool,
}
```
**Validate:** `version` chưa tồn tại (init sẽ tự fail); `bundle_hash != [0;32]`.
**Effect:** tạo `VersionAccount` với `status = Live`, `created_at = now`, `live_at = now`.
**Lỗi:** `E_INVALID_BUNDLE_HASH`, `E_VERSION_EXISTS` (từ init), `E_UNAUTHORIZED_STUDIO`.
**CU:** ~25k.

### A2. `anchor_rating_root`
**Mục đích:** neo merkle root của snapshot rating mỗi giờ.

| Account | Loại |
|---|---|
| `version` | mut, PDA |
| `rating_root` | init, PDA `["rating_root", version, hour]` |
| `publisher` | signer, phải là `RATING_PUBLISHER` authority |

```rust
pub struct AnchorRatingRootArgs {
    pub hour_index: u32,
    pub merkle_root: [u8;32],
    pub rating_count: u32,
    pub score_bps: u16,
}
```
**Validate:**
- `hour_index == clock.unix_timestamp / 3600` (không cho back-date).
- `merkle_root != [0;32]`.
- `score_bps <= 500`.
- `rating_count >= version.rating_count` (đơn điệu).

**Effect:** tạo `RatingRootAccount`, cập nhật `version.rating_root_latest`, `score_bps`, `rating_root_slot`.

**Lỗi:** `E_STALE_OR_FUTURE_HOUR`, `E_NON_MONOTONIC_COUNT`, `E_SCORE_OUT_OF_RANGE`, `E_UNAUTHORIZED_PUBLISHER`.

### A3. `update_play_proof`
**Mục đích:** oracle cập nhật PoPW/tier cho một ví (đầu vào cho play-gate).

| Account | Loại |
|---|---|
| `play_proof` | init_if_needed, PDA `["play_proof", wallet]` |
| `wallet` | readonly (không cần signer — đây là dữ liệu *về* ví) |
| `oracle_a`, `oracle_b` | **cả hai** phải signer |

```rust
pub struct UpdatePlayProofArgs {
    pub value_a: u32,   // verified minutes total, theo oracle A
    pub value_b: u32,   // theo oracle B
    pub observed_at: i64,
}
```
**Validate (chống lạm dụng, xem [overview §5](overview.md#5-ranh-giới-tin-cậy-cái-gì-không-ở-on-chain)):**
- `clock.slot - pda.last_update_slot >= 150`.
- `min(value_a, value_b) <= pda.verified_minutes_total + 240` (tối đa +4 giờ/ngày).
- `observed_at` trong khoảng `now - 300 .. now`.
- Không cho giảm `verified_minutes_total`.

**Effect:** `verified_minutes_total = max(cũ, min(a,b))`; `tier` = suy ra deterministic; `last_update_*` cập nhật.

**Lỗi:** `E_ORACLE_RATE_LIMITED`, `E_ORACLE_JUMP_TOO_LARGE`, `E_STALE_ORACLE_DATA`, `E_NON_MONOTONIC_PROOF`.

---

## B. `metapump_curve`

### B1. `register_launch`
**Mục đích:** tạo bond cho một version. Chỉ gọi được **một lần** cho mỗi version.

| Account | Loại |
|---|---|
| `version` | readonly, PDA registry, phải `status = Live` |
| `launch` | init, PDA `["launch", version]` |
| `bond_mint` | init, PDA `["bond_mint", launch]`, Token-2022, decimals 6, supply 1e15 |
| `curve_vault` | init, PDA `["curve_vault", launch]` (system account, không phải ATA) |
| `player_reward_vault` | init PDA `["player_reward_vault", launch]` |
| `escrow` | init, PDA `["escrow", launch]` (owner = escrow program) |
| `payer` | signer, mut (trả rent; protocol trả) |
| `authority` | signer = `LAUNCH_AUTHORITY` (Squads) |
| `mint_authority` | PDA `["mint_authority", launch]` |
| `token_program` | Token-2022 |
| `associated_token_program`, `system_program`, `rent` | |

```rust
pub struct RegisterLaunchArgs {
    pub virtual_sol: u64,             // 60 SOL = 60_000_000_000
    pub virtual_tokens: u64,          // 1_073_000_000_000_000
    pub curve_supply: u64,            // 600_000_000_000_000
    pub graduation_real_sol: u64,     // suy ra, kiểm tra khớp
    pub trade_fee_bps: u16,           // 100
    pub early_exit_fee_bps: u16,      // 400
    pub global_epoch_cap_bps: u16,    // 1000 (10% curve / epoch)
    pub wallet_epoch_cap_bps: u16,    // 500  (5% curve / epoch)
    pub epoch_seconds: u32,           // 600
    pub play_gate_minutes: u16,       // 10
    pub play_gate_window_hours: u16,  // 24
    pub early_exit_window_seconds: u32, // 259200 (72h)
    pub opens_at: i64,
    pub milestones: [MilestoneInit; 4], // code, verification, payout_bps, deadline_days
}
```
**Validate:**
- Params nằm trong **biên protocol**: `virtual_sol ∈ [30, 100] SOL`, `curve_supply / total_supply ∈ [50%, 70%]`, `trade_fee_bps ∈ [50, 200]`, `global_epoch_cap_bps ∈ [500, 2000]`, `wallet_epoch_cap_bps ∈ [200, 1000]`, `wallet_cap ≤ global_cap`, `early_exit_fee_bps ∈ [0, 800]`. Ngoài biên ⇒ `E_PARAM_OUT_OF_BOUNDS`.
- `graduation_real_sol` phải khớp công thức từ `virtual_sol`, `virtual_tokens`, `curve_supply` (sai số 0) — client tính lại được, tránh studio đặt số sai.
- `sum(milestones.payout_bps) == 10000`.
- `opens_at` trong tương lai ≤ 30 ngày.

**Effect:** mint 1e15 base units vào `curve_vault`; phân bổ 5 phần theo [tokenomics §4](tokenomics.md#4-phân-bổ-supply--vesting-theo-play). Tạo `LaunchAccount status = Scheduled`.

**Lỗi:** `E_LAUNCH_EXISTS`, `E_VERSION_NOT_LIVE`, `E_PARAM_OUT_OF_BOUNDS`, `E_MILESTONE_SUM_INVALID`, `E_INVALID_OPEN_TIME`, `E_GRADUATION_MISMATCH`.

**CU:** ~60k.

### B2. `open_launch`
**Mục đích:** chuyển `Scheduled → Open` khi tới `opens_at`. Không cần ai gọi — nhưng cần cho test xác định.

**Validate:** `clock.unix_timestamp >= opens_at`; signer bất kỳ (permissionless crank).
**Effect:** `status = Open`; snapshot `epoch_index = 0`.
**Lỗi:** `E_NOT_YET_OPEN`, `E_INVALID_STATE`.

### B3. `buy`
**Mục đích:** mua bond trên curve, enforce play-gate + epoch cap.

| Account | Loại |
|---|---|
| `launch` | mut |
| `buyer` | signer, mut |
| `buyer_bond_ata` | init_if_needed, ATA của buyer |
| `holder` | init_if_needed, PDA `["holder", launch, buyer]` |
| `epoch_record` | init_if_needed, PDA `["epoch", launch, epoch_index]` |
| `play_proof` | readonly, PDA `["play_proof", buyer]` |
| `curve_vault` | mut |
| `player_reward_vault` | readonly |
| `treasury` | mut (protocol ATA) |
| `version_treasury` | mut (ATA của version) |
| `bond_mint` | mut |
| `token_program`, `system_program` | |

```rust
pub struct BuyArgs {
    pub amount_in: u64,     // lamports, đã bao gồm phí
    pub min_tokens_out: u64, // slippage guard
}
```
**Validate (theo thứ tự, fail sớm để tiết kiệm CU):**
1. `launch.status == Open`.
2. `clock.unix_timestamp >= launch.opens_at`.
3. `amount_in > 0` và `amount_in <= MAX_BUY_LAMPORTS (10 SOL)` ⇒ chống fat-finger.
4. **Play gate** (chỉ trong `play_gate_window_hours` đầu): `play_proof.verified_minutes_total >= play_gate_minutes` ⇒ nếu không `E_PLAY_GATE_NOT_SATISFIED`. Không có `play_proof` account ⇒ coi như 0 phút.
5. **Epoch roll:** nếu `now >= epoch_start + epoch_seconds`, tăng `epoch_index`, reset counters (tạo `EpochRecord` mới).
6. **Global epoch cap:** `epoch_record.tokens_sold + tokens_out <= curve_supply * global_epoch_cap_bps / 10000`
   ⇒ `E_EPOCH_CAP_EXCEEDED` (buộc sang epoch kế tiếp sau `epoch_seconds`).
7. **Per-wallet epoch cap:** `holder.epoch_bought + tokens_out <= curve_supply * wallet_epoch_cap_bps / 10000`
   ⇒ `E_WALLET_EPOCH_CAP_EXCEEDED`.
   > Vì sao hai cap khác nhau: cap **global** chặn việc bơm vốn làm méo đường giá trong một khung (bảo vệ người mua sau);
   > cap **per-ví** chặn một ví hút hết curve dù có chia nhỏ qua nhiều khung (bảo vệ phân bố).
8. `launch.tokens_sold + tokens_out <= curve_supply` ⇒ nếu vượt, **clamp** xuống đúng phần còn lại và trả lại SOL thừa (`E_PARTIAL_FILL` không phải lỗi, trả `Filled { filled, refunded }`).
9. `tokens_out >= min_tokens_out` ⇒ `E_SLIPPAGE_EXCEEDED`.

**Math (constant product, virtual reserves):**
```
R = K/(VT - s) - V                       // real SOL ứng với sold = s
out = (VT - s) - K/(V + R + amount_net)  // token nhận
amount_net = amount_in * (10000 - trade_fee_bps) / 10000
fee = amount_in - amount_net
```
> Dùng `u128` trung gian cho `K = (V+R) * (VT-s)`; `VT-s > 0` luôn vì `s <= curve_supply < VT`.

**Effect:**
- transfer `amount_in` SOL: buyer → curve_vault.
- fee split: `fee * 50%` → treasury, `fee * 50%` → version_treasury (2 transfer).
- mint `tokens_out` bond từ curve_vault ATA → buyer ATA (transfer, không phải mint mới).
- `launch.tokens_sold += out`, `launch.real_sol += amount_net`.
- `holder.tokens += out`, `holder.sol_invested += amount_in`, `holder.epoch_bought += out`.
- `epoch_record.tokens_sold += out`.
- Emit `Bought { buyer, amount_in, tokens_out, fee, price_after }`.

**CU:** ~55k (2 SOL transfer + 1 token transfer + hook).

### B4. `sell`
**Mục đích:** bán bond về curve, áp exit fee nếu bán sớm hoặc tier thấp.

```rust
pub struct SellArgs {
    pub amount_tokens: u64,
    pub min_sol_out: u64,
}
```
**Validate:**
1. `launch.status == Open` (nếu đã graduated ⇒ bán trên AMM).
2. `holder.tokens >= amount_tokens`.
3. `sol_out = R(s) - R(s - amount_tokens)`, `<= launch.real_sol` (không thể rút nhiều hơn có).
4. `net = sol_out * (10000 - trade_fee_bps - exit_fee_bps) / 10000 >= min_sol_out`.

**Exit fee logic:**
```
exit_fee_bps =
    0                                   nếu now > first_buy_at + early_exit_window_seconds
                                        VÀ tier >= 2
    early_exit_fee_bps (400)            nếu now <= first_buy_at + early_exit_window_seconds
    early_exit_fee_bps (400)            nếu tier < 2   (bất kể thời gian)
```
> **Quan trọng:** exit fee dùng `first_buy_at` của **launch**, không phải của holder. Một ví mua lần đầu ở giây thứ 5 rồi bán ở giây thứ 100 trả 4%. Điều này chặn đúng hành vi snipe-and-dump.

**Effect:** burn token trả về vault (transfer về curve_vault ATA, không burn — để refund dùng), SOL: `net` → seller, `exit_fee` → player_reward_vault, `trade_fee` → split như buy.

**Lỗi:** `E_CURVE_NOT_OPEN`, `E_INSUFFICIENT_TOKENS`, `E_INSUFFICIENT_VAULT_LIQUIDITY`, `E_SLIPPAGE_EXCEEDED`.

### B5. `graduate`
**Mục đích:** đóng curve, chuyển thanh khoản sang pool + escrow. Permissionless crank.

**Validate:**
- `launch.tokens_sold == curve_supply` **hoặc** `launch.real_sol >= graduation_real_sol` (cái nào tới trước).
- `now >= opens_at + 24h` để không ai graduate ngay giây đầu (tránh griefing pool rỗng).

**Effect:**
1. `status = Graduated`, `graduated_at = now`.
2. Tính `proceeds = curve_vault.lamports - rent_exempt_min`.
3. `graduation_fee = proceeds * 2%` → treasury.
4. `lp_sol = floor(S_LP * Y_end / X_end)` → CPI `deposit_liquidity` (xem note dưới).
   Trong đó `S_LP` = lượng token dành cho LP, `X_end = virtual_tokens - curve_supply`,
   `Y_end = virtual_sol + proceeds`.
5. `remaining = proceeds - graduation_fee - lp_sol` → CPI `escrow.fund` (chuyển vào `EscrowAccount`).
6. Chuyển phần token `liquidity_bps` (100M) cho pool; phần `player_reward` (200M) → `player_reward_vault` (đã ở đó từ init); phần `creator` (200M) → lock vào `creator_vault` (vesting).

**Lỗi:** `E_NOT_GRADUATABLE`, `E_ALREADY_GRADUATED`, `E_TOO_EARLY_TO_GRADUATE`.

**CU:** ~140k (thực thi) · **~220k là cận trên DENOMINATOR khi CPI sang CPMM bên ngoài**
(Meteora DAMM v2 / Raydium tạo pool + khoá LP NFT do chương trình **khác** tiêu, cộng dồn trong cùng
transaction). Hai con số không mâu thuẫn — chúng là hai đại lượng khác nhau, cùng phải nằm dưới trần
`1.400.000 CU` mỗi transaction.

> **Vì sao KHÔNG được dùng `lp_sol = proceeds * liquidity_bps/10000`:**
> công thức đó làm **rơi giá 74%** ngay khi mở pool. Kiểm bằng số: với tham số mặc
> định, giá cuối curve là `2.877589e-07` SOL/token. Nếu chỉ đưa `5% × (proceeds − fee)`
> = 3.729387 SOL để ghép với 50M token, giá mở pool là `7.458774e-08` — **thấp hơn
> 74,08%** so với giá cuối curve. Người mua cuối cùng trên curve mất 3/4 giá trị ngay
> ở khối đầu tiên trên DEX.
>
> Công thức tỷ lệ `S_LP · Y_end / X_end` cho giá mở pool **khớp giá cuối curve** với
> sai lệch tương đối `< 5·10⁻¹¹` (chỉ do làm tròn lamport). Đây là điều kiện để tuyên
> bố "chuyển thanh khoản ở 0% chênh lệch giá" là đúng. Kiểm chứng:
> [`scripts/check_yellowpaper_math.py`](../../scripts/check_yellowpaper_math.py) mục
> "LP DEX khớp giá cuối curve".
>
> **Ghi chú LP:** Phase 1 dùng **MetaPump AMM** (program `metapump_pool`, ngoài scope 4 program, hoặc Raydium CPMM qua CPI). Quyết định cuối ở [Q-03](../01-requirements/PRD-metapump.md#11-assumptions--open-questions). Thiết kế hiện tại giả định CPI tới CPMM có sẵn; nếu chọn tự viết AMM ⇒ thêm 1 program + 1 audit ⇒ +4 tuần.

### B6. `close_holder`
**Mục đích:** đóng `HolderAccount` khi holder bán hết và hết thời gian hold, trả rent về user.

**Validate:** `holder.tokens == 0`; `now > launch.graduated_at + 90 days` (giữ record để audit 90 ngày).
**Effect:** close account, rent → owner.

---

## C. `metapump_escrow`

### C1. `fund_escrow`
Chỉ gọi được bởi `curve` program qua CPI (owner check `launch.status == Graduated`).
**Effect:** `escrow.total_lamports += amount`.

### C2. `submit_milestone_evidence`
| Account | Loại |
|---|---|
| `escrow` | readonly |
| `milestone` | mut |
| `studio_authority` | signer |

```rust
pub struct MilestoneEvidenceArgs { pub evidence_hash: [u8;32] }
```
**Validate:** `milestone.status == Pending`; caller là `escrow.studio_authority`.
**Effect:** `status = EvidenceSubmitted`, lưu `evidence_hash`, emit event.

### C3. `verify_milestone`
| Account | Loại |
|---|---|
| `escrow` | readonly |
| `milestone` | mut |
| `verifier` | signer = `escrow.verifier` (Squads, 4/7) |

**Validate:**
- `milestone.status == EvidenceSubmitted` **hoặc** điều kiện tự động thoả (nếu `verification = BuildLive` thì kiểm tra `version.live_at > 0`).
- Chưa quá `deadline_at` + grace 7 ngày.
- **Không** verify M0 nếu `version` không live (đây là điều kiện refund).

**Effect:** `status = Verified`, `verified_at`, set bit trong `escrow.milestone_bitmap`.

### C4. `release_milestone`
| Account | Loại |
|---|---|
| `escrow` | mut |
| `milestone` | mut |
| `studio_payout` | mut (ATA của studio wallet) |
| `crank` | signer (bất kỳ, trả CU) |

**Validate:**
- `milestone.status == Verified`, chưa `paid`.
- `amount = escrow.total_lamports * payout_bps / 10000`.
- `escrow.released + amount + escrow.refunded <= escrow.total_lamports` ⇒ `E_ESCROW_UNDERFLOW`.

**Effect:** SOL → studio payout; cập nhật `released`, `paid_bitmap`, `paid_lamports`; emit `MilestonePaid`.

**CU:** ~30k.

### C5. `request_refund`
| Account | Loại |
|---|---|
| `escrow` | mut |
| `launch` | readonly |
| `version` | readonly (registry) |
| `holder` | mut (curve PDA) |
| `holder_bond_ata` | mut |
| `claimer` | signer = `holder.owner` |
| `player_sol_account` | mut |

**Validate:**
- `escrow.status == Active`.
- `now <= escrow.refund_deadline` và `escrow.milestone_bitmap & 1 == 0` (M0 chưa verified) ⇒ nếu M0 đã verified, **không refund** (`E_M0_VERIFIED_NO_REFUND`).
- `holder.tokens > 0`.

**Effect:**
- `refund = holder.sol_invested * (1 - protocol_fee_bps/10000)` — theo giá mua trung bình.
- Transfer SOL từ escrow → claimer (giới hạn bởi `escrow.total_lamports - released`).
- Burn `holder.tokens` bằng `permanent_delegate` (escrow là delegate) — đây là lý do extension này tồn tại.
- `escrow.refunded += refund`, `holder.tokens = 0`.

**Lỗi:** `E_REFUND_WINDOW_CLOSED`, `E_M0_VERIFIED_NO_REFUND`, `E_ESCROW_UNDERFLOW`, `E_NO_TOKENS`.

### C6. `sweep_after_refund`
Sau `refund_deadline + 30 days`, phần còn lại → treasury. Chỉ verifier gọi.

---

## D. `metapump_rewards`

### D1. `init_season`
```rust
pub struct InitSeasonArgs {
    pub season_id: [u8;8],
    pub merkle_root: [u8;32],
    pub total_allocation: u64,
    pub starts_at: i64,
    pub claim_deadline: i64,   // starts_at + 90 days
}
```
**Validate:** `claim_deadline > starts_at`; `total_allocation <= vault balance`.
**Effect:** tạo `SeasonAccount`, chuyển reward token vào `reward_vault`.

### D2. `claim`
```rust
pub struct ClaimArgs {
    pub amount: u64,
    pub proof: Vec<[u8;32]>,   // merkle proof
}
```
| Account | Loại |
|---|---|
| `season` | mut |
| `claim` | init, PDA `["claim", season, wallet]` |
| `reward_vault` | mut |
| `recipient_ata` | init_if_needed |
| `wallet` | signer |

**Validate:**
- `season.status == Active` (hoặc `Ended` trong claim window).
- `now <= claim_deadline` ⇒ `E_CLAIM_WINDOW_CLOSED`.
- `verify_merkle_proof(season.merkle_root, leaf = hash(wallet, amount), proof)` ⇒ `E_INVALID_PROOF`.
- `amount > 0` ⇒ `E_ZERO_AMOUNT`.
- `season.claimed + amount <= season.total_allocation` ⇒ `E_SEASON_EXHAUSTED`.

**Effect:** transfer `amount` reward token → recipient; `season.claimed += amount`; emit `Claimed`.
**Double-claim impossible** vì `claim` PDA init (seeds + wallet).

### D3. `expire_season`
Sau `claim_deadline + 7 days`, verifier gọi. Phần chưa claim → treasury/burn theo policy. `status = Expired`.

### D4. `player_reward_claim`
Cho player nhận từ **Player Reward Pool** của một launch (nguồn: exit fee). Dùng cùng cơ chế merkle nhưng root riêng (`PlayerRewardRootAccount`), vì pool này chảy liên tục.

**Validate:** root đã anchor cho `(launch, period)`; chưa claim trong period; `now <= period_end + 90 days`.
**Effect:** SOL từ `player_reward_vault` → player; `distributed += amount`.

---

## E. Bảng tổng hợp instruction & quyền

| Instruction | Ai được gọi | Signer bắt buộc | Tiền di chuyển? |
|---|---|---|---|
| `register_version` | studio | studio | không |
| `anchor_rating_root` | publisher | publisher | không |
| `update_play_proof` | 2 oracles | oracle_a + oracle_b | không |
| `register_launch` | Squads | authority | không (chỉ mint) |
| `open_launch` | bất kỳ | bất kỳ (crank) | không |
| `buy` | holder | buyer | **có** |
| `sell` | holder | seller | **có** |
| `graduate` | bất kỳ | bất kỳ (crank) | **có** |
| `close_holder` | holder | owner | rent |
| `fund_escrow` | curve program | (CPI, PDAs) | **có** |
| `submit_milestone_evidence` | studio | studio | không |
| `verify_milestone` | verifier multisig | verifier | không |
| `release_milestone` | bất kỳ (crank) | crank | **có** |
| `request_refund` | holder | holder | **có** |
| `sweep_after_refund` | verifier | verifier | **có** |
| `init_season` / `expire_season` | verifier | verifier | **có** |
| `claim` | holder | holder | **có** |
| `player_reward_claim` | player | player | **có** |

**Nguyên tắc:** mọi instruction chuyển tiền đều có **crank-ability** (ai cũng gọi được) trừ khi thao tác đó thay đổi quyền lợi (verify, expire). Điều này giúp hệ thống không phụ thuộc server sống.
