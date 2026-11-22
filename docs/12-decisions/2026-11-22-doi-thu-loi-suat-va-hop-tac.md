# Đối thủ sản phẩm lợi suất Basis — và khả năng hợp tác

**Ngày:** 2026-11-22
**Bối cảnh:** PO hỏi *"các đối thủ nào làm sản phẩm lợi suất Basis, và họ có hợp tác được với tôi không?"*
**Liên quan:** [ADR-0024](../08-adr/ADR-0024-san-pham-loi-suat-tach-roi.md) · [ADR-0025](../08-adr/ADR-0025-game9k-foundation-san-pham-loi-suat.md)
**Cách đọc:** đây là **khảo sát**, không phải khuyến nghị đầu tư. Số liệu lấy từ nguồn công khai, ghi ngày.

---

## 1. Phát hiện quan trọng nhất — trước cả danh sách đối thủ

**Danh mục Basis đang thu hẹp mạnh trong 2026.** Đây không phải ý kiến, là số liệu công bố:

| Chỉ số | 2024 | 2026 |
|---|---|---|
| `sUSDe` APY (Ethena) | ~18% (bình quân khởi điểm 10,66%) | **3,5–4,1%** mọi tháng đã báo cáo |
| Basis như % tài sản đảm bảo của Ethena | ~11% (tháng 4/2026) | **~1%** (tháng 6/2026) |
| Funding ETH | bình quân 13,0% | 4,9% (2025); **96 ngày âm liên tiếp** tới 5/2026 |

