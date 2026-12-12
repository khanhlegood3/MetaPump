# ADR-0044 — Bảng việc `/tasks`: một màn hình đọc từ repo, **không** phải app quản lý dự án thứ hai

**Trạng thái:** Proposed — chờ PO ký
**Ngày:** 2026-11-18
**Người đề xuất:** AI agent · **Người quyết:** Project Owner (Lê Xuân Khánh)
**Liên quan:** [`ADR-0042`](ADR-0042-v0-task-manager-va-supabase.md) (đã từ chối dựng app thứ hai) · [`ADR-0031`](ADR-0031-portal-hien-thi-cau-hoi-mo.md) (sinh dữ liệu lúc build) · [`ADR-0043`](ADR-0043-hoc-tu-fde-roadmap.md) (§3.2 Champion/Blocker, §3.3 SOW) · [`ADR-0023`](ADR-0023-chinh-sach-tuyen-bo-dau-tien.md) (cấm tuyên bố không nguồn) · `portal/public/tasks.html`

---

## 0. Trả lời ngắn

> Thêm **một trang đọc** ở `/tasks`, hiển thị việc còn tồn **đọc thẳng từ `docs/08-adr`**:
> ADR chưa ký, câu hỏi `Q-…` chưa trả lời, mục *"ADR này KHÔNG bao gồm"*, và dòng tự khai
> *"chưa đo"*. Trang **không tạo, không sửa, không xoá** việc; **không** giữ trạng thái riêng;
> **không** gọi GitHub. Nó là bản chiếu của tài liệu, không phải nguồn sự thật thứ hai.

---

## 1. Yêu cầu, và chỗ nó va vào một quyết định đã có

Yêu cầu nguyên văn: *"làm giống cách quản lý dự án của `v0-task-manager` để tôi dễ xử lý task cho
nhà đầu tư xem trực quan các task đang còn tồn Open"*.

Hai phần trong câu này **không** cùng hướng:

| Phần | Nghĩa | Trạng thái |
|---|---|---|
| "giống cách quản lý dự án của `v0-task-manager`" | bắt chước một app Kanban có **trạng thái ghi được** | **Đã từ chối** ở `ADR-0042`: license `null`, 0 tầng dữ liệu, và portal đã có board Kanban thật |
| "cho nhà đầu tư xem trực quan các task còn tồn Open" | cần một **màn hình đọc** cho người ngoài | **Chưa có** — và đây là phần có giá trị |

Nên ADR này làm **phần thứ hai**, và nói rõ vì sao không làm phần thứ nhất.

### 1.1. Vì sao không làm lại một app Kanban

`ADR-0042` §3 đã ghi: portal **đã có** board Kanban (`portal/public/app.js:335`,
`portal/lib/store.mjs:104` `CREATE TABLE issues`), có drawer, có tạo nhánh + PR từ thẻ. Dựng thêm
một bảng nữa là có **hai** nguồn sự thật về cùng một việc — đúng lỗi `docs/10-opensource` cảnh báo
(*"2 nguồn user ID ⇒ không bao giờ đối soát được"*).

Nhưng board hiện có **không** trả lời được câu nhà đầu tư hỏi. Nó hiển thị `issues` — và bảng đó
**81 dòng seed**, không phải nguồn. Câu hỏi thật của nhà đầu tư là *"còn gì chưa xong"*, và câu trả
lời thật nằm ở **43 tệp ADR**, không nằm trong 81 issue seed đó.

---

## 2. Cái gì thật sự còn tồn — đo, không đoán

**Ảnh chụp lúc soạn ADR (2026-11-18):** `node scripts/extract_work_items.mjs` đọc 43 tệp `docs/08-adr/ADR-*.md`:

| Tín hiệu | Số lượng | Nghĩa |
|---|---|---|
| ADR `Proposed` (chưa `Accepted`) | **25** | 25 quyết định chưa có người ký |
| Câu hỏi `Q-ADR*` chưa trả lời | **53** | mỗi câu là một việc chặn một ADR |
| Mục *"ADR này KHÔNG bao gồm"* | **18** | bỏ **có chủ đích** — không phải bỏ quên |
| Dòng tự khai "chưa đo / chưa chạy" | **14** | việc đo chưa ai làm |

