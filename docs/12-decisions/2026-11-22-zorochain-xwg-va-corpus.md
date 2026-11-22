# ZoroChain · X World Games · và câu hỏi "chờ corpus trước?"

**Ngày:** 2026-11-22
**Nguồn:** `ZoroChain_WhitePaper_EN.pdf` (35 trang) · `X World Games White Paper {v2.0.0}.pdf` (56 trang) · corpus trong repo
**Liên quan:** [ADR-0022](../08-adr/ADR-0022-the-loai-cong-bang.md) · [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md) · [nghiên cứu XWG](2026-11-22-nghien-cuu-xwg-games.md)

---

## 1. Trả lời trước: **corpus KHÔNG trả lời được câu P1**

PO hỏi có nên chờ xem corpus trước khi thêm trục `stage`. Câu trả lời: **không chờ được**,
vì corpus không chứa dữ liệu cần.

### 1.1 Corpus có gì

[`2026-11-21-builddiff-corpus-va-nguong.md`](2026-11-21-builddiff-corpus-va-nguong.md) §1:
**4 game HTML5 + 1 cặp phiên bản**, đo `BuildDiff` (`Δfiles`, `δ`).

| Game | Kích thước |
|---|---:|
| pacman | 70 KB |
| HTML5-Asteroids | 247 KB |
| devil-glitches | 257 KB |
| slither.io-clone | 4,8 MB |
| sandboxels v1.12 → v1.13.2 | 24,8 → 24,3 MB |

Corpus này đo **lượng thay đổi mã nguồn**. Nó **không** đo `D_7`, `d̄_act`, hay `VPH`.

### 1.2 `θ_D7,C` đến từ đâu — và đây là điểm phải nhìn thẳng

[ADR-0022](../08-adr/ADR-0022-the-loai-cong-bang.md) §2, bảng Q5:

| `genre_id` | `θ_D7,C` | Nguồn | Độ tin |
|---|---:|---|---|
| `hyper-casual` | 0,080 | Mistplay 2023: 5,90% | suy ra |
| `puzzle` | 0,140 | Mistplay 2023: 12,18% | suy ra |
| `arcade-action` | 0,090 | action 7,64% / shooting 6,45% | suy ra |
| `idle-incremental` | 0,120 | — | **`assumed`** |
| `multiplayer-arena` | 0,100 | — | **`assumed`** |
| `simulation-strategy` | 0,100 | — | suy ra |

**Không ô nào trong 6 ô có dữ liệu đo trực tiếp.** Ba ô "suy ra" là nội suy từ benchmark
của bên thứ ba (Mistplay 2023); hai ô là **giả định thuần**.

### 1.3 Hệ quả — và đây là lý do P1 phải hoãn

Muốn quyết "có nên tách `stage`" thì cần biết: `D_7` của game **beta** khác `D_7` của game
**đã phát hành** bao nhiêu. Repo **không có một con số nào** trả lời câu đó.

Nếu thêm trục `stage` bây giờ, ta sẽ:
- Nhân số ô từ 6 lên 18
- Trong khi **cả 6 ô hiện tại chưa có dữ liệu thật**
- Tức nhân **giả định** lên 3 lần, không phải nhân **tri thức** lên 3 lần

**Quyết định: P1 hoãn. Điều kiện mở lại ghi ở §5.**

> Đây là chỗ tôi suýt mắc lỗi: ở [tài liệu XWG](2026-11-22-nghien-cuu-xwg-games.md) tôi đã
> đề xuất P1 ở mức ưu tiên **Cao**. Sau khi kiểm corpus, đúng ra phải là **Hoãn**. Đề xuất
> cũ dựa trên lập luận đúng (toán học) nhưng thiếu kiểm tra dữ liệu sẵn có.

---

## 2. ZoroChain — hạ tầng, không phải bệ phóng

### 2.1 Họ xây gì

| Thành phần | Vai trò |
|---|---|
| **RootChain** | Chain gốc, duy nhất, quản `MappingChain` + `ApplicationChain` |
| **MappingChain** | Mỗi public chain (Ethereum, NEO…) một mapping chain; "dịch" giao dịch sang định dạng Zoro |
| **ApplicationChain** | Chain riêng cho từng ứng dụng game |
| **ApplicationEngine** | Nút tính toán cho nhà phát triển game |

Consensus: **STC (SpringThunder)** — VRF-BFT xếp hạng node theo *độ tin cậy* = `Fx(mortgage,
proof-of-workload)`; top 100 node là ứng viên.

### 2.2 Điểm đáng chú ý nhất — "Proof-of-workload" gần KVU hơn ta tưởng

```
Proof-of-workload: lịch sử xác nhận giao dịch + khối → điểm tích luỹ cho node
Điều chỉnh mỗi 604.800 khối (~1 tuần):  NewWorkload = 0,9 × OldWorkload
```

