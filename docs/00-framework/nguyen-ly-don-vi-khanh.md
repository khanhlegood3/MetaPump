# Nguyên lý đơn vị Khánh

> **Nguyên lý đơn vị Khánh** — *Khanh's Version Unit (KVU)*
>
> **Đơn vị tài sản của một giao thức game là phiên bản, không phải con game.**
>
> Từ đó: mỗi phiên bản có curve riêng, escrow riêng, điểm riêng — và chỉ được mở
> khoá khi chứng minh được chất lượng bằng giờ chơi thật.

**Trạng thái:** Proposed — đã vào whitepaper, chờ PO duyệt bản cuối
**Người phát biểu:** Lê Xuân Khánh
**Phân loại theo [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md):** `NO_COUNTEREXAMPLE`
**Ngày:** 2026-11-22

---

## 0. Vì sao tiếng Việt nói "nguyên lý", tiếng Anh nói "unit"

Đây là **lựa chọn có chủ ý của PO**, không phải lỗi dịch:

| Ngôn ngữ | Tên | Vai trò |
|---|---|---|
| Tiếng Việt | **Nguyên lý đơn vị Khánh** | Một **phát biểu** — đọc lên nghe như một nguyên lý |
| Tiếng Anh | *Khanh's Version Unit* (**KVU**) | Một **đơn vị** — dùng được giữa câu: *"theo KVU, mỗi phiên bản là…"* |

Hệ quả cần biết: **KVU là thứ được trích dẫn**, còn "nguyên lý đơn vị Khánh" là
thứ được đọc nguyên văn. Khi viết tiếng Anh, luôn dùng **KVU**. Khi viết tiếng
Việt, dùng **Nguyên lý đơn vị Khánh** ở lần xuất hiện đầu, sau đó có thể viết tắt
**KVU**.

---

## 1. Phát biểu

### 1.1 Một câu

> Đơn vị tài sản của một giao thức game là **phiên bản**, không phải con game.

### 1.2 Ba hệ quả

| # | Hệ quả | Nghĩa cụ thể trong Game9K |
|---|---|---|
| 1 | **Curve riêng** | Mỗi phiên bản có bonding curve riêng, không dùng chung pool với game mẹ |
| 2 | **Escrow riêng** | Tiền của một phiên bản bị khoá cho đúng phiên bản đó, giải ngân theo milestone của phiên bản đó |
| 3 | **Điểm riêng** | Điểm chất lượng gắn với phiên bản, neo merkle theo phiên bản — không suy ra từ điểm của game |

Và **điều kiện mở khoá**: một phiên bản chỉ được mở khi **chứng minh được chất
lượng bằng giờ chơi thật** — không phải bằng cam kết, không phải bằng vốn.

### 1.3 Điều nguyên lý này KHÔNG nói

- **Không** nói phiên bản là đơn vị *duy nhất* có thể có. Nó nói phiên bản là đơn
  vị **đúng** cho bài toán này.
- **Không** nói game không quan trọng. Game là **vật chứa**; phiên bản là **đơn vị**.
- **Không** nói mọi giao thức game phải làm vậy. Nó nói: nếu bạn định giá một thứ
  đang thay đổi liên tục, hãy định giá **đúng thứ đang thay đổi**.

---

## 2. Nguồn gốc — chuỗi suy nghĩ

### 2.1 Lisp và Rebol: cú pháp có thể mang cấu trúc

Lisp và Rebol dạy một điều: **cú pháp không chỉ là cách viết — nó mang cấu trúc
của vấn đề trong chính hình dạng của nó.**

Áp vào launchpad: cách làm hiện tại viết *"game"* vào vị trí đơn vị. Nhưng một
game là thứ **thay đổi liên tục** — v1.0 khác v1.5 khác v2.0. Định giá "con game"
là định giá một thứ không đứng yên.

Nếu cú pháp mang được cấu trúc, thì **đơn vị tài sản mang được cấu trúc phiên
bản**. Đó là bước nhảy: từ *"fund the game"* sang *"fund v1.5 với 3 mục tiêu"*.

### 2.2 Douglas Crockford: khám phá, không phát minh

Crockford nói ông **khám phá** ra JSON, không phát minh ra nó — JSON là hình dạng
mà dữ liệu vốn đã có, ông chỉ đặt tên cho nó. Ông cũng gọi *JavaScript: The Good
Parts* là một **khám phá**: trái với định kiến đương thời, JavaScript **có** phần
tốt, và việc nhận ra điều đó — như ông nói — là một *"dị giáo"*.

*(Dòng thời gian chính xác: JSMin và JSLint phát hành năm **2002**, json.org dựng
cùng năm, RFC 4627 năm **2006**, sách *The Good Parts* năm **2008**. JSLint và
JSMin là **cùng thời** với JSON, không phải "sau đó".)*

Cùng tinh thần đó: **tôi không cho rằng mình đã phát minh ra điều gì.** Tôi chỉ
nhận ra một điều mà cách làm hiện tại đang bỏ qua — rằng đơn vị tài sản có thể
là phiên bản.

> **Tôi tin mình không phải người đầu tiên nghĩ điều này.**
> Nhưng tôi chưa thấy ai làm đúng, nên chúng tôi làm.

### 2.3 Vì sao không tự so mình với Crockford

