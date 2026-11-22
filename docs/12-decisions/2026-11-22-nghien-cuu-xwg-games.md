# Nghiên cứu X World Games (xwg.games) — áp dụng gì vào Game9K

**Ngày:** 2026-11-22
**Nguồn:** [xwg.games](https://xwg.games/) · [xwg.games/games](https://xwg.games/games) · dữ liệu thị trường công khai
**Liên quan:** [ADR-0022](../08-adr/ADR-0022-the-loai-cong-bang.md) · [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md) · [ADR-0024](../08-adr/ADR-0024-san-pham-loi-suat-tach-roi.md)

> **Cách đọc:** đây là khảo sát, không phải ca ngợi và không phải chê bai. XWG có thứ
> đáng học và thứ **phải tránh**. Cả hai đều phải ghi.

---

## 0. Tóm tắt một câu

XWG có **203 game trên một portal** và thương hiệu tốt — nhưng token của họ xuống
**~$154K vốn hoá** từ đỉnh `$0,33`. Đó chính xác là mô hình mà [ADR-0024](../08-adr/ADR-0024-san-pham-loi-suat-tach-roi.md)
cảnh báo: **portal lớn + token mỏng = token hấp thụ mọi rủi ro.**

**Áp dụng cái họ làm đúng. Đừng áp dụng cái đã làm họ xuống.**

---

## 1. Họ là gì — số liệu

| Chỉ số | Giá trị | Nguồn / ngày |
|---|---|---|
| Số game trên portal | **203** | `xwg.games/games` |
| Chain | **BNB Chain (BSC)** | nhiều nguồn |
| Thành lập | 2018 (Singapore) | RocketReach |
| Nhân sự | ~29 báo cáo (tự mô tả "100+") | RocketReach |
| Doanh thu báo cáo | ~$5,7M (2026) | RocketReach — *bên thứ ba, chưa xác minh* |
| Token | `XWG`, max 10B, lưu hành ~3,42B | KuCoin, Gate |
| **Vốn hoá** | **~$154K – $192K** (2026) | Gate 4/10/2026; spacegen 6/2026 |
| ATH | `$0,33` | KuCoin |
| Giá hiện tại | ~$0,000045 | Gate 10/2026 |
| Tổng vốn gọi được | $1,2M | spacegen |

**Đọc bảng này đúng cách:** một portal 203 game vận hành 7 năm, doanh thu (báo cáo) $5,7M,
nhưng token chỉ còn $154K vốn hoá. **Token không phản ánh sản phẩm.** Đây không phải
thất bại của portal — đây là thất bại của **thiết kế token**.

---

## 2. Mô hình của họ — và điểm gãy

### 2.1 Cấu trúc

```
XWG token (1 token cho toàn hệ sinh thái)
   ├── 203 game của bên thứ ba  ← KHÔNG phải game của họ
   ├── NFT collections (game khác)
   ├── Swap (Uniswap)
   ├── DAO (community.xwg.games)
   └── Events/quest (quest3.xyz)
```

### 2.2 Điểm gãy — ba lỗi cấu trúc

| Lỗi | Cơ chế | Hậu quả |
|---|---|---|
| **1. Một token cho 203 game** | Mọi game đều "xả" vào cùng một cung | Game tốt bị kéo xuống bởi game xấu; không có giá riêng cho chất lượng |
| **2. Thư mục, không phải bệ phóng** | Họ **liệt kê** game, không **tài trợ** game | Không có cơ chế nào buộc game phải tốt. 203 game = 203 logo |
| **3. Không có cổng chất lượng** | Bất kỳ game nào cũng vào được | Người chơi thử 3 game đầu, thấy kém, bỏ đi. Không có tín hiệu tin cậy |

**Đối chiếu trực tiếp với Game9K:**

| | XWG | Game9K |
|---|---|---|
| Đơn vị tài sản | **1 token cho 203 game** | **1 tài sản cho 1 phiên bản** (KVU) |
| Vai trò | Thư mục (directory) | Bệ phóng (launchpad) — có escrow |
| Cổng chất lượng | **Không có** | `GATE_TABLE` + `θ_D7,C` theo thể loại |
| Ai chịu rủi ro game xấu | **Mọi holder XWG** | Chỉ người tài trợ phiên bản đó |
| Điều kiện mở khoá | Không | Giờ chơi thật + milestone |

**Kết luận:** XWG là **phản chứng hoàn hảo** cho KVU. Họ gộp — mọi thứ vào một token.
Game9K tách — mỗi phiên bản một tài sản. Kết quả của việc gộp là $154K vốn hoá
trên một portal 203 game.

> **Dùng XWG trong pitch thế nào:** không phải "chúng tôi giống họ", mà **"đây là điều
> xảy ra khi bạn gộp"**. Đây là loại bằng chứng mạnh hơn mọi tuyên bố "chưa ai làm".
> Phân loại theo [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md): `PROVEN` —
> số liệu công khai, kiểm được.

---

## 3. Bốn thứ ĐÁNG học

### 3.1 Taxonomy 3 trục — và nó vá đúng một lỗ của Game9K

> ⚠️ **Sửa (2026-11-22):** khi kiểm `docs/04-data/schema.sql`, trục `stage` và các facet
> thiết bị (`mobile_supported`, `orientation`, `secondary_categories`) **không tồn tại**
> trong schema. Đề xuất bên dưới cần **migration**, không phải "dữ liệu đã có".
> Xem [`2026-11-22-catalog-va-doanh-thu.md` §3](2026-11-22-catalog-va-doanh-thu.md).

XWG phân loại mỗi game bằng **ba trục độc lập**:

| Trục | Giá trị quan sát được |
|---|---|
| **Stage** (giai đoạn) | `Developing` · `Alpha` · `Close Beta` · `Open Beta` · `Early Access` · `Released` · `Launched` |
| **Genres** (thể loại) | `PvP` · `PvE` · `TCG` · `RPG` · `MMORPG` · `FPS` · `Strategy` · `Casual` · `Racing` · `Puzzle` · `Breeding` · `Simulation` … |
| **Platforms** | `Web` · `Win` · `Mac` · `Android` · `iOS` |

**Điểm đáng chú ý:** trục **Stage** là thứ Game9K **đang thiếu**.

[ADR-0022](../08-adr/ADR-0022-the-loai-cong-bang.md) định nghĩa 6 nhóm thể loại **đóng**
cho `θ_D7,C`. Nhưng 6 nhóm đó trả lời *"game thuộc loại nào"*, **không** trả lời
*"game đang ở giai đoạn nào"*.

Và điều này **quan trọng về mặt số học**: một game `Open Beta` có `D_7` khác hoàn toàn
một game `Released`. Nếu `θ_D7,puzzle = 0,140` áp cho cả hai, thì:

- Game `Released` trưởng thành dễ qua cổng (đã có người chơi)
- Game `Open Beta` gần như **không thể** qua (chưa có người chơi)

⇒ Cổng trở thành *"đã phát hành rồi thì dễ qua"* — ngược với mục đích: cổng phải giúp
game **đi từ beta sang phát hành**, không phải thưởng cho game đã phát hành.

**Đề xuất (P1 dưới):** thêm trục `stage` và neo `θ_D7` theo `(genre, stage)`.

> **Chú ý mẫu số:** nếu chia 6 thể loại × 3 giai đoạn = 18 ô, thì yêu cầu `≥ 5 mẫu/ô`
> nghĩa là cần **90 launch** mới công bố được, thay vì 50. Đây là chi phí thật của
> đề xuất này, phải cân nhắc — xem §5.

### 3.2 "Asset ownership" là lời hứa, không phải mô hình

Trang chủ XWG: *"the epitome of innovative asset ownership"*. Đây là **ngôn ngữ đúng**
cho người chơi, và Game9K nên học cách nói này:

| XWG nói | Game9K nên nói |
|---|---|
| "asset ownership" | **"bạn sở hữu phiên bản bạn tài trợ"** |
| "free-to-own" (StarHeroes) | **"mint NFT miễn phí, sở hữu thật"** |

Nhưng **không** học cách họ dùng nó như khẩu hiệu không có cơ chế. Game9K có escrow và
`GATE_TABLE` — tức có **cơ chế** đằng sau lời hứa.

### 3.3 Hệ event/quest tách khỏi sản phẩm

Họ dùng **quest3.xyz** (bên thứ ba) cho event, không tự xây. Ví dụ: *"Referral — 50 USDT"*,
*"Lucky Draw — 50 USDT"*.

**Đáng học:** không tự xây hệ quest/referral. Đây là hạ tầng đã có, và nó **tách khỏi
lõi** — đúng nguyên tắc "thứ có thể đổi về sau ⇒ config/dịch vụ ngoài".

**Không đáng học:** phần thưởng event của họ toàn `USDT` và đều **"Ended"**. Đó là
marketing chi tiêu, không phải cơ chế tăng trưởng. Game9K đã có mùa/emission gắn
milestone (Mới #4) — mạnh hơn.

### 3.4 Trang chi tiết game có cấu trúc tốt

Mỗi game có: ảnh bìa, mô tả ngắn, 3 trục phân loại, nút "EXPLORE THE GAME". Đơn giản,
nhất quán, 203 lần.

**Đáng học cho portal Game9K:** một game = một thẻ, cùng bố cục, thông tin phân loại
máy đọc được. Không cần cầu kỳ.

---

## 4. Ba thứ PHẢI TRÁNH

| # | Tránh | Vì sao — bằng chứng |
|---|---|---|
| **1** | **Một token cho toàn bộ hệ sinh thái** | XWG: 203 game, 1 token, **$154K vốn hoá**. Đây là kết quả của việc gộp |
| **2** | **Liệt kê game không có cổng** | 203 game không có nghĩa 203 game tốt. Không có `GATE_TABLE` ⇒ không có tín hiệu |
| **3** | **Đếm số game như chỉ số thành công** | "203 games" là chỉ số **thư mục**. Chỉ số thật của bệ phóng là **bao nhiêu phiên bản đạt cổng** |

> **Cảnh báo về chỉ số:** nếu Game9K bắt đầu báo cáo "chúng tôi có N game", đó là dấu
> hiệu đã chuyển từ bệ phóng sang thư mục. Chỉ số đúng: **tỉ lệ phiên bản qua cổng**,
> không phải số lượng phiên bản.

---

## 5. Việc phải làm

| # | Việc | Chặn cái gì | Ưu tiên |
|---|---|---|---|
| **P1** | Thêm trục `stage` (developing/beta/released) và neo `θ_D7` theo `(genre, stage)` | Cổng hiện thưởng cho game đã phát hành, phạt game beta — ngược mục đích | ⚠️ **ĐÃ HOÃN** — xem [kiểm corpus](2026-11-22-zorochain-xwg-va-corpus.md) §1. Corpus không có `D_7`, nên cả 6 ô hiện tại vẫn chưa có dữ liệu thật. Thêm trục = nhân **giả định** lên 3 lần, không phải nhân tri thức |
| **P2** | Ghi XWG vào whitepaper như **phản chứng của việc gộp** | Đây là bằng chứng `PROVEN` mạnh nhất ta có cho KVU | Cao |
| **P3** | Không thêm chỉ số "số game" vào báo cáo công khai | Tránh trôi sang mô hình thư mục | Trung bình |
| **P4** | Xem xét dùng quest3.xyz (hoặc tương đương) thay vì tự xây quest | Tiết kiệm, tách khỏi lõi | Thấp |

### 5.1 Chi phí của P1 — phải nêu rõ

`publish.min_samples_per_cell = 5` hiện tại ([`params.toml`](../../params.toml)).

| Thiết kế | Số ô | Launch tối thiểu để công bố |
|---|---|---|
| 6 thể loại × 1 | 6 | **50** (ngưỡng hiện tại `min_submissions`) |
| 6 thể loại × 3 stage | 18 | **90** |

⇒ P1 **gấp đôi** lượng dữ liệu cần có trước khi công bố `θ_D7` đầu tiên.

**Nhưng có cách giảm:** neo `stage` **không** cần đủ 18 ô ngay. Có thể:
1. Giai đoạn đầu: dùng chung `θ_D7,C` cho cả 3 stage (như hiện tại)
2. Khi có đủ 5 mẫu cho một ô `(C, stage)`, tách ô đó ra
3. Công bố ô nào đủ, giữ "khác" cho ô chưa đủ

Cách này **không** tăng ngưỡng 50, và cho phép tinh chỉnh dần. Đây là cách nên làm.

---

## 6. So sánh định vị

| | XWG | Game9K |
|---|---|---|
| Vai trò | Thư mục game Web3 | Bệ phóng vốn theo phiên bản |
| Số game | 203 (liệt kê) | 0 (chưa ra mắt) |
| Chain | BSC | **Solana** |
| Token | 1 cho tất cả | **Không có token chung** — mỗi phiên bản một tài sản |
| Cổng chất lượng | Không | `GATE_TABLE` (CI cưỡng chế) |
| Nguồn lợi suất | Token inflation + event | Giờ chơi thật → milestone → giải ngân |
| Rủi ro chính | Token hấp thụ mọi rủi ro game | Chất lượng game (đo được) |

**Không phải đối thủ trực tiếp.** XWG là *thư mục*, Game9K là *bệ phóng*. Nhưng XWG là
**bằng chứng lịch sử** cho điều Game9K tuyên bố: gộp thì mất giá trị.

---

## 7. Tự kiểm — tài liệu này sai ở đâu?

1. **Vốn hoá $154K không chứng minh mô hình sai.** Có thể XWG xuống vì lý do khác
   (team, thị trường chung 2022–2023, chain BSC). Tôi đang dùng một quan sát để
   khẳng định nhân quả — đó là **suy luận**, không phải chứng minh.
2. **Doanh thu $5,7M là số bên thứ ba, chưa xác minh.** RocketReach là nguồn ước lượng.
3. **Không kiểm ai vận hành 203 game đó.** Nhiều khả năng phần lớn là game bên thứ ba
   đã có, được liệt kê lại — tức XWG **không** xây 203 game. Nếu vậy số "203" còn ít ý
   nghĩa hơn nữa.
4. **P1 (trục stage) có thể không cần.** Nếu `θ_D7` hiện tại đã được đo trên game ở
   nhiều giai đoạn trộn lẫn, thì việc tách có thể **không làm cổng chính xác hơn** mà
   chỉ làm phức tạp. Phải xem dữ liệu corpus trước khi làm.
