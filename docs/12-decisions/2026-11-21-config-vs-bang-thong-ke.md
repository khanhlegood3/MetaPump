# Quyết định cần chốt — cái gì là config, cái gì phải là bảng thống kê

**Ngày:** 2026-11-21 · **Trạng thái:** chờ PO quyết · **Người đề xuất:** AI
**Đối tượng:** anh/chị đã nêu hai yêu cầu — (1) quyết định nào sửa được về sau thì làm config; (2) "0,8%" phải kèm bảng thống kê loại game nên dưới / trên, và chỉ trên 0,8% mới được tăng 1 version, chọn bằng combo box lúc studio upload.

> Mọi con số dưới đây **chạy lại được** trên máy: `node scripts/build_diff_reference.mjs --sweep <gói>`. Không có số nào chép tay.

---

## 0. Trước hết: hai tệp anh/chị gửi không phải bản mới của tài liệu trong repo

| | Tệp gửi | Trong repo |
|---|---|---|
| White paper | `WHITEPAPER (4).md` — **bản investor v1.5**, 776 dòng, 56 heading | `whitepaper-vi.md` — v1.5 **bản kỹ thuật**, 1.391 dòng, 80 heading |
| Yellow paper | `YELLOWPAPER (4).md` — 592 dòng | `yellowpaper-formal-vi.md` 802 dòng + `yellowpaper-vi.md` 973 dòng |

Hai bản **cùng số phiên bản nhưng khác tài liệu** (bản gửi có 5W1H, SWOT, 4 vòng gọi vốn `$1M→$3M→$12M→$25M`; bản repo có bốn nguyên tử công nghệ, 90 REQ). Đây là hai tài liệu phục vụ hai người đọc khác nhau, **không phải** bản repo bị cũ.

Không có gì phải "hợp nhất" — nhưng **phải đặt tên khác nhau** nếu không sẽ mãi nhầm (xem Q6).

---

## 1. Phát hiện quan trọng nhất: "0,8%" trong tài liệu là BA tham số khác nhau

Anh/chị nói "0,8% thì phải có 1 bảng thống kê loại game nên dưới, trên 0,8% mới đạt tăng 1 version". Yêu cầu đó đúng hướng, nhưng **hiện tại không thể cài** vì `800 bps` đang được dùng cho ba thứ chẳng liên quan:

| # | Tham số | Nghĩa | Đơn vị | Đang ở đâu |
|---|---|---|---|---|
| A | `θ_diff` | Ngưỡng `BuildDiff` — bản nộp khác đủ nhiều để đáng một cột mốc | tỷ lệ thay đổi gói | YP §2.3, §12 |
| B | `β_max` | Ngưỡng cầu dao `BotShare` tối đa | tỷ lệ phiên nghi bot | YP §1, M1 |
| C | `b_exit` trần | Trần phí thoát sớm | phí | YP §5.1, `sim.Curve` |

Ba thứ này **trùng số 800 bps nhưng không liên quan gì nhau**. Nếu chỉ nói "0,8%" thì kỹ sư không biết đang nói cái nào, và một lần đổi cho cái này sẽ vô tình đổi cái kia nếu chúng nằm chung một hằng số.

**Đề xuất:** đặt tên riêng, không dùng số làm tên. `θ_diff` · `β_max` · `b_exit_cap`.

---

## 2. Đo thật: `θ_diff = 8%` không lọc được gì cả

Tôi cài đúng đặc tả YP §2.3 (FastCDC 4 KiB, Jaccard trọng số dung lượng, trọng số lớp `0.50/0.30/0.20`) và đo trên gói game thật của chính repo (`neon_drift-v1.0-poki.zip`, `game.js` 25.130 B):

| Byte thay đổi | δ (bps) | δ % | Phân loại theo luật hiện tại |
|---:|---:|---:|---|
| 0 | 0 | 0,00% | `IDENTICAL` — từ chối ✅ đúng |
| **1** | **1.403** | **14,03%** | **`CANDIDATE`** ⚠️ |
| 4 | 5.905 | 59,05% | `CANDIDATE` |
| 10 | 7.143 | 71,43% | `CANDIDATE` |
| 1.000 | 7.143 | 71,43% | `CANDIDATE` |

**Sửa một byte đã gấp 1,75× ngưỡng.** Nghĩa là mục tiêu "chặn tấn công một commit, một cột mốc" **không được thực hiện** bởi ngưỡng này.

