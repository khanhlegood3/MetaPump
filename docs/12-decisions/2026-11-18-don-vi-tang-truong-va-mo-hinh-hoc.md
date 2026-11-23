# Đơn vị kinh tế là **phiên bản**, đơn vị tăng trưởng là **lượt chơi** — và mô hình nào đã chứng minh điều đó

**Ngày:** 2026-11-18
**Trạng thái:** ⚠️ **ba câu trả lời, một câu phải nói là chưa có** · **Liên quan:** [`ADR-0040`](../08-adr/ADR-0040-ban-truoc-theo-bac-va-tang-seniority.md) (đính chính ở §1) · [`competitive-reference`](../01-requirements/competitive-reference.md) · [`personas-jtbd`](../01-requirements/personas-jtbd.md) · [`ADR-0027`](../08-adr/ADR-0027-starter-kit-game-mau-dua-khung-long.md) · [`tokenomics`](../05-contracts/tokenomics.md) §8 · Q70–Q74 (§6)

> Ba câu hỏi trong một tin nhắn, và chúng **không** cùng loại:
> 1. "Mạnh ở testing hơn chơi game" — **đúng một nửa**, và nửa sai là nửa quan trọng.
> 2. "Học mô hình kinh doanh nào thay vì arena đấu mù" — **có câu trả lời**, và câu trả lời
>    **không phải một mô hình**.
> 3. "Chọn game G mấy cho khách hàng mục tiêu" — **câu hỏi này tôi không trả lời được**, và tôi
>    phải nói vì sao thay vì đoán.

---

## 0. Trả lời ngắn

| # | Câu hỏi | Trả lời |
|---|---|---|
| 1 | Mô hình mạnh ở testing hơn chơi game? | **Một nửa đúng.** Nó mạnh ở *biến hành vi chơi thành dữ liệu có giá*. Nhưng nó **vẫn cần** người chơi thật — và đấu mù **không phải** cơ chế chính; nó là phép đo **thứ hai**. Nửa sai: coi testing là **sản phẩm** thay vì **chi phí** |
| 2 | Học mô hình kinh doanh nào? | **Ba mô hình, mỗi cái dạy một thứ khác nhau, và không cái nào đủ một mình:** Steam (dữ liệu hành vi là sản phẩm) · Kickstarter (người trả tiền ≠ người dùng, và điều đó **được phép**) · Apple App Store review (đo cái người ta **làm**, không đo cái người ta **nói**) |
| 3 | Game G mấy? | 🔴 **Không trả lời được.** Lý do ở §5 — và nó là lý do **cấu trúc**, không phải thiếu dữ liệu |

---

## 1. Đính chính ADR-0040 trước — tôi đã bỏ sót một luật cấm

`docs/05-contracts/tokenomics.md` §8 **"Những gì KHÔNG làm (và vì sao)"** có dòng này:

> | **Presale trước khi có curve** | Chính là chỗ bot & VC xả lên retail; xoá bỏ ưu thế của người chơi thật |

ADR-0040 §2 nói *"bán trước gói chơi/vật phẩm là một kênh thu không phụ thuộc milestone"* và chỉ
nêu hai chỗ đụng (play-gate, refund). **Nó bỏ sót chỗ thứ ba, và chỗ này là luật đã ban hành, không
phải chỗ trống.**

Phân biệt cho đúng — và sự phân biệt này **quyết định** đề nghị đó sống hay chết:

| | Presale **bị cấm** (§8) | Bán trước **có thể** được |
|---|---|---|
| Bán gì | **Token / quyền kinh tế** của launch | **Vật phẩm tiêu dùng trong game** (skin, gói chơi, mùa) |
| Người mua nhận | Quyền trên dòng tiền / thặng dư của version | Một thứ **tiêu thụ được**, không sinh lời |
| Ai hưởng lợi khi xả | Bot mua rẻ bán lại cho retail | Không có thị trường thứ cấp ⇒ không xả được |
| Trạng thái | 🔴 **Cấm** | 🟡 **Chưa đặc tả**, cần Q-ADR40-c/d |

