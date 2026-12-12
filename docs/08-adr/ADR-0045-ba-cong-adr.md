# ADR-0045 — Ba cổng ADR: phương án bị loại, cái giá phải trả, và ngôn ngữ quy phạm

**Trạng thái:** `Proposed` — chờ PO ký
**Ngày:** 2026-11-24
**Người đề xuất:** AI agent · **Người quyết:** Project Owner (Lê Xuân Khánh)
**Liên quan:** `ADR-0043` · `ADR-0023` · `ADR-0042` · `docs/08-adr/_TEMPLATE.md` · `C-ADR45-a`…`-d`

> **Đề xuất này đến từ hai repo bên ngoài**, đọc ngày 2026-11-24:
> [`khanhlegood1/architecture-decisions`](https://github.com/khanhlegood1/architecture-decisions)
> (fork của `factory-x-contributions/architecture-decisions`, **Apache-2.0**) và
> [`khanhlegood1/hve-core`](https://github.com/khanhlegood1/hve-core)
> (fork của `microsoft/hve-core`, **MIT**).
>
> **Cả hai đều là fork**, không phải repo của PO. Điều đó không chặn việc học **quy trình**
> (quy trình không phải nội dung có bản quyền), nhưng chặn việc **chép tệp**. ADR này chỉ
> tiếp nhận **ba quy tắc**, và ba quy tắc đó được viết lại bằng tiếng Việt cho repo này —
> không câu nào, không dòng CSS/skill nào được sao nguyên văn. Ghi rõ để sau này không ai
> phải đi truy nguồn.

---

## 0. Trả lời ngắn

> Thêm **ba cổng** vào `check_adr_structure.py`. Không thêm mục mới vào template, không
> đổi tên mục nào. Ba cổng kiểm những thứ **đã có chỗ trong template nhưng chưa ai kiểm**:

| # | Yêu cầu | Kết quả |
|---|---|---|
| 1 | ADR phải nêu **≥ 2 phương án đã cân nhắc** thật | 🟡 cổng mới, **41/44 ADR hiện tại sẽ đỏ** ⇒ cần quyết định phạm vi áp dụng (`C-ADR45-a`) |
| 2 | ADR phải nêu **cái giá phải trả** (ô "Mất") | 🟡 cổng mới, **36/44 ADR hiện tại sẽ đỏ** ⇒ cùng câu hỏi phạm vi |
| 3 | Mục quyết định phải có **ngôn ngữ quy phạm** (PHẢI / KHÔNG ĐƯỢC / NÊN) | 🟡 cổng mới, **44/44 ADR hiện tại sẽ đỏ** |
| 4 | Cấp phát **số ADR** tập trung, chặn trùng số | 🟢 cổng mới, hiện **0 ADR trùng** ⇒ xanh ngay, chỉ chặn tương lai |
| 5 | `supersedes` / `superseded-by` hai chiều | 🔴 **hoãn** — xem §5 |

Điểm 1–3 đỏ trên gần như toàn bộ kho ADR. **Đó là phát hiện, không phải lỗi của cổng.**
Xem §3 để biết vì sao tôi vẫn đề nghị bật chúng.

---

## 1. Bối cảnh & vấn đề

Repo này mạnh ở chỗ **không cho nói điều không kiểm được**: có cổng cho số liệu tài chính,
cho tuyên bố "lần đầu tiên", cho cấu trúc ADR, cho đồng bộ bảng việc. Nhưng ba thứ sau
**không có cổng nào**, dù template đã có chỗ cho chúng:

**a. Phương án bị loại.** Template có `## 2. Các phương án đã cân nhắc` với bảng
`| Phương án | Ưu | Nhược | Chọn? |`. Đo thực tế: **3/44** ADR có ≥ 2 dòng phương án
có nội dung. 41 ADR còn lại **không có mục đó, hoặc có tiêu đề mà bảng rỗng**.

Vì sao đáng lo: một ADR chỉ nêu phương án được chọn là **một thông cáo, không phải một
quyết định**. Người đọc sau không phân biệt được "đã cân nhắc và loại B" với "không nghĩ
tới B". Chính repo này đã ghi nhận hậu quả của kiểu đó ở `ADR-0043` §3.3 và `ADR-0042` §6.

**b. Cái giá phải trả.** Template có ô `| Mất |`. Đo: **8/44** ADR có chữ "Mất" ở bất kỳ
đâu; phần lớn chỉ có "Được" và "Cần làm tiếp". Một quyết định không nêu mất gì là một
quyết định chưa bị phản biện.

**c. Ngôn ngữ quy phạm.** Đo: **0/44** ADR dùng PHẢI/KHÔNG ĐƯỢC/NÊN theo nghĩa quy phạm.
Đây là điểm khác biệt lớn nhất so với hai repo tham chiếu: `fx-review-adr` kiểm RFC 2119
(MUST/SHALL/SHOULD/MAY) ở đúng mục quyết định, vì **một ADR mà câu quyết định viết như văn
mô tả thì không ai thi hành được** — và cũng không ai vi phạm được, nên cũng không cãi được.

**d. Số ADR.** Đã thử: tạo một tệp `ADR-0044-…` thứ hai. `check_adr_structure.py` báo
`19/19 đạt`, `check_adr_refs.py` báo `ADR: 45 · mọi ADR đều được tham chiếu`. **Không cổng
nào báo trùng số.** Hai ADR cùng số là hai quyết định cùng danh tính — mọi tham chiếu
`ADR-0044` sau đó không còn xác định.

---

## 2. Các phương án đã cân nhắc

Ứng viên tiếp nhận từ hai repo, và lý do chọn/loại từng cái:

| Phương án | Ưu | Nhược | Chọn? |
|---|---|---|---|
| **A. Ba cổng nội dung** (phương án · cái giá · ngôn ngữ quy phạm) + cổng số ADR | Vá đúng bốn lỗ ở §1; dùng lại hạ tầng `check_adr_structure.py` đã có | 3 cổng đầu đỏ gần hết kho ADR cũ | ✅ |
| **B. Nhập MADR v4.0.0 đầy đủ** (như `adr-author` của hve-core) | Chuẩn quốc tế, có frontmatter máy đọc được, có Y-Statement | Đổi toàn bộ 44 ADR sang định dạng khác; mất các mục đặc thù repo (`Trả lời ngắn`, `Ranh giới trung thực`) vốn là điểm mạnh | ❌ |
| **C. Nhập skill/agent của hai repo** (`.agents/skills`, `.github/skills`) | Quy trình soạn ADR có hướng dẫn từng bước | Đó là **nội dung có bản quyền** của fork khác; và nó thay quy trình của repo bằng quy trình của người khác | ❌ §5 |
| **D. `supersedes`/`superseded-by` hai chiều** | Có tuyến kế thừa rõ khi ADR bị thay | Hiện **0 ADR** bị thay thế ⇒ cổng xanh vĩnh viễn cho tới lần đầu ai đó dùng nó ⇒ vi phạm chính `AGENTS.md` §"Khi thêm một cổng kiểm mới" | ❌ hoãn |
| **E. Chỉ sửa template, thêm mục bắt buộc mới** | Không phải sửa cổng | Template **đã có** ba mục đó. Thiếu không phải vì template thiếu, mà vì **không ai kiểm** | ❌ |

> **Bằng nhau thì tính là gì:** không có so sánh bằng số ở đây. A thắng vì nó là phương án
> duy nhất vá đúng lỗ đã đo mà không đổi định dạng của 44 tệp đã có.

---

## 3. Quyết định

**Thêm bốn cổng vào `scripts/check_adr_structure.py`** — không tạo script mới, vì script đó
đã đọc hết 44 ADR và đã có cơ chế miễn trừ theo số hiệu:

| Cổng | Kiểm gì | Đo trên kho hiện tại |
|---|---|---|
| `PHUONG_AN` | Mục có tiêu đề chứa "phương án" phải có **≥ 2 dòng bảng** với cột nội dung khác rỗng | 3/44 đạt |
| `GIA_PHAI_TRA` | Phải có ô bảng `Mất` (hoặc `Nhược điểm không tránh được`) với nội dung | 8/44 đạt |
| `QUY_PHAM` | Mục quyết định (tiêu đề chứa "Quyết định") phải chứa ≥ 1 từ quy phạm: `PHẢI`, `KHÔNG ĐƯỢC`, `BẮT BUỘC`, `NÊN`, `CÓ THỂ` | 0/44 đạt |
| `SO_ADR` | Không hai tệp cùng số; số phải liên tục từ 0001 | 0 trùng, liên tục ✅ |

**Điều kiện để quyết định này SAI** (cơ chế tự bác bỏ — `ADR-0023` §3 điều 3):

> Nếu sau khi bật, ba cổng đầu **không** khiến một ADR nào được viết lại trong 30 ngày —
> nghĩa là chúng chỉ tạo ra một danh sách miễn trừ dài thêm, chứ không đổi cách viết — thì
> các cổng đó là **cổng giả** và phải gỡ, không phải nới.

**Về phạm vi áp dụng — đây là chỗ tôi KHÔNG tự quyết** (`C-ADR45-a`):

Ba cổng đầu, nếu áp cho cả 44 ADR, sẽ đỏ **41 / 36 / 44**. Có ba lựa chọn:

1. **Áp từ ADR tiếp theo trở đi** (sau 0045), miễn toàn bộ kho cũ — như cách `check_adr_structure.py` đang
   miễn 26 ADR viết trước 2026-11-18. Rẻ, nhưng **để nguyên 41 ADR thiếu phương án**.
2. **Áp cho cả kho, sửa dần** — trung thực nhất, nhưng phải sửa 41 tệp và mỗi tệp phải
   thật sự nghĩ lại các phương án đã loại, không phải bịa ra cho đủ bảng.
3. **Áp cho ADR còn `Proposed`** (20 bản) trước, `Accepted` sau — vì `Accepted` đã bị chốt và
   viết lại lịch sử của nó là việc khác về bản chất.

Tôi đề nghị **(3)**, nhưng đây là quyết định của PO vì nó định nghĩa "ADR đã ký có được viết
lại hay không" — một câu về quản trị, không phải về mã.

---

## 4. Hệ quả

| Loại | Nội dung |
|---|---|
| Được | Bốn lỗ ở §1 thành lỗi đỏ được. ADR mới buộc phải nêu phương án bị loại và cái giá — đúng thứ `ADR-0043` §3.3 và `ADR-0042` §6 đã đòi bằng lời. Không đổi định dạng tệp nào, không mục mới. |
| Mất | **Chi phí viết ADR tăng thật.** Một ADR phải nêu ≥ 2 phương án có ưu/nhược và một ô "Mất" có nội dung — không viết được trong 5 phút nữa. Đó là mục đích, nhưng cũng là rào cản, và rào cản sinh ra **bảng rỗng đối phó** nếu cổng chỉ đếm dòng. Ngoài ra: 41 ADR cũ mang một khoảng trống đã được đặt tên mà chưa được lấp — trung thực hơn hiện tại, nhưng trông tệ hơn trên một bảng điểm. |
| Cần làm tiếp | (a) Chạy reverse-test cho từng cổng theo `AGENTS.md`: gây lỗi nhân tạo → xác nhận đỏ → gỡ → xác nhận xanh. (b) PO quyết `C-ADR45-a` về phạm vi. (c) Nếu chọn (3), mở việc cho 20 ADR `Proposed`. (d) Ghi vào `docs/00-framework/` rằng "phương án bị loại" không phải thủ tục mà là nội dung. |

---

## 5. Điều ADR này **KHÔNG** bao gồm

| Không bao gồm | Vì sao ngoài phạm vi | Ai/cái gì sẽ quyết |
|---|---|---|
| **Chép bất kỳ tệp nào** từ hai repo tham chiếu (skill, template, script, CSS) | Cả hai là **fork**; `hve-core` là MIT và `architecture-decisions` là Apache-2.0, nhưng repo này **không có** tệp LICENSE và `check_license_table.py` đang canh một bảng license riêng. Nhập tệp MIT vào một repo chưa có license là tự tạo nghĩa vụ pháp lý chưa được PO quyết | PO + `C-ADR45-c` |
| Nhập MADR v4.0.0 hay Y-Statement | Xem §2 phương án B — đổi định dạng 44 tệp, mất mục đặc thù repo | PO, nếu sau này muốn `C-ADR45-d` |
| `supersedes` / `superseded-by` hai chiều | Hiện **0** ADR bị thay thế ⇒ cổng sẽ xanh vĩnh viễn, tức không kiểm gì. Bật khi có ADR đầu tiên thật sự bị thay thế | Lần đầu có ADR bị supersede |
| Quy trình làm việc nhánh/PR/issue kiểu `fx-dev-cycle` | Repo này đã có quy ước nhánh + PR trong `AGENTS.md`; thêm quy trình thứ hai là tạo hai nguồn hướng dẫn đá nhau | — |
| Cổng chặn **merge** khi ADR thiếu nội dung | Đây là cảnh báo trong CI, không phải chặn merge. Chặn merge sẽ đỏ toàn bộ 41 ADR ngay lập tức — cùng logic `Q-ADR44-b` | `C-ADR45-b` |
| Đo "chất lượng" của phương án bị loại | Không đo được bằng regex. Cổng chỉ kiểm **có nội dung**, không kiểm nội dung **trung thực**. Người review vẫn là người duy nhất biết bảng đó có bịa không | — |

---

## 6. Câu hỏi cần PO quyết

| Mã | Câu hỏi |
|---|---|
| **C-ADR45-a** | Ba cổng nội dung áp cho phạm vi nào: chỉ ADR mới, cả kho, hay ADR còn `Proposed` trước? |
| **C-ADR45-b** | Cổng ADR là **cảnh báo** trong CI hay **chặn merge**? (Đề nghị: cảnh báo trước, chặn sau khi kho sạch.) |
| **C-ADR45-c** | Repo này có cần một tệp `LICENSE` cho chính nó trước khi nhập bất cứ thứ gì từ repo MIT/Apache-2.0 không? |
| **C-ADR45-d** | Có bao giờ chuyển sang MADR v4.0.0 / Y-Statement không, hay giữ định dạng hiện tại vĩnh viễn? |

---

## 7. Ranh giới trung thực

- **Đã kiểm, kèm lệnh:**
  - `ls docs/08-adr/ADR-*.md` ⇒ 44 tệp, số từ 0001 đến 0044, **liên tục, không trùng**.
  - Script đếm phương án trên cả 44 tệp ⇒ **3/44** có ≥ 2 dòng bảng có nội dung.
  - Script đếm ô "Mất" ⇒ **8/44**; đếm ngôn ngữ quy phạm (`PHẢI|KHÔNG ĐƯỢC|BẮT BUỘC|NÊN|CÓ THỂ`) ⇒ **0/44**.
  - `python3 scripts/check_adr_structure.py` ⇒ `18/18 đạt`, miễn 26 ADR trước 2026-11-18.
  - **Thử tạo trùng số:** chép `ADR-0042` thành `ADR-0044-quan-ly-du-an-va-adr.md` ⇒
    `check_adr_structure.py` báo **19/19 đạt**; `check_adr_refs.py` báo `ADR: 45 · mọi ADR đều
    được tham chiếu`. **Không cổng nào bắt được trùng số.** Đã xoá tệp thử.
  - `gh api repos/khanhlegood1/{architecture-decisions,hve-core}` ⇒ `fork: true`; license
    `Apache-2.0` và `MIT`; parent `factory-x-contributions/…` và `microsoft/hve-core`.
- **CHƯA kiểm:**
  - **Chưa viết cổng nào.** ADR này là đề xuất, §3 là đặc tả, chưa có mã.
  - **Chưa reverse-test** bất kỳ cổng nào — nên chưa biết chúng có bắt đúng hay bắt nhầm.
    `AGENTS.md` bắt buộc reverse-test **trước khi** tuyên bố một cổng hoạt động; ở đây tôi
    chỉ đo hiện trạng, không tuyên bố cổng đã đúng.
  - **Regex đếm phương án có thể sai.** Nó đếm dòng bảng, không hiểu nội dung: một bảng
    2 dòng toàn chữ "…" sẽ **đạt**. Đây đúng là lý do phải reverse-test bằng một ADR giả
    có bảng rỗng trước khi tin con số 3/44.
  - Con số **41/36/44 đỏ** phụ thuộc định nghĩa "đạt" ở bản nháp script; định nghĩa cuối
    có thể khác. Chưa có bản cuối.
- **Điều tôi không biết:** hai repo tham chiếu có thật sự tốt hơn cách repo này đang làm
  không. Tôi chỉ so **cơ chế** (có cổng hay không), không so **kết quả**. Một repo có cổng
  RFC 2119 vẫn có thể viết ADR kém hơn một repo không có cổng nào.
