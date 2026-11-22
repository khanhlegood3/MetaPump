# Bộ P00–P21, phần còn lại: bốn script có thật, một lỗi của tôi, và một bảng P&L mà repo đã bác

**Ngày:** 2026-11-22 · **Trạng thái:** 🔴 **P&L 4 năm + cap table `$41M` trong bộ này bị repo
tuyên bố là KHÔNG CÓ NGUỒN** · **Liên quan:** Q40 (đổi thiết kế), Q51–Q54

---

## 0. Thứ tự thời gian — tôi đã sai ở #143, lần thứ hai liên tiếp

#143 tôi kết luận bộ P00–P21 là **"phiên bản tiền nhiệm"**. Bằng chứng mới cho thấy **ngược lại**:

| Tài liệu bộ P00–P21 | Nội dung | Khớp với PR nào của tôi |
|---|---|---|
| `17-second-screen-race.md` | đua second-screen, G4 chưa có căn cứ | **#136** |
| `18-flagship-template-review.md` | `$60–180/tháng` ở Pre-Seed | **#138** |
| `19-gitcoin-patterns.md` | từ chối QF vì trả theo số người | **#140** |
| `20-proximax-teardown-storage.md` | `cpp-xpx-chain` **34 commit**, mới nhất **18/03/2026** | **#141** |
| `21-starter-kit-spec-verification.md` | Presence 5/30s, KV trễ 60s, Realtime ⇒ G1 | **#142** |

`20` §1 nêu chính xác con số tôi lấy từ GitHub API ở #141. Bộ này **đọc công việc của tôi**.

⇒ Kết luận đúng: bộ P00–P21 là **bản tái hợp nhất ở hạ nguồn** — nó lấy **sáu quyết định gần
nhất** (16–21) và một **khuôn cấu trúc khác** (P00–P15), nhưng **không** lấy các tài liệu quy
phạm thật của repo (4 program, escrow, ADR numbering, stack Postgres).

Đó là lý do nó vừa **biết** những gì tôi vừa tìm ra, vừa **thiếu** `game9k_escrow` và vẫn dùng
Supabase.

**Lỗi của tôi, hai lượt liên tiếp, cùng một dạng:** #142 tôi suy "khác dự án" từ **tên tệp**;
#143 tôi suy "tiền nhiệm" từ **`$MPUMP`** (một tên còn sót trong repo). Cả hai lần tôi đều có
đủ dữ liệu để kiểm và **không kiểm**. Lần này cái kiểm được là: **một tài liệu trích số liệu mà
chỉ tôi mới tạo ra** — đó là bằng chứng mạnh nhất về thứ tự, và tôi tìm ra nó sau hai lượt.

---

## 1. 🔴 Bảng P&L 4 năm — repo đã tuyên bố nó không tồn tại

Đây là phát hiện nặng nhất của cả phiên.

### 1.1. Repo nói gì — nguyên văn

`docs/11-whitepaper/whitepaper-vi.md` **dòng 1429**:

> | **Chi phí vận hành (OpEx) theo năm** | ❌ **Chưa có trong repo.** … Mọi con số OpEx/EBITDA
> từng xuất hiện trong bản nháp là **chưa có nguồn** | **Không có dự phóng P&L.** Bất kỳ ai đưa
> bảng P&L 4 năm cho bạn kèm logo Game9K thì đó là **bản nháp, không phải tài liệu này** |

Kiểm: `grep "18.46\|18,460,000\|14.5M"` trong `whitepaper-vi.md` → **0 kết quả**.

### 1.2. Bộ P00–P21 nói gì

`WHITEPAPER-2.md` và `(4).md` — mỗi bản **7 chỗ** chứa `18.46M` / `18,460,000` / `14.5M`:

| Dòng | Nội dung |
|---|---|
| 635 | *"`$14.5M` OpEx Năm 4 tạo ra `$18.46M` doanh thu … chi phí biên gần như bằng 0"* |
| 692 | *"Kỷ luật đốt tiền Pre-Seed **`$63,300/tháng`**"* |
| 707 | OpEx 4 năm: `$760,000` · `$2,100,000` · `$5,800,000` · `$14,500,000` (8 → 65 FTE) |
| 716 | *"Vòng Pre-Seed `$1M` gánh được khoản lỗ `$546K` của Năm 1 và để lại `6–9` tháng runway"* |
| 617 | Cap table, **tổng vốn luỹ kế `$41.0M`**, 4 vòng |
| — | P&L Y1 `$214,000` → Y4 `$18,460,000`, EBITDA 3 năm âm, hoà vốn Y4 |

