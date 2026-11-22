# KOL kéo user vào portal — và "game mồi" nên là game nào

**Ngày:** 2026-11-22 · **Trạng thái:** nghiên cứu, chưa chốt · **Liên quan:** Q17–Q19 (§6)

---

## 0. Video được hỏi **không phải một game**

`youtube.com/watch?v=Fdk6Ji2_PjQ` — kiểm metadata:

| Trường | Giá trị |
|---|---|
| Tiêu đề | *StreamMix — Hướng dẫn tạo game tương tác **đua vịt** trên livestream qua live tiktok studio* |
| Kênh | StreamMix (369 sub) |
| Ngày | 12/10/2023 |
| Lượt xem | 11.491 · 169 like |
| Độ dài | 4:59 |

Đây là **video hướng dẫn của StreamMix** — công ty GoStream đã phân tích ở
[ghi chú trước](2026-11-22-affiliate-streammix-tikfinity-similarweb.md) — dạy cách dựng
một minigame tương tác **trong** TikTok LIVE Studio.

⇒ **Không có "game nào" để chọn.** Có một *định dạng nội dung* để đánh giá.

---

## 1. Trả lời ngắn: **không nên** chọn định dạng đó

Ba lý do, mỗi lý do neo vào một câu trong repo — không phải ý kiến.

### 1.1 Nó là game **để stream**, không phải game **để chơi**

Giá trị của "đua vịt" nằm ở chỗ người xem tương tác *trong lúc KOL live*. Đưa vào portal
thì mất đúng thứ làm nó vui: người chơi mở một mình và thấy một game đua vịt bình thường.

Đây không phải suy đoán — FAQ của chính StreamMix mô tả sản phẩm là *add-on* cho
OBS/Vmix/Wirecast, tức là **lớp phủ lên buổi live**, không phải phần mềm chơi độc lập.

### 1.2 Nó nằm đúng nhóm thể loại **khó qua cổng nhất**

`yellowpaper-vi.md` §4.4a, bảng 6 `genre_id`:

| `genre_id` | Ghi chú trong YP |
|---|---|
| `hyper-casual` (one-tap, endless runner) | *"phiên 1–3 phút; `d̄_act ≥ 180 s` **khó đạt tự nhiên**"* |
| `arcade-action` | *"phiên 5–15 phút"* |
| `puzzle` | *"phiên ngắn nhưng quay lại cao"* |
| `idle-incremental` | *"`d̄_act` cao giả tạo — dễ nhiễu `BotShare`"* |
| `multiplayer-arena` | *"`N_duel` mới có nghĩa"* |
| `simulation-strategy` | *"phiên dài, `D_7` thấp tự nhiên"* |

Cổng M2 (YP §4.2) yêu cầu `N_sess ≥ 500` ∧ `d̄_act ≥ 180 s` ∧ `Pr[d_act > 180s] ≥ 0,25`.

> Nội dung ngắn, lặp, gắn với buổi live thuộc nhóm `hyper-casual` — nhóm mà chính YP ghi
> là khó đạt `d̄_act ≥ 180 s`. Chọn nó làm **game mồi** nghĩa là game mồi **trượt cổng của
> chính mình**, ngay trước mắt nhà đầu tư và người chơi đầu tiên.

### 1.3 Nó cần tương tác đa người — thứ P0 **cấm**

`PRD-game9k.md` §2.2:

> *"❌ Không hỗ trợ game multiplayer real-time ở giai đoạn 1 (chỉ async leaderboard)."*

"Đua vịt" là nhiều người cùng tác động vào một màn hình, đồng thời. Bất kể đầu ra kỹ thuật
là gì, **hình thức tương tác** không nằm trong phạm vi P0.

---

## 2. Nhưng câu hỏi thật là: có nên để KOL kéo **player** vào portal?

Đây là chỗ tôi phải nói ngược trực giác, vì câu trả lời của tôi là **chưa nên**.

### 2.1 Portal cần **≥ 200 game/thể loại** mới tính được phân vị

`yellowpaper-vi.md` §4.4a, bảng cơ chế cưỡng chế:

> *"`percentile_C` tính **trong cùng `genre`** — ≥ 200 game/genre mới đủ tin"*
> *"Phân vị trên 5 game là số vô nghĩa"*

Với vài game, `percentile_C` phải **suy giảm về toàn cục** và cắm cờ
`percentile_basis = global`. Nghĩa là: **kéo đông người vào lúc catalog còn mỏng thì
chính sách cổng đang chạy ở chế độ suy giảm**, và mọi người đến sớm đều thấy trạng thái đó.

### 2.2 Nghịch lý: kéo càng sớm, ấn tượng đầu càng tệ

Nếu KOL mang 50.000 người vào một portal có 5 game, họ không thấy "sắp có nhiều game" —
họ thấy một trang trống. Ấn tượng đầu tiên là thứ **không sửa lại được** với cùng nhóm
người đó.

### 2.3 Thứ KOL giúp được — và rẻ hơn — là **creator**, không phải player

Game9K có hai thị trường. Bên đang thiếu **tuyệt đối** là bên cung: studio VN ship được
version. Persona `Linh` (PRD, indie dev VN 27, hyper-casual 1–2 người) là người cần
được thuyết phục, không phải người chơi.