⇒ ADR-0040 §2 phải sửa: **không** được đọc là "presale được phép". Đúng ra là: *"bán trước **vật
phẩm tiêu dùng** là kênh thu có thể có; bán trước **quyền kinh tế** là thứ §8 đã cấm, và lý do cấm
vẫn đúng nguyên."* Đây là **Q70**.

> Bài học lặp lại: câu "đụng hai luật" của tôi là **chưa grep đủ**. Luật thứ ba nằm ở một mục có
> tiêu đề "những gì KHÔNG làm" — đúng chỗ dễ bỏ qua nhất.

---

## 2. "Mạnh ở testing hơn chơi game" — đúng một nửa, và nửa sai là nửa nguy hiểm

### 2.1. Nửa đúng

| Quan sát của bạn | Bằng chứng trong repo |
|---|---|
| Giá trị cốt lõi là **đo**, không phải **giải trí** | `yellowpaper-vi.md` §4.4 `GATE_TABLE`: `M1` cần `N_test ≥ 10 ∧ crash_rate = 0 ∧ CSP_clean`; `M2` cần `N_sess ≥ 500 ∧ d̄_act ≥ 180s ∧ N_duel ≥ 50 ∧ LCB₀.₉₅ > 0.50`. **Bốn trong bảy** điều kiện của `M2` là điều kiện **đo chất lượng**, không phải điều kiện **tăng trưởng** |
| Thứ được bán cho nhà đầu tư là **thông tin**, không phải game | Người mua trên curve nhận quyền trên một version **đã qua cổng đo**. Cổng đó là sản phẩm |
| Đấu mù chỉ là **một** phép đo | §4.4 dùng đấu mù cho `LCB₀.₉₅`, nhưng `Δ_k`, `N_sess`, `d̄_act`, `D_7`, `RatingTrust` đều **không** cần đấu mù |

Nên nói mạnh hơn bạn nói: **sản phẩm của Game9K không phải game, mà là một chứng nhận "version này
đã vượt cổng nào, bằng bao nhiêu mẫu"** — và chứng nhận đó chỉ có giá trị nếu có người chơi thật.

### 2.2. Nửa sai — và đây là chỗ mô hình có thể chết

> Nếu testing là **sản phẩm**, thì người ta sẽ **mua** testing mà không chơi. Và khi đó `N_sess`,
> `d̄_act`, `D_7` trở thành thứ **mua được** — đúng thứ toàn bộ cơ chế tồn tại để chặn.

Ba chốt chặn đã có trong repo, ghi lại để thấy mô hình **không** cho phép đi đường tắt:

| Chốt | Vị trí | Chặn gì |
|---|---|---|
| Điều kiện chấm điểm là **thời gian chơi xác minh** | `yellowpaper-formal-vi.md` §4.2: ≥ 600 s / 24h (`PoPW`) | Mua phiếu |
| Hai oracle ký `update_play_proof` | `yellowpaper-vi.md` §4.1 | Một oracle bị lộ cũng không tự tăng được `verified_minutes` |
| `BotShare ≤ 800 bps` ở `M1` | §4.4 | Thuê người chơi hộ |

Và `tokenomics.md` §8 đã cấm **staking APY** vì *"trả tiền cho việc giữ, không trả cho việc chơi"*
— cùng một nguyên tắc: **không có đường nào để trả tiền cho người không chơi.**

⇒ Câu đúng không phải *"mạnh ở testing hơn chơi"* mà là: **"mạnh ở chỗ biến việc chơi thành dữ
liệu kiểm chứng được"**. Khác nhau ở chỗ: vế thứ hai **bắt buộc** có người chơi thật; vế thứ nhất
thì không.

### 2.3. Và đấu mù **không phải** trung tâm — kiểm bằng chính repo

