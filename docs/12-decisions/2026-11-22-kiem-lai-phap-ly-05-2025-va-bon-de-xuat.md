# Kiểm lại bốn tầng lập luận: pháp lý 05/2025, Event Simulator, trần USD, Similarweb iframe

**Ngày:** 2026-11-22 · **Trạng thái:** 3/4 đúng, **1 sai theo hướng nguy hiểm hơn** · **Liên quan:** Q24–Q26

> **Tóm tắt:** phần chỉ trích của bạn đúng, kể cả phần khó nghe nhất — nhưng không khó nghe
> bằng thứ nó dẫn tới. Ba cơ chế đề xuất (Event Simulator, trần USD, "theo danh tính") đều
> đúng và nên nhận. Nhưng **hai khẳng định pháp lý của bạn sai theo hướng làm câu chuyện
> *dễ hơn* thực tế**, và một định danh được viện dẫn (`FR-POP-01`) **không tồn tại trong repo**.

---

## 1. Trước hết: phần chỉ trích đúng, và tôi nhận

`StreamMix` không phát hành coin — tôi đã tự kết luận điều này ở PR #134 và ghi rõ *"coin là
credit bán bằng VND"*. Phần "câu hỏi tầng sâu vẫn đúng" **cũng đúng với tôi**: lần trước tôi
mới chứng minh *StreamMix không cần token*, chưa chứng minh *cấu trúc của Game9K là cấu trúc
nào*. Đó là chỗ tôi bỏ trống.

---

## 2. 🔴 Phát hiện lớn nhất, và nó lớn hơn cả bốn câu hỏi

ADR-0011 dòng 21 (lập trường đã ghi):

> *"Geo-fence: chặn launchpad ở jurisdiction chưa có opinion (mặc định: **chặn US**, **mở
> VN/SEA** sau khi có opinion)."*

Trong khi đó `yellowpaper-formal-vi.md` §12.2:

> *"Giai đoạn 1 **bắt buộc** chứa **VN ∈ J_restricted**"*

**Hai câu này ngược nhau.** ADR-0011 nói *mở VN*, YP nói *VN bắt buộc bị chặn*. Và câu của
bạn — *"chặn người Việt"* — khớp với YP, không khớp với ADR-0011.

