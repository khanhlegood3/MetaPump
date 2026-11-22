# Đua vịt / đua xe / đua ngựa trên TikTok Live làm mồi kéo traffic — đánh giá kế hoạch

**Ngày:** 2026-11-22 · **Trạng thái:** ⚠️ **không triển khai được ở dạng hiện tại** · **Liên quan:** Q20–Q23 (§7)

> **Kết luận một dòng:** ba cơ chế bạn đề xuất đều đúng hướng và sửa được đúng ba lỗi tôi nêu
> ở lần trước — nhưng **nền pháp lý của kế hoạch sai ở chỗ chí mạng**, và nó không phải
> vấn đề "cải biến cơ chế" mà là vấn đề *portal có được phép mở ở Việt Nam hay không*.

---

## 1. Ba điểm bạn sửa đúng — ghi nhận trước

| Lỗi tôi nêu lần trước | Cách bạn sửa | Đánh giá |
|---|---|---|
| Người xem chỉ xem chay, không vào port | **Second-Screen**: `game9k.com` là trạm điều khiển, bắt buộc mở web để nhân vật xuất hiện / bấm Nitro | ✅ Đúng. Đây là cơ chế đúng để biến *người xem* thành *người dùng đo được* |
| Multiplayer real-time bị cấm ở P0 (PRD §2.2) | **Ghost Race** — đua với "bóng ma" của KOL, không đua đồng thời | ✅ Đúng. Bỏ real-time đúng là cách duy nhất để không đụng P0 |
| Kéo player trong khi catalog mỏng | Không sửa trực tiếp, nhưng funnel có bước **giữ chân bằng chế độ luyện tập** | ⚠️ Giảm nhẹ, không giải quyết (xem §5) |

Riêng **Bẫy 3** (tách nội dung KOL khỏi cơ chế token) là điểm tôi đánh giá **cao nhất** —
nó đúng về cả pháp lý lẫn thương hiệu, và nó khớp ADR-0011.

---

## 2. Chỗ chí mạng: **"giữ game ở nhóm G4" không tránh được gì cả**

Kế hoạch đặt toàn bộ trọng lượng lên giả định: *giữ game ở G4 ⇒ thủ tục nhẹ ⇒ tránh được
G1*. Giả định đó **sai ở hai tầng**.

### 2.1 Tầng một: có server-side leaderboard thì **không phải G4**

Định nghĩa tại khoản 1 Điều 37 Nghị định 147/2024/NĐ-CP:

| Nhóm | Định nghĩa nguyên văn |
|---|---|
| **G2** | *"chỉ có sự tương tác giữa người chơi với hệ thống máy chủ trò chơi của doanh nghiệp"* |
| **G4** | *"được tải về qua mạng, **không có sự tương tác** giữa người chơi với nhau **và** giữa người chơi với hệ thống máy chủ"* |

Kế hoạch của bạn ghi: *"lưu điểm lên Bảng xếp hạng qua Supabase"*.

> Lưu điểm lên server **là** tương tác giữa người chơi và hệ thống máy chủ. Vậy đó là **G2**,
> không phải G4. Gọi nó là G4 trong hồ sơ là **khai sai nhóm** — và khai sai nhóm là hành vi
> bị xử phạt, không phải nhầm lẫn vô hại.

### 2.2 Tầng hai: **G4 cũng phải xác thực số điện thoại** từ 01/7/2026

Đây là chỗ làm sụp giả định "G4 nhẹ hơn". Theo Nghị định **174/2026/NĐ-CP** (hiệu lực
01/7/2026), mức phạt khi không xác thực tài khoản người chơi bằng số điện thoại di động
tại Việt Nam:

| Nhóm | Mức phạt |
|---|---|
| G2, G3, G4 | **20 – 40 triệu đồng** |
| G1 | **40 – 60 triệu đồng** |

> Nghĩa là: **cả bốn nhóm đều phải xác thực số điện thoại.** Chuyển từ G1 xuống G4 giảm
> mức phạt, **không** miễn nghĩa vụ xác thực.

Và Điều 56 Nghị định 147/2024 quy định thông tin người chơi khi đăng ký tài khoản:
**họ tên đầy đủ · ngày tháng năm sinh · số điện thoại di động tại Việt Nam**. Người chơi
**dưới 16 tuổi** phải do cha/mẹ/người giám hộ đứng tên đăng ký.

### 2.3 Hệ quả trực tiếp: mâu thuẫn với ADR-0004

Kế hoạch của bạn, bước 4 của funnel:

> *"Chỉ bật yêu cầu tạo tài khoản cổng (để lưu cloud save) sau khi người chơi đã hoàn thành
> 1–2 ván."*