Bạn gọi mô hình là "arena đấu mù". Nhưng `yellowpaper-vi.md` §4 ghi rõ một giới hạn:

> **"Điều đấu mù KHÔNG giải quyết được:** nó so sánh **hai bản cụ thể**, nên không [trả lời được
> câu hỏi về thị trường]… Và nếu cả hai bản đều tệ, đấu mù vẫn chọn ra một bản 'thắng'."

⇒ Đấu mù là **so sánh nội bộ** giữa `v(n)` và `v(n−1)`. Nó **không** nói được "game này có đáng
đưa vào catalog không" — đó là việc của `Web Fit` (`M3`) và `percentile_C`. Nếu định vị sản phẩm
quanh đấu mù, bạn đang định vị quanh **công cụ so sánh phiên bản**, không phải quanh **công cụ
chọn game**.

---

## 3. Học mô hình nào — ba mô hình, và lý do **không** chọn một

Bạn đúng khi nói hai nhóm người dùng tách rời: *"nhiều game thủ không có nhu cầu đầu tư và nhiều
nhà đầu tư không có nhu cầu chơi game"*. Repo **đã có** cả hai persona:

- **P4 Trang** — *"Mình chỉ muốn chơi game vui. Đừng bắt mình tạo ví."* Kiến thức crypto: **không
  có, và không muốn có.**
- **P3 Khoa** — player-investor, chơi 2–3h/ngày **và** đọc chart.

Và có một persona **thiếu**: **nhà đầu tư không chơi**. Ma trận persona × module cho thấy `M5
Launchpad` phục vụ P1/P2/P3 — **P3 là player-investor**, không phải investor thuần.

> ⇒ Đây là **lỗ hổng thiết kế**, không phải sở thích. `personas-jtbd.md` mở đầu bằng luật: *"Mỗi
> persona phải xuất hiện trong ≥ 1 user story của backlog, nếu không ⇒ xoá persona."* Nhưng luật
> ngược lại **chưa có**: nếu một nhóm người trả tiền **không có persona**, thì thiết kế đang bỏ họ.

### 3.1. Ba mô hình, chọn theo **thứ họ dạy**, không theo độ nổi tiếng

| Mô hình | Học gì | Áp vào đâu trong repo | **Không** học gì |
|---|---|---|---|
| **Steam** | **Dữ liệu hành vi là sản phẩm**: review gắn với **giờ chơi thật**, hiển thị cho người mua; refund 2h chơi là **cửa sổ đo** chứ không phải chính sách tử tế | `PoPW` (≥ 600 s) và `M2` (`d̄_act ≥ 180 s`) **đã** là bản sao của ý này. Thiếu: **hiển thị giờ chơi bên cạnh mọi con số** (REQ-M5-008 chỉ yêu cầu phân bố holder) | Steam không có cơ chế **kinh tế** theo version; không có escrow; không có cổng |
| **Kickstarter** | **Người trả tiền ≠ người dùng, và điều đó hợp pháp** nếu thứ bán là **phần thưởng**, không phải **lợi nhuận**. Toàn bộ cấu trúc "tier phần thưởng + mốc giải ngân" là tiền lệ cho escrow milestone | Escrow `M0→M1→M2` **là** mô hình Kickstarter. Thiếu: Kickstarter **buộc** nói rõ **rủi ro không giao được hàng** ngay trên trang gọi vốn | Kickstarter **không** cho bán **cổ phần / lợi nhuận** — đúng ranh giới ADR-0011 đang hỏi |
| **Apple App Store review** | **Đo cái người ta LÀM, không đo cái người ta NÓI**: review bị giới hạn theo **đã mua/đã dùng**, và **một bản cập nhật reset ngưỡng đánh giá** | Đây chính là `PoPW` + reset theo `version_id` + `RatingTrust ≥ 0.85` | Apple **không công khai** phân phối điểm; Game9K công khai được bằng merkle — đó là điểm **khác**, không phải điểm **hơn** |

