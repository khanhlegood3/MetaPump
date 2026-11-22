# Nhật ký thay đổi Giao thức

> **Nhật ký này ghi thay đổi CỦA GIAO THỨC Game9K** — tham số, cổng nghiệm thu, hợp
> đồng, quy tắc. **Không** ghi thay đổi của từng game. Thay đổi của game do studio
> viết trong `versions.changelog` (bắt buộc ≥ 40 ký tự, hiển thị cho người chơi).
>
> Hai nhật ký phục vụ hai đối tượng khác nhau. Gộp chúng là sai: một bên là "giao
> thức đổi luật gì", bên kia là "game này sửa lỗi gì".

**Đối tượng đọc:** nhà đầu tư, studio, ban vận hành, và chính đội phát triển.

---

## 1. Nhật ký này KHÔNG chứa gì (đọc trước)

| Không ghi | Vì sao | Ghi ở đâu thay thế |
|---|---|---|
| Doanh thu, volume, số tiền escrow đã trả | Công bố số tài chính theo launch có thể bị đọc là thông tin tác động đầu tư. Cần luật sư xem trước — xem §5 | On-chain, ai muốn tự truy vấn |
| Thay đổi của game (`Neon Drift 1.5.0`) | Là nhật ký của studio, không phải của giao thức | `versions.changelog` |
| Số liệu đo lường (`D_7`, VPH, `Δ_k`) | Cần ≥ 50 bản nộp mới công bố được (ADR-0022 Q6) | Chưa có — ghi "chưa có dữ liệu" |
| Kế hoạch, dự định, lộ trình | Nhật ký là **đã xảy ra**, không phải **sẽ làm** | `docs/07-delivery/roadmap.md` |

---

## 2. Mỗi mục phải có đủ 4 trường

Không đủ 4 trường thì không phải mục hợp lệ — CI kiểm (xem §4).

| Trường | Nghĩa | Ví dụ |
|---|---|---|
| **Ngày** | Ngày có hiệu lực, ISO-8601 | `2026-11-21` |
| **Loại** | `params` · `gate` · `program` · `spec` · `breaking` | `params` |
| **Bằng chứng** | PR, commit, hoặc chữ ký giao dịch nếu có thay đổi on-chain | `#116`, `sig:5Kx…` |
| **Ảnh hưởng** | Ai bị ảnh hưởng, và launch đang chạy có bị không | "chưa có bond nào" |

**Quy tắc bằng chứng:** mọi con số trong một mục phải kèm nguồn kiểm được — một PR,
một tệp trong repo, hoặc một chữ ký on-chain. Không có nguồn thì **không ghi số**.
Đây là cùng nguyên tắc đã dùng cho `θ_D7,C`: hai ô không có nguồn được đánh dấu
`source: assumed` thay vì bịa số.

---

## 3. Nhật ký

### 2026-11-21 · `spec` · `yp-1.8` — Chốt Q4–Q6

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | [#117](https://github.com/lexuankhanh1612/MetaPump/pull/117) |
| **Ảnh hưởng** | Thêm danh mục 6 thể loại; `M3`/`M4` nay chạy được. Chưa có launch nào |

Thêm §4.4a danh mục `genre_id` (6 nhóm, đóng), §4.4b `θ_D7,C` neo top 25% thể loại,
§4.4c chính sách công bố. Sửa lỗi `GATE_TABLE` còn sót `δ_k ≥ 800 bps` sau `yp-1.7`.

### 2026-11-21 · `params` · `yp-1.7` — `BuildDiff` chuyển sang đại lượng tuyệt đối

| | |
|---|---|
| **Loại** | `params` |
| **Bằng chứng** | [#116](https://github.com/lexuankhanh1612/MetaPump/pull/116) · `scripts/build_diff_granularity.mjs` |
| **Ảnh hưởng** | Ngưỡng mở cột mốc đổi. Game lớn không còn bị phạt |

`δ_k` (tỷ lệ) → `Δ_k = |S_k Δ S_{k−1}|` (số khối), `θ_diff = 800 bps` → `θ_abs = 8` khối.
Đo trên 4 game thật 70 KB – 4,8 MB: thêm 50 KB cho đúng 8 khối ở cả bốn.

### 2026-11-21 · `breaking` — Đổi tên `MetaPump` → `Game9K`

| | |
|---|---|
| **Loại** | `breaking` |
| **Bằng chứng** | [#119](https://github.com/lexuankhanh1612/MetaPump/pull/119) |
| **Ảnh hưởng** | **4 domain separator đổi byte** ⇒ mọi chữ ký theo layout cũ hỏng. Chưa có bond nào |

`METAPUMP_*` → `GAME9K_*`, bump `V1`/`V10` → `V2`/`V20`. Giữ nguyên độ dài nên offset
không đổi, nhưng `terms_hash` đổi. Đây là thay đổi phá vỡ tương thích — nếu đã có
launch, phải có kế hoạch migrate.

---

## 4. Kiểm tự động

`python3 scripts/check_changelog.py` kiểm mỗi mục có đủ 4 trường, ngày theo thứ tự
giảm dần, và **không có con số tài chính** (SOL, lamports, USD) khi chưa có quyết
định ở §5. CI chạy bước này.

---

## 5. Chưa quyết — cần PO + luật sư

Ba câu hỏi dưới đây **chưa có câu trả lời trong repo**, và tôi không tự quyết:

1. **Có công bố số liệu escrow/doanh thu theo launch không?** Nếu có, cần luật sư xem
   trước khi ra mắt (xem ADR-0022 §4 về nguyên tắc công bố số của mình).
2. **Nhật ký này có phải là kênh công bố chính thức cho nhà đầu tư không?** Nếu có,
   nó cần quy trình sửa chặt hơn một PR thường.
3. **Có cần bản dịch tiếng Anh?** Nhà đầu tư Mỹ không đọc tiếng Việt.

Cho tới khi chốt, nhật ký này **chỉ ghi sự kiện giao thức** — không ghi số tiền.
