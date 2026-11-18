# Solana Programs — Kiến trúc tổng thể

> Artifact bổ sung cho P03/P04. Framework AI-Agile không có phase riêng cho on-chain, nên on-chain được xử lý như **module P04** với gate P03 (contract spec) và gate P05 (audit) chặt hơn.
> Trạng thái: 🟡 **spec, chưa implement**. Code sẽ nằm ở `programs/` từ sprint S6.

| | |
|---|---|
| Runtime | Solana mainnet-beta, Anchor 0.32.x, Rust stable tại S6 (xem [ADR-0017](../08-adr/ADR-0017-anchor-version.md)) |
| Token | SPL Token-2022 (transfer hook + permanent delegate cho vesting) |
| Số program | **4** (tách theo vòng đời tiền, không tách theo UI) |
| Upgrade authority | Squads v4 multisig 4/7, immutable sau 90 ngày (ADR-0007) |
| Audit | 2 vòng: internal Trident fuzz + third-party trước mainnet |

---

## 1. Vì sao 4 program, không phải 1 hay 10

Tiêu chí tách: **thay đổi độc lập** và **bề mặt rủi ro khác nhau**.

| Program | Trách nhiệm | Thay đổi? | Rủi ro |
|---|---|---|---|
| `metapump_registry` | Version registry, merkle anchor rating, version proof | Hiếm (metadata) | Thấp |
| `metapump_curve` | Version Bond: mint, bonding curve, epoch cap, play-gate, exit fee, graduation | **Không bao giờ** sau launch (kinh tế) | **Cao nhất** |
| `metapump_escrow` | Escrow theo milestone, refund, giải ngân | Trung bình (thêm loại milestone) | Cao |
| `metapump_rewards` | Season merkle claim, player reward pool | Trung bình | Trung bình |

Lý do **không** gộp curve + escrow: nếu gộp, mỗi lần thêm loại milestone phải upgrade program giữ tiền ⇒ tăng rủi ro. Tách ra thì `curve` có thể bị "đóng băng" (immutable) trong khi `escrow` vẫn tiến hoá.

Lý do **không** tách payout creator: payout là USDC qua SPL transfer thường, không cần program riêng; off-chain ledger là nguồn sự thật, on-chain chỉ là settlement.

Xem [ADR-0002](../08-adr/ADR-0002-four-programs.md).

## 2. Sơ đồ program & cross-program invocation

```
                    ┌──────────────────────────────────────────┐
                    │           metapump_curve                 │
                    │  register_launch  buy  sell  graduate     │
                    │  ┌────────────────────────────────────┐  │
                    │  │ CurveState (PDA)                   │  │
                    │  │  virtual_sol, virtual_tokens,      │  │
                    │  │  real_sol, sold, epoch_cap, fees   │  │
                    │  └────────────────────────────────────┘  │
                    └───────┬────────────────────┬─────────────┘
             CPI: transfer │                    │ CPI: invoke escrow
             SOL in/out    │                    │ to lock proceeds
                    ┌──────▼──────┐      ┌──────▼──────────────┐
                    │ Token-2022  │      │  metapump_escrow    │
                    │ Bond mint   │      │  (EscrowState PDA)  │
                    │ + hook      │      │  milestones[],      │
                    └──────┬──────┘      │  released, refunds  │
                           │             └──────┬──────────────┘
                           │                   │
                    ┌──────▼───────────────────▼──────────────┐
                    │      metapump_rewards                   │
                    │  MerkleClaim (PDA), reward vault        │
                    │  claim(proof) · expire → treasury       │
                    └──────┬──────────────────────────────────┘
                           │ reads version proof
                    ┌──────▼──────────┐
                    │ metapump_registry│   version PDA, merkle root history
                    └─────────────────┘
```

**Ai gọi ai**
- Client ký **một** transaction; có thể chứa nhiều instruction (ví dụ: `buy` + `claim`).
- `curve` gọi `escrow` qua CPI **khi graduation** để chuyển tiền vào escrow (không phải khi mua).
- `rewards` **không** gọi `curve`; nó độc lập và chỉ đọc registry (version proof) để kiểm tra eligibility.
- Không program nào gọi ra ngoài hệ (không oracles bắt buộc trong đường tiền; xem §5).

## 3. PDA graph

