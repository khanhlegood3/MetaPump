# Account Layouts — MetaPump Programs

> Mọi account đều có discriminator 8 byte (Anchor). Kích thước tính bằng byte, **cộng 8**.
> Quy ước: `u64` cho lamports/base units; `u16` cho bps; `i64` cho timestamp (Solana `Clock::unix_timestamp`).
> Mọi field tiền đều có hàm checked; padding `_reserved` để nâng cấp không phá layout.

---

## `metapump_registry`

### VersionAccount
```rust
#[account]
pub struct VersionAccount {
    pub game_id: [u8; 16],          // UUIDv7 game
    pub version: [u8; 16],          // semver packed "1.5.0" -> [1,5,0,0...]
    pub studio: Pubkey,             // 32 - payout/authority
    pub bundle_hash: [u8; 32],      // sha256 của bundle
    pub status: VersionStatus,      // 1
    pub created_at: i64,            // 8
    pub live_at: i64,               // 8
    pub rating_root_latest: [u8; 32], // 32
    pub rating_root_slot: u64,      // 8
    pub rating_count: u32,          // 4
    pub score_bps: u16,             // 2  (4.06 -> 406)
    pub bump: u8,                   // 1
    pub _reserved: [u8; 64],        // 64
}
// SIZE = 8 + 16+16+32+32+1+8+8+32+8+4+2+1+64 = 232
```

| Field | Ràng buộc |
|---|---|
| `version` | Phải tăng so với version trước (`(major,minor,patch)` lexicographic) — kiểm ở API, không phải on-chain |
| `bundle_hash` | Không đổi sau `status = Live` |
| `rating_root_latest` | Chỉ tăng (append lịch sử ở `RatingRootAccount`) |
| `score_bps` | 0..=500 (4.00 = 400) |

### RatingRootAccount
```rust
#[account]
pub struct RatingRootAccount {
    pub version: Pubkey,       // 32
    pub hour_index: u32,       // 4  (unix_hour)
    pub merkle_root: [u8; 32], // 32
    pub rating_count: u32,     // 4
    pub score_bps: u16,        // 2
    pub publisher: Pubkey,     // 32
    pub bump: u8,              // 1
}
// SIZE = 8+32+4+32+4+2+32+1 = 115
```
> Append-only: `init` với seeds `(version, hour_index)` ⇒ mỗi giờ 1 root, không thể ghi đè.

### PlayProofAccount
```rust
#[account]
pub struct PlayProofAccount {
    pub wallet: Pubkey,            // 32
    pub verified_minutes_total: u32, // 4  (tăng đơn điệu)
    pub verified_minutes_window: u32, // 4 (window 7 ngày)
    pub tier: u8,                   // 1  (0..4)
    pub first_seen_at: i64,         // 8
    pub last_update_at: i64,        // 8
    pub last_update_slot: u64,      // 8
    pub oracle_a: u32,              // 4  (giá trị độc lập)
    pub oracle_b: u32,              // 4
    pub bump: u8,                   // 1
    pub _reserved: [u8; 32],        // 32
}
// SIZE = 8+32+4+4+1+8+8+8+4+4+1+32 = 114
```
**Ràng buộc chống lạm dụng oracle (enforce on-chain):**
- `verified_minutes_total` chỉ tăng, tối đa `+240` mỗi 24h (`checked` so với `last_update_at`).
- `tier` chỉ tăng 1 bậc mỗi lần update và tối đa tier 2 do oracle set; tier 3–4 suy ra từ `verified_minutes_total` (deterministic, không cần oracle).
- Update rate limit: `clock.slot - last_update_slot >= 150` (~60s).

---

## `metapump_curve`

