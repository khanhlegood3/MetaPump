# Học cơ chế `Arena` từ mã nguồn mở của chính họ

**Ngày:** 2026-11-18 · **Trạng thái:** ghi chú kỹ thuật, **không phải** quyết định
**Liên quan:** [`ADR-0026`](../08-adr/ADR-0026-agent-sdk-preact-quy-trinh-dev.md) · [`ai-agile-adoption.md`](ai-agile-adoption.md) · Q56–Q58 · Q61
**Ngày đo số liệu:** 2026-11-18, qua GitHub API (ghi ở §1)

> Câu hỏi gốc: *"Tham khảo các repo open-source tạo ra Arena.ai để học cách áp dụng logic
> tuần tự mà Agent trả lời các câu chat."*
>
> Tài liệu này trả lời **hai** câu, và tách chúng ra vì chúng khác nhau:
>
> 1. Agent của Arena **xếp hạng** câu trả lời thế nào (§3–§5) — cái này **học được**, vì mã mở.
> 2. Agent của Arena **sinh** câu trả lời theo trình tự nào (§6) — cái này **KHÔNG học được**,
>    vì mã đó **không mở**. Tôi ghi rõ chỗ nào là suy đoán.

---

## 0. Trả lời ngắn

| Học được gì | Từ repo nào | Áp vào đâu ở repo này |
|---|---|---|
| **Ẩn danh + hoán vị ngẫu nhiên hai bên** | `lm-sys/FastChat` | Cách trình bày phương án cho PO quyết, không để thứ tự ảnh hưởng lựa chọn |
| **Bảng lý do loại vote** (`leaked_identity`, `bothbad`, `unfinished`…) | `lm-sys/FastChat` | Trace của gate phải ghi **vì sao loại**, không chỉ ghi "loại" |
| **Tie = 0.5, both_bad = 0.5** (khai báo tường minh) | `Arena-OSS/arena-rank` | Mọi phép so sánh phải nói rõ tie tính là gì |
| **CI từ Hessian + hiệu chỉnh cỡ mẫu hiệu dụng (ESS)** | `Arena-OSS/arena-rank` | Đừng xếp hạng khi `n` nhỏ; báo khoảng tin cậy, không chỉ điểm |
| **Sửa thiên lệch do một người vote quá nhiều** | cả hai | Đừng để một reviewer duy nhất quyết cả bảng |
| Agent **sinh** câu trả lời theo bước | ❌ **không mở** | Không suy ra được. Xem §6 |

---

## 1. Cái gì thật sự mở nguồn — đo, không đoán

Phải nói rõ trước, vì câu hỏi dễ dẫn tới một kết luận sai: **"Arena.ai" không có repo nào
tên là `arena`.** Tôi đã tìm và không thấy. Lịch sử: Chatbot Arena (LMSYS, 2023) → LMArena
(2024) → **Arena** (2026-01-28), `lmarena.ai` chuyển hướng về `arena.ai`.

Phần **mở** là phần **đánh giá**; phần **sản phẩm đang chạy** thì đóng.

| Repo | ★ | License | Push cuối | Là gì |
|---|---|---|---|---|
| `lm-sys/FastChat` | 39.550 | **Apache-2.0** | 2026-05-01 | Nền tảng hội thoại + **arena gốc** (Chatbot Arena). Bản phát hành mới nhất vẫn là `v0.2.36`, 2024-02-11 |
| `Arena-OSS/arena-rank` | 126 | **Apache-2.0** | 2026-11-20 | **Phương pháp bảng xếp hạng hiện hành** (`pip install arena-rank`) |
| `Arena-OSS/arena-hard-auto` | 1.087 | **Apache-2.0** | 2026-11-20 | Benchmark tự động, tương quan cao với bảng người chấm |
| `lm-sys/RouteLLM` | 5.725 | Apache-2.0 | 2024-08-10 | Định tuyến model theo chi phí/chất lượng |
| `lm-sys/lm-sys.github.io` | 104 | **NOASSERTION** | 2026-11-20 | Trang web + blog. ⚠️ **Không** dùng được — license không rõ |