### 1.3. Và nó "chứng minh" bằng script

`verify_protocol_math.py` **dòng 473–500** không phải mô hình — nó là **bảng số viết cứng**:

```python
mau   = [400_000, 2_000_000, 6_500_000, 20_000_000]
opex  = [760_000, 2_100_000, 5_800_000, 14_500_000]
assert revenue == [214_000, 1_126_000, 5_158_000, 18_460_000]
assert ebitda  == [-546_000, -974_000, -642_000, 3_960_000]
```

Tôi **đã chạy nó — PASS, exit 0**. Nhưng `assert x == x` **không** chứng minh `x` đúng. Script
kiểm **số học nội bộ** của bảng, không kiểm **giả định**. `mau = 20_000_000` ở Y4 không có nguồn
nào; nó chỉ khớp chính nó.

> Đây là dạng hỏng tệ nhất của "kiểm chứng bằng script": **một script xanh cho một tập giả định
> chưa ai kiểm**, kèm `assert` làm nó trông như đã kiểm. Chính xác là "xanh vì chưa có gì để
> kiểm" — ở quy mô một bảng P&L.

### 1.4. Ba bản whitepaper trong cùng bộ **không khớp nhau**

| Tệp | Có P&L? | Có OpEx? |
|---|---|---|
| `WHITEPAPER.md` (318 dòng) | ❌ | ❌ |
| `WHITEPAPER (1).md` | ❌ | ❌ |
| `WHITEPAPER (2).md` | ❌ | ❌ |
| `WHITEPAPER (4).md` | ✅ 7 chỗ | ✅ |
| `WHITEPAPER-2.md` (80 KB) | ✅ 7 chỗ | ✅ |

Năm bản whitepaper, **hai bản có P&L, ba bản không**, không bản nào có số phiên bản phân biệt
được. `check_docs_links.py` của chính bộ này **bắt được** cả năm là *"tên file ngoài quy ước"* —
nhưng nó không bắt được việc chúng **nói khác nhau**.

### 1.5. Vì sao điều này nghiêm trọng hơn mọi lỗi trước

Repo đã **chủ động** ghi rằng con số này không tồn tại — và đã dựng một câu để chặn đúng tình
huống này: *"bất kỳ ai đưa bảng P&L 4 năm kèm logo Game9K thì đó là bản nháp"*. Bộ P00–P21
**chính là bản nháp đó**, và nó dùng **đúng tên gọi và logo** repo đã cảnh báo.

> Một tài liệu **tự bác mình** ở dòng 1429 có giá trị hơn một script in `PASS`. Nhưng nó chỉ có
> giá trị nếu **không có** một tài liệu khác cùng thư mục mang cùng nhãn, nói ngược lại.

---

## 2. ✅ Sửa lỗi của tôi: bốn script **có thật** — trong bộ này

#143 tôi viết `verify_protocol_math.py` và `verify_pop_decay.py` *"không tồn tại"*. **Đúng với
repo, sai với bộ này.** Bộ P00–P21 nộp chúng, và chúng **chạy**.

| Script | Trong repo | Trong bộ | Chạy? |
|---|---|---|---|
| `verify_protocol_math.py` (38 KB) | ❌ | ✅ | **PASS** — S1–S9 + 10.000 phép thử, exit 0 |
| `verify_pop_decay.py` (9 KB) | ❌ | ✅ | **PASS** — 11 bất biến, W=0,60, epoch 7 ngày |
| `check_docs_links.py` (4 KB) | ❌ (repo dùng `check_links.py`) | ✅ | **chạy**, 189/269 |
| `build_legal_brief.py` (15 KB) | ❌ | ✅ | chưa chạy (cần LaTeX) |
| `build_pitch_deck.py` | ✅ 1.324 dòng | ✅ 63 KB | khác phiên bản |
| `build_whitepaper_pdf.py` | ✅ 577 dòng | ✅ 58 KB | khác phiên bản |
| `check_pitch_deck.py` | ✅ 113 dòng | ✅ 7 KB | khác phiên bản |