Đây là **điểm dựa trên hành vi thật đã xảy ra**, không mua được bằng tiền, và **giảm dần**
theo thời gian nếu không tiếp tục đóng góp.

Đó là **cùng nguyên tắc** với `GameScore` của Game9K. ZoroChain làm điều này cho **node** năm
2019; Game9K làm cho **phiên bản game**.

> **Dùng được trong tài liệu:** đây là tiền lệ cho thấy "điểm dựa trên hành vi thật" không
> phải ý tưởng viển vông — nhưng **chưa ai áp nó vào đơn vị tài sản là phiên bản**. Đúng
> phân loại `NO_COUNTEREXAMPLE`, không phải "chưa ai từng nghĩ".

### 2.3 Nhưng họ không có gì của một bệ phóng

| Cần cho bệ phóng | ZoroChain có? |
|---|---|
| Tài trợ theo đơn vị (version) | ❌ Không |
| Escrow + milestone | ❌ Không |
| Cổng chất lượng | ❌ Không |
| Đơn vị tài sản = phiên bản | ❌ Không — đơn vị là **chain** |

Họ xây **đường ống**, không xây **thị trường**. Đó là lý do họ không phải đối thủ — và cũng
là lý do họ không chứng minh được gì về mô hình của Game9K.

### 2.4 Token ZORO — cùng bệnh với XWG

```
ZORO · tổng 20 tỷ · 18 tỷ mining (90%) · 2 tỷ pre-mining (10%)
Mining: 50% RootChain, 50% MappingChain
Giảm 5% mỗi 12.700.800 khối (~147 ngày)
```

**90% dành cho mining** = lạm phát theo lịch trình. Cùng cấu trúc với XWG (49% mining pool).
Hai dự án, hai chain khác nhau, **cùng một lỗi**: phần lớn cung dành cho phát hành liên tục.

---

## 3. X World Games whitepaper — số liệu cụ thể hơn trang web

### 3.1 Phân bổ token — con số gốc của vấn đề

| Hạng mục | % | Lịch mở |
|---|---:|---|
| **Mining Pool** | **49%** | 0,83% tại TGE, mở **hàng tháng trong 10 năm** |
| Strategic Sale | 17% | 10% tại TGE, mở dần |
| Foundation | 9% | theo tiến độ sản phẩm/thị trường, **10 năm** |
| Team | 9% | cliff 6 tháng, mở nửa năm một lần trong 10 năm |
| Seed Sale | 8% | cliff 6 tháng, mở nửa năm một lần trong 5 năm |
| Marketing | 5% | 50% tại TGE, mở hàng quý trong 1 năm |
| Liquidity / MM | 3% | mở hoàn toàn tại TGE |
| Tổng | **100%** | tổng cung **10 tỷ** |

**Tính ra:** 49% của 10 tỷ = **4,9 tỷ token mining pool**. Lưu hành hiện tại **3,42 tỷ**.

⇒ Nếu toàn bộ mining pool được phát hành, cung lưu hành đi từ **3,42 → ~8,3 tỷ = +143%**.

**Đây là động cơ lạm phát, bằng số cụ thể.** Không phải "token giảm giá vì thị trường" —
mà vì **nguồn cung theo lịch trình tăng hơn gấp đôi**.

### 3.2 P2E2S — cây cầu mà KVU cấm xây

XWG whitepaper §Tokenomics:

> *"X World Games has created a new Web3 gaming economic model: **Play-to-Earn-to-Staking
> (P2E2S)**… LUCID sẽ là tài sản thưởng chính trong game và được dùng để người chơi tham gia
> **X Pool (staking pools) để kiếm $XWG**."*

Đây chính xác là **cây cầu giữa chơi và tài chính**:

```
chơi → LUCID → stake → $XWG → bán
```

KVU của Game9K nói ngược lại: **điểm không mua được bằng tiền, và không quy đổi thành tài
sản bán được**. Mọi cơ chế `play → stake → token` đều phá điều đó.

> **Đây là so sánh mạnh nhất tìm được.** Không phải "họ làm khác", mà **"họ xây đúng cây cầu
> mà KVU được thiết kế để chặn"** — và kết quả là $154K vốn hoá.

### 3.3 Hai thứ XWG làm ĐÚNG mà ta nên học

| Điều đúng | Vì sao |
|---|---|
| **Revenue model 4 dòng rõ ràng**: NFT sales · Player subscriptions/services · Transaction fees · Advertising & partnerships | Nhiều whitepaper GameFi **không có** phần này. Họ có, và đó là doanh thu thật (không phải token) |
| **Founder có tên + lịch sử sản phẩm thật**: Fernando Liu; *Belle Battle Musou* >1 triệu người chơi | Kiểm được. Khác với team ẩn danh |

