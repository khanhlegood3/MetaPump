# Chainstack · dev-portal · Mintlify — mô hình nào dùng được cho Game9K

**Ngày:** 2026-11-22
**Nguồn:** `github.com/lexuankhanh1612/dev-portal` (fork Chainstack docs) · `github.com/lexuankhanh1612/Game9Kmintlify` · chainstack.com
**Liên quan:** [`13-llms-txt.md`](../13-llms-txt.md) · [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md) · [Q8/Q9](2026-11-22-catalog-va-doanh-thu.md)

---

## 1. Phần về Chainstack — ba chỗ cần sửa

### 1.1 Ba khẳng định **đúng**

| Khẳng định | Kiểm chứng |
|---|---|
| Không có founder người Việt | ✅ Chainstack Pte. Ltd. (UEN 201813548K), Singapore, 20/4/2018. Founder: **Laurent Dedenis** (CEO) và **Eugene Aseev** (CTO) |
| Trụ sở Singapore | ✅ Temasek Boulevard, Singapore |
| Hỗ trợ tiếng Việt thật | ✅ Có **VI (Tiếng Việt)** trong language switcher. Nhưng đây là **8 ngôn ngữ**, không phải đặc biệt cho Việt Nam |

### 1.2 Điểm **quan trọng nhất bị bỏ sót**

Trang chainstack.com có **8 ngôn ngữ**: EN · DE · ES · FR · JA · KO · **VI** · ZH.

> Tiếng Việt **không** phải ngôn ngữ duy nhất được hỗ trợ ngoài tiếng Anh. Nó là một trong
> bảy. Nếu trình bày "Chainstack đầu tư mạnh vào Việt Nam vì có tiếng Việt", đó là **suy
> diễn quá mức** từ một quan sát đúng.

Cùng lúc có **DE (Đức)** — một thị trường không nằm trong "top crypto adoption". Nếu logic
là "có tiếng Việt ⇒ ưu tiên Việt Nam", thì phải giải thích tại sao có tiếng Đức.

**Cách đọc đúng:** Chainstack bản địa hoá theo **nơi có khách hàng trả tiền**, không theo
"quê hương founder". Đó là điều bình thường với một công ty hạ tầng.

### 1.3 Hai khẳng định **không kiểm chứng được**

| Khẳng định | Trạng thái |
|---|---|
| "Sở hữu nhiều nhân sự kỹ thuật, DevRel, Marketing là người Việt Nam" | ❌ **Không kiểm chứng được** từ nguồn công khai. Không có danh sách nhân sự theo quốc tịch |
| "Nhiều dự án Web3 lớn có đội ngũ kỹ thuật gốc Việt hoặc đặt R&D tại Việt Nam" | ⚠️ Đúng xu hướng chung, nhưng **không nêu được dự án nào cụ thể** thì không dùng được. Và [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md) cấm tuyên bố không có nguồn |

**Bằng chứng duy nhất kiểm được** cho "đầu tư vào Việt Nam" là **có bản dịch tiếng Việt**. Một
bản dịch là dấu hiệu của **một thị trường đủ lớn để dịch**, không phải của **một chiến lược
đặc biệt**. Hai điều khác nhau.

### 1.4 Vì sao điều này quan trọng với Game9K

Nếu PO dùng "Chainstack đầu tư mạnh vào Việt Nam" làm **luận cứ cho chiến lược**, luận cứ đó
đứng trên một quan sát yếu. Điều **thật sự dùng được** từ Chainstack không phải câu chuyện
quốc tịch — mà là **cách họ làm tài liệu** (§2).

---

## 2. Chainstack dev-portal — mô hình tài liệu tốt nhất tôi thấy

### 2.1 Quy mô thật

| Chỉ số | Giá trị |
|---|---|
| Tệp `.mdx` trong `docs/` | **434** |
| Tệp trong `reference/` | **1.579** |
| Sản phẩm | 2 (`Cloud`, `Self-Hosted`) |
| Tab | Guides · API · Release notes |
| Nhóm trong tab Guides | **14** |
| Ngôn ngữ | 8 |
| Nền tảng | Mintlify (`docs.json`) |