**Điều phải nói thẳng:** mã **đang chạy** trên arena.ai là **đóng**. `FastChat` là một
implementation **thật** nhưng **cũ hơn** nền tảng đang chạy hơn hai năm. `arena-rank` mới là
phương pháp xếp hạng hiện hành, và nó chỉ là **thư viện tính điểm** — không có giao diện,
không có vòng lặp agent.

> ⇒ Học từ `arena-rank` là học **cách chấm**, không phải **cách sinh**. Đừng trộn hai thứ.

---

## 2. Ranh giới license — đọc trước khi chép bất cứ dòng nào

Cả ba repo dùng được đều **Apache-2.0**. Điều đó **không** có nghĩa là chép code vào repo này.

| Việc | Được? | Vì sao |
|---|---|---|
| Đọc mã, viết lại cơ chế bằng lời của mình | ✅ | Đây là toàn bộ tài liệu này |
| Chép nguyên hàm vào `scripts/` | ❌ | Phải kèm `NOTICE` + giữ header Apache-2.0. Repo này chưa có `NOTICE` |
| Viết lại từ đầu, dựa trên mô tả | ✅ | Chọn cách này |
| Dùng `pip install arena-rank` làm dependency | ⚠️ | Kéo theo `jax` + `pandas`. Chưa cần — xem Q61 |

Tiền lệ đã có: [`ADR-0016`](../08-adr/ADR-0016-license-compliance.md) loại AGPL và
"không có license". `lm-sys.github.io` rơi vào nhóm **NOASSERTION** ⇒ **không đụng**, cùng
lý do như `theshaneobrien/tickle` trong [`docs/10-opensource`](../10-opensource/README.md) §1.

---

## 3. Cơ chế #1 — ẩn danh **và** hoán vị: hai thứ khác nhau

Đây là chỗ nhiều người đọc lướt và hiểu sai. `FastChat` làm **hai** việc riêng biệt:

```python
# fastchat/serve/gradio_block_arena_anony.py:56 — chế độ ẩn danh
def load_demo_side_by_side_anony(models_, url_params):
    ...
    selector_updates = [gr.Markdown(visible=True), gr.Markdown(visible=True)]
```

```python
# fastchat/serve/gradio_block_arena_anony.py:262 — hoán vị
    swap = np.random.randint(2)
    if swap == 0:
        return chosen_model, rival_model
    else:
        return rival_model, chosen_model
```

| Cơ chế | Chặn cái gì | Nếu thiếu |
|---|---|---|
| **Ẩn danh** (không hiện tên) | Thiên lệch theo **thương hiệu** | Người chấm biết "đây là GPT" ⇒ chấm khác đi |
| **Hoán vị** (`swap`) | Thiên lệch theo **vị trí** (A hay B) | Người chấm có xu hướng chọn bên trái/bên trên |

Hai thứ này **không thay thế nhau**. Ẩn tên mà không hoán vị vẫn còn thiên lệch vị trí — và
ngược lại. Điểm đáng chú ý: việc hoán vị nằm ở **phía server chọn cặp**, không phải ở giao diện.
Giao diện chỉ hiển thị "Model A" / "Model B"; nó **không biết** bên nào là bên nào.

### Áp vào repo này

Cổng P0x hiện trình bày **một** phương án rồi hỏi PO "ký hay không". Đó là **không** ẩn danh
và **không** hoán vị — nên nó không chống được thiên lệch.

**Đề xuất hẹp (Q61):** ở những quyết định có ≥ 2 phương án thật, signoff trình bày chúng
**không kèm nhãn "phương án của AI"**, và **thứ tự xáo theo seed** ghi trong trace. Không làm
điều này cho quyết định chỉ có một đường — sẽ thành hình thức vô nghĩa.

---

## 4. Cơ chế #2 — bảng **lý do loại**, không phải chỉ đếm

`clean_battle_data.py:156` khai báo một `count_dict` với 8 khoá, mỗi khoá là **một lý do loại**:

```python
count_dict = {
    "anony": 0, "invalid": 0, "leaked_identity": 0, "banned": 0,
    "error": 0, "unfinished": 0, "none_msg": 0, "exclude_model": 0,
}
```