Đây là số liệu tại thời điểm viết ADR, không phải số đếm cố định. **Bản sinh hiện tại** đọc 45 ADR:
26 ADR còn mở, 53 câu hỏi ADR, 24 mục ngoài phạm vi và 14 việc đo chưa chạy. `WORK_STATS` trong
`portal/public/work-items.generated.mjs` là số hiển thị; `python3 scripts/check_work_items_sync.py`
kiểm để nó không lệch khỏi tài liệu.

Con số đáng chú ý nhất trong ảnh chụp ban đầu không phải 24, mà là **48 câu hỏi trên 24 ADR**:
mỗi quyết định đang chờ ký trung bình mang **hai** câu chưa trả lời. Ký ADR mà không trả lời câu
hỏi là ký một quyết định chưa đủ dữ kiện.

---

## 3. Quyết định

### 3.1. Trang `/tasks` là **lớp đọc**

- Dữ liệu sinh lúc build bởi `scripts/extract_work_items.mjs` → `portal/public/work-items.generated.mjs`.
- Trang `portal/public/tasks.html` + `tasks.js` + `tasks.css`, phục vụ ở `/tasks`.
- **Không** gọi API, **không** gọi GitHub, **không** lưu state nào ngoài URL/bộ lọc trong bộ nhớ.

Vì sao tĩnh chứ không gọi API: một tệp tĩnh **không thể** lệch khỏi repo — nó chính là bản chiếu
của repo. Một trang gọi API có thể hiển thị trạng thái cũ mà không ai biết.

### 3.2. Bốn cột, và cột thứ tư cố ý không phải "Done"

| Cột | Là gì | Vì sao đứng riêng |
|---|---|---|
| Chờ ký quyết định | ADR `Proposed` | là **quyết định**, không phải việc làm |
| Câu hỏi chưa trả lời | `Q-ADR*` | chặn chính quyết định đó |
| Chưa đo được | dòng "chưa đo" | không đo được thì không ký được |
| Ngoài phạm vi | bảng "KHÔNG bao gồm" | **bỏ có chủ đích**, không phải bỏ quên |

Không có cột `Done`. Lý do: thứ đã xong thì **không còn trong tài liệu** — ADR `Accepted` được
`isAccepted()` nhận ra và **rời bảng**. Một cột "Done" trên bảng việc là chỗ để người ta kéo thẻ
cho có cảm giác tiến độ.

### 3.3. Không có người phụ trách tự động

Việc tồn **không tự nhận chủ**. Đó là khác biệt giữa *"còn 48 câu hỏi"* và *"48 việc có người
chịu"*. Gán chủ tự động là làm giả phần khó nhất của quản lý dự án.

### 3.4. Vì sao `/tasks` chứ không phải `/portal/tasks`

`vercel.json` đã rewrite `/portal/:path*` → `/api/portal`, và `api/portal.mjs` bóc tiền tố
`/api/portal` **một lần**. Một đường hai tầng phải bóc hai lần; repo đã mắc đúng lỗi này ở lần
rewrite đầu tiên (xem chú thích trong `api/portal.mjs`). `/tasks` là một tầng.

---

## 4. Điều ADR này **KHÔNG** bao gồm

| Không bao gồm | Vì sao | Ai quyết |
|---|---|---|
| Kéo **issue GitHub** vào `/tasks` | Chưa có token đọc ở tầng tĩnh; dựng danh sách "trông như thật" rồi lệch là tệ hơn không có | Q-ADR44-a |
| Tạo / sửa / đóng việc từ trang | Sẽ thành nguồn sự thật thứ hai — đúng thứ `ADR-0042` §6 đã từ chối | PO |
| Đăng nhập, phân quyền cho `/tasks` | Trang chỉ đọc tài liệu **đã công khai** trong repo; không có gì để bảo vệ | — |
| Thay board Kanban hiện có | Board giữ cho người **làm**; `/tasks` cho người **xem tiến độ** | — |
| Cổng chặn merge khi còn câu hỏi mở | Sẽ chặn mọi PR ngay lập tức (48 câu) — cần PO quyết ngưỡng | Q-ADR44-b |