Nguyên nhân: khi tỷ lệ thay đổi rất nhỏ, Jaccard trọng số dung lượng sụp xuống còn khoảng một khối, nên `δ ≈ (khối chứa chỗ sửa) / (tổng khối)` — với tệp 25 KB chỉ có ~7 khối, một khối đã là 1/7 ≈ 14%. Càng nhỏ gói, ngưỡng càng vô nghĩa.

### Và ngưỡng còn bị lách ngược chiều

| Studio làm gì | δ | Kết quả | Đúng ý đồ thiết kế? |
|---|---:|---|---|
| Sửa đúng 1 dòng lỗi trong `data` (màn chơi hết kẹt) | thấp | `HOTFIX` | ❌ chặn nhầm việc tốt |
| Thêm **một tệp `.png` rỗng 300 B** | 3.000 bps | `CANDIDATE` | ❌ cho qua việc vô nghĩa |
| Thêm tệp `.js` 600 B toàn chú thích | 167 bps | `HOTFIX` | ⚠️ được nửa |

Thêm một ảnh rỗng 300 byte đã mở được cột mốc. Đây là **kẽ hở cài đặt được ngay**, không phải rủi ro lý thuyết.

---

## 3. Vì sao bảng "loại game nên dưới 0,8%" không cứu được ngưỡng này

Anh/chị đề nghị bảng thống kê theo loại game. Ý đúng — nhưng nó chỉ có nghĩa nếu **cùng một ngưỡng sinh ra cùng một kết luận cho hai game khác nhau**. Hiện tại không:

- Game 25 KB: 1 byte đổi → 14%
- Game 10 MB: 1 byte đổi → ~0,04%

Nếu đặt ngưỡng **8% tuyệt đối** thì game nhỏ gần như luôn đạt, game lớn gần như không bao giờ đạt. Bảng theo loại game sẽ đo **kích thước gói**, không đo **chất lượng cập nhật**. Bảng đó sẽ là số liệu giả — đúng điều anh/chị đã cấm.

**Muốn có bảng theo loại game thì trước hết ngưỡng phải độc lập kích thước.**

---

## 4. Đề xuất: ngưỡng theo BỘI SỐ KHỐI, không theo tỷ lệ

Một khối FastCDC = 4 KiB = 4.096 B. Nếu ngưỡng tính bằng "phải đổi ít nhất N khối", nó **không phụ thuộc kích thước gói**:

| Bội số | Byte thay đổi | Trên gói 25 KB | Trên 1 MB | Trên 10 MB |
|---|---:|---:|---:|---:|
| 0,5× | 2.048 | 8,1% | 0,20% | 0,020% |
| **1×** | **4.096** | 16,3% | **0,41%** | 0,041% |
| **2×** | **8.192** | 32,6% | **0,82%** | 0,082% |
| 4× | 16.384 | 65,2% | 1,64% | 0,164% |

Với game HTML5 thật (1–10 MB), `2×` ≈ **0,08%–0,8%** — tình cờ đúng bậc anh/chị đang nghĩ tới, nhưng **bây giờ nó đúng cho mọi kích thước**.

---

## 5. Phân loại tham số: cái nào là config, cái nào phải khoá

Tiêu chí: **config = sửa được mà không phá tính chất đã chứng minh.** Nếu một tham số nằm trong định lý, biên an toàn, hoặc cam kết với nhà đầu tư ⇒ **không phải config**, phải là hằng số có ADR + multisig.

### 5.1 NÊN LÀ CONFIG — sửa thường xuyên, không phá gì

| Tham số | Hiện tại | Ai đổi | Vì sao an toàn |
|---|---|---|---|
| `MAX_BUY_LAMPORTS` | 10 SOL | PO | Chống fat-finger, không ảnh hưởng kinh tế |
| `epoch_seconds` `τ` | 600 | PO | Đổi nhịp, không đổi tổng ràng buộc |
| `cdc_chunk_bytes` | 4.096 | Tech Lead | Tham số thuật toán |
| ~~`diff_w_code/asset/data`~~ | ~~5000/3000/2000~~ | — | **Đã bỏ ở `yp-1.6`** — trọng số lớp tặng 30%/20% miễn phí (xem [ADR-0021](../08-adr/ADR-0021-builddiff-toan-cuc.md)) |
| Danh mục thể loại game | chưa có | PO | **Mới** — xem Q2 |
| Nhãn combo box khi upload | chưa có | PO | **Mới** — xem Q3 |
| Ngôn ngữ mặc định | vi | PO | — |