### LaunchAccount
```rust
#[account]
pub struct LaunchAccount {
    pub version: Pubkey,           // 32
    pub studio: Pubkey,            // 32
    pub bond_mint: Pubkey,         // 32
    pub curve_vault: Pubkey,       // 32
    pub escrow: Pubkey,            // 32
    pub player_reward_vault: Pubkey, // 32
    pub status: LaunchStatus,      // 1

    // curve params (immutable sau khi init)
    pub virtual_sol: u64,          // 8
    pub virtual_tokens: u64,       // 8
    pub curve_supply: u64,         // 8
    pub graduation_real_sol: u64,  // 8
    pub trade_fee_bps: u16,        // 2
    pub early_exit_fee_bps: u16,   // 2
    pub global_epoch_cap_bps: u16, // 2  (bps của curve_supply, 1000 = 10%)
    pub wallet_epoch_cap_bps: u16, // 2  (bps của curve_supply, 500 = 5%)
    pub epoch_seconds: u32,        // 4
    pub play_gate_minutes: u16,    // 2
    pub play_gate_window_hours: u16, // 2
    pub early_exit_window_seconds: u32, // 4

    // state thay đổi theo giao dịch
    pub tokens_sold: u64,          // 8
    pub real_sol: u64,             // 8
    pub epoch_start_at: i64,       // 8
    pub epoch_index: u32,          // 4
    pub epoch_tokens_sold: u64,    // 8

    pub opens_at: i64,             // 8
    pub graduated_at: i64,         // 8
    pub refund_window_ends_at: i64,// 8
    pub launch_authority: Pubkey,  // 32 (Squads)
    pub verifier: Pubkey,          // 32
    pub bump: u8,                  // 1
    pub vault_bump: u8,            // 1
    pub _reserved: [u8; 64],       // 64
}
// SIZE tính cụ thể: xem bảng rent bên dưới
```
Ước tính: 8 + 224 + 1 + 32(curve) + 2+2+2+4+2+2+4(=18) + 8+8+4+8(=28) + 8+8+8(=24) + 64 + 1+1+64 = **~438 B** ⇒ rent ~0.0041 SOL. Chấp nhận được (protocol trả rent cho launch, thu lại khi `close`).

### HolderAccount
```rust
#[account]
pub struct HolderAccount {
    pub launch: Pubkey,            // 32
    pub owner: Pubkey,             // 32
    pub tokens: u64,               // 8  (bond token đang giữ, tracked để refund)
    pub sol_invested: u64,         // 8  (dùng cho refund theo giá mua trung bình)
    pub first_buy_at: i64,         // 8  (quyết định exit fee)
    pub epoch_start_at: i64,       // 8
    pub epoch_index: u32,          // 4
    pub epoch_bought: u64,         // 8  (cap theo epoch)
    pub bump: u8,                  // 1
    pub _reserved: [u8; 32],       // 32
}
// SIZE = 8+32+32+8+8+8+4+8+1+32 = 141
```
> `sol_invested` là trung bình có trọng số: `sol_invested += amount_in`, `tokens += out`. Khi bán: giảm theo tỷ lệ. Dùng cho refund chính xác về giá mua trung bình.

### EpochRecordAccount
```rust
#[account]
pub struct EpochRecordAccount {
    pub launch: Pubkey,   // 32
    pub index: u32,       // 4
    pub start_at: i64,    // 8
    pub end_at: i64,      // 8
    pub tokens_sold: u64, // 8  (tổng epoch, chống 1 ví hút hết)
    pub buyers: u32,      // 4
}
// SIZE = 8+32+4+8+8+8+4 = 72
```
> `EpochRecord` được tạo lazy ở lần mua đầu của epoch. Hai cap **khác nhau** và cùng enforce:
- global: `epoch_record.tokens_sold + out <= curve_supply * global_epoch_cap_bps / 10000` (10% = 60M token)
- per-ví:  `holder.epoch_bought + out <= curve_supply * wallet_epoch_cap_bps / 10000` (5% = 30M token)

