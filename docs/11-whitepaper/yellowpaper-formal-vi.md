# METAPUMP YELLOW PAPER

## Đặc tả Hình thức Giao thức Bệ phóng Vốn Đồng bộ theo Phiên bản Game
### *(A Formal Specification of Version-Synced Game Capital Formation, Proof-of-Play-Work & Self-Binding On-Chain Governance)*

| Thuộc tính Đặc tả | Chi tiết |
|---|---|
| **Định danh Giao thức** | `METAPUMP-YP-1.0` (`khanhlegood1/GameFun`) |
| **Phiên bản** | `v1.0 (bản gốc) → v1.3 trong repo` · nhập vào MetaPump ngày `2026-11-18` |
| **Ngày công bố** | Tháng 11 / 2026 |
| **Môi trường Thực thi Đích** | Solana SVM (Runtime `BPF/SBF`, Anchor `0.30–0.32`, SPL Token-2022, `Ed25519SigVerify`) + Open Web Sandbox |
| **Phân biệt với Whitepaper** | [`WHITEPAPER.md` (`v1.3`)](whitepaper-vi.md) trình bày *luận điểm chiến lược, thị trường, đối thủ và gọi vốn*; **Yellow Paper** này định nghĩa *hệ tiên đề, máy trạng thái, số học điểm cố định `u128`, cấu trúc mật mã, định lý bất biến và chứng minh an toàn kinh tế* đủ chính xác để hai nhóm kỹ sư hoặc kiểm toán viên độc lập cài đặt ra cùng một kết quả đến từng `lamport`. |
| **Bộ Kiểm chứng Thực thi** | [`scripts/check_yellowpaper_math.py`](../../scripts/check_yellowpaper_math.py) *(Python 3 chuẩn, 0 phụ thuộc ngoài — kiểm chứng tự động `S1–S9` + `10,000` phép toán ngẫu nhiên `u128`)* |
| **Tài liệu Kỹ thuật Liên kết** | [`04-solana-smart-contracts.md`](../05-contracts/instructions.md) · [`tokenomics.md`](../05-contracts/tokenomics.md) · [`openapi.yaml`](../03-api/openapi.yaml) · [`c4-model.md`](../10-architecture/c4-model.md) |

> ### Xuất xứ & phạm vi của tài liệu này
>
> Đây là bản **Yellow Paper hình thức đầy đủ** của giao thức MetaPump, viết độc lập với bộ tài liệu kỹ thuật
> trong repo. Nó **không thay thế** [`yellowpaper-vi.md`](yellowpaper-vi.md) — bản đó là đặc tả *đang được
> cài đặt*, đã canh khớp với `sim/tokenomics_sim.py` và `scripts/check_yellowpaper_math.py`.
>
> Trong đó có **hai hồ sơ tham số** phải đọc tách biệt, không được trộn số:
>
> | | **Hồ sơ A — `VGBC-4T`** | **Hồ sơ B — `VBOND-LV`** |
> |---|---|---|
> | Vai trò | tham chiếu lý thuyết | **mặc định đang cài đặt trong repo** |
> | `X_0` / `Y_0` | `965,000,000` / `30 SOL` | `1,073,000,000` / `60 SOL` |
> | Tỷ lệ bán trên curve | `70%` | `60%` |
> | `S_LP` | `150,000,000` (`15%`, khóa vĩnh viễn) | `50,000,000` (`5%`, khóa ≥ 12 tháng) |
> | `R_grad` | `79.245283 SOL` (`13.2606×`) | `76.109937 SOL` (`5.1461×`) |
> | `S_LP^sol` | `61.836953 SOL` | `14.387943 SOL` |
> | Thặng dư `ΔR` | `17.408330 SOL` | `61.721994 SOL` |
> | Phụ phí thoát sớm `<1h` | `1,100 bps` | `0 bps` (`≥ 7d` miễn) |
>
> **Ba điểm YP này lệch với canon trong repo** (ghi rõ theo quy ước ⚠️, không giấu):
>
> | # | YP nói | Repo đang cài | Trạng thái |
> |---|---|---|---|
> | ✅ 1 *(đã chốt)* | Phí graduation tính trên **thặng dư**: `escrow = 98% × (R_end − S_LP^sol)` | Tính trên **tổng proceeds**: `fee = 2% × R_end`, `escrow = R_end − fee − lp_sol` | **Đã thống nhất: dùng công thức trên TỔNG PROCEEDS cho cả hai hồ sơ.** Lý do: 2% là phí dịch vụ trên khối lượng huy động, không phụ thuộc bao nhiêu bị LP chiếm. Công thức thặng dư phạt nền tảng vì chọn LP lớn — nghịch với mục tiêu thanh khoản sâu (hồ sơ A: LP 79% ⇒ nền tảng chỉ thu `0.348`/`79.245` = `0.44%`, thay vì `2%`). Chênh lệch khi đổi: hồ sơ A `+1.237 SOL` cho treasury, hồ sơ B `+0.288 SOL`. Đã tính lại toàn bộ bảng §6.1. |
> | ✅ 2 *(đã chốt)* | Hồ sơ A thiết kế gốc dùng `b_exit = 11%` cho `<1h` ⇒ `PnL_RT = −12.88%` | Trần cứng **`b_exit ≤ 800 bps`** | **Đã thống nhất: giữ trần `800 bps`, KHÔNG nâng lên `1,100`.** `−12,88%` được giữ lại nhưng ghi rõ là **cận lý thuyết khi bỏ trần — không cài được**; con số cài được là **`−8,92%`** (hồ sơ A ở trần) và **`−5,95%`** (hồ sơ B). Lý do không nâng: (i) `1,100` vượt trần mà chính YP đặt — mâu thuẫn nội tại, không phải tham số; (ii) bot **chờ qua 7 ngày** là thoát phí ở **cả hai** mức (chỉ chịu `1%+1% = −1,99%`), nên nâng trần **không chặn thêm được gì**; (iii) phần thiệt thêm rơi vào **người chơi thật đổi ý trong giờ đầu** (`−2,85` điểm %, ≈ `$68/launch` ở quy mô `76 SOL`). Kiểm bằng CI: `check_paper_numerics.py`. |
> | ⚠️ 3 | `S3` ghi `Escrow = 61.721994 SOL` | `61.721994` là **thặng dư**, escrow thực là `60.199795` | Nhãn sai đại lượng, không sai số học. Đã sửa nhãn trong bảng `S3` bên dưới. |
>
> Mọi con số còn lại của YP (S1, S2, S4–S9, bảng CU/rent, mô hình quảng cáo) đã được kiểm lại độc lập
> và **khớp** với repo.


> **Tóm tắt Học thuật (Abstract).** Chúng tôi định nghĩa hình thức giao thức **MetaPump** — một máy trạng thái lai (*hybrid replicated state machine*) biến mỗi **phiên bản trò chơi web** v_k thành một đơn vị tài sản có thể kiểm chứng mật mã, xếp hạng xác suất và giải ngân vốn có điều kiện. Giao thức giải quyết đồng thời ba bài toán mở của thị trường khởi tạo vốn phi tập trung: *(i)* **lạm phát phiên bản** (*version inflation*), thông qua cấu trúc đồ thị có hướng phi chu trình (DAG) neo mã băm `SHA-256` kèm hàm khoảng cách thay đổi δ(v_k, v_k-1); *(ii)* **lựa chọn bất lợi Akerlof** (*Market for Lemons*), thông qua vị từ `Play-Gate` cưỡng chế trên chuỗi kết hợp kiểm định giữ chân, chỉ số giờ chơi thật đã xác minh (VPH), giới hạn gian lận BotSharê ≤ 0.08, và cận dưới khoảng tin cậy 95% của mô hình đối kháng mù Bradley–Terry LCB_0.95(Pr[v_k ≻ v_k-1]) > 0.5; và *(iii)* **trục lợi đầu cơ chớp nhoáng & rủi ro bỏ dự án**, thông qua đường cong tích bất biến số nguyên `u128` có làm tròn định hướng có lợi cho két sắt, phí thoát sớm làm âm tuyệt đối lợi nhuận mua-bán vòng tròn (PnL_RT ∈ [−8,92%, −5,95%] ở trần `b_exit = 800 bps`; thiết kế gốc `−12,88%` là cận lý thuyết không cài được), di chuyển thanh khoản DEX với sai lệch giá tương đối `1,13 × 10⁻¹¹` (hồ sơ A) và `3,45 × 10⁻¹¹` (hồ sơ B), luôn dưới trần `X_end/(S_LP·Y_end)`, hoàn vốn tỷ lệ `Ragequit` bất biến theo thứ tự rút (sai lệch ≤ 1 lamport), và ôtômat quản trị tự khóa tay (`Squads 4/7` + `48h timelock` → bất biến vĩnh viễn sau 7,776,000 giây). Toàn bộ giao thức tuân thủ tiên đề phân bổ `0%` token cho nền tảng (α_plat ≡ 0) và tồn tại một phép chiếu bảo toàn trạng thái Pi_fiat sang mô hình chia sẻ doanh thu ngoài chuỗi khi gặp ràng buộc pháp lý khu vực.

---

## Mục lục

