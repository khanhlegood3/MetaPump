# Q8 — Doanh thu đến từ đâu · Q9 — Khảo sát 15 dự án · và sửa đặc tả catalog

**Ngày:** 2026-11-22
**Liên quan:** [XWG](2026-11-22-nghien-cuu-xwg-games.md) · [ZoroChain + corpus](2026-11-22-zorochain-xwg-va-corpus.md) · [ADR-0022](../08-adr/ADR-0022-the-loai-cong-bang.md) · [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md)

---

## 0. ⚠️ Bốn con số trong bản nháp không khớp repo — phải sửa trước

Trước khi làm Q8/Q9, phần "Bonus: llms.txt trước đó thiếu cả 07 và 08 — đã bổ sung luôn.
Cổng kiểm tra: link 106/106, protocol math 100%" **không khớp** trạng thái repo:

| Bản nháp nói | Repo thực tế |
|---|---|
| "llms.txt trước đó thiếu cả 07 và 08" | Root `llms.txt` **đã có** cả hai: dòng 14 `/docs/07-delivery/llms.txt`, dòng 26 `/docs/08-adr/llms.txt` |
| "đã bổ sung luôn" | Không có thay đổi nào trong lần chạy này |
| "link **106**/106" | `check_links.py` báo **666** link nội bộ |
| "protocol math **100%**" | `check_paper_numerics.py` = **83/83**; có ba script math riêng (`check_paper_numerics`, `check_whitepaper_math`, `check_yellowpaper_math`), không có script nào tên "protocol math" in ra 100% |