Tôi chưa xác định được câu nào là bản hiện hành (ADR-0011 §"Trạng thái: chưa chốt.
Blocking cho GA"). Nhưng **đây không phải chuyện nhỏ**: nếu bản trên GitHub Pages đang nói
"mở VN" trong khi luật buộc chặn, đó là tài liệu công khai mô tả sai chính sách.

⇒ **Q24.** Không thể phát biểu "để người chơi Việt Nam không bị phạt" (§4) như một sự thật
cho tới khi ADR-0011 và YP nói cùng một câu.

---

## 3. Pháp lý: hai chỗ sai, và cả hai đều làm mọi thứ *dễ hơn*

### 3.1 Điều 6 NQ 05/2025/NQ-CP — trích dẫn đúng chiều, nhưng thiếu vế quyết định

Nguyên văn khoản 1–2 Điều 6 (hiệu lực 09/09/2025, thí điểm **5 năm**):

> *"1. Tài sản mã hóa **chỉ được** chào bán, phát hành cho **nhà đầu tư nước ngoài**.*
> *2. Tài sản mã hóa … chỉ được giao dịch **giữa các nhà đầu tư nước ngoài** thông qua tổ
> chức cung cấp dịch vụ … được Bộ Tài chính cấp phép."*

Bạn đọc đúng: phát hành cho người Việt bị cấm. **Nhưng ba vế bị bỏ** đổi hẳn hệ quả:

| Vế bị bỏ | Nguyên văn | Vì sao quan trọng |
|---|---|---|
| Thanh toán | *"phải được thực hiện bằng **Đồng Việt Nam**"* | NQ 05 mô tả một thị trường **VND**, không phải Solana |
| Tổ chức phát hành | *"là **doanh nghiệp Việt Nam**… TNHH hoặc cổ phần"* | Theo NQ 05, không phát hành được qua pháp nhân nước ngoài |
| Tài sản cơ sở | *"phải dựa trên **tài sản thực** không bao gồm chứng khoán, tiền pháp định"* | Token phiên bản game chưa rõ có thoả "tài sản thực" không |

Và điều kiện cấp phép sàn: **vốn điều lệ đã góp tối thiểu 10.000 tỷ đồng** — khoảng 400
triệu USD. Không có chỗ cho một startup.

### 3.2 Mức phạt: hai con số, không phải một — và con số bạn bỏ thì **cao hơn**

Bạn nêu **30–50 triệu** theo NĐ 284/2026. Đúng — nhưng đó là mức cho **một** hành vi:
nhà đầu tư trong nước giao dịch **không qua sàn được cấp phép** (khoản 2 Điều 7 NQ 05).

Có mức thứ hai, và nó khớp đúng tình huống của Game9K hơn:

> ***"Nhà đầu tư trong nước nếu giao dịch tài sản mã hóa **được chào bán, phát hành cho nhà
> đầu tư nước ngoài**, sẽ bị phạt từ **70 – 100 triệu đồng**."***

Đây là mức dành cho người Việt mua đúng loại token **đáng lẽ chỉ bán cho người nước ngoài**
— tức đúng cấu trúc B mà bạn mô tả. Vé phạt **gấp đôi** con số bạn nêu, không phải 30–50.

> **NĐ 284 có hiệu lực 01/9/2026.** Trong khi đó NQ 05 có độ trễ 6 tháng kể từ khi sàn đầu
> tiên được cấp phép. Một nguồn nêu rõ: *"không nên hiểu rằng ngay khi NĐ 284 có hiệu lực thì
> mọi cá nhân giao dịch trên các sàn chưa được cấp phép sẽ lập tức bị xử phạt."* ⇒ Thời điểm
> nghĩa vụ thực sự phát sinh **cần luật sư xác định**, không phải tôi.

### 3.3 Vì sao "sai theo hướng dễ hơn" lại là chuyện nghiêm trọng

Câu chuyện của bạn — *"chặn người Việt để người chơi Việt không bị phạt"* — **nhân đạo hơn**
và **dễ bán hơn** câu "chặn để tránh rủi ro cho công ty". Tôi đồng ý đó là cách diễn đạt
tốt hơn. Nhưng nó chỉ đứng được nếu đi kèm ba điều mà hiện không có:

1. Người chơi VN **thực sự** bị chặn (không chỉ ghi trong tài liệu).
2. Chặn được **kỹ thuật** (VPN thì sao? — và NQ 05 đặt nghĩa vụ lên cả nhà đầu tư).
3. Có **cơ chế phát hiện** người Việt dùng VPN, nếu không thì câu chuyện là marketing.

Nếu thiếu ba điều đó, câu diễn đạt mới **không phải làm mềm rủi ro — nó là rủi ro mới**:
nói công khai rằng chúng tôi bảo vệ người chơi VN trong khi không bảo vệ được là lời hứa
dễ trở thành căn cứ khiếu nại.

---

## 4. ✅ Event Simulator — nhận, và tôi nên đã nghĩ ra

Đây là điểm hay nhất trong bản nháp.

TikFinity cho người dùng **bắn sự kiện giả** để thử phản ứng mà không cần đang live. Áp vào
Game9K: studio phải nhúng SDK rồi mới biết telemetry có chạy — nghĩa là **lần thử đầu tiên
của một studio mới diễn ra trong môi trường thật của họ**, không có gì để so.

> **Đề xuất: SDK có `simulate` mode, hiện đúng những gì Inspector sẽ thấy — trước khi studio
> sửa một dòng code.**

Cái này giải đúng một vòng lặp hỏng: studio thấy số liệu trống ⇒ không biết mình sai ở đâu ⇒
bỏ. Mà đây đúng là lý do `Linh` (persona P1) bỏ portal.

**Nhưng có một điều kiện phải kèm:** `simulate` phải bị **đánh dấu trong dữ liệu**, không
bao giờ vào `D_7`/`d̄_act`/`percentile_C`. Nếu không, SDK có một cửa sau để bơm số liệu qua
cổng — và cổng mất giá trị ngay.

---

## 5. ⚠️ Trần thu nhập theo USD — đúng hướng, nhưng chẩn đoán sai một nửa

### 5.1 Phần sai: Game9K **không** đếm phiên trần trụi

Bạn nói *"Game9K đang đếm phiên (2 giờ, 120 phút, 20 referral/tháng). Bot chỉ cần tạo nhiều
phiên ngắn."*

Tôi kiểm `docs/09-tokenomics/anti-abuse-design.md` — **không** có `120 phút`, `2 giờ`, hay
`20 referral/tháng`. Con số duy nhất gần đó là *"sniper không thể có T3/T4 mà không chơi
**4+ giờ**"* (dòng 189), và đó là mô tả tier, không phải trần.

Cái thực sự đang chặn bot trong thiết kế hiện tại:

| Cơ chế | Nội dung | Dòng |
|---|---|---|
| Epoch cap hai chiều | global 10% curve/10 phút **+** per-wallet 5%/10 phút | §3 |
| Diminishing reward | `share_eff = min(share_raw, 0.05) + max(0, share_raw − 0.05) × 0.1` | §4 |
| Reward cap theo `(player, version)` | không phải theo thời gian | bảng Notcoin |

Diminishing là cơ chế **đúng** cho chẩn đoán "bot tạo nhiều phiên ngắn": nó cắt phần vượt 5%
xuống còn 10% biên. Không phải "đếm phiên trần trụi".

### 5.2 Phần đúng: trần theo USD vẫn là ý hay — vì lý do khác

Không phải vì Game9K đang đếm phiên, mà vì trần theo **giá trị kinh tế** ràng buộc bot vào
thứ duy nhất bot không giả được: **doanh thu thật**.

Nhưng có một cái bẫy: nếu trần đo bằng **doanh thu quảng cáo**, bot chỉ cần **giả lập
impression** — và đó là loại gian lận dễ hơn tạo phiên giả. Trần USD chỉ chống bot nếu
nguồn USD **không do hệ thống tự sinh ra**. Với ads nội bộ thì nó do hệ thống sinh ra.

⇒ Giữ ý, nhưng phải gắn với `AdFraudDetection`, không phải chỉ gắn trần.

### 5.3 Ba lớp luật / ngắt / giải thích — đúng, và đây là thiếu sót thật của Game9K

Đây là điểm tôi đánh giá cao thứ hai. Game9K có luật (7 lớp) và có ngắt (`409 EPOCH_CAP`,
`422 SLIPPAGE`), **không có lớp giải thích**. Người chơi bị lọc mà không biết vì sao thì
phản ứng đầu tiên là bỏ, không phải sửa hành vi.

---

## 6. 🔴 `FR-POP-01` **không tồn tại trong repo**

Bạn viết: *"Từ chối mô hình Stream2Earn trả tiền cho người chỉ xem — đúng thứ `FR-POP-01`
cấm."*

`grep -rn "FR-POP" docs/` → **không có kết quả**. Repo dùng định danh `REQ-M0`…`REQ-M11`
theo module (M0–M11). Không có tiền tố `FR-POP`.

Điều tôi **không** nói: rằng nguyên tắc đó sai. Nó có thể đúng về bản chất và có thể đã được
ghi ở chỗ khác dưới tên khác. Điều tôi nói: **một quyết định sản phẩm đang được biện minh
bằng một định danh không tra được** — và nếu đem câu này vào deck thì người phản biện sẽ
không tìm được chỗ để kiểm.

⇒ **Q25:** nguyên tắc "không trả tiền cho người chỉ xem" có được chấp nhận thành yêu cầu
chính thức không? Nếu có, phải cấp một `REQ-` id thật.

---

## 7. ✅ Similarweb: lập luận iframe đúng — với một chỗ cần chính xác hơn

Bạn đúng, và đây là cách nói chính xác hơn:

> Panel của Similarweb đếm **tên miền** qua tiện ích trình duyệt. Game chạy trong iframe trên
> tên miền studio ⇒ panel ghi nhận **tên miền studio**, không ghi nhận `game9k.com`.
> Đây là **giới hạn cấu trúc của phương pháp**, không phải hệ quả của việc Game9K còn nhỏ.

Chỗ cần chính xác: hiện tại Game9K **chưa có** lưu lượng, nên "panel không thấy" chưa kiểm
được — nó là dự đoán, không phải quan sát. Ghi đúng trạng thái: **`assumed`, sẽ kiểm khi có
lưu lượng.**

Và giới hạn bạn tự nêu thì đúng: với `Poki`/`CrazyGames` panel vẫn là nguồn duy nhất. Luật cũ
giữ nguyên — **so thứ hạng, không định giá**.

---

## 8. Quyết định cần PO

| Mã | Câu hỏi |
|---|---|
| **Q24** | **ADR-0011 nói "mở VN", YP §12.2 nói "VN ∈ J_restricted bắt buộc".** Câu nào đúng? Đây là chặn trước mọi phát biểu về người chơi VN |
| **Q25** | Nguyên tắc "không trả tiền cho người chỉ xem" thành `REQ-` chính thức? Hiện `FR-POP-01` không tra được |
| **Q26** | `simulate` mode của SDK: chấp nhận, với điều kiện dữ liệu simulate **bị đánh dấu** và không vào `D_7`/`d̄_act` |
| **Q27** | Trần thu nhập theo USD: gắn với `AdFraudDetection` (không chỉ trần), hay bỏ? |

### Bổ sung cho danh sách câu hỏi luật sư (11 → 14)

1. **Token phiên bản game có phải "tài sản cơ sở là tài sản thực"** theo NQ 05 Điều 4 không?
   Một phiên bản phần mềm là tài sản thực hay không?
2. **Game9K có phát hành "tài sản mã hóa" theo định nghĩa NQ 05** không, hay bond/version token
   nằm ngoài phạm vi NQ 05 (vì NQ 05 điều chỉnh thị trường thí điểm có cấp phép)?
3. **Nghĩa vụ của NĐ 284 áp lên Game9K** — với vai trò gì: tổ chức phát hành, hay chỉ là
   nền tảng công nghệ? Mức 30–50 và 70–100 triệu áp cho **nhà đầu tư**, không cho nền tảng —
   nhưng nền tảng có bị coi là bên tiếp tay/môi giới không?

---

## 9. Tự phê bình

1. **Tôi tìm ra một mâu thuẫn lớn hơn câu hỏi của bạn và có thể đã đọc sai.** ADR-0011 có thể
   đã được cập nhật ở nơi khác, hoặc "mở VN sau khi có opinion" có nghĩa khác trong ngữ cảnh
   đầy đủ. Tôi trích hai câu và so — nếu bản đầy đủ hài hoà được, tôi sai. Nhưng **phải nêu**,
   vì hai câu đứng riêng thì ngược nhau.
2. **Tôi đã bỏ sót pháp lý trong suốt nhiều lượt.** `05/2025/NQ-CP` đã nằm trong repo
   (`whitepaper-vi.md` dòng 1296, `yellowpaper-formal-vi.md` §12.2) — nghĩa là ai đó đã làm
   phần này đúng. Tôi không đọc nó cho tới lượt này. Đó là lỗi của tôi, không phải của bản nháp.
3. **§3.2 có thể sai về thời điểm.** NĐ 284 hiệu lực 01/9/2026 nhưng nghĩa vụ thực tế có thể
   trễ 6 tháng sau khi sàn đầu tiên được cấp phép. Tôi **không** kết luận người chơi VN đang
   bị phạt hôm nay.
4. **Tôi không đọc nguyên văn NĐ 284/2026.** Tôi dựa vào hai bài báo tường thuật cùng một con
   số (70–100 triệu cho trường hợp mua token phát hành cho nước ngoài) + trích dẫn tiếng Anh
   của điều khoản 30–50 triệu. **Chưa đọc bản gốc.** Mọi kết luận phải qua luật sư.
5. **§5.2 (bẫy trần-theo-ads) là suy luận của tôi**, không có nguồn. Có thể sai.
6. **Tôi vẫn không có số liệu về TikFinity/StreamToEarn** ngoài những gì hai trang sản phẩm
   nói. "Free $25 → Prime không trần" là cách đọc của bạn; tôi không xác nhận được con số.