Và mỗi lần loại đều `continue` **sau khi** đã tăng bộ đếm tương ứng
(`clean_battle_data.py:247`–`263` — bốn `continue` ứng với bốn khoá cuối). Cuối lượt nó in ra phân bố, nên **tỉ lệ loại vì từng lý do
là số đo được**, không phải chuyện kể.

Hai chi tiết đáng học:

1. **`leaked_identity` là một lý do loại riêng.** Nếu model tự xưng "tôi là GPT-4" giữa cuộc,
   vote đó bị **loại**, không phải bị sửa. Ẩn danh bị phá ⇒ dữ liệu mất giá trị, không phải
   "hơi nhiễu".
2. **`bothbad_vote` → `tie (bothbad)`** (`clean_battle_data.py:151`). Hai cách "không bên nào
   thắng" được **gộp về cùng một nhãn** nhưng **tên nhãn ghi lại nguồn gốc**. Không xoá thông
   tin, chỉ gộp để tính điểm.

### Áp vào repo này

`docs/gates/P0x-signoff.md` hiện chỉ có tick ✅/❌. Nó **không** ghi được vì sao một mục bị
từ chối theo cách đếm được. Đó là lý do `check_gates.py` chỉ kiểm được **cấu trúc**, không
kiểm được **chất lượng**.

**Đề xuất hẹp (Q61):** trace của gate có trường `loai_bo` dạng bảng lý do, cùng bộ đếm.
Không cần 8 khoá — 4 khoá đủ cho quy mô repo này:

| Khoá | Nghĩa ở repo này |
|---|---|
| `thieu_nguon` | Khẳng định không dẫn được về tệp/dòng trong repo |
| `so_lieu_khong_kiem_duoc` | Có số nhưng không có lệnh đo lại được |
| `mau_thuan` | Hai tài liệu nói khác nhau |
| `vuot_pham_vi` | Câu hỏi thuộc nhóm phải hỏi PO (kinh tế/pháp lý) mà AI tự quyết |

---

## 5. Cơ chế #3 — chấm điểm: tie, thiên lệch người chấm, và khoảng tin cậy

Ba thứ này trong `arena-rank` đáng học, và cả ba đều là **lỗi repo này đang mắc** ở dạng văn xuôi.

### 5.1. Tie phải được **khai báo**, không được để mặc định

`arena_rank/preprocessing/common.py:6`:

```python
DEFAULT_OUTCOME_MAP: dict[str, float] = {
    "model_a": 1.0, "model_b": 0.0, "tie": 0.5, "both_bad": 0.5,
}
```

`both_bad = 0.5` là lựa chọn **có chủ ý**, không phải tai nạn: "cả hai đều dở" là **hoà**,
không phải "cả hai đều thua". Nếu tính là 0 cho cả hai, tổng điểm không bảo toàn và bảng
xếp hạng bị lệch xuống một cách vô nghĩa.

**Áp vào đây:** mọi phép so sánh trong repo (giá, thời gian, kích thước) phải nói rõ
**bằng nhau thì tính là gì**. Hiện có ít nhất một chỗ không nói: xem Q61 §b.

### 5.2. Sửa thiên lệch người chấm — hai tầng, không một

`FastChat` cắt số vote mỗi người mỗi ngày (`elo_analysis.py:207`):

```python
df_sub = df_today.groupby("judge").head(daily_vote_per_user)
```

`arena-rank` đi xa hơn: tính **cỡ mẫu hiệu dụng** (ESS) để một người vote 100 lần không được
tính như 100 người (`datasets.py:94`):

```python
ess_counts = sum_weights**2 / sum_squared_weights
```

Và nó **cân lại theo cặp** để một cặp model xuất hiện quá nhiều lần không lấn át
(`datasets.py:103`): `pair_weights = 1.0 / max(pair_sums, min_pair_count)`.

| Tầng | Chặn cái gì |
|---|---|
| `head(n)` mỗi ngày | Một người vote liên tục trong một phiên |
| ESS | Một người vote rải rác nhiều ngày, vẫn lấn át |
| Cân theo cặp | Một **cặp** được so nhiều bất thường, làm lệch riêng cặp đó |

