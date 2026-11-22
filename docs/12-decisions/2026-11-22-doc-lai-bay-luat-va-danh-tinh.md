# Đọc lại: 9K Labs, reskin, con số doanh thu, và hai lỗi định danh tài liệu

**Ngày:** 2026-11-22 · **Trạng thái:** 4 khẳng định đúng, 3 chỗ cần sửa (2 trong số đó là của tôi)
· **Liên quan:** Q32–Q35

> **Kết luận:** phép thử *"Game9K có thể TỪ CHỐI game của 9K Labs không?"* là phát biểu đúng
> nhất trong cả chuỗi trao đổi này, và nó đúng theo cách **không thể vận hành được** — xem §1.
> Bốn khẳng định còn lại tôi nhận. Ba chỗ cần sửa: một là **toán của bạn**, hai là **trích dẫn
> của tôi**.

---

## 1. ✅ "9K Labs không tạo ra độc lập" — đúng, và phép thử đó nên thành luật

> *"Phép thử duy nhất: Game9K có thể **TỪ CHỐI** game của 9K Labs không?"*

Nhận. Và nó mạnh hơn "cùng đội, cùng lương, cùng nhà đầu tư" — vì nó **kiểm được bằng hành vi
đã xảy ra**, không phải bằng cấu trúc sở hữu.

Câu *"một nhãn bị phát hiện là giả sẽ làm mất giá **mọi tuyên bố trung lập khác**"* là câu tôi
nên tự viết. Nó đúng theo cơ chế: niềm tin vào tính trung lập là **tài sản chung**, mất một chỗ
là mất tất cả.

### 1.1 Nhưng có một chỗ vướng — và nó nghiêm trọng hơn cái bạn nêu

Bạn đề xuất: *"Game9K làm Starter Kit + demo kỹ thuật (nhãn rõ **không lên trang chủ**) + một
studio thật làm tựa đầu tiên."*

Hai vế này **đá nhau** với hai tài liệu đã merge:

| Văn bản | Nội dung | Xung đột |
|---|---|---|
| `PRD-game9k.md` §2.2 | *"Không hỗ trợ game multiplayer real-time ở giai đoạn 1 (chỉ async leaderboard)"* | Demo "đua tương tác" **là** multiplayer |
| `PRD-game9k.md` (nghiệm thu Beta) | *"**NPS creator ≥ 30**"* | Nếu bản mẫu **không lên trang chủ**, nó không có người chơi, không có dữ liệu — thì nó không chứng minh được gì |

> **Không thể vừa "không lên trang chủ" vừa "chứng minh mô hình".** Một bản demo không có
> người chơi là một bài kiểm tra kỹ thuật — hữu ích, nhưng không trả lời được câu "mô hình này
> có ai chơi không".

Đây là **cùng một xung đột** đã nêu ở Q22 (kênh thu hút vs. game mồi qua cổng), lần này xuất
hiện ở tầng khác. Nó sẽ tiếp tục xuất hiện cho tới khi có người chọn.

### 1.2 Điều kiện thứ ba — nhận nguyên văn

> *"Điều kiện thật sự tạo niềm tin là: **đã từng từ chối ít nhất một lần, công bố kèm lý do**.
> Không có lần từ chối nào thì không ai tin quy tắc tồn tại."*

Đây là phát biểu đúng nhất trong cả chuỗi trao đổi. Nó cùng dạng với nguyên tắc tôi đã dùng
nhiều lần: **một cổng chưa từng chặn gì thì chưa phải cổng**.

Cụ thể hoá được: khi cổng chạy được, phải công bố **nhật ký từ chối** — game bị trả lại, lý do,
và (tuỳ chọn) phản hồi của studio. Kể cả khi lần từ chối đầu tiên là **game của chính Game9K**.

---

## 2. ✅ Reskin phải chặn **trước** khi phát Starter Kit — nhận, và nó khẩn hơn bạn nêu

> *"Phát rồi thì không rút lại được."*

Đúng, và lý do kỹ thuật mạnh hơn lý do thương hiệu:

| Thời điểm | Hệ quả |
|---|---|
| Chặn **trước** khi phát | Một luật, áp cho mọi người từ đầu |
| Chặn **sau** khi phát | `Δ_k` của mọi game đã phát bị tính lại ⇒ **giá trị đã công bố thay đổi** |

Vế thứ hai là điều làm nó nghiêm trọng: nếu luật reskin đến sau, những game đã launch sẽ có
`Δ_k` cũ và mới khác nhau. Với bond đã mở bán, đó là **thay đổi số liệu trên tài sản đã bán**.

