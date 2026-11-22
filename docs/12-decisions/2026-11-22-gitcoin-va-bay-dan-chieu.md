# Gitcoin, QF, và cái bẫy dẫn chiếu đang lặp lại

**Ngày:** 2026-11-22 · **Trạng thái:** phần lớn **đúng**; 6 dẫn chiếu sai; 2 con số về cơ chế của chính repo
sai · **Liên quan:** Q37–Q40

> **Kết luận:** phần đọc Gitcoin và lập luận chống QF là **đúng và dùng được**. Nhưng bản nháp
> trích **sáu** định danh không tồn tại, và mô tả **sai hai cơ chế của chính repo** trong khi
> lập luận "đã có gì để phòng thủ". Đây là lần thứ **ba** cùng một lỗi — nên phải xử lý ở tầng
> quy trình, không phải sửa từng câu.

---

## 1. ✅ Gitcoin: đọc đúng, và bài học đúng

Các con số khớp với trang chủ tôi đọc ở lượt trước: *"directory and reference library for funding
mechanisms"*, `120+` ở mỗi mục, Protocol Guild `$100M+` · `~190` dự án, TheDAO Security Fund
`$220M+` · 01/2026–nay.

Và câu quan trọng nhất của bạn — câu tôi đồng ý hoàn toàn:

> *"Gitcoin làm thư viện được vì đã phân phối xong `$100M+`. Game9K chưa có gì để phân phối;
> làm thư viện lúc này là **tránh việc khó**."*

Đây là phát biểu đúng về **thứ tự**, và nó cùng dạng với nguyên tắc đã dùng nhiều lần trong
repo: **không được tuyên bố kết quả trước khi có cơ chế tạo ra kết quả**.

---

## 2. ❌ "M1: 15% → M2: 33% → M3: 53% → M4: 70%" — đúng số, **sai bản chất**

Bạn viết:

> *"`WHITEPAPER §54` của bạn đã có đúng cấu trúc… Mỗi mốc cần ngày dự kiến + điều kiện mở…
> giải ngân theo cột mốc"*

Ba chỗ sai:

### 2.1 `§54` không tồn tại

Whitepaper không có `§54`. Con số `15/33/53/70%` nằm ở `whitepaper-vi.md` **dòng 51** (§3, mục
③), không phải §54.

### 2.2 Đó **không phải** % giải ngân

Nguyên văn `whitepaper-vi.md` **dòng 293**:

> *"`M1–M4 = 15/33/53/70%` | **Trần cung lũy kế** của hồ sơ A, tính trên **70% curve** — **không
> phải % giải ngân escrow**. Trùng ký hiệu `M1…M4` với milestone escrow (`M0 30/40/30`).
> **Hai hệ `M` khác nhau**."*

Nghĩa là: `15/33/53/70%` là **bao nhiêu token được mở bán trên đường cong** ở mỗi chặng.
**Escrow giải ngân theo một hệ hoàn toàn khác**: `M0 30% → M1 40% → M2 30%` (dòng 281, `REQ-M5-006`).

### 2.3 Vì sao chuyện này không phải bắt bẻ

`docs/11` (whitepaper) **đã tự ghi cảnh báo** về đúng nhầm lẫn này ở dòng 293. Bản nháp lặp lại
chính nhầm lẫn đó — và nó sẽ lan vào UI:

> Hiển thị `Đã mở 33,0% cung · M2/4 · giải ngân theo cột mốc` là trộn **hai hệ `M`** trên cùng
> một dòng. Người đọc sẽ hiểu "33% tiền đã được giải ngân", trong khi đó là "33% tổng cung đã mở
> bán". Hai câu này khác nhau về hậu quả pháp lý và về kỳ vọng của nhà đầu tư.

⇒ Đề xuất **cách hiển thị đúng**: hai dòng riêng, không gộp.

```
Mở cung:     33,0% / 70% curve   ·  chặng M2/4
Giải ngân:   70% vốn escrow      ·  mốc 2/3 (M0 30% · M1 40% · M2 30%)
```