Với thị trường Việt Nam, nếu portal được coi là **doanh nghiệp phát hành trò chơi điện tử
trên mạng**, thì **không có** người chơi nào được chơi trước khi có tài khoản đã xác thực.
"Guest-first rồi mới hỏi tài khoản" là thiết kế đúng cho sản phẩm web thông thường, nhưng
**không tồn tại** trong khuôn khổ NĐ 147/2024.

Đối chiếu với repo:

| Tài liệu | Nội dung | Trạng thái sau phát hiện này |
|---|---|---|
| `ADR-0004` | Guest-first, không bắt ví | ⚠️ **không áp dụng được cho VN** nếu portal là nhà phát hành |
| `PRD-game9k.md` §2.2 | Bất biến *không bắt ví* | ✅ vẫn đúng — **ví** khác **tài khoản + SĐT** |
| `ADR-0011` câu hỏi #2 | *"Game9K có cần giấy phép trò chơi điện tử trực tuyến (NĐ 147/2024)?"* | 🔴 **vẫn mở, và đang là `Blocking cho GA`** |

### 2.4 Điều tôi **không** kết luận

Tôi **không** nói portal chắc chắn phải xin giấy phép. Portal tổng hợp game do studio khác
phát hành có thể rơi vào tình huống khác nơi phát hành game của chính mình. **Đó là câu hỏi
pháp lý, không phải câu hỏi tôi được phép trả lời** — và ADR-0011 đã ghi đúng câu hỏi đó
từ trước.

Điều tôi nói được, và nói chắc: **kế hoạch này không thể triển khai trước khi câu hỏi #2
của ADR-0011 có câu trả lời.** Không phải "nên thận trọng" — mà là thứ tự công việc sai.

---

## 3. Rủi ro phân loại mà kế hoạch chưa nhìn thấy

Kế hoạch gọi Ghost Race là *"mô phỏng cuộc đua"* trên màn hình KOL, ngụ ý không có tương tác
giữa người chơi. Nhưng hãy nhìn đúng cơ chế bạn mô tả:

- Người chơi A bấm **Nitro** trong lúc đua.
- Người chơi B bấm **ném vật cản** vào A.
- Kết quả cuộc đua thay đổi theo hành động của cả hai.
- Cả hai **cùng nhìn thấy** kết quả đó trên stream.

> Đây là **tương tác giữa nhiều người chơi đồng thời** về mặt *hiệu ứng quan sát được*, kể cả
> khi kỹ thuật là polling và mô phỏng phía client. Nhóm phân loại theo **phương thức tương tác
> thực tế**, không theo kiến trúc server.

"Ném vật cản vào người khác" đặc biệt nhạy: nó là **tác động lên kết quả của người khác**,
tức là tính cạnh tranh trực tiếp — đúng thứ G1 mô tả, và đúng thứ dễ bị nhìn như cá cược khi
có xếp hạng + phần thưởng.

⇒ Nếu vẫn làm cơ chế này, cách an toàn hơn là **bỏ hoàn toàn tương tác giữa người chơi**:
mỗi người chơi đua đơn độc với bóng ma (dữ liệu ghi sẵn), không ai tác động được lên ai.
Mất một phần "hùn vui" nhưng giữ được tính phân loại.

---

## 4. Hai lỗi kỹ thuật trong kế hoạch

### 4.1 Supabase trái với ADR đã chốt

Kế hoạch dùng **Supabase** cho leaderboard và danh sách người tham gia. ADR-0015 đã kết luận
ngược lại:

> *"Supabase — Dùng được nhưng **không cần**: đã có Postgres + NestJS + Prisma. Thêm = thêm
> một hệ auth song song"* (`ADR-0015-opensource-stack.md` dòng 142)

Stack thật (`c4-model.md`): **PostgreSQL 16** (OLTP, tiền, launch metadata) + **ClickHouse 24**
(OLAP, raw play event). Thêm Supabase = dựng **hệ auth thứ hai** — và §2 ở trên vừa chứng minh
auth người chơi là thứ **không được phép tuỳ tiện** ở VN.

⇒ Viết lại phần này: leaderboard ghi vào **Postgres**, raw race event vào **ClickHouse**.

### 4.2 Điểm tốt về kỹ thuật — giữ lại

Nguyên tắc *"tránh WebSocket tốn kém, dùng polling HTTP"* là **đúng** và khớp
`ADR-0012-modular-monolith`. Trạm điều khiển chỉ cần POST một hành động rồi poll trạng thái
cuộc đua mỗi vài trăm ms — không cần kết nối thường trực. Giữ nguyên.