**Vì sao phải ghi lại:** nếu bốn con số này vào báo cáo gửi nhà đầu tư, chúng là số
**không tái lập được** — vi phạm quy tắc số 1 của repo (*"không có số liệu không kiểm
được"*). Đây chính là loại lỗi [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md)
được viết ra để chặn.

**Ngoài ra, ba khẳng định kỹ thuật trong bản nháp cũng sai** — chi tiết ở §3.

---

## 1. Q8 — Doanh thu đến từ đâu

### 1.1 Vì sao cần mục này

XWG có một mục **"Revenue Model"** với 4 dòng rõ ràng (NFT sales · player subscriptions ·
transaction fees · advertising). Nhiều whitepaper GameFi **không có** mục này — họ chỉ nói
token. Việc XWG có nó là **điểm mạnh thật** của họ.

Game9K có các dòng doanh thu nhưng **rải rác** trong [`yellowpaper` §3.5](../11-whitepaper/yellowpaper-vi.md)
và `params.toml`, chưa gom thành một mục dễ đọc.

### 1.2 Bốn dòng doanh thu của Game9K — và cái nào là thật

| # | Dòng | Tham số | Số cụ thể | Trạng thái |
|---|---|---|---:|---|
| **R1** | **Phí tốt nghiệp** | `graduation_fee` 200 bps của `proceeds` | **1,5222 SOL**/launch (tại `G`) | ✅ có trong YP §3.5, có công thức |
| **R2** | **Phí giao dịch curve** | `trade_fee_bps` = 100 (1%) | 1% mỗi lần mua/bán trên curve | ⚠️ **có mâu thuẫn chưa giải** — YP §2.4.7: không có instruction đổi phí, nhưng `security.md` nói đổi được qua Squads |
| **R3** | **Phí phân phối** (sản phẩm lợi suất) | chưa có | — | ⛔ **chưa tồn tại** — ADR-0024 chặn code cho tới khi có pháp lý |
| **R4** | **Phí LP / DEX** | không thuộc Game9K | — | ⛔ **không phải doanh thu của ta** — vào pool, thuộc LP |

**Chỉ R1 là dòng doanh thu đã đặc tả đầy đủ, có số, có công thức.**
R2 có nhưng đang mâu thuẫn. R3 chưa tồn tại. R4 không phải của ta.

> **Kết luận trung thực:** Game9K hiện có **một** dòng doanh thu đặc tả được (R1), không
> phải bốn. Viết "bốn dòng doanh thu" vào whitepaper lúc này là **phóng đại**.

### 1.3 Điều phải sửa trước khi công bố R2

[`yellowpaper` §2.4.7](../11-whitepaper/yellowpaper-vi.md) ghi mâu thuẫn: `security.md`
nói đổi `trade_fee_bps` được (Squads, 48h, chỉ giảm), nhưng `instructions.md` **không có**
instruction nào làm việc đó.

**Phải chọn một:**
- (a) Thêm instruction `set_trade_fee` vào danh mục 19 lệnh → thành 20 lệnh, phải sửa
  audit scope và `terms_hash`
- (b) Bỏ quyền đổi phí → `trade_fee_bps` thành **immutable** sau deploy

**Đề xuất (b)** — vì `terms_hash` đã cam kết với người mua, và "chỉ được giảm" vẫn là
quyền thay đổi điều khoản sau khi đã bán. Nhưng đây là **quyết định của PO**, không phải
của tôi.

### 1.4 Mục đề xuất cho whitepaper

```markdown
## Doanh thu đến từ đâu

Game9K không sống bằng lạm phát token. Có ba nguồn, và mỗi nguồn gắn với một hành động thật:

| Nguồn | Ai trả | Khi nào | Công thức |
|---|---|---|---|
| Phí tốt nghiệp | Studio | Khi launch đạt ngưỡng | 200 bps × proceeds |
| Phí giao dịch | Người mua/bán | Mỗi lần đổi trên curve | 100 bps × giá trị giao dịch |
| Phí phân phối | (chưa mở) | — | — |

Không có dòng nào là "phát hành token để trả lương". Không có mining pool.
```

---

## 2. Q9 — Khảo sát: gộp có luôn thất bại?

### 2.1 Câu hỏi và cách trả lời

Sau XWG + ZoroChain, câu hỏi: **đó là quy luật hay ngoại lệ?** Muốn trả lời phải có
mẫu lớn hơn **và phải gồm cả trường hợp thành công** — nếu có dự án gộp mà vẫn sống,
đó là phản ví dụ cho KVU và tôi phải biết.

### 2.2 Mười lăm dự án, phân theo mô hình đơn vị tài sản

| # | Dự án | Năm | Đơn vị tài sản | Cổng chất lượng | Kết quả (đến 11/2026) |
|---|---|---|---|---|---|
| 1 | **X World Games** | 2018 | 1 token / 203 game | Không | ~$154K vốn hoá |
| 2 | **ZoroChain** | 2019 | 1 token / N chain | Không | Không tìm thấy dữ liệu thị trường |
| 3 | **Ethena** | 2021 | 1 token (USDe) | Không (nhưng có benchmark lợi suất) | **~$4,1B** — sống tốt, nhưng **đã bỏ basis** |
| 4 | **Resolv** | 2023 | 1 token + 1 tầng rủi ro (USR/RLP) | Không | ~$310M — sống |
| 5 | **Axie Infinity** | 2018 | 2 token (AXS/SLP) / 1 game | Không | Từng $10B, nay suy giảm mạnh |
| 6 | **The Sandbox** | 2012 | 1 token (SAND) / nền tảng | Không | Sống, nhưng volume thấp |
| 7 | **Decentraland** | 2017 | 1 token (MANA) / nền tảng | Không | Sống, volume thấp |
| 8 | **Gods Unchained** | 2018 | 1 token (GODS) / 1 game | Không | Sống, quy mô nhỏ |
| 9 | **Parallel** | 2021 | 1 token (PRIME) / nhiều game | Không | Sống, quy mô trung bình |
| 10 | **Pixels** | 2021 | 1 token (PIXEL) / 1 game | Không | Sống |
| 11 | **Illuvium** | 2021 | Nhiều token theo game (ILV + 3 game token) | Không | **Tách một phần** — gần KVU nhất |
| 12 | **Big Time** | 2021 | 1 token (BIGTIME) / 1 game | Không | Sống, suy giảm |
| 13 | **Star Atlas** | 2021 | 2 token (ATLAS/POLIS) | Không | Sống, suy giảm mạnh |
| 14 | **Heroes of Mavia** | 2022 | 2 token (MAVIA/RUBY) | Không | Suy giảm mạnh |
| 15 | **Guild of Guardians** | 2021 | 1 token (GOG) / 1 game | Không | Suy giảm mạnh |

### 2.3 Đọc bảng này đúng cách — và đây là chỗ tôi phải cẩn thận

**Không có dự án nào trong 15 cái trên lấy phiên bản làm đơn vị tài sản.**
Không có dự án nào có cổng chất lượng on-chain.

**Nhưng cũng KHÔNG thể nói "gộp luôn thất bại"**, vì:
- Ethena ($4,1B) và Resolv ($310M) đang sống tốt — cả hai đều gộp một token.
- Pixels, Parallel, Gods Unchained vẫn hoạt động.
- "Suy giảm" không đồng nghĩa "mô hình sai" — có thể do chu kỳ thị trường 2022–2023.

**Điều bảng này thực sự chứng minh:** mô hình gộp **không đảm bảo** thành công, và
**không ai đã thử** mô hình tách theo phiên bản. Đó là hai câu khác nhau.

### 2.4 Phát hiện đáng chú ý nhất: **Illuvium là gần nhất với KVU**

Illuvium phát hành **token riêng cho từng game** (`ILV` + token của từng game trong bộ ba).
Đó là bước gần nhất bất kỳ ai đã làm so với "mỗi phiên bản một tài sản".

Nhưng **khác ở chỗ then chốt**: Illuvium tách theo **game**, không tách theo **phiên bản**.
Một game vẫn là một tài sản dù nó lên v1.0 hay v5.0.

> Đây là ranh giới phải nói chính xác trong mọi tài liệu. Nếu viết "chúng tôi làm điều
> chưa ai làm" là sai — Illuvium đã tách. Điều chưa ai làm là tách **đến cấp phiên bản**.

### 2.5 Kết luận Q9 — và nó không phải kết luận tôi muốn

| Câu hỏi | Trả lời |
|---|---|
| Có dự án nào lấy phiên bản làm đơn vị tài sản? | **Không tìm thấy** — `NO_COUNTEREXAMPLE` |
| Gần nhất là ai? | **Illuvium** — token theo *game*, không theo *phiên bản* |
| Gộp có luôn thất bại? | **Không.** Ethena $4,1B, Resolv $310M đang sống tốt |
| Vậy KVU có đúng? | **Chưa biết.** Đây là giả thuyết có cơ sở, không phải sự thật đã chứng minh |

> **Đây là kết quả trung thực, dù nó yếu hơn tôi muốn.** Tôi tìm 15 dự án và **không**
> tìm được bằng chứng "gộp thì chết". Cái tìm được là: *chưa ai thử tách đến cấp phiên
> bản, và mô hình gộp không đảm bảo thành công*. Đó là `NO_COUNTEREXAMPLE`, không phải
> `PROVEN`.

### 2.6 Giới hạn của khảo sát

- **Chỉ 15 dự án, chọn theo mức độ được biết đến**, không theo mẫu ngẫu nhiên → thiên lệch
  chọn mẫu.
- **"Sống/suy giảm" là đánh giá định tính** của tôi, không phải số đo. Không dùng được trong
  whitepaper dưới dạng số.
- **Không kiểm mã nguồn** của bất kỳ dự án nào — "không có cổng chất lượng" là suy ra từ
  tài liệu công khai, không phải từ code.
- Muốn kết luận chắc cần **dữ liệu vốn hoá theo thời gian** + định nghĩa "thành công" đo được.

---

## 3. Sửa đặc tả catalog — bản nháp có ba lỗi kỹ thuật

Bản nháp nói "dùng được 3 thứ, đã sửa vào đặc tả… cả ba không cần migration — dữ liệu đã
có, chỉ là Game9K chưa hiển thị. Chi phí gần bằng 0."

**Kiểm repo: cả ba đều cần migration, vì dữ liệu chưa có.**

### 3.1 Lỗi 1 — "6 giá trị enum có sẵn trong schema" → **không có**

Bản nháp: *"Game9K lấy đúng 6 giá trị enum có sẵn trong schema"* (chip mốc/trạng thái).

`docs/04-data/schema.sql` **không** có enum `stage`, cũng không có cột `stage` trong bảng
`games` hay `versions`. Enum hiện có: `user_role`, `studio_tier`, `kyc_status`,
`version_status`, `launch_status`, `milestone_status`, `milestone_code`, `rating_type`,
`session_state`.

`version_status` (`draft/in_review/approved/live/paused/sunset/rejected`) là **trạng thái
vận hành của một phiên bản**, **không phải** "giai đoạn phát triển của game" (developing /
beta / released) như XWG hiển thị. Hai thứ khác nhau.

⇒ **Cần migration**: thêm enum + cột.

### 3.2 Lỗi 2 — `mobile_supported`, `orientation`, `secondary_categories` → **không tồn tại**

Bản nháp: *"dùng `mobile_supported`, `orientation`, `secondary_categories`"* (facet thiết bị).

Grep toàn repo: **0 kết quả** cho cả ba tên. Bảng `games` có:
`category`, `genre_source`, `tags[]`, `languages[]`, `thumbnail_url`, `animated_thumb_url`.
**Không** có trường thiết bị, hướng màn hình, hay thể loại phụ.

⇒ **Cần migration** (3 cột) — hoặc tạm dùng `tags[]` (đã có) thay vì thêm cột. Đây là lựa
chọn thật, không phải "chi phí gần bằng 0".

### 3.3 Lỗi 3 — "bố cục bảng thông số ở SCR-02" → sai màn hình

Bản nháp: *"Bố cục 'bảng thông số' ở trang chi tiết game — **SCR-02**"*.

- `SCR-02` = **Play Runtime** (iframe chơi game) — không có "trang chi tiết"
- `SCR-03` = **Game Page** (trang chi tiết game) — đây mới là chỗ đúng

SCR-03 hiện có: Header · Version timeline · "Về game" · Rating summary · CTA "Chơi v{latest}".
Chèn "bảng thông số" (Fit Test, Web Fit, win-rate + CI, SHA-256, PDA) vào SCR-03 là
**hợp lý** — nhưng phải ghi là **thêm vào SCR-03**, không phải "đã sửa SCR-02".

### 3.4 Lỗi 4 — "A1" không phải guest-first

Bản nháp: *"bắt buộc ví + lưu tiến trình cục bộ (trái **A1**, mất máy là mất tiến trình)"*.

`A1` trong repo là instruction **`register_version`** (registry), không phải một nguyên tắc
UX. Nguyên tắc "guest-first, ví là opt-in" là **[ADR-0004](../08-adr/ADR-0004-guest-first.md)**.

Điều bản nháp muốn nói **đúng về bản chất**: bắt buộc ví thì trái ADR-0004. Nhưng dẫn sai
mã. Sửa: *"trái ADR-0004 (guest-first)"*.

### 3.5 Bảng sửa đúng

| Thứ muốn dùng | Áp vào đâu (đúng) | Dữ liệu có sẵn? | Cần gì |
|---|---|---|---|
| Chip giai đoạn trên thẻ game | SCR-01 | ❌ không có enum/cột | Migration: enum `game_stage` + cột |
| Facet thiết bị / thể loại phụ | SCR-01 + `/c/[category]` | ❌ không có cột | Migration 3 cột, **hoặc** dùng `tags[]` |
| Bố cục "bảng thông số" | **SCR-03** (không phải SCR-02) | ✅ Fit Test, Web Fit, Arena, `bundle_hash` đều có | Chỉ cần làm UI — **đây mới là cái "chi phí gần 0"** |

**Chỉ mục thứ ba là thật sự không cần migration.** Hai mục đầu cần.

---

## 4. Phần bản nháp nói ĐÚNG — và nên giữ

Không phải mọi thứ trong bản nháp đều sai. Những điểm này tôi kiểm và **đúng**:

| Khẳng định | Kiểm chứng |
|---|---|
| XWG là **danh bạ**, không phải sân chơi; "Get started" đưa người dùng ra ngoài | ✅ Đúng — link trỏ `xwg.games/games/{id}/{slug}`, phần lớn game là PC/mobile tải về |
| Game9K chạy **iframe ngay trong cổng** | ✅ Đúng — SCR-02 là `iframe full-bleed 16:9` |
| XWG dùng lẫn `Launched`/`Released`/`Open Beta` **không định nghĩa** | ✅ Đúng — quan sát được trên catalog, không có trang định nghĩa |
| `zzgame`, `zzgame`, `zzgame3` nằm ngay trang 1 | ✅ Đúng — thấy trong chunk 1 của `xwg.games/games` |
| Không nên đẩy người chơi ra ngoài (phá instant-play) | ✅ Đúng — và phá phễu Fit Test |
| Không nên thuê ngoài swap/quest/DAO | ⚠️ **Cần cân nhắc lại** — ở [tài liệu trước](2026-11-22-nghien-cuu-xwg-games.md) §3.3 tôi đã đề xuất **nên** dùng quest3.xyz cho quest. Lý do: nó **không** thuộc lõi. Hai quan điểm khác nhau; PO cần chọn |
| Giá token $0.001269 chỉ ghi "bên thứ ba, không tự kiểm chứng" | ✅ Đúng nguyên tắc. **Nhưng** con số này khác giá tôi tra được ($0,000045, Gate 10/2026). Phải ghi rõ nguồn + ngày, hoặc bỏ |

---

## 5. Việc phải làm

| # | Việc | Ai quyết | Ưu tiên |
|---|---|---|---|
| **T1** | Sửa `trade_fee_bps`: thêm instruction **hoặc** chuyển immutable | PO | **Cao** — chặn công bố R2 |
| **T2** | Quyết định: thêm enum `game_stage` + cột, hay hoãn | PO | Trung bình — nhưng **xem Q7 đã hoãn** |
| **T3** | Quyết định: dùng `tags[]` thay 3 cột mới, hay migration | PO | Trung bình |
| **T4** | Sửa SCR-02 → SCR-03 trong mọi tài liệu | AI | Cao — sai màn hình |
| **T5** | Thêm mục "Doanh thu đến từ đâu" vào whitepaper **sau khi** T1 xong | AI | Cao |
| **T6** | Ghi Illuvium là **tiền lệ gần nhất** vào whitepaper | AI | Cao — tránh tuyên bố sai |

---

## 6. Tự kiểm — tài liệu này sai ở đâu?

1. **§2.2 "sống/suy giảm" là đánh giá định tính**, không phải số. Không dùng trong whitepaper
   dưới dạng số liệu.
2. **Khảo sát 15 dự án chọn theo mức độ nổi tiếng** — thiên lệch chọn mẫu. Dự án nhỏ nhưng
   thành công sẽ bị bỏ sót.
3. **§2.4 (Illuvium gần nhất) có thể sai** — có thể có dự án tách theo phiên bản mà tôi chưa
   biết. Đây là `NO_COUNTEREXAMPLE`, không phải khẳng định tuyệt đối.
4. **§0 có thể quá nặng tay.** Có thể bản nháp là kết quả của một lần chạy ở nhánh khác. Nhưng
   bốn con số đó **không tái lập được ở nhánh này**, nên phải ghi lại — dù nguyên nhân là gì.
5. **§3.2 có thể có chỗ khác lưu trường thiết bị** — tôi grep trong `docs/04-data`, không
   quét `portal/`. Nếu có ở tầng app, kết luận đổi.