---

## 5. Ranh giới trung thực

- **Đã kiểm:** tại thời điểm soạn ADR, bộ sinh đọc đủ **43/43** ADR. Điều này **không** hiển nhiên — bản đầu chỉ đọc
  **25/43** và báo **0** câu hỏi, vì nó chỉ nhận một kiểu viết trạng thái và một kiểu mã câu hỏi.
  Bản sinh hiện tại đọc đủ **45/45** ADR.
  `check_work_items_sync.py` nay khẳng định `adrTotal == số tệp ADR` để lỗi đó không tái diễn.
- **Đã kiểm:** trang render thật trong jsdom — **55/55** kiểm tra, gồm đếm thẻ, lọc, tìm và mở drawer.
  Đã thử tắt `renderBoard()` ⇒ **7 kiểm tra đỏ**. Cổng này đỏ được.
- **Chưa kiểm:** trang trên **trình duyệt thật**. jsdom không có layout engine; CSS ở đây chưa
  được đo bằng mắt. Đây là suy luận từ CSS, không phải quan sát.
- **Chưa kiểm:** rewrite `/tasks` trên **Vercel**. Local chạy `server.mjs` trực tiếp; production đi
  qua `vercel.json` → `api/portal.mjs`. Đúng tầng này đã từng lệch. `deploy-preview.yml` sẽ kiểm,
  nhưng kết quả chưa có ở thời điểm viết.
- **Chưa đo:** có ai **dùng** trang này không. Không có phép đo lượt xem. Không khẳng định nó giúp
  PO xử lý việc nhanh hơn — không có dữ liệu trước/sau.
- **Không** khẳng định bảng này "đầy đủ". Nó chỉ đọc **ba** tín hiệu (trạng thái, `Q-`, ngoài phạm
  vi, chưa đo) trong **một** thư mục. Việc tồn nằm ở `docs/12-decisions`, PRD §11, và trên GitHub
  **không** được tính vào đây.

---

## 6. Việc nên làm tiếp, có thứ tự

1. **PO trả lời 48 câu hỏi** — hoặc ít nhất 5 câu của `ADR-0043` (`Q-ADR43-a…e`). Bảng việc không
   tự đóng được câu nào; nó chỉ làm chúng **hiện ra**.
2. **Q-ADR44-b** (ngưỡng cổng): có nên đỏ CI khi một ADR `Proposed` có `Q-` chưa trả lời quá N ngày?
3. **Q-ADR44-a** (issue GitHub): nếu cần, thêm `/api/github/issues` đọc-only với token **chỉ đọc**.
4. Mở rộng bộ đọc sang `docs/12-decisions` (hiện chỉ **đếm** `Q-NN`, chưa trích nội dung).

---

## 7. Năm câu cần PO quyết

| | |
|---|---|
| **Q-ADR44-a** | `/tasks` có nên kéo **issue GitHub** thật (đọc-only, token chỉ đọc) không? Hiện trang chỉ đọc tài liệu; 81 issue trên GitHub **không** hiện ở đây |
| **Q-ADR44-b** | Có thêm **cổng đỏ** khi ADR `Proposed` mang `Q-` chưa trả lời quá **N ngày** không? Đây là cách duy nhất để 48 câu hỏi không nằm im |
| **Q-ADR44-c** | `/tasks` có nên là **trang mặc định** cho người ngoài (nhà đầu tư) thay vì `/portal` không? Hiện `/portal` mở vào tab Tổng quan |
| **Q-ADR44-d** | Bốn cột này có đúng là bốn thứ PO muốn nhìn không? Hay cần thêm **"chờ luật sư"** (ADR-0011 đang chặn GA) như một cột riêng? |
| **Q-ADR44-e** | 48 câu hỏi — ai trả lời? Nếu vẫn là PO một mình thì bảng này chỉ làm câu hỏi **dễ thấy hơn**, không làm chúng **được trả lời** |