Nguồn: cập nhật quản trị Ethena (17/7/2026, 28/5/2026), tổng hợp tại
[leodex — stablecoin yield 2026](https://leodex.io/editorial/best-stablecoin-yield-strategies-2026)
và [sumcap — The Reinvention of Ethena](https://www.sumcap.xyz/blog/ethena-reinvented).

**Ethena tự gọi việc này là "capitulating at the very bottom of the funding chart"** — đầu hàng
đúng đáy. Họ chuyển sang lending, RWA, và **equity basis** (cổ phiếu token hoá + perp cổ phiếu,
từ 25/9/2026).

**Hệ quả cho Game9K:** nếu làm sản phẩm Basis **bây giờ**, ta gia nhập đúng lúc nguồn lợi suất
đã cạn. Không phải "muộn" — mà là **sai chu kỳ**. Renzo Basis ra mắt 9/9/2026, giữa lúc đó.

> Điều này **không** bác ADR-0024 (quyết định làm dòng sản phẩm riêng vẫn đúng). Nó bác một
> giả định ngầm: rằng Basis là nguồn lợi suất ổn định. Đó là giả định của 2024, không phải 2026.

---

## 2. Ba tầng đối thủ

### Tầng 1 — Synthetic dollar (Basis là *động cơ*, không phải sản phẩm)

| Dự án | Sản phẩm | Quy mô | Đặc điểm |
|---|---|---|---|
| **Ethena** | USDe / sUSDe | ~$4,1B | Basis còn ~1% sổ. Nay là "quỹ lợi suất" đa nguồn |
| **Resolv** | USR / RLP | ~$310M | **Chia tầng**: USR lãi cố định (7,8%), RLP chịu lỗ trước (14%) |
| **Usual** | USD0 / USD0++ | — | **Không phải basis** — RWA/T-bill. Đừng nhầm |
| **Bracket** | BR | — | Cùng nhóm delta-neutral |
| **Reflect Money** | — | — | Basis trên perp **Solana** — gần Game9K nhất về chain |

### Tầng 2 — Sản phẩm Basis tự động (đối thủ **trực tiếp**)

Đây là nhóm giống "Renzo Basis" nhất:

| Dự án | Chain | Cơ chế | Ghi chú |
|---|---|---|---|
| **Renzo Basis** | Hyperliquid | Tự mở spot + short perp BTC/HYPE | Ra mắt 9/9/2026. Có *hedge guard*, *yield guard*, *safety buffer* |
| **Basis Markets (BTX)** | **Solana** | Nối API key tới Binance/Bybit/Bitget/KuCoin/WOO X | DAO, token `BASIS`. **Đối thủ trực tiếp nhất** |
| **Gauntlet + Drift** | **Solana** | Vault do Gauntlet tuyển chọn, short perp Drift | Mô hình "curated vault" |
| **Kamino / Solstice** | Solana | Vault lợi suất, một phần delta-neutral | Solstice: basis SOL 10–18% khi funding ổn định |

### Tầng 3 — Sàn và hạ tầng (không phải đối thủ — là **đối tác tiềm năng**)

Hyperliquid · Drift · Jupiter · Binance · Bybit

---

## 3. Họ có hợp tác được không?

Câu trả lời thẳng: **được, nhưng không phải bây giờ — và không phải theo cách PO có thể đang nghĩ.**

### 3.1 Vấn đề: Game9K chưa có gì để đổi

Hợp tác là trao đổi. Game9K hiện có:

| Có | Chưa có |
|---|---|
| Ý tưởng (KVU) đã chứng minh ở tầng mô hình | Người dùng |
| Thiết kế on-chain (19 instruction, chưa code) | TVL |
| Thương hiệu mới, chưa ai biết | Track record |
| — | Giấy phép |

Tầng 1 (Ethena, Resolv) **không** hợp tác với dự án tiền-ra-mắt không có TVL. Họ có
iUSDe cho tổ chức, nhưng đó là kênh institutional, không phải kênh game.

### 3.2 Cái Game9K **có thể** bán được — và đây là điểm mấu chốt

Thứ duy nhất Game9K có mà tầng 2 và tầng 3 **cần** là: **một tập người dùng game đã xác thực
danh tính và có hành vi chơi thật.**

Cụ thể:
- **Sàn perp** (Drift, Hyperliquid) cần volume và người dùng mới → họ có **grant** và chương
  trình tích hợp.
- **Vault curator** (Gauntlet, Kamino) cần **kênh phân phối** → họ sẵn sàng làm vault riêng.
- **Basis Markets** cần người dùng ngoài giới trader chuyên nghiệp.

Nhưng Game9K chỉ có thể bán điều đó **sau khi có người dùng**. Trước đó, không ai cần.

### 3.3 Thứ tự đúng

| Giai đoạn | Việc làm được | Đòn bẩy |
|---|---|---|
| **Bây giờ** | Không đàm phán. Ghi nhận landscape, theo dõi | Không có |
| **Sau GA1 có người dùng** | Grant từ Drift/Jupiter; vault đồng thiết kế với Gauntlet | Người dùng |
| **Sau khi có TVL** | Tầng 1 mới nghe máy | Phân phối |
| **Không bao giờ** | Bán Basis cho công chúng **tự vận hành** mà chưa có giấy phép | — |

---

## 4. ⚠️ Phát hiện buộc sửa ADR-0025: "phân phối" **cũng** có thể phải có giấy phép

ADR-0025 §3.2 đề xuất **phương án A — chỉ phân phối, không tự vận hành**, và ghi rủi ro
"thấp nhất". **Điều này có thể sai.**

Theo **Securities Investment Business Act (SIBA)** của Cayman, danh sách hoạt động bị điều
chỉnh **không chỉ** có "quản lý":

> *"making arrangements in relation to the securities **with a view to another person dealing in
> securities**"* — tức **securities arranging**

Và hướng dẫn của hãng luật nêu rõ danh sách người phải có giấy phép gồm:
> *"market makers, broker-dealers, **securities arrangers**, securities advisors and securities
> managers"*

Nguồn: [Stuart's Law — SIBL Guidance Note](https://www.stuartslaw.com/cms/document/SIBL_Guidance_Note.pdf),
[Harneys — SIB](https://www.harneys.com/insights/securities-investment-business-in-the-cayman-islands/).

**Nghĩa là:** nếu Game9K đưa giao diện cho người chơi tiếp cận sản phẩm Basis của bên thứ ba,
và **thu phí** cho việc đó, Game9K có thể đang **arranging securities** — một hoạt động cần
đăng ký/giấy phép, không miễn phí.

**Vì vậy nhận định "rủi ro thấp nhất" ở ADR-0025 §3.2 phải hạ xuống "rủi ro chưa xác định".**

Đây là lỗi của tôi: tôi phân loại rủi ro theo trực giác (không giữ tiền ⇒ an toàn) mà không
kiểm danh sách hoạt động bị điều chỉnh. Không giữ tiền **không** đồng nghĩa không bị điều chỉnh.

**Câu hỏi mới cho luật sư (câu thứ 4):**
> Nếu Game9K chỉ hiển thị/phân phối sản phẩm lợi suất của bên đã có giấy phép và thu **phí phân
> phối**, hoạt động đó có phải "securities arranging" theo SIBA (hoặc tương đương) không?

---

## 5. Rủi ro hợp tác phải nói rõ

Nếu Game9K phân phối sản phẩm của đối tác:

| Rủi ro | Ai chịu |
|---|---|
| Đối tác bị hack, mất tài sản người dùng | Người dùng mất tiền; **Game9K mất thương hiệu** |
| Funding âm, lợi suất về 0 | Người dùng thất vọng; Game9K là mặt tiền |
| Đối tác bị cơ quan quản lý xử lý | Game9K bị điều tra theo vì đã phân phối |
| Hợp đồng không nói rõ ai chịu gì | **Game9K chịu hết** theo mặc định |

Đây chính là rủi ro tôi đã ghi ở [ADR-0024 §7](../08-adr/ADR-0024-san-pham-loi-suat-tach-roi.md):
**tách biệt kỹ thuật không tách biệt thương hiệu.** Hợp tác làm rủi ro này **tăng**, không giảm —
vì người dùng thấy tên Game9K trên sản phẩm của người khác.

---

## 6. Tự kiểm — tài liệu này sai ở đâu?

1. **Số liệu là ảnh chụp.** APY funding thay đổi hàng tuần. Nếu funding hồi phục, kết luận
   "sai chu kỳ" ở §1 có thể đảo trong vài tháng. Phải tra lại trước khi dùng.
2. **Danh sách có thể thiếu.** Tôi tra bằng tìm kiếm công khai; các sản phẩm mới trong 2026
   có thể chưa được lập chỉ mục. Vắng mặt **không** có nghĩa không tồn tại (nguyên tắc
   [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md)).
3. **§4 có thể quá chặt.** Có thể có miễn trừ cho "phân phối thuần kỹ thuật" (chỉ hiển thị,
   không giới thiệu, không thu phí). Phải hỏi luật sư.
4. **Tôi chưa kiểm giấy phép thực tế của từng đối tác.** Không có nghĩa họ đều hợp pháp ở
   mọi thị trường.
