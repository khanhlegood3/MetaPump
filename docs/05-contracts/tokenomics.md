# Tokenomics — Version Bond & $MPUMP

> Mọi con số ở đây được **mô phỏng** trong [`sim/tokenomics_sim.py`](../../sim/tokenomics_sim.py) — chạy lại được, output trong [`sim/RESULTS.md`](../../sim/RESULTS.md).
> Thay đổi bất kỳ tham số nào **bắt buộc** cập nhật ADR + chạy lại mô phỏng. CI check file RESULTS khớp output.

---

## 1. Hai loại token, hai mục đích khác hẳn nhau

| | **Version Bond** | **$MPUMP** |
|---|---|---|
| Là gì | Token riêng cho **một version**, tạo lúc launch, chết cùng version | Token nền tảng của MetaPump |
| Số lượng | 1e9 mỗi version, **nhiều** bond song song | 1e9 cố định, phát hành 1 lần |
| Ai mua | Người tin vào bản cập nhật đó | Không bán; chỉ có qua thưởng/kho bạc |
| Giá | Bonding curve, do cung cầu | Không do MetaPump đặt giá |
| Quyền | % revenue share có điều kiện của version + ưu tiên beta | Phí protocol, thưởng season |
| Rủi ro | Mất phần lớn nếu version fail | Loãng nếu emission vượt kiểm soát |

**Nguyên tắc bất di bất dịch:** *người chơi không cần mua gì để chơi.* Mọi thứ tiền tệ đều opt-in và có bản giải thích bằng ngôn ngữ thường.

---

## 2. $MPUMP (token nền tảng)

### 2.1 Phân bổ 1,000,000,000 MPUMP

| Phần | % | Số lượng | Vesting | Mục đích |
|---|---|---|---|---|
| **Player & Creator Rewards** | 40% | 400M | phát theo season, **chỉ khi version đạt traction milestone** | Trả cho người chơi thật & studio ship tốt |
| **Ecosystem & Partnerships** | 20% | 200M | 24 tháng linear, theo quyết định Squads | Tích hợp portal khác, SDK grant |
| **Treasury** | 15% | 150M | 36 tháng linear | Audit, hạ tầng, pháp lý |
| **Core team** | 12% | 120M | 6 tháng cliff + 30 tháng linear | Giữ người |
| **Early backers** | 8% | 80M | 12 tháng cliff + 24 tháng linear | Vốn ban đầu |
| **Liquidity** | 5% | 50M | unlock theo nhu cầu, có ADR | LP |

**Không có private sale với giá chiết khấu lớn.** Nếu có early backers, giá và vesting công khai on-chain trước khi bán.

**Circulating tháng 12 (dự kiến):** ~6–9% (chủ yếu từ rewards + ecosystem). Đây là lựa chọn có chủ đích: **không** tạo áp lực xả lớn trong năm đầu.

### 2.2 Emission schedule (rewards 400M)

| Năm | Emission | Điều kiện |
|---|---|---|
| 1 | 60M (15%) | season budget × 26 |
| 2 | 100M (25%) | |
| 3 | 100M (25%) | |
| 4 | 80M (20%) | |
| 5 | 60M (15%) | |

Mỗi season (2 tuần) có budget = emission_năm / 26. Phần không dùng **quay lại treasury của năm sau**, không đốt mù (đốt mù = tạo cảm giác khan hiếm giả).

### 2.3 Utility — chỉ 3, không hứa hẹn gì thêm

1. **Phí protocol**: 50% trade fee của bond được trả bằng SOL (không phải MPUMP) — tránh phụ thuộc giá token. MPUMP chỉ dùng cho **giảm giá phí** khi trả bằng MPUMP (tùy chọn, giảm 20%).
2. **Boost creator**: studio nhận MPUMP theo traction; dùng để mua Creator Pro.
3. **Staking nhẹ (không phải "yield farm")**: stake MPUMP để vào **hội đồng verifier milestone** (tối đa 7 ghế, bầu theo quý). Không có % APY; reward duy nhất là quyền bỏ phiếu.

> **Không có** "APY 400%", không "buy back", không "guaranteed return". Nếu marketing nào nói khác ⇒ vi phạm [ADR-0011](../08-adr/ADR-0011-legal-posture.md).

---

## 3. Version Bond curve

### 3.1 Tham số (đã tối ưu qua mô phỏng)

