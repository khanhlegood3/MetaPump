# llms.txt của bộ P00–P21: 34/38 dẫn chiếu không tồn tại — và tôi phải sửa một kết luận

**Ngày:** 2026-11-22 · **Trạng thái:** bộ này là **phiên bản tiền nhiệm** của repo hiện tại,
**không thể dùng làm tham chiếu** · **Liên quan:** Q40 (nâng lên mức chặn), Q49–Q50

---

## 0. Kết luận trước, bằng chứng sau

**34 trên 38** đường dẫn trong `llms.txt` của bộ này **không tồn tại** trong repo này. Bốn cái
"có" đều là tên chung chung: `README.md` và **ba script** (`build_pitch_deck.py`,
`build_whitepaper_pdf.py`, `check_pitch_deck.py`).

Nhưng đây **không phải một dự án khác**. Đó là điều tôi phải nói rõ, vì ở lượt #142 tôi đã
kết luận ngược lại.

---

## 1. 🔴 Tôi đã sai ở lượt #142 — và sai vì kết luận từ một mẫu

Ở #142 tôi viết:

> *"Bản đặc tả này mô tả một repo **khác**… `docs/05-c4-architecture-and-nfr.md` **gộp hai thứ**
> mà repo này tách làm hai ⇒ dấu hiệu cấu trúc khác, không chỉ tên khác."*

**Nửa đầu đúng, kết luận sai.** Bằng chứng mới:

| Kiểm chứng | Bộ P00–P21 | Repo này |
|---|---|---|
| Anchor program | `game9k_registry`, `game9k_curve` | `game9k_registry`, `game9k_curve`, **`game9k_escrow`**, `game9k_rewards` |
| Token supply | `1.000.000.000`, decimals 6 | `1,000,000,000`, decimals 6 (`tokenomics.md:68`) |
| Token symbol | (không nêu) | **`$MPUMP`** ← tên **MetaPump**, trước rebrand |
| Tên pha | `P01 — Requirement`, `P03 — API Contract First`, `P05/P06 — C4` | **cùng bộ tên**, `docs/00-framework/ai-agile-adoption.md` |
| Trạng thái | docs-first, chưa code | `programs/` chỉ có `README.md` |

⇒ **Cùng một dự án, cùng tác giả, cùng bộ tên pha, cùng token, cùng hai chương trình.**
Bộ P00–P21 là **phiên bản tiền nhiệm** (khi còn tên `$MPUMP`); repo này là bản **tái cấu trúc
lại toàn bộ hệ thống tài liệu** (docs/00-framework … docs/12-decisions).

**Lỗi của tôi:** tôi suy "khác dự án" từ **một** dấu hiệu cấu trúc (tệp gộp vs tách), trong khi
có ít nhất ba dấu hiệu định danh mạnh hơn (program, supply, tên pha) mà tôi **không kiểm**.
Đúng loại lỗi mà quy tắc "grep trước khi khẳng định" sinh ra để chặn — và tôi vẫn mắc, vì tôi
grep **tên tệp** chứ không grep **định danh nội dung**.

> Bài học cụ thể: **tên tệp là bằng chứng yếu; định danh trong nội dung (program, supply, symbol,
> tên pha) là bằng chứng mạnh.** Sáu lượt trước tôi chỉ kiểm tên tệp — đó là lý do lỗi lặp lại.

Tôi cũng **rút lại** câu *"'chưa từng có trong lịch sử git'"*: repo này **chỉ có 1 commit**
(shallow), nên lịch sử không chứng minh được gì. Tôi đã định dùng nó làm bằng chứng và nó vô giá trị.

---

## 2. 🔴 Một định danh sai lệch giữa hai bộ — không giải thích được

| | Bộ P00–P21 | Repo này |
|---|---|---|
| ADR-007 | **Đăng nhập email/Google + passkey smart wallet** (`11-auth-wallet-ux.md`) | **Chính sách upgrade program** (`ADR-0007-program-upgrade-policy.md`) |

Repo **không có** ADR về passkey / smart wallet / paymaster ở bất kỳ số nào. Trong khi
`docs/05-contracts/overview.md` **dẫn** `[ADR-0007](../08-adr/ADR-0007-program-upgrade-policy.md)`
cho đúng nội dung upgrade policy.

