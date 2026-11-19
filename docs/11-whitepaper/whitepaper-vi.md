# MetaPump — White Paper

## Phiên bản game là đơn vị của tài sản

**Tài liệu gọi vốn · v1.0 · tháng 11/2026**

---

> ### Một câu
> **MetaPump là nền tảng phân phối game web đầu tiên định giá và tài trợ ở cấp độ *phiên bản*.**
> Người chơi chấm điểm từng bản cập nhật, cộng đồng tài trợ từng bản cập nhật, và tiền chỉ được giải ngân
> khi bản cập nhật đó chứng minh được chất lượng bằng giờ chơi thật.

> ### Vì sao bây giờ
> Ba thị trường đã chín muồi riêng lẻ nhưng **chưa ai nối chúng lại**:
> portal game (Poki, BSMNT — hàng trăm nghìn người chơi/ngày),
> tài trợ cộng đồng bằng token (pump.fun, Virtuals — hàng chục triệu USD doanh thu/tháng),
> và đánh giá có kiểm chứng (arena.io).
> MetaPump nối cả ba bằng một đơn vị chung: **version**.

---

## Mục lục

1. [Vấn đề](#1-vấn-đề) — vì sao game tốt vẫn chết
2. [Giải pháp](#2-giải-pháp) — version là đơn vị
3. [5W1H](#3-5w1h) — What / Why / Who / Where / When / How
4. [SWOT](#4-swot)
5. [Vì sao điều này mới](#5-vì-sao-điều-này-mới) — đối chiếu 6 mô hình
6. [Mô hình kinh doanh](#6-mô-hình-kinh-doanh)
7. [Kinh tế đơn vị](#7-kinh-tế-đơn-vị)
8. [Lộ trình & cột mốc](#8-lộ-trình--cột-mốc)
9. [Rủi ro & cách tự khoá tay](#9-rủi-ro--cách-tự-khoá-tay)
10. [Đội ngũ & nguồn lực](#10-đội-ngũ--nguồn-lực)
11. [Điều chúng tôi KHÔNG hứa](#11-điều-chúng-tôi-không-hứa)
12. [Phụ lục: bằng chứng](#12-phụ-lục-bằng-chứng)

---

## 1. Vấn đề

### 1.1 Nghịch lý của nhà phát triển game web

Một studio Việt Nam làm game HTML5 tốt. Họ phát hành lên một portal. Game được 4 sao.

Tháng sau, họ sửa 40 lỗi, thêm 12 màn chơi, game tốt hơn **rõ rệt**.

**Không có gì xảy ra.**

- Điểm vẫn là 4 sao (vì điểm chấm cho *game*, không cho *bản mới*).
- Doanh thu vẫn vậy (vì không ai biết bản mới tốt hơn).
- Không gọi được vốn (vì không có cơ chế nào để cộng đồng tài trợ một bản cụ thể).
- Không ai khen, không ai biết, và quan trọng nhất: **không có lý do để làm tiếp**.

Đây không phải vấn đề của một portal. Đó là **lỗi cấu trúc của toàn ngành**:
ngành công nghiệp game vận hành bằng *bản cập nhật*, nhưng mọi nền tảng phân phối lại đo bằng *tựa game*.

### 1.2 Ba thất bại đã được chứng minh bằng số liệu

| Mô hình | Cách làm | Kết quả công khai |
|---|---|---|
| **Portal game** (Poki, BSMNT.fun) | Xếp hạng theo *game*, "most plays" không có proof | Studio cải thiện không được trả thêm; bảng xếp hạng farm được |
| **Launchpad không gate** (pump.fun, Virtuals) | Mở vốn cho bất kỳ ai, càng sớm càng tốt | Virtuals: **1.233 agent graduate, 85% chết, 6 agent > $1M** |
| **Social trading** (FOMO) | Tối ưu cho *số lệnh*, không cho chất lượng tài sản | Doanh thu cao ($10,5M/30 ngày) nhưng không tạo ra tài sản tốt hơn |

**Điểm chung:** cả ba đều **không trả lời được câu hỏi "bản này có tốt hơn bản trước không?"**
một cách công khai, có trọng số, và có hệ quả kinh tế.

### 1.3 Câu hỏi mà thị trường chưa có sản phẩm nào trả lời

> **"Bản cập nhật này có xứng đáng được đầu tư tiếp không?"**

Trả lời được câu này một cách đáng tin, ở quy mô lớn, là toàn bộ cơ hội kinh doanh.

---

## 2. Giải pháp

### 2.1 Đơn vị của tài sản là **phiên bản**, không phải tựa game

```
                          MỘT TỰA GAME
        ┌──────────────────────────────────────────────────┐
        │                                                  │
        │   v1.0          v1.5           v2.0         v2.5 │
        │  ┌──────┐      ┌──────┐      ┌──────┐    ┌──────┐│
        │  │ 3.8★ │      │ 4.3★ │      │ 3.9★ │    │ 4.6★ ││
        │  │ 12k  │      │ 28k  │      │ 19k  │    │ 41k  ││
        │  │ VPH  │      │ VPH  │      │ VPH  │    │ VPH  ││
        │  └──┬───┘      └──┬───┘      └──┬───┘    └──┬───┘│
        │     │             │             │           │    │
        │   bond #1       bond #2       bond #3     bond #4 │
        │   (đã xong)     (đã xong)   (giảm sút)  (đang mở)│
        └──────────────────────────────────────────────────┘
```

Mỗi version có **bốn thứ riêng biệt**:

| Thành phần | Nội dung | Vì sao riêng |
|---|---|---|
| **Điểm chất lượng** | Bayesian score có trọng số proof-of-play | Để bản mới tốt hơn được ghi nhận ngay |
| **Dữ liệu thật** | VPH, D1/D7 retention, crash rate, theo version | Để nhà đầu tư có mốc đánh giá |
| **Version Bond** | Đợt tài trợ cộng đồng cho bản đó | Để cộng đồng đặt tiền vào bản họ tin |
| **Escrow theo milestone** | Tiền giải ngân từng phần khi đạt mốc | Để không ai rút hết rồi bỏ đi |

### 2.2 Ba cơ chế tạo nên hào kinh tế

**① Proof-of-Play (PoPW)** — không chơi thì không được chấm

- Phải chơi ≥ 10 phút trong 24 giờ mới được đánh giá.
- Trọng số của mỗi đánh giá tính từ **giờ chơi thật + lịch sử tài khoản + mẫu thiết bị**.
- Kết quả neo on-chain bằng merkle root mỗi giờ ⇒ studio không thể nói "portal sửa điểm của tôi".

*Cơ chế kinh tế:* muốn thao túng điểm, phải **chơi thật hàng nghìn giờ**. Chi phí thao túng cao hơn giá trị thao túng.

**② Play-gate on-chain** — không chơi thì không được mua

- Điều kiện mua token của một version nằm **trong smart contract**, không ở giao diện.
- Kèm giới hạn mỗi epoch: một ví tối đa 5% lượng bán trong 10 phút.

*Cơ chế kinh tế:* bot sniper không thể vào trước vì **chưa có "dấu chân chơi"**. Muốn có, phải chơi thật.

**③ Escrow theo milestone** — không đạt thì không có tiền

- Vốn nằm trong escrow on-chain, giải ngân theo M0→M3.
- Fail M0 ⇒ người mua được hoàn tiền.
- Sau 90 ngày, program trở thành **immutable** — không ai sửa được luật giữa đường.

*Cơ chế kinh tế:* biến "lời hứa của studio" thành **điều kiện có thể cưỡng chế**.

### 2.3 Kết quả kỳ vọng

| Chỉ số | Không có MetaPump | Có MetaPump | Cơ chế tạo ra |
|---|---|---|---|
| Studio cải thiện được ghi nhận | Không | **Ngay, bằng điểm + VPH** | Rating theo version |
| Nhà đầu tư có mốc đánh giá | Không | **Có, bằng dữ liệu version** | VPH + retention công khai |
| Bot sniper chiếm giá đáy | Có | **Không** | Play-gate on-chain |
| Người chơi đóng góp được cho game họ thích | Không | **Có** | Version Bond |
| Tỷ lệ dự án chết | 85% (Virtuals) | **Mục tiêu < 50%** | Gate trước khi mở vốn |

> Mục tiêu < 50% là **giả thuyết cần kiểm chứng**, không phải cam kết. Chúng tôi ghi rõ ở [§11](#11-điều-chúng-tôi-không-hứa).

---

## 3. 5W1H

### WHAT — Sản phẩm là gì?

**Một nền tảng phân phối game web, trong đó đơn vị tài trợ và đánh giá là phiên bản.**

Ba lớp sản phẩm:

| Lớp | Người dùng | Giá trị |
|---|---|---|
| **Portal** | Người chơi, studio | Khám phá, chơi game không cần ví, chấm điểm từng bản |
| **Version Arena** | Người chơi | So sánh hai bản, thấy rõ delta điểm / delta retention / changelog |
| **Version Launchpad** | Studio (Silver+), cộng đồng | Tài trợ một bản cụ thể, escrow theo milestone, minh bạch on-chain |

**Không làm:** không tự phát triển game, không làm trọng tài đầu tư, không giữ khoá người dùng.

### WHY — Vì sao vấn đề này đáng giải?

**(a) Vì nó chưa được giải.** Không đối thủ nào dùng version làm đơn vị cho cả ba: rating + vốn + tăng trưởng.
Chi tiết so sánh 6 mô hình: [`competitive-reference §6`](../01-requirements/competitive-reference.md#6-ba-đối-thủ-năm-2026--ai-có-version-ai-không).

**(b) Vì cái sai đã có bằng chứng.** Virtuals thêm hạ tầng (ACP, EconomyOS, x402) để cứu chất lượng.
Kết quả: 1.233 agent graduate, **85% chết**, 6 agent > $1M. Hạ tầng không thay được cổng.

**(c) Vì nó tạo ra dữ liệu không ai có.** Mỗi version tạo ra một vector (điểm, VPH, retention, crash, D7).
Theo thời gian, đây là **bộ dữ liệu về "cái gì làm game tốt hơn"** — có giá trị độc lập với sản phẩm.

**(d) Vì Việt Nam + Đông Nam Á là thị trường bị bỏ trống.** Poki mời-mới-mới-được-vào. Studio SEA
không có kênh phân phối + không có kênh gọi vốn. MetaPump mở cả hai.

### WHO — Ai tham gia, ai trả tiền?

| Vai | Họ là ai | Họ nhận gì | Họ trả gì |
|---|---|---|---|
| **Người chơi** | 16–34, mobile-first, ĐNA | Chơi miễn phí, thưởng theo mùa | Thời gian (và tuỳ chọn: tiền) |
| **Studio** | 2–20 người, làm HTML5 | Phân phối, dữ liệu, vốn theo version | 30% doanh thu ads, 1% phí giao dịch bond |
| **Người tài trợ** | Người chơi có ví, cộng đồng game | Quyền nhận % revenue share của **một version** | Vốn, chịu rủi ro |
| **Người xác minh** | Cộng đồng độc lập, có stake | Phí xác minh milestone | Stake (bị slash nếu sai) |

**Ai trả tiền cho nền tảng:** quảng cáo (chủ yếu), phí giao dịch bond, phí dịch vụ studio.
**Không** kiếm tiền từ việc người chơi thua lỗ.

### WHERE — Thị trường nào, ở đâu?

| | |
|---|---|
| **Thị trường vào** | Việt Nam + Đông Nam Á trước (game HTML5, chi phí sản xuất thấp, dân số trẻ) |
| **Hạ tầng** | Cloud single-region (Singapore), Cloudflare edge |
| **On-chain** | Solana mainnet-beta (chi phí giao dịch thấp, thanh khoản tốt) |
| **Pháp lý** | **Không mở bán token cho nhà đầu tư Việt Nam** ở giai đoạn 1. Xem [§9](#9-rủi-ro--cách-tự-khoá-tay) — đây là ràng buộc, không phải lựa chọn |

### WHEN — Khi nào, theo mốc nào?

| Giai đoạn | Thời lượng | Cột mốc quyết định đi tiếp |
|---|---|---|
| **P0 · Portal** | Sprint 0–5 | 3 studio ngoài, 500 người chơi/tuần, D7 ≥ 20% |
| **P1 · Launchpad** | Sprint 6–8 | 10 studio Silver+, **3 version bond hoàn thành**, escrow giải ngân đúng hạn |
| **P2 · Kinh tế** | Sprint 9–12 | 40k VPH/tuần, BotShare < 8%, RatingTrust ≥ 85% |

**Điều kiện dừng (kill criteria) — ghi trước, không thương lượng sau:**
nếu hết P1 mà **không có 3 bond nào hoàn thành milestone**, mô hình không hoạt động ⇒ pivot sang
revenue-share thuần (không có bond). Xem [ADR-0011](../08-adr/ADR-0011-legal-posture.md).

### HOW — Làm thế nào, và làm bằng gì?

**Cách tiếp cận: frontend-first + contract-first.**

```
P01 Yêu cầu  →  P02 UX (prototype click được)  →  P03 API + data model
                          ↓
                P04 Backend từng module
                          ↓
                P05 NFR / bảo mật  →  P06 Deploy
```

Mỗi phase có **cổng do con người ký** (HITL), không tự động pass.
Đây không phải quy trình đẹp trên giấy — nó được **thực thi bằng CI**: 9 bài kiểm tự động chặn
tài liệu lệch với code (`scripts/check_*.py`).

**Công nghệ (đã chọn có lý do, không theo trend):**

| Tầng | Chọn | Vì sao |
|---|---|---|
| Web | Next.js 14 | SEO cho discovery + preview per PR |
| API | NestJS + PostgreSQL 16 | Modular monolith đủ cho 12 sprint; tách sau khi cần |
| Telemetry | Valkey Streams + ClickHouse | 90% traffic là telemetry ⇒ tách khỏi API |
| On-chain | Anchor 0.32.x, 4 program | Tách theo vòng đời tiền (registry/curve/escrow/rewards) |
| Indexer | Rust | 1k+ tx/s, không GIL |

Chi tiết đầy đủ: [C4 model](../10-architecture/c4-model.md) · [Roadmap 12 sprint](../07-delivery/roadmap.md).

---

## 4. SWOT

### Strengths — Điểm mạnh

| # | Điểm mạnh | Bằng chứng / vì sao khó copy |
|---|---|---|
| S1 | **Version là đơn vị kinh tế** — không đối thủ nào làm cả 3 cùng lúc | [Bảng so sánh 6 mô hình](../01-requirements/competitive-reference.md#6-ba-đối-thủ-năm-2026--ai-có-version-ai-không) |
| S2 | **Play-gate nằm on-chain** — không bypass được qua RPC | Thiết kế program, [instructions B3](../05-contracts/instructions.md) |
| S3 | **Escrow + milestone + immutable 90 ngày** — cưỡng chế được lời hứa | [ADR-0007](../08-adr/ADR-0007-program-upgrade-policy.md) |
| S4 | **Tham số kinh tế đã mô phỏng** — không chọn bằng cảm tính | 9 kịch bản PASS, 1.000 kịch bản curve không arbitrage ([`sim/`](../../sim/RESULTS.md)) |
| S5 | **Chi phí hạ tầng thấp** — ~$1.230/tháng ở base | [deployment §8](../10-architecture/deployment.md) |
| S6 | **Quy trình đã kiểm chứng bằng CI** — tài liệu không lệch code | 9 fitness function, gate không tự ký |
| S7 | **Guest-first** — 70% người chơi không bị chặn ở bước nối ví | [ADR-0004](../08-adr/ADR-0004-guest-first.md) |

### Weaknesses — Điểm yếu

| # | Điểm yếu | Mức | Cách xử lý (thật, không né) |
|---|---|---|---|
| W1 | **Chưa có người dùng nào** — cold start hai chiều (cần game + cần người chơi) | **Cao** | Bắt đầu bằng 3 studio quan hệ sẵn; không mở launchpad trước khi có 500 người chơi/tuần |
| W2 | **Đội nhỏ, chưa từng vận hành hệ thống giữ tiền** | **Cao** | Audit ngoài bắt buộc; multisig 4/7; immutable sau 90 ngày; bug bounty |
| W3 | **Phụ thuộc pháp lý** — chưa có ý kiến luật sư về token tại VN | **Cao** | [ADR-0011](../08-adr/ADR-0011-legal-posture.md) đang `Proposed — blocking GA`; fallback = bỏ bond |
| W4 | **Không sở hữu game nào** ⇒ không có nội dung độc quyền | Trung bình | Đây là lựa chọn có chủ đích (trung lập). Bù bằng dữ liệu + phân phối |
| W5 | **Cần thanh khoản sau graduation** — bond mỏng thì giá sập | Trung bình | Lock LP 12 tháng; cảnh báo công khai; không hứa thanh khoản |
| W6 | **Chưa có thương hiệu** | Trung bình | Cần 2–3 case study studio thành công trước khi gọi vốn vòng sau |

### Opportunities — Cơ hội

| # | Cơ hội | Quy mô / tín hiệu |
|---|---|---|
| O1 | **Portal game vẫn tăng trưởng** — BSMNT đạt 6M ví, 140K DAU | Nhu cầu phân phối có thật |
| O2 | **Tài trợ cộng đồng có thật** — B3 nhận $21M để làm đúng việc này | Nhà đầu tư tin mô hình |
| O3 | **Virtuals bỏ trống phần version** — họ có cơ chế nhưng không công khai/không gắn vốn | Cửa sổ 12–24 tháng trước khi họ làm |
| O4 | **Studio ĐNA không có kênh** — Poki mời-mới-vào, không có kênh vốn | Thị trường bị bỏ trống, cạnh tranh thấp |
| O5 | **Dữ liệu version là tài sản** — "cái gì làm game tốt hơn" | Có thể bán analytics (P2), không chỉ ads |
| O6 | **Chi phí on-chain thấp** — Solana | Bond nhỏ ($500–5k) khả thi, mở cho cộng đồng nhỏ |

### Threats — Mối đe dọa

| # | Đe dọa | Xác suất | Cách chống |
|---|---|---|---|
| T1 | **Đối thủ lớn copy** (Poki, B3 thêm rating theo version) | **Cao** | Lợi thế không nằm ở feature mà ở **dữ liệu tích luỹ** + quan hệ studio. Đi trước 12 tháng |
| T2 | **Quy định VN siết token** | **Cao** | Fallback đã thiết kế: bỏ bond → revenue-share off-chain. Sản phẩm vẫn sống |
| T3 | **Bot tinh vi lách PoPW** | Cao | Nhiều tín hiệu độc lập + human sampling 0.5% + payout delay 7 ngày + clawback |
| T4 | **Vụ rug pull lớn làm mất niềm tin toàn ngành** | Trung bình | Escrow + milestone + không hứa lợi nhuận. Nhưng **không kiểm soát được** thị trường |
| T5 | **Studio tốt nhất bị Poki độc quyền** | Trung bình | Không bắt exclusive; cạnh tranh bằng dữ liệu + vốn theo version |
| T6 | **Không ai dùng bond** vì quá phức tạp | Trung bình | Onboard bằng "sponsor một version" thay vì "đầu tư"; copy đơn giản hoá |

### Ma trận chiến lược (TOWS)

| | **O** (cơ hội) | **T** (đe dọa) |
|---|---|---|
| **S** (mạnh) | **SO — tấn công:** dùng play-gate + escrow để chiếm khoảng trống version mà Virtuals bỏ trống (O3), nhắm studio ĐNA không có kênh (O4) | **ST — phòng thủ:** dữ liệu tích luỹ + quan hệ studio là hào chống copy (T1); fallback pháp lý đã có sẵn (T2) |
| **W** (yếu) | **WO — sửa điểm yếu bằng cơ hội:** dùng nhu cầu B3 đã chứng minh (O2) để có 3 studio đầu tiên; giải W1 (cold start) | **WT — tránh vùng chết:** **không** mở bond trước khi có 500 người chơi/tuần. Đây là điểm chết của Virtuals (85%) |

> **Đọc TOWS thế nào:** ô **WT** quan trọng nhất. Nó nói rằng **thứ tự** quan trọng hơn **tính năng**.
> Làm launchpad trước khi có người chơi = lặp lại sai lầm của Virtuals.

---

## 5. Vì sao điều này mới

### 5.1 Đối chiếu 6 mô hình

| | Có portal | Có vốn cộng đồng | Có version | Có proof-of-play |
|---|---|---|---|---|
| Poki | ✅ | ❌ | 🟡 (ẩn) | ❌ |
| arena.io | ✅ | ❌ | ✅ chỉ rating | 🟡 |
| pump.fun | ❌ | ✅ | ❌ | ❌ |
| Notcoin | ❌ | 🟡 | ❌ | 🟡 |
| FOMO | ❌ | ❌ | ❌ | ❌ |
| Virtuals | ❌ | ✅ | 🟡 nội bộ | ❌ |
| BSMNT / B3 | ✅ | ✅ theo game | ❌ | ❌ |
| **MetaPump** | **✅** | **✅ theo version** | **✅** | **✅** |

### 5.2 Điều mới cụ thể (không phải "chúng tôi tốt hơn")

**Mới #1 — Version Bond.** Lần đầu tiên, một đợt tài trợ cộng đồng gắn với **một bản cập nhật cụ thể**
có milestone, có escrow, và có hoàn tiền nếu fail. Không phải "fund the game", mà là "fund v1.5 với 3 mục tiêu".

**Mới #2 — Play-gate on-chain áp lên tài trợ.** Lần đầu tiên, quyền tham gia một đợt tài trợ bị ràng buộc
bởi **hành vi sử dụng thật** (giờ chơi), được kiểm bởi smart contract, không bởi giao diện.

**Mới #3 — Điểm version có trọng số proof-of-play + neo merkle.** Lần đầu tiên, điểm của một bản game
là **có thể kiểm chứng công khai** và **không mua được** bằng tiền (chỉ mua được bằng giờ chơi,
và mua bằng giờ chơi thì đắt hơn giá trị thu được).

**Mới #4 — Tăng trưởng gắn với cột mốc đo được.** Emission (thưởng mùa) chỉ mở khi version đạt
Traction Milestone (VPH, rating, retention). Không có thưởng cho việc "tồn tại".

### 5.3 Điều KHÔNG mới (thừa nhận rõ)

Chúng tôi đứng trên vai người khác, và nói rõ:

- Bonding curve: **không mới** — học từ pump.fun, chọn lại tham số bằng mô phỏng.
- SDK 5 hàm: **không mới** — tương thích Poki để giảm chi phí port cho studio.
- Merkle airdrop: **không mới** — kỹ thuật phổ biến.
- Guest-first: **không mới** — Notcoin đã chứng minh.

**Cái mới nằm ở việc ghép chúng lại quanh một đơn vị khác: version.** Ghép đúng là khó, không phải dễ.

---

## 6. Mô hình kinh doanh

### 6.1 Năm nguồn thu (thứ tự theo độ chắc chắn)

| # | Nguồn | Cách tính | Bắt đầu từ | Độ chắc chắn |
|---|---|---|---|---|
| 1 | **Chia sẻ doanh thu quảng cáo** | 70% studio / 30% nền tảng (100% nếu traffic tự mang) | P0 | **Cao** — mô hình Poki đã chứng minh |
| 2 | **Phí giao dịch Version Bond** | 1% mỗi lần mua/bán trên curve | P1 | Trung bình |
| 3 | **Phí dịch vụ studio** | Analytics nâng cao, slot nổi bật | P1 | Trung bình |
| 4 | **Phí graduation** | 2% khi bond tốt nghiệp sang pool | P1 | Trung bình |
| 5 | **Phí xác minh milestone** | Tính trên mỗi lần verify | P2 | Thấp |

**Không có nguồn thu nào từ:** người chơi thua lỗ, phí ẩn, bán dữ liệu cá nhân.

### 6.2 Kinh tế đơn vị (base scenario)

| Mục | Số |
|---|---|
| VPH/tuần (base) | 120.000 |
| Hạ tầng/tháng | ~$1.230 |
| **Chi phí / 1.000 VPH** | **~$0,65** |
| Doanh thu ads / 1.000 VPH | ~$2,40 (eCPM $3, 8 phút/session) |
| **Biên gộp** | **~73%** |

Ba kịch bản đầy đủ (pessimistic / base / optimistic): [`waf-review §5.1`](../06-nfr/waf-review.md).

### 6.3 Mô hình doanh thu nhìn 3 năm

```
Năm 1 ─── Ads + phí bond nhỏ          →  kiểm chứng mô hình, không tối ưu doanh thu
Năm 2 ─── Ads + bond + dịch vụ studio →  doanh thu thuê bao studio bắt đầu
Năm 3 ─── Ads + bond + analytics + marketplace item  →  đa dạng hoá
```

**Nguyên tắc:** không đánh đổi niềm tin lấy doanh thu ngắn hạn. Nếu một tính năng tăng doanh thu
nhưng làm tăng khả năng người chơi mất tiền, nó **không được làm** — bất kể số liệu đẹp.

---

## 7. Kinh tế đơn vị

### 7.1 Tham số Version Bond (đã khoá bằng mô phỏng)

| Tham số | Giá trị | Vì sao chọn |
|---|---|---|
| Curve | constant-product `x*y = k` | Đơn giản, đã kiểm chứng |
| Virtual SOL | 60 SOL | Đủ sâu để biến động nhỏ không phá giá |
| Supply trên curve | 600M / 1B | 60% cho cộng đồng — cao hơn pump.fun |
| Graduation | 76,11 SOL thật (~$11.416 @ $150) | Đạt được bởi cộng đồng nhỏ, không chỉ whale |
| Giá tăng trước graduation | **5,15×** | Đủ hấp dẫn, không tạo FOMO cực đoan |
| Phí giao dịch | 1% | Thấp hơn pump.fun |
| **Phí thoát sớm** | **4%** | **Đây là cơ chế chống bot quan trọng nhất** |
| Epoch / cap | 600s · 10% curve/ví 5% | Chặn bơm vốn làm méo giá |

### 7.2 Kiểm chứng: bot có lãi không?

| Kịch bản | Kết quả | Ý nghĩa |
|---|---|---|
| Bot mua rồi bán ngay (round-trip) | **−8,92%** | **Bot lỗ.** Đây là toàn bộ mục tiêu của phí thoát sớm |
| Người chơi mua và giữ đến graduation | **+383%** | Người kiên nhẫn + có niềm tin được thưởng |
| Người chơi 20% thời gian nhận | 5,0% pool | Thưởng theo đóng góp thật |
| Bán toàn bộ curve | Không thiếu collateral | Không có lỗ hổng kế toán |

Chi tiết 9 kịch bản S1–S9: [`sim/RESULTS.md`](../../sim/RESULTS.md).
Kiểm tra 1.000 kịch bản ngẫu nhiên: không arbitrage, giá đơn điệu, không vượt supply.

### 7.3 Phân bổ supply một Version Bond (khác pump.fun ở đâu)

| Phần | % | Ghi chú |
|---|---|---|
| Curve (cộng đồng) | 60% | Mua bán tự do |
| Player Reward Pool | 20% | Trả cho người chơi theo PoPW — **pump.fun không có** |
| Creator | 15% | **Vest theo giờ chơi thật**, không vest theo thời gian — **pump.fun không có** |
| LP | 5% | Lock 12 tháng |
| Team/đội nền tảng | **0%** | Nền tảng chỉ nhận phí, không nhận token |

> Dòng cuối là điểm đạo đức quan trọng: **nền tảng không có token của version nào**.
> Nếu có, nền tảng sẽ có động lực đẩy giá — và mọi thứ khác sẽ mất nghĩa.

---

## 8. Lộ trình & cột mốc

| Sprint | Nội dung | Cột mốc đo được |
|---|---|---|
| S0 | Cổng P01 + P02, prototype click được | Gate P01/P02 có người ký |
| S1–S2 | Nền tảng, registry, publish | Studio đầu tiên upload được game |
| S3–S4 | Play runtime, telemetry, PoPW v1 | Đo được VPH thật, chống spam cơ bản |
| S5 | Discovery, moderation, merkle | Rating neo on-chain mỗi giờ |
| **S6–S7** | **Curve program, escrow, indexer** | **3 bond trên devnet, escrow giải ngân** |
| S8 | Graduation, refund, season engine | 1 bond graduate thành công |
| S9 | Claim, payout, transparency | Người chơi nhận thưởng thật |
| S10 | Sybil v2, dispute, A/B | BotShare < 8% đo được |
| S11 | Hardening, load test, audit | 10 drill pass, audit không Critical |
| S12 | GA Phase 1 + buffer | 40k VPH/tuần |

**Đường găng:** P01 → P02 → P03 → S6 → Audit#1 → S8 → Audit#2 → GA.
Trễ ở S6 thì dời GA, **không** cắt test.

---

## 9. Rủi ro & cách tự khoá tay

### 9.1 Rủi ro lớn nhất không đến từ thị trường — nó đến từ chính chúng tôi

Rủi ro **R11** trong PRD là rủi ro **tự gây**: *nới điều kiện để tăng volume*.

Vì sao nó nguy hiểm: người đề xuất sẽ **đúng trong ngắn hạn**. Volume tăng thật, số liệu đẹp thật.
Hậu quả chỉ hiện ra 2–3 quý sau, khi người mua thua lỗ bỏ đi và không ai quay lại.

Virtuals là bằng chứng: họ chọn mở rộng thay vì siết, và có **85% agent chết**.

### 9.2 Cách chúng tôi làm cho việc "nới" trở nên khó

| Cơ chế | Tác dụng kinh doanh |
|---|---|
| Play-gate **on-chain**, không ở UI | Muốn nới phải sửa program đã deploy, không phải sửa config |
| Nâng cấp qua **Squads 4/7 + timelock 48h** | Cần 4/7 người ký; không thể sửa nhanh lúc 2h sáng |
| Program **immutable sau 90 ngày** | Sau 90 ngày, **không ai** nới được — kể cả founder |
| Tham số khoá bằng **file mô phỏng có test** | Đổi tham số phải pass 9 kịch bản, không đổi bằng cảm tính |

> **Câu để nhà đầu tư đánh giá chúng tôi:**
> *"Chúng tôi không hứa sẽ không bao giờ nới điều kiện. Chúng tôi làm cho việc đó không thể làm một mình,
> không thể làm nhanh, và sau 90 ngày là không thể làm nữa."*

### 9.3 Ba rủi ro phải có người nhận

| # | Rủi ro | Ai chịu | Điều kiện dừng |
|---|---|---|---|
| R11 | Nới play-gate | Founder + 4/7 multisig | Không có ngoại lệ "khẩn cấp" |
| R1 | Bond bị coi là chứng khoán | Legal | Không GA nếu chưa có ý kiến luật sư |
| R2 | Bot lách PoPW | Risk lead | BotShare > 8% ⇒ dừng mở bond mới |

### 9.4 Pháp lý: ràng buộc cứng, không phải lựa chọn

Nghị quyết 05/2025/NQ-CP về thí điểm thị trường tài sản mã hoá (hiệu lực 09/09/2025, thí điểm 5 năm):
tài sản mã hoá theo cơ chế này **chỉ được chào bán cho nhà đầu tư nước ngoài**, thông qua đơn vị
được Bộ Tài chính cấp phép (vốn điều lệ tối thiểu 10.000 tỷ đồng).

**Hệ quả với MetaPump:**
1. Giai đoạn 1: **không chào bán token cho nhà đầu tư Việt Nam**.
2. Version Bond chỉ hoạt động với người tham gia ngoài phạm vi điều chỉnh, hoặc trên devnet.
3. Fallback đã thiết kế: bỏ bond → **revenue-share off-chain** cho studio. Sản phẩm vẫn sống.

> Đây là lý do [ADR-0011](../08-adr/ADR-0011-legal-posture.md) đang `Proposed — blocking GA`.
> Chúng tôi **không** giả vờ rằng vấn đề này đã được giải.

---

## 10. Đội ngũ & nguồn lực

### 10.1 Cơ cấu cần có (11 người)

| Vai | Số lượng | Ghi chú |
|---|---|---|
| Product Owner | 1 | **Đang thiếu — Q-01 blocking gate P01** |
| Tech Lead / Architect | 1 | — |
| Backend (NestJS) | 2 | — |
| Frontend (Next.js) | 2 | — |
| On-chain (Rust/Anchor) | 1 | **Vị trí khó tuyển nhất** |
| Data/Risk (Python) | 1 | PoPW + sybil |
| Designer | 0,5 | P02 nặng, sau đó 0,5 |
| Trust/Moderation | 1 | Từ S5 |
| Compliance/Legal | 0,3 | Từ S0 |

### 10.2 Vốn cần (dùng để làm gì, không phải "để chạy")

| Hạng mục | Tỷ trọng | Vì sao |
|---|---|---|
| Nhân sự 12 sprint | ~70% | Chi phí chính; 290 điểm backlog |
| **Audit smart contract ×2** | ~12% | Bắt buộc trước mainnet; không thể cắt |
| Hạ tầng + RPC 12 tháng | ~8% | ~$1.230/tháng base |
| Legal opinion | ~5% | Chặn GA |
| Bug bounty + dự phòng | ~5% | Trả cho người tìm lỗi trước khi kẻ xấu tìm |

**Điều chúng tôi KHÔNG dùng vốn để:** mua người dùng, trả thưởng giả để tạo số liệu, mua thanh khoản.

### 10.3 Cái đã có sẵn (giảm rủi ro cho nhà đầu tư)

Toàn bộ tài liệu P01–P06 đã hoàn thành và **được CI kiểm chứng**:

| Artifact | Số lượng |
|---|---|
| Yêu cầu | 90 REQ, 80 story / 290 điểm, 79 kịch bản BDD |
| UX | 32 màn hình có spec, prototype click được 17 màn |
| API | OpenAPI 3.1, 99 operation, lint 0 error |
| Dữ liệu | 45 bảng, DDL parse 136 statement, ERD đầy đủ |
| On-chain | 4 program, 20 instruction, 10 account layout |
| Kiến trúc | C4 L1–L4, 6 sơ đồ động, deploy view |
| Quyết định | **18 ADR** có trạng thái + người ký |
| Kiểm chứng | 9 fitness function + 9 kịch bản kinh tế + 1.000 kịch bản curve |

Đây không phải slide. Đây là **repo có thể cho kỹ thuật đọc trong 1 ngày** để đánh giá.

---

## 11. Điều chúng tôi KHÔNG hứa

Phần này tồn tại vì một lý do: **các dự án khác không có nó**, và đó là dấu hiệu xấu.

| Không hứa | Vì sao nói rõ |
|---|---|
| ❌ Không hứa lợi nhuận, APY, "x100" | Bất hợp pháp ở nhiều nơi; và không ai biết trước |
| ❌ Không hứa token tăng giá | Token phản ánh sử dụng, không phải lời hứa |
| ❌ Không hứa tỷ lệ dự án chết < 50% | Đó là **mục tiêu**, chưa có dữ liệu. Ghi ở [§2.3](#23-kết-quả-kỳ-vọng) |
| ❌ Không hứa thanh khoản sau graduation | Bond mỏng thì giá sập — chúng tôi cảnh báo, không cam kết |
| ❌ Không hứa pháp lý đã rõ | [ADR-0011](../08-adr/ADR-0011-legal-posture.md) **đang chặn GA** |
| ❌ Không hứa không bao giờ nới điều kiện | Chúng tôi hứa làm cho việc nới **khó, cần 4/7 chữ ký, và bất khả thi sau 90 ngày** |
| ❌ Không hứa thắng đối thủ lớn | Poki có 10 năm; chúng tôi có 12 tháng đi trước ở một điểm cụ thể |

**Điều chúng tôi dám hứa:**

1. Mọi con số trong tài liệu này **kiểm lại được** — có nguồn, có ngày, có script.
2. Mọi tham số kinh tế **đã mô phỏng**, không chọn bằng cảm tính.
3. Mọi quyết định kiến trúc **có ADR** ghi lý do và phương án bị loại.
4. Nếu mô hình sai, chúng tôi **pivot công khai** theo kill criteria ở [§3 WHEN](#3-5w1h).

---

## 12. Phụ lục: bằng chứng

Mỗi tuyên bố trong white paper này có một artifact kiểm chứng được.

| Tuyên bố | Bằng chứng | Đường dẫn |
|---|---|---|
| Không ai làm version làm đơn vị | Bảng 6 mô hình | [`competitive-reference §6`](../01-requirements/competitive-reference.md#6-ba-đối-thủ-năm-2026--ai-có-version-ai-không) |
| Virtuals 85% chết | Nguồn công khai 2026 | cùng mục trên, §6.3 |
| Bot round-trip lỗ 8,92% | Mô phỏng S1 | [`sim/RESULTS.md`](../../sim/RESULTS.md) |
| Curve không arbitrage | 1.000 kịch bản | [`sim/differential_curve_test.py`](../../sim/differential_curve_test.py) |
| Chi phí $1.230/tháng | Bảng hạ tầng | [`deployment §8`](../10-architecture/deployment.md) |
| Kiến trúc đầy đủ | C4 L1–L4 | [`c4-model.md`](../10-architecture/c4-model.md) |
| Quy trình có kiểm soát | 9 fitness function | [`scripts/README.md`](../../scripts/README.md) |
| Pháp lý chưa xong | ADR blocking | [`ADR-0011`](../08-adr/ADR-0011-legal-posture.md) |
| Tham số kinh tế | 9 kịch bản PASS | [`tokenomics.md`](../05-contracts/tokenomics.md) |

### Đọc thêm theo thứ tự (10 phút)

1. [PRD §3 — bốn vòng lặp](../01-requirements/PRD-metapump.md) — cơ chế cốt lõi
2. [Chống bot & chống xả](../09-tokenomics/anti-abuse-design.md) — trả lời trực tiếp vấn đề sniper
3. [C4 model](../10-architecture/c4-model.md) — kiến trúc cho người kỹ thuật
4. [Gate sign-off](../gates/README.md) — cái gì cần con người ký

---

## Miễn trừ trách nhiệm

Tài liệu này là **tài liệu thông tin và thảo luận**, không phải lời chào bán chứng khoán, không phải
lời mời đầu tư, và không cấu thành tư vấn tài chính hay pháp lý.

- Không có token nào được chào bán trong tài liệu này.
- Không có cam kết lợi nhuận nào, ngụ ý hay tường minh.
- Mọi thông tin về đối thủ lấy từ nguồn công khai, ghi ngày kiểm, có thể thay đổi.
- Các tuyên bố về tương lai là **mục tiêu**, không phải dự báo.

Người đọc phải tự đánh giá và tham vấn chuyên gia tài chính, pháp lý trước bất kỳ quyết định nào.

---

*MetaPump White Paper v1.0 · 2026-11 · soạn theo AI-Agile-Framework*
*Repo nguồn: [github.com/lexuankhanh1612/MetaPump](https://github.com/lexuankhanh1612/MetaPump)*