### 5.2 CONFIG CÓ BIÊN — sửa được nhưng trong khoảng đã chứng minh

| Tham số | Giá trị | Biên đã công bố | Vì sao có biên |
|---|---|---|---|
| `trade_fee_bps` | 100 (1%) | `[50, 200]` | Ngoài biên phá kinh tế đơn vị §7.1 |
| `early_exit_fee_bps` | 400 (4%) | `[0, 800]` | Trần `800` đã khoá bằng ADR + `sim.Curve.__post_init__` |
| `global_epoch_cap_bps` | 1000 (10%) | `[500, 2000]` | Chống bơm vốn |
| `wallet_epoch_cap_bps` | 500 (5%) | `[200, 1000]`, ≤ global | Chống một ví hút hết |
| `θ_diff` | 800 bps | `[500, 1500]` | **Đề nghị đổi đơn vị** — xem Q1 |
| `β_max` | 800 bps | `[500, 1500]` | Cầu dao gian lận |

### 5.3 KHÔNG ĐƯỢC LÀ CONFIG — nằm trong định lý hoặc cam kết

| Tham số | Vì sao khoá |
|---|---|
| `virtual_sol` = 60, `virtual_tokens` = 1,073e9 | Định hình `K`; đổi ⇒ mọi số trong whitepaper/YP sai |
| `curve_supply` = 60% | Đã so sánh 45/60/79,3% bằng mô phỏng; đổi cần ADR mới |
| `total_supply` = 10¹⁵ base units | Bất biến `I9` on-chain |
| Trần `b_exit ≤ 800 bps` | **Trần của biên**, không phải giá trị. Nới trần = phá tuyên bố "bot không có lãi" |
| `graduation_fee_bps` = 200 | Xuất hiện trong công thức escrow `60,1998 SOL` |
| `rating_trust_min` ≥ 0,85, `lcb` > 0,50, `κ` = 25 | Định lý 2/5 — đổi là đổi kết luận thống kê |
| `κ_k ∈ {HOTFIX, CANDIDATE}` và hệ quả kinh tế | Một vế của vị từ mở vốn |

---

## 6. Combo box khi upload: cần, nhưng khác chỗ anh/chị nghĩ

**Đồng ý** làm combo box. **Không đồng ý** đặt nó thành "chọn loại game để hệ thống so ngưỡng 0,8%".

Lý do: nếu studio **tự chọn thể loại**, họ chọn thể loại có ngưỡng thấp nhất. Đó là chọn tham số bằng lời khai — đúng thứ `BuildDiff` sinh ra để chống.

Đề xuất tách làm hai, mỗi cái một việc:

| Trường | Ai điền | Dùng để | Không dùng để |
|---|---|---|---|
| `genre` (combo, chọn 1) | Studio | Xếp game vào bảng, hiển thị, lọc, so `percentile_C` | **Không** quyết định ngưỡng `θ_diff` |
| `version_kind` (combo, chọn 1) | Studio khai, **hệ thống kiểm** | Studio nói "đây là hotfix" / "đây là bản mới" | Hệ thống **tự suy** từ `δ` và `genre`; lời khai sai thì từ chối |

`genre` sửa được (config). `θ_diff` thì **không** phụ thuộc `genre`.

---

## 7. Trả lời trực tiếp câu "trên 0,8% mới đạt tăng 1 version"

Đúng — nhưng phải nói rõ **0,8% là điều kiện CẦN, không phải ĐỦ**. Tài liệu hiện tại đã ghi đúng điều này (YP §2.3 dòng "Giới hạn phải nói rõ"), và nên giữ:

> `δ_k ≥ ngưỡng` **và** (từ `M2`) `N_sess ≥ 500` ∧ `d̄_act ≥ 180 s` ∧ `LCB₀.₉₅ > 0,50` ∧ `RatingTrust ≥ 0,85`.

Nếu chỉ dùng `δ` thì một bản refactor 80% mã nguồn mà người chơi không thấy khác gì vẫn qua cổng. Đo được: đó chính là ca "1 byte đổi → 14%".

---

## 8. Các câu cần anh/chị quyết