⇒ Repo có **25 ADR** và **không cái nào** là ADR passkey. Nếu bộ P00–P21 là tiền nhiệm, ADR-007
đã **bị thay bằng nội dung khác** và quyết định passkey **mất khỏi bản ghi**.

Đây là loại mất mát tệ hơn một con số sai: **một quyết định đã được đưa ra, có lý do, và không
còn dấu vết.** Ghi vào **Q49**.

---

## 3. ✅ Hai tài liệu trong bộ này mà repo **không** có, và nên lấy

### 3.1 `11-auth-wallet-ux.md` — ADR passkey đầy đủ

| Nội dung | Vì sao đáng lấy |
|---|---|
| Passkey **không ký trực tiếp** được giao dịch Solana (hai đường cong không tương thích) | Ràng buộc kỹ thuật thật; nếu không biết sẽ thiết kế sai |
| **PDA + precompile `secp256r1`**: passkey ký *ý định*, precompile verify on-chain, PDA thực thi | Cách đúng để passkey dùng được trên Solana |
| **Paymaster: chỉ tài trợ danh sách instruction được phép**, không tài trợ `transfer` tuỳ ý; **trần toàn hệ thống**, chạm trần thì hạ xuống "người dùng tự trả", **không chặn giao dịch** | Trả lời đúng câu tôi để mở ở #141 (Q41): mở rộng sponsorship cho `buy` **được**, nhưng phải có danh sách + trần. Đây là câu trả lời tốt hơn đề xuất của tôi |
| Paymaster ký **sau** khi passkey đã ký; **không bao giờ** ký hộ nội dung | Đúng ranh giới non-custodial (ADR-0003) |
| Khôi phục: magic link + **chờ 72 giờ**, thông báo mọi kênh; mất hết → **chỉ-đọc**, tài sản vẫn on-chain | Trả lời Q43 (#141) — **không** cần Game9K giữ share ⇒ không thành custody |
| Đa thiết bị tối đa 5 passkey trên cùng PDA | Chi tiết vận hành cần có |

> Đây là câu trả lời cho **ba** câu tôi để mở (#141 Q41/Q42/Q43). Không lấy thì phải làm lại.

### 3.2 `07-docs-as-code-model.md` — mô hình kiểm chứng

Có `AGENTS.md` (§2.1), `llms.txt` cho tác nhân (§2.2), và **`scripts/check_docs_links.py`** (§2.3)
sinh ra từ `mint broken-links` của Chainstack.

Nhưng **chính bộ này không chạy được cái đó**: `check_docs_links.py` **không tồn tại** trong bộ
tệp được nộp, và repo này dùng `scripts/check_links.py` (khác tên). Tài liệu nói *"87/87 passed"*
cho một script không có trong hồ sơ.

⇒ Vẫn đúng hướng, và **Q40 vẫn là việc phải làm**: `check_links.py` của repo chỉ kiểm link nội
bộ **tồn tại**, không kiểm **định danh** (`REQ-*`, `NFR-*`, `ADR-*`, số dòng). Đó là lý do
34/38 đường dẫn này có thể "hợp lệ" với một link-checker mà vẫn sai hoàn toàn.

---

## 4. 🔴 `08-legal-brief` dùng `$MPUMP`-era structure, và Câu 2 **không** hỏi điều tôi tưởng

Bản brief này dựa trên **Supabase + Cloudflare**, không phải stack đã chốt (`ADR-0015` loại
Supabase). Nên các câu hỏi pháp lý của nó **giả định một kiến trúc khác**.

Nhưng **Câu 2** thì đáng đọc kỹ, và nó **sắc hơn** lập luận của tôi:

> *"Một phần game trên cổng chạy **hoàn toàn phía trình duyệt**: không gọi API của chúng tôi,
> không lưu dữ liệu, không tương tác giữa người chơi. **Hỏi:** Những game này có thể xếp **G4**
> và **miễn** Giấy xác nhận thông báo phát hành không? Nếu vẫn phải có giấy, xin cho biết căn cứ
> điều khoản — vì chúng tôi đọc Điều 37 và **chưa thấy tiêu chí loại trừ rõ ràng**."*

Đây **không** phải khẳng định "miễn G4" — đây là **hỏi luật sư**, kèm thừa nhận đã đọc Điều 37
và không tìm thấy căn cứ miễn. Đó là cách đặt vấn đề **đúng**.

Trong khi ở #142 tôi viết: *"Bản đặc tả **xếp** game chạy cục bộ vào G4 ⇒ lỗi"*. Bản đặc tả
(#142) thì xếp; bản brief (#143) thì **hỏi**. Hai tài liệu khác nhau, cùng chủ đề.

⇒ Lập luận của tôi (tải gói từ R2 **là** tương tác với máy chủ; ads là cuộc gọi ra ngoài) vẫn
đứng, và nó **củng cố** Câu 2: câu trả lời gần như chắc chắn là "không miễn", và brief đã lường
trước điều đó. Giữ nguyên vị trí G2.

---

## 5. Ba điều KHÔNG nên lấy từ bộ này

| Điều | Lý do |
|---|---|
| **3 Anchor program** | Repo đã chốt **4** (`game9k_escrow` là chương trình riêng — `ADR-0002-four-programs.md`, lý do: escrow giữ tiền theo cột mốc phải upgrade được độc lập với curve). Bộ cũ **không có** `escrow`. Quay lại 3 = gộp lại đúng thứ ADR-0002 tách ra |
| **`verify_protocol_math.py`, `verify_pop_decay.py`** | **Không tồn tại.** `llms.txt` mô tả chúng như *"chạy được, không cần tin"* — nhưng không có tệp. Đây là **tệ nhất** trong cả bộ: một mục "kiểm chứng" dẫn tới hư không |
| Toàn bộ `docs/NN-*` làm **nguồn tham chiếu** | 34/38 không tồn tại. Bất kỳ câu nào dạng *"theo `docs/05-c4-architecture-and-nfr.md`"* sẽ là bịa nếu trích trong repo này |

---

## 6. Quyết định cần PO

| Mã | Câu hỏi |
|---|---|
| **Q49** | ADR-007 passkey/smart wallet/paymaster đã **mất** khỏi bản ghi (repo dùng số 007 cho upgrade policy). Nhận lại nội dung từ `11-auth-wallet-ux.md` thành ADR mới (dùng số trống), hay quyết định đó đã bị bỏ có chủ ý? |
| **Q50** | `AGENTS.md` — bộ cũ có, repo này **không có**. Có nên viết? (Nó là mục §2.1 của chính mô hình họ đề xuất, và Q40 phụ thuộc vào nó) |

---

## 7. Tự phê bình

1. **Sai lớn nhất của lượt này là sai của lượt trước, không phải của tài liệu.** Tôi kết luận
   "repo khác" từ một mẫu cấu trúc. Bài học đã ghi ở §1, nhưng nó vẫn là một lỗi và nó nằm
   trong một PR đã merge (#142). Nếu cần thì phải sửa lại ở đó, không chỉ ở đây.
2. **Tôi không đọc đủ 16 tệp.** Tôi đọc trọn `llms.txt`, `21` (không tồn tại), một phần `08`,
   `11`, `07`, `03`, `04`. `10-zorochain-xwg-teardown.md`, `13`–`15` tôi **chỉ mới grep tiêu đề**.
   Kết luận "không nên lấy" ở §5 dựa trên những gì tôi đọc, **không** phải toàn bộ bộ tệp.
3. **`docs/00…21` dùng số khác với repo** (`docs/00-framework` … `docs/12-decisions`). Kể cả
   nếu nội dung tốt, **số thư mục đã bị dùng lại cho thứ khác** ⇒ có thể gây nhầm lẫn nếu ai đó
   trộn hai bộ. Phải ghi rõ trong `llms.txt` của repo nếu giữ bộ cũ ở đâu đó.
4. **Tôi không xác định được thứ tự thời gian.** Bộ P00–P21 có thể là **trước** hoặc **sau**
   repo hiện tại. Tôi suy "trước" từ `$MPUMP` (tên cũ) — nhưng `MPUMP` **vẫn còn** trong repo
   (`PRD-game9k.md:173`, `tokenomics.md:25`, `glossary.md:27`), nên lập luận này **yếu**.
   Nếu bộ P00–P21 là **mới hơn**, thì §2 (ADR-007) là repo này đã mất ADR, không phải bộ kia.
   **Không xác định được từ dữ liệu có trong tay.**
5. **§4: tôi không biết `docs/11-auth-wallet-ux.md` đã từng được duyệt chưa.** Nó tự gọi là ADR
   và có bảng quyết định, nhưng không có dấu hiệu phê duyệt. Đừng coi là đã chốt.