---

## 5. Xung đột cấu trúc: **quảng cáo đánh nhau với cổng chất lượng**

Đây là điều tôi cho là quan trọng nhất về mặt sản phẩm, và kế hoạch chưa thấy.

Kế hoạch nói: *"mỗi ván đua chỉ kéo dài 30–60 giây, tạo ra các khoảng nghỉ tự nhiên liên tục
giữa các chặng để hiển thị quảng cáo xen kẽ."* Điều đó đúng về doanh thu.

Nhưng cổng M2 (`yellowpaper-vi.md` §4.2) yêu cầu:

```
N_sess ≥ 500   ∧   d̄_act ≥ 180 s   ∧   Pr[d_act > 180s] ≥ 0,25
```

`d̄_act` là **thời gian hoạt động trung bình**. Một ván 30–60 giây nghĩa là người chơi phải
chơi **3–6 ván liên tiếp** mới chạm 180 giây — và **mỗi lần nghỉ xem quảng cáo không phải
thời gian hoạt động**.

> **Càng tối ưu doanh thu quảng cáo, `d̄_act` càng thấp.** Hai mục tiêu này kéo ngược chiều
> nhau trên cùng một chỉ số, và chỉ số đó là **cổng chặn việc mở bán token cho studio**.

Cộng thêm `hyper-casual` — nhóm mà YP §4.4a đã ghi *"phiên 1–3 phút; `d̄_act ≥ 180 s` khó đạt
tự nhiên"*. Kế hoạch đang tối ưu đúng vào nhóm khó qua cổng nhất.

**Điều này không có nghĩa là không làm.** Nó có nghĩa là: nếu làm, phải **đo `d̄_act` trước
khi tin vào nó**, và có thể phải chấp nhận đây là **kênh thu hút**, không phải **game mồi để
qua cổng**. Hai vai trò đó khác nhau và đang bị gộp làm một.

---

## 6. "Đội ngũ tự dựng bản mẫu làm chuẩn" — có một cái bẫy ít ai thấy

Ý định này đúng về mặt dogfooding: phải tự làm được thì mới dạy được. Nhưng "**làm chuẩn cho
các studio khác học theo**" có một hệ quả ngược:

> Nếu Game9K vừa là **chủ sân** vừa có **game mẫu tốt nhất trên sân**, studio sẽ thấy mình
> đang cạnh tranh với chính người chấm điểm mình.

Repo đã có hai chỉ số nhạy với đúng chuyện này:

| Chỉ số | Ngưỡng | Tài liệu |
|---|---|---|
| `NPS creator` | ≥ 30 (giai đoạn Beta) | `PRD-game9k.md` |
| `RatingTrust` | ≥ 0,85 (cổng M4) | `yellowpaper-vi.md` §4.2 |

Nếu bản mẫu của Game9K chiếm top bảng xếp hạng, `NPS creator` sẽ đi xuống vì lý do **cảm
nhận**, không vì lý do kỹ thuật — và cảm nhận đó không sửa được bằng dữ liệu.

### Ba ràng buộc nên đặt trước, không phải sau

1. **Mã nguồn mở bản mẫu**, studio fork được — biến "đối thủ" thành "tài liệu tham chiếu".
2. **Bản mẫu không nhận ưu đãi**: không được ghim, không được đề xuất, không được miễn phí
   launch. Nếu nó giỏi thì nó tự lên.
3. **Công bố cả số liệu xấu của chính nó** — đây là thứ duy nhất chứng minh hệ thống không
   thiên vị.

---

## 7. Quyết định cần PO chốt

| Mã | Câu hỏi | Vì sao chặn |
|---|---|---|
| **Q20** | Hai việc phải đóng **trước** khi làm bất kỳ phần nào của kế hoạch: (a) **ADR-0011 câu #2** — portal có phải doanh nghiệp phát hành game? (b) **định nghĩa `d̄_act`** — §5 và tự phê bình #5 | Luật sư cho (a); PO + YP cho (b). Hiện `d̄_act` được dùng làm điều kiện cổng nhưng chưa có định nghĩa |
| **Q21** | Chấp nhận **bỏ tương tác giữa người chơi** (Nitro/ném vật cản) để giữ phân loại an toàn? | §3 |
| **Q22** | Đua vịt là **kênh thu hút** hay **game mồi qua cổng**? — hai vai trò, hai bộ chỉ số | §5 |
| **Q23** | Ba ràng buộc cho bản mẫu (§6) — chấp nhận thành điều kiện cứng? | §6 |

### Bổ sung cho danh sách câu hỏi luật sư