### 3.2. Mô hình **thứ tư** tôi đề nghị **không** học

| Mô hình | Vì sao không |
|---|---|
| **Pump.fun** (chỉ launch, không cổng) | `competitive-reference.md` §3 đã liệt kê 5 lỗi và cách thay. Nhưng nếu bỏ cổng để dễ launch hơn, Game9K thành **Pump.fun chậm hơn** — và mất đúng thứ duy nhất nó có |
| **Virtuals** (agent launch, gate lỏng) | `competitive-reference.md` §6.6 ghi số đo: **1.233 agent, 85% chết**. Đây là **phản ví dụ**, không phải mô hình để học. Và nó là lý do câu "nới play-gate để tăng volume" phải bị từ chối |
| **Poki** (chỉ ads, không IAP) | Bạn đã nêu đúng trong câu hỏi: đây là **game portal**. `competitive-reference.md` §1 đã ghi rõ 4 điểm **không copy**, trong đó có *"Chỉ ads, không IAP ⇒ ARPDAU thấp cho game có chiều sâu"* |

### 3.3. Trả lời trực tiếp câu hỏi: học ai?

> **Học Steam cách gắn dữ liệu với hành vi, Kickstarter cách tách người trả tiền khỏi người dùng
> một cách hợp pháp, và Apple cách đo hành vi thay vì lời khai.**
>
> Không mô hình nào trong ba cái đó **có** cơ chế version + escrow. Đó là phần của bạn. Nhưng cả ba
> đều đã giải xong bài toán **"làm sao để người không chơi vẫn trả tiền mà không lừa họ"** — và
> Game9K **chưa** giải.

---

## 4. Nhưng có một chỗ mô hình **không** đứng vững về doanh thu — và đây là phát hiện chính

### 4.1. Hai dòng tiền, hai nhóm người trả, và một dòng đang gánh tất cả

| Dòng tiền | Ai trả | Quy mô | Nhóm nào phục vụ |
|---|---|---|---|
| **Ads + IAP** (`PRD` §: *"kiếm tiền từ ads + IAP"*; IAP chia **Creator 85% / Game9K 15%**) | **Người chơi** (P4 Trang) | ARPDAU thấp — đúng như `competitive-reference` §1 đã ghi về Poki | P4 |
| **Trade fee 1% + graduation fee 2%** (`tokenomics.md` §5: một launch cho Game9K **~1,9 SOL ≈ $285**) | **Người mua token** (P3 Khoa) | **Đây là dòng đang gánh mô hình** | P3 |

Và `PRD` đặt ra một nguyên tắc đúng:

> *"Nguyên tắc: **không** lấy tiền từ phía người chơi để trả cho nhà đầu tư. Player reward pool đến
> từ ad/IAP revenue share + exit fee, **không** từ phát hành vô hạn `$MPUMP`."*

### 4.2. Hệ quả mà chưa ai ghi ra

**Doanh thu của Game9K đến từ người mua token. Nhưng toàn bộ cơ chế cổng chất lượng được thiết kế
để giảm số người mua token** — bằng cách bắt họ chơi 10 phút trước, chặn bot, chặn snipe, giới hạn
epoch cap 0,5% curve/10 phút.

> Đây **không** phải mâu thuẫn cần xoá. Nó là **đánh đổi có chủ ý**: ít người mua hơn, nhưng người
> mua là người thật. Nhưng nó có một hệ quả **định lượng chưa ai tính**: `tokenomics.md` §5 tính
> unit economics trên **một launch graduation đúng ngưỡng**, và margin gộp dương (~$285/launch).
> **Chưa có** phép tính nào cho: *"nếu play-gate lọc bỏ X% người mua tiềm năng thì bao nhiêu launch
> mới đủ sống?"*

⇒ Đây là **Q71**, và nó là câu quan trọng hơn câu "học mô hình nào".

### 4.3. Vì vậy câu trả lời cho "nhà đầu tư không chơi game" **không phải** một tính năng mới

