# Chống bot & chống xả — Thiết kế phòng vệ nhiều lớp

> Đây là tài liệu trả lời **trực tiếp** yêu cầu: *"tham khảo Notcoin để chống bot đầu cơ sớm rồi xả lên đầu game thủ"*.
> Nguyên tắc: **không có một cơ chế nào đủ**. Mỗi lớp chặn một kiểu tấn công khác nhau, và chi phí tấn công phải **lớn hơn lợi ích kỳ vọng**.

---

## 0. Bài toán cần giải, phát biểu chính xác

Trên một launchpad thông thường, kẻ tấn công kiếm tiền bằng chuỗi hành động:

```
1. Phát hiện launch mới (bot theo dõi on-chain, nhanh hơn người ~2–10 giây)
2. Mua khối lượng lớn ở giá thấp nhất (giây 0–30)
3. Chờ người thật (đến từ social/portal) đẩy giá lên
4. Bán dần trong 10–60 phút
5. Lặp lại ở launch tiếp theo
```

Lợi nhuận của kẻ tấn công = **giá trị do người chơi thật tạo ra** − phí. Đây là **trích xuất giá trị**, không phải giao dịch có ích.

**Định nghĩa thành công của MetaPump:**

| Chỉ số | Định nghĩa | Ngưỡng GA |
|---|---|---|
| `SniperLossRate` | % lỗ trung bình của ví thực hiện round-trip < 1h | ≤ −8% |
| `PlayerConviction` | % token curve được giữ ≥ 14 ngày | ≥ 45% |
| `EarlyTierShare` | % volume 24h đầu đến từ ví Tier ≥ 2 | ≥ 70% |
| `DumpToRetail` | % token creator/team bán trong 30 ngày đầu | **0%** (cấu trúc không cho phép) |
| `SybilCost` | chi phí tối thiểu để đạt Tier 2 cho N ví | tăng tuyến tính theo thời gian thật, không theo tiền |

---

## 1. Bảy lớp phòng vệ (defense in depth)

```
LỚP 1  Chi phí thời gian     — phải CHƠI mới được mua (play-gate)
LỚP 2  Giới hạn tốc độ       — epoch cap global + per-wallet
LỚP 3  Thuế hành vi xấu      — exit fee 4% → quỹ người chơi
LỚP 4  Cấu trúc không cho xả — creator vest theo play, không allocation team
LỚP 5  Phân phối công bằng   — player reward pool 20%, diminishing reward
LỚP 6  Nhận diện & cô lập    — sybil clustering, tier từ PoPW
LỚP 7  Kinh tế tự cân bằng   — curve params khiến round-trip luôn lỗ
```

---

## 2. Layer 1 — Play-gate: thời gian là tài sản thế chấp

**Cơ chế:** trong 24 giờ đầu của launch, chỉ ví có ≥ 10 phút **verified play** trên bất kỳ game nào của MetaPump mới được mua. Enforce **on-chain** qua `PlayProofAccount`.

**Vì sao hiệu quả:**
- Bot không "chơi" được. Nó phải giả lập session: gửi telemetry có chữ ký, có input pattern, có visibility event, có 2 tín hiệu khớp nhau (SDK + server).
- 10 phút là **thời gian thật**: có thể song song hoá (chạy 100 headless session), nhưng mỗi session phải sống ≥ 10 phút **và** vượt Risk Engine (headless detection, input entropy, ASN).
- Chi phí tấn công chuyển từ **tiền** (mua sớm) sang **thời gian + hạ tầng** — và hạ tầng đó có dấu vết (IP, JA3, WebGL fingerprint).

**Cái gì KHÔNG hiệu quả (và ta không dựa vào):**
- ❌ Captcha: bot giải được với giá $1/1000.
- ❌ "Connect wallet only": bot có hàng nghìn ví.
- ❌ Xác minh email/số điện thoại: không scale cho Đông Nam Á, và tạo rào cản cho persona Trang.

**Lách được không?** Có — ví "ủ" từ trước (aged wallet). Đây là lý do cần Layer 6.