Cơ chế bạn đề xuất — `sha256` của **file cấu hình luật chơi** trùng ⇒ xếp cùng nhóm — là đúng
và rẻ. Bổ sung một điểm: nhóm đó phải **nhìn thấy được** trong UI (game cùng nhóm hiển thị liên
nhau), nếu không người chơi vẫn thấy 50 game khác nhau.

---

## 3. ⚠️ Con số doanh thu: luận điểm đúng, **toán của bạn sai hai chỗ**

Bạn tính:

```
500/tuần → DAU ≈ 100 → ~60.000 lượt chơi/tháng → $60 – $180 / tháng
```

Tôi kiểm lại từng bước.

### 3.1 Số trong repo, chính xác

| Tham số | Giá trị | Nguồn |
|---|---|---|
| eCPM bậc 3 | **$1–$3** | `whitepaper-vi.md` dòng 459 |
| eCPM rewarded pha trộn toàn cầu | $8–$12 | cùng dòng |
| `N_test` → `N_sess` (cổng M2) | ≥ 10 → **≥ 500** | YP §4.2 |

Cả ba đúng. Nhưng `500` là **ngưỡng cổng M2**, không phải dự báo lưu lượng. Đó là số **tối
thiểu để qua cổng**, không phải số người chơi bạn sẽ có.

### 3.2 Lỗi 1: `DAU ≈ 100` từ `500/tuần` giả định mỗi người chơi **đúng 1 lần/tuần**

Với game casual, người chơi quay lại trung bình 2–4 lần/tuần. Nếu vậy:

```
500 người chơi/tuần × 3 lần/tuần ≈ 2.100 phiên/tuần ≈ 9.000/tháng
```

**Gấp ~4,2 lần** con số bạn tính. Hướng sai làm luận điểm **mạnh hơn** bạn nghĩ — nhưng tôi
không biết `D_7` thật của game nào cả, nên đây là **khoảng**, không phải số.

### 3.3 Lỗi 2 (nghiêm trọng hơn): nhân tháng ×1, mà một tháng có ~4,33 tuần

Bạn nhân `60.000` từ `500 × 30`. Nhưng `500/tuần` ⇒ `500 × 4,33 ≈ 2.167/tháng`, không phải
`15.000/tháng`. Con số `60.000` đến từ `500/ngày × 30 ngày` — nhưng dữ liệu là **theo tuần**.

> Nếu `500` là **mỗi tuần** thì tổng/tháng là `~2.167`, và doanh thu là **$2–7/tháng**, không
> phải $60–180. Nếu `500` là **mỗi ngày** thì `60.000/tháng` đúng.

**Tôi không biết bạn định `500` là tuần hay ngày.** Nhưng câu *"500 người chơi thật/tuần"* rõ
ràng là tuần — và phép nhân ra tháng không khớp với nó.

### 3.4 Kết luận vẫn đúng, và đúng hơn

Dù đọc theo cách nào, **$60–180/tháng không nuôi được ai** — và con số `~1.000.000 lượt/tháng`
để trả một lập trình viên $2.000 ở eCPM $1–3 là **phép tính đúng**:

```
$2.000 / ($1–3 per 1.000) = 667.000 – 2.000.000 lượt/tháng
```

Cận dưới `667.000` gần `1.000.000`; "gấp 17 lần" phụ thuộc bạn dùng cận nào. **Đúng hướng,
cần ghi khoảng chứ không ghi một số.**

### 3.5 Điểm mạnh nhất của bạn: công bố số thật **làm yếu** lập luận

> *"Studio sẽ đọc là 'mô hình không kiếm ra tiền', trong khi sự thật là 'chưa có traffic'."*

Đây là quan sát về **truyền thông**, không phải về toán — và nó sắc. Cùng một con số, hai cách
đọc, và cách đọc tệ hơn sẽ thắng vì nó đơn giản hơn.

Đề xuất **bảng chi phí/phiên** thay cho bảng doanh thu: **nhận**. Lý do đúng — chi phí là thứ
kiểm soát được ở Pre-Seed, doanh thu thì không.

Nhưng đừng bỏ bảng doanh thu hoàn toàn, vì **`ADR-0023` buộc phải công bố** khi có số liệu. Cách
đúng: công bố **cả hai** và ghi rõ cái nào là `n=1`, cái nào là **cận dưới do thiếu traffic**.
Bỏ số thật đi thì vi phạm đúng nguyên tắc "không đưa dữ liệu giả".

---

