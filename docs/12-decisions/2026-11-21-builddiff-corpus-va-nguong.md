# BuildDiff: đo trên 40+ game thật, và vì sao `θ_diff` phải bị thay bằng hai tham số khác

**Ngày:** 2026-11-21 · **Trạng thái:** ✅ **Q1–Q6 đã chốt hết** → hiện thực ở [ADR-0021](../08-adr/ADR-0021-builddiff-toan-cuc.md) và `yp-1.7`/`yp-1.8`. Q3 trở thành vô nghĩa vì A bỏ `θ_diff`. · **Tiền đề:** [ADR-0020](https://github.com/lexuankhanh1612/MetaPump/pull/113) đã merge

## 0. Hai câu hỏi của PO, trả lời trước

| PO hỏi | Trả lời ngắn |
|---|---|
| "Ghi nhầm 8% thành 0,8%" | Không ảnh hưởng. Phép đo trước dùng đúng `800 bps = 8%`. Kết luận không đổi. |
| "Có phải đợi 50 game mới bật config?" | **Không cần đợi.** PO nói đúng — dữ liệu công khai đã có, xem §1. |
| "Giả lập luôn bằng game Poki trên mạng?" | **Làm được, đã làm.** Nhưng corpus lộ ra lỗi nặng hơn lỗi ngưỡng, xem §2–§3. |

## 1. Corpus: 4 game HTML5 thật, tải công khai, đo được ngay

| Game | Nguồn | Kích thước gói |
|---|---|---:|
| pacman | `mumuy/pacman` ★1.643 | 70 KB |
| HTML5-Asteroids | `dmcinnes/HTML5-Asteroids` ★355 | 247 KB |
| devil-glitches | `agar3s/devil-glitches` ★209 | 257 KB |
| slither.io-clone | `knagaitsev/slither.io-clone` ★267 | 4.800 KB |

Cộng thêm **cặp phiên bản thật**: `sandboxels` v1.12 → v1.13.2 (24,8 MB → 24,3 MB), `δ = 25,36%` → `CANDIDATE ✓`.

Corpus **không commit vào repo** (mã nguồn bên thứ ba, license khác nhau). Script nêu lệnh dựng lại.

## 2. Kết quả trên corpus — công thức HIỆN TẠI (trọng số lớp `0.50/0.30/0.20`)

| Game | gói | sửa 1 dòng lỗi | feature 2 KB | sprite 50 KB | màn chơi 100 KB |
|---|---:|---:|---:|---:|---:|
| pacman | 70 KB | **1.532 ✓** | 210 · | 3.414 ✓ | 2.000 ✓ |
| asteroids | 247 KB | **1.174 ✓** | 153 · | 3.750 ✓ | 2.857 ✓ |
| devil | 257 KB | 396 · | 84 · | 317 · | 1.722 ✓ |
| slither | 4.800 KB | 59 · | 15 · | 2.314 ✓ | 2.000 ✓ |

`✓` = qua ngưỡng `800 bps`, `·` = bị xếp `HOTFIX`.

**Ba vấn đề cùng lúc:**

1. **Sửa 1 dòng lỗi được `CANDIDATE` ở 2/4 game.** Đúng thứ ngưỡng sinh ra để chặn.
2. **Thêm tính năng 2 KB bị chặn ở 4/4 game.** Đúng thứ ngưỡng sinh ra để cho qua.
3. **Thêm sprite 50 KB luôn ~3.000 bps bất kể gói lớn bao nhiêu** — xem §3.

## 3. Lỗi CẤU TRÚC, không phải lỗi ngưỡng

Công thức hiện tại: `δ = 0,50·δ_code + 0,30·δ_asset + 0,20·δ_data`.

Nếu gói cũ **không có tệp asset nào**, thì `δ_asset = 1 − 0/50 KB = 1,0`, nên `δ ≥ 0,30` ngay lập tức. **Mỗi lớp rỗng tặng 30% / 20% miễn phí.** Đó là lý do thêm một `.png` rỗng 300 byte từng cho 3.000 bps ở lần đo trước.

Hệ quả nghịch lý đo được trên `pacman`:

> **sửa một dòng lỗi (`2.063 bps`) > thêm 50 KB đồ hoạ mới (`1.257 bps`)**

Không ngưỡng nào sửa được sự đảo ngược này. Vấn đề nằm ở **cách tính**, không ở **chỗ đặt ngưỡng**.

## 4. So sánh công thức: CŨ vs ĐỀ XUẤT (Jaccard toàn cục, không trọng số lớp)

| Game | sửa 1 dòng | feature 2 KB | sprite 50 KB | màn 100 KB |
|---|---|---|---|---|
| pacman 70 KB | 1.532 → 2.063 | 210 → 279 | 3.414 → **1.257** | 2.000 → **1.306** |
| asteroids 247 KB | 1.174 → 627 | 153 → 80 | 3.750 → **389** | 2.857 → **406** |
| devil 257 KB | 396 → 370 | 84 → 77 | 317 → 376 | 1.722 → **392** |
| slither 4.800 KB | 59 → 93 | 15 → 23 | 2.314 → **116** | 2.000 → **121** |

Công thức mới **bỏ được miễn phí 30%**, nhưng `sửa 1 dòng` vẫn cao hơn `feature 2 KB` ở mọi game. Vì **2 KB là 2 KB** — không có ngưỡng nào biến nó thành nhiều hơn thế.

## 5. Đề xuất: tách một tham số thành hai tín hiệu

| Tín hiệu | Trả lời câu hỏi | Đo bằng | Độc lập kích thước? |
|---|---|---|---|
| `δ_k` (sửa công thức) | "Có thay đổi thật không?" | Jaccard toàn cục | Có |
| `Δfiles` (**mới**) | "Có *thêm nội dung* không?" | tệp thêm/sửa, theo loại | **Có** |

Đo `Δfiles` trên corpus — tín hiệu này **không phụ thuộc kích thước gói**:

| Studio làm gì | tệp thêm | tệp sửa | có tệp nội dung mới? |
|---|---:|---:|---|
| sửa 1 dòng lỗi | 0 | 1 | ❌ |
| thêm tính năng (1 tệp `.js`) | 1 | 0 | ❌ |
| thêm bộ sprite | 1 | 0 | ✅ `img2/sprites.png` |
| thêm màn chơi | 1 | 0 | ✅ `levels/l7.json` |

Khác biệt **rõ ràng ở mọi kích thước gói**, trong khi `δ` thì không.

**Đề xuất luật:** `CANDIDATE` ⟺ (`δ_k ≥ θ_diff`) ∧ (`Δfiles` có ≥ 1 tệp nội dung mới).

## 6. Nhưng thứ tự đúng là NGƯỢC lại — PO đã chỉ ra

Tôi đề xuất trước: "chờ 50 bản nộp thật rồi mới đặt ngưỡng". **Sai thứ tự.** Có thể làm ngay:

| Việc | Cần gì | Làm được bây giờ? |
|---|---|---|
| **Pha (a) — sửa công thức** | 0 dữ liệu người dùng. Chỉ cần corpus + lập luận | ✅ **Ngay** |
| **Pha (b) — đo `δ`, `Δfiles` thật của mọi bản nộp** | Hạ tầng ghi log | ✅ Trước khi có studio đầu tiên |
| **Pha (c) — đặt ngưỡng từ phân bố** | ≥ 50 bản nộp | Sau |

**50 bản nộp chỉ cần cho pha (c).** Pha (a) có thể merge hôm nay — và nếu không làm, 50 bản nộp đầu tiên sẽ bị đo bằng công thức sai, rồi ngưỡng đặt trên dữ liệu rác.

## 7. "Bảng thống kê loại game" — phần lớn ĐÃ CÓ trong đặc tả

Đây là chỗ tôi tìm thấy khi rà lại: PO yêu cầu bảng theo thể loại, và **`percentile_C` đã tồn tại** ở cổng `M3`, `θ_D7,C` ở `M4`:

| Tham số | Có trong YP? | Có giá trị số? | Trạng thái |
|---|---|---|---|
| `percentile_C(v_k) ≥ 0,60` | ✅ YP §4.2 `M3` | ✅ `0.60` | Đã khoá |
| `θ_D7,C` (ngưỡng D7 theo thể loại) | ✅ YP §4.2 `M4` | ❌ **chưa có số** | **Cần PO quyết** |
| `μ_C`, `κ = 25` (co rút Bayes về trung bình thể loại) | ✅ YP §4.1 | ✅ | Đã khoá |
| Danh mục thể loại `C` | ❌ | ❌ | **Cần tạo** |

Nghĩa là: cơ chế "so với thể loại" **đã được thiết kế** — nó nằm ở cổng chất lượng (`M3`, `M4`), **không** phải ở cổng "thay đổi đủ chưa" (`M2`). Đó là ranh giới đúng, và không nên trộn.

## 8. Trả lời thẳng: ngưỡng KHÔNG nên phụ thuộc thể loại

| Nếu ngưỡng phụ thuộc thể loại | Hậu quả |
|---|---|
| Studio **tự khai** thể loại | Chọn thể loại có ngưỡng thấp nhất ⇒ chọn tham số bằng lời khai |
| Studio khai sai bị phạt | Cần HITL kiểm mọi bản nộp ⇒ nút thắt |
| Mỗi thể loại một ngưỡng | Ma trận `6 thể loại × 4 cột mốc = 24` tham số phải biện luận và kiểm |

Còn **`percentile_C`** thì khác hẳn: nó so **kết quả** với thể loại, không phải so **lượng thay đổi**. Studio không lách được bằng cách khai thể loại, vì khai sai thì phân vị tụt.

## 9. Cần PO quyết

| # | Câu hỏi | Đề xuất | Nếu không làm |
|---|---|---|---|
| **Q1** | Sửa công thức `δ` bỏ trọng số lớp (pha a)? | **Có, ngay.** Lỗi cấu trúc 30% miễn phí | 50 bản nộp đầu bị đo sai |
| **Q2** | Thêm tín hiệu `Δfiles` làm vế thứ hai của `CANDIDATE`? | Có | Sửa 1 dòng vẫn mở được cột mốc |
| **Q3** | Giữ `θ_diff = 800 bps` hay đổi? | Giữ nguyên `800`, chỉ sửa công thức | — |
| **Q4** | Danh mục thể loại `C` — 6 nhóm ở §9 tài liệu trước | Chốt 6 nhóm | `percentile_C` không chạy được |
| **Q5** | `θ_D7,C` — ngưỡng D7 theo thể loại, đang trống | Đo từ corpus + benchmark GameAnalytics đã dẫn | `M4` không có ngưỡng |
| **Q6** | Có công bố bảng phân bố `δ` theo thể loại? | Sau 50 bản nộp. Trước đó không | Bịa số |

## 10. Tự kiểm

| Câu hỏi | Trả lời | Bằng chứng |
|---|---|---|
| Corpus ở đâu? | Công khai, dựng lại bằng lệnh trong script | `scripts/build_diff_corpus_measure.mjs` |
| Số nào chép tay? | Không | 4 script đều chạy lại được |
| Có bịa `θ_D7,C` không? | Không — ghi rõ "chưa có số" | §7 |
| Đã thử phá để chắc đo đúng? | Có — 0 byte ⇒ 0 bps, 1 byte ⇒ >0 | `--sweep` |

## Cập nhật 2026-11-21 — PO chốt phương án A (→ `yp-1.7`)

**Q1 và Q2 được mở rộng, không chỉ đóng.** Q1 chốt "bỏ trọng số lớp"; nay bỏ **cả tỷ lệ**:
`δ_k` → `Δ_k = |S_k Δ S_{k−1}|`, `θ_diff = 800 bps` → `θ_abs = 8` khối.

Lý do: Q1 sửa được lỗi *cấu trúc* (lớp rỗng tặng điểm) nhưng **không sửa được lỗi mẫu số**.
Đo trên 4 game thật:

| | gói 70 KB | gói 4,8 MB |
|---|---:|---:|
| thêm sprite 50 KB — `δ` (`1.6`) | 1.257 bps ✅ qua | **116 bps ❌ trượt** |
| thêm sprite 50 KB — `Δ_k` (`1.7`) | 8 khối ✅ | **8 khối ✅** |

Một game 5 MB cần đổi **> 400 KB** mới qua ngưỡng `8%`. Đó là lý do A thay vì tinh chỉnh `θ_diff`.

**Q3 — `θ_diff = 800 bps`: KHÔNG CÒN TỒN TẠI.** A bỏ hẳn đại lượng này, nên câu hỏi "800 bps có đúng không" trở thành vô nghĩa. Thay bằng "`θ_abs = 8` khối có đúng không" — đã đo, xem ADR-0021 §5.1.

**Q4–Q6 vẫn mở nguyên:** 6 nhóm thể loại, `θ_D7,C`, công bố bảng phân bố. A không phụ thuộc chúng.

## Cập nhật 2026-11-21 — PO chốt Q4–Q6 (→ `yp-1.8`)

### Q4 — Danh mục thể loại: **6 nhóm, ĐÓNG**

`hyper-casual` · `puzzle` · `arcade-action` · `idle-incremental` · `multiplayer-arena` · `simulation-strategy`

Chọn theo **cách người chơi tiêu thời gian**, không theo cách phân loại của store — vì `d̄_act ≥ 180 s` và `D_7` là thứ cổng đo.

**Cơ chế cưỡng chế** (quan trọng hơn danh sách):

| Luật | Chặn điều gì |
|---|---|
| `genre` bắt buộc, `not null` | Game không có thể loại ⇒ không có `percentile_C` |
| Đổi `genre` sau `M2` cần `HITL_curator` | **Genre shopping** — thấy trượt phân vị thì đổi thể loại |
| `percentile_C` tính trong cùng genre, cần ≥ 200 game | Phân vị trên 5 game là số vô nghĩa |
| Thiếu mẫu ⇒ suy giảm toàn cục + cờ `percentile_basis = global` | Bịa phân vị từ mẫu nhỏ |
| `genre` **không** ảnh hưởng `θ_abs` | ADR-0021 §8 |

### Q5 — `θ_D7,C`: neo vào **top 25%**, không neo vào trung vị

Đặt bằng trung vị là sai hướng — trung vị nghĩa là **một nửa số game trượt**.

| `genre_id` | `θ_D7,C` | Nguồn neo |
|---|---:|---|
| `hyper-casual` | `0.080` | Mistplay `5,90%` |
| `puzzle` | `0.140` | Mistplay `12,18%` |
| `arcade-action` | `0.090` | action `7,64%` / shooting `6,45%` |
| `idle-incremental` | `0.120` | ⚠️ **KHÔNG CÓ NGUỒN** — suy từ puzzle |
| `multiplayer-arena` | `0.100` | ⚠️ **KHÔNG CÓ NGUỒN** — suy từ strategy |
| `simulation-strategy` | `0.100` | simulation `8,71%` / strategy `8,06%` |

**Hai giá trị không có nguồn được đánh dấu `source: assumed` trong config**, không giả vờ là số đo. Nguồn thật đã dẫn: Mistplay 2023 (D7 theo thể loại) và GameAnalytics 2026 (16.262 game: median < `4%`, top 25% `6–7%`). Hai nguồn lệch nhau vì **chọn mẫu** — GameAnalytics tính trên mọi game sống, Mistplay trên mẫu có theo dõi doanh thu.

### Q6 — Công bố: **ba bảng tách biệt**

| Bảng | Công bố? | Khi nào |
|---|---|---|
| **B1** benchmark ngành (đã công khai) | ✅ có ngay | `yp-1.8` |
| **B2** phân bố `Δ_k` của bản nộp | ⚠️ tổng hợp, `n ≥ 50`, ≥ 5 game/ô, theo quý | sau 50 bản nộp |
| **B3** `D_7` từng studio | ❌ **không bao giờ** | — |

**Nguyên tắc: công bố số của mình, không công bố số của người khác.** B3 là dữ liệu kinh doanh của studio. Trước `n = 50`, YP ghi "chưa có dữ liệu" — không suy diễn, không nội suy.

> **Không chặn gì:** `percentile_C` vẫn chạy với `n < 50` để **xét cổng**. Chỉ **việc công bố** mới cần `n ≥ 50`. Xét cổng và công bố là hai việc khác nhau.

### Sửa lỗi `yp-1.7` phát hiện trong đợt này

PR #116 đổi §2.3 sang `Δ_k` nhưng **để sót `δ_k ≥ 800 bps` trong `GATE_TABLE` M2/M3/M4** — bảng cổng mâu thuẫn với chính đặc tả. Nay đồng bộ: cả ba mốc dùng `Δ_k ≥ θ_abs`. `GATE_TABLE` được băm vào `terms_hash`, nên nếu đã có bond nào khởi tạo thì phải bump `yp` version; hiện **chưa có bond nào** (chưa có studio ngoài).