Cách duy nhất để phục vụ nhà đầu tư **không chơi** mà **không** phá cổng là: để **người khác chơi
hộ họ** — nhưng người chơi hộ **không được** chuyển lợi thế mua. Nghĩa là:

| Cách | Trạng thái |
|---|---|
| Bán **quyền mua** (allocation) cho nhà đầu tư không chơi | 🔴 **Chính là presale** mà `tokenomics.md` §8 đã cấm |
| Bán **chỉ số chất lượng** (dữ liệu cổng) cho nhà đầu tư không chơi | 🟡 **Chưa có, và không đụng cổng** — đây là hướng trung thực duy nhất, xem Q72 |
| Cho nhà đầu tư **uỷ quyền chơi** (delegate play) | 🔴 Mở đường cho thuê người chơi ⇒ phá `BotShare` |

---

## 5. "Game G mấy" — tôi không trả lời được, và đây là lý do

### 5.1. Bốn nhóm G là phân loại **cấp phép**, không phải phân loại **khách hàng**

Trong repo, `G1`–`G4` là nhóm theo **Nghị định 147/2024/NĐ-CP, Điều 37** — xem
[`2026-11-22-dua-vit-tiktok-va-phan-loai-game.md`](2026-11-22-dua-vit-tiktok-va-phan-loai-game.md) §2:

| Nhóm | Tiêu chí (nguyên văn trong tài liệu đã dẫn) |
|---|---|
| **G1** | Nhóm cấp phép nặng nhất — có tương tác giữa nhiều người chơi ⇒ **Realtime đẩy game vào G1** |
| **G2** | *"chỉ có sự tương tác giữa người chơi với hệ thống máy chủ trò chơi của doanh nghiệp"* |
| **G3** | (không định nghĩa trong repo — xem §5.2) |
| **G4** | *"được tải về qua mạng, không có sự tương tác giữa người chơi với nhau và giữa người chơi với hệ thống máy chủ"* |

**G không nói gì về người chơi.** Nó nói về **nghĩa vụ pháp lý**. Hai game G2 có thể phục vụ hai
nhóm khách hàng hoàn toàn khác nhau. Nên câu "chọn G mấy cho khách hàng mục tiêu" **ghép hai hệ toạ
độ khác nhau** — và bảng phân loại đúng cho khách hàng mục tiêu đã có, tên khác: **`genre_id`**.

### 5.2. Tôi **không** viết ra định nghĩa G3, vì repo không có

`grep "Điều 37"` trong `docs/` ⇒ 4 tệp, và **không** tệp nào định nghĩa G3. Tài liệu
`dua-vit-tiktok` chỉ dẫn nguyên văn G2 và G4, vì hai nhóm đó là hai bên của câu hỏi đang xét.

> Theo `AGENTS.md` luật thứ tư: **không** được viết *"G3 là …"* khi chưa đọc nguyên văn. Tôi **chưa
> đọc** nguyên văn Điều 37. Nên tôi ghi khoảng trống, không lấp. Xem Q73.

### 5.3. Bảng chọn đúng — và nó **đã có trong repo**

`yellowpaper-vi.md` §4.4a chốt **6 nhóm `genre_id`**, *"chọn theo **cách người chơi tiêu thời gian**
— vì `d̄_act ≥ 180 s` và `D_7` là thứ cổng đo"*:

| `genre_id` | Vì sao tách riêng (nguyên văn) | Qua `M2` dễ/khó? |
|---|---|---|
| `hyper-casual` | *"phiên 1–3 phút; `d̄_act ≥ 180 s` khó đạt tự nhiên"* | 🔴 **Khó nhất** |
| `puzzle` | *"phiên ngắn nhưng quay lại cao; `D_7` cao"* | 🟡 Trung bình |
| `arcade-action` | *"phiên 5–15 phút"* | 🟢 Thuận |
| `idle-incremental` | *"`d̄_act` cao giả tạo — dễ nhiễu `BotShare`"* | 🔴 Khó vì **nhiễu**, không vì phiên ngắn |
| `multiplayer-arena` | *"`N_duel` mới có nghĩa"* | 🟡 Cần `N_duel ≥ 50`; **nhưng** đấu thật ⇒ nguy cơ **G1** |
| `simulation-strategy` | *"phiên dài, `D_7` thấp tự nhiên"* | 🟡 `d̄_act` thuận, `D_7` nghịch |

