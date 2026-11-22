# On-chain Security — Threat Model & Invariants

> P05 artifact (phần on-chain). Bổ sung cho P05 off-chain trong [`threat-model.md`](../06-nfr/threat-model.md).
> Gate: **không deploy mainnet** cho tới khi mọi invariant ở §5 có test tự động, và mọi threat ở §2 có mitigation + alert.

---

## 1. Tài sản cần bảo vệ (xếp theo mức thiệt hại)

| # | Tài sản | Thiệt hại nếu mất | Khôi phục được? |
|---|---|---|---|
| A1 | SOL trong `curve_vault` (tới 76 SOL/launch) | Người mua mất tiền | Không |
| A2 | SOL trong `EscrowAccount` (tới 70 SOL/launch) | Studio + nhà đầu tư mất tiền | Không |
| A3 | `PlayerRewardVault` (exit fee + 20% supply) | Người chơi mất thưởng | Không |
| A4 | `reward_vault` mùa ($MPUMP) | Người chơi mất thưởng | Một phần (treasury bù) |
| A5 | Play-gate oracle (tier/minutes) | Bot được mua sớm | Có (reset proof) |
| A6 | Rating merkle root | Số liệu bị nghi ngờ | Có (publish lại) |
| A7 | Upgrade authority | **Toàn bộ** | Không |

## 2. STRIDE cho on-chain

| Threat | Cụ thể | Mitigation | Phát hiện |
|---|---|---|---|
| **S**poofing | Kẻ tấn công giả `HolderAccount` của người khác để bán token họ không sở hữu | `holder` là PDA `["holder", launch, owner]`; `owner` phải là **signer**; token transfer kiểm tra ATA owner | Test: `sell_with_wrong_holder` |
| Spoofing | Giả `PlayProofAccount` (tạo account giả cùng seeds ở program khác) | `Account<'info, PlayProofAccount>` + owner check của Anchor; dùng `Program<'info, Registry>` để xác nhận owner program | Test: `fake_play_proof_rejected` |
| **T**ampering | Sửa `LaunchAccount.curve_supply` sau khi mở bán | Mọi field kinh tế immutable sau `status != Scheduled`; `register_launch` chỉ chạy 1 lần (PDA init) | Test: `cannot_mutate_params_after_open` |
| Tampering | Indexer/API hiển thị số sai (off-chain) | Read model suy ra **chỉ** từ on-chain event; đối soát 2 chiều mỗi giờ | Job `chain-reconcile` |
| **R**epudiation | Hết tranh cãi "ai duyệt milestone" | `verify_milestone` emit event có verifier, evidence_hash; lưu vĩnh viễn trong `MilestoneAccount` | Audit log |
| **I**nformation disclosure | Lộ oracle key | Hot key scope hẹp (§3.6), 2 oracle, rate limit on-chain | Alert khi tier tăng bất thường |
| **D**oS | Kẻ tấn công spam `buy` 1 lamport để làm nghẽn epoch | Min buy = 0.01 SOL (`E_AMOUNT_TOO_SMALL`); fee payer trả phí ⇒ spam tốn tiền | Rate metric |
| DoS | Làm `graduate` luôn fail (griefing) | `graduate` là permissionless crank, chỉ phụ thuộc state; test invariant "graduable ⇒ graduate thành công" | Fuzz |
| DoS | Account starvation: tạo hàng triệu `HolderAccount` để phình state | Holder PDA cần ≥ 0.01 SOL mua ⇒ chi phí thật; rent do user trả | — |
| **E**levation | Dùng `CurveVault` như signer để rút tiền | `CurveVault` là system account **không** có private key; chỉ program với seeds mới "sign" được; kiểm tra `vault.key() == launch.curve_vault` và seeds | Test: `cannot_withdraw_beyond_curve` |
| Elevation | Chiếm quyền `EscrowAccount` bằng cách gọi `fund_escrow` từ program giả | `escrow` program kiểm tra `curve` program id + `launch.status == Graduated`; dùng `Program<'info, Curve>` | Test: `fund_escrow_wrong_caller` |
| Elevation | Upgrade program để đổi logic lấy tiền | Squads 4/7 + timelock 48h + immutable sau 90 ngày ([ADR-0007](../08-adr/ADR-0007-program-upgrade-policy.md)) | On-chain monitoring của authority |

## 3. Các lỗ hổng kinh tế và cách chặn

### 3.1 Snipe giây đầu rồi xả
**Tấn công:** bot dùng Jito bundle mua ngay block mở, sau đó bán khi giá tăng nhờ người thật.
**Chặn:**
- Play-gate 24h: bot không có play proof ⇒ **không mua được**.
- Exit fee 4% trong 72h: round-trip mất ≥ 8.9% (mô phỏng S1).
- Epoch cap: bot không thể mua 60M token trong 1 block.
**Còn lại:** bot có thể mua qua ví đã "ủ" từ trước (aged wallet có play proof). Đối phó: sybil clustering + tier cap (Tier 4 cần 1,000 phút play thật, mất ~$0 vốn nhưng mất **thời gian** ⇒ chi phí cơ hội).