1. [Quy ước Ký hiệu, Hằng số Độ chính xác & Hệ Tiên đề (§1)](#1-quy-ước-ký-hiệu-hằng-số-độ-chính-xác--hệ-tiên-đề)
2. [Mô hình Máy Trạng thái Toàn cục & Tiêu chuẩn Phiên bản 3 Lớp (§2)](#2-mô-hình-máy-trạng-thái-toàn-cục--tiêu-chuẩn-phiên-bản-3-lớp)
3. [Hình thức hóa `PoPW`, `VPH`, Ước lượng `BotShare` & Hàm Thưởng Lõm Chống Độc quyền (§3)](#3-hình-thức-hóa-popw-vph-ước-lượng-botshare--hàm-thưởng-lõm-chống-độc-quyền)
4. [Thống kê Xếp hạng Phiên bản, Đấu mù Bradley–Terry & Neo Merkle Hàng giờ (§4)](#4-thống-kê-xếp-hạng-phiên-bản-đấu-mù-bradleyterry--neo-merkle-hàng-giờ)
5. [Số học Điểm Cố định `u128` của Đường cong Đồng bộ Phiên bản (§5)](#5-số-học-điểm-cố-định-u128-của-đường-cong-đồng-bộ-phiên-bản)
6. [Chuyển đổi Tốt nghiệp DEX Không Chênh giá & Cơ chế `Stall / Ragequit` (§6)](#6-chuyển-đổi-tốt-nghiệp-dex-không-chênh-giá--cơ-chế-stall--ragequit)
7. [Đặc tả Mật mã, Định dạng Byte On-Chain & Ôtômat Quản trị Tự Khóa Tay (§7)](#7-đặc-tả-mật-mã-định-dạng-byte-on-chain--ôtômat-quản-trị-tự-khóa-tay)
8. [Hệ 12 Bất biến Hình thức (`INV-01..INV-12`) & Chứng minh 6 Định lý Cốt lõi (§8)](#8-hệ-12-bất-biến-hình-thức-inv-01inv-12--chứng-minh-6-định-lý-cốt-lõi)
9. [Phân tích An toàn Kinh tế & Cận Dưới Chi phí Thao túng (§9)](#9-phân-tích-an-toàn-kinh-tế--cận-dưới-chi-phí-thao-túng)
10. [Mô hình Vi mô Hạ tầng `VPH`, Độ nhạy Quảng cáo & Điều kiện Sống sót Xuyên Chu kỳ (§10)](#10-mô-hình-vi-mô-hạ-tầng-vph-độ-nhạy-quảng-cáo--điều-kiện-sống-sót-xuyên-chu-kỳ)
11. [Ngân sách Compute Units (`CU`), Phí Thuê Bộ nhớ (`Rent`) & Đường ống Telemetry (§11)](#11-ngân-sách-compute-units-cu-phí-thuê-bộ-nhớ-rent--đường-ống-telemetry)
12. [Kiểm chứng Mô phỏng Tái lập (`S1–S9` + `10,000` Fuzz Ops), Vị từ Pháp lý & Phép chiếu Fallback (§12)](#12-kiểm-chứng-mô-phỏng-tái-lập-s1s9--10000-fuzz-ops-vị-từ-pháp-lý--phép-chiếu-fallback)

---

## 1. Quy ước Ký hiệu, Hằng số Độ chính xác & Hệ Tiên đề

### 1.1. Toán tử Số nguyên & Hằng số Chuẩn hóa

Mọi phép toán hạch toán tài sản trên chuỗi **cấm tuyệt đối** số thực dấu phẩy động (`f32`/`f64`). Với mọi a ∈ N_0 và b ∈ N^+, hai toán tử chia số nguyên không dấu trên miền U_128 = [0, 2^128 - 1] được định nghĩa:


```text
floor_div(a, b) ≜ ⌊ (a)/(b) ⌋, ceil_div(a, b) ≜ ⌈ (a)/(b) ⌉ = ⌊ (a + b - 1)/(b) ⌋
```


Toàn bộ phép cộng, trừ, nhân trên hợp đồng thực thi dưới dạng kiểm tra tràn (`checked_add`, `checked_sub`, `checked_mul`); mọi tràn số đều hoàn tác nguyên tử (*atomic revert*) toàn bộ giao dịch.

| Ký hiệu | Giá trị Hằng số | Kiểu Dữ liệu | Định nghĩa Hình thức |
|---|---|---|---|
| L_SOL | 10^9 | `u64` | Số `lamports` trong `1 SOL`. |
| D_tok | 10^6 | `u64` | Hệ số thập phân của mọi SPL Token-2022 (`decimals = 6`). |
| B_bps | 10^4 | `u64` | Mẫu số điểm cơ bản (`1 bps = 0.01%`, `10,000 bps = 100%`). |
| S_tot | 10^9 · D_tok = 10^15 | `u64` | Tổng cung cố định bất biến của mỗi token dự án/phiên bản (`mint_authority = None`). |
| X_0, Y_0 | Tùy hồ sơ Θ | `u64` | Dự trữ token ảo ban đầu (base units) và dự trữ SOL ảo ban đầu (`lamports`). |
| K | X_0 · Y_0 | `u128` | Tích bất biến khởi tạo (K ≈ 2.895 × 10^25 hoặc 6.438 × 10^25 ≪ 2^128 ≈ 3.40 × 10^38). |
| X_t, Y_t | Trạng thái tại bước t | `u64` | Dự trữ ảo hiện hành của token và SOL trên đường cong. |
| R_t | Y_t - Y_0 | `u64` | Dự trữ SOL thực đối ứng đường cong trong `CurveSolVault` (`lamports`). |
| Q_t | X_0 - X_t | `u64` | Lượng token ròng đang lưu hành trong các `BuyerPosition` (base units). |
| F_t | ≥ 0 | `u64` | Quỹ bảo hiểm giá sàn (`penalty_floor_lamports`) tích lũy từ phí phạt xả sớm & phí dev bị tịch thu khi `Stalled`. |
| β_max | 0.08 (`800 bps`) | `u16` | Ngưỡng cầu dao ngắt mạch tỷ lệ gian lận tối đa cho phép (BotSharê ≤ β_max). |
| T_tl | 172,800 s (`48h`) | `i64` | Thời gian khóa trễ tối thiểu của mọi lệnh nâng cấp qua đa chữ ký `Squads 4/7`. |
| T_imm | 7,776,000 s (`90d`) | `i64` | Thời hạn tối đa trước khi thu hồi vĩnh viễn `upgrade_authority` của hợp đồng lõi. |
| H(·) | SHA-256(·) | `[u8; 32]` | Hàm băm mật mã chuẩn FIPS 180-4 đầu ra 256-bit. |

### 1.2. Năm Tiên đề Thiết kế Bất khả Xâm phạm (Protocol Axioms)

- **Tiên đề A1 (Tính Nguyên tử của Phiên bản — *Version Atomicity*):** Đơn vị gốc của kiểm định, xếp hạng và giải ngân vốn là bộ phiên bản bất biến v_k ∈ V_g, không phải định danh tựa game g ∈ G.
- **Tiên đề A2 (Tính Đơn điệu Chất lượng — *"Không Tốt hơn — Không Cho Mở Thanh khoản Mới"*):** Thứ tự tăng của chỉ số phiên bản (k > k-1) chỉ là điều kiện cần để lưu trữ; điều kiện đủ để cho phép mở trần thanh khoản/cung mới C_m > C_m-1 là bằng chứng thống kê v_k đạt ngưỡng giữ chân tối thiểu và thắng v_k-1 trên tập người chơi thật.
- **Tiên đề A3 (Trung lập Đạo đức Tuyệt đối — *Zero Platform Token Allocation*):** Tỷ lệ phân bổ token dự án/phiên bản cho nền tảng MetaPump hằng bằng không với mọi đợt phát hành: ∀ g ∈ G, α_plat(g) ≡ 0.
- **Tiên đề A4 (Bảo toàn & Khả năng Thanh toán Đóng — *Closed Solvency*):** Mọi trạng thái khả đạt Σ_t phải có đủ tài sản thực trong két sắt để tất toán 100% nghĩa vụ bán lại hoặc hoàn vốn `Ragequit` mà không cần bất kỳ dòng vốn ngoại sinh nào.
- **Tiên đề A5 (Tự Khóa Tay Không Đảo ngược — *Irreversible Self-Binding*):** Tập quyền quản trị P_gov(t) là hàm giảm đơn điệu theo thời gian và hội tụ về tập rỗng đối với lô-gic `Play-Gate` khi t ≥ t_0 + T_imm.

---

## 2. Mô hình Máy Trạng thái Toàn cục & Tiêu chuẩn Phiên bản 3 Lớp

### 2.1. Bộ Trạng thái Toàn cục & Hàm Chuyển tiếp

Trạng thái giao thức tại thời điểm khối (*Unix timestamp*) t ∈ Z là bộ 5 thành phần:


```text
Σ_t = (Σ_t^reg, Σ_t^gate, Σ_t^curve, Σ_t^rew, Σ_t^gov)
```


Một giao dịch hợp lệ tx có chữ ký mật mã hợp lệ biến đổi trạng thái theo hàm chuyển tiếp tất định Υ(Σ_t, tx) = Σ_t' nếu và chỉ nếu mọi tiền điều kiện (*guards*) thỏa mãn; ngược lại Υ(Σ_t, tx) = bot và Σ_t' = Σ_t.

```mermaid
stateDiagram-v2
 [*] --> M0_Sandbox: submit_build(v_1, base=0x00, sha256)
 M0_Sandbox --> M0_Sandbox: submit_hotfix / retry_build
 M0_Sandbox --> M1_Active: register_game + create_launch [Gate P_M1]
 M1_Active --> M1_Active: buy_priority / buy_public / sell / hotfix
 M1_Active --> M2_Active: record_milestone + unlock_tranche [Gate P_M2 & LCB > 0.5]
 M2_Active --> M3_Active: record_milestone + unlock_tranche [Gate P_M3 & LCB > 0.5]
 M3_Active --> M4_Active: record_milestone + unlock_tranche [Gate P_M4 & HITL]
 M4_Active --> Graduated_DEX: graduate_to_dex [Q_t == S_curve, 0% gap]
 M1_Active --> Stalled_Ragequit: trigger_stall [t > deadline_M1 (+60d)]
 M2_Active --> Stalled_Ragequit: trigger_stall [t > deadline_M2 (+90d)]
 M3_Active --> Stalled_Ragequit: trigger_stall [t > deadline_M3 (+90d)]
 M4_Active --> Stalled_Ragequit: trigger_stall [t > deadline_M4 (+90d)]
 Stalled_Ragequit --> Terminal_Closed: ragequit (Q_t == 0, 0% fee)
 Graduated_DEX --> LiveOps_M5Plus: publish_reward_epoch(M5+) + Ads_50_50
```

### 2.2. Đặc tả Hình thức Tiêu chuẩn Phiên bản 3 Lớp (*3-Layer Version Standard*)

Mỗi phiên bản thứ k ∈ N^+ của tựa game g ∈ G là một bộ bất biến:


```text
v_k = (g, k, ell_k, ν_k, h_k, h_base,k, δ_k, κ_k, m_k, t_k)
```


1. **Lớp 1 — Nhãn Sáng tạo & Bộ Ba Thứ tự (ell_k, ν_k):**
 - ell_k ∈ Σ_UTF8^≤ 32 là chuỗi hiển thị tự do của studio (ví dụ `"v0.5.0-beta"`, `"Season 2"`).
 - ν_k = (maj_k, min_k, pat_k) ∈ N_0^3 là bộ chỉ số thứ tự chuẩn hóa, bị cưỡng chế tăng từ điển nghiêm ngặt (*strict lexicographic order*):
 
```text
ν_k ≤_lex ν_k-1 ⇒ REJECT(ERR_VERSION_OLDER ∨ ERR_VERSION_SAME)
```


2. **Lớp 2 — Cam kết Mật mã Tất định & Hàm Khoảng cách `BuildDiff` (h_k, h_base,k, δ_k, κ_k):**
 - Gói HTML5 được giải nén thành tập hữu hạn các tệp hợp lệ F_k = (p_i, b_i)_i=1^N_k, sắp xếp tăng dần theo thứ tự byte UTF-8 của đường dẫn chuẩn hóa p_i (loại bỏ dấu thời gian ZIP để đảm bảo tái tạo tất định 100%). Mã băm gói build được tính:
 
```text
h_k ≜ H("METAPUMP_BUILD_V1" ‖ ‖_i=1^N_k (len(p_i) ‖ p_i ‖ len(b_i) ‖ H(b_i)))
```

 - **Ràng buộc phả hệ (`Ancestry Guard`):** Với k = 1, yêu cầu h_base,1 = 0^32. Với mọi k ≥ 2, bắt buộc h_base,k = h_k-1 và h_k ≠ h_k-1; nếu sai, từ chối với ERR_ORPHAN_BASE hoặc ERR_IDENTICAL_BUILD.
 - **Hàm khoảng cách thay đổi thực chất (`BuildDiff`):** Phân hoạch F_k thành ba lớp tệp: mã thực thi F_k^code (`.js`, `.wasm`), tài nguyên F_k^asset (`.png`, `.webp`, `.ktx2`, `.ogg`, `.glb`) và cấu hình/dữ liệu màn chơi F_k^data (`.json`, `.bin`). Cắt **toàn bộ** gói thành các khối nội dung *Content-Defined Chunking* (Rabin/FastCDC, kích thước trung bình 4 KiB), gọi tập khối là S_k. Khoảng cách là **Jaccard toàn cục có trọng số dung lượng**, **không** chia trọng số theo lớp:
 
```text
Δ_k = |S_k Δ S_{k−1}| = |{ x : x ∈ S_k ⊕ x ∈ S_{k−1} }|      (số khối, nguyên)
```

 - **Vì sao KHÔNG dùng tỷ lệ (sửa ở `[1.7]`).** Hai phiên bản trước dùng tỷ lệ δ_k; mẫu số là kích thước gói, nên cùng một lượng công việc cho hai kết luận khác nhau tuỳ gói lớn hay nhỏ. Đo được: thêm sprite 50 KB cho 1.257 bps ở gói 70 KB (qua) nhưng 116 bps ở gói 4,8 MB (trượt); một game 5 MB cần đổi > 400 KB mới qua ngưỡng 8%. Δ_k khử mẫu số nên chỉ phụ thuộc **nội dung đã đổi**. Đo trên 4 game (70 KB – 4,8 MB): `2 KB` thêm mới ⇒ 1 khối ở cả bốn; `50 KB` ⇒ 8 khối ở cả bốn; `300 KB` ⇒ 46 khối ở cả bốn.

 - **Vì sao không còn trọng số lớp.** Bản `1.5` dùng δ_k = 0.50·δ_k^code + 0.30·δ_k^asset + 0.20·δ_k^data với mỗi δ_k^(c) là Jaccard **trong lớp c**. Nếu lớp c rỗng ở gói cũ, thì δ_k^(c) = 1 ngay khi gói mới thêm **một tệp bất kỳ** thuộc lớp đó — mỗi lớp rỗng tặng 30% / 20% miễn phí, **độc lập với kích thước gói**. Đo trên gói thật: thêm một `.png` rỗng 300 B ⇒ 3.000 bps; bộ sprite 50 KB cho 3.414 bps ở gói 70 KB nhưng 2.314 bps ở gói 4,8 MB. Công thức toàn cục khử số hạng hằng đó.

 - **Hàm đếm tệp nội dung mới** (vế thứ hai của cổng, `[1.6]`):

```text
content_files_added(k) = |{ p ∈ F_k : ext(p) ∈ {.asset, .data} ∧ p ∉ F_{k−1} }|
```

 - **Phân loại tự động κ_k ∈ HOTFIX, CANDIDATE** Với ngưỡng θ_abs = 8 khối (`[1.7]`), vị từ phân loại là **hội của hai vế**:
 - Nếu 0 < Δ_k < θ_abs **hoặc** content_files_added(k) = 0: gán κ_k = HOTFIX — được triển khai sửa lỗi nhanh sau khi qua quét CSP/malware nhưng **cấm tuyệt đối** gọi `record_version_milestone` (chặn đứng tấn công "đổi màu 1 nút bấm đòi mở vốn").
 - Nếu Δ_k ≥ θ_abs **và** content_files_added(k) ≥ 1 (hoặc có thay đổi cấu trúc màn chơi được kiểm chứng bởi Curator tại `M3/M4`): gán κ_k = CANDIDATE — đủ điều kiện bước vào phễu đo lường Lớp 3.
 - **Cơ sở của θ_abs = 8 (đo, không đoán).** Sửa một chỗ cục bộ luôn cho **2 khối** (một khối cũ mất, một khối mới sinh) — đo được đúng `2` ở cả 4 game cho ba kiểu sửa vặt (1 dòng lỗi, 1 dòng chú thích, đổi màu CSS). θ_abs = 8 cách sàn đó 4×; sprite 50 KB cho 8–9 khối nên vừa qua.
 - **Vì sao phải có vế thứ hai.** Δ_k đo *lượng*, không đo *loại*: thêm một tệp `.js` 300 KB vẫn cho Δ_k cao nhưng không phải nội dung người chơi thấy. Vế hai đòi ≥ 1 tệp `.asset`/`.data` mới.
 - **Ba giới hạn còn lại, phải nói rõ:** (1) luật vẫn đo *lượng* — một tệp `.json` rác vẫn qua vế hai, cần `HITL` ở `M3/M4`; (2) thêm feature 2 KB (1 khối) bị chặn — cố ý, vì bản chỉ sửa `.js` đúng là HOTFIX theo định nghĩa; PO có thể hạ θ_abs xuống 4 nhưng khi đó sửa 30 byte rải rác (12–60 khối) sẽ lọt; (3) sửa rải rác cho nhiều khối hơn sửa tập trung cùng lượng byte — thuộc tính của CDC, không sửa được ở tầng ngưỡng.

3. **Lớp 3 — Cấp bậc Kinh tế Đồng bộ Vốn (m_k ∈ 0, 1, 2, 3, 4, 5, …):**
 - Khởi tạo m_k = 0. Chỉ nâng lên m^* = m_max(g) + 1 khi và chỉ khi κ_k = CANDIDATE ∧ P_m^*(v_k, v_ref) = true (§4.1), trong đó v_ref là phiên bản đang giữ mốc m_max(g).

---

## 3. Hình thức hóa `PoPW`, `VPH`, Ước lượng `BotShare` & Hàm Thưởng Lõm Chống Độc quyền

### 3.1. Phiên Chơi Hợp lệ & Giờ chơi Thật Xác minh (`VPH`)

Một phiên chơi s = (u, v_k, t_start, t_end, e_j_j=1^M, z_s) gồm chuỗi nhịp tim tương tác e_j (mỗi Δτ = 15 s) và vector tín hiệu môi trường z_s (dấu vân tay WebGL/AudioContext không định danh cá nhân, phân phối khoảng cách phím/chạm Δ t_input, tốc độ khung hình, ASN mạng).

Khoảng tương tác thứ j được tính là **hoạt động thật** (I_act(e_j) = 1) khi tab trình duyệt ở tiền cảnh (`visibilityState == visible`), có ít nhất một sự kiện đầu vào hợp lệ và entropy Shannon của chuỗi khoảng cách thao tác H(Δ t_input) ≥ H_min (loại bỏ bộ gõ tự động tuần hoàn H ≈ 0). Thời lượng chơi hoạt động của phiên s là:


```text
d_act(s) = min(d_max, Σ_j=1^M Δτ · I_act(e_j)), d_max = 7,200 s (2 giờ/phiên)
```


Gọi p_bot(s) ∈ [0, 1] là xác suất phiên s là bot/Sybil do bộ phân loại đa tín hiệu ước lượng (kết hợp entropy thao tác, độ tập trung cụm thiết bị/IP, tuổi tài khoản và đồ thị đồng tài trợ ví trên chuỗi). Với ngưỡng chấp nhận phiên θ_bot = 0.35 và hàm suy giảm tích lũy ngày ω_day(·) ∈ 1.0, 0.5, 0.1 (tương ứng 0–2h, 2–4h, >4h mỗi ngày để triệt tiêu lợi thế treo máy 24/7), **Giờ chơi Thật Xác minh (`VPH`)** của người chơi u trên phiên bản v_k trong chu kỳ E là:


```text
VPH(u, v_k, E) ≜ (1/3,600) · Σ_{s ∈ S(u,v_k,E)} d_act(s) · 1[p_bot(s) < θ_bot] · (1 − p_bot(s)) · ω_day(s)
```


**Điều kiện đủ quyền chấm điểm (`PoPW Rating Eligibility`):** Người chơi u chỉ được gửi phiếu đánh giá hoặc phiếu đấu mù Arena cho v_k khi tổng thời gian chơi xác minh trong 24 giờ gần nhất đạt ≥ 600 s (10 phút) đối với chấm điểm phiên bản (hoặc ≥ 90 s trên *mỗi* bản A và B trong cùng một trận *Blind Version Duel*).

### 3.2. Ước lượng Không Chệch `BotShare` & Cầu dao Ngắt mạch `8%` (`R2`)

Trong mỗi chu kỳ kiểm toán E, ngoài điểm mô hình p_bot(s), hệ thống lấy mẫu ngẫu nhiên phân tầng tỷ lệ π_audit = 0.005 (`0.5%` tổng số phiên, ưu tiên phân tầng nhóm có điểm biên p_bot ∈ [0.15, 0.50]) để kiểm định viên con người gán nhãn thực y_s ∈ 0, 1. Ước lượng hiệu chỉnh sai lệch (*difference/Horvitz–Thompson estimator*) của tỷ lệ gian lận là:


```text
BotShâre_E = (1 / Σ_{s ∈ S_E} d_act(s)) · [ Σ_{s ∈ S_E} d_act(s)·p_bot(s) + Σ_{s ∈ S_E^audit} d_act(s)·π_s·(y_s − p_bot(s)) ]
```


**Luật ngắt mạch tự động (`Stop-the-Line R2`):**


```text
BotSharê_E > β_max = 0.08 ⇒ allow_new_launch → false
```


Mọi đợt phát hành mới bị tạm dừng tự động cho đến khi hai chu kỳ liên tiếp ghi nhận BotSharê ≤ 0.08.

### 3.3. Hàm Phân bổ Thưởng `PoPW` Lõm Có Trần (*Water-Filling Anti-Monopoly*) & Chống Sybil

Gọi U_E là tập người chơi hợp lệ trong kỳ thưởng E với tổng quỹ P_E (token), h_u = VPH(u, v_k, E) là giờ chơi xác minh, và ρ_u ∈ [0.1, 1.0] là hệ số tin cậy danh tính (*Identity & History Trust Score* — tài khoản mới chưa có lịch sử đa game và chưa đạt đồng thuận Arena có ρ_u ≤ 0.25). Trọng số thô được tính bằng hàm lũy thừa lõm nghiêm ngặt với γ = 0.65 ∈ (0.5, 1):


```text
w_u = ρ_u · (h_u)^γ
```


Tỷ phần thưởng s_u ∈ [0, φ_max] với trần chống độc quyền φ_max = 0.05 (`5.00%` tổng quỹ/người) được xác định duy nhất bởi nghiệm thuật toán *water-filling*:


```text
s_u = min(φ_max, λ · w_u), sao cho Σ_u ∈ U_E s_u = 1 & nếu |U_E| ≥ ⌈ 1 / φ_max ⌉ = 20 s_u = φ_max ∀ u & nếu |U_E| < 20 (phần dư chuyển kỳ sau) 
```


- **Hệ quả 1 (Chống cá voi cày giờ):** Một người chơi chiếm tới 20% tổng `VPH` toàn game (h_0 / Σ_u h_u = 0.20) nhận chính xác s_0 = φ_max = 0.05 (**`5.00%` pool**); phần dư 15% được phân phối lại cho cộng đồng người chơi thật còn lại *(đã kiểm chứng ở kịch bản `S4`)*.
- **Hệ quả 2 (Chống tách tài khoản Sybil):** Nếu kẻ tấn công tách H giờ chơi thành n tài khoản giả mới có hệ số tin cậy ρ_sybil ≤ 0.20 so với tài khoản thật ρ_real = 1.0, tổng trọng số của n tài khoản giả là n · ρ_sybil · (H/n)^γ = ρ_sybil · n^1-γ · H^γ. Với γ = 0.65 và ρ_sybil = 0.20, kẻ tấn công phải duy trì đồng thời n > (1/0.20)^1/0.35 ≈ 99 danh tính thiết bị/mạng độc lập không bị phát hiện mới chỉ hòa vốn trọng số của 1 người chơi thật — trong khi chi phí vận hành 99 thiết bị sạch vượt xa giá trị phần thưởng (§9.2).
- **Lịch giải ngân có cửa sổ thu hồi (`Clawback` + `Linear Stream`):** Với thời điểm chốt kỳ t_E, cửa sổ hậu kiểm/thu hồi T_delay = 604,800 s (`7 ngày`) và thời gian chảy tuyến tính T_stream = 1,814,400 s (`21 ngày`), lượng token người chơi u được rút tại thời điểm t (nếu không bị đánh dấu gian lận clawed_u = false) là:
 
```text
Claimable_u(t) = 0 nếu t < t_E + T_delay ∨ clawed_u = true; ngược lại ⌊ u_alloc · min(1, (t − (t_E+T_delay))/T_stream) ⌋ − u_claimed
```


### 3.4. Công thức Vesting của Nhà phát triển theo Giờ chơi Thật (`VPH-Gated Creator Vesting`)

Khác với vesting tuyến tính thuần thời gian truyền thống (nhà phát triển ngồi yên chờ hết hạn vẫn nhận đủ token), phần phân bổ Creator A_dev chỉ mở khóa theo **hàm tích lũy giờ chơi thật đã xác minh**:

- **Trên Hồ sơ B (`VBOND-LV`, A_dev = 15% = 150M):** Đặt mục tiêu giờ chơi xác minh lũy kế của phiên bản là V_target > 0 (chốt trong `terms_hash`). Tỷ lệ mở khóa tại thời điểm t hoàn toàn độc lập với đồng hồ nếu không có người chơi:
 
```text
DevUnlocked(t) = 1[status ≠ Stalled] · ⌊ A_dev · min(1, VPH_cum(v_k, t) / V_target) ⌋
```

- **Trên Hồ sơ A (`VGBC-4T`, A_dev = 5% = 50M):** Chia 4 đợt [10M, 10M, 15M, 15M] gắn với nghiệm thu `M2, M3, M4, M5+` (`0%` ở `M0/M1`), mỗi đợt chảy trong 90 ngày sau khi vượt mốc VPH/Arena, chỉ được rút ra ví sau khi hoàn tất `M4` và đóng băng vĩnh viễn (frozen → true) nếu dự án rơi vào `Stalled`.

---

## 4. Thống kê Xếp hạng Phiên bản, Đấu mù Bradley–Terry & Neo Merkle Hàng giờ

### 4.1. Mô hình Đối kháng Mù Bradley–Terry / OpenSkill & Điều kiện Thắng `95% LCB`

Khi phiên bản ứng viên v_k thi đấu mù với phiên bản đương nhiệm v_ref (ẩn toàn bộ số phiên bản, tên bản cập nhật và thứ tự trái/phải ngẫu nhiên hóa 50/50), mỗi người chơi hợp lệ u có trọng số tin cậy ρ̃_u ∈ (0, 1] cho kết quả o_u ∈ 1 (v_k thắng), 0 (v_ref thắng), 0.5 (hòa).

Gọi θ_k, θ_ref ∈ R là năng lực tiềm ẩn (*latent quality*) của hai phiên bản trong mô hình Bradley–Terry:


```text
Pr[v_k ≻ v_ref] = σ(θ_k − θ_ref) = 1 / (1 + exp(−(θ_k − θ_ref)))
```


Đặt Δ = θ_k - θ_ref. Ước lượng hợp lý cực đại có trọng số (WMLE) với tiên nghiệm chính quy hóa Gaussian yếu Δ ~ N(0, τ_0^2) cực đại hóa hàm log-hậu nghiệm lõm nghiêm ngặt:


```text
L(Δ) = Σ_u ∈ D(v_k, v_ref) ρ̃_u [ o_u ln σ(Δ) + (1 - o_u)ln(1 - σ(Δ)) ] - (Δ^2)/(2τ_0^2)
```


Nghiệm duy nhất Δ̂ và sai số chuẩn tiệm cận từ thông tin Fisher quan sát I(Δ̂) = Σ_u ρ̃_uσ(Δ̂)(1 - σ(Δ̂)) + τ_0^-2 cho cận dưới khoảng tin cậy 95% một phía/hai phía:


```text
LCB_0.95(Pr[v_k ≻ v_ref]) = σ(Δ̂ - z_0.975 · I(Δ̂)^-1/2), z_0.975 = 1.959964
```


Đối với bảng xếp hạng toàn thể loại C, giao thức đồng thời duy trì điểm Bayesian co rút về trung bình thể loại μ_C với hằng số làm trơn κ = 25 phiếu quy đổi:


```text
R_Bayes(v_k) = (κ·μ_C + Σ_u ρ̃_u·r_u,k) / (κ + Σ_u ρ̃_u) · RatingTrust(v_k) = 1 − (Σ_u ρ̃_u·p_bot(u)) / (Σ_u ρ̃_u)
```


### 4.2. Bảng Vị từ Cổng Bất biến `GATE_TABLE` (`M1 → M4`)

Bảng `GATE_TABLE` được phiên bản hóa trong mã nguồn, khóa bằng kiểm thử CI và băm vào `terms_hash`:

| Cột mốc m | Vị từ Nghiệm thu Hình thức P_m(v_k, v_ref) | Trần Mở Cung (`VGBC-4T`) | Hạn `Stall` kế tiếp |
|---|---|---|---|
| **`M1` *(Playtest)*** | N_test ≥ 10 ∧ crash_rate(v_k) = 0 ∧ CSP_clean(v_k) ∧ BotSharê ≤ 0.08 | C_1 = 150M (`15%`) | +60 ngày (5,184,000 s) |
| **`M2` *(Player Fit + Duel)*** | δ_k ≥ 0.08 ∧ N_sess ≥ 500 ∧ d̄_act ≥ 180 s ∧ Pr[d_act > 180 s] ≥ 0.25 ∧ N_duel ≥ 50 ∧ LCB_0.95(v_k ≻ v_ref) > 0.50 ∧ RatingTrust ≥ 0.85 | C_2 = 330M (`33%`) | +90 ngày (7,776,000 s) |
| **`M3` *(Web Fit + Category)*** | δ_k ≥ 0.08 ∧ score_CTR, score_Time, score_C2P ≥ 3/5 ∧ LCB_0.95(v_k ≻ v_ref) > 0.50 ∧ percentile_C(v_k) ≥ 0.60 ∧ HITL_curator = true | C_3 = 530M (`53%`) | +90 ngày (7,776,000 s) |
| **`M4` *(Global Release v1.0)*** | δ_k ≥ 0.08 ∧ D_7(v_k) ≥ θ_D7,C ∧ crash_rate(v_k) < 0.005 ∧ LCB_0.95(v_k ≻ v_ref) > 0.50 ∧ SDK_ads_verified ∧ HITL_release = true | C_4 = 700M (`70%` tổng cung = 100% curve; `30%` khóa cố định: `15%` LP + `10%` PoPW + `5%` Dev + `0%` Sàn) | +90 ngày → `Graduate` |

### 4.3. Lược đồ Neo Cây Merkle Hàng giờ (Chống Thao túng Điểm từ Phía Cổng)

Cuối mỗi cửa sổ giờ h = ⌊ t / 3,600 ⌋, toàn bộ bản ghi điểm phiên bản và phiếu đã ẩn danh hóa được sắp xếp tất định và băm theo chuẩn tách miền RFC 6962 (chống tấn công tiền ảnh thứ hai *second-preimage attack*):


```text
Leaf_i = H(0x00 ‖ g_i ‖ h_v_i ‖ VPH_i ‖ R_Bayes,i ‖ Δ̂_i ‖ N_duel,i), Node(L, R) = H(0x01 ‖ L ‖ R)
```


Gốc Root_h ∈ 0,1^256 được ghi lên Solana kèm URI dữ liệu kiểm toán công khai; bất kỳ studio hay nhà đầu tư nào cũng có thể kiểm chứng sự tồn tại và tính toàn vẹn của điểm số trong thời gian O(log_2 N) phép băm.

---

## 5. Số học Điểm Cố định `u128` của Đường cong Đồng bộ Phiên bản

### 5.1. Hai Hồ sơ Tham số Đã Khóa bằng Mô phỏng (`VGBC-4T` & `VBOND-LV`)

#### 5.1.0 Chú giải tên — đọc một lần, dùng suốt tài liệu

Hai định danh dưới đây là **tên riêng của bộ tham số**, không phải tham số. Chúng xuất hiện
xuyên suốt cả ba tài liệu; bảng này là **nguồn định nghĩa duy nhất**.

| Định danh | Khai triển | Nguồn của từng mảnh | Nghĩa vận hành |
|---|---|---|---|
| **`VGBC-4T`** | **V**ersion-**G**ated **B**onding **C**urve · **4 T**ranches | `VGBC` ← Whitepaper §6.1 *"Phân bổ Token"* (dòng *"Chuẩn VGBC 4 Chặng"*, §6.2 *"Cấu hình VGBC 4 Chặng"*). `4T` ← chính cụm **"4 Chặng"** và mảng `{C_m} = [150; 330; 530; 700]M` (bốn chặng mở cung) | Đường cong mở vốn **theo bốn chặng nghiệm thu** trên toàn vòng đời game `M1→M4`. Curve `70%`, `Y₀ = 30 SOL`, `13,26×`. **Là hồ sơ tham chiếu lý thuyết**, không phải mặc định của repo |
| **`VBOND-LV`** | **V**ersion **Bond** · **L**ow **V**olatility | `VBOND` ← Whitepaper §6.1 (dòng *"Cấu hình Version Bond Đầm giá"*), và cả tài liệu dùng *"Version Bond"* làm tên cơ chế. `LV` ← **"Đầm giá"** = biên độ giá hẹp | Version Bond **một chặng** cho một lần tài trợ phiên bản. Curve `60%`, `Y₀ = 60 SOL`, **`5,15×`** — biên độ thấp để chống FOMO. **Là hồ sơ MẶC ĐỊNH đang cài trong `sim/`** |

> ⚠️ **Phần nào là suy ra, phần nào là nguồn.** `4T` ↔ *"4 Chặng"* và `LV` ↔ *"Đầm giá"* là
> **suy luận từ ngữ cảnh**, không có câu nào trong ba tài liệu viết nguyên văn *"4T = 4 Tranches"*.
> Cả hai đọc đều khớp 100% với cấu trúc tham số (bốn chặng mở cung; biên giá 5,15× so với 13,26×),
> nhưng đây là **chú giải của người viết tài liệu, không phải tuyên bố của tác giả gốc**.
> Nếu sau này có tên chính thức khác, chỉ cần sửa bảng này — không chỗ nào khác phụ thuộc vào nó.

**Quy ước đọc số trong toàn bộ tài liệu:**

| Ký hiệu | Hồ sơ A | Hồ sơ B |
|---|---|---|
| Curve / `Y₀` | `70%` / `30 SOL` | `60%` / `60 SOL` |
| Chặng mở cung | **4** (`150→330→530→700M`) | **1** (`600M`) |
| `S_LP` | `15%` khóa vĩnh viễn | `5%` khóa ≥ 12 tháng |
| Creator | `5%` | `15%` (vest theo VPH) |
| Tăng giá | `13,2606×` | `5,1461×` |

> **Không bao giờ trộn số giữa hai cột.** Mọi mục dưới đây ghi rõ hồ sơ khi con số khác nhau.

Hợp đồng `metapump_curve` tổng quát hóa cả hai chế độ vận hành dưới cùng một bộ tham số bất biến Θ chụp cứng vào `terms_hash` khi khởi tạo:

| Tham số Hình thức | Ký hiệu | **Hồ sơ A: `VGBC-4T`** *(Toàn vòng đời Game)* | **Hồ sơ B: `VBOND-LV`** *(Version Bond Đầm giá)* |
|---|---|---|---|
| **Tổng cung cố định** | S_tot | 1,000,000,000 · 10^6 | 1,000,000,000 · 10^6 |
| **Cung mở bán trên đường cong** | S_curve | 700,000,000 · 10^6 (`70%`) | 600,000,000 · 10^6 (`60%`) |
| **Trần cung lũy kế các chặng** | C_m | [150M, 330M, 530M, 700M] · 10^6 | [600M] · 10^6 *(1 bản cập nhật)* |
| **Thanh khoản DEX khóa** | S_LP | 150,000,000 · 10^6 (`15%`, khóa vĩnh viễn) | 50,000,000 · 10^6 (`5%`, khóa ≥ 12 tháng) |
| **Quỹ thưởng người chơi (`PoPW`)** | S_play | 100,000,000 · 10^6 (`10%`) + `50%` SOL phạt | 200,000,000 · 10^6 (`20%`) + `50%` SOL phạt |
| **Quỹ Creator (`VPH-vested`)** | S_dev | 50,000,000 · 10^6 (`5%`) + `10 SOL` Grant M4 | 150,000,000 · 10^6 (`15%`, vest theo `VPH`) |
| **Phân bổ đội ngũ nền tảng** | S_plat | **`0`** (`0.00%` — Tiên đề A3) | **`0`** (`0.00%` — Tiên đề A3) |
| **Dự trữ SOL ảo khởi tạo** | Y_0 | 30,000,000,000 lamports (`30 SOL`) | 60,000,000,000 lamports (`60 SOL`) |
| **Dự trữ Token ảo khởi tạo** | X_0 | 965,000,000 · 10^6 | 1,073,000,000 · 10^6 |
| **Hằng số bất biến `u128`** | K = X_0 Y_0 | 28,950,000,000,000,000,000,000,000 | 64,380,000,000,000,000,000,000,000 |
| **SOL thực tại Graduation** | R_grad | 79,245,283,019 lamports (**`79.245283 SOL`**) | 76,109,936,576 lamports (**`76.109937 SOL`**) |
| **Hệ số tăng giá P_grad / P_0** | (X_0 / X_end)^2 | 13.2606× *(qua 4 chặng: 1.40×, 2.31×, 4.92×, 13.26×)* | **5.1461× ≈ 5.15×** *(đầm giá, chống FOMO)* |
| **Phí giao dịch cơ bản** | b_base | `100 bps` (`1.00%`: `50` sàn / `30` dev / `20` cộng đồng) | `100 bps` (`1.00%`: `50` sàn / `30` dev / `20` cộng đồng) |
| **Phụ phí thoát sớm khi bán** | b_exit(Δ t, Δ m) | `<1h`: **`800 bps`** ⚠️ *(thiết kế gốc ghi `1,100`; **bị kẹp về trần `800`**)* · `<24h`: `500 bps` · `<7d`: `200 bps` · `≥7d` hoặc Δ m ≥ 1: `0 bps` | `<7d`: **`400 bps`** (`4.00%`, tổng phí bán `5.00%`) · `≥7d`: `0 bps` |
| **Trần cứng `b_exit`** | b_exit^max | **`800 bps`** — bất biến `E_PARAM_OUT_OF_BOUNDS` | **`800 bps`** |
| **Nhịp giới hạn Epoch & Trần ví** | (E_len, η_ep, ω_wal) | `24h PoP` (`0.25–2.0 SOL`) + `600s` / `10%` curve / `2%` tổng cung | **`600s`** / tối đa **`10%` curve** (`60M`) / trần ví **`5%` curve** (`30M`) |

### 5.2. Hàm Chuyển tiếp Mua (Υ_buy) với Làm tròn Có lợi cho Két sắt

Giả sử đường cong đang ở trạng thái `Active`, người mua u gửi lệnh mua tối đa G ∈ N^+ (`lamports`) tại thời điểm t với trượt giá bảo vệ T_min:

1. **Cập nhật cửa sổ Epoch:** Đặt e = ⌊ t / E_len ⌋. Nếu e > e_cur, đặt lại (e_cur, q_ep) → (e, 0).
2. **Kiểm tra `Play-Gate` trên chuỗi:** Nếu t ≤ t_prio_end, bắt buộc xác minh chữ ký `Ed25519` của chứng thực `PopBuyAttestation` (§7.1) và hạn mức hạng `PoP` của ví u.
3. **Tính hạn mức token tối đa được phép hấp thụ:**
 
```text
q_max = min(C_m_act - Q_t, ω_wal - B_u, η_ep - q_ep)
```

 Nếu q_max = 0, hoàn tác với `ERR_CAP_REACHED`.
4. **Tách phí cơ bản (làm tròn lên) và tính lượng token nhận được (làm tròn xuống qua `ceil_div` trên dự trữ):**
 
```text
f_base = ceil_div(G · b_base, B_bps), Δ s = G - f_base
```

 
```text
Y' = Y_t + Δ s, X' = ceil_div(K, Y'), Δ q = X_t - X'
```

5. **Khớp lệnh một phần chính xác (*Exact Partial Fill*) nếu Δ q > q_max:** Thay vì thu thừa tiền của người chơi, hợp đồng tính ngược lượng SOL thực tối thiểu cần nạp:
 
```text
Δ q → q_max, X' → X_t - Δ q, Y' → ceil_div(K, X'), Δ s → Y' - Y_t
```

 
```text
G_charged = ceil_div(Δ s · B_bps, B_bps - b_base), f_base = G_charged - Δ s
```

6. **Kiểm tra trượt giá & cập nhật thời điểm mua bình quân gia quyền (an toàn trên `u128`):** Yêu cầu Δ q ≥ T_min và cập nhật `BuyerPosition` của u:
 
```text
t̄_u' = t & nếu B_u = 0 ⌊ (B_u · t̄_u + Δ q · t)/(B_u + Δ q) ⌋ & nếu B_u > 0 , B_u' = B_u + Δ q
```

7. **Cập nhật dự trữ & phân luồng phí:** (X_t+1, Y_t+1, R_t+1, Q_t+1, q_ep') → (X', Y', R_t + Δ s, Q_t + Δ q, q_ep + Δ q); phí f_base chia `50%` Treasury, `30%` Creator Fee Escrow (đóng băng nếu `Stalled`), `20%` Community Reward Vault.

### 5.3. Hàm Chuyển tiếp Bán (Υ_sell) & Phân phối Lại Phí Thoát sớm

Người chơi u bán lượng 0 < Δ q ≤ B_u tại thời điểm t với bảo vệ đầu ra tối thiểu S_min:


```text
X' = X_t + Δ q, Y' = ceil_div(K, X'), Δ s_gross = Y_t - Y'
```


```text
f_base = ceil_div(Δ s_gross · b_base, B_bps), f_exit = ceil_div(Δ s_gross · b_exit(t - t̄_u, m_act - m_u), B_bps)
```


```text
Δ s_net = Δ s_gross - f_base - f_exit ≥ S_min
```


Phụ phí thoát sớm f_exit được phân chia tất định không để sót 1 `lamport`:
- f_exit^comm = ⌊ 0.50f_exit ⌋ (`50%`) → `CommunityVault` (thưởng SOL trực tiếp cho người chơi thật).
- f_exit^floor = ⌊ 0.40f_exit ⌋ (`40%`) → F_t+1 = F_t + f_exit^floor (đắp dày két sắt bảo hiểm giá sàn khi `Ragequit` hoặc thưởng mùa 1 khi `Graduated`).
- f_exit^proto = f_exit - f_exit^comm - f_exit^floor (`10%`) → `ProtocolTreasury`.

---

## 6. Chuyển đổi Tốt nghiệp DEX Không Chênh giá & Cơ chế `Stall / Ragequit`

### 6.1. Điều kiện & Phương trình Di chuyển Thanh khoản DEX (`Zero-MEV Gap`)

Lệnh không cần cấp phép (*permissionless crank*) `graduate_to_dex` thực thi khi và chỉ khi status = Active ∧ m_act = M_final ∧ Q_t = S_curve. Để triệt tiêu hoàn toàn chênh lệch giá giữa lệnh cuối cùng trên đường cong và khối đầu tiên trên Meteora DAMM v2 / Raydium CPMM, lượng SOL ghép với S_LP token được tính chính xác:


```text
S_LP^sol = floor_div(S_LP · Y_end, X_end), Δ R_surplus = R_end - S_LP^sol
```


Sai lệch giá tương đối giữa sàn DEX và đường cong bị chặn chặt bởi đúng **1 `lamport`**:


```text
0 ≤ (P_curve^end − P_DEX^open) / P_curve^end = 1 − (S_LP^sol · X_end) / (S_LP · Y_end) < X_end / (S_LP · Y_end) = 1 / S_LP^sol
```


| Đại lượng Tất toán khi Tốt nghiệp | **Hồ sơ A: `VGBC-4T`** | **Hồ sơ B: `VBOND-LV`** |
|---|---|---|
| Tổng SOL thực tích lũy (R_end) | `79,245,283,019 lamports` (`79.245283 SOL`) | `76,109,936,576 lamports` (`76.109937 SOL`) |
| Token đưa vào Pool DEX (S_LP) | `150,000,000` token (`15%`, khóa vĩnh viễn) | `50,000,000` token (`5%`, khóa ≥ 12 tháng) |
| SOL đưa vào Pool DEX (S_LP^sol) | `61,836,952,652 lamports` (**`61.836953 SOL`**) | `14,387,942,555 lamports` (**`14.387943 SOL`**) |
| Sai lệch giá tương đối lvert P_DEX - P_curve rvert / P_curve | **`1.13 × 10⁻¹¹`** (`0.0000000011%`) · trần `1.62 × 10⁻¹¹` | **`3.45 × 10⁻¹¹`** (`0.0000000035%`) · trần `6.95 × 10⁻¹¹` |
| Thặng dư `ΔR = R_end − S_LP^sol` | `17.408330 SOL` | `61.721994 SOL` |
| Phí Graduation (`2%` × **R_end**, không phải × thặng dư) | `1.584906 SOL` | `1.522199 SOL` |
| **Vào Creator Milestone Escrow** (`ΔR − fee`) | **`15.823425 SOL`** | **`60.199795 SOL`** |

### 6.2. Kích hoạt Đình trệ (`trigger_stall`) & Hoàn vốn Tỷ lệ (`ragequit`)

Nếu status = Active, Q_t < S_curve và t > t_deadline, bất kỳ tài khoản nào cũng được gọi `trigger_stall`:
1. Chuyển status → Stalled (không thể đảo ngược).
2. Tịch thu toàn bộ phí giao dịch chưa rút của nhà phát triển cộng thẳng vào quỹ hoàn trả cho người chơi: F_t → F_t + C_dev_fee, C_dev_fee → 0.
3. Gọi CPI đóng băng vĩnh viễn `DevVestingVault.frozen = true` và đốt toàn bộ token chưa phát hành.

Sau đó, mọi người nắm giữ u với số dư Δ q ≤ B_u gọi `ragequit` với **`0 bps` phí** để nhận:


```text
r_u = floor_div(Δ q · (R_t + F_t), Q_t)
```


Đồng thời giảm tương ứng (Q_t+1, B_u') → (Q_t - Δ q, B_u - Δ q) và trừ đúng r_u từ tổng (R_t + F_t). Nhờ cộng thêm quỹ phạt F_t và phí dev bị tịch thu, tỷ lệ hoàn vốn bình quân trên mỗi token khi `Stalled` luôn **lớn hơn hoặc bằng** giá trị dự trữ thuần trên đường cong: (R_t + F_t) / Q_t ≥ R_t / Q_t.

---

## 7. Đặc tả Mật mã, Định dạng Byte On-Chain & Ôtômat Quản trị Tự Khóa Tay

### 7.1. Định dạng Byte của Chứng thực `Ed25519` & Cam kết `TermsHash`

Hợp đồng không tự thực thi phép nhân đường cong elliptic tốn Compute Units mà kiểm tra nội quan (*sysvar instruction introspection*) lệnh liền trước I_idx-1 thuộc chương trình gốc `Ed25519SigVerify111111111111111111111111111`, cưỡng chế đồng thời 5 điều kiện an ninh: *(1)* `num_signatures == 1`; *(2)* mọi trường `*_instruction_index == u16::MAX` (dữ liệu nằm trọn trong chính I_idx-1, chặn đứng tấn công trỏ chéo sang lệnh giả mạo); *(3)* khóa công khai khớp đúng `RegistryConfig.oracle_pubkey`; *(4)* phần vô hướng s của chữ ký thỏa s < ell / 2 (chuẩn hóa chống biến dạng chữ ký RFC 8032); *(5)* `expiry_ts >= Clock::get().unix_timestamp` và `cluster_id` khớp mạng hiện hành.

```text
[1] PopBuyAttestation (106 bytes, little-endian)
 0..16 (16 B) : domain = b"METAPUMP_POP_V10"
 16..17 (1 B) : cluster_id = 1 (Mainnet) | 2 (Devnet) | 3 (Localnet)
 17..49 (32 B) : curve_pubkey = Pubkey của BondingCurve PDA
 49..81 (32 B) : buyer_pubkey = Pubkey ví người chơi ký giao dịch
 81..82 (1 B) : milestone_level = m_act (chống phát lại sang chặng khác)
 82..83 (1 B) : pop_tier = 1..=4 (xác định hạn mức ưu tiên)
 83..91 (8 B) : max_cum_lamports= Trần SOL lũy kế tối đa trong 24h Window
 91..99 (8 B) : vph_millis = VPH xác minh của ví (đơn vị 0.001 giờ)
 99..106 (7 B) : expiry_ts_u56 = Hạn hiệu lực chữ ký (TTL <= 300 giây)

[2] MilestoneAttestation (162 bytes, little-endian)
 0..16 (16 B) : domain = b"METAPUMP_MILE_V1"
 16..17 (1 B) : cluster_id = 1 | 2 | 3
 17..49 (32 B) : game_registry = Pubkey của GameRegistry PDA
 49..50 (1 B) : milestone_level = m* = highest_milestone + 1
 50..54 (4 B) : build_seq_no = k > latest_seq_no
 54..86 (32 B) : build_sha256 = h_k (khác h_{k-1})
 86..118 (32 B) : base_sha256 = h_{k-1} (khớp đúng latest_build_sha256)
118..150 (32 B) : report_hash = SHA-256 báo cáo thô (VPH, Fit, Arena, BotShare)
150..151 (1 B) : build_diff_chunks = Δ_k = |S_k Δ S_{k-1}| (>= 8)  [1.7]
                 thay build_diff_bps (2 B ở 1.5/1.6) — Δ_k là số khối, <= 255 đủ
151..152 (1 B) : reserved = 0 (giữ chỗ cho θ_abs mở rộng)
152..154 (2 B) : arena_lcb_bps = LCB_0.95 * 10,000 (> 5,000 bps cho M2+)
154..160 (6 B) : expiry_ts_u48 = Unix timestamp hết hạn (đủ tới năm 10889)
160..162 (2 B) : content_files_added = số tệp .asset/.data mới so với h_{k-1} (>= 1)
                 [1.6] thay cho 2 byte cuối của expiry_ts cũ — không đổi tổng 162 B
```

**Mã băm Điều khoản Bất biến (`TermsHash` — Nguyên tắc Hiến pháp ②):** Ngay tại lệnh `create_launch`, hợp đồng tính và ghi vĩnh viễn:


```text
terms_hash = H("METAPUMP_TERMS_V1" ‖ program_id ‖ borsh(Θ) ‖ H(GATE_TABLE) ‖ deadline_schedule)
```


Không tồn tại bất kỳ instruction nào trong hợp đồng cho phép ghi đè các trường thuộc Θ hoặc terms_hash sau khi tài khoản `BondingCurve` được khởi tạo.

### 7.2. Ôtômat Quản trị Tự Khóa Tay (*Self-Binding Governance Automaton*)

Quyền nâng cấp `BPFLoaderUpgradeable` của các chương trình lõi tuân theo ôtômat hữu hạn 3 trạng thái không chu trình:

```mermaid
stateDiagram-v2
 [*] --> G0_GuardedMultisig: deploy(upgrade_auth = Squads_v4_4of7, timelock = 48h)
 G0_GuardedMultisig --> G1_QueuedUpgrade: propose_upgrade [>= 4/7 signers, sim_tests == PASS]
 G1_QueuedUpgrade --> G0_GuardedMultisig: execute_upgrade [now >= queued_at + 172,800s] / cancel
 G0_GuardedMultisig --> G2_Immutable: set_authority(None) [now >= deploy_ts + 7,776,000s (90d)]
 G2_Immutable --> G2_Immutable: Mọi lệnh upgrade đều bị SVM Runtime từ chối vĩnh viễn
```

- Ở trạng thái `G0/G1` (t < t_0 + 90 ngày): Không cá nhân nào tự nâng cấp được (cần ≥ 4/7 thành viên độc lập), không thể thực thi bí mật (hàng đợi công khai 48 giờ trên chuỗi), và không thể sửa `terms_hash` của các bond đang hoạt động.
- Ở trạng thái `G2` (t ≥ t_0 + 90 ngày): Lệnh `solana program set-upgrade-authority --final` đặt `upgrade_authority = None` ở chính tầng máy ảo Solana SVM — làm cho rủi ro `R11` (*nới Play-Gate trên hợp đồng đã triển khai*) trở nên **bất khả thi về mặt toán học và mật mã**.

---

## 8. Hệ 12 Bất biến Hình thức (`INV-01..INV-12`) & Chứng minh 6 Định lý Cốt lõi

### 8.1. Danh mục 12 Bất biến Toàn cục

Với mọi dãy giao dịch hợp lệ (tx_1, dots, tx_n) đưa Σ_0 → Σ_n:

- **`INV-01` (Bảo toàn Cung & `0%` Nền tảng):** S_curve + S_LP + S_play + S_dev = S_tot = 10^15 và S_plat ≡ 0; `mint_authority == None` ngay sau `create_launch`.
- **`INV-02` (Không Suy giảm Tích Bất biến):** Khi status = Active, luôn có X_n · Y_n ≥ K = X_0 · Y_0.
- **`INV-03` (Khả năng Thanh toán Dự trữ Thực):** Khi status = Active, số dư `CurveSolVault` thỏa lamports(vault) ≥ rent_min + R_n + F_n với R_n = Y_n - Y_0 ≥ 0 và F_n ≥ 0.
- **`INV-04` (Đồng nhất Hạch toán Token & Khóa Chặng):** Q_n = X_0 - X_n = Σ_u B_u và 0 ≤ Q_n ≤ C_m_act ≤ S_curve.
- **`INV-05` (Phả hệ Phiên bản Đơn điệu):** Với mọi v_k ghi nhận on-chain, k > k-1, ν_k >_lex ν_k-1, h_base,k = h_k-1, h_k ≠ h_k-1 và δ_k ≥ θ_diff.
- **`INV-06` (Thứ tự Cột mốc Tuần tự):** m_act chỉ tăng từng bước +1 khi tồn tại `VersionMilestone(m_act)` hợp lệ kèm LCB_0.95 > 0.50 (với m ≥ 2).
- **`INV-07` (Cô lập Lưu ký Tiền Tốt nghiệp):** Trước khi status = Graduated, không tồn tại bất kỳ token dự án nào trong ví cá nhân bên ngoài các PDA vault (không thể lách phí thoát sớm hay mở pool lậu).
- **`INV-08` (Giới hạn Hấp thụ Epoch & Trần Ví):** Với mọi ví u, B_u ≤ ω_wal; trong mọi cửa sổ e = ⌊ t / E_len ⌋, tổng lượng mua ròng không vượt η_ep.
- **`INV-09` (Đóng băng Trừng phạt khi Đình trệ):** status = Stalled ⇒ DevVestingVault.frozen = true ∧ C_dev_fee = 0.
- **`INV-10` (Liên tục Giá khi Tốt nghiệp DEX):** |P_DEX^open - P_curve^end| / P_curve^end < 1 / S_LP^sol.
- **`INV-11` (Giới hạn Gian lận Hệ thống):** Không lệnh `create_launch` mới nào được ký khi BotSharê_E > 0.08.
- **`INV-12` (Tính Bất biến Điều khoản & Quản trị):** terms_hash không đổi suốt vòng đời dự án; `upgrade_authority == None` với mọi t ≥ t_0 + T_imm.

### 8.2. Chứng minh Toán học cho 6 Định lý Cốt lõi

#### Định lý 1 (Không Suy giảm K & Chống Bào mòn Bụi — `INV-02`)
*Mọi lệnh Υ_buy và Υ_sell đều bảo toàn X_t+1 Y_t+1 ≥ K và X_t+1 Y_t+1 - K < max(X_t+1, Y_t+1).*

**Chứng minh.** Khởi tạo X_0 Y_0 = K. Giả sử X_t Y_t ≥ K.
- Với Υ_buy (khớp đủ): Y' = Y_t + Δ s > Y_t và X' = ⌈ K / Y' ⌉ ≥ K / Y', suy ra X' Y' ≥ K và X' - 1 < K / Y' ⇒ X' Y' - K < Y'. (Trường hợp khớp một phần hoàn toàn đối xứng với Y' = ⌈ K / X' ⌉ ⇒ X' Y' ≥ K.)
- Với Υ_sell: X' = X_t + Δ q > X_t và Y' = ⌈ K / X' ⌉ ≥ K / X', suy ra X' Y' ≥ K. Đồng thời do X' > X_t và X_t Y_t ≥ K, ta có K / X' < K / X_t ≤ Y_t; vì Y_t ∈ Z nên Y' = ⌈ K / X' ⌉ ≤ Y_t, tức Δ s_gross = Y_t - Y' ≥ 0. ∎

#### Định lý 2 (Khả năng Thanh toán Tuyệt đối — *Zero Collateral Deficit*, `INV-03`)
*Ở mọi bước t khi `Active`, nếu toàn bộ người nắm giữ bán sạch 100% số dư (Σ_i Δ q_i = Q_t) theo bất kỳ thứ tự nào, két sắt luôn đủ `lamports` chi trả và số dư còn lại sau khi Q_final = 0 thỏa R_final ≥ 0.*

**Chứng minh.** Bằng quy nạp, R_t = Y_t - Y_0 và Q_t = X_0 - X_t. Với bất kỳ lệnh bán 0 < Δ q ≤ Q_t, ta có X' = X_t + Δ q ≤ X_0. Từ đó:


```text
Y' = ⌈ (K)/(X') ⌉ ≥ ⌈ (X_0 Y_0)/(X_0) ⌉ = Y_0 ⇒ Δ s_gross = Y_t - Y' ≤ Y_t - Y_0 = R_t
```


Hơn nữa số tiền thực trả cho người bán thỏa Δ s_net = Δ s_gross - f_base - f_exit ≤ Δ s_gross ≤ R_t, nên không lệnh bán nào có thể làm âm R_t. Khi toàn bộ Q_t được bán hết (X_final = X_0), do làm tròn lên ở các bước trung gian có thể giữ lại Y_final ≥ Y_0, ta luôn có R_final = Y_final - Y_0 ≥ 0 (**0 thiếu hụt tài sản đảm bảo**). ∎

#### Định lý 3 (Tính Đơn điệu Giá Nghiêm ngặt)
*Định nghĩa giá giao ngay P_t = Y_t / X_t. Mọi lệnh mua có Δ q > 0 làm tăng nghiêm ngặt P_t+1 > P_t; mọi lệnh bán có Δ q > 0 và Δ s_gross > 0 làm giảm nghiêm ngặt P_t+1 < P_t.*

**Chứng minh.** Trong lệnh mua với Δ q > 0, ta có Δ s > 0 ⇒ Y_t+1 > Y_t > 0 và X_t+1 = X_t - Δ q < X_t, suy ra Y_t+1/X_t+1 > Y_t/X_t. Ngược lại trong lệnh bán với Δ q > 0 và Δ s_gross > 0, ta có Y_t+1 < Y_t và X_t+1 > X_t, suy ra Y_t+1/X_t+1 < Y_t/X_t. ∎

#### Định lý 4 (Lợi nhuận Âm Tuyệt đối của Bot Mua-Bán Vòng tròn — *Negative Bot Round-Trip*)
*Giả sử một tác nhân thực hiện lệnh mua tốn G `lamports` nhận Δ q token tại trạng thái (X_t, Y_t) rồi bán ngay lập tức Δ q token trong cùng trạng thái (không có người mua khác chen giữa). Tỷ suất lợi nhuận ròng bị chặn trên chặt bởi:*


```text
PnL_RT = (Δs_net − G) / G ≤ (1 − b_base/B_bps)·(1 − (b_base + b_exit(0,0))/B_bps) − 1 < 0
```


**Chứng minh.** Ở chiều mua: Δ s = G - ⌈ G b_base / B_bps ⌉ ≤ G(1 - b_base/B_bps), Y_1 = Y_t + Δ s, X_1 = ⌈ K / Y_1 ⌉, Δ q = X_t - X_1. Ở chiều bán ngay lập tức: X_2 = X_1 + Δ q = X_t và Y_2 = ⌈ K / X_t ⌉. Tuy nhiên theo Định lý 1, tại bước t ta đã có Y_t = ⌈ K / X_t ⌉ (hoặc Y_t ≥ ⌈ K / X_t ⌉ do tích lũy làm tròn; cụ thể Δ s_gross = Y_1 - Y_2 ≤ Y_1 - Y_t = Δ s với mọi trạng thái khởi tạo từ X_t Y_t ∈ [K, K + X_t)). Do f_base + f_exit ≥ Δ s_gross(b_base + b_exit)/B_bps, ta có:


```text
Δs_net ≤ Δs·(1 − (b_base + b_exit)/B_bps) ≤ G·(1 − b_base/B_bps)·(1 − (b_base + b_exit)/B_bps)
```


Thay số:
- Với **Hồ sơ B (`VBOND-LV`)** (b_base = 1%, b_exit = 4%): PnL_RT ≤ 0.99 × 0.95 - 1 = -5.95% (và lỗ tới -8.92% khi chịu thêm trượt giá tranh chấp khối hoặc phí hai chiều).
- Với **Hồ sơ A (`VGBC-4T`)** — **bị kẹp về trần `b_exit = 800 bps`** (bất biến §1.1): trong < 1 giờ `PnL_RT ≤ 0.99 × 0.92 - 1 = −8.92%`; trong 1–24h `−5.95%`; trong 1–7d `−2.97%`. Bot không tồn tại chiến lược tự giao dịch có lãi. ∎
  > ✅ **Đã chốt: giữ trần `b_exit ≤ 800 bps`, không nâng lên `1,100`.**
  > Con số `−12,88%` (thiết kế gốc của hồ sơ A với `b_exit = 11%`) vẫn được nhắc như **cận lý thuyết** —
  > hữu ích để thấy ý đồ ban đầu — nhưng **không phải con số cài được**. Ba lý do không nâng trần:
  > (i) `1,100` vượt trần mà chính YP đặt ở §1.1 ⇒ mâu thuẫn nội tại, không phải tham số;
  > (ii) bot **chờ qua 7 ngày** là thoát phí ở **cả hai** mức (chỉ chịu `1% + 1% = −1,99%`), nên nâng trần
  > **không chặn thêm được gì** — nó chỉ làm người chơi thật đổi ý trong giờ đầu thiệt thêm `2,85` điểm %
  > (≈ `$68`/launch ở quy mô `76 SOL`);
  > (iii) mục tiêu thật là *"bot không lướt sóng được trong ngày đầu"*, và `800 bps` đã đạt mục tiêu đó.

#### Định lý 5 (Tính Bất biến theo Thứ tự Rút khi `Ragequit` — *Bank-Run Immunity*)
*Khi status = Stalled với tổng quỹ W_0 = R_0 + F_0 và tổng cung lưu hành Q_0, với bất kỳ người nắm giữ nào rút trước một lượng q_1 nhận r_1 = ⌊ q_1 W_0 / Q_0 ⌋, tỷ giá hoàn vốn dành cho người rút sau **không bao giờ giảm** (và chênh lệch do làm tròn số nguyên tối đa 1 lamport).*

**Chứng minh.** Vì r_1 = ⌊ q_1 W_0 / Q_0 ⌋ ≤ q_1 W_0 / Q_0, tổng quỹ còn lại W_1 = W_0 - r_1 trên cung còn lại Q_1 = Q_0 - q_1 > 0 thỏa:


```text
(W_1)/(Q_1) = (W_0 - r_1)/(Q_0 - q_1) ≥ (W_0 - q_1 W_0 / Q_0)/(Q_0 - q_1) = (W_0)/(Q_0)
```


Đồng thời do r_1 > q_1 W_0 / Q_0 - 1, người thứ hai có số dư q_2 nhận r_2 = ⌊ q_2 W_1 / Q_1 ⌋ ≥ ⌊ q_2 W_0 / Q_0 ⌋ và r_2 < q_2 W_0 / Q_0 + q_2 / Q_1 ≤ q_2 W_0 / Q_0 + 1. Như vậy người rút chậm không bao giờ bị thiệt so với người rút sớm — triệt tiêu hoàn toàn động cơ tháo chạy hoảng loạn (*bank-run*). ∎

#### Định lý 6 (Khả năng Thanh toán & Liên tục Giá khi Tốt nghiệp DEX — `INV-10`)
*Tại điểm tốt nghiệp (Q_end = S_curve), cả hai hồ sơ `VGBC-4T` và `VBOND-LV` đều thỏa S_LP^sol < R_end (tự tài trợ 100% thanh khoản DEX từ chính két sắt mà không cần nạp thêm SOL) và sai lệch giá ≤ `X_end/(S_LP·Y_end)` = `1,62 × 10⁻¹¹` (A) / `6,95 × 10⁻¹¹` (B).*

**Chứng minh.** Điều kiện S_LP^sol ≤ R_end tương đương S_LP·Y_end / X_end ≤ Y_end − Y_0, hay S_LP / (X_0 − S_curve) ≤ 1 − (X_0 − S_curve)/X_0 = S_curve/X_0:
- Với `VGBC-4T`: (150)/(965 - 700) = (150)/(265) ≈ 0.5660 < (700)/(965) ≈ 0.7254 ⇒ S_LP^sol = 61.836953 SOL < 79.245283 SOL (Δ R_surplus = 17.408330 SOL > 0).
- Với `VBOND-LV`: (50)/(1073 - 600) = (50)/(473) ≈ 0.1057 < (600)/(1073) ≈ 0.5592 ⇒ S_LP^sol = 14.387943 SOL < 76.109937 SOL (Δ R_surplus = 61.721994 SOL > 0). ∎

---

## 9. Phân tích An toàn Kinh tế & Cận Dưới Chi phí Thao túng

Một cơ chế mở khóa theo phiên bản chỉ an toàn kinh tế (*incentive-compatible*) khi chi phí làm giả điều kiện vượt cổng lớn hơn lợi ích tối đa kẻ tấn công có thể rút ra:


```text
C_corrupt(m) > V_extract^max(m), ∀ m ∈ 1, 2, 3, 4
```


1. **Tấn công Thuê Trại Nhấp chuột (*Human Click-Farm Wash-Playing*) để Mở `M2`:**
 - Để vượt `M2`, studio gian lận cần ≥ 500 phiên người thật từ các tài khoản có lịch sử đa game sạch (ρ_u cao, BotSharê ≤ 0.08, RatingTrust ≥ 0.85) chơi tích cực > 3 phút cộng ≥ 50 trận đấu mù Arena thắng với LCB_0.95 > 0.50, đồng thời vượt qua lấy mẫu hậu kiểm `0.5%`.
 - Ngay cả nếu lách qua `M2`, nhà phát triển nhận được **`0 SOL` giải ngân trực tiếp** (`DevVestingVault` chỉ rút được sau khi hoàn tất `M4` và qua duyệt con người `HITL` tại `M3/M4`!), và phí giao dịch tối đa tích lũy trên chặng `M2` (`15.59 SOL` dự trữ) chỉ đạt ≈ 0.05–0.15 SOL (`~8–25`) — đồng thời bị **tịch thu 100%** nếu sau 90 ngày không vượt được `M3`! Suy ra E[Pi_wash] = V_extract^max(M_2) - C_corrupt(M_2) < 0.
2. **Tấn công Tự Mua Đẩy Tốt nghiệp (*Self-Pumping to Graduation*):**
 - Khác với sàn không cổng (nơi kẻ tấn công tạo token giả, tự mua đủ đường cong rồi xả trên DEX), trên MetaPump kẻ tấn công *(a)* không thể tự chuyển chặng `M1 → M4` bằng tiền vì cổng kiểm tra `VPH` & `Arena` chứ không kiểm tra số SOL nạp vào; *(b)* chịu phí giao dịch trên toàn bộ vòng vốn tự quay; và *(c)* phần S_LP bị khóa cứng nên không thể rút ruột thanh khoản (*LP rug-pull*).
3. **Tấn công Mua Chặn Đầu Khối 0 (*Block-0 Sniper & Multi-Wallet Bundling*):**
 - Trong 24 giờ đầu mỗi chặng, lệnh `buy_public` bị khóa cứng ở tầng hợp đồng; lệnh `buy_priority` đòi hỏi `PopBuyAttestation` gắn với `VPH` thật. Nhờ `INV-07` (`BuyerPosition` không chuyển nhượng trước `M4`) và giới hạn Epoch `600s`, bot không thể dùng Jito bundle gom 50 ví ảo trong 1 slot để thâu tóm cung giá đáy.

---

## 10. Mô hình Vi mô Hạ tầng `VPH`, Độ nhạy Quảng cáo & Điều kiện Sống sót Xuyên Chu kỳ

Gọi V_w là tổng `VPH` xác minh mỗi tuần, α_m = 52 / 12 ≈ 4.33 số tuần trung bình mỗi tháng (V_m = α_m V_w), C_infra(V_m) = C_0 + c_var V_m là chi phí hạ tầng máy chủ hàng tháng (nhờ Cloudflare R2 miễn phí băng thông tải ra, c_var tiến sát chi phí ghi telemetry). Tại điểm chuẩn GA Phase 1 (V_w = 120,000, C_infra = $1,230/tháng):


```text
c_infra^(1000) = (1/1,000) · C_infra · α_m · V_w = (1/1,000) × 1,230 / 519,600 = 2.3672 ≈ **2.37 USD / 1,000 VPH**
```


Với thời lượng phiên trung bình d_sess (phút), tần suất quảng cáo thực lấp i_sess = n_slot · p_opt · f_fill (lượt hiển thị/phiên), giá `eCPM` pha trộn (USD) và tỷ lệ giữ lại của cổng σ_portal ∈ [0.30, 0.50] (với σ_direct = 0 cho traffic studio tự mang về), doanh thu quảng cáo gộp và ròng trên mỗi `1,000 VPH` là:


```text
r_ad,gross^(1000) = i_sess · (d_sess / 60) · eCPM, r_ad,net^(1000) = σ_portal · (1 − ω_direct) · r_ad,gross^(1000)
```


Kiểm tra với d_sess = 8 phút (60/8 = 7.5 phiên/VPH): tại đáy thận trọng (i_sess = 0.32, eCPM = 1.00) ⇒ r_{text{ad,gross}}^{(1000)} = 2.40 (chênh lệch trên hạ tầng +0.03); tại mức trung vị toàn cầu(i_{text{sess}} = 1.00, mathrm{eCPM} = 10.00) ⇒ r_ad,gross^(1000) = 75.00(chênh lệch trên hạ tầng+72.63).

**Điều kiện Sống sót Mùa đông Crypto (*Zero-Crypto-Volume Survival Condition*):** Công ty miễn nhiễm hoàn toàn với chu kỳ suy thoái tài sản số khi dòng tiền pháp định tự trang trải toàn bộ chi phí vận hành cố định lẫn biến đổi (C_infra + C_OpEx) ngay cả khi khối lượng giao dịch on-chain V_chain → 0:


```text
R_fiat(t) = (V_m(t) / 1,000) · r_ad,net^(1000) + R_B2B(t) ≥ C_infra(t) + C_OpEx(t)
```


Trong mô hình 4 năm của MetaPump, bất đẳng thức này đạt được toàn phần ở Năm 4 (R_fiat = 25.0text{M} > C_{text{total}} = 24.0M).

---

## 11. Ngân sách Compute Units (`CU`), Phí Thuê Bộ nhớ (`Rent`) & Đường ống Telemetry

### 11.1. Kích thước Tài khoản PDA & Tiền Ký quỹ Miễn Thuê (`Rent-Exempt Minimum`)

Theo công thức chuẩn của Solana Runtime rent_min(L) = (128 + L) × 6,960 lamports:

| Tài khoản PDA | Chương trình | Kích thước L (Bytes, gồm `8 B` discriminator) | Ký quỹ `Rent-Exempt` (`lamports`) | Quy đổi (`SOL`) |
|---|---|---|---|---|
| `RegistryConfig` | `metapump_registry` | `74 B` | `1,405,920` | `0.001406 SOL` |
| `GameRegistry` | `metapump_registry` | `103 B` | `1,607,760` | `0.001608 SOL` |
| `VersionMilestone` | `metapump_registry` | `158 B` | `1,990,560` | `0.001991 SOL` |
| `CurveConfig` | `metapump_curve` | `128 B` | `1,781,760` | `0.001782 SOL` |
| `BondingCurve` | `metapump_curve` | `368 B` | `3,452,160` | `0.003452 SOL` |
| `BuyerPosition` | `metapump_curve` | `100 B` | `1,586,880` | `0.001587 SOL` |
| `DevVestingVault` | `metapump_rewards` | `234 B` | `2,519,520` | `0.002520 SOL` |
| `RewardEpoch` | `metapump_rewards` | `118 B` | `1,712,160` | `0.001712 SOL` |
| `UserClaimState` | `metapump_rewards` | `89 B` | `1,510,320` | `0.001510 SOL` |

Tổng tiền ký quỹ tạo 4 PDA lõi khi khởi chạy một dự án mới chỉ là **`9,570,000 lamports` (`0.009570 SOL` ≈ 1.44@ `150/SOL`)** — làm cho các đợt tài trợ phiên bản quy mô nhỏ của studio indie hoàn toàn khả thi về mặt kinh tế.

### 11.2. Ngân sách Compute Units (`CU`) & Giới hạn Gói tin `1,232 Bytes`

| Lệnh Thực thi | Cận trên `CU` Ước tính | Kích thước Transaction | Ghi chú Kỹ thuật |
|---|---|---|---|
| `Ed25519SigVerify` + `buy_priority` | ≤ 48,000 CU | ≈ 690 B ≤ 1,232 B | Chữ ký `64 B` + khóa `32 B` + thông điệp `106 B` nằm gọn trong 1 gói UDP không cần ALT. |
| `buy_public` / `sell` | ≤ 28,000 CU | ≈ 380 B ≤ 1,232 B | Thuần số học `u128` + 1–3 lệnh chuyển lamports hệ thống, phí mạng < $0.002. |
| `trigger_stall` / `ragequit` | ≤ 42,000 CU | ≈ 440 B ≤ 1,232 B | Kèm 1 CPI đóng băng `DevVestingVault` hoặc đốt token SPL Token-2022. |
| `graduate_to_dex` | ≤ 220,000 CU | Dùng Versioned Tx `v0` + ALT | **~140k** cho phần MetaPump tự thực thi; **~220k** là tổng cộng dồn khi tính cả CU mà CPMM bên ngoài (Meteora DAMM v2 / Raydium) tiêu cho khởi tạo pool + khoá LP NFT — cả hai nằm dưới trần `1.400.000 CU`/transaction. Xem `instructions.md §B5`. |
| `claim_stream_reward` | ≤ 38,000 CU | ≈ 780 B *(cây 2^16 lá)* | Xác minh nhánh Merkle độ sâu ≤ 16 (`512 B` proof) + 1 CPI chuyển Token-2022. |

### 11.3. Phân tách Đường ống Telemetry (`90%` Lưu lượng)

Với N_ccu người chơi đồng thời và chu kỳ nhịp tim Δτ = 15 s, lưu lượng sự kiện đo lường đạt λ_tel = N_ccu / 15 sự kiện/giây (ở N_ccu = 30,000 ⇒ λ_tel = 2,000 req/s, chiếm >90% tổng lưu lượng ghi). Để không bao giờ làm nghẽn cơ sở dữ liệu giao dịch PostgreSQL, toàn bộ nhịp tim được đẩy vào hàng đợi bộ nhớ đệm kiểu luồng (*Redis/Valkey Streams*) và ghi theo lô (*batch insert* mỗi 1–5 s) sang kho phân tích cột (*ClickHouse / partitioned OLAP*), chỉ xuất bản các tổng hợp `VPH` và gốc Merkle hàng giờ sang lớp giao dịch.

---

## 12. Kiểm chứng Mô phỏng Tái lập (`S1–S9` + `10,000` Fuzz Ops), Vị từ Pháp lý & Phép chiếu Fallback

### 12.1. Kết quả Thực thi Bộ Kiểm chứng Hình thức (`python3 scripts/check_yellowpaper_math.py`)

Mọi độc giả và kiểm toán viên có thể tái lập chính xác 100% kết quả dưới đây bằng lệnh `python3 scripts/check_yellowpaper_math.py` (hạt giống ngẫu nhiên tất định `seed = 20261119`):

| Mã Kịch bản | Mục tiêu Kiểm chứng | Kết quả Đo Chính xác trên Số nguyên `u128` | Trạng thái |
|---|---|---|---|
| **`S1`** | Bot mua `1 SOL` rồi bán ngay cùng khối (Δ t = 0) | `VBOND-LV`: **`−5.95%`** (phí bán `1%+4%`) · `VGBC-4T` **ở trần `800 bps`**: **`−8.92%`**. *(Thiết kế gốc ghi `−12.88%` với `b_exit = 11%` — **cận lý thuyết, không cài được**, đã bị kẹp về trần.)* | **PASS** |
| **`S2`** | Người chơi mua sớm & giữ tới điểm tốt nghiệp, **bán vào pool DEX** | `VGBC-4T`: R_grad = 79,245,283,019 (`13.26×`) → bán DEX **`+268%`** · đánh dấu `+401%` · `VBOND-LV`: R_grad = 76,109,936,576 (`5.15×`) → cùng cơ chế. **Không dùng `+383%`** — đó là `sol_out(tk, S_curve)` giả định vault còn 136,11 SOL, trong khi vault = 0 sau graduation | **PASS** |
| **`S3`** | Di chuyển thanh khoản DEX `0%` chênh giá | `VGBC-4T`: sai lệch **`1.13 × 10⁻¹¹`** · `VBOND-LV`: sai lệch **`3.45 × 10⁻¹¹`** (S_LP^sol = `14.387943 SOL`, thặng dư `ΔR = 61.721994 SOL` — **không phải escrow**; escrow theo canon repo = `60.199795 SOL`) | **PASS** |
| **`S4`** | Hàm thưởng lõm `PoPW` chống độc quyền (γ = 0.65, φ_max = 0.05) | Cá voi chiếm `20.0%` tổng `VPH` nhận đúng **`5.00%` pool**; tổng phân bổ Σ_u s_u = 1.000000 | **PASS** |
| **`S5`** | Cưỡng chế trần ví `5%` & giới hạn Epoch `600s / 10%` | Cá voi nạp `50 SOL` bị chặn đúng ở `30M` token; ví thứ 3 trong cùng `600s` bị chặn ở `0`, mở lại tại t = 1,201 s | **PASS** |
| **`S6`** | Thanh lý sạch `100%` đường cong bởi 25 người dùng | Q_final = 0, R_final ≥ 0 lamports — **0 thiếu hụt tài sản thế chấp** | **PASS** |
| **`S7`** | `Stall`, đóng băng Creator & `Ragequit` đảo thứ tự rút | `creator_vest_frozen == true`, `creator_fee == 0`; chênh lệch đảo thứ tự Alice/Bob đúng **`1 lamport`** | **PASS** |
| **`S8`** | Miễn phí thoát sớm khi đồng hành qua phiên bản mới | Mua ở `M1`, bán sau khi mở `M2` (60 s): phụ phí phạt = **`0 bps`** | **PASS** |
| **`S9`** | Tấn công bào mòn bụi `1,000` lệnh siêu nhỏ (`1,000 lamports`) | Lợi nhuận lũy kế kẻ tấn công = **`−20,000 lamports` < 0** (két sắt không mất 1 `lamport`) | **PASS** |
| **`FUZZ`** | **`10,000` phép toán ngẫu nhiên** (mua/bán/mở mốc/stall/ragequit) | **`0` vi phạm bất biến `INV-01..INV-08`** · `0` cơ hội arbitrage · giá đơn điệu `100%` | **PASS** |

### 12.2. Vị từ Tuân thủ Pháp lý (`05/2025/NQ-CP`) & Phép chiếu Bảo toàn `Off-Chain Fallback`

Gọi J_restricted là tập các khu vực pháp lý hạn chế chào bán tài sản mã hóa bán lẻ — trong Giai đoạn 1 bắt buộc chứa VN ∈ J_restricted để tuân thủ tuyệt đối Điều 6 **Nghị quyết số `05/2025/NQ-CP`** (hiệu lực `09/09/2025`, thí điểm 5 năm). Mọi giao dịch tương tác với Σ^curve trên Mainnet chịu vị từ cổng tuân thủ:


```text
Φ_comp(u, j_ip, j_decl) ≜ (j_ip ∉ J_restricted) ∧ (j_decl ∉ J_restricted) ∧ (¬ sanctioned(u)) ∧ (legal_opinion_signed = true)
```


Trong khi đó, cổng chơi game và đấu trường phiên bản (Σ^reg, Σ^gate) không yêu cầu Φ_comp vì hoàn toàn không phát hành hay giao dịch tài sản mã hóa. Tại bất kỳ khu vực pháp lý hoặc kịch bản chính sách nào vô hiệu hóa Σ^curve, giao thức áp dụng **phép chiếu đồng cấu trạng thái (*Fallback Projection*)** Pi_fiat:


```text
Pi_fiat(Σ_t^reg, Σ_t^gate, Σ_t^curve, Σ_t^rew, Σ_t^gov) = (Σ_t^reg, Σ_t^gate, bot, Σ_t^rev_share_usd, Σ_t^gov)
```


Trong đó toàn bộ sổ cái phiên bản `SHA-256`, phễu đo `VPH`, `BotShare`, xếp hạng đối kháng Bradley–Terry và cây Merkle kiểm chứng giữ nguyên bất biến `100%`, còn dòng giải ngân cột mốc cho studio được thay bằng hợp đồng chia sẻ doanh thu quảng cáo & tài trợ pháp định (USD) dựa trên chính các vị từ P_M1 dots P_M4.

### 12.3. Ranh giới Nhận thức & Giới hạn Hình thức của Đặc tả (*Epistemic Boundaries*)

Một Yellow Paper chuẩn mực phải chỉ rõ ranh giới giữa những gì **được chứng minh toán học** và những gì là **giả định ngoại sinh**:
1. **Được chứng minh tất định (`100%`):** Bảo toàn cung (`INV-01`), `0%` phân bổ nền tảng, khả năng thanh toán đóng không thiếu hụt (`Định lý 2`), tính đơn điệu giá (`Định lý 3`), lợi nhuận âm của bot mua-bán vòng tròn đơn lẻ (`Định lý 4`), tính công bằng thứ tự `Ragequit` (`Định lý 5`), liên tục giá DEX (gap `= r·X_end/(S_LP·Y_end) < X_end/(S_LP·Y_end)`, `Định lý 6`), và tính bất biến hợp đồng sau khi thu hồi `upgrade_authority`.
2. **Phụ thuộc giả định mật mã & phần cứng mạng:** Tính kháng va chạm của `SHA-256`, tính không thể giả mạo chữ ký `Ed25519`, tính toàn vẹn của khóa ký Oracle (bảo vệ bằng HSM/KMS tách quyền + kiểm toán công khai qua `report_hash` & cây Merkle hàng giờ), và tính sống (*liveness*) của mạng Solana.
3. **Không được bảo đảm bởi toán học (rủi ro thị trường thực):** Toán học hợp đồng **không** bảo đảm giá thị trường thứ cấp sau tốt nghiệp sẽ tăng, **không** bảo đảm thanh khoản sâu nếu nhu cầu tự nhiên thấp, và **không** bảo đảm tỷ lệ sống sót `< 50%` hay `D7 ≥ 20%` trước khi có dữ liệu vận hành thực tế.

---

### Tài liệu Tham chiếu Kỹ thuật & Tiêu chuẩn

1. Wood, G. (2014–2025). *Ethereum: A Secure Decentralised Generalised Transaction Ledger (Yellow Paper)*.
2. Adams, H., Zinsmeister, N., & Robinson, D. (2020–2021). *Uniswap v2 / v3 Core Formal AMM Specification*.
3. Bradley, R. A., & Terry, M. E. (1952). *Rank Analysis of Incomplete Block Designs: I. The Method of Paired Comparisons*. Biometrika, 39(3/4), 324–345; Weng, R. C., & Lin, C. J. (2011). *A Bayesian Approximation Method for Online Ranking (OpenSkill / Plackett–Luce)*. JMLR, 12, 267–300.
4. Akerlof, G. A. (1970). *The Market for "Lemons": Quality Uncertainty and the Market Mechanism*. Quarterly Journal of Economics, 84(3), 488–500.
5. Laurie, B., Langley, A., & Kasper, E. (2013). *RFC 6962: Certificate Transparency (Domain-Separated Merkle Hash Trees)*; Josefsson, S., & Liusvaara, I. (2017). *RFC 8032: Edwards-Curve Digital Signature Algorithm (EdDSA)*.
6. Chính phủ nước CHXHCN Việt Nam (09/09/2025). *Nghị quyết số 05/2025/NQ-CP về việc triển khai thí điểm thị trường tài sản mã hóa tại Việt Nam*.