Xem [security §3](security.md#3-các-lỗ-hổng-kinh-tế-và-cách-chặn) để hiểu vì sao cần cả hai.

---

## `metapump_escrow`

### EscrowAccount
```rust
#[account]
pub struct EscrowAccount {
    pub launch: Pubkey,             // 32
    pub studio_authority: Pubkey,   // 32
    pub verifier: Pubkey,           // 32
    pub total_lamports: u64,        // 8
    pub released_lamports: u64,     // 8
    pub refunded_lamports: u64,     // 8
    pub milestone_bitmap: u8,       // 1  (bit i = milestone i verified)
    pub paid_bitmap: u8,            // 1
    pub status: EscrowStatus,       // 1
    pub refund_deadline: i64,       // 8
    pub bump: u8,                   // 1
    pub _reserved: [u8; 48],        // 48
}
// SIZE = 8+32*3+8*3+1+1+1+8+1+48 = 165
```

### MilestoneAccount
```rust
#[account]
pub struct MilestoneAccount {
    pub escrow: Pubkey,        // 32
    pub code: u8,              // 1  (0=M0..3=M3)
    pub verification: u8,      // 1
    pub payout_bps: u16,       // 2
    pub deadline_at: i64,      // 8
    pub status: MilestoneStatus, // 1
    pub evidence_hash: [u8; 32], // 32
    pub verified_at: i64,      // 8
    pub paid_lamports: u64,    // 8
    pub bump: u8,              // 1
}
// SIZE = 8+32+1+1+2+8+1+32+8+8+1 = 102
```

**Bất biến escrow:**
- `sum(payout_bps) == 10000` (kiểm khi `init_milestone`, đóng dấu ở milestone cuối).
- `released + refunded <= total_lamports`.
- Giải ngân chỉ khi `milestone.status == Verified` **và** `clock.unix_timestamp >= deadline_at` (hoặc verifier gọi `verify` sớm với evidence).
- Refund chỉ trong `refund_deadline` và chỉ khi `milestone_bitmap & 1 == 0` (M0 chưa verified).

---

## `metapump_rewards`

### SeasonAccount
```rust
#[account]
pub struct SeasonAccount {
    pub season_id: [u8; 8],        // 8
    pub authority: Pubkey,         // 32
    pub reward_mint: Pubkey,       // 32
    pub reward_vault: Pubkey,      // 32
    pub merkle_root: [u8; 32],     // 32
    pub total_allocation: u64,     // 8
    pub claimed: u64,              // 8
    pub starts_at: i64,            // 8
    pub claim_deadline: i64,       // 8
    pub status: SeasonStatus,      // 1
    pub bump: u8,                  // 1
}
// SIZE = 8+8+32*3+32+8+8+8+8+1+1 = 200
```

### ClaimAccount
```rust
#[account]
pub struct ClaimAccount {
    pub season: Pubkey,   // 32
    pub wallet: Pubkey,   // 32
    pub amount: u64,      // 8
    pub claimed_at: i64,  // 8
    pub bump: u8,         // 1
}
// SIZE = 8+32+32+8+8+1 = 89
```
> `init` với seeds `(season, wallet)` ⇒ double-claim là **impossible by construction**, không cần check logic.

### PlayerRewardPoolAccount
```rust
#[account]
pub struct PlayerRewardPoolAccount {
    pub launch: Pubkey,        // 32
    pub vault: Pubkey,         // 32
    pub accumulated_lamports: u64, // 8 (từ exit fee)
    pub distributed_lamports: u64, // 8
    pub bump: u8,              // 1
}
// SIZE = 8+32+32+8+8+1 = 89
```

---

## Bảng tổng hợp rent

| Account | Size (B) | Rent (SOL @ ~0.00000348/B·năm) |
|---|---|---|
| VersionAccount | 232 | ~0.0021 |
| LaunchAccount | 446 | ~0.0041 |
| HolderAccount | 141 | ~0.0013 |
| EscrowAccount | 165 | ~0.0015 |
| MilestoneAccount × 4 | 102 | ~0.0014 |
| SeasonAccount | 200 | ~0.0018 |
| ClaimAccount | 89 | ~0.0008 |
| **Mỗi launch (protocol trả)** | — | **~0.011 SOL** |
| **Mỗi holder (user trả, hoàn khi close)** | — | ~0.0013 |

Ngân sách: 600 launch/năm ⇒ ~6.6 SOL rent cho launch + holder rent do user trả. Đưa vào [NFR chi phí](../06-nfr/nfr-spec.md#25-chi-phí-unit-economics--bắt-buộc-cho-waf-cost-pillar).