---

## 3. Layer 2 — Epoch cap: giới hạn tốc độ theo hai chiều

| Cap | Giá trị | Bảo vệ điều gì | Nếu chỉ có cap này |
|---|---|---|---|
| Global | 10% curve / 10 phút (60M token) | Người mua sau không bị "nhảy giá" do một cơn sóng vốn trong 1 block | Bot chia nhỏ qua nhiều ví vẫn bơm được |
| Per-wallet | 5% curve / 10 phút (30M token) | Một ví không hút hết curve | 1 bot farm 100 ví vẫn mua được 10% mỗi khung |

**Vì sao hai cap này khác nhau về bản chất:**
- Cap global bảo vệ **giá** (price integrity).
- Cap per-wallet bảo vệ **phân phối** (distribution integrity).

Cần cả hai. Nếu chỉ có global: 1 bot chia 20 ví × 3M = 60M ⇒ chiếm hết. Nếu chỉ có per-wallet: 100 bot × 30M = toàn bộ curve trong 1 khung.

**Kiểm chứng:** mô phỏng S3a/S3b trong [`sim/RESULTS.md`](../../sim/RESULTS.md).

---

## 4. Layer 3 — Exit fee: thuế đánh vào hành vi xấu, trả cho nạn nhân

```
Bán trong 72h đầu        → 4%
Bán bất kỳ lúc nào nếu Tier < 2  → 4%
Còn lại                  → 0%
```

**Ba tính chất quan trọng:**

1. **Không vào túi MetaPump.** 100% exit fee chảy vào `PlayerRewardVault` của chính version đó. Nghĩa là: bot xả ⇒ **tài trợ trực tiếp** cho người chơi thật của game đó.
2. **Dùng `first_buy_at` của launch, không phải của ví.** Một ví mua ở giây 5 bán ở giây 100 vẫn chịu 4%.
3. **Tier ≥ 2 mới được miễn sau 72h.** Tier 2 cần 240 phút play verified — tức là ít nhất 4 giờ chơi thật. Một sniper không có 4 giờ × N ví.

**Toán học (mô phỏng S1):** mua 1 SOL ở giây 0, bán ngay ⇒ 0.9108 SOL (**−8.9%**). Không có chiến lược round-trip nào có lãi trừ khi giá tăng > 9% trong vài phút — mà điều đó chỉ xảy ra khi có người thật mua sau, tức là chính hành vi ta muốn bảo vệ.

---

## 5. Layer 4 — Cấu trúc không cho phép xả

Đây là lớp **quan trọng nhất** và khác biệt nhất so với pump.fun.

| Đối tượng | pump.fun | MetaPump |
|---|---|---|
| Creator | Có thể mua trên curve sớm + giữ allocation ⇒ xả | **Không có allocation trên curve.** 15% ở `creator_vault`, vest 16 tuần × điều kiện 1,000 VPH |
| Team/MetaPump | Thường có % | **Không có** trong bond (team nhận $MPUMP nền tảng với vest 30 tháng) |
| Early backer | Presale giá rẻ | **Không có presale** |
| Insider biết trước | Mua trước khi public | Launch phải qua review; `opens_at` công khai trước ≥ 24h; **không ai** mua được trước `opens_at` (kể cả studio) |

**Hệ quả toán học:** tại thời điểm T0, 100% token lưu hành nằm ở curve. Không có ai có token giá rẻ hơn thị trường. Do đó "xả lên đầu game thủ" **không thể xảy ra về mặt cấu trúc**, không chỉ "được kiểm soát".

**Creator vest theo play — công thức:**
```
mỗi tuần w (1..16):  nếu VPH(version, w) >= 1000  →  mở 1/16 allocation
                     nếu không                    →  phần đó MẤT VĨNH VIỄN (vào player pool)
```
Nếu version chết, creator nhận **0** — và không có gì để xả.

---

## 6. Layer 5 — Phân phối công bằng (bài học Notcoin, sửa lỗi Notcoin)