**Áp vào đây:** cái tương ứng là **một reviewer ký nhiều gate**. Nếu một người ký cả 6 gate
trong một ngày, "6/6 gate đã ký" là **một** người đồng ý 6 lần, không phải 6 người đồng ý.
Hiện repo không phân biệt hai điều đó.

### 5.3. Báo khoảng tin cậy, không báo một con số

`BradleyTerry.compute_ratings_and_cis()` mặc định `ci_method="sandwich"` (xấp xỉ Hessian),
và có `ci_method="bootstrap"`. README in ra `rating_lower` / `rating_upper` **cạnh** điểm.

Lý do quan trọng: hai model chênh 3 điểm Elo với CI ±8 là **không phân biệt được**. Bảng không
có CI mời người đọc hiểu một khác biệt nhiễu thành một khác biệt thật.

**Áp vào đây:** khi repo so sánh hai phương án bằng số (kích thước gzip, số test, thời gian),
phải nói **độ bất định**. Ví dụ đã có trong repo: `game.html` 11.865 B gzip đo một lần —
con số đó **đúng**, nhưng nó không nói gì về việc bản build sau sẽ ra bao nhiêu.

---

## 6. 🔴 Cái KHÔNG học được: trình tự Agent sinh câu trả lời

Đây là phần trung tâm của câu hỏi, và tôi phải nói thẳng: **không có mã nguồn nào để học.**

Đã kiểm (§1): repo mở của Arena là **thư viện chấm điểm** và **bản arena cũ**. Luồng agent
sinh câu trả lời trên arena.ai — chọn model nào, gọi công cụ gì, theo thứ tự nào, kiểm lại ra
sao — **không** nằm trong bất kỳ repo nào ở trên. `FastChat` có vòng lặp `bot_response_multi()`
(`gradio_block_arena_anony.py:358`) nhưng đó là **gọi model và stream chữ về**, không phải
một agent có kế hoạch.

Cụ thể những gì **có** trong `FastChat`:

| Có | Ở đâu | Có phải "logic tuần tự của agent"? |
|---|---|---|
| Gọi 2 model song song, stream về 2 khung | `bot_response_multi()` | ❌ Song song, không tuần tự |
| Chọn cặp model theo trọng số | `get_battle_pair()` | ❌ Đó là **lấy mẫu**, không phải suy luận |
| Ghi log vote | `vote_last_response()` | ❌ Ghi nhận, không quyết định |

Những gì **không** có: lập kế hoạch, gọi công cụ, tự kiểm, sửa lỗi, quyết định dừng.
Đó chính là thứ câu hỏi muốn học, và nó **đóng**.

> Nếu tôi viết một mục "Agent của Arena làm theo 5 bước sau…" thì đó là **bịa**. Không làm.

### Vậy học trình tự agent ở đâu?

Chỗ **thật** đã có trong repo: [`ADR-0026`](../08-adr/ADR-0026-agent-sdk-preact-quy-trinh-dev.md)
đánh giá `nccasia/agent-sdk` — một framework PreAct **thật sự mô tả** `lobe → stage → flow`.
Nhưng ADR đó cũng ghi rõ nó **chưa chạy được** (`pip install` 404, Python 3.12).

Còn một nguồn thứ ba, và nó miễn phí: **chính lượt trả lời này**. Xem §7.

---

## 7. Cái duy nhất quan sát được trực tiếp: lượt trả lời của agent này

Tôi **không** có mã nguồn của agent đang trả lời bạn. Nhưng bạn đọc được **hành vi** của nó,
và lượt vừa rồi (Q59/Q60) là một mẫu đủ tốt để rút ra trình tự. Đây là **suy luận từ quan
sát**, không phải đọc mã — ghi nhãn rõ:

```
1. Đọc trạng thái  → grep repo trước khi khẳng định bất cứ điều gì
2. Đo trước        → wc -c, gzip, npm test  (không ước lượng)
3. Viết            → sửa src/, không sửa output sinh tự động
4. Tự kiểm         → chạy test, chạy build --check
5. 🔴 Tiêm lỗi     → cố ý làm sai, xem cổng có ĐỎ không
6. Hoàn nguyên     → trả cây về trạng thái sạch
7. Ghi cái đã sai  → ADR §8, không chỉ ghi cái đã đúng
```