### 2.2 Cấu trúc điều hướng — ba tầng, không hơn

```json
navigation.products[]
  └── .tabs[]
        └── .groups[]
              └── .pages[]        ← chuỗi hoặc object lồng
```

**Điều đáng học:** cấu trúc **product → tab → group → page** cứng nhắc nhưng dễ
đoán. Người đọc luôn biết mình đang ở đâu. Không có "mục lục lồng trong mục lục".

### 2.3 `llms.txt` — thứ Game9K đã học và đã làm đúng

Cấu trúc của họ:

```
# Chainstack Documentation
> Mô tả 1 câu + NÓI RÕ THỨ TỰ: "ordered by usage — highest-traffic protocols first"

## Node APIs
- [Ethereum node API](/reference/ethereum/llms.txt)
- [Solana node API](/reference/solana/llms.txt)
...
```

**Hai điểm đáng chú ý:**

1. **Thứ tự theo mức dùng, và nói rõ điều đó ngay dòng đầu.** Không phải thứ tự ABC, không
   phải thứ tự nội bộ. Đây là quyết định về **người đọc**, được ghi ra.
2. **Mỗi mục trỏ tới `llms.txt` con, không trỏ tới trang.** Cây phân cấp, mỗi tầng tự mô tả.
3. Mỗi trang có `.md` (thêm đuôi), kèm MCP server và sitemap.

**Game9K đã làm điều này rồi** — [`scripts/generate_llms_txt.py`](../../scripts/generate_llms_txt.py),
69 trang, 16 index con, có `--check` trong CI. Đây là một trong ít chỗ Game9K **ngang**
Chainstack về phương pháp, dù quy mô nhỏ hơn nhiều (69 vs 434+1.579).

### 2.4 Cái KHÔNG nên bắt chước

| Của họ | Vì sao không hợp Game9K |
|---|---|
| **2 sản phẩm × 3 tab** | Game9K có một sản phẩm, một chain. Dựng 2 product ngay là tạo cấu trúc rỗng |
| **1.579 tệp `reference/`** | Sinh bằng script từ OpenAPI. Game9K chưa có OpenAPI đủ chín để sinh |
| **Tách "Cloud" / "Self-Hosted"** | Game9K không có bản self-hosted. Không được tạo tab không có nội dung |
| **8 ngôn ngữ** | Game9K làm VI + EN (đã có `changelog/README.en.md`). Thêm 6 ngôn ngữ nữa là chi phí duy trì không có người đọc |

---

## 3. Mintlify — đánh giá thẳng

Repo `Game9Kmintlify` hiện là **template mặc định chưa sửa**:

```mdx
---
title: "Introduction"
description: "Welcome to your project"
---
Write a short description of your product here.
<Tip>Ready to make this your own? Start by editing this page…</Tip>
```

Nội dung: `index.mdx` · `quickstart.mdx` · `docs.json` · `logo/` · `.mintignore`. **6 KB.**

### 3.1 Mintlify cho gì

| Được | Mất |
|---|---|
| `llms.txt` sinh tự động | **$** — Mintlify tính phí theo seat/usage cho team |
| Search + AI assistant sẵn | Khoá vào nền tảng: `docs.json` là định dạng riêng |
| Components (`<Card>`, `<Tip>`, `<Steps>`) | Không kiểm được bằng script của mình trước khi deploy |
| Deploy + preview mỗi PR | Nội dung sống ở repo của họ hoặc qua build của họ |

### 3.2 Xung đột với nguyên tắc đã có của Game9K

[ADR-0019](../08-adr/ADR-0019-portal-khong-fork.md) chốt: **portal tự viết, không fork** —
vì lý do license (loại Plane/OpenProject vì AGPL/GPL).

Mintlify **không** phải vấn đề license — nó là **dịch vụ thương mại**. Nhưng cùng một loại
câu hỏi: *có nên phụ thuộc vào bên ngoài cho thứ thuộc lõi không?*