**Bài học:** "không tồn tại" phải kèm **phạm vi** — *"không có trong repo"*, không phải *"không
tồn tại"*. Ở #143 tôi viết câu thứ hai cho một sự thật thuộc câu thứ nhất. Đó là lỗi thứ **bảy**
trong chuỗi, và là lỗi **của tôi**, không phải của tài liệu.

Phần **vẫn đúng**: `llms.txt` của bộ này dẫn `verify_protocol_math.py` như *"chạy được, không
cần tin"* — nhưng chính nó chứng minh **một bảng số chưa có nguồn**. Script chạy được ≠ kết luận
đáng tin.

---

## 3. `20-proximax` tái lập độc lập ba phát hiện của tôi

Doc `20` không chỉ khớp — nó **đi xa hơn** tôi ở một điểm:

| Nội dung | Tôi (#141) | Doc 20 |
|---|---|---|
| "GitHub đóng băng" sai | ✅ cùng kết luận | ✅ + **`34` commit** từ 05/2025, mới nhất `18/03/2026` |
| Ví đóng băng 2022/2023, chain còn sống | ✅ | ✅ + một câu gọn hơn của tôi: *"hạ tầng còn sống, nhưng **bề mặt người dùng** bị bỏ"* |
| "Buộc mua XPX" | tôi **không** nêu | ✅ **Solana cũng buộc** — nên lý do đó **loại luôn cả Solana**. Tôi bỏ sót phép so sánh này |
| Greenfield cho state/UGC | ✅ từ chối | ✅ + lý do thứ ba: **lộ `input_entropy`** |

> Câu *"'buộc token native' là nhược điểm chí tử ⇒ Solana cũng thế ⇒ lý do đó vô hiệu"* là
> **lập luận tốt hơn** của tôi. Đáng lấy vào một ADR mới nếu mở lại chủ đề (chưa có số ADR).

---

## 4. `21-starter-kit` — xác nhận một phát hiện của tôi, và sửa tôi ở một chỗ

### 4.1. ✅ Presence 5 lần/30 giây ⇒ Realtime đẩy game vào **G1**

Đây là **kết luận mạnh hơn** những gì tôi viết ở #142. Tôi nói *"Presence là lý do kỹ thuật để
không làm multiplayer ở P0"*. Doc 21 nói đúng hơn: Realtime **đưa game từ G2 sang G1** — nhóm
nặng nhất về cấp phép.

⇒ Đây là **lý do pháp lý**, không chỉ lý do kỹ thuật, và nó **đóng hẳn** nhánh Realtime, không
chỉ hoãn. Ghi vào Q52.

### 4.2. ❌ Doc 21 sửa tôi: số gói

| | Đặc tả (#142) | Doc 21 **đo lại** | Tôi ở #142 |
|---|---|---|---|
| PixiJS | `126,1` KB gz | **`255,257` B** (`255` KB) | *"không kiểm lại Bundlephobia"* |
| Phaser | `274,1` KB gz | **`352,227` B** (`352` KB) | *"không kiểm lại"* |

Tôi đã ghi rõ là không kiểm — giờ có người kiểm: **cả hai số của đặc tả đều sai**, nhưng **hướng
thì đúng** (PixiJS nhỏ hơn). Tỉ lệ thật `1 : 1,38`, đặc tả nêu `1 : 2,17`.

### 4.3. ⚠️ Doc 21 **vẫn** xếp "chạy cục bộ, không gọi API" vào **G4**

Bảng §5 của nó, dòng 134: *"Chạy hoàn toàn cục bộ, không gọi API → **G4** → miễn theo Điều 37
đang chờ tư vấn"*.

Lập luận của tôi ở #142 vẫn đứng: game **tải gói từ R2** = tương tác với máy chủ doanh nghiệp;
và **ads là cuộc gọi ra ngoài**. Doc 21 lặp lại đúng lỗi của bản đặc tả — nhưng nó **có** ghi
*"đang chờ tư vấn"*, tức **không** dùng làm kết luận. Ghi nhận mức độ: **giả thuyết**, không
phải kết luận. Đúng như R6 của chính nó: *"đưa bảng G1–G4 vào deck như kết luận"* → **từ chối**.

---

## 5. ✅ `check_docs_links.py` — thiết kế Q40 tốt hơn cái tôi đề xuất

Tôi đã đề Q40 là *"kiểm dẫn chiếu `REQ-*`/`NFR-*`/`ADR-*`"*. Script này kiểm **bốn** nhóm, và
hai nhóm tôi **chưa nghĩ tới**:

| # | Kiểm | Giá trị |
|---|---|---|
| 1 | Link tương đối trỏ tới file có thật | đã có trong `check_links.py` |
| 2 | **Mọi mục `llms.txt` trỏ tới file có thật** | 🔴 **chính là lỗi 34/38 của #143** — một script đã bắt được nó |
| 3 | **Mọi file `.md` trong `docs/` được `README.md` nhắc tới** (không tài liệu mồ côi) | 🔴 bắt được loại "viết xong rồi không ai biết" |
| 4 | **Tên file theo quy ước** (`README`, `AGENTS`, `NN-*.md`) | bắt được `WHITEPAPER (4).md` |

Chạy trên bộ nộp: **189/269 (70,3%)** — và các lỗi nó bắt **đều là lỗi thật**: năm bản
whitepaper, bốn bản yellowpaper, hai tệp tên tiếng Việt có dấu tổ hợp.

> **Q40 nên làm theo thiết kế này, không theo bản tôi đề.** Nếu có nhóm 2 và 3 từ đầu, lỗi
> "34/38 dẫn chiếu chết" đã bị chặn **tự động** thay vì bị tôi phát hiện bằng tay sau sáu lượt.

Bổ sung của tôi (vẫn cần): kiểm **định danh** (`REQ-*`, `NFR-*`, `ADR-*`, số dòng) — nhóm 1–4
không bắt được `FR-POP-01` hay `d̄_act`.

---

## 6. Quyết định cần PO

| Mã | Câu hỏi |
|---|---|
| **Q51** | 🔴 Bảng P&L 4 năm + cap table `$41M` + 4 vòng gọi vốn: **repo đã tuyên bố `whitepaper-vi.md:1429` là không có nguồn**. Xác nhận **loại bỏ khỏi mọi bản** (deck, whitepaper, bộ P00–P21), hay có nguồn mới để hợp thức hoá? |
| **Q52** | Chốt bằng văn bản: **Realtime ⇒ G1** ⇒ **đóng hẳn** nhánh multiplayer thời gian thực (không chỉ hoãn)? |
| **Q53** | Q40 làm theo thiết kế `check_docs_links.py` (4 nhóm, gồm `llms.txt` + tài liệu mồ côi + quy ước tên) **cộng** kiểm định danh? |
| **Q54** | Năm bản whitepaper / bốn bản yellowpaper trong bộ: **bản nào là bản có hiệu lực**? Không trả lời thì không có SSOT. |

---

## 7. Tự phê bình

1. **Sai hai lượt liên tiếp về cùng một câu hỏi** (thứ tự thời gian của bộ P00–P21). Lần này
   bằng chứng ở ngay trước mặt — doc `20` trích con số GitHub API mà **chỉ tôi** tạo ra. Tôi
   không kiểm nó ở #143.
2. **"Không tồn tại" thiếu phạm vi.** Bốn script có thật trong bộ. Phải nói *"không có trong
   repo"*. Đây là lỗi thứ bảy cùng dạng, và là lỗi **của tôi**.
3. **Tôi mới chạy `verify_protocol_math.py`, `verify_pop_decay.py`, `check_docs_links.py`.**
   `build_legal_brief.py`, `build_pitch_deck.py`, `build_whitepaper_pdf.py`, `check_pitch_deck.py`
   **chưa chạy** — cần LaTeX/Node. Kết luận "chạy được" của tôi không áp cho bốn cái đó.
4. **Tôi đọc doc `16` chưa đầy đủ** và chưa đọc `PRD.md` (48 KB) và `README-PDF.md`. §5 (Q54)
   về "năm bản whitepaper" chỉ dựa trên grep, không dựa trên đọc từng bản.
5. **Mức độ nghiêm trọng của §1 là đánh giá của tôi**, không phải sự thật kiểm được. Sự thật
   kiểm được: repo nói *"không có dự phóng P&L"*; bộ này có bảng P&L 4 năm với 7 chỗ khớp số.
   Việc kết luận "đây là lỗi nặng nhất" là phán đoán.
6. **Tôi vẫn chưa viết `check_doc_refs.py`.** Đây là lượt thứ **bảy** tôi nói nó cần thiết. Script
   mẫu đã có trong tay (mục §5) — không còn lý do gì để trì hoãn.