Điều kiện mở của mỗi chặng **đã có** trong `yellowpaper-formal-vi.md` (dòng 325–328: `M1` =
playtest `N_test ≥ 10`, `M4` = Global Release với `Δ_k ≥ 8` ∧ `D_7 ≥ θ_D7,C` ∧ …). Nên không
cần thêm — chỉ cần **hiển thị đúng nguồn**.

---

## 3. ❌ Bốn công cụ phòng thủ được nêu — **không có cái nào trong repo**

Bạn viết bảng "Đã có gì để phòng thủ: ✅ `sybil_cluster_id`, `input_entropy`, ALTCHA, PoP decay".

| Tên | Trong repo | Thực tế repo có gì |
|---|---|---|
| `sybil_cluster_id` | ❌ không có | Có **khái niệm** "sybil clustering" (`anti-abuse-design.md` §7) nhưng không có field/tên đó |
| `input_entropy` | ⚠️ có, nhưng | Chỉ là **một tín hiệu** trong bảng §7.1, không phải cơ chế |
| **ALTCHA** | ❌ không có | Repository **loại captcha**: *"❌ Captcha: bot giải được với giá $1/1000"* (dòng 58) |
| **PoP decay** | ❌ không có | Không có `verify_pop_decay.py`, không có "PoP decay" ở đâu |

Nghiêm trọng hơn: **ALTCHA là captcha**, mà repo đã **quyết định không dùng captcha** kèm lý do
định lượng. Trích nó như một "đã có gì để phòng thủ" là trích ngược lại quyết định đã chốt.

### 3.1 Nhưng luận điểm chính thì **đúng**

> *"QF trả tiền theo số người. Game9K trả tiền theo phiên chơi đã kiểm chứng."*

Đúng — và cơ chế thật trong repo còn rõ hơn bốn tên bạn nêu: **epoch cap hai chiều** (global 10%
+ per-wallet 5% / 10 phút), **diminishing reward** (`min(share, 0.05) + max(0, share−0.05)×0.1`),
**tier từ lịch sử chơi**, **reward cap theo `(player, version)`**.

⇒ Sửa bảng bằng **bốn tên thật** đó, không cần thêm gì mới.

---

## 4. ✅ QF: lập luận chống đúng, và phần "vẫn dùng được" là phần hay nhất

> *"Với QF, reskin **không** phải vấn đề — nó là **chiến lược tối ưu**."*

Đúng, và đây là câu sắc nhất trong bản nháp. QF thưởng theo **số người ủng hộ**, nên 50 bản
reskin mỗi bản kéo một nhóm nhỏ là **hành vi tối ưu**, không phải lỗi. Nó đụng trực tiếp Q33
(chặn reskin) — nên QF và KVU là **hai triết lý loại trừ nhau**, không thể vừa có vừa không.

Và phần bạn giữ lại — **kỷ luật công bố của QF** ("ai cũng tính lại được từ dữ liệu công khai")
— là đúng chỗ. Đó là thứ nên lấy, không phải cơ chế.

---

## 5. ✅ Câu dễ bị bỏ nhất — nhận, và nó cần mạnh hơn bản nháp

> *"Trên UI phải có: 'Kiểm định tự động, **không phải** xác nhận chất lượng sáng tạo'."*

Nhận. Nhưng nên viết mạnh hơn, vì cổng của Game9K **có** tuyên bố về chất lượng ở một chỗ khác:
`M4` yêu cầu `LCB₀.₉₅(v_k ≻ v_ref) > 0.50` — tức "phiên bản này tốt hơn phiên bản trước với độ
tin cậy 95%". Đó **là** một tuyên bố so sánh chất lượng.

⇒ Câu trên UI phải chính xác: **"Kiểm định tự động xác nhận *thay đổi* và *giữ chân*, không xác
nhận *hay/dở*."** Nếu chỉ nói "không phải chất lượng sáng tạo" thì mâu thuẫn với `LCB`.