| Tham số | Giá trị | Vì sao |
|---|---|---|
| `total_supply` | 1,000,000,000 (1e15 base units, decimals 6) | Chuẩn dễ hiểu |
| `virtual_sol` | **60 SOL** | 30 SOL (pump.fun) cho graduation quá nhỏ (~$4.5k) ⇒ vốn huy động không đủ cho 1 bản cập nhật thật. 60 SOL ⇒ raise ~$11k ở SOL=$150 |
| `virtual_tokens` | **1,073,000,000** | Giữ hình dạng curve quen thuộc |
| `curve_supply` | **600,000,000 (60%)** | Xem §3.2 |
| `graduation_real_sol` | **76.11 SOL** (suy ra, ràng buộc on-chain) | ~$11.4k @ SOL=$150 |
| `trade_fee_bps` | **100 (1%)** | 50% protocol / 50% version treasury |
| `early_exit_fee_bps` | **400 (4%)** | 100% → Player Reward Pool của version |
| `global_epoch_cap_bps` | **1000 (10% curve = 60M token)** | Chặn bơm vốn làm méo giá trong 1 khung 10 phút |
| `wallet_epoch_cap_bps` | **500 (5% curve = 30M token)** | Chặn 1 ví hút hết curve (kể cả qua nhiều khung) |
| `epoch_seconds` | **600** | 10 phút |
| `play_gate_minutes` | **10** | Cần 10 phút chơi thật để mua trong 24h đầu |
| `play_gate_window_hours` | **24** | |
| `early_exit_window_seconds` | **259,200 (72h)** | |

### 3.2 Vì sao curve = 60% chứ không phải 79%

Mô phỏng (xem [`sim/RESULTS.md`](../../sim/RESULTS.md)):

| Curve % | Raise (SOL) | Multiple (start→grad) | FDV graduation | Vấn đề |
|---|---|---|---|---|
| 45% | 21.7 | 2.97× | 83 SOL | Phần lớn curve để cho player/creator ⇒ ít token lưu hành thật, giá không phản ánh cầu |
| 60% | **38.0** (VS=30) / **76.1** (VS=60) | **5.15×** | 288 SOL | **Chọn**: đủ vốn, multiple hợp lý, còn 40% cho player reward + creator + LP |
| 79.3% | 85.0 | 14.7× | 411 SOL | Giống pump.fun: multiple 15× khuyến khích đầu cơ ngắn hạn & bot snipe |

Chọn **60% @ virtual_sol 60** vì:
- Multiple 5.15× đủ hấp dẫn người mua sớm nhưng **không** tạo "100× fantasy" thu hút bot pump-dump.
- Raise 76 SOL ≈ $11.4k đủ trả 2–3 tháng cho studio nhỏ (persona Linh) — mục tiêu thực tế, không phải "làm giàu".
- 40% còn lại **không bán** ⇒ cấu trúc cung tập trung cho player/creator, giảm nguồn cung lưu hành có thể bị xả.

### 3.3 Công thức (chuẩn để implement)

Với `V = virtual_sol`, `T = virtual_tokens`, `s = tokens đã bán`, `K = V·T`:

```
real_sol(s)  = K/(T - s) - V
price(s)     = (V + real_sol(s)) / (T - s)
tokens_out(Δ) = (T - s) - K/(V + real_sol(s) + Δ)      // Δ = SOL net sau phí
sol_out(Δt)  = (V + real_sol(s)) - K/((T - s) + Δt)    // Δt = token bán
```

**Kiểm chứng số** (từ [`sim/tokenomics_sim.py`](../../sim/tokenomics_sim.py)):

| % đã bán | Giá (SOL/token) | FDV (SOL) | Chi phí mua thêm 1% curve |
|---|---|---|---|
| 0% | 5.59e-8 | 55.9 | 0.337 SOL |
| 30% | 1.08e-7 | 107.7 | 0.652 SOL |
| 50% | 1.96e-7 | 196.1 | 1.189 SOL |
| 59% | 2.76e-7 | 276.0 | 1.677 SOL |
| 60% (grad) | 2.88e-7 | 287.8 | — |

### 3.4 Kinh tế của bot vs người chơi thật (mô phỏng)

```
Bot:      mua 1 SOL ở giây đầu → 17.42M token
          bán ngay → 0.9287 SOL gross, −1% trade, −4% exit → 0.9108 SOL net  = −8.9%
Player:   mua 1 SOL ở giây đầu, GIỮ tới graduation → 4.834 SOL                  = +383%
Player 2: mua 0.5 SOL ở 30% curve, giữ tới graduation → 1.730 SOL              = +246%
```

⇒ Thiết kế **có lợi cho người giữ dài hạn**, **bất lợi cho round-trip tức thì**. Đây là mục tiêu số 1 của [yêu cầu chống bot](../09-tokenomics/anti-abuse-design.md).

