# `llms.txt` — index cho mô hình đọc tài liệu

## Vì sao có

Tài liệu Game9K là **69 trang** trong 18 thư mục, cộng **97 endpoint** trong
`openapi.yaml`. Không có index thì một LLM (hoặc người mới) phải đọc cả cây thư mục
để biết cái gì ở đâu — và nó sẽ đọc sai thứ tự, bắt đầu từ ADR thay vì từ tổng quan.

`llms.txt` là quy ước ([llmstxt.org](https://llmstxt.org)) để mô hình biết **nên đọc
gì trước**. Bản này **phân tầng**: `llms.txt` ở gốc là mục lục nhỏ (1,3 KB), mỗi phần
một `docs/<phần>/llms.txt` liệt kê trang của phần đó.

| Tệp | Kích thước | Nội dung |
|---|---:|---|
| `llms.txt` | ~1,3 KB | Mục lục gốc — 5 phần, thứ tự theo mức dùng |
| `docs/*/llms.txt` | 16 tệp, ≤ 6 KB | Trang của từng phần, kèm mô tả một dòng |
| `docs/03-api/llms.endpoints.txt` | — | 97 endpoint, không chỉ tệp spec |

## Thứ tự phần là quyết định thiết kế

Mô hình đọc phần ĐẦU của tệp. Thứ tự ở đây:

```
Bắt đầu đọc (README)
  → Hiểu sản phẩm (yellow paper, yêu cầu)
  → Hiểu kỹ thuật (hợp đồng, API, dữ liệu, kiến trúc)
  → Quá trình & quyết định (ADR, cổng, quy trình)
```

Không theo alphabet, không theo số thư mục. ADR đứng cuối vì nó trả lời "vì sao",
không phải "là gì" — đọc ADR trước khi biết sản phẩm làm gì là đọc ngược.

## Nguồn tham khảo — và cái gì CỐ Ý không lấy

Học từ [`chainstack/dev-portal`](https://github.com/chainstack/dev-portal) ba điều:

| Lấy | Vì sao |
|---|---|
| Phân tầng thay vì một tệp phẳng | Tệp phẳng sẽ phình và bị cắt cụt |
| Thứ tự theo mức dùng, không alphabet | Mô hình chỉ đọc phần đầu |
| `--check` để CI bắt tài liệu cũ | Không có nó, file lỗi thời sau 2 PR |

**Không lấy** — vì khác bối cảnh, không phải vì kém:

| Của Chainstack | Vì sao không áp dụng |
|---|---|
| Đọc danh sách trang từ `docs.json` (Mintlify) | Game9K không dùng Mintlify, không có `docs.json` |
| Link tới `.md` do Mintlify phục vụ | Chưa có site docs công khai; link trỏ GitHub blob |
| Xếp 27 protocol theo traffic | Game9K không có 27 sản phẩm — có 5 phần tài liệu |
| Cả một nền tảng docs (1.504 commit) | Game9K cần index, không cần thay hạ tầng tài liệu |

## Chạy

```bash
python3 scripts/generate_llms_txt.py           # ghi lại
python3 scripts/generate_llms_txt.py --check   # CI: exit 1 nếu lỗi thời
```

CI chạy `--check` trong `.github/workflows/docs.yml`. Thêm hoặc đổi tên tệp docs mà
không chạy lại script ⇒ đỏ.

## Giới hạn phải nói rõ

1. **Đây là index, không phải docs site.** Nó giúp mô hình *tìm* tài liệu; nó không
   render, không tìm kiếm, không có versioning.
2. **Link trỏ GitHub blob**, không phải `game9k.com`. Khi có docs site, đổi `BLOB`
   ở đầu script là xong — phần còn lại không phụ thuộc.
3. **Mô tả một dòng lấy từ câu đầu tiên của mỗi tệp.** Tệp nào mở đầu bằng bảng hoặc
   blockquote sẽ không có mô tả. Đó là lý do một số mục chỉ có tên.