### 3.2 Wash trading để đẩy "volume" và lọt trending
**Chặn:** volume tính cho trending **chỉ tính trade từ ví Tier ≥ 1**; mỗi cặp (buyer, seller) chỉ tính 1 lần/giờ; fee 1% làm wash tốn tiền thật.
**Kiểm tra:** nếu > 30% volume của một launch đến từ ≥ 5 ví có funding chung ⇒ gắn cờ `wash_suspected`, loại khỏi trending, không ảnh hưởng giá.

### 3.3 Creator tự mua bond của mình rồi xả
**Chặn cứng:** bond **không có allocation cho creator trên curve**. Creator chỉ có 15% qua `creator_vault` với vest-theo-play. Nếu creator muốn mua, họ dùng ví thường và phải qua play-gate + exit fee như mọi người.
**Phát hiện:** `HolderAccount.owner` có quan hệ với `studio` (cùng funding source) ⇒ hiển thị nhãn "ví liên quan studio" trên UI và tính riêng trong phân bố.

### 3.4 Graduation griefing để ép refund
**Tấn công:** người mua lớn cố tình giữ curve ở 99.9% để không graduate, trong khi bán dần.
**Chặn:** không có lợi ích kinh tế (bán sớm chịu 4% + giá thấp hơn); đồng thời cho phép **holder vote graduate sớm** nếu ≥ 60% token đã bán và ≥ 14 ngày trôi qua (instruction `force_graduate`, không có trong v1 — ghi nhận ở backlog MP-W7).