Bước **5** là bước quan trọng nhất, và nó là bước dễ bỏ qua nhất. Trong lượt vừa rồi chính
tôi **suýt** bỏ qua: phép tiêm đầu tiên dùng một chuỗi **không tồn tại** trong mã, nên nó là
no-op, cả hai cổng vẫn xanh, và tôi suýt báo "đã reverse-test". Cái cứu được là bước 1 — grep
lại để xem chuỗi tiêm có thật hay không.

### Trình tự này có tên trong tài liệu repo

Không cần phát minh. Nó chính là `metacognition: monitor → regulate` mà
[`ADR-0026`](../08-adr/ADR-0026-agent-sdk-preact-quy-trinh-dev.md) §1 đã map vào cột
"`docs/gates/P0x-signoff.md` + `check_gate_deadlines.py`". Khác biệt: ADR-0026 nói về **vòng
lặp máy**; cái tôi vừa mô tả là **vòng lặp người-máy** trong một lượt chat.

---

## 8. Bốn đề xuất hẹp, xếp theo tỉ lệ giá trị/rủi ro

| # | Đề xuất | Rủi ro | Vì sao trước |
|---|---|---|---|
| 1 | Trace của gate ghi **bảng lý do loại** (§4) | Thấp — chỉ thêm trường | Không cần dependency, không cần đổi quy trình |
| 2 | Signoff **nói rõ tie tính là gì** (§5.1) | Thấp | Sửa một câu trong template |
| 3 | `check_gates.py` cảnh báo khi **một người ký > 2 gate** (§5.2) | Trung bình — có thể chặn tiến độ thật | Cần PO đồng ý trước; đây là **Q61** |
| 4 | Trình bày phương án **ẩn danh + hoán vị** (§3) | Trung bình — đổi cách làm việc | Cần thử trên **một** gate trước |

Đề xuất 1 và 2 **không** cần hỏi PO — chúng chỉ thêm trường vào template, không đổi quyền.
Đề xuất 3 và 4 **phải** hỏi, vì chúng đổi **ai được quyết**.

---

## 9. Tự phê bình

1. **Tôi không đọc được mã đang chạy trên arena.ai.** §1 nói rõ phần nào mở, phần nào đóng.
   Mọi kết luận ở §6 là **"không có trong các repo đã kiểm"**, không phải "không tồn tại".
   Phạm vi: 5 repo ở §1, đo 2026-11-18. Không loại trừ khả năng có repo khác tôi không tìm thấy.
2. **`FastChat` cũ hơn nền tảng đang chạy hơn 2 năm.** Cơ chế ở §3–§4 có thể đã đổi. Tôi dẫn
   **số dòng cụ thể** để người đọc kiểm lại được, và để sau này biết tôi đọc bản nào.
3. **§5.2 (một người ký nhiều gate) là suy luận của tôi**, không phải điều `arena-rank` nói.
   Nó nói về *judge*, tôi ánh xạ sang *reviewer*. Ánh xạ đó có thể sai: một PO duy nhất **là**
   thiết kế đúng của dự án này, không phải lỗi.
4. **§7 là quan sát về chính tôi.** Nó không phải bằng chứng về cách Arena làm. Tôi ghi nó ra
   vì nó là thứ duy nhất trong câu trả lời này **kiểm chứng được ngay**, và vì bước 5 là bước
   tôi đã từng bỏ qua thật.
5. **Không có dòng code nào được chép.** §2 nói rõ vì sao: `NOTICE` chưa có, nên chép
   Apache-2.0 vào repo này sẽ tạo nghĩa vụ chưa được đáp ứng. Các đoạn trích ở §3–§5 là
   **trích để dẫn chứng**, không phải để dùng.
6. **Q61 chưa được trả lời.** Tôi đề xuất 4 việc nhưng **không** tự quyết việc 3 và 4, vì
   chúng đổi ai được quyết — thuộc nhóm "phải hỏi PO" theo `AGENTS.md`.