Hiện **7 câu** ở hai lĩnh vực (3 câu hình thức công bố trong `changelog/README.md` §6;
4 câu cấp phép quỹ trong `ADR-0025` §3.3). Kế hoạch này làm câu #2 của ADR-0011 **cấp thiết
hơn** và cần hỏi cụ thể hơn:

1. Portal tổng hợp game do **studio khác** phát hành có được coi là *"doanh nghiệp phát hành
   trò chơi điện tử trên mạng"* không?
2. Nếu có: phải xin giấy chứng nhận **một lần cho portal**, hay **từng game**?
3. Nghĩa vụ xác thực số điện thoại áp lên **portal** hay **studio**?
4. Việc **token hoá phiên bản** và giao dịch trên Solana có bị coi là *"mua bán vật phẩm ảo
   trong trò chơi"* theo NĐ 174/2026 không?

> Câu 4 là câu tôi **không** đưa ra kết luận, nhưng đọc báo cáo về NĐ 174/2026 thì thấy có
> quy định xử phạt liên quan đến mua bán vật phẩm ảo và quy đổi vật phẩm ra tiền. Tôi **chưa
> đọc nguyên văn điều khoản đó** — nên đây là **cờ đỏ cần luật sư đọc**, không phải kết luận.

---

## 8. Tự phê bình

1. **Tôi phải nói câu khó nghe ngay đầu, và đã nói.** Kế hoạch này được viết cẩn thận, sửa
   đúng ba điểm tôi nêu, và có những chỗ tôi đánh giá cao. Nhưng nền của nó là một giả định
   pháp lý sai — và nói "hay đấy, nhưng..." sẽ làm nhẹ điều quan trọng nhất.
2. **Tôi có thể đã đọc quá chặt định nghĩa G4.** Có thể cơ quan quản lý thực tế chấp nhận cách
   đọc rộng hơn. Nhưng tôi đọc nguyên văn và nó ghi *"không có sự tương tác … với hệ thống máy
   chủ"* — leaderboard có server **là** tương tác. Nếu sai, đó là việc của luật sư, không phải
   của tôi tự nới.
3. **Tôi không đọc được toàn văn NĐ 147/2024 và NĐ 174/2026.** Tôi dựa vào trích dẫn nguyên
   văn khoản 1 Điều 37 và các bài tổng hợp về Điều 56 + mức phạt. **Chưa đọc bản PDF gốc.**
   Mọi kết luận pháp lý ở đây phải được luật sư xác nhận.
4. **§3 (rủi ro phân loại cơ chế ném vật cản) là suy luận của tôi, không có nguồn.** Không có
   văn bản nào nói "ném vật cản = G1". Tôi nêu như một **rủi ro cần hỏi**, không phải kết luận.
5. **§5 dựa vào một chỉ số mà repo chưa định nghĩa.** Tôi đã đi tìm định nghĩa `d̄_act` trong
   YP để kiểm lập luận của mình — và **không tìm thấy**. `d̄_act` xuất hiện đúng một lần
   (`yellowpaper-vi.md` dòng 621) trong công thức cổng `M2`, và không có chỗ nào nói
   *"hoạt động"* nghĩa là gì: có tính thời gian xem quảng cáo không? có tính menu không?
   có trừ thời gian tab hidden không (REQ-M3-006 nói về *phút*, không nói về `d_act`)?

   > **Đây là lỗ hổng thật, độc lập với kế hoạch đua vịt:** cổng `M2` chặn việc mở bán token
   > bằng một ngưỡng `d̄_act ≥ 180 s` mà **định nghĩa của đại lượng đó chưa được viết ra**.
   > Hai bên có thể cùng đọc "180 giây hoạt động" và đo ra hai con số khác nhau — một bên
   > trượt, một bên đậu, và không ai sai về mặt chữ nghĩa.

   ⇒ Xếp vào **Q20** phải đóng cùng lúc: định nghĩa `d_act` **trước** khi tranh luận về đua vịt.
   Nếu định nghĩa được viết ra và quảng cáo **không** bị trừ, lập luận §5 yếu đi đáng kể.
6. **Tôi không có số liệu về hiệu quả của định dạng này.** Toàn bộ đánh giá về "mồi câu mạnh
   nhất" trong bản nháp là khẳng định của bạn, tôi không kiểm được và không xác nhận.
7. **Điều tôi vẫn giữ từ lần trước:** game mồi phải có **≥ 2 phiên bản thật**. Không có gì
   trong kế hoạch này thay đổi điều đó — và một game đua 30 giây chưa chứng minh được gì về
   version-gating.
