# White paper & tài liệu gọi vốn

> Tài liệu dành cho **nhà đầu tư, đối tác, studio** — không phải tài liệu kỹ thuật.
> Mọi con số đều trỏ về artifact kiểm chứng được trong repo này.

| File | Nội dung | Đối tượng |
|---|---|---|
| [`whitepaper-vi.md`](whitepaper-vi.md) | White paper đầy đủ: vấn đề, giải pháp, **5W1H**, **SWOT + TOWS**, mô hình kinh doanh, kinh tế đơn vị, lộ trình, rủi ro, "điều không hứa" | Nhà đầu tư, đối tác |
| [`yellowpaper-vi.md`](yellowpaper-vi.md) | **Yellow Paper (YP-1.3)** — đặc tả *đang được cài đặt*: máy trạng thái, **Build Diff (§2.3)**, đường cong, **`GATE_TABLE` (§4.4)**, 13 bất biến, mã lỗi, ranh giới tin cậy, và **mục những gì chưa có code**. Canh khớp `sim/` + `check_yellowpaper_math.py` | Kỹ sư, kiểm toán viên |
| [`yellowpaper-formal-vi.md`](yellowpaper-formal-vi.md) | **Yellow Paper hình thức đầy đủ** — hệ tiên đề, `u128` fixed-point, Bradley–Terry, neo Merkle RFC 6962, ôtômat quản trị, **hai hồ sơ tham số `VGBC-4T` vs `VBOND-LV`**, kiểm chứng `S1–S9`. Đọc kèm bảng **xuất xứ + 3 điểm lệch** ở đầu file | Kiểm toán viên, nghiên cứu |

## Nguyên tắc của bộ tài liệu này

1. **Không có số liệu không kiểm được.** Mỗi tuyên bố có link tới artifact hoặc nguồn công khai có ngày.
2. **Có mục "Điều chúng tôi KHÔNG hứa".** Các dự án khác không có mục này, và đó là dấu hiệu xấu.
3. **Rủi ro lớn nhất được nêu là rủi ro tự gây** (R11 — nới điều kiện để tăng volume), không phải rủi ro thị trường.
4. **Pháp lý chưa xong được ghi rõ** là điều kiện chặn GA, không được giấu.
5. **Hai Yellow Paper, hai vai trò.** `yellowpaper-vi.md` là bản *đang cài đặt* và
   **thắng** khi lệch với bản hình thức `yellowpaper-formal-vi.md`; bản hình thức
   đóng vai trò tham chiếu lý thuyết và ghi rõ chỗ nó khác canon.
6. **Yellow Paper thắng khi hai tài liệu lệch nhau.** Một tuyên bố trong White Paper
   không tìm được định nghĩa hình thức trong Yellow Paper là tuyên bố **chưa có cơ sở
   kỹ thuật** — xem [Phụ lục A](yellowpaper-vi.md#phụ-lục-a--bảng-đối-chiếu-white-paper--yellow-paper),
   nơi chính sự lệch này được ghi lại thay vì che đi.

## Đọc nhanh

- **Kỹ sư / kiểm toán viên** → [`yellowpaper-vi.md`](yellowpaper-vi.md): §3 (đường cong), §9 (bất biến), §14 (chưa có code)
- **Nhà đầu tư** → [`whitepaper-vi.md`](whitepaper-vi.md): §2 (giải pháp), §6 (mô hình), §9 (rủi ro)

- Muốn hiểu sản phẩm trong 2 phút → [§1 Vấn đề](whitepaper-vi.md#1-vấn-đề) + [§2 Giải pháp](whitepaper-vi.md#2-giải-pháp)
- Muốn đánh giá mô hình kinh doanh → [§6](whitepaper-vi.md#6-mô-hình-kinh-doanh) + [§7](whitepaper-vi.md#7-kinh-tế-đơn-vị)
- Muốn đánh giá rủi ro → [§4 SWOT](whitepaper-vi.md#4-swot) + [§9](whitepaper-vi.md#9-rủi-ro--cách-tự-khoá-tay)
- Muốn kiểm chứng → [§12 Phụ lục](whitepaper-vi.md#12-phụ-lục-bằng-chứng)
