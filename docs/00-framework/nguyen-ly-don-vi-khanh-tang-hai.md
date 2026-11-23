# Nguyên lý đơn vị Khánh — tầng hai: **Đơn vị biên bản (KAU)**

> **KVU-2** — *Khanh's Attestation Unit*
>
> **Đơn vị kiểm toán của một lần đo bằng AI là `(model, phiên bản)`, không phải "model".**
>
> Từ đó: mỗi lần đo là một **biên bản** có khoá riêng, và một biên bản chỉ được
> so sánh với biên bản khác khi khoá của chúng khớp.

**Trạng thái:** Proposed — chờ PO duyệt
**Người phát biểu:** Lê Xuân Khánh
**Phân loại theo [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md):** `NO_COUNTEREXAMPLE`
**Ngày:** 2026-11-18
**Liên quan:** [`nguyen-ly-don-vi-khanh.md`](nguyen-ly-don-vi-khanh.md) · [`ADR-0035`](../08-adr/ADR-0035-openrouter-cho-decisions-api.md) · [`ADR-0037`](../08-adr/ADR-0037-awesome-ai-sdks-khong-co-license.md) · [`ADR-0023`](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md)

> ⚠️ Tài liệu này **áp dụng** Nguyên lý đơn vị Khánh sang một miền khác, không phát biểu một
> nguyên lý cạnh tranh với nó. §0 nói rõ quan hệ giữa hai tầng.

---

## 0. Quan hệ với KVU gốc — **là hệ quả, không phải nguyên lý mới**

[`Nguyên lý đơn vị Khánh`](nguyen-ly-don-vi-khanh.md) §1.1 nói:

> *"Đơn vị tài sản của một giao thức game là **phiên bản**, không phải con game."*

Câu đó có một tiền đề: **bạn không định giá được một thứ đang thay đổi liên tục.** Một con game
là thứ trôi; một phiên bản là thứ đứng yên đủ để định giá.

Tài liệu này áp **cùng tiền đề đó** sang một miền khác:

| | KVU gốc | Tầng hai (KAU) |
|---|---|---|
| Thứ trôi | "Con game" (v1.0 ≠ v1.5) | **"Model AI"** (`jev-latest` ≠ hôm qua) |
| Đơn vị đứng yên | **Phiên bản** | **`(model, phiên bản đã ghép)** |
| Hệ quả 1 | Curve riêng | Khoá biên bản riêng |
| Hệ quả 2 | Escrow riêng | Không so chéo hai khoá |
| Hệ quả 3 | Điểm riêng | Không cộng dồn kết quả khác khoá |
| Điều kiện mở khoá | Giờ chơi thật | **Đo được, có ghi lại** |

**Đây không phải nguyên lý thứ hai.** Nó là **cùng một phát biểu**, dùng cho một loại "thứ đang
thay đổi" khác. Nếu PO thấy đây là hai nguyên lý riêng thì nên gộp lại; tôi đề nghị coi nó là
**tầng hai** của cùng một nguyên lý, và tên `KVU-2` chỉ để tiện trích dẫn.

---

## 1. Phát biểu

### 1.1. Một câu

> Đơn vị kiểm toán của một lần đo bằng AI là **`(model, phiên bản)`**, không phải "model".

### 1.2. Ba hệ quả

| # | Hệ quả | Nghĩa cụ thể trong Game9K |
|---|---|---|
| 1 | **Khoá riêng** | Mỗi biên bản ghi `model` + `provider` + phiên bản **do nhà cung cấp trả về**, không phải thứ ta yêu cầu |
| 2 | **Không so chéo** | Kết quả của hai khoá khác nhau **không** được đặt cạnh nhau như cùng một phép đo |
| 3 | **Không cộng dồn** | Không tính "trung bình độ sẵn sàng" từ các lần đo khác khoá |

Và **điều kiện có hiệu lực**: một biên bản chỉ có nghĩa khi nó **được ghi lại** — in ra màn hình
rồi biến mất thì không có gì để kiểm toán.

### 1.3. Điều tầng này KHÔNG nói

Sao lại đúng phần này của KVU gốc, vì nó là phần dễ bị lạm dụng nhất:

- **Không** nói AI đo được chất lượng tài liệu. Nó nói: **nếu** bạn dùng AI để đo, **thì** khoá
  của phép đo phải là `(model, phiên bản)`.
- **Không** nói model mới hơn thì tốt hơn. Không có dữ liệu nào cho điều đó, và tôi không được
  nói điều mình không đo.
- **Không** nói nên ghim phiên bản **cứng** vào repo. Ghim cứng nghĩa là khi nhà cung cấp ngừng
  phục vụ phiên bản đó, **mọi lần đo tương lai đều hỏng**. Đây là đánh đổi, không phải luật.
- **Không** nói đây là chuyện của AI Agent. Repo không chạy agent (ADR-0026 §4).

---

## 2. Nguồn gốc — chuỗi suy nghĩ

### 2.1. Đọc từ chính lỗi đã mắc, không phải từ xu hướng

Ngày 2026-11-23, khi làm [`ADR-0035`](../08-adr/ADR-0035-openrouter-cho-decisions-api.md), tôi đã
viết trong chú thích mã rằng `bandForScore` cho kết quả **tốt hơn** cách phân dải theo vị trí trộn.
Tôi "kiểm" bằng cách đo, nhận **0 ca lệch trên 200.000**, và suýt ghi kết luận đó vào ADR.

Sự thật: phép đo chạy trên một tệp **đã bị đột biến**. Số đúng là **41,4%**.

Điều rút ra **không** phải "phải cẩn thận hơn" — câu đó vô dụng. Điều rút ra là: **một con số
không kèm điều kiện đo thì không kiểm toán được.** Tôi đã có con số, có phương pháp, có kết quả
— và vẫn sai, vì thiếu đúng một thứ: **bản ghi về thứ đã sinh ra con số đó.**

Đó là cùng lý do KVU gốc tồn tại: một "con game" không kiểm toán được vì nó trôi; một phiên bản
thì kiểm toán được vì nó đứng yên.

### 2.2. Vì sao *bây giờ*, không phải sớm hơn

Vì **hôm nay repo bắt đầu có chỗ để áp**: `gate_decide.mjs` đã ghi `model` và `provider` vào
output (đã kiểm: `scripts/gate_decide.mjs` dòng 186–190). Trước ADR-0035 thì không có lần đo AI
nào để đặt khoá lên.

Một nguyên lý không có chỗ áp là một câu nói hay. Tôi không viết nó sớm hơn vì chưa có gì để nó
ràng buộc.

### 2.3. Vì sao không tự so với bất kỳ ai

[KVU gốc §2.3](nguyen-ly-don-vi-khanh.md) đã chốt lý do rất rõ: *"So sánh có giá trị **sau**
thành tựu; đặt trước thành tựu thì nó là tuyên bố, không phải quan sát."* Nguyên tắc đó áp
nguyên vẹn ở đây, và tôi **không** nêu tên bất kỳ ai để so — kể cả những người nói điều gần
giống. Việc *"model nào cũng trôi"* là điều nhiều người đã viết; tôi không cần và không nên
tuyên bố gì về việc ai nói trước.

---

## 3. Phân loại theo ADR-0023

| Câu | Loại | Vì sao |
|---|---|---|
| "Đơn vị kiểm toán là `(model, phiên bản)`" | **`NO_COUNTEREXAMPLE`** | Đây là **đề xuất về cách ghi**, không phải tuyên bố về thế giới |
| "Model trôi giữa các lần gọi" | **`PROVEN`** — nhưng **chỉ cho Jev** | Tài liệu OpenRouter ghi phản hồi trả `model` dạng **dated snapshot**; không phải `jev-latest`. Đo được, có nguồn |
| "Ghim phiên bản giảm rủi ro" | **`NEEDS_DATA`** | Chưa có lần đo nào để so. **Giả thuyết**, không phải kết quả |
| "AI Agent là xu hướng của blockchain" | ❌ **`NEEDS_DATA`, và tôi KHÔNG nói** | Xem §5 |

> **Ba tầng bằng chứng, không gộp** — cùng luật với KVU gốc §3:
>
> | Tầng | Trạng thái |
> |---|---|
> | **Cơ chế ghi khoá** (code + test) | ✅ làm được, offline, tất định |
> | **Đo thật với API** | ❌ **chưa** — sandbox không có `OPENROUTER_API_KEY` |
> | **Giá trị** (khoá có giúp ai không) | ⚠️ `NEEDS_DATA` — **giả thuyết** |

---

## 4. Cách dùng tên này

### 4.1. Được

- *"Theo **tầng hai của Nguyên lý đơn vị Khánh**, khoá của một biên bản đo là `(model, phiên bản)`."*
- *"Đây là **KAU** trong thực tế:"* → rồi chỉ vào một biên bản có khoá.

### 4.2. Không được

- ❌ *"KVU-2 chứng minh rằng AI đo được chất lượng."* — nó không nói điều đó, và chưa có dữ liệu.
- ❌ *"Game9K đi đầu trong việc quản lý phiên bản AI."* — vi phạm [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md), và `check_claims.py` sẽ chặn.
- ❌ *"AI Agent + Blockchain là xu hướng tất yếu."* — xem §5.
- ❌ Viết về PO ở ngôi thứ ba quá khứ. Ngôi thứ nhất: *"tôi gọi đây là…"*.

---

## 5. 🔴 Phần "xu hướng" — chỗ tôi phải nói KHÔNG

Yêu cầu có một vế: *"để có thêm gì nổi trội hot trend trong thời đại AI và Blockchain"*.

**Tôi không làm được vế đó, và đây là lý do cụ thể — không phải sự thận trọng chung:**

| Cái tôi đã đọc | Cái nó **không** cho tôi |
|---|---|
| `awesome-ai-sdks` — danh mục do **e2b** lập, có UTM để đo referral | Không có số cài đặt, không có doanh thu, không có dữ liệu tăng trưởng |
| `awesome-ai-agents` — danh mục sản phẩm | Không có số người dùng, không có mốc thời gian tăng trưởng |
| Bài *"State of AI Agents"* của e2b | **Phát biểu của founder trong phỏng vấn**, không phải đo lường. Chính bài đó không nêu số thị trường nào định lượng được |

Một danh sách do **bên bán** lập, không có số, không phải bằng chứng về xu hướng. Dùng nó để nói
"AI Agent đang hot" là **biến một danh mục thành một phép đo**.

Và quan trọng hơn: kể cả nếu có số thật, **"hot trend" không phải thứ một giao thức nên tối ưu**.
Nó là thứ một bài pitch nên có. Repo này đã có luật cho đúng chỗ đó —
[`ADR-0023`](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md): ba loại `PROVEN` /
`NO_COUNTEREXAMPLE` / `NEEDS_DATA`, và `check_claims.py` chặn tuyên bố thiếu bằng chứng trong
6 tệp công bố.

**Điều tôi làm được thay thế:** một cơ chế **quan sát** thay vì một tuyên bố **xu hướng**. Xem §6.

---

## 6. Cơ chế quan sát — đề xuất hẹp, kiểm được

Vế *"quan sát cách quản lý version của AI SDK"* thì làm được — **như một biên bản, không như một
dự báo**.

| Làm | Không làm |
|---|---|
| Mỗi lần `gate_decide.mjs` chạy thật, ghi một biên bản JSON: `model`, `provider`, `ms`, `usage.cost`, `artifactBytes`, `date` | Không ghi nội dung tài liệu vào biên bản (PII, ADR-0026 §5.2) |
| Biên bản khoá bằng `(model, phiên bản)` **do phản hồi trả về** | Không khoá bằng `OR_DEFAULT_MODEL` — đó là thứ **ta yêu cầu**, không phải thứ **đã phục vụ** |
| Cảnh báo **khi khoá đổi** giữa hai lần đo liền nhau | Không tự chọn phiên bản mới; không tự cập nhật ghim |
| Biên bản là **đầu vào cho người đọc**, không phải điểm số | Không tính "điểm ổn định của model" |

**Trạng thái mã:** phần ghi `model`/`provider` **đã có** (`gate_decide.mjs` dòng 186–190). Phần
**chưa có**: ghi ra đĩa, và phát hiện khoá đổi. Đó là việc nhỏ, và nó **không cần** ký ADR này
để bắt đầu — nhưng nó cần ADR này để có lý do.

---

## 7. Liên quan

- [`nguyen-ly-don-vi-khanh.md`](nguyen-ly-don-vi-khanh.md) — nguyên lý gốc; tài liệu này là tầng hai của nó
- [`ADR-0023`](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md) — chính sách tuyên bố; §5 dựa vào đây
- [`ADR-0035`](../08-adr/ADR-0035-openrouter-cho-decisions-api.md) — nơi khoá `(model, phiên bản)` có chỗ áp
- [`ADR-0036`](../08-adr/ADR-0036-hai-nguon-e2b-agent-va-contract.md) · [`ADR-0037`](../08-adr/ADR-0037-awesome-ai-sdks-khong-co-license.md) — hai nguồn danh mục đã đọc
- [`scripts/check_claims.py`](../../scripts/check_claims.py) — CI cưỡng chế; tệp này **đã** nằm trong `CLAIM_FILES`