| PDA | Seeds | Owner | Ghi chú |
|---|---|---|---|
| `VersionAccount` | `["version", game_id, version_semver_bytes]` | registry | 1 version = 1 PDA, không thể tạo trùng |
| `RatingRootAccount` | `["rating_root", version_pda, hour_u32]` | registry | Append-only lịch sử root |
| `LaunchAccount` | `["launch", version_pda]` | curve | `init` 1 lần ⇒ không thể relaunch 1 version |
| `CurveVault` | `["curve_vault", launch]` | curve | System account giữ SOL thật |
| `BondMint` | `["bond_mint", launch]` | curve (mint authority) | Token-2022, decimals 6 |
| `HolderAccount` | `["holder", launch, wallet]` | curve | Epoch usage, tier snapshot, mua/bán |
| `EpochRecord` | `["epoch", launch, epoch_index]` | curve | Tổng mua trong epoch (chống 1 ví hút hết) |
| `PlayProofAccount` | `["play_proof", wallet]` | registry | Điểm PoPW & tier cập nhật bởi oracle authority |
| `EscrowAccount` | `["escrow", launch]` | escrow | Giữ SOL sau graduation |
| `MilestoneAccount` | `["milestone", launch, code]` | escrow | `init` 1 lần |
| `SeasonAccount` | `["season", season_id]` | rewards | merkle root, budget, expiry |
| `ClaimAccount` | `["claim", season, wallet]` | rewards | Chống double-claim |

**Ràng buộc thiết kế:** mọi PDA dùng `version_pda`/`launch` (không dùng `game_id` trực tiếp cho tài khoản tiền) để tránh nhầm lẫn khi một game có nhiều bond song song ở các version khác nhau.

## 4. Nguyên tắc an toàn bắt buộc (áp dụng cho mọi instruction)

1. **Signer check tường minh** — không dựa vào `has_one` của Anchor mà quên `is_signer` cho authority.
2. **PDA bump lưu lại** (`bump: u8`) — không dùng `find_program_address` lúc runtime trong đường tiền (tốn CU + có thể fail).
3. **Checked arithmetic** — `checked_add/sub/mul/div`, không `+`/`*` thô. Overflow phải trả `Err`, không panic.
4. **Token account validation** — kiểm tra `mint`, `owner`, `delegate` bằng constraint, không chỉ `AccountInfo`.
5. **Reentrancy** — Solana không có reentrancy kiểu EVM, nhưng **CPI tới token program có thể gọi transfer hook** ⇒ hook phải idempotent và không giữ state mutable.
6. **Không `unwrap()`** trong on-chain code. Mọi `Option` phải xử lý.
7. **Giới hạn compute** — mọi instruction ≤ 200k CU (mặc định 1.4M; ta đặt budget thấp để tránh lạm dụng).
8. **Account size cố định** + `realloc` chỉ khi cần; curve state phải ≤ 10KB để không vượt giới hạn tăng rent.

## 5. Ranh giới tin cậy: cái gì KHÔNG ở on-chain

Thiết kế có chủ đích: **không đưa việc khó kiểm chứng lên chain.**

| Việc | Ở đâu | Vì sao |
|---|---|---|
| PoPW score | Off-chain (Risk Engine) → oracle ký cập nhật `PlayProofAccount` | Không thể chạy ML trên chain; cần dữ liệu off-chain (ASN, device graph) |
| Traction milestone | Off-chain tính từ ClickHouse → verifier multisig ký | Cần query lịch sử lớn |
| Rating score | Off-chain tính → merkle root on-chain | Chi phí; root đủ để chống sửa |
| **Epoch cap, play gate, exit fee, curve math** | **On-chain** | Đây là chỗ bypass sẽ lấy tiền của người khác |
| Escrow giải ngân | On-chain, quyết định bởi verifier | Tiền thật, cần minh bạch |
| Payout creator | Off-chain ledger → on-chain USDC transfer | Đối soát đã có; on-chain chỉ settlement |

**Đánh đổi được chấp nhận:** play-gate phụ thuộc `PlayProofAccount` do oracle cập nhật. Nếu oracle key bị lộ, kẻ tấn công có thể mở gate sớm cho ví bot. Giảm thiểu:
- Oracle key là **hot key** với scope hẹp (chỉ được set `verified_minutes` tăng dần, tối đa +240 phút/ngày/ví; không được set tier > 2).
- Có **rate limit on-chain** (tối đa 1 update/ví/10 phút).
- 2 oracle độc lập; giá trị dùng là `min(o1, o2)`.
- Alert nếu một ngày có > 5% ví được set tier tăng đột biến.