---

## 4. Phân bổ supply & vesting-theo-play

Mỗi Version Bond, 1e9 token chia 5 phần:

| Phần | % | Token | Nơi giữ | Mở khoá khi nào |
|---|---|---|---|---|
| **Curve** | 60% | 600M | ATA của `curve_vault` | Bán dần theo curve |
| **Player Reward Pool** | 20% | 200M | `player_reward_vault` | Phát theo merkle claim của người chơi có PoPW; **không bán được trên curve** |
| **Creator** | 15% | 150M | `creator_vault` (PDA) | **Vest theo play**: mỗi tuần, nếu version đạt ≥ 1,000 VPH thì 1/16 phần mở; nếu 4 tuần liên tiếp không đạt, phần chưa mở bị khoá vĩnh viễn vào player pool |
| **Liquidity (sau graduation)** | 5% | 50M | CPMM pool | LP lock 12 tháng |
| ~~Team~~ | — | — | — | Không có: team nhận MPUMP nền tảng, không nhận bond (tránh xung đột lợi ích) |

> **Thay đổi quan trọng so với bản nháp pump.fun-style:** không có allocation team/meta trong bond. Nếu creator muốn bán bond của chính mình, họ phải mua trên curve như mọi người (và chịu play gate). Điều này loại bỏ hoàn toàn "creator xả lên đầu game thủ" — điểm lo ngại chính của yêu cầu.

### 4.1 Creator vesting — công thức

Với tuần `w` sau graduation:
```
unlockable(w) = total_creator * min(w, 16) / 16  - already_unlocked
điều kiện:  verified_play_hours(version, week w) >= 1000
            (nếu không đạt: phần của tuần đó KHÔNG unlock và KHÔNG cộng dồn)
```
Hệ quả: nếu studio ship dở, tuần đó họ mất vĩnh viễn 1/16. Sau 16 tuần "chết", họ chỉ nhận được phần từ các tuần tốt.

### 4.2 Player reward distribution

Nguồn của `player_reward_vault`:
1. 20% supply bond (200M token).
2. 100% exit fee (SOL) — chuyển thành token MPUMP/USDC hoặc chia SOL trực tiếp.
3. Creator vesting bị mất (nếu version fail).

Cách chia (**quan trọng — chống bot**):
```
reward(player, version, period) =
    pool_period
    × (player_verified_minutes / total_verified_minutes)   // tỷ trọng đóng góp
    × tier_multiplier(player)                              // T0=0, T1=0.5, T2=1, T3=1.5, T4=2
    × min(1, 60 / player_minutes_cap_ratio)                // chống 1 người chiếm hết
```
Cụ thể: nếu một player chiếm > 5% tổng phút verified của version trong kỳ ⇒ phần vượt 5% bị **giảm tuyến tính** về 0 (diminishing). Không ai farm một game 12h/ngày để lấy hết pool.

---

## 5. Unit economics của một launch (ví dụ thật)

Launch "Neon Drift 1.5.0", graduation đúng ngưỡng:

| Dòng | SOL | USD @150 |
|---|---|---|
| Buyer bỏ vào (real SOL) | 76.11 | $11,416 |
| Trade fee 1% (tổng, trả dần trong quá trình mua) | 0.761 | $114 |
| ├ Protocol (50%) | 0.381 | $57 |
| └ Version treasury (50%) | 0.381 | $57 |
| Graduation fee 2% | 1.5222 | $228 |
| LP seed (khớp tỷ lệ dự trữ) | **14.3879** | $2,158 |
| **Vào escrow** | **60.1998** | **$9,030** |
| Escrow M0 (30%) | 18.06 | $2,709 |
| Escrow M1 (40%) | 24.08 | $3,612 |
| Escrow M2 (30%) | 18.06 | $2,709 |

> **Sửa ở YP-1.2 — LP không phải 5% của proceeds.** Bản trước ghi `LP seed (5%) = 3.805 SOL`,
> tính bằng `(proceeds − fee) × 5%`. Con số đó **làm rơi giá 74%** ngay khi mở pool:
> 3.805 SOL ghép với 50M token cho giá `7.46e-08`, trong khi giá cuối curve là `2.88e-07`.
> Người mua cuối cùng trên curve mất 3/4 giá trị ở khối đầu tiên trên DEX.
>
> Công thức đúng là **ghép theo tỷ lệ dự trữ**: `lp_sol = S_LP · Y_end / X_end` = 14.3879 SOL,
> cho giá mở pool khớp giá cuối curve với sai lệch `< 5·10⁻¹¹`. Đổi lại escrow giảm
> 70.86 → 60.20 SOL (−15%), vì SOL phải rời escrow để mua thanh khoản thật.
> Kiểm: [`sim/tokenomics_sim.py`](../../sim/tokenomics_sim.py) mục 3b, assertion `S3c`.