Đã cân nhắc và **quyết định không** viết dạng *"giống như Crockford… tôi cũng…"*.
Ba lý do:

| Lý do | Giải thích |
|---|---|
| Người đọc suy ra sai | Đọc *"giống như Crockford"* không cho ra *"anh ấy cũng là Crockford"* — nó cho ra *"người này đang tự nhận mình là Crockford"* |
| Crockford không tự so | Ông chỉ nói "tôi phát hiện ra"; phần so sánh do người khác làm, **sau khi** JSON đã thắng |
| Trình tự bị đảo | So sánh có giá trị **sau** thành tựu; đặt trước thành tựu thì nó là tuyên bố, không phải quan sát |

Cách đúng: dẫn Crockford như **nguồn về phương pháp** (khám phá thay vì phát
minh), không như **thước đo để so**.

---

## 3. Phân loại theo ADR-0023

| Câu | Loại | Vì sao |
|---|---|---|
| "Đơn vị tài sản của một giao thức game là phiên bản" | **`NO_COUNTEREXAMPLE`** | Đây là **đề xuất**, không phải tuyên bố về thế giới. Không có phản ví dụ nào bác được một đề xuất — chỉ có phản ví dụ cho câu "chưa ai làm vậy" |
| "Chúng tôi chưa tìm thấy launchpad nào lấy phiên bản làm đơn vị tài sản" | **`NO_COUNTEREXAMPLE`** | Đã tra: xem ADR-0023 §4. Tương tự gần nhất = season/phase token |
| "Mỗi phiên bản có curve riêng, escrow riêng" | **`NEEDS_DATA`** | Cơ chế đã chứng minh ở tầng mô hình (bốn bổ đề, [`kvu-chung-minh-bon-tang.md`](kvu-chung-minh-bon-tang.md)), nhưng `programs/` chưa hiện thực |
| "Điểm khớp với giờ chơi thật" | **`NEEDS_DATA`** | Cần `n ≥ 50` launch, ≥ 5 mẫu/ô |

> **Lưu ý quan trọng — ba tầng bằng chứng khác nhau, không gộp:**
>
> | Tầng | Trạng thái |
> |---|---|
> | **Toán + mật mã + code mẫu** | ✅ `PROVEN` — bốn bổ đề đúng trên toàn miền tham số, 48 kiểm tra tự động |
> | **Hệ thống chạy thật** | ❌ chưa có — `programs/` trống (S6) |
> | **Giá trị kinh tế** (người mua có phân biệt được phiên bản?) | ⚠️ `NEEDS_DATA` — vẫn là **giả thuyết** |
>
> Chứng minh cơ chế **không thể vi phạm bất biến** không chứng minh bất biến đó
> **tạo ra giá trị**. Xem [`kvu-chung-minh-bon-tang.md`](kvu-chung-minh-bon-tang.md) §5.
> Nâng lên `PROVEN` cần: P1–P3 xong **và** có chương trình chạy trên chain thật.

---

## 4. Cách dùng tên này

### 4.1 Được

- *"Theo **Nguyên lý đơn vị Khánh**, mỗi phiên bản là một đơn vị tài sản độc lập."*
- *"Under **KVU**, version — not game — is the asset unit."*
- *"Đây là **KVU** trong thực tế:"* → rồi chỉ vào contract.

### 4.2 Không được

- ❌ *"Nguyên lý Khánh đã chứng minh rằng…"* — nguyên lý không chứng minh gì cả; nó **đề xuất**.
- ❌ *"Người phát minh ra KVU"* — PO đã bác framing "phát minh"; dùng **khám phá** / **phát biểu**.
- ❌ *"KVU là mô hình đầu tiên…"* — vi phạm [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md).
- ❌ Viết về PO ở **ngôi thứ ba thì quá khứ** (*"Lê Xuân Khánh từng nói rằng ông…"*) khi PO còn đang làm. Dùng ngôi thứ nhất: *"tôi gọi đây là…"*.

### 4.3 Ghi công vs. tự nhận

Nguyên lý mang tên PO vì PO **phát biểu** nó. Điều này **không** ngụ ý PO phát
minh ra mọi thứ bên trong nó — bonding curve, escrow, merkle anchor, play-gate
đều có trước. Cái thuộc về PO là **cách ghép**: lấy phiên bản làm đơn vị, rồi
xây ba cơ chế trên đơn vị đó.

---

## 5. Liên quan

- [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md) — chính sách tuyên bố "đầu tiên"
- [`kvu-chung-minh-bon-tang.md`](kvu-chung-minh-bon-tang.md) — chứng minh bốn tầng: toán · kinh tế · mật mã · code
- [ADR-0024](../08-adr/ADR-0024-san-pham-loi-suat-tach-roi.md) — vì sao sản phẩm lợi suất phải tách hẳn: vốn lớn ⇒ vị thế lớn ⇒ điểm lớn ⇒ phá KVU
- [`whitepaper-vi.md` §1](../11-whitepaper/whitepaper-vi.md) — chỗ nguyên lý xuất hiện lần đầu
- [`whitepaper-vi.md` §5.2](../11-whitepaper/whitepaper-vi.md) — Mới #1 và Mới #3 là hệ quả trực tiếp
- [`scripts/check_claims.py`](../../scripts/check_claims.py) — CI cưỡng chế