## 4. ✅ D1 không đo được nếu chưa có danh tính — đúng, trừ khi danh tính là **máy**

> *"Kế hoạch vừa đòi đo tỉ lệ quay lại, vừa hoãn tạo tài khoản tới bước 4."*

Đúng, và **repo đã giải quyết việc này rồi**:

`ADR-0004` dòng 26: *"(−) Telemetry của guest **không có identity** ⇒ risk engine phải chấm
theo **device + session**, không chỉ wallet."*

`anti-abuse-design.md` dòng 152: *"Thiết bị — **canvas/WebGL fingerprint**, font list, screen,
timezone drift, audio ctx"*; dòng 243: *"chỉ identity cho **reward**"*.

⇒ Danh tính thiết bị **đã có trong thiết kế**. Vấn đề không phải "thiếu identity" mà là **chưa
có cơ chế liên kết phiên guest thành một chuỗi** để đo `D_1`/`D_7`.

### 4.1 Nhưng có một điều kiện cứng, và nó chặt hơn "ví ẩn danh"

Đề xuất *"ví ẩn danh ngay từ ván đầu"* **đụng ADR-0004** ở dòng 16: *"cho phép chơi **hoàn
toàn không cần ví**"*. Ví ẩn danh ở ván đầu là bắt buộc ví — trái quyết định đó.

Đường không vi phạm: **dùng device ID** (đã có trong anti-abuse) cho retention, **ví** chỉ khi
người chơi muốn giữ tiến trình. Đúng ADR-0004, và đúng câu "danh tính **máy**" của bạn.

### 4.2 Nhưng cái giá phải trả — và đây là chỗ tôi phải nói khó nghe

> **`D_7` đo trên device ID không phải `D_7` đo trên người.**

Người chơi trên **hai máy** bị đếm là hai người. Người xoá cookie bị đếm là người mới. Browser
riêng tư (Safari ITP, Firefox ETP) hạn chế fingerprint **theo thiết kế**.

⇒ `D_7(device)` sẽ **thấp hơn** `D_7(person)` một cách hệ thống. Nếu cổng M4 dùng `θ_D7,C` neo
vào dữ liệu ngành (đo theo tài khoản), thì dùng `D_7(device)` sẽ **làm khó studio hơn mức cần**.

Không có cách sửa rẻ. Cách trung thực: ghi rõ **`D_7` của Game9K là proxy cấp thiết bị**, và
đặt `θ` riêng, không dùng thẳng số ngành.

---

## 5. ⚠️ Supabase Realtime: tôi nhận ý, nhưng **không** nhận lý do — và `docs/17` không tồn tại

### 5.1 Hai lỗi dẫn chiếu trong câu này

| Bạn viết | Thực tế |
|---|---|
| *"trái `docs/17`"* | **`docs/17` không tồn tại.** Repo có `docs/00`–`docs/12`, `docs/gates`, `docs/portal` |
| *"không trả lời được `docs/08` câu 1 và 4"* | `docs/08` là **thư mục ADR**, không phải danh sách câu hỏi. ADR-0011 có **3** câu hỏi; câu 1 là *"Bond có bị coi là chứng khoán"* — không liên quan chặn IP |

Đây là **lỗi thứ ba và thứ tư** cùng loại với `FR-POP-01` và `d̄_act` (không có định nghĩa):
một lập luận đúng đang được neo vào một định danh **không tra được**. Người phản biện sẽ không
tìm được chỗ để kiểm — và đó là cách một lập luận đúng bị loại.

Nếu ý bạn là `ADR-0017` (`anchor-version`): nó nói về **pin phiên bản Anchor**, không nói gì
về Realtime hay tính tất định. Không dẫn chứng được.

### 5.2 Lý do "phá tính dựng lại được" — tôi **không** xác nhận

Bạn viết: *"phá tính dựng lại được (kết quả phụ thuộc thứ tự gói tin)"*.

Điều này chỉ đúng **nếu** logic game đọc trạng thái từ kênh Realtime. Nếu Realtime chỉ dùng để
**hiển thị** (Streamer Mode hiển thị ai vừa bấm), thì kết quả cuộc đua vẫn tính từ dữ liệu đã
lưu, và thứ tự gói tin **không** ảnh hưởng kết quả.

⇒ Lý do đúng phải là một trong hai, và phải chọn:
- **(a)** Realtime nằm trong **đường tính điểm** ⇒ không tất định ⇒ đúng, phải chặn.
- **(b)** Realtime chỉ ở **lớp hiển thị** ⇒ tất định không bị ảnh hưởng ⇒ lý do này sai, phải
  dùng lý do chi phí.