**Chi phí MetaPump cho launch:** rent ~0.011 SOL + 2 CPI + compute ⇒ **< $2**. Margin gộp trên launch ≈ 1.9 SOL (~$285) ⇒ **dương** ngay từ launch đầu.
Phí audit/support phân bổ: nếu 600 launch/năm, chi phí audit 1 năm ($60k) ⇒ $100/launch ⇒ vẫn dương.

---

## 6. Bảng tham số & legal review

| Tham số | Giá trị | Có thể đổi? | Legal review? |
|---|---|---|---|
| `virtual_sol`, `curve_supply` | 60 SOL, 60% | Không (immutable sau launch) | ✅ có |
| `trade_fee_bps` | 100 | Có, nhưng chỉ **giảm** (không tăng) | ✅ |
| `early_exit_fee_bps` | 400 | Không | ✅ |
| `global_epoch_cap_bps` | 1000 | Có, biên 500–2000 | ❌ |
| `wallet_epoch_cap_bps` | 500 | Có, biên 200–1000 | ❌ |
| `play_gate_*` | 10', 24h | Có, ADR bắt buộc | ✅ (điều kiện tham gia) |
| Creator vesting `16 tuần × 1000 VPH` | | Có, chỉ **khó hơn** | ✅ |
| Season emission cap | 60M/năm 1 | Không | ✅ |
| Fee split 50/50 | | Có, → 100% version treasury | ❌ |

**Không bao giờ đổi:** tổng supply, các phần supply, exit fee bps (vì nó là "hợp đồng" với người mua ở thời điểm T0).

---

## 7. Mô phỏng & kiểm chứng tham số

Chạy:
```bash
python3 sim/tokenomics_sim.py            # in bảng + ghi sim/RESULTS.md
python3 sim/tokenomics_sim.py --check    # CI: fail nếu RESULTS.md lệch output
```

**Các kịch bản bắt buộc pass** (assert trong script):

| # | Kịch bản | Điều kiện pass |
|---|---|---|
| S1 | Bot mua 1 SOL ở giây đầu, bán ngay | Lỗ > 5% ⇒ `net < 0.95` |
| S2 | Player giữ tới graduation | Lãi > 200% |
| S3a | Bơm 1 SOL liên tục trong 1 epoch | Chạm global cap (60M token ≈ 3.2 SOL ở giá mở) rồi buộc sang epoch sau |
| S3b | 1 ví mua 1 SOL liên tục | Bị chặn ở 30M token (5% curve, ≈ 1.6 SOL ở giá mở) |
| S4 | Người chơi chiếm 20% tổng phút | Nhận < 8% pool (diminishing) |
| S5 | Version fail (0 VPH) | Creator nhận 0, escrow refund toàn bộ trong hạn |
| S6 | Curve chạm graduation đúng ngưỡng | `real_sol == graduation_real_sol ± 1 lamport` |
| S7 | Studio không ship trong 14 ngày | M0 fail, refund khả dụng cho 100% holder |
| S8 | Exit fee ở 72h+1s, tier 3 | Exit fee = 0 |

Xem kết quả: [`sim/RESULTS.md`](../../sim/RESULTS.md).

---

## 8. Những gì **không** làm (và vì sao)

| Ý tưởng phổ biến | Vì sao MetaPump không làm |
|---|---|
| Reflection / holder dividend từ volume | Tạo "yield" giả, dễ vi phạm chứng khoán, thưởng cho người giữ chứ không phải người chơi |
| Buy-back & burn bằng doanh thu | Đẩy giá ngắn hạn, nhưng tạo kỳ vọng lợi nhuận ⇒ rủi ro pháp lý cao |
| Presale trước khi có curve | Chính là chỗ bot & VC xả lên retail; xoá bỏ ưu thế của người chơi thật |
| Launch nhiều bond cho cùng version | Phá vỡ "1 version = 1 sự kiện"; cho phép "làm mới" uy tín |
| Đốt token để tạo khan hiếm giả | Không giải quyết vấn đề gì; làm mất phần dư của treasury dùng được |
| Staking APY | Trả tiền cho việc giữ, không trả cho việc chơi ⇒ sai mục tiêu tăng trưởng |