**Bài học cho Game9K:** whitepaper cần một mục **"Doanh thu đến từ đâu"** tách khỏi token.
Game9K có: `graduation_fee` 200 bps, `trade_fee` 100 bps, phí phân phối. Đã có trong
[yellowpaper §3.5](../11-whitepaper/yellowpaper-vi.md) nhưng **chưa có mục riêng dạng
"revenue lines"** dễ đọc cho nhà đầu tư.

### 3.4 Xác nhận ADR-0025: "Foundation" của họ là **một phần phân bổ token**

XWG có hạng mục **"Foundation 9%"** — mở dần 10 năm, dùng cho *auditing, consulting, branding,
researching, legal, fundraising, overhead*.

Đây **xác nhận** điều [ADR-0025](../08-adr/ADR-0025-game9k-foundation-san-pham-loi-suat.md)
nói: "Foundation" là **hình thức/vai trò**, không phải công ty thương mại vận hành sản phẩm.
Foundation của XWG **giữ token**, không **bán sản phẩm lợi suất**.

> Nếu PO vẫn muốn "Game9K Foundation", mô hình đúng là: Foundation **giữ** một phần token/nghĩa
> vụ giao thức (audit, pháp lý, tiêu chuẩn), **không** vận hành kinh doanh. Đúng như ADR-0025 §3.1.

---

## 4. XWG là ngoại lệ hay quy luật? — **n = 2, chưa đủ kết luận**

| Dự án | Năm | Nguồn lợi suất | Đơn vị tài sản | Cổng chất lượng | Kết quả |
|---|---|---|---|---|---|
| **XWG** | 2018 | Token (49% mining pool) + P2E2S | 1 token / 203 game | Không | Vốn hoá ~$154K |
| **ZoroChain** | 2019 | Token (90% mining) | 1 token / N chain | Không | Không còn hoạt động đáng kể |

**Cả hai đều:** token duy nhất cho nhiều game · không có cơ chế chất lượng · phần lớn cung
dành cho phát hành liên tục.

**Nhưng n = 2 không phải bằng chứng quy luật.** Đây là **hai quan sát nhất quán với dự đoán
của KVU**, không phải chứng minh KVU đúng. Muốn nói "quy luật" cần mẫu lớn hơn và phải kiểm
các trường hợp **thành công** — nếu có dự án gộp mà vẫn sống, đó là phản ví dụ.

**Việc cần làm nếu muốn kết luận:** lập bảng 10–15 dự án, gồm cả cái **đang sống tốt**, ghi
rõ mô hình và kết quả. Đó là việc của một nghiên cứu riêng, không phải suy ra từ hai PDF.

---

## 5. Quyết định

| # | Quyết định | Trạng thái |
|---|---|---|
| **Q7** | Trục `stage` (developing/beta/released) | **HOÃN** — chờ dữ liệu `D_7` thật |
| **Q8** | Thêm mục "Doanh thu đến từ đâu" vào whitepaper, tách khỏi token | **NÊN LÀM** — học từ XWG |
| **Q9** | Khảo sát 10–15 dự án để kiểm "gộp có luôn thất bại?" | **MỞ** — cần nghiên cứu riêng |

### Điều kiện mở lại Q7

Mở lại **chỉ khi** có đủ một trong hai:

1. Có `D_7` đo được cho **≥ 5 game** ở mỗi nhóm stage trong ít nhất một thể loại, **hoặc**
2. Sau khi ra mắt: phát hiện game beta bị cổng từ chối với tỉ lệ cao bất thường so với game
   đã phát hành (đây là tín hiệu thực nghiệm, mạnh hơn mọi lập luận)

Cho tới lúc đó: dùng chung `θ_D7,C` cho mọi stage, và **ghi rõ trong tài liệu** rằng `θ_D7,C`
được suy ra từ benchmark của game **đã phát hành**, nên áp lên game beta là **giả định**, không
phải đo.

---

## 6. Tự kiểm — tài liệu này sai ở đâu?

1. **§1 kết luận P1 hoãn dựa trên "corpus không có D_7".** Đúng, nhưng có thể có nguồn `D_7`
   khác trong repo tôi chưa thấy (ví dụ trong `sim/`). Đã grep `θ_D7` — chỉ thấy ở `params.toml`
   và ADR-0022. Nếu có nguồn khác, kết luận đổi.
2. **§3.1 con số +143% giả định toàn bộ mining pool được phát hành.** Thực tế có thể ít hơn
   (burn, không dùng hết). Nhưng đó là **trần trên** theo chính lịch của họ.
3. **§4 không kết luận được "quy luật".** Tôi cố ý không kết luận. Nếu ai đọc thành "hai cái
   này chết nên mô hình gộp sai", đó là **đọc quá** — n = 2.
4. **ZoroChain có thể vẫn hoạt động** — tôi không kiểm trạng thái hiện tại. "Không còn hoạt
   động đáng kể" là suy luận từ việc không tìm thấy dữ liệu thị trường, không phải quan sát.
   Theo [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md): vắng mặt không có
   nghĩa không tồn tại.