> Trước khi có 200 game/thể loại, KOL nên bán **"ship game của bạn lên đây"**, không phải
> "vào chơi đi". Cùng một KOL, cùng một chi phí, nhưng bán đúng thứ đang thiếu.

### 2.4 Điều này khớp với quyết định đã có

Bất biến đứng: *"không đẩy người chơi ra khỏi portal"*. KOL dẫn người từ TikTok sang
website là **cùng một chuyển hướng** mà bất biến đó đang chống — chỉ khác chiều.

---

## 3. Nếu vẫn muốn một game mồi: **tiêu chí**, không phải tên

Tôi **không** nêu tên game cụ thể. Repo chưa có catalog, chưa có game nào, và tôi chưa
nghiên cứu game indie VN nào đủ sâu để giới thiệu. Nêu một cái tên lúc này là vi phạm
ADR-0023 (không tuyên bố không kiểm chứng được).

Tiêu chí thì suy ra được **từ chính cổng** — đây là phần có giá trị:

| # | Tiêu chí | Ngưỡng | Neo vào đâu |
|---|---|---|---|
| 1 | `genre_id` | **`arcade-action`** hoặc `puzzle` | §4.4a: phiên 5–15 phút; tránh `hyper-casual`, `idle-incremental` |
| 2 | `d̄_act` | ≥ 180 s **đo được trên người thật** | §4.2 M2 — điều kiện cứng |
| 3 | `N_sess` | ≥ 500 | §4.2 M2 |
| 4 | Pause/resume đúng | Không tính phút khi tab hidden hoặc không input ≥ 3 phút | REQ-M3-006 |
| 5 | Chơi **một mình** vẫn vui | — | Nếu cần khán giả mới vui thì không vào portal (§1.1) |
| 6 | Chơi được trong **iframe, không ví** | — | ADR-0004 |
| 7 | **≥ 2 phiên bản thật** | — | §3.1 dưới |

**Thứ tự ưu tiên là 7 → 1, không phải 1 → 7.**

### 3.1 Tiêu chí quan trọng nhất: phải có ≥ 2 phiên bản thật

Game mồi **phải chứng minh được luận điểm của sản phẩm**, không chỉ đẹp.

Nếu game mồi chỉ có **một** phiên bản, người được KOL dẫn vào sẽ thấy một launchpad
**không có gì để launch**. Đơn vị tài sản là phiên bản (KVU) — không có v2 thì không có
gì để bán, không có gì để gate, và toàn bộ cơ chế version-gating trở thành lý thuyết.

---

## 4. Điều tôi **không** biết, và không giả vờ biết

1. **Chưa có catalog.** Không game nào đang chờ launch. Mọi khuyến nghị về "game nào"
   đều phải chờ dữ liệu đó.
2. **Không có dữ liệu về KOL VN.** Tôi không biết chi phí, lượng người xem, tỉ lệ chuyển
   đổi, hay uy tín của bất kỳ KOL nào. Không có con số nào trong tài liệu này về KOL —
   và đó là lý do tôi không đưa ra ngân sách.
3. **Chưa đo `d̄_act` của bất kỳ game VN nào.** Bảng 6 `genre_id` có ngưỡng `θ_D7,C` mà
   [`2026-11-22-catalog-va-doanh-thu.md`](2026-11-22-catalog-va-doanh-thu.md) §5 ghi rõ
   4/6 giá trị là *suy ra*, 2/6 là `assumed`. Không được dùng chúng như số đo.
4. **Không biết KOL đó nhắm player hay creator.** Câu trả lời đổi hoàn toàn theo đó.

---

## 5. Tự phê bình

1. **Câu hỏi giả định có một game trong video — không có.** Nếu tôi trả lời "nên chọn game
   X" thì tôi đã bịa ra một game không tồn tại hoặc bịa ra một cái tên.
2. **Tôi trả lời "không nên" cho một câu hỏi mà người hỏi có thể đã có lý do riêng.** Có
   thể KOL đó đã có sẵn game đối tác. Tôi nêu rõ ba câu hỏi ở §4 thay vì giả định.
3. **Không có số nào về hiệu quả KOL.** Toàn bộ §2 là suy luận từ cấu trúc cổng, không phải
   từ đo lường. Không được nâng lên quá `đề xuất`.
4. **Điểm yếu nhất của lập luận §2:** nó giả định catalog mỏng. Nếu đã có ≥ 200 game/thể
   loại thì §2.1 không còn đúng và khuyến nghị đảo chiều. Tôi không biết con số đó.
5. **§2.3 (bán cho creator) là đề xuất, chưa kiểm.** Có thể KOL VN chỉ có khán giả player
   và không bán được cho creator. Chưa có dữ liệu.

---

## 6. Quyết định cần PO chốt

| Mã | Câu hỏi |
|---|---|
| **Q17** | KOL nhắm **player** (vào portal) hay **creator** (ship game lên)? — §2.3 nói creator |
| **Q18** | Có đặt điều kiện "≥ 200 game/thể loại" trước khi chạy chiến dịch kéo player không? |
| **Q19** | Game mồi (nếu có) phải có **≥ 2 phiên bản thật** — chấp nhận làm điều kiện cứng? |
