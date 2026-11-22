# Game9K — YELLOW PAPER
## Đặc tả kỹ thuật: máy trạng thái Version Bond

| | |
|---|---|
| **Phiên bản đặc tả** | `yp-1.8` · 2026-11-21 |
| **Thay đổi 1.7 → 1.8** | **Chốt Q4–Q6 (danh mục thể loại, `θ_D7,C`, chính sách công bố).** Thêm §4.4a danh mục **6 nhóm** `genre_id` (chọn theo cách người chơi tiêu thời gian, vì `d̄_act`/`D_7` là thứ cổng đo), §4.4b `θ_D7,C` neo vào **top 25% của thể loại** chứ không phải trung vị (trung vị nghĩa là một nửa số game trượt), §4.4c chính sách công bố **ba bảng tách biệt**: benchmark ngành (có ngay), phân bố `Δ_k` (≥ 50 bản nộp, ẩn danh), `D_7` từng studio (**không bao giờ**). **Sửa lỗi `1.7`:** `GATE_TABLE` M2/M3/M4 còn sót `δ_k ≥ 800 bps` trong khi §2.3 đã đổi sang `Δ_k` — nay đồng bộ. Hai giá trị `θ_D7,C` (`idle-incremental`, `multiplayer-arena`) **không có nguồn công khai**, đánh dấu `source: assumed` |
| **Thay đổi 1.6 → 1.7** | **`BuildDiff` chuyển từ TỶ LỆ sang TUYỆT ĐỐI (PO chốt phương án A của ADR-0021 §5).** `δ_k` (Jaccard) → `Δ_k = |S_k Δ S_{k−1}|` (số khối đối xứng hiệu); `θ_diff = 800 bps` → `θ_abs = 8` khối. Lý do đo được: tỷ lệ có mẫu số là kích thước gói nên thêm sprite 50 KB qua ngưỡng ở gói 70 KB (`1.257 bps`) nhưng trượt ở gói 4,8 MB (`116 bps`); một game 5 MB cần đổi > 400 KB mới qua `8%`. Với `Δ_k`, cùng 50 KB cho **đúng 8 khối ở cả 4 game** (70 KB – 4,8 MB). Đo lại: `scripts/build_diff_granularity.mjs`. Xem [ADR-0021 §8](../08-adr/ADR-0021-builddiff-toan-cuc.md) |
| **Thay đổi 1.5 → 1.6** | **Sửa lỗi cấu trúc trong `BuildDiff` (PO đã chốt Q1+Q2).** Bỏ trọng số lớp `0.50/0.30/0.20` — nó khiến một lớp **rỗng** tặng `30%`/`20%` miễn phí, độc lập kích thước gói; thay bằng **Jaccard toàn cục**. Thêm vế thứ hai `content_files_added ≥ 1` (`content_files_min`) vào vị từ `CANDIDATE`, mã lỗi `E_NO_CONTENT_ADDED`, và trường `160..162` của `MilestoneAttestation` (tổng vẫn `162 B`, `expiry_ts` rút còn `6 B`). Đo trên 4 game HTML5 thật + 1 cặp phiên bản thật: [ADR-0021](../08-adr/ADR-0021-builddiff-toan-cuc.md). `θ_diff` **giữ nguyên** `800 bps` — chỉ cách tính đổi |
| **Thay đổi 1.0 → 1.1** | Thêm [§2.4](#25-quản-trị-nâng-cấp--đặc-tả-cơ-chế-immutable-sau-90-ngày) (quản trị nâng cấp) + I13; phát hiện mâu thuẫn `trade_fee_bps` (§2.4.7) |
| **Thay đổi 1.4 → 1.5** | **Ba quyết định PO đã chốt:** (1) thêm [chú giải tên hồ sơ `VGBC-4T`/`VBOND-LV`](#44-gate_table--cổng-nghiệm-thu-m1m4) — `VGBC-4T` = *Version-Gated Bonding Curve · 4 Tranches*, `VBOND-LV` = *Version Bond · Low Volatility*, ghi rõ phần nào là suy luận; (2) **phí graduation tính trên TỔNG `R_end`** cho cả hai hồ sơ (bỏ công thức thặng dư của hồ sơ A); (3) **khoá trần `b_exit ≤ 800 bps`** — `1,100 bps` của thiết kế gốc hồ sơ A **không cài được**, nên `−12,88%` là *cận lý thuyết*; số chạy được là `−12,71%` (đo, trần 800) và `−8,92%` (hồ sơ B). Trần được cưỡng chế trong `sim.Curve.__post_init__` |
| **Thay đổi 1.3 → 1.4** | **Kiểm toán số liệu:** sửa `S2` — `+383%` là phép đo trên trạng thái **không thể tới** (giả định curve vault còn 136,11 SOL trong khi vault = 0 sau graduation); số đúng là **+268%** (bán vào pool DEX) và `+401%` (đánh dấu). Siết công bố sai lệch DEX từ `< 5·10⁻¹¹` sang **công thức suy ra được** `gap = r·X_end/(S_LP·Y_end)` (`3,45×10⁻¹¹` cho hồ sơ B). Làm rõ CU `graduate` 140k vs 220k. Thêm [`scripts/check_paper_numerics.py`](../../scripts/check_paper_numerics.py) — 57 kiểm tra, **không import `sim`** |
| **Thay đổi 1.2 → 1.3** | **Đóng hai mục "chưa đặc tả":** thêm [§2.3 Build Diff](#23-build-diff--đo-thay-đổi-không-đo-cải-thiện) (FastCDC 4 KiB · trọng số `0.50/0.30/0.20` — **đã bỏ ở `1.6`** · `θ_diff = 800 bps` · `HOTFIX` vs `CANDIDATE`) và [§4.4 `GATE_TABLE`](#44-gate_table--cổng-nghiệm-thu-m1m4) (`N_sess ≥ 500` · `N_duel ≥ 50` · `LCB₀.₉₅ > 0.50` · `RatingTrust ≥ 0.85`). Nhập [`yellowpaper-formal-vi.md`](yellowpaper-formal-vi.md) (đặc tả hình thức đầy đủ) với bảng xuất xứ + 3 điểm lệch được ghi rõ. Thêm 6 mã lỗi và 8 tham số chuẩn tắc mới; `check_governance.py` từ 60 → 82 kiểm tra |
| **Thay đổi 1.1 → 1.2** | **Sửa lỗi do chính YP gây ra:** §6.1 ghi split `10/25/30/35` — bốn con số **không có nguồn**. Nay đúng nguồn chuẩn tắc: `M0 30% → M1 40% → M2 30%`, mảng 4 là tối đa. Thêm biên `early_exit_fee_bps ∈ [0,800]` vào §5.1 |
| **Trạng thái** | `Design — not deployed` · xem [§14](#14-những-gì-chưa-đặc-tả-và-chưa-có-code) |
| **Đối tượng đọc** | Kỹ sư on-chain, kiểm toán viên, người review hợp đồng |
| **Không dành cho** | Nhà đầu tư — đọc [`whitepaper-vi.md`](whitepaper-vi.md) thay thế |
| **Nguồn chuẩn tắc** | [`05-contracts/`](../05-contracts/) · [`sim/`](../../sim/) · [`08-adr/`](../08-adr/) |

> **Quan hệ với White Paper.** White Paper trả lời *"vì sao nên tin mô hình này"*.
> Yellow Paper trả lời *"chính xác thì máy tính làm gì"*. Khi hai tài liệu khác nhau,
> **Yellow Paper đúng** — và White Paper phải sửa. Một tuyên bố trong White Paper
> không tìm được định nghĩa hình thức ở đây là một tuyên bố **chưa có cơ sở kỹ thuật**.
>
> **Nguyên tắc của tài liệu này:** mỗi hằng số có một nguồn duy nhất, mỗi hàm có
> miền xác định và miền giá trị, mỗi bất biến có một phép kiểm. Không có câu nào
> dạng "nhìn chung là an toàn".

---

## Mục lục

1. [Ký hiệu và quy ước](#1-ký-hiệu-và-quy-ước)
2. [Mô hình trạng thái](#2-mô-hình-trạng-thái) — gồm [§2.3 Build Diff](#23-build-diff--đo-thay-đổi-không-đo-cải-thiện)
   và [§2.5 Quản trị nâng cấp](#25-quản-trị-nâng-cấp--đặc-tả-cơ-chế-immutable-sau-90-ngày)
3. [Đường cong giá — đặc tả toán học](#3-đường-cong-giá--đặc-tả-toán-học)
4. [Play gate và epoch caps](#4-play-gate-và-epoch-caps) — gồm [§4.4 `GATE_TABLE`](#44-gate_table--cổng-nghiệm-thu-m1m4)
5. [Phí thoát sớm và tier](#5-phí-thoát-sớm-và-tier)
6. [Escrow và milestone](#6-escrow-và-milestone)
7. [Registry và neo merkle](#7-registry-và-neo-merkle)
8. [Rewards — season và player pool](#8-rewards--season-và-player-pool)
9. [Bất biến](#9-bất-biến) — 13 bất biến
10. [Ranh giới tin cậy](#10-ranh-giới-tin-cậy)
11. [Mã lỗi](#11-mã-lỗi)
12. [Tham số chuẩn tắc](#12-tham-số-chuẩn-tắc)
13. [Đặc tả gói phần mềm (off-chain)](#13-đặc-tả-gói-phần-mềm-off-chain)
14. [Những gì chưa đặc tả và chưa có code](#14-những-gì-chưa-đặc-tả-và-chưa-có-code)

---

## 1. Ký hiệu và quy ước

### 1.1 Ký hiệu

| Ký hiệu | Nghĩa | Đơn vị |
|---|---|---|
| `V` | `virtual_sol` — SOL ảo khởi tạo của curve | lamports |
| `VT` | `virtual_tokens` — token ảo khởi tạo | base units (10⁻⁶) |
| `CS` | `curve_supply` — token bán trên curve | base units |
| `s` | `tokens_sold` — token đã bán | base units |
| `R(s)` | real SOL đã nhận khi bán được `s` token | lamports |
| `p(s)` | giá biên tại `s` | lamports / base unit |
| `G` | `graduation_real_sol` — ngưỡng tốt nghiệp | lamports |
| `f_trade` | `trade_fee_bps` = 100 (1%) | basis points |
| `f_exit` | `early_exit_fee_bps` = 400 (4%) | basis points |
| `κ_g`, `κ_w` | global / per-wallet epoch cap | bps của `CS` |
| `τ` | `epoch_seconds` = 600 | giây |
| `‖x‖` | giá trị tuyệt đối của `x` | — |
| `⊥` | giao dịch bị từ chối (trả `Err`, không đổi trạng thái) | — |

### 1.2 Quy ước

1. **Đơn vị tiền tệ.** Mọi số học SOL dùng **lamports** (`u64`), 1 SOL = 10⁹.
   Mọi số học token dùng **base units** (`u64`), 1 token = 10⁶, tổng cung = 10¹⁵.
2. **Basis points.** `bps` là phần vạn: `100 bps = 1%`. Mọi phép chia làm tròn **xuống**
   (`floor`) về phía vault, không bao giờ về phía người dùng.
3. **Trung gian `u128`.** Mọi tích có thể vượt `u64` **bắt buộc** tính bằng `u128`
   rồi mới hạ xuống. Kiểm: [`05-contracts/instructions.md`](../05-contracts/instructions.md).
4. **Thứ tự kiểm tra.** Validate chạy theo thứ tự đánh số trong đặc tả; **fail sớm**
   để tiết kiệm compute unit. Thứ tự này là một phần của hợp đồng — đổi thứ tự có thể
   đổi mã lỗi trả về.
5. **Không có trạng thái trung gian.** Mỗi instruction là nguyên tử: hoặc trạng thái
   đổi theo đúng đặc tả, hoặc `⊥` và không đổi gì.

---

## 2. Mô hình trạng thái

### 2.1 Bốn chương trình, một chuỗi

```
game9k_registry  ──  danh tính version + neo dữ liệu (không giữ tiền)
        │
        ▼  (version phải Live)
game9k_curve     ──  đường cong, play gate, epoch caps (giữ SOL)
        │
        ├──► game9k_escrow    ──  giữ vốn sau graduation, giải ngân theo milestone
        └──► game9k_rewards   ──  season claim + player pool claim
```

**Vì sao tách bốn, không phải một:** một lỗi ở module rewards **không được** có khả
năng rút tiền từ curve. Ranh giới program là ranh giới blast radius. Xem
[ADR-0002](../08-adr/ADR-0002-four-programs.md).

### 2.2 Account — lược đồ chuẩn tắc

Kích thước dưới đây là **tính toán**, không phải ước lượng; chúng quyết định rent.

| Account | Owner | Size (B) | Rent (SOL) |
|---|---|---|---|
| `VersionAccount` | registry | xem accounts.md | ~0.002 |
| `RatingRootAccount` | registry | 8+32+4+32+4+2+8+1 | ~0.001 |
| `PlayProofAccount` | registry | xem accounts.md | ~0.001 |
| **`LaunchAccount`** | curve | **~438** | **~0.0041** |
| `HolderAccount` | curve | **141** | ~0.0016 |
| `EpochRecordAccount` | curve | **72** | ~0.0011 |
| `EscrowAccount` | escrow | **165** | ~0.0018 |
| `MilestoneAccount` | escrow | **102** | ~0.0013 |
| `SeasonAccount` / `ClaimAccount` | rewards | xem accounts.md | ~0.001 |

> Rent do **protocol trả** cho launch và thu lại khi `close`, để studio không phải
> trả tiền trước khi có người chơi. Bảng đầy đủ:
> [`05-contracts/accounts.md §Bảng tổng hợp rent`](../05-contracts/accounts.md#bảng-tổng-hợp-rent).

### 2.3 Build Diff — đo *thay đổi*, không đo *cải thiện*

Bản nộp mới phải chứng minh nó khác bản trước **đủ nhiều để đáng một cột mốc**. Nếu
không có ngưỡng này, studio chỉ cần đổi màu một nút bấm là mở được vốn — tấn công
`"một commit, một cột mốc"`.

**Phân hoạch tệp.** Gói HTML5 (đã chuẩn hóa: bỏ timestamp ZIP, đường dẫn NFC,
sắp xếp theo byte UTF-8) chia thành ba lớp **chỉ để định nghĩa "tệp nội dung"**, không
để tính trọng số:

| Lớp | Đuôi tệp | Vai trò |
|---|---|---|
| `code` | `.js`, `.wasm` | mã thi hành |
| `asset` | `.png`, `.webp`, `.ktx2`, `.ogg`, `.glb` | **tệp nội dung** |
| `data` | `.json`, `.bin` | **tệp nội dung** |

**Chunking.** Toàn bộ tệp cắt thành khối theo **nội dung** (Rabin / FastCDC, kích
thước trung bình `4 KiB`) — không theo vị trí byte, để chèn một dòng ở đầu file
không làm lệch toàn bộ phần sau.

**Đại lượng đo — ĐỐI XỨNG HIỆU KHỐI, tuyệt đối** (`[1.7]`):

```
Δ_k = | S_k Δ S_{k−1} |      (số khối nội dung chỉ có ở một trong hai bản)
```

`θ_abs = 8` khối (tương đương `32 KiB` nội dung thực đổi).

> **Vì sao không còn tỷ lệ `δ`.** Hai phiên bản trước đều dùng **tỷ lệ**, và tỷ lệ
> có mẫu số là kích thước gói — nên **cùng một lượng công việc cho hai kết luận
> khác nhau tuỳ gói lớn hay nhỏ**:
>
> | Vấn đề | Đo được |
> |---|---|
> | `1.5` — trọng số lớp | lớp rỗng tặng `30%`/`20%` miễn phí; thêm `.png` rỗng 300 B ⇒ `3.000 bps` |
> | `1.6` — Jaccard toàn cục | thêm sprite 50 KB ⇒ `1.257 bps` ở gói 70 KB (qua) nhưng `116 bps` ở gói 4,8 MB (trượt) |
>
> `1.6` sửa được lỗi cấu trúc nhưng **vẫn phạt gói lớn**: một game 5 MB cần thay
> đổi **> 400 KB** mới qua ngưỡng `8%` — gần như không bao giờ. Đại lượng tuyệt đối
> khử mẫu số, nên nó chỉ phụ thuộc **nội dung đã đổi**, không phụ thuộc gói to hay nhỏ.
>
> **Đo trên 4 game HTML5 thật** (`70 KB` – `4,8 MB`) — số khối thay đổi:
>
> | Thay đổi | pacman 70 KB | asteroids 247 KB | devil 257 KB | slither 4,8 MB |
> |---|---:|---:|---:|---:|
> | sửa `1 byte` | 2 | 2 | 2 | 2 |
> | thêm feature `2 KB` | 1 | 1 | 1 | 1 |
> | thêm sprite `50 KB` | **8** | **8** | **8** | **8** |
> | thêm `300 KB` | 46 | 46 | 46 | 46 |
>
> **`50 KB` cho đúng `8` khối ở cả bốn gói, chênh lệch `70×` về kích thước.** Đó là
> tính chất mà tỷ lệ không có.
>
> Đo lại bằng: `node scripts/build_diff_granularity.mjs` (kết quả tất định).

**Ngưỡng và phân loại.** `CANDIDATE` cần **hai** vế:

```
CANDIDATE  ⟺  Δ_k ≥ θ_abs  ∧  content_files_added(k) ≥ 1
```

| Tham số | Giá trị | Nghĩa |
|---|---|---|
| `θ_abs` | **`8` khối** (`32 KiB`) | số khối nội dung thay đổi tối thiểu — **tuyệt đối** |
| `content_files_added` | `≥ 1` | số tệp **`.asset` hoặc `.data`** có ở `k` mà không có ở `k−1` |

| Trạng thái | Điều kiện | Hệ quả |
|---|---|---|
| `IDENTICAL` | `Δ_k = 0` | từ chối — `E_IDENTICAL_BUILD` |
| **`HOTFIX`** | `0 < Δ_k < θ_abs` **hoặc** `content_files_added = 0` | deploy được (sau quét CSP/malware), **cấm gọi `record_version_milestone`** |
| **`CANDIDATE`** | `Δ_k ≥ θ_abs` **và** `content_files_added ≥ 1` | vào phễu đo lường để mở cột mốc |

**Vì sao `θ_abs = 8` khối** — đo trên 4 game thật, kiểm cả hai chiều:

| Hành vi | Số khối | Với `θ_abs = 8` | Cần |
|---|---:|---|---|
| sửa `1` dòng lỗi | `2` | `HOTFIX` | ✅ chặn đúng |
| thêm `1` dòng chú thích | `2` | `HOTFIX` | ✅ chặn đúng |
| đổi màu `1` nút (CSS) | `2` | `HOTFIX` | ✅ chặn đúng |
| thêm feature `2 KB` | `1` | `HOTFIX` | ⚠️ chặn — xem dưới |
| thêm sprite `50 KB` | `8–9` | `CANDIDATE` | ✅ cho qua |

`2` khối là sàn tự nhiên: sửa một chỗ làm **một khối cũ mất, một khối mới sinh**,
nên mọi sửa cục bộ đều cho `2`. `θ_abs = 8` cách sàn đó `4×`.

> **Vì sao cần vế thứ hai `content_files_added`.** `Δ_k` đo **lượng**, không đo
> **loại**. Thêm một tệp `.js` 300 KB vẫn cho `Δ_k` rất cao nhưng không phải nội
> dung người chơi thấy. Vế hai đòi ít nhất một tệp `.asset`/`.data` mới. Hai vế
> trả lời hai câu khác nhau: *"đổi đủ nhiều chưa?"* và *"đổi cái gì?"*
>
> **`θ_abs` cố định `8`, không phải config** — nó là ranh giới chống lạm dụng, phải
> sửa qua đa chữ ký như `θ_diff` (`[1.6]`), không phải chỉnh nóng.
>
> **Giới hạn còn lại, phải nói rõ:**
> 1. Luật vẫn đo **lượng**. Một bản thêm đúng một tệp `.json` rác vẫn qua vế hai ⇒
>    cần `HITL` ở `M3`/`M4` mới chặn được. Cổng này chỉ trả lời *"có gì mới để đo"*.
> 2. **Thêm feature `2 KB` bị chặn** (1 khối). Đây là lựa chọn có chủ ý: một tính
>    năng mới thật thường kèm `.data`/`.asset`, còn bản chỉ sửa `.js` 2 KB thì đúng
>    là `HOTFIX` theo định nghĩa. Nếu PO muốn mở cho loại này, hạ `θ_abs` xuống `4`
>    — nhưng khi đó sửa `30 byte` rải rác (12–60 khối tuỳ mật độ) sẽ lọt.
> 3. Sửa **rải rác nhiều chỗ** cho nhiều khối hơn sửa **tập trung một chỗ** cùng
>    lượng byte (đo: `300 byte` rải rác ⇒ `12–227` khối; `300 byte` liền ⇒ `1`
>    khối). Cùng lượng công việc, khác kết quả. Đây là thuộc tính của CDC, không
>    sửa được ở tầng ngưỡng — `HITL` là lưới an toàn.

**Cưỡng chế trên chuỗi.** `record_version_milestone` đọc ba trường của
`MilestoneAttestation` và từ chối nếu vi phạm:

| Byte | Trường | Điều kiện |
|---|---|---|
| `150..152` | `build_diff_bps` | `≥ 800` — nếu không: `E_BUILD_DIFF_TOO_SMALL` |
| `160..162` | `content_files_added` | `≥ 1` — nếu không: `E_NO_CONTENT_ADDED` *(mới `1.6`)* |

Cả ba giá trị do oracle ghi, nhưng **ngưỡng và luật thì nằm trong code** — oracle
không nâng ngưỡng hay khai khống `content_files_added` được (nó phải khớp với
`h_k` và `h_{k−1}` mà chương trình tự băm lại).

**Phả hệ (ancestry guard).** `h_base,1 = 0³²`; với `k ≥ 2` buộc
`h_base,k = h_{k−1}` **và** `h_k ≠ h_{k−1}` (`E_ORPHAN_BASE` / `E_IDENTICAL_BUILD`).
Bản nộp phải chứng minh nó phát triển từ bản nào.

> **Giới hạn phải nói rõ — Build Diff là điều kiện *cần*, không *đủ*.**
> Nó đo **lượng thay đổi**, không đo **giá trị thay đổi**. Một bản refactor 80% mã
> nguồn mà người chơi không thấy khác gì sẽ đạt `δ_k` rất cao và **lọt** qua cổng này.
> Ngược lại một bản sửa đúng một dòng trong `data` làm màn chơi hết kẹt lại bị xếp
> `HOTFIX`. Vì vậy từ `M2` trở đi, `δ_k ≥ 0.08` chỉ là **một** vế của vị từ — vế còn
> lại là bằng chứng đo được trên người chơi thật (`§4.2`: `d̄_act`, `N_duel`,
> `LCB₀.₉₅ > 0.50`). Không có vế thứ hai thì Build Diff chỉ là thủ tục.

### 2.4 Máy trạng thái của một launch

```
                    register_launch
                          │
                          ▼
                    ┌───────────┐
                    │ Scheduled │
                    └─────┬─────┘
              open_launch │ (clock >= opens_at)
                          ▼
                    ┌───────────┐   buy / sell
                    │   Open    │◄─────────────┐
                    └─────┬─────┘              │
                          │ graduate           │
                          ▼                    │
                    ┌───────────┐              │
                    │ Graduated │──────────────┘ (không: đã đóng)
                    └───────────┘
```

`Scheduled → Open → Graduated` là **đơn điệu**: không có cạnh ngược. `graduate`
gọi lần hai trả `E_ALREADY_GRADUATED` và **không chuyển thêm tiền** (bất biến I12).

### 2.5 Quản trị nâng cấp — đặc tả cơ chế "immutable sau 90 ngày"

Đây là mục từng **thiếu** trong YP-1.0. White paper §2.2③ và PRD §R11 tuyên bố
program trở nên bất biến sau 90 ngày; YP-1.0 chỉ lặp lại tuyên bố đó mà không định
nghĩa **ai gọi, gọi cái gì, kiểm ra sao**. Mục này bù khoảng trống đó.

#### 2.4.1 Primitive: `BPFLoaderUpgradeablen`

Trên Solana, quyền nâng cấp **không phải** một field trong program — nó là
`upgrade_authority` của **ProgramData account** do loader sở hữu:

```
Program      <program_id>          → trỏ tới ProgramData
ProgramData  <pda(program_id)>     → { upgrade_authority: Option<Pubkey>, slot, ... }
```

Bất biến **I13:** `upgrade_authority == None` ⇔ không ai nâng cấp được, kể cả founder.
Đây là trạng thái **cuối**, không có đường quay lại (không có instruction nào set lại
authority khi đã là `None`).

#### 2.4.2 Ba chế độ, theo thời gian kể từ GA

| Chế độ | Cửa sổ | `upgrade_authority` | Ai nâng cấp được |
|---|---|---|---|
| **G0 — Bootstrap** | trước GA | single key (deploy key) | 1 người |
| **G1 — Multisig + timelock** | GA → GA+90 ngày | Squads v4 vault PDA (4/7) | 4/7 ký, sau 48h |
| **G2 — Immutable** | sau GA+90 ngày | **`None`** | **không ai** |

> **Điểm quan trọng về G0:** trong giai đoạn bootstrap *chưa có tiền của người khác*
> (devnet + test). Chuyển sang G1 là **điều kiện tiên quyết của GA**, không phải việc
> làm sau. Một launch thật khi authority còn là single key ⇒ vi phạm chính sách này.

#### 2.4.3 Chuyển G1 → G2: `SetAuthority`

```
Instruction: BPFLoaderUpgradeablen::SetAuthority
  account[0] = ProgramData PDA   (writable, owned by loader)
  account[1] = current upgrade_authority (signer — Squads vault PDA, ký qua CPI)
  account[2] = new authority = None
```

Đây là instruction **của loader, không phải của Game9K** — không có code riêng để
viết, và đó chính là lý do nó đáng tin: cam kết nằm ở tầng runtime của Solana,
không nằm ở lời hứa trong tài liệu.

#### 2.4.4 Điều kiện tiên quyết — kiểm tự động, không phải quy trình giấy

Chuyển G1 → G2 **chỉ được thực hiện** khi cả bốn điều kiện đúng:

| # | Điều kiện | Kiểm bằng |
|---|---|---|
| P1 | `now ≥ ga_at + 90 ngày` | on-chain: `Clock` |
| P2 | Không còn launch nào ở `status ∈ {Open, Graduated}` có `refund_deadline > now` | off-chain query, **và** đối chiếu số launch on-chain |
| P3 | Không còn milestone `Verified` chưa `paid` trong `game9k_escrow` | on-chain: quét `MilestoneAccount` |
| P4 | Hash của program on-chain khớp hash đã audit | `solana program dump` + SHA-256 vs báo cáo audit |

**P2 là điều kiện dễ vi phạm nhất.** Lý do tồn tại: nếu chuyển immutable khi còn
launch trong refund window, một bug trong `request_refund` sẽ **không sửa được** và
tiền của người mua bị kẹt vĩnh viễn.

> ⚠️ **Giới hạn đã biết của P2:** điều kiện này kiểm **off-chain**. Không có cách nào
> để loader Solana tự kiểm "không còn refund window nào đang mở" trước khi nhận
> `SetAuthority`. Nghĩa là P2 là **kỷ luật vận hành có kiểm chứng**, không phải
> ràng buộc toán học. Ai ký giao dịch `SetAuthority` có thể bỏ qua P2 — và không có
> gì trên chain chặn được. Đây là điểm yếu **thật** và phải nằm trong báo cáo kiểm toán.
> Giảm thiểu: (a) kịch bản DR D2 diễn tập đúng quy trình này trên devnet trước GA;
> (b) P2 được tính bằng script trong CI, in ra số launch còn mở; (c) SetAuthority
> là giao dịch **công khai** — bất kỳ ai cũng thấy trước khi/ngay khi nó xảy ra.

#### 2.4.5 Tham số: bất biến **theo từng launch**, không cần upgrade

Một điểm YP-1.0 chưa nói rõ, và nó làm giảm nhẹ áp lực lên §2.4.4:

`virtual_sol`, `curve_supply`, `trade_fee_bps`, epoch caps **không phải** tham số toàn
cục có thể sửa. Chúng được **ghi vào `LaunchAccount` lúc `register_launch`** và
immutable từ đó (`status != Scheduled` ⇒ không field kinh tế nào đổi được).

Hệ quả: đổi tham số cho launch **tương lai** cần upgrade program; nhưng launch **đã
mở** giữ nguyên luật của nó trong mọi trường hợp. Người mua không phải tin vào
"chúng tôi sẽ không đổi" — họ kiểm được trên account của chính launch đó.

Tham số **duy nhất** thay đổi được sau khi deploy là các hằng số áp cho launch mới,
và ngay cả khi đó cũng qua §2.4.2 G1 (4/7 + 48h) hoặc bị chặn hoàn toàn ở G2.

#### 2.4.6 Cái KHÔNG đổi được, kể cả khi còn ở G1

| Hạng mục | Vì sao không đổi được |
|---|---|
| `bond_mint` supply | Mint authority là PDA, đã revoke (I9) |
| Token của holder | `permanent_delegate` chỉ dùng cho refund (ADR-0006) |
| Tiền trong `curve_vault` / `escrow` | Không có đường rút ngoài 3 nhánh đã định |
| Launch đã mở | Params ghi trong `LaunchAccount` (§2.4.5) |

#### 2.4.7 Mâu thuẫn đã phát hiện: đổi `trade_fee_bps` không có instruction

Khi đặc tả §2.4, phép đối chiếu chéo phát hiện một mâu thuẫn **chưa được giải quyết**:

| Tài liệu | Nói gì |
|---|---|
| [`security.md §4`](../05-contracts/security.md) | "Đổi `trade_fee_bps` — Squads — 48h — **chỉ được giảm**" |
| [`PRD`](../01-requirements/PRD-game9k.md) §R11 | Nới tham số = phải upgrade qua Squads 4/7 + 48h |
| [`instructions.md`](../05-contracts/instructions.md) | **Không có** instruction nào tên `update_fee`, `set_fee`, `update_param` |

Danh mục instruction thực tế là **19 lệnh** cố định: A1–A3 (registry), B1–B6 (curve),
C1–C6 (escrow), D1–D4 (rewards). **Không lệnh nào sửa được phí của một launch đã mở.**

**Ba cách đọc, phải chọn một trước audit:**

| # | Cách đọc | Hệ quả |
|---|---|---|
| A | `security.md §4` **sai** — không có đường đổi phí; muốn đổi phải upgrade cả program | Đơn giản nhất, an toàn nhất. Sửa `security.md` |
| B | Có instruction **chưa được đặc tả** (thiếu trong `instructions.md`) | Phải viết đặc tả + test + audit lại; thêm bề mặt tấn công |
| C | Ý nói "phí của launch **mới**", không phải launch đang chạy | Khớp §2.4.5, nhưng câu chữ hiện tại gây hiểu sai |

> ### ✅ ĐÃ CHỌN: (A) — phí bất biến theo launch
>
> **PO chốt 2026-11-22.** Không có lý do kinh tế nào cần đổi phí của một launch đang
> chạy — launch đó đã cam kết 100 bps với người mua tại thời điểm `register_launch`.
> Thêm một instruction sửa phí chỉ tạo thêm bề mặt tấn công và thêm một thứ phải audit.
>
> | Hệ quả | Trạng thái |
> |---|---|
> | `security.md §4` ghi **"Không ai"** đổi được phí | ✅ đã sửa ở YP-1.1 |
> | Danh mục instruction vẫn **19 lệnh**, không thêm | ✅ |
> | Muốn đổi phí cho launch **tương lai** ⇒ upgrade cả program qua Squads 4/7 + 48h | ✅ khớp PRD §R11 |
> | `terms_hash` không bao giờ thay đổi sau `register_launch` | ✅ |
>
> **Mục này KHÔNG còn chặn kiểm toán.** Câu "chỉ được giảm" đã bị bỏ khỏi
> `security.md`; CI (`check_governance.py`) cưỡng chế: nếu ai thêm instruction đổi
> phí, `security.md` **và** YP phải được cập nhật đồng thời, nếu không CI đỏ.

---


## 3. Đường cong giá — đặc tả toán học

### 3.1 Định nghĩa

Đường cong là **constant-product với dự trữ ảo**:

```
K = V · VT                                          (hằng số bất biến)

Giá biên:      p(s) = V · VT / (VT − s)²
Real SOL nhận: R(s) = V · VT / (VT − s) − V
```

**Miền xác định:** `0 ≤ s ≤ CS = 600·10⁶` và `VT − s > 0`.
Vì `VT = 1.073·10⁹ > CS`, mẫu số **luôn dương** — không có điểm kỳ dị trong miền.

**Đạo hàm:** `p(s) = dR/ds`, đơn điệu tăng vì `p'(s) = 2V·VT/(VT−s)³ > 0`.
Nghĩa là **không có arbitrage nội tại** — kiểm bằng
[`sim/differential_curve_test.py`](../../sim/differential_curve_test.py) trên 1.000 kịch bản.

### 3.2 Giá trị tại các mốc — kiểm chứng được

| `s` (token) | `s / tổng cung` | `p(s)` (SOL/token) | `R(s)` (SOL) | FDV (SOL) |
|---|---|---|---|---|
| 0 | 0% | 5.591799·10⁻⁸ | 0 | 55.9 |
| 100·10⁶ | 10% | 6.800256·10⁻⁸ | 6.1665 | 68.0 |
| 300·10⁶ | 30% | 1.077437·10⁻⁷ | 23.2859 | 107.7 |
| **600·10⁶ (= `CS`)** | **60%** | **2.877589·10⁻⁷** | **76.1099** | **287.8** |

> ⚠️ **Cột thứ hai là % của TỔNG cung 10⁹, không phải % của `CS`.** `CS` = 600·10⁶ đã
> là 60% tổng cung, nên "60% trong bảng" = "100% của curve". Nhầm hai cách đánh số này
> là lỗi đã từng xảy ra khi soạn chính tài liệu này; [`check_yellowpaper_math.py`](../../scripts/check_yellowpaper_math.py)
> khoá cả hai cách đọc.

**Suy ra `G` — không phải tham số tự chọn:**

```
G = R(CS) = V · VT/(VT − CS) − V = 76.1099 SOL
```

`register_launch` **kiểm** `graduation_real_sol` khớp công thức này với **sai số 0**
(`E_GRADUATION_MISMATCH`). Lý do: nếu studio tự đặt `G`, họ có thể đặt thấp để
graduation xảy ra sớm với ít vốn — phá vỡ tính kinh tế.

### 3.3 Mua — `buy(amount_in, min_tokens_out)`

Cho `a = amount_in` (lamports, đã gồm phí):

```
a_net = floor(a · (10000 − f_trade) / 10000)          phí khấu trừ trước
fee   = a − a_net

s'    = s
out   = VT − s − (V + R(s) + a_net) · VT / (V + R(s))   ← giải từ K
```

> **Vì sao tính theo dạng này:** `out = (VT − s) · a_net / (V + R(s) + a_net)`,
> tương đương và ổn định số học hơn khi `a_net ≪ V + R(s)`. Bản trong
> [`instructions.md B3`](../05-contracts/instructions.md) viết dạng `K/(V+R+a)`;
> **hai dạng cho cùng kết quả** — chọn dạng tránh mất chính xác.

**Clamp khi vượt `CS`:** nếu `s + out > CS`, đặt `out = CS − s` và **trả lại SOL thừa**
cho người mua. Trả về `Filled { filled, refunded }` — đây **không phải lỗi**.

### 3.4 Bán — `sell(amount_tokens, min_sol_out)`

```
sol_gross = R(s) − R(s − amount_tokens)
fees      = f_trade + f_exit(holder)
net       = floor(sol_gross · (10000 − fees) / 10000)
```

**Điều kiện tiên quyết:** `sol_gross ≤ launch.real_sol` — nếu không, `⊥`
(`E_INSUFFICIENT_VAULT_LIQUIDITY`). Đây là bất biến I1 ở tầng kinh tế: **không thể
rút nhiều hơn đã nạp**.

### 3.5 Tốt nghiệp — `graduate()`

Điều kiện (một trong hai, cái nào tới trước):

```
s = CS    ∨    real_sol ≥ G
```

**Và** `now ≥ opens_at + 24h` (`E_TOO_EARLY_TO_GRADUATE`) — chặn griefing: nếu không,
một người có thể graduate ngay giây đầu để tạo pool rỗng.

Phân chia `proceeds = curve_vault.lamports − rent_exempt`:

| Đích | Công thức | Số tuyệt đối @ `G` |
|---|---|---|
| `graduation_fee` → treasury | `proceeds · 200 / 10000` | 1.5222 SOL |
| LP seed → pool | **`S_LP · Y_end / X_end`** | **14.3879 SOL** |
| **escrow** | `proceeds − fee − lp` | **60.1998 SOL** |

Kiểm: `1.5222 + 14.3879 + 60.1998 = 76.1099` ✅ = `G`.

> **Sửa ở YP-1.2 — công thức LP cũ làm rơi giá 74%.** Bản trước dùng
> `lp = (proceeds − fee) · 500 / 10000` = 3.7294 SOL. Cách đó **sai về mặt kinh tế**:
> 3.7294 SOL ghép với 50M token cho giá mở pool `7.4588e-08`, trong khi giá cuối curve
> là `2.8776e-07` — **thấp hơn 74,08%**. Người mua cuối cùng trên curve mất 3/4 giá trị
> ngay ở khối đầu tiên trên DEX, và tuyên bố "chuyển thanh khoản 0% chênh lệch" là sai.
>
> Công thức đúng là **ghép theo tỷ lệ dự trữ**, để `giá_pool = lp_sol / S_LP` bằng đúng
> `Y_end / X_end`:
>
> ```
> X_end = virtual_tokens − curve_supply        (= 473·10⁶)
> Y_end = virtual_sol + proceeds               (= 136.109937 SOL)
> lp_sol = floor(S_LP · Y_end / X_end)         (= 14.387943 SOL với S_LP = 50·10⁶)
> ```
>
> **Sai lệch đúng bằng bao nhiêu — suy ra được, không phải ước lượng.**
> Vì `lp_sol = ⌊S_LP·Y_end/X_end⌋`, đặt phần dư `r = S_LP·Y_end/X_end − lp_sol ∈ [0, 1)`:
>
> ```
> gap = 1 − lp_sol·X_end/(S_LP·Y_end) = r · X_end/(S_LP·Y_end) < X_end/(S_LP·Y_end)
> ```
>
> Với tham số mặc định: `X_end/(S_LP·Y_end) = 6,95 × 10⁻¹¹`, phần dư `r = 0,4968`
> ⇒ **gap = `3,45 × 10⁻¹¹`**, nhỏ hơn trần `6,95 × 10⁻¹¹` một nửa đúng như `r` cho biết.
> **Đổi lại escrow giảm 70.8584 → 60.1998 SOL (−15%)** — 14,39 SOL phải rời escrow để
> mua thanh khoản thật. Đây là đánh đổi đúng: studio nhận ít hơn, nhưng người mua không
> bị rơi giá 74% ngay khi tốt nghiệp.

`lp_sol` **luôn nhỏ hơn `proceeds`**: `lp_sol/proceeds = S_LP/X_end = 50/473 ≈ 18,9%`
với tham số mặc định. Vì `S_LP < X_end` luôn đúng, phép chia không bao giờ vượt
`proceeds` — escrow không thể âm.

---

## 4. Play gate và epoch caps

### 4.1 Play gate

**Định nghĩa.** Trong `play_gate_window_hours = 24` giờ đầu sau `opens_at`, lệnh `buy`
yêu cầu:

```
play_proof.verified_minutes_total ≥ play_gate_minutes = 10
```

Vắng account `play_proof` ⇒ coi như `0` phút ⇒ `E_PLAY_GATE_NOT_SATISFIED`.

**Cập nhật `PlayProofAccount`** chỉ qua `update_play_proof`, yêu cầu **hai** oracle ký:

```
verified_minutes_t+1 = max(verified_minutes_t, min(value_a, value_b))
```

Bốn ràng buộc chống lạm dụng (kể cả khi một oracle key bị lộ):

| Ràng buộc | Giá trị | Chặn điều gì |
|---|---|---|
| Rate limit | `slot − last_update_slot ≥ 150` | Cập nhật liên tục |
| Bước nhảy | `min(a,b) ≤ cũ + 240` | Nhảy vọt 10 giờ trong một lần |
| Độ tươi | `observed_at ∈ [now−300, now]` | Phát lại dữ liệu cũ |
| Đơn điệu | không cho giảm | Rút lại proof đã cấp |

### 4.2 Hai epoch cap — vì sao cần **cả hai**

```
global:     epoch_record.tokens_sold + out ≤ CS · κ_g / 10000      (κ_g = 1000 → 60M)
per-wallet: holder.epoch_bought    + out ≤ CS · κ_w / 10000      (κ_w = 500  → 30M)
```

**Chứng minh sự cần thiết:** giả sử chỉ có cap global.

- Cap global một mình chặn được *"bơm 10 phút làm méo giá"* nhưng **không** chặn
  *"một ví mua đúng 60M mỗi epoch, 10 epoch liền = 600M = toàn bộ curve"*.
- Cap per-wallet một mình chặn được *"một ví hút hết"* nhưng **không** chặn
  *"100 ví cùng mua 30M trong một epoch = 3 tỉ > curve"*.

Hai cap chặn hai lớp tấn công **khác nhau**, nên phải cùng tồn tại. Ràng buộc
`κ_w ≤ κ_g` được kiểm tại `register_launch` (`E_PARAM_OUT_OF_BOUNDS`).

### 4.3 Roll epoch

```
nếu now ≥ epoch_start_at + τ:
    epoch_index += 1
    epoch_start_at = now
    epoch_tokens_sold = 0        (EpochRecord mới, tạo lazy)
```

`EpochRecordAccount` tạo **lazy** ở lần mua đầu của epoch — không tốn rent cho
epoch không có ai mua.

### 4.4 `GATE_TABLE` — cổng nghiệm thu M1→M4

Bảng này là **dữ liệu**, không phải văn xuôi: nó được băm vào `terms_hash` và khoá bằng
kiểm thử CI ([`scripts/check_governance.py`](../../scripts/check_governance.py)). Studio
đọc được chính xác mình phải chứng minh gì. Nếu bảng này đổi, `terms_hash` đổi, và mọi
launch đã đăng ký **không** bị ảnh hưởng — chúng giữ bản đã ký lúc đăng ký.

> **Đọc kèm §6.1.** `payout_bps` ở đây là **tỷ lệ của escrow** (canon repo), không phải
> trần mở cung luỹ kế. YP hình thức dùng `C_m` luỹ kế trên tổng cung (`150M/330M/530M/700M`)
> cho hồ sơ `VGBC-4T`; hai cách viết khác nhau, **cùng một cơ chế**. Không trộn số.
>
> **Chú giải tên hồ sơ:** `VGBC-4T` = **V**ersion-**G**ated **B**onding **C**urve · **4 T**ranches
> (*"Chuẩn VGBC 4 Chặng"* — bốn chặng `150→330→530→700M`, curve `70%`, `Y₀ = 30 SOL`).
> `VBOND-LV` = **V**ersion **Bond** · **L**ow **V**olatility (*"Version Bond Đầm giá"* — một
> chặng `600M`, curve `60%`, `Y₀ = 60 SOL`). Định nghĩa đầy đủ + phần nào là suy luận:
> [`yellowpaper-formal-vi.md §5.1.0`](yellowpaper-formal-vi.md#510-chú-giải-tên--đọc-một-lần-dùng-suốt-tài-liệu).

| Mốc | Vị từ nghiệm thu `P_m(v_k, v_ref)` | `payout_bps` (canon) | Trần luỹ kế hồ sơ A (tham chiếu) |
|---|---|---|---|
| **`M0`** | version `Live` trên registry — không cần thêm bằng chứng | `3000` | — |
| **`M1`** *(playtest)* | `N_test ≥ 10` ∧ `crash_rate = 0` ∧ `CSP_clean` ∧ `BotShare ≤ 800 bps` | `4000` | `C_1 = 150M` |
| **`M2`** *(player fit + duel)* | `Δ_k ≥ θ_abs` ∧ `N_sess ≥ 500` ∧ `d̄_act ≥ 180 s` ∧ `Pr[d_act > 180s] ≥ 0.25` ∧ `N_duel ≥ 50` ∧ `LCB₀.₉₅ > 0.50` ∧ `RatingTrust ≥ 0.85` | `3000` | `C_2 = 330M` |
| **`M3`** *(web fit / global — tuỳ chọn)* | `Δ_k ≥ θ_abs` ∧ `score_CTR, score_Time, score_C2P ≥ 3/5` ∧ `percentile_C ≥ 0.60` ∧ `LCB₀.₉₅ > 0.50` ∧ `HITL_curator` | `0` (mặc định) | `C_3 = 530M` |
| **`M4`** *(global release — hồ sơ A)* | `Δ_k ≥ θ_abs` ∧ `D_7 ≥ θ_D7,C` ∧ `crash_rate < 0.005` ∧ `LCB₀.₉₅ > 0.50` ∧ `SDK_ads_verified` ∧ `HITL_release` | — | `C_4 = 700M` → `graduate` |

#### 4.4a Danh mục thể loại `C` — 6 nhóm (`yp-1.8`)

> Quyết định + phương án đã cân nhắc: [ADR-0022](../08-adr/ADR-0022-the-loai-cong-bang.md).

`percentile_C` và `θ_D7,C` cần một danh mục **đóng** thì mới chạy được. Danh mục dưới
đây chốt **6 nhóm**, chọn theo **cách người chơi tiêu thời gian** — vì `d̄_act ≥ 180 s`
và `D_7` là thứ cổng đo, không phải theo cách phân loại của store.

| `genre_id` | Nhóm | Ví dụ | Vì sao tách riêng |
|---|---|---|---|
| `hyper-casual` | one-tap, endless runner | phiên 1–3 phút; `d̄_act ≥ 180 s` khó đạt tự nhiên |
| `puzzle` | match-3, sudoku | phiên ngắn nhưng quay lại cao; `D_7` cao |
| `arcade-action` | shooter, platformer | phiên 5–15 phút |
| `idle-incremental` | clicker, idle RPG | `d̄_act` cao giả tạo — dễ nhiễu `BotShare` |
| `multiplayer-arena` | PvP, co-op | `N_duel` mới có nghĩa |
| `simulation-strategy` | builder, tower defense | phiên dài, `D_7` thấp tự nhiên |

**Cơ chế cưỡng chế — quan trọng hơn danh sách:**

| Luật | Giá trị | Chặn điều gì |
|---|---|---|
| `genre` **bắt buộc** khi upload | 1 trong 6, `not null` | Game không có thể loại ⇒ không có `percentile_C` |
| **Đổi `genre` bị khoá sau `M2`** | cần `HITL_curator` + ghi log | Chọn lại thể loại sau khi thấy mình trượt phân vị ("genre shopping") |
| `percentile_C` tính **trong cùng `genre`** | ≥ 200 game/genre mới đủ tin | Phân vị trên 5 game là số vô nghĩa |
| Thiếu mẫu ⇒ **suy giảm về toàn cục** | có cắm cờ `percentile_basis = global` | Bịa phân vị từ mẫu nhỏ |
| `genre` **không** ảnh hưởng `θ_abs` | — | ADR-0021 §8: ngưỡng thay đổi không phụ thuộc lời khai |

> **Vì sao 6 và không phải 30.** Danh mục càng nhiều nhóm thì mẫu mỗi nhóm càng mỏng,
> và `percentile_C` càng dễ thành nhiễu. `θ_D7,C` là **6 giá trị config**, không phải 24 —
> nó chỉ dùng ở `M4`, không dùng ở `M2`/`M3`. Nếu cần tách thêm, tách **sau** khi có dữ liệu.

#### 4.4b `θ_D7,C` — ngưỡng giữ chân theo thể loại (`yp-1.8`)

**Dữ liệu thật, có nguồn.** `D_7` = tỷ lệ người chơi còn hoạt động sau 7 ngày
(classic retention, không phải rolling). Số liệu công khai theo thể loại:

| Nguồn | Thể loại | `D_7` |
|---|---|---:|
| Mistplay 2023 (benchmark cross-genre) | action | `7,64%` |
| Mistplay 2023 | hyper-casual | `5,90%` |
| Mistplay 2023 | match | `13,98%` |
| Mistplay 2023 | puzzle | `12,18%` |
| Mistplay 2023 | RPG / casino | `9,85%` |
| Mistplay 2023 | shooting | `6,45%` |
| Mistplay 2023 | simulation | `8,71%` |
| Mistplay 2023 | strategy | `8,06%` |
| Mistplay 2023 | tabletop | `11,90%` |
| GameAnalytics 2026 (16.262 game) | **toàn bộ** | median **dưới `4%`**; top 25% `6–7%` |

> Hai nguồn **không mâu thuẫn**: GameAnalytics tính trên **mọi game sống**, Mistplay trên
> mẫu có theo dõi doanh thu. Chênh lệch `4%` vs `5,9–14%` phản ánh **chọn mẫu**, không
> phải sai số. Vì vậy `θ_D7,C` phải ghi rõ nó neo vào nguồn nào.

**Ngưỡng — neo vào phân vị, không neo vào số tuyệt đối của một nguồn.** Đặt `θ_D7,C`
bằng **trung vị của thể loại** là sai hướng: trung vị nghĩa là **một nửa số game trượt**.
Neo vào **top 25%** của thể loại:

| `genre_id` | `θ_D7,C` | Neo vào |
|---|---:|---|
| `hyper-casual` | `0.080` | Mistplay `5,90%` → nới lên top-25% band `8–12%` (dưới) |
| `puzzle` | `0.140` | Mistplay `12,18%` → làm tròn |
| `arcade-action` | `0.090` | Mistplay action `7,64%` / shooting `6,45%` → `8–9%` |
| `idle-incremental` | `0.120` | ⚠️ **KHÔNG CÓ NGUỒN** — xem dưới |
| `multiplayer-arena` | `0.100` | ⚠️ **KHÔNG CÓ NGUỒN** — xem dưới |
| `simulation-strategy` | `0.100` | Mistplay simulation `8,71%` / strategy `8,06%` → `10%` |

**Hai giá trị không có nguồn — nói thẳng, không giả vờ.** Không nguồn công khai nào
tách `idle-incremental` và `multiplayer-arena` riêng. Tôi đặt chúng bằng **suy luận
từ nhóm gần nhất** (`idle` ≈ puzzle vì vòng lặp quay lại ngắn; `arena` ≈ strategy vì
phiên dài). Đây là **giả thuyết, chưa có nguồn** — không phải số đo. Chúng được đánh
dấu `source: "assumed"` trong config để sau này thay bằng số thật mà không phải sửa luật.

**Vì sao đây là config, không phải hằng số trong code.** `θ_D7,C` là **6 giá trị**, có
thể sai, và sẽ sai khi có dữ liệu thật. Đưa vào config (`params.toml`) như §12, sửa
bằng đa chữ ký `4/7` + timelock `48h` (ADR-0007) — cùng luật với `θ_abs`.
`θ_abs` thì **không** phụ thuộc thể loại (ADR-0021 §8).

**Bất biến phải giữ:** `θ_D7,C` **không được thấp hơn** trung vị của thể loại đó, nếu
không `M4` mở cho game dưới trung bình. Kiểm bằng `check_governance.py`.

#### 4.4c Công bố phân bố theo thể loại — chính sách (`yp-1.8`)

Câu hỏi đặt ra là "có công bố bảng phân bố `Δ_k` và `D_7` theo thể loại không". Trả lời
phải tách làm **ba bảng khác nhau**, vì chúng có hậu quả pháp lý khác nhau:

| Bảng | Dữ liệu | Công bố? | Khi nào | Vì sao |
|---|---|---|---|---|
| **B1. Phân bố benchmark ngành** | Mistplay, GameAnalytics, Sensor Tower — **đã công khai** | ✅ **Có, ngay** | `yp-1.8` | Không phải dữ liệu của chúng ta; trích dẫn được |
| **B2. Phân bố `Δ_k` của bản nộp** | Số đo trên game của studio | ⚠️ **Chỉ tổng hợp, ≥ 50 bản nộp** | Sau 50 bản nộp | Dưới 50 thì một game nhận ra được chính nó |
| **B3. Phân bố `D_7` của studio** | Retention thật từng studio | ❌ **Không bao giờ công bố theo từng game** | — | Là dữ liệu kinh doanh của studio, không phải của chúng ta |

**Nguyên tắc: công bố số của mình, không công bố số của người khác.**
B2 chỉ công bố khi thoả **cả hai** điều kiện:

| Điều kiện | Giá trị | Chặn điều gì |
|---|---|---|
| Cỡ mẫu | `n ≥ 50` bản nộp | `n = 5` thì "phân vị" chỉ là danh sách 5 số |
| Ẩn danh | gộp theo `genre`, **≥ 5 game mỗi ô** | Một ô 1 game = công bố số của đúng game đó |
| Độ trễ | công bố theo **quý**, không theo tuần | Số theo tuần + biết lịch release ⇒ suy ra được |

Trước `n = 50`, YP ghi rõ **"chưa có dữ liệu"** — không suy diễn, không nội suy. Đây là
lý do câu trả lời cho Q6 là *"có, nhưng theo lịch và có điều kiện"*, không phải *"có ngay"*.

**B4 — số liệu vận hành (escrow, doanh thu): PO chốt CÓ công bố (`yp-1.8`).** Đây là
bảng khác B2/B3, và hình thức công bố quan trọng ngang nội dung:

| Ràng buộc | Giá trị | Chặn điều gì |
|---|---|---|
| Chỉ **tổng hợp toàn nền tảng** | — | Công bố escrow của một launch = công bố số của studio |
| Ẩn danh ô | `< 3 launch` ⇒ gộp "khác" | Ô 1 launch = lộ đúng launch đó |
| Độ trễ | theo **tháng**, không theo ngày | Số theo ngày + lịch release ⇒ suy ra được |
| Đối chiếu on-chain | mỗi số kèm `signature` hoặc câu query | Số không verify được là lời khai |

Kênh công bố: [`changelog/`](../../changelog/) — có bản tiếng Việt và tiếng Anh, CI kiểm
hai bản khớp nhau và **chặn số tiền không kèm bằng chứng**.

> **Chưa qua thẩm định pháp lý.** PO đã quyết *có* công bố, nhưng ba điểm vẫn cần luật
> sư Mỹ xem trước lần công bố đầu tiên (xem `changelog/` §6). Quyết định công bố **không**
> thay thế ý kiến pháp lý.

> **Điều này không chặn gì.** `percentile_C` vẫn chạy được với `n < 50` — nó tính phân vị
> **bên trong nền tảng** cho mục đích xét cổng. Chỉ **việc công bố** mới cần `n ≥ 50`.
> Xét cổng và công bố là hai việc khác nhau.

**Ba điều kiện chung, không thoả được bằng số liệu tự khai:**

1. **`δ_k ≥ 800 bps`** — Build Diff (§2.3), đo từ gói thật, do oracle ghi nhưng ngưỡng nằm trong code.
2. **`LCB₀.₉₅ > 0.50`** — cận dưới khoảng tin cậy 95% của phép so sánh mù Bradley–Terry
   (mục 7.2 của tài liệu này; công thức đầy đủ ở
   [`yellowpaper-formal-vi.md §4.1`](yellowpaper-formal-vi.md)). Điều kiện này **không**
   thoả được bằng cách tăng số trận: `50` trận với tỷ lệ thắng thật `52%` vẫn **trượt**
   cận dưới. Đó là chủ ý — "hơn một nửa một chút" không phải bằng chứng.
3. **`HITL_*`** — người thật ký. `M2+` không có đường nào mở khoá chỉ bằng dữ liệu.

**Chống gian lận ba lớp** cho dữ liệu dùng ở `M2+`:

| Lớp | Cơ chế | Chặn gì |
|---|---|---|
| 1 | Trọng số `ρ̃_u` theo độ tin cậy tài khoản | Tài khoản mới bơm phiếu |
| 2 | `RatingTrust ≥ 0.85`, nếu không **huỷ cả lô** | Mua phiếu hàng loạt |
| 3 | Neo Merkle RFC 6962 **hàng giờ** lên Solana | Sửa số liệu sau khi đã công bố |

---

## 5. Phí thoát sớm và tier

### 5.1 Hàm `f_exit` — đặc tả đầy đủ

```
f_exit(h, launch, now) =
    0        nếu  now > launch.first_buy_at + 259200  ∧  tier(h) ≥ 2
    400      nếu  now ≤ launch.first_buy_at + 259200
    400      nếu  tier(h) < 2
```

> **Chi tiết quan trọng, dễ đọc sai:** cửa sổ dùng `launch.first_buy_at` — thời điểm
> **đầu tiên ai đó mua bond này**, không phải `holder.first_buy_at` của từng ví.
> Một ví mua ở giây thứ 5 rồi bán ở giây thứ 100 trả 4%. Đây chính là hành vi
> snipe-and-dump cần chặn.

**Biên:** `early_exit_fee_bps ∈ [0, 800]`, tức **0% đến 8%** — không phải 12%.
Mức mặc định 400 bps (4%). Vượt biên ⇒ `E_PARAM_OUT_OF_BOUNDS` tại `register_launch`.

### 5.2 Tier

| Tier | `verified_minutes_total` | Hệ số thưởng | Miễn phí thoát sớm |
|---|---|---|---|
| T0 | 0 | 0.0 | ✗ |
| T1 | ≥ 60 | 0.5 | ✗ |
| T2 | ≥ 600 | 1.0 | **✓** |
| T3 | ≥ 3000 | 1.5 | ✓ |
| T4 | ≥ 10000 | 2.0 | ✓ |

Tier là hàm **tất định** của `verified_minutes_total` — cùng đầu vào, cùng đầu ra,
không phụ thuộc thời gian hay người gọi.

### 5.3 Kiểm chứng: bot có lãi không?

Đây là **mục tiêu thiết kế số 1**, nên nó có phép kiểm trong CI
([`sim/tokenomics_sim.py --check`](../../sim/tokenomics_sim.py)):

```
Bot:    mua 1 SOL ở giây đầu → 17.42M token (2,90% curve)
        bán ngay → 0.9302 gross, trừ 1% trade + 4% exit = 0.9108 net  → −8,92%
Player: mua 1 SOL ở giây đầu, GIỮ tới graduation
        bán vào pool DEX  → 3.680 SOL net                     → +268%
        đánh dấu theo giá tốt nghiệp (không bán được hết) → 5.012 SOL → +401%
```

Assertion: `net_bot < 0.95`. Nếu ai sửa tham số làm bot có lãi, **CI đỏ**.

> **Sửa ở YP-1.4 — `S2` từng đo trên một trạng thái không thể tới.** Bản trước ghi
> `+383%` (4.834 SOL) bằng `sol_out(tk, curve_supply)`. Công thức đó giả định curve
> vault còn `virtual_sol + proceeds` = **136,11 SOL** để trả. Nhưng ở trạng thái
> `Graduated`, **vault = 0 SOL**: proceeds đã chia cho pool (14,39), treasury (1,52)
> và escrow (60,20) — mà escrow **bị khoá theo milestone**, không phải nguồn thanh
> khoản cho người bán. Vậy `+383%` là con số **không ai rút ra được**.
>
> Con số đúng để công bố là **+268%** (bán thật vào pool DEX 50M token + 14,39 SOL).
> Con số **+401%** là *đánh dấu theo giá* — hợp lệ để mô tả "vị thế đáng bao nhiêu",
> nhưng phải nói rõ **không bán được hết ở giá đó** (bán 34,8% pool sẽ trượt giá).
> Whitepaper trước đây trộn hai loại đại lượng này — xem `S2` mới trong sim.

**Thêm một kiểm không kém quan trọng:** một ví mua 1 SOL liên tục chỉ tới **2,90%**
curve rồi chạm wallet cap 5% ở lần mua thứ hai — nghĩa là cap **có** hiệu lực ngay
trong epoch đầu, không chỉ trên lý thuyết.

---

## 6. Escrow và milestone

### 6.1 Milestone và tỷ lệ giải ngân

`sum(payout_bps) == 10000` là bất biến I5, kiểm tại `register_launch`.

**Cấu hình mặc định — ba milestone có vốn** (nguồn: PRD `REQ-M5-006` và
[`tokenomics.md §5`](../05-contracts/tokenomics.md)):

| Mã | Điều kiện verify | `payout_bps` | % |
|---|---|---|---|
| M0 | version `Live` trên registry | 3000 | 30% |
| M1 | traction milestone đo được | 4000 | 40% |
| M2 | retention đo được | 3000 | 30% |
| M3 | Global release — **tùy chọn**, mặc định `0` | 0 | 0% |
| | | **10000** | **100%** |

`register_launch` nhận `[MilestoneInit; 4]` — tức **tối đa bốn** milestone. Cấu
hình mặc định để phần tử thứ tư ở `payout_bps = 0`, nên vẫn thoả `sum == 10000`.
Một *Version Bond* tuỳ chỉnh có thể chia lại, miễn tổng bằng 10000 và M0 vẫn phải
là điều kiện hoàn tiền.

> **Sửa ở YP-1.2 — một lỗi do chính tài liệu này gây ra.** YP-1.0 ghi bốn mức
> `10% / 25% / 30% / 35%`. **Bốn con số đó không có nguồn nào trong repo** — chúng
> được viết ra khi soạn YP, không trích từ PRD hay `tokenomics.md`. Nguồn chuẩn tắc
> là `REQ-M5-006` (ba milestone: build live, traction, retention) và bảng ở
> `tokenomics.md §5` (30/40/30). Đây đúng là loại lỗi mà §1 của tài liệu này nói
> không được tồn tại, và nó chỉ lộ ra khi phải đối chiếu chéo để viết phần đầu
> white paper.

### 6.2 Giải ngân

```
amount = floor(escrow.total_lamports · payout_bps / 10000)
điều kiện: milestone.status = Verified  ∧  chưa paid
          ∧ released + amount + refunded ≤ total_lamports
```

`release_milestone` **permissionless crank** — ai cũng gọi được, tiền luôn về
`studio_payout` cố định. Không phụ thuộc server sống.

### 6.3 Hoàn tiền — `request_refund`

```
refund = holder.sol_invested · (1 − protocol_fee_bps/10000)
```

Điều kiện: `now ≤ refund_deadline` **và** `milestone_bitmap & 1 == 0` (M0 chưa verified).
Nếu M0 đã verified ⇒ `E_M0_VERIFIED_NO_REFUND`. Nghĩa là: **hoàn tiền chỉ xảy ra khi
studio chưa ship được gì.**

Token được **burn** bằng `permanent_delegate` (delegate = escrow PDA) — đây là lý do
duy nhất extension này tồn tại. Xem [ADR-0006](../08-adr/ADR-0006-token2022-extensions.md).

---

## 7. Registry và neo merkle

### 7.1 Danh tính version

```
PDA: ["version", game_id, semver]      game_id: [u8;16], semver: [u8;16]
bundle_hash: [u8;32]  ← SHA-256 của gói build, khác [0;32]
```

**Bất biến:** `register_version` tạo đúng **một** lần cho mỗi `(game_id, semver)`.
Seed của PDA đảm bảo điều này ở tầng runtime, không phụ thuộc kiểm tra phần mềm.

### 7.2 Neo rating — `anchor_rating_root`

Dữ liệu rating tính **off-chain** (cần query lịch sử lớn), neo **on-chain** bằng merkle root:

```
hour_index  = floor(clock.unix_timestamp / 3600)     ← không cho back-date
merkle_root ≠ [0;32]
score_bps   ≤ 500
rating_count ≥ version.rating_count                  ← đơn điệu
```

Ràng buộc `hour_index` khớp giờ hiện tại là thứ chặn việc phát lại root cũ để ghi đè
lịch sử. `rating_count` đơn điệu chặn việc xoá rating bằng cách nộp root "nhỏ hơn".

---

## 8. Rewards — season và player pool

### 8.1 Season claim

Merkle claim chuẩn, chống double-claim **ở tầng cấu trúc**:

```
PDA: ["claim", season, wallet]      ← init ⇒ lần hai fail vì account đã tồn tại
leaf = hash(wallet, amount)
```

Bất biến I7: không thể claim hai lần không phải vì kiểm tra phần mềm, mà vì
**không tồn tại** trạng thái để claim lần hai.

### 8.2 Player pool — công thức chia

```
reward(player, version, period) =
    pool_period
    × (player_verified_minutes / total_verified_minutes)
    × tier_multiplier(player)
    × min(1, 60 / player_minutes_cap_ratio)
```

**Mục đích của thừa số cuối:** nếu một người chiếm > 5% tổng phút verified của một
version trong một kỳ, phần vượt 5% bị giảm tuyến tính. Không ai farm 12 giờ/ngày
một game để lấy hết pool.

---

## 9. Bất biến

Mỗi bất biến **phải** có test chạy trong CI. Không có test ⇒ không tính là bất biến,
chỉ là mong muốn.

| # | Bất biến | Phép kiểm |
|---|---|---|
| I1 | `curve_vault.lamports ≥ launch.real_sol + rent_exempt` | property test mọi chuỗi buy/sell |
| I2 | `launch.tokens_sold ≤ curve_supply` | fuzz |
| I3 | `Σ holder.tokens = launch.tokens_sold` tại mọi thời điểm | invariant sau mỗi op |
| I4 | `escrow.released + escrow.refunded ≤ escrow.total_lamports` | fuzz |
| I5 | `Σ milestone.payout_bps = 10000` | init test |
| I6 | Không `request_refund` sau khi M0 verified | explicit test |
| I7 | Không double-claim | test claim 2 lần |
| I8 | `player_reward_vault` chỉ nhận từ exit fee; chi qua `player_reward_claim` | test không có đường rút khác |
| I9 | `bond_mint.supply = 10¹⁵` luôn đúng | kiểm mint authority là PDA, đã revoke |
| I10 | Mọi instruction chuyển tiền fail nếu `status` sai | state transition matrix |
| I11 | Không panic: mọi input biên trả `Err` | Trident fuzz ≥ 10k runs |
| I12 | `graduate` idempotent | gọi 2 lần → `E_ALREADY_GRADUATED` |
| I13 | Sau GA+90 ngày `upgrade_authority == None`, không set lại được | `solana program show` → Authority: none |

> **Đây là danh sách để review, không phải danh sách để tự hào.** Mười ba bất biến
> là ít so với một hệ giữ tiền. Danh sách này sẽ tăng; mỗi lần kiểm toán thêm một
> bất biến mới.

---

## 10. Ranh giới tin cậy

**Thiết kế có chủ đích: không đưa việc khó kiểm chứng lên chain.**

| Việc | Ở đâu | Vì sao không on-chain |
|---|---|---|
| PoPW score | Off-chain (Risk Engine) → 2 oracle ký | Không chạy ML trên chain; cần dữ liệu ngoài (ASN, device graph) |
| Traction milestone | Off-chain (ClickHouse) → verifier 4/7 ký | Cần query lịch sử lớn |
| Rating score | Off-chain → merkle root on-chain | Root đủ để chống sửa |
| **Epoch cap, play gate, exit fee, curve math** | **ON-CHAIN** | Đây là chỗ bypass sẽ lấy tiền người khác |
| Escrow giải ngân | On-chain, quyết định bởi verifier | Tiền thật, cần minh bạch |
| Payout creator | Off-chain ledger → on-chain USDC | On-chain chỉ settlement |

### 10.1 Đánh đổi được chấp nhận — nói rõ

Play gate **phụ thuộc** `PlayProofAccount` do oracle cập nhật. Nếu oracle key bị lộ,
kẻ tấn công mở được gate sớm cho ví bot. Giảm thiểu (không loại bỏ):

1. Oracle key là **hot key** với scope hẹp: chỉ tăng `verified_minutes`, tối đa
   +240 phút/ngày/ví, không set được tier > 2.
2. Rate limit on-chain: ≤ 1 update/ví/10 phút.
3. **Hai oracle độc lập**, dùng `min(o₁, o₂)` — một key lộ **không đủ**.
4. Alert nếu một ngày có > 5% số ví tăng tier đột biến.

> **Đây là điểm yếu thật của thiết kế, và nó phải nằm trong báo cáo kiểm toán.**
> Một Yellow Paper không nêu điểm yếu của chính nó là một tài liệu tiếp thị có
> định dạng kỹ thuật.

---

## 11. Mã lỗi

Mỗi mã lỗi là một phần của API — client dựa vào nó để hiển thị thông báo đúng.

| Nhóm | Mã | Nghĩa |
|---|---|---|
| **Curve** | `E_CURVE_NOT_OPEN` | `launch.status ≠ Open` |
| | `E_EPOCH_CAP_EXCEEDED` | vượt cap global trong epoch |
| | `E_WALLET_EPOCH_CAP_EXCEEDED` | vượt cap per-ví trong epoch |
| | `E_PLAY_GATE_NOT_SATISFIED` | chưa đủ `play_gate_minutes` |
| | `E_SLIPPAGE_EXCEEDED` | `out < min_tokens_out` |
| | `E_INSUFFICIENT_VAULT_LIQUIDITY` | bán vượt dự trữ |
| | `E_ALREADY_GRADUATED` | graduate lần hai |
| | `E_TOO_EARLY_TO_GRADUATE` | trước `opens_at + 24h` |
| | `E_GRADUATION_MISMATCH` | `G` không khớp công thức |
| **Param** | `E_PARAM_OUT_OF_BOUNDS` | tham số ngoài biên protocol |
| | `E_MILESTONE_SUM_INVALID` | `Σ payout_bps ≠ 10000` |
| **Escrow** | `E_M0_VERIFIED_NO_REFUND` | M0 đã verify, không được refund |
| | `E_REFUND_WINDOW_CLOSED` | quá `refund_deadline` |
| | `E_ESCROW_UNDERFLOW` | giải ngân vượt số dư |
| **Oracle** | `E_ORACLE_RATE_LIMITED` | < 150 slot từ lần trước |
| | `E_ORACLE_JUMP_TOO_LARGE` | > +240 phút |
| | `E_STALE_ORACLE_DATA` | `observed_at` ngoài cửa sổ |
| | `E_NON_MONOTONIC_PROOF` | định giảm `verified_minutes` |
| **Registry** | `E_STALE_OR_FUTURE_HOUR` | `hour_index` sai |
| | `E_IDENTICAL_BUILD` | `h_k = h_{k−1}` — nộp lại đúng gói cũ |
| | `E_NON_MONOTONIC_COUNT` | `rating_count` giảm |
| | `E_ORPHAN_BASE` | `h_base,k ≠ h_{k−1}` — không chứng minh được phả hệ |
| | `E_BUILD_DIFF_TOO_SMALL` | `build_diff_chunks < θ_abs` — chỉ là `HOTFIX`, không mở được cột mốc |
| | `E_NO_CONTENT_ADDED` | `content_files_added = 0` — `δ_k` đủ lớn nhưng không thêm tệp `.asset`/`.data` nào; vẫn là `HOTFIX` |
| | `E_DUEL_SAMPLE_SMALL` | `N_duel < 50` |
| | `E_LCB_NOT_SIGNIFICANT` | `LCB₀.₉₅ ≤ 0.50` |
| | `E_RATING_TRUST_LOW` | `RatingTrust < 0.85` — huỷ cả lô |
| **Rewards** | `E_CLAIM_WINDOW_CLOSED` | quá `claim_deadline` |
| | `E_INVALID_PROOF` | merkle proof sai |
| | `E_SEASON_EXHAUSTED` | vượt `total_allocation` |

---

## 12. Tham số chuẩn tắc

**Đây là nguồn duy nhất.** Mọi tài liệu khác trích từ bảng này; nếu lệch, bảng này đúng.

Bản máy đọc được của các tham số dưới đây nằm ở [`params.toml`](../../params.toml), mỗi
mục tự khai `source` (`measured` / `derived` / `assumed` / `canon`). Đồng bộ giữa hai
nơi do [`scripts/check_params_toml.py`](../../scripts/check_params_toml.py) khoá trong CI —
lệch là đỏ. Trường `source` là chỗ nói thẳng **con số nào chưa có nguồn**: hiện có
**2 ô `θ_D7,C`** là `assumed` (`idle-incremental`, `multiplayer-arena`), xem §4.4b.

| Tham số | Giá trị | Ràng buộc protocol | Kiểm bởi |
|---|---|---|---|
| `virtual_sol` `V` | 60 SOL | ∈ [30, 100] | `sim/` |
| `virtual_tokens` `VT` | 1.073·10⁹ | — | `sim/` |
| `curve_supply` `CS` | 600·10⁶ (60%) | ∈ [50%, 70%] tổng cung | `sim/` |
| `graduation_real_sol` `G` | 76.1099 SOL | **suy ra**, sai số 0 | `check_whitepaper_math.py` |
| `trade_fee_bps` | 100 (1%) | ∈ [50, 200] | — |
| `early_exit_fee_bps` | 400 (4%) | ∈ [0, 800] | `sim/` |
| `global_epoch_cap_bps` | 1000 (10%) | ∈ [500, 2000] | — |
| `wallet_epoch_cap_bps` | 500 (5%) | ∈ [200, 1000], ≤ global | — |
| `epoch_seconds` `τ` | 600 | — | — |
| `play_gate_minutes` | 10 | — | — |
| `play_gate_window_hours` | 24 | — | — |
| `early_exit_window_seconds` | 259200 (72h) | — | — |
| `MAX_BUY_LAMPORTS` | 10 SOL | chống fat-finger | — |
| `graduation_fee_bps` | 200 (2%) | — | `sim/` |
| `liquidity_bps` | 500 (5%) | — | `sim/` |
| `theta_abs_chunks` `θ_abs` | **8 khối** (`32 KiB`) | cố định `[1.7]` — sửa qua đa chữ ký | `check_governance.py` |
| `content_files_min` | 1 | `≥ 1`, cố định `[1.6]` | `check_governance.py` |
| `genre_id` | 6 nhóm | đóng; đổi sau `M2` cần HITL `[1.8]` | `check_governance.py` |
| `theta_D7_by_genre` | `0.080`–`0.140` | 6 giá trị; **2 giá trị `source: assumed`** `[1.8]` | `params.toml` |
| `percentile_C_min` | `0.60` | đã khoá `[1.6]`; tính trong `genre` | `check_governance.py` |
| `percentile_min_samples` | `200` | dưới ngưỡng ⇒ `percentile_basis = global` `[1.8]` | `params.toml` |
| `publish_min_submissions` | `50` | dưới ngưỡng ⇒ "chưa có dữ liệu" `[1.8]` | `check_governance.py` |
| `publish_min_per_cell` | `5` | ô < 5 game ⇒ gộp hoặc bỏ `[1.8]` | `check_governance.py` |
| `publish_operating_metrics` | `true` | **PO chốt `[1.8]`**: có công bố escrow/doanh thu | `check_changelog.py` |
| `operating_metrics_min_launches` | `3` | ô < 3 launch ⇒ gộp "khác" `[1.8]` | `params.toml` |
| `operating_metrics_cadence` | `monthly` | không theo ngày `[1.8]` | `params.toml` |
| `legal_review_status` | `pending` | chặn công bố lần đầu tới khi luật sư xem `[1.8]` | `check_changelog.py` |
| `cdc_chunk_bytes` | 4096 (4 KiB, FastCDC/Rabin) | — | — |
| `n_sess_min` (`M2`) | 500 | — | `check_governance.py` |
| `n_duel_min` | 50 | — | `check_governance.py` |
| `lcb_threshold` | 0.50 (một phía, `z = 1.959964`) | — | `check_governance.py` |
| `rating_trust_min` | 8500 bps (0.85) | — | `check_governance.py` |
| `bot_share_max` `β_max` | 800 bps (8%) | ∈ [500, 1500] | `sim/` |
| `bond_decimals` | 6 | — | — |
| `total_supply` | 10¹⁵ base units | — | I9 |

> **`diff_w_code/asset/data` đã bị bỏ ở `1.6`.** Trọng số lớp khiến một lớp rỗng
> tặng 30% / 20% miễn phí — xem §2.3.
>
> **`theta_diff_bps` (`800 bps`) đã bị bỏ ở `1.7`.** Tỷ lệ có mẫu số là kích thước
> gói nên phạt oan gói lớn — thay bằng `theta_abs_chunks` (`8` khối, tuyệt đối).

**Kiểm tự động:** [`scripts/check_whitepaper_math.py`](../../scripts/check_whitepaper_math.py)
tính lại `G`, `p(s)`, `R(s)` và các tỷ lệ phân chia từ bảng này. Đổi một ô mà không
đổi bảng dẫn xuất ⇒ **CI đỏ**.

---

## 13. Đặc tả gói phần mềm (off-chain)

Phần này thuộc **portal**, không on-chain, nhưng là hợp đồng với studio nên phải đặc tả.

### 13.1 Cấu trúc gói nộp

```
index.html        điểm vào; đường dẫn TƯƠNG ĐỐI
game.js           mã đã ghép thành IIFE tự chứa + cầu nối SDK
assets/           tài nguyên tĩnh
manifest.json     mô tả gói + sha256 + base_sha256
```

### 13.2 Bốn quy tắc, kiểm tự động

| # | Quy tắc | Ngoại lệ |
|---|---|---|
| 1 | Không đường dẫn tuyệt đối | — |
| 2 | Không tham chiếu ra ngoài gói | **đúng một**: `https://game-cdn.poki.com/scripts/v2/poki-sdk.js` |
| 3 | Đường dẫn viết thường toàn bộ | — |
| 4 | Không script inline trong `index.html` | — |

Ngoại lệ ở quy tắc 2 so khớp **chuỗi đầy đủ**: `…poki-sdk.js?v=2` và `…/evil` vẫn bị từ chối.
Chi tiết: [`docs/portal/README.md`](../portal/README.md).

### 13.3 Hàm so sánh phiên bản

```
norm(v)  = v.trim().lowercase().strip_prefix("v").split(".").map(to_int).unwrap_or(0)
compare(a,b) = sign of first differing element, thiếu phần tử ⇒ 0
```

Bản nộp bị từ chối nếu `compare(mới, hiện_tại) ≤ 0`:
`version_older` / `version_same`. Và `base_sha256` phải khớp gói đã bàn giao
(`base_mismatch`) — bản nộp phải **chứng minh** nó phát triển từ bản nào.

---

## 14. Những gì chưa đặc tả và chưa có code

Mục này là lý do tài liệu này trung thực. **Không có mục này thì đây là tài liệu quảng cáo.**

| Hạng mục | Trạng thái | Hệ quả |
|---|---|---|
| **Chương trình Anchor** | **Chưa viết code** | Toàn bộ §3–§8 là **đặc tả**, chưa có byte nào chạy trên devnet |
| Kiểm toán độc lập | Chưa thực hiện | Không được tuyên bố "an toàn" ở bất kỳ đâu |
| Verifier multisig (Squads 4/7) | Chưa lập | §6.2 và §8.1 chưa có người ký thật |
| LP / AMM | **Chưa quyết** | §3.5 giả định CPI tới CPMM có sẵn; tự viết AMM ⇒ +4 tuần +1 audit ([Q-03](../01-requirements/PRD-game9k.md)) |
| Oracle PoPW | Chưa chạy | §4.1 là thiết kế; chưa có key nào tồn tại |
| Legal (ADR-0011) | `Proposed — blocking GA` | Không GA trước khi có ý kiến luật sư |

> **Cách đọc trạng thái này:** đặc tả đầy đủ + chưa có code **không** phải dấu hiệu xấu
> — đó là thứ tự đúng của một hệ giữ tiền. Dấu hiệu xấu là **có code chạy trước khi
> có đặc tả**, hoặc **có đặc tả mà không ghi rõ nó chưa được hiện thực**.
>
> **Điều tài liệu này KHÔNG nói:** rằng thiết kế trên là đúng. Nó nói rằng thiết kế
> trên là **được định nghĩa đủ rõ để bị bắt lỗi**. Đó là điều kiện cần, không phải
> điều kiện đủ, để một hệ on-chain giữ được tiền của người khác.

---

## Phụ lục A — Bảng đối chiếu White Paper ↔ Yellow Paper

| Tuyên bố trong White Paper | Định nghĩa hình thức ở đây | Khớp? |
|---|---|---|
| "Bot mua-bán vòng tròn lỗ −8,92%" | §5.3, assertion `net_bot < 0.95` | ✅ |
| "Curve không arbitrage" | §3.1, `p'(s) > 0`, 1.000 kịch bản | ✅ |
| "Ngưỡng tốt nghiệp 76,11 SOL" | §3.2, suy ra từ `V`, `VT`, `CS` | ✅ |
| "Play gate on-chain, không ở UI" | §4.1, `buy` kiểm `play_proof` | ✅ |
| "Ragequit khi dev bỏ cuộc" | §6.3, `request_refund` + `E_M0_VERIFIED_NO_REFUND` | ✅ (điều kiện hẹp hơn WP mô tả) |
| "Rating neo merkle mỗi giờ" | §7.2, `anchor_rating_root` | ✅ |
| "Không ai nới được sau 90 ngày" | **§2.4** — `SetAuthority(None)` trên loader, 3 chế độ G0/G1/G2, P1–P4 | ✅ |
| "Nền tảng không giữ token của version nào" | §12 không có allocation team trong bond | ✅ |

> **Đã đóng ở YP-1.1.** Bản YP-1.0 để dòng này ⚠️ vì White Paper §2.2③ và PRD §R11
> tuyên bố program "immutable sau 90 ngày" nhưng đặc tả kỹ thuật chưa nói **ai gọi,
> gọi cái gì, kiểm ra sao**. Nay đã đặc tả đầy đủ ở [§2.4](#25-quản-trị-nâng-cấp--đặc-tả-cơ-chế-immutable-sau-90-ngày):
> `SetAuthority(None)` trên `BPFLoaderUpgradeablen`, ba chế độ G0/G1/G2, và bốn điều
> kiện tiên quyết P1–P4.
>
> **Phát hiện phụ, quan trọng hơn cả dòng ⚠️ ban đầu:** hai tài liệu — `security.md §4`
> và `PRD` — nói `trade_fee_bps` **đổi được** sau deploy ("Squads, 48h, chỉ được giảm").
> Nhưng **không tồn tại instruction nào** làm việc đó trong 19 instruction của
> [`instructions.md`](../05-contracts/instructions.md). Xem [§2.4.7](#247-mâu-thuẫn-đã-phát-hiện-đổi-trade_fee_bps-không-có-instruction).
> Đây là loại lỗi mà chỉ việc đối chiếu chéo tài liệu với danh mục instruction mới bắt được.

---

## Phụ lục B — Đọc thêm theo thứ tự

1. [`05-contracts/overview.md`](../05-contracts/overview.md) — sơ đồ 4 program, 15 phút
2. [`05-contracts/accounts.md`](../05-contracts/accounts.md) — lược đồ account đầy đủ
3. [`05-contracts/instructions.md`](../05-contracts/instructions.md) — 19 instruction
4. [`05-contracts/security.md`](../05-contracts/security.md) — 7 lỗ hổng kinh tế + cách chặn
5. [`sim/tokenomics_sim.py`](../../sim/tokenomics_sim.py) — mô phỏng, chạy lại được

---

**Miễn trừ.** Tài liệu này là **đặc tả thiết kế**, không phải bản cáo bạch, không
phải lời khuyên đầu tư, và **không phải bảo đảm rằng hệ thống đã được hiện thực
hoặc đã được kiểm toán**. Xem [§14](#14-những-gì-chưa-đặc-tả-và-chưa-có-code).