**Học Notcoin:** zero-friction entry + phân phối rộng = tăng trưởng thần tốc.
**Sửa lỗi Notcoin:** tap-to-earn thưởng cho hành vi vô nghĩa ⇒ sau TGE người dùng rời đi, giá sập.

| MetaPump | Notcoin |
|---|---|
| Quest = "chơi 15 phút **version mới**" | Quest = "tap 100 lần" |
| Emission chỉ mở khi version đạt **traction milestone** | Emission mở theo thời gian |
| Reward cap theo `(player, version)` | Cap theo thời gian chơi |
| Tier từ **lịch sử chơi** (không stake tiền) | Tier từ stake token |
| Diminishing: chiếm > 5% phút ⇒ giảm tuyến tính | Không có |
| Vest theo season, claim tuần, hạn 90 ngày | Airdrop 1 lần |

**Diminishing reward — công thức:**
```
share_raw   = player_minutes / total_minutes
share_eff   = min(share_raw, 0.05) + max(0, share_raw - 0.05) * 0.1
```
Người chiếm 20% tổng phút chỉ nhận ~6.5% pool (5% + 15%×0.1). Không ai farm một game để lấy hết.

---

## 7. Layer 6 — Nhận diện & cô lập (sybil clustering)

### 7.1 Tín hiệu dùng để gom cụm

| Nhóm | Tín hiệu | Trọng số |
|---|---|---|
| Thiết bị | canvas/WebGL fingerprint, font list, screen, timezone drift, audio ctx | cao |
| Mạng | ASN, /24 prefix, JA3/TLS fingerprint, IP↔wallet đồng xuất hiện | cao |
| Hành vi | thời điểm tạo ví, pattern chơi giống nhau (cùng thứ tự level), input entropy | **cao nhất** |
| Tài chính | funding source (ví nào chuyển SOL đầu tiên), thời điểm nạp | trung bình |
| Xã hội | referral graph, cùng follow, cùng thời điểm rating | thấp (chỉ hỗ trợ) |

### 7.2 Quy tắc quyết định

```
identity = union-find(wallets)
nếu 2 ví có >= 3 tín hiệu "cao" trùng nhau  →  cùng identity
nếu 2 ví có cùng funding source trong 10 phút →  cùng identity (chắc chắn)
```

**Reward/PoPW tính theo `identity`, không theo ví.** 5 ví cùng identity chia nhau 1 suất.

### 7.3 Tier — suy ra từ thời gian chơi thật, không từ tiền

| Tier | Điều kiện (verified minutes total) | Quyền lợi | Có thể mua? |
|---|---|---|---|
| 0 | 0 – 9 | Chơi, rating là comment | Sau 24h, không vào 24h đầu |
| 1 | 10 – 59 | Rating có trọng số thấp (0.3) | Có (sau play-gate) |
| 2 | 60 – 239 | Miễn exit fee sau 72h; rating 0.6 | Có + early access 5' |
| 3 | 240 – 999 | Rating 0.85; early access 30'; reward ×1.5 | Có + early access 30' |
| 4 | ≥ 1,000 | Rating 1.0; early access 60'; reward ×2 | Có + early access 60' |

> **Không thể mua tier.** Đây là điều kiện tiên quyết để "lợi thế" thuộc về người chơi thật.

### 7.4 Early access window — lợi thế cho người thật

Trước `opens_at` công khai, mở dần theo tier:
```
T4: opens_at − 60'
T3: opens_at − 30'
T2: opens_at − 5'
T1/T0: opens_at
```
Trong cửa sổ này vẫn áp epoch cap và max buy. Một sniper không thể có T3/T4 mà không chơi 4+ giờ.

---

## 8. Layer 7 — Kinh tế tự cân bằng

Tham số curve được chọn để **round-trip luôn lỗ** và **hold-to-graduation có lãi** (mô phỏng S1/S2):