---

## 6. 🔴 Lần thứ **ba** cùng một lỗi — phải xử lý ở tầng quy trình

Chuỗi lỗi dẫn chiếu qua các lượt:

| Lượt | Dẫn chiếu | Tồn tại? |
|---|---|---|
| 1 | `FR-POP-01` | ❌ |
| 2 | `d̄_act` (định nghĩa) | ❌ được dùng làm điều kiện cổng nhưng không có định nghĩa |
| 3 | `docs/17`, `docs/08 câu 4` | ❌ |
| 4 | `docs/14`, `docs/15`, `docs/18`, `§54`, 4 tên công cụ | ❌ |

**Sáu định danh không tồn tại trong bốn lượt.** Mỗi lần, lập luận *bên trong* thì đúng — nhưng
người phản biện không tìm được chỗ để kiểm, và đó là cách một lập luận đúng bị loại.

### 6.1 Đề xuất: một guard cho chính việc này

Repo đã có `check_adr_refs.py` (quét tham chiếu ADR). Nên mở rộng thành `check_doc_refs.py`:

```
Quét mọi `docs/NN` và `docs/NN-...` trong docs/ và README
→ lỗi nếu thư mục/tệp không tồn tại
Quét mọi mã dạng [A-Z]{2,}-[A-Z]+-?\d+  (REQ-, FR-, ADR-, NFR-)
→ lỗi nếu mã không xuất hiện ở bất kỳ tệp nguồn nào
```

**Chưa viết** — vì viết guard mà không có gì để nó bắt thì là guard giả. Nhưng đây là việc nên
làm trước lượt tiếp theo, không phải sau.

---

## 7. Quyết định cần PO

| Mã | Câu hỏi |
|---|---|
| **Q37** | UI hiển thị **hai dòng riêng** (mở cung / giải ngân escrow) thay vì một dòng gộp? |
| **Q38** | Bảng "đã có gì phòng thủ" viết lại bằng **bốn cơ chế thật** (epoch cap, diminishing, tier, reward cap)? |
| **Q39** | Câu trên UI: *"xác nhận thay đổi và giữ chân, không xác nhận hay/dở"* — chấp nhận? |
| **Q40** | Viết `check_doc_refs.py` trước lượt tiếp theo? |

---

## 8. Tự phê bình

1. **Tôi đã không kiểm `docs/14/15/18` ở lượt trước** — lần trước tôi chỉ kiểm `docs/17`. Nếu kiểm
   sớm hơn thì đã thấy cả chuỗi lỗi sớm hơn. Đó là lỗi của tôi.
2. **§2 có thể quá nặng tay.** Có thể bạn biết rõ hai hệ `M` khác nhau và chỉ viết tắt ý "hiển thị
   theo bố cục giống Gitcoin". Nhưng câu *"giải ngân theo cột mốc"* gắn liền với `%` mở cung là
   chỗ không thể đọc thành ý khác — và `whitepaper` dòng 293 đã cảnh báo đúng điều này.
3. **§3: tôi không chắc `ALTCHA` không tồn tại.** Tôi grep trong `docs/`, `sim/`, `scripts/`. Có
   thể nó nằm trong `portal/` hoặc một nhánh khác. Tôi chỉ khẳng định: **không có trong nguồn
   hiện tại của repo**.
4. **§5 — tôi có thể đọc `LCB` quá chặt.** `LCB₀.₉₅(v_k ≻ v_ref) > 0.50` là "tốt hơn với độ tin
   cậy 95%", tức **có** tuyên bố so sánh. Nếu có người giải thích `LCB` là thống kê kỹ thuật
   thuần (crash rate, không phải "hay"), thì §5 nhẹ đi.
5. **§6 (guard) chưa làm.** Tôi đề xuất chứ không viết — và tôi đã ghi rõ lý do: viết guard rỗng
   là guard giả. Nhưng điều đó cũng có nghĩa lượt này **không** đóng được lỗi đang lặp.