| # | Câu hỏi | Đề xuất của tôi | Nếu chọn khác thì mất gì |
|---|---|---|---|
| **Q1** | `θ_diff` đổi từ **tỷ lệ 8%** sang **bội số khối (2× = 8.192 B)**? | Đổi. Ngưỡng hiện tại không lọc được gì (1 byte → 14%) | Giữ 8% ⇒ phải chấp nhận game < 100 KB luôn đạt ngưỡng |
| **Q2** | Bảng thể loại game: lấy danh mục nào? | Khởi đầu 6 nhóm (xem §9), PO sửa được không cần deploy | — |
| **Q3** | Trường nào bắt buộc khi upload? | `genre` (bắt buộc) + `version_kind` (bắt buộc, hệ thống kiểm) | — |
| **Q4** | Ai được sửa `θ_diff`? | 4/7 multisig + timelock 48h (cùng luật ADR-0007) | Nếu để PO sửa một mình ⇒ phá cam kết "ngưỡng nằm trong code, oracle không nâng được" |
| **Q5** | Có công bố bảng **phân bố δ theo thể loại** không, hay chỉ công bố ngưỡng? | Công bố cả hai, nhưng phải **đo từ dữ liệu thật sau khi có ≥ 50 bản nộp**. Trước đó ghi "chưa có dữ liệu" | Công bố trước khi có dữ liệu = bịa số |
| **Q6** | Đặt tên hai tài liệu thế nào để khỏi nhầm? | `whitepaper-investor.md` (bản anh/chị gửi) + `whitepaper-technical.md` (bản repo) | Giữ nguyên ⇒ lần sau lại nhầm |
| **Q7** | Có đưa `b_exit` trần ra khỏi nhóm "800 bps" bằng cách đổi sang `bps` riêng tên không? | Có, đổi tên thành `b_exit_cap_bps` | — |

---

## 9. Danh mục thể loại đề xuất (Q2) — 6 nhóm khởi đầu

Chọn theo **cách người chơi tiêu thời gian**, vì `d̄_act ≥ 180 s` và `D_7` là thứ cổng đo:

| Nhóm | Ví dụ | Vì sao tách riêng |
|---|---|---|
| `hyper-casual` | one-tap, endless runner | Phiên 1–3 phút; `d̄_act ≥ 180 s` khó đạt tự nhiên |
| `puzzle` | match-3, sudoku | Phiên ngắn nhưng quay lại cao; `D_7` cao |
| `arcade-action` | shooter, platformer | Phiên 5–15 phút |
| `idle-incremental` | clicker, idle RPG | `d̄_act` cao giả tạo — dễ nhiễu `BotShare` |
| `multiplayer-arena` | PvP, co-op | `N_duel` mới có nghĩa |
| `simulation-strategy` | builder, tower defense | Phiên dài, `D_7` thấp tự nhiên |

Đây là **đề xuất để chọn**, không phải số liệu. Chưa có dữ liệu phân bố nào trong repo — và tôi sẽ không bịa.

---

## 10. Bảng thống kê "nên dưới / nên trên" — điều kiện để lập được

Anh/chị muốn bảng "thể loại nào nên dưới 0,8%". Bảng đó **chỉ lập được** khi có đủ ba thứ:

| Cần | Đang có? |
|---|---|
| Ngưỡng độc lập kích thước gói | ❌ (Q1) |
| Danh mục thể loại cố định | ❌ (Q2) |
| ≥ 50 bản nộp thật có `δ` đo được + thể loại | ❌ (chưa có studio nào) |

Nên lộ trình: chốt Q1+Q2 → ghi `δ` **thật** của mọi bản nộp (không chặn) → sau 50 bản nộp mới công bố bảng phân bố. Trước đó công bố bảng nào cũng là số bịa.

---

## 11. Tự kiểm

| Câu hỏi | Trả lời | Bằng chứng |
|---|---|---|
| Số trong tài liệu này lấy từ đâu? | Đo lại được | `node scripts/build_diff_reference.mjs --sweep <gói>` |
| Có bịa phân bố theo thể loại? | Không — ghi rõ "chưa có dữ liệu" | §9, §10 |
| Ba tham số "800 bps" có thật là ba? | Có | YP §1 (`β_max`), §2.3 (`θ_diff`), §5.1 (`b_exit`) |
| Đề xuất config có phá định lý nào? | Không — §5.3 loại riêng | `check_governance.py` 82/82 |