| Hành vi | Kết quả mô phỏng |
|---|---|
| Mua 1 SOL ở giây 0, bán ngay | **−8.9%** |
| Mua 1 SOL ở giây 0, giữ tới graduation | **+383%** |
| Mua 0.5 SOL ở 30% curve, giữ tới graduation | **+246%** |
| Chiếm 20% tổng phút chơi | nhận 6.5% pool thay vì 20% |

Đây là **incentive compatibility**: chiến lược tối ưu cho một actor duy nhất là "chơi thật, mua, giữ" — trùng với mục tiêu của nền tảng.

---

## 9. Đo lường & giám sát

### 9.1 Metric vận hành (dashboard hàng ngày)

| Metric | Công thức | Alert khi |
|---|---|---|
| `EarlyTierShare` | volume 24h đầu từ Tier ≥ 2 / tổng | < 60% |
| `SniperLossRate` | P&L trung bình của ví round-trip < 1h | > −5% |
| `SybilRatio` | số ví / số identity | > 2.2 |
| `ExitFeeCapture` | SOL exit fee / SOL volume | < 0.8% |
| `WashRatio` | volume từ cụm wash nghi ngờ / tổng | > 25% |
| `CreatorVestForfeit` | % creator allocation bị mất do fail | theo dõi, không alert |
| `BotShareVPH` | VPH bị flag / tổng VPH | > 8% |

### 9.2 Can thiệp thủ công

| Tình huống | Hành động | Ai |
|---|---|---|
| Phát hiện cụm sybil lớn | Freeze reward của identity, gắn cờ, không đóng băng token | Trust |
| Launch bị wash trading | Loại khỏi trending, gắn nhãn công khai trên launch page | Trust |
| Oracle PoPW bị sai | Freeze play proof của các ví liên quan, replay lại | Verifier |
| Phát hiện lỗ hổng kinh tế | Pause launch mới (`feature flag`), không pause launch đang chạy | PO + Architect |

**Nguyên tắc:** không bao giờ đóng băng tiền của người dùng đã mua hợp lệ. Chỉ chặn **reward** và **khả năng mua mới**.

---

## 10. Những gì chấp nhận không chặn được (và nói thẳng)

| Rủi ro còn lại | Mức độ | Lý do không chặn được |
|---|---|---|
| Người chơi thật bán sớm | Chấp nhận | Họ trả exit fee 4% — đúng thiết kế |
| Bot có hạ tầng chơi giả tinh vi (giả lập browser thật) | Trung bình | Chi phí cao, có thể phát hiện qua phân tích hành vi; human sampling 0.5% |
| Collusion: 5 người thật hợp tác mua sớm | Thấp | Họ cũng phải trả exit fee nếu xả; không scale được |
| Front-running giữa các block | Thấp | Solana không có public mempool; giảm bằng slippage thấp |
| Người dùng nhiều thiết bị thật (1 người, 3 máy) | Chấp nhận | Họ là người thật; cap theo ví không theo identity cho **mua**, chỉ identity cho **reward** |

Nói rõ trong [transparency report](../02-ux/screen-specs.md#scr-32--trust-reports): nếu hệ thống không chặn được điều gì, công bố điều đó.

---

## 11. Kiểm chứng thiết kế (traceability)

| Yêu cầu của người dùng | Cơ chế đáp ứng | Test / mô phỏng |
|---|---|---|
| "chống bot đầu cơ sớm" | L1 play-gate, L2 epoch cap, L6 tier + early access | `fund.feature` FUND-04, FUND-04b; sim S3a/S3b |
| "rồi xả lên đầu game thủ" | L3 exit fee, L4 không allocation, L7 curve | sim S1/S2; `security.md` §3.3 |
| "tăng trưởng theo mốc version" | traction milestone, emission theo version | `reward.feature` REWARD-05/06 |
| "vòng lặp kinh tế như Notcoin" | quest theo version, season, tier | `reward.feature` REWARD-01..08 |
| "minh bạch giao dịch như pump.fun" | on-chain mọi trade, public API, merkle root | `ops.feature` OPS-04; `api-conventions` §7 |
| "đánh giá theo version như arena.io" | rating theo version + trọng số PoPW | `rate.feature` RATE-01..08 |