⇒ **Câu trả lời đúng cho câu 3 là một bảng hai chiều**, không phải một chữ G:

> `genre_id` quyết định **có qua được cổng `M2` không**; `G` quyết định **có được phép mở ở VN
> không**. Hai câu độc lập. Chọn `arcade-action` (thuận cổng nhất) **không** làm nó nhẹ hơn về cấp
> phép — và `ADR-0027` đã ghi: *"Tất định chỉ tránh **G1**, không tránh phần còn lại."*

### 5.4. Và **arcade-action** là nhóm dễ qua cổng nhất — nhưng có một cái bẫy

Bảng ở §5.3 nói `arcade-action` (phiên 5–15 phút) là dễ qua `M2` nhất. Nhưng nó **cũng** là nhóm
mà `competitive-reference.md` §5 chỉ ra mâu thuẫn: càng tối ưu quảng cáo (ván ngắn + nghỉ) thì
`d̄_act` càng thấp. Xem Q74.

---

## 6. Năm câu cần PO quyết

| Mã | Câu hỏi |
|---|---|
| **Q70** | Sửa ADR-0040 §2: **bán trước vật phẩm tiêu dùng** (được phép, chưa đặc tả) tách hẳn khỏi **presale quyền kinh tế** (bị `tokenomics.md` §8 cấm)? Tôi đề nghị **có** |
| **Q71** | Tính **số launch cần thiết để sống** khi play-gate lọc bỏ một phần người mua — có làm không? Đây là câu quan trọng hơn "học mô hình nào", và **chưa ai tính** |
| **Q72** | Có bán **chỉ số chất lượng cổng** (dữ liệu `N_sess`, `d̄_act`, `D_7`, `LCB`) cho nhà đầu tư **không chơi** không? Đây là hướng duy nhất phục vụ họ mà **không** đụng play-gate |
| **Q73** | Cho phép đọc nguyên văn **Điều 37 NĐ 147/2024** để điền định nghĩa `G3` vào repo? Hiện repo **thiếu**, và tôi **không** được viết ra khi chưa đọc |
| **Q74** | `arcade-action` là nhóm dễ qua `M2` nhất **nhưng** mâu thuẫn với tối ưu quảng cáo (§5.4). Chọn tối ưu **cổng** hay **doanh thu** cho catalog đầu tiên? |

---

## 7. Ranh giới trung thực

- **Không** nói mô hình "mạnh ở testing" là đúng. Nó **là** đúng ở tầng *dữ liệu*, **sai** ở tầng
  *sản phẩm*: bán testing mà không cần chơi là bán thứ cổng tồn tại để chặn.
- **Không** khẳng định Steam/Kickstarter/Apple "chứng minh" mô hình này sẽ thành công. Chúng chứng
  minh **một bài toán con** đã có lời giải: *người không chơi vẫn trả tiền, mà không bị lừa*.
- **Không** đưa ra một chữ `G` cho khách hàng mục tiêu. `G` là cấp phép, `genre_id` là khách hàng;
  trộn hai thứ là **khai sai nhóm** — và tài liệu `dua-vit-tiktok` §2.1 đã ghi rõ khai sai nhóm là
  **hành vi bị xử phạt**, không phải nhầm lẫn vô hại.
- **Không** có dữ liệu để nói nhóm nào "phù hợp khách hàng mục tiêu hơn". `percentile_C` cần
  **≥ 200 game/genre** mới đủ tin (§4.4a). Hôm nay: **0 game**.