### 5.3 Nhưng kết luận thì đúng — vì lý do **chi phí**, và vì lý do **thứ ba** bạn nêu

Tôi vẫn khuyên **không** dùng Realtime, vì: `ADR-0015` (*"không cần, thêm một hệ auth song
song"*), và chi phí connection thường trực > polling cho tải nhỏ.

Và câu này của bạn là câu hay nhất về Realtime:

> *"Nút thắt là **người dùng không ở được hai app cùng lúc**, không phải độ trễ."*

Đúng. Streamer Mode không thắng bằng mili-giây. Nó thắng nếu người chơi **không phải rời
TikTok** — nghĩa là vấn đề là **chuyển ngữ cảnh**, không phải latency. Điều này còn đúng hơn
lý do tôi đưa ra ở lượt trước (tôi chỉ nói "polling rẻ hơn").

---

## 6. Gitcoin: hữu ích cho **cách viết tài liệu**, không phải cho cơ chế

Đọc `gitcoin.co`: trang chủ hiện là **"Your Map of the Funding Trends in the Next Internet"** —
một **thư viện tham chiếu** (120+ case studies · 120+ mechanisms · 120+ research · 120+ apps),
không còn là nền tảng quyên góp như trước.

Thứ đáng lấy — và nó khớp đúng vấn đề của repo này:

| Gitcoin làm | Game9K đang thiếu |
|---|---|
| Mỗi **mechanism** có trang riêng, giải thích + ví dụ + khi nào **không** dùng | Whitepaper giải thích cơ chế của mình; **không** có trang nào nói khi nào cơ chế đó **sai** |
| **Case studies** công bố cả thất bại | Repo có 15 dự án nhưng **không** có case study "cái này đã thất bại và vì sao" |
| Mọi entry có **người chịu trách nhiệm** | Nhiều tài liệu trong repo không có owner |

> **Không lấy:** cơ chế cấp vốn (quadratic funding, retro funding). Game9K đã chốt mô hình
> bond theo phiên bản; thêm một cơ chế cấp vốn thứ hai ở Pre-Seed là phân tán.

Cụ thể nên làm: **một trang "khi nào mô hình này SAI"** trong whitepaper — điều kiện mà bond
theo phiên bản không phù hợp. Không có trang đó, tài liệu là quảng cáo.

---

## 7. Quyết định cần PO

| Mã | Câu hỏi |
|---|---|
| **Q32** | Phép thử *"có thể từ chối game của 9K Labs không"* — thành luật cứng, kèm **nhật ký từ chối công khai**? |
| **Q33** | Reskin: chặn **trước** khi phát Starter Kit bằng `sha256` file luật chơi — chấp nhận? |
| **Q34** | Công bố **cả** bảng chi phí/phiên **và** bảng doanh thu (ghi `n=1`, cận dưới do thiếu traffic)? |
| **Q35** | `D_7` là **proxy cấp thiết bị** ⇒ cần `θ_D7` riêng, không dùng số ngành. Chấp nhận? |
| **Q36** | Streamer Mode: Realtime có nằm trong **đường tính điểm** không? Nếu không, lý do loại bỏ là **chi phí**, không phải tất định |

---

## 8. Tự phê bình

1. **Tôi đã bỏ sót `NPS creator ≥ 30` khi khen đề xuất "không lên trang chủ" ở lượt trước.** §1.1
   là xung đột tôi tạo ra, không phải bạn.
2. **§3: tôi không biết `500` là tuần hay ngày.** Tôi chỉ ra phép nhân không khớp, nhưng không
   kết luận bạn sai — vì nếu `500`/ngày thì `60.000`/tháng đúng. Đây là chỗ cần bạn xác nhận.
3. **§4.2 (D_7 thiết bị thấp hơn D_7 người) là suy luận của tôi**, dựa trên hành vi ITP/ETP.
   Không có số đo. Có thể sai về độ lớn.
4. **§5.2: tôi có thể đã hiểu sai kiến trúc bạn định làm.** Nếu Realtime chỉ là lớp hiển thị
   thì tôi đúng khi nói lý do tất định là sai — nhưng nếu bạn định tính điểm từ kênh đó thì bạn
   đúng. Cần bạn nói rõ.
5. **`docs/17` và "docs/08 câu 4" — tôi không suy diễn ý bạn.** Tôi chỉ ra chúng không tra được.
   Nếu có bản tài liệu khác ngoài repo, nó cần được đưa vào repo trước.