### 3.5 Oracle PoPW bị lạm dụng
**Chặn:** xem [overview §5](overview.md#5-ranh-giới-tin-cậy-cái-gì-không-ở-on-chain) + `update_play_proof` rate limit & jump limit on-chain.
**Bổ sung:** nếu oracle ghi giá trị cao hơn dữ liệu thật (verified ở off-chain audit), verifier có thể `freeze_play_proof` (tạm đóng băng tier của ví đó), không ảnh hưởng người khác.

### 3.6 Refund bị trục lợi
**Tấn công:** mua bond, chờ fail M0, refund theo giá mua trung bình — nhưng đã bán một phần ở giá cao trước đó.
**Chặn:** `HolderAccount.sol_invested` giảm tỷ lệ khi bán; refund chỉ tính trên `holder.tokens` **còn lại** tại thời điểm refund. Người bán sớm đã nhận giá thị trường (thấp hơn) nên không lãi.
**Kiểm tra:** test `refund_after_partial_sell_pays_only_remaining`.

### 3.7 Front-running người mua trên curve
Trên Solana không có mempool công khai nhưng có leader/ Jito. **Chặn:** `min_tokens_out` bắt buộc; quote TTL 30s; hướng dẫn dùng `slippage_bps` thấp (100 = 1%). Không thể chặn hoàn toàn — ghi rõ trong UI.

## 4. Ranh giới kiểm soát (ai có thể làm gì)

| Hành động | Ai | Delay | Có thể bị chặn bởi |
|---|---|---|---|
| Upgrade `curve` | Squads 4/7 | 48h timelock | Immutable sau 90 ngày |
| Đổi `trade_fee_bps` | **Không ai** | — | **Bất biến theo launch** — xem ghi chú dưới |
| Verify milestone | Verifier (Squads 4/7 hoặc hội đồng stake) | — | Evidence hash bắt buộc |
| Takedown game | Moderator | 0 | Audit log + appeal |
| Freeze play proof ví | Verifier | — | Chỉ 1 ví, không ảnh hưởng người khác |
| Phát hành season mới | Verifier | — | Budget ≤ emission schedule |

> **Sửa ở YP-1.1 (2026-11-18).** Bảng này trước ghi "Đổi `trade_fee_bps` — Squads — 48h —
> chỉ được giảm". Đó là **tuyên bố không có cơ sở kỹ thuật**: trong 19 instruction của
> [`instructions.md`](instructions.md) **không có** lệnh nào sửa phí. Tham số được ghi
> vào `LaunchAccount` lúc `register_launch` và immutable từ `status != Scheduled`.
> Chọn cách đọc (A) — phí của một launch **không đổi được**, muốn đổi cho launch
> tương lai phải upgrade cả program qua Squads 4/7 + 48h timelock.
> Phân tích đầy đủ ba cách đọc: [Yellow Paper §2.4.7](../11-whitepaper/yellowpaper-vi.md#247-mâu-thuẫn-đã-phát-hiện-đổi-trade_fee_bps-không-có-instruction).
> *(**PO đã xác nhận cách đọc (A) ngày 2026-11-22.** Phí của một launch là bất biến.
> Muốn đổi phí cho launch tương lai phải upgrade cả program qua Squads 4/7 + 48h. Không
> có instruction đổi phí, và sẽ không thêm — xem [`yellowpaper §2.4.7`](../11-whitepaper/yellowpaper-vi.md#247-mâu-thuẫn-đã-phát-hiện-đổi-trade_fee_bps-không-có-instruction).)*

**Không ai có thể:** rút tiền từ `curve_vault`/`escrow` ngoài đường đã định; mint thêm bond; đổi tổng supply; tịch thu token người dùng (permanent delegate chỉ dùng cho refund, test chứng minh).

## 5. Invariants (phải có test, chạy trong CI)

| # | Invariant | Test |
|---|---|---|
| I1 | `curve_vault.lamports >= launch.real_sol + rent_exempt` | property test mọi chuỗi buy/sell |
| I2 | `launch.tokens_sold <= curve_supply` | fuzz |
| I3 | `sum(holder.tokens) == launch.tokens_sold` tại mọi thời điểm | invariant test sau mỗi op |
| I4 | `escrow.released + escrow.refunded <= escrow.total_lamports` | fuzz |
| I5 | `sum(milestone.payout_bps) == 10000` | init test |
| I6 | Không thể `request_refund` sau khi M0 verified | explicit test |
| I7 | `claim` PDA init ⇒ không double claim | test 2 lần claim |
| I8 | `player_reward_vault` chỉ nhận từ exit fee / player pool; chi qua `player_reward_claim` | test không có đường rút khác |
| I9 | `bond_mint.supply == 1e15` luôn đúng (không mint thêm) | test mint authority bị revoke/là PDA |
| I10 | Mọi instruction chuyển tiền fail nếu `status` sai | state transition test matrix |
| I11 | Không panic: mọi input biên trả `Err` | Trident fuzz 10k+ runs |
| I12 | `graduate` idempotent: gọi lần 2 trả `E_ALREADY_GRADUATED`, không chuyển thêm tiền | test |

## 6. Test plan

| Tầng | Công cụ | Phủ | Ngưỡng |
|---|---|---|---|
| Unit | Anchor `#[test]` | Từng instruction happy + mọi error code | 100% error code có test |
| Integration | `anchor test` + `solana-test-validator` | Luồng buy→graduate→escrow→refund | Mọi flow trong docs |
| Property/fuzz | Trident | I1–I12, input biên, account thay thế | ≥ 10,000 runs, 0 panic |
| Differential | Script Python (mô hình) vs on-chain | Công thức curve khớp mô hình ±1 lamport | 1,000 random scenarios |
| Adversarial | Bộ test "attacker" viết riêng | Mọi threat §2 | Mọi test pass (tức là tấn công bị chặn) |
| Load | `solana-bankrun` | 50 buy/sell liên tiếp trong 1 block | CU ≤ budget |
| Economic replay | `sim/tokenomics_sim.py --check` | S1–S9 | 100% pass |

**Điều kiện qua gate P05 on-chain:**
- [ ] 100% error code có test.
- [ ] Trident 10k runs, 0 panic.
- [ ] Differential test 1,000 scenario khớp mô hình.
- [ ] Third-party audit hoàn tất, mọi finding Critical/High đã đóng hoặc accepted có ADR.
- [ ] Bug bounty live ≥ 14 ngày trước mainnet, payout ≥ $50k pool.

## 7. Lỗi và cách client xử lý

| Error code | Nghĩa | Client hiển thị |
|---|---|---|
| `E_PLAY_GATE_NOT_SATISFIED` | Chưa đủ 10 phút play trong 24h đầu | "Chơi game 10 phút để mở khoá mua sớm" + nút chơi |
| `E_EPOCH_CAP_EXCEEDED` | Launch đã bán 10% curve trong khung này | "Đợt này tạm đầy, thử lại sau mm:ss" |
| `E_WALLET_EPOCH_CAP_EXCEEDED` | Ví đã mua 5% curve trong khung | "Bạn đã đạt giới hạn 10 phút, thử lại sau mm:ss" |
| `E_SLIPPAGE_EXCEEDED` | Giá đổi quá ngưỡng | Auto re-quote + "Giá vừa thay đổi" |
| `E_CURVE_NOT_OPEN` | Chưa mở / đã graduate | Chuyển sang UI pool |
| `E_INSUFFICIENT_VAULT_LIQUIDITY` | Vault không đủ SOL để trả (về lý thuyết không xảy ra) | **Cảnh báo nội bộ ngay** + "Tạm dừng bán" |
| `E_REFUND_WINDOW_CLOSED` | Hết hạn refund | "Đã hết thời gian hoàn tiền" |
| `E_M0_VERIFIED_NO_REFUND` | Studio đã chứng minh build live | "Studio đã hoàn thành mốc M0, không còn hoàn tiền" |
| `E_INVALID_PROOF` | Merkle proof sai | "Dữ liệu thưởng không khớp, đã ghi nhận để rà soát" |
| `E_CLAIM_WINDOW_CLOSED` | Quá 90 ngày | Hiển thị chính sách + ngày |
| `E_ORACLE_RATE_LIMITED` | (nội bộ) oracle gọi quá nhanh | Alert on-call |

**Nguyên tắc client:** không bao giờ hiển thị raw error; mọi error code có câu tiếng Việt + tiếng Anh trong `packages/i18n/errors.ts`.