## 6. Token-2022 extensions

| Extension | Dùng cho | Lý do |
|---|---|---|
| `TransferHook` | Bond mint (creator allocation) | Chặn chuyển creator token trước khi vest (defense-in-depth ngoài việc giữ ở vault) |
| `PermanentDelegate` | Bond mint | Không dùng để tịch thu; chỉ dùng cho **refund** (burn token để hoàn tiền). Ghi rõ trong UI. |
| `MetadataPointer` + `TokenMetadata` | Bond mint | Tên bond = "Neon Drift 1.5.0", hiển thị trong ví |
| `MintCloseAuthority` | — | **Không dùng** (cần mint tồn tại vĩnh viễn cho vesting) |
| `NonTransferable` | — | **Không dùng** (bond phải bán được) |

⚠️ `PermanentDelegate` là quyền mạnh. Quyết định: chỉ set delegate = `escrow` PDA (không phải team). Escrow chỉ dùng để burn khi refund. Xem [ADR-0006](../08-adr/ADR-0006-token2022-extensions.md) và một mục riêng trong threat model.

## 7. Đường đi của tiền (3 nhánh, không trộn)

```
NHÁNH 1: curve (trước graduation)
  buyer ──SOL──▶ CurveVault ──(1%)──▶ protocol ATA + version treasury ATA
                        └──(99%)──▶ ở lại vault (backing cho người bán)

NHÁNH 2: graduation
  CurveVault ──(2% fee)──▶ protocol
             ──(liquidity_seed)──▶ LP pool (LP token → lock 12 tháng)
             ──(còn lại)──▶ EscrowAccount

NHÁNH 3: exit fee (bán sớm)
  seller ──token──▶ CurveVault
  CurveVault ──(4%)──▶ PlayerRewardVault (của version đó)   ← KHÔNG vào protocol
             ──(96%)──▶ seller
```

**Bất biến kiểm tra được on-chain / bằng test:**
- `CurveVault.lamports >= real_sol` luôn đúng.
- Tổng token mint = 1e9 × 10^6 base units; tổng phân bổ 5 ví = 1e9.
- PlayerRewardVault chỉ nhận từ exit fee + phần player pool, chỉ rời đi qua `rewards.claim`.
- Không instruction nào chuyển SOL từ `EscrowAccount` về ví studio mà không có `MilestoneAccount.status == Verified`.

## 8. Compute budget & kích thước

| Instruction | CU mục tiêu | Account | Size |
|---|---|---|---|
| `register_launch` | 60k | Launch 600B + Mint + Vault + Metas | ~1.2 KB rent |
| `buy` | 55k (1 lần transfer + hook) | 8 accounts | — |
| `sell` | 60k | 9 accounts | — |
| `graduate` | 140k (CPI sang escrow + pool) | 14 accounts | — |
| `claim` (merkle) | 45k | 6 accounts | — |
| `anchor_rating_root` | 25k | 3 accounts | — |

## 9. Môi trường & deploy

| Môi trường | Cluster | Program key | Ghi chú |
|---|---|---|---|
| Local | `solana-test-validator` | ephemeral | CI chạy mọi test ở đây |
| Devnet | devnet | `MPumpCv...dev` | Cho studio thử trước |
| Mainnet (staging) | mainnet với mint giả, SOL thật ≤ 0.1 | — | Smoke test trước GA |
| Mainnet (prod) | mainnet | `MPumpCv...` | Squads 4/7 |

Quy trình upgrade: xem [ADR-0007](../08-adr/ADR-0007-program-upgrade-policy.md) và [runbook §4](../07-delivery/runbook.md#4-upgrade-program).

## 10. Tài liệu liên quan

- [`accounts.md`](accounts.md) — layout từng account, kích thước, ràng buộc
- [`instructions.md`](instructions.md) — 14 instruction: input, validate, effect, lỗi
- [`tokenomics.md`](tokenomics.md) — tham số curve, phí, phân bổ, vesting, mô phỏng
- [`security.md`](security.md) — threat model on-chain, invariant, test plan