Và Game9K **đã có** hệ kiểm tra tài liệu bằng script:
`generate_llms_txt.py --check`, `check_links.py` (**675** link), `check_claims.py`,
`check_changelog.py`, 21 `check_*.py` tổng cộng. Mintlify **không chạy** những script đó
trước khi publish — tức là **mất cổng kiểm tra**.

### 3.3 Khuyến nghị

**Không dùng Mintlify cho `docs/` hiện tại.** Lý do không phải "Mintlify dở" — nó tốt. Lý do:
Game9K đã có **cổng chất lượng tài liệu tự động** và Mintlify sẽ nằm **ngoài** cổng đó.

**Dùng Mintlify (hoặc tương đương) chỉ khi** có nhu cầu cụ thể mà bản tự viết không đáp được:
- API reference sinh từ OpenAPI cho **bên thứ ba** đọc (không phải nội bộ)
- Cần search + AI assistant cho người dùng cuối
- Có ≥1 người chịu trách nhiệm nội dung tài liệu công khai

Hiện tại **chưa có** cả ba. Nên: giữ `docs/` như hiện tại, và **không** dựng thêm một
portal thứ hai để trôi nội dung.

> **Cụ thể:** nếu dựng Mintlify bây giờ, Game9K sẽ có **hai** nơi chứa tài liệu, và
> `check_claims.py` / `check_links.py` chỉ bảo vệ **một**. Đó là cách tài liệu trôi — và
> ADR-0023 được viết chính vì tài liệu đã trôi một lần.

---

## 4. Điều đáng học nhất từ Chainstack — không phải tài liệu, mà là **thứ tự**

`llms.txt` của họ nói ngay dòng đầu:

> *"Sections are ordered by usage — highest-traffic protocols (Ethereum, Solana,
> Hyperliquid, TON, TRON) first."*

Đây là một quyết định **về người đọc**, được ghi ra công khai. Game9K chưa làm điều này:
`llms.txt` hiện xếp theo **thứ tự thư mục** (`00-framework`, `01-requirements`, …), tức
theo **cấu trúc nội bộ**, không theo **nhu cầu người đọc**.

**Đề xuất Q10:** thêm một dòng đầu `llms.txt` nói rõ thứ tự đang dùng, và cân nhắc đổi sang
thứ tự theo mức dùng thật (đo bằng số lần đọc nếu có, hoặc theo mục đích: *chơi game* →
*xây studio* → *đầu tư* → *kiến trúc*).

---

## 5. Việc phải làm

| # | Việc | Ai | Ưu tiên |
|---|---|---|---|
| **Q10** | `llms.txt`: ghi rõ thứ tự hiện tại, hoặc đổi sang thứ tự theo người đọc | PO | Trung bình |
| **Q11** | Quyết: có dùng Mintlify không, và nếu có thì cho phần nào | PO | Thấp — chưa có nhu cầu |
| **Q12** | Sửa ba khẳng định Chainstack trong mọi tài liệu pitch (nếu có) | AI | Cao — nếu đã dùng trong pitch |

---

## 6. Tự kiểm — tài liệu này sai ở đâu?

1. **§1.3 "không kiểm chứng được" là về nguồn công khai**, không phải khẳng định sai. Có thể
   Chainstack thật sự có nhiều nhân sự người Việt — tôi chỉ không tìm được bằng chứng.
2. **§2.1 số tệp có thể đếm trùng** — `find docs -name "*.mdx"` = 434, nhưng có thể có file
   không xuất bản. Con số dùng để so quy mô, không phải số trang thật.
3. **§3.3 có thể quá bảo thủ.** Nếu PO muốn một docs site công khai đẹp cho nhà đầu tư, Mintlify
   làm điều đó nhanh hơn nhiều so với tự viết. Đánh đổi thật: **tốc độ vs cổng kiểm tra**.
4. **Tôi chưa đọc hết 434 tệp** — chỉ đọc `docs.json`, `llms.txt`, và mẫu cấu trúc. Kết luận về
   "cấu trúc 3 tầng" dựa trên `docs.json`, không phải toàn bộ nội dung.
