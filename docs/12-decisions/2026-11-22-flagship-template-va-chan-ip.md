# Flagship template: "chặn IP để chưa cần giấy phép" là pattern đã bị cảnh báo đích danh

**Ngày:** 2026-11-22 · **Trạng thái:** 🔴 một nguyên tắc phải bỏ; hai nguyên tắc nhận kèm điều kiện
· **Liên quan:** Q28–Q31

> **Kết luận:** nguyên tắc 2 và 3 có giá trị thật. Nguyên tắc 1 có **một nửa đúng** (tách thương
> hiệu, open-source) và **một nửa phải bỏ** (chặn IP để miễn thủ tục). Và có một cơ chế trong
> nguyên tắc 2 mà bạn chưa thấy: **"reskin 48 giờ" là đường vòng qua chính cổng của bạn.**

---

## 1. 🔴 "Chặn IP Việt Nam… để chưa cần vướng thủ tục cấp phép" — phải bỏ

Câu gốc:

> *"Giữ nguyên kỷ luật chặn địa lý ở giai đoạn thử nghiệm: … hãy áp dụng chặt chẽ cơ chế chặn
> IP Việt Nam như phương án dự phòng Pre-Seed **để thoải mái thử nghiệm luồng người dùng mà
> chưa cần vướng thủ tục cấp phép nội địa**."*

### 1.1 Lập trường của cơ quan quản lý — nguyên văn

Cục Phát thanh, Truyền hình và Thông tin điện tử (Bộ TT&TT), ông Lê Quang Tự Do:

> *"Chính phủ Việt Nam **kiên quyết không chấp nhận game phát hành xuyên biên giới, thu tiền
> tại Việt Nam mà không được cấp phép**."*
>
> *"Tất cả game xuyên biên giới muốn hoạt động được tại Việt Nam thì **phải hợp tác với một
> doanh nghiệp Việt Nam** để làm các thủ tục cấp phép theo quy định."*
>
> *"Chúng tôi cần sự hợp tác **thực sự**, chứ không phải sự hợp tác theo dạng **bình phong,
> vỏ bọc**."*

Và tiêu đề một thông báo chính thức của Bộ: **"Cảnh báo các DN game nước ngoài
**núp bóng công ty trong nước** phát hành game không phép tại Việt Nam."**

### 1.2 Vì sao kế hoạch của bạn rơi đúng vào mẫu bị cảnh báo

Ghép ba mảnh trong bản nháp:

| Mảnh | Nội dung |
|---|---|
| Pháp nhân | `9K Holdings, Inc.` (Mỹ) sở hữu công ty mẹ |
| Sản phẩm | Công ty Việt làm game, phát hành dưới **thương hiệu khác** |
| Động cơ ghi ra giấy | *"để thoải mái thử nghiệm… **chưa cần** vướng thủ tục cấp phép nội địa"* |

Đó chính xác là cấu trúc *"núp bóng"* — và điều làm nó nặng hơn: **động cơ được ghi thành
văn**. Một hồ sơ nêu rõ "chúng tôi chặn IP để khỏi phải xin phép" tự nó là bằng chứng về ý
định, không chỉ về hành vi.

### 1.3 Chặn IP không tạo ra miễn trừ — và bản nháp tự phá cơ chế đó

Hai điều làm lập luận sụp hoàn toàn:

**(a) Chặn IP chặn cửa trước, không chặn sản phẩm.** Cùng bản nháp nói:

> *"Hãy công khai mã nguồn của tựa game đua này trên GitHub dưới dạng **Game9K Starter Kit**"*

Mã nguồn công khai + build tĩnh ⇒ **bất kỳ ai ở Việt Nam fork và tự deploy**. Chặn IP
`game9k.com` không ngăn được game tồn tại; nó chỉ ngăn Game9K **nhìn thấy** ai đang chơi.

> **Nghịch lý:** open-source làm tình trạng tuân thủ **tệ hơn**, không tốt hơn — vì game vẫn
> đến tay người chơi VN nhưng **không còn log, không còn KYC, không còn khả năng chặn**. Bạn
> mất quyền kiểm soát mà không được miễn nghĩa vụ nào.

**(b) Địa chỉ IP không phải quốc tịch.** Người Việt dùng VPN, người nước ngoài ở VN. Nếu căn
cứ miễn trừ là "không có người chơi VN", thì chặn IP **không chứng minh được** điều đó.

### 1.4 Điều đúng trong nguyên tắc 1

Tách **thương hiệu** và **open-source** là đúng — nhưng vì lý do khác: nó giúp studio học
theo và giúp tránh xung đột lợi ích (xem §4). Nó **không** tạo ra tư cách pháp lý mới.

> Một thương hiệu khác không phải một pháp nhân khác. Nếu `9K Labs` là cùng công ty, cùng
> người, cùng IP thì cơ quan quản lý nhìn thấy một chủ thể — và gọi đó là vỏ bọc.

---

## 2. 🔴 "Game9K là cổng trung gian, không trực tiếp sản xuất game" — **chưa tồn tại trong repo**

Bản nháp mở đầu:

> *"Trong hồ sơ định vị nền tảng, Game9K **xác định rõ** mô hình chỉ làm cổng tổng hợp và
> không trực tiếp sản xuất game."*

`grep -rniE "trung gian|không tự sản xuất|aggregat"` trên `docs/` → **không có kết quả**.

Định vị mà kế hoạch muốn bảo vệ **chưa được viết ra ở đâu cả**. Hiện repo chỉ có:
`competitive-reference.md` nói về *curation* (biên tập nội dung), và `REQ-M2-005/006` nói về
collections và slot release — đó là **chọn lọc nội dung**, không phải **tư cách pháp lý**.

⇒ **Q28.** Trước khi bàn "giữ vị thế trung gian", phải viết định vị đó thành văn bản có người
chịu trách nhiệm. Nếu không, không có gì để giữ.

---

## 3. 🔴 "Reskin 48 giờ" là đường vòng qua chính cổng của bạn

Đây là phát hiện quan trọng nhất về mặt kỹ thuật, và bản nháp trình bày nó như **điểm mạnh**.

Kiến trúc đề xuất: *"phần lõi đường đua (vật lý, tính điểm, nút tăng tốc, bảng xếp hạng) cố
định, còn toàn bộ hình ảnh… đọc từ một tệp cấu hình JSON riêng."*

Hệ quả:

| Studio làm gì | Cổng đo được gì |
|---|---|
| Đổi `duck.json` → `horse.json`, bump `v1.0 → v2.0` | `Δ_k` ≈ **0** — mã không đổi |
| Bán như "phiên bản mới" cho nhà đầu tư bond | `terms_hash` đổi, `Δ_k` = 0 |
| Giữ nguyên toàn bộ logic, chỉ đổi ảnh | BuildDiff **không thấy gì** |

`terms_hash` băm **bảng điều kiện** (YP §5.x), không băm nội dung asset. Và `Δ_k` đo **thay
đổi mã**, không đo thay đổi nội dung.

> **Đây chính là kịch bản mà KVU sinh ra để chặn** — "phiên bản mới" phải là *cải thiện thật*.
> Nhưng với kiến trúc reskin, một studio đổi ảnh và gọi đó là phiên bản mới, **và cổng không
> phát hiện được** vì cổng chỉ đo mã.

Kế hoạch gọi đây là "48 giờ" như một ưu điểm. Nó là ưu điểm cho việc **học theo** — và là
**lỗ hổng** cho việc **qua cổng**.

### Cách sửa — và nó làm ý tưởng tốt hơn, không tệ đi

1. **Asset có hash riêng, và `Δ_k` phải tính cả asset.** Một bảng reskin không được bump
   minor version, chỉ được bump **patch**.
2. **Reskin là `HOTFIX`, không phải `CANDIDATE`** — dùng phân loại đã có trong YP §2.3.
3. **Định nghĩa "trần reskin"**: một game có > N phiên bản liên tiếp mà `Δ_k(code)` ≈ 0 thì
   bị đánh dấu để người duyệt xem. Con số N là config, không hard-code.

---

## 4. ✅ Nguyên tắc 3 — điểm hay nhất, và nó nhất quán với những gì tôi đã nói

> *"Bạn **không nên** tự mở bán token trên Solana để tránh xung đột lợi ích giữa người cầm
> cân nảy mực và người gọi vốn."*

Đây là kết luận đúng, và nó mạnh hơn phiên bản tôi nêu ở lượt trước. Tôi chỉ đề xuất ba ràng
buộc về **cảm nhận** (mở mã nguồn, không ưu đãi, công bố số liệu xấu). Bạn đi xa hơn: **không
bán token trên chính bản mẫu**. Đó là ràng buộc về **cấu trúc**, mạnh hơn nhiều.

Nhưng còn hai điều phải kèm:

**(a) "Bảng minh chứng doanh thu" với n=1 không phải minh chứng.** Công bố doanh thu ads trên
1.000 lượt chơi từ **một** chiến dịch KOL là công bố **một quan sát**, không phải một benchmark.
Lưu lượng từ KOL có đặc tính riêng (đến theo đợt, phần lớn là người xem chứ không phải người
chơi). Phải ghi rõ `n=1`, kèm điều kiện đo, nếu không nó trở thành con số bị trích dẫn sai
ngữ cảnh — đúng lỗi mà `ADR-0023` đang chống.

**(b) Nó đụng Q22.** Bản nháp đặt quảng cáo xen giữa các ván **45 giây**. Ở lượt trước tôi đã
nêu: càng tối ưu ads, `d̄_act` càng thấp, và `d̄_act ≥ 180 s` là điều kiện cổng `M2`. Ván 45
giây nghĩa là người chơi cần **4+ ván liên tiếp** mới chạm ngưỡng, chưa trừ thời gian xem ads.

> Bản mẫu được thiết kế để **chứng minh doanh thu** sẽ khó **qua cổng** hơn bản mẫu được
> thiết kế để **chứng minh chất lượng**. Nếu dùng một bản cho cả hai, một trong hai mục tiêu
> sẽ thua — và hiện chưa ai quyết mục tiêu nào thắng.

---

## 5. ⚠️ Supabase lần thứ ba — và lần này có xung đột với chính tôi

Bản nháp dùng Supabase cho **ba** việc: telemetry, leaderboard, và **Realtime** cho Streamer
Mode.

`ADR-0015` dòng 142: *"Supabase — Dùng được nhưng **không cần**: đã có Postgres + NestJS +
Prisma. Thêm = thêm một hệ auth song song."*

Nghiêm trọng hơn: **Supabase Realtime là WebSocket**. Ở lượt trước tôi đã khen ý *"tránh
WebSocket, dùng polling"* là đúng. Bản nháp này quay lại WebSocket, và gọi nó là "gọn nhẹ".

> **Không thể vừa khen "tránh WebSocket" vừa chấp nhận "Realtime".** Phải chọn. Nếu Streamer
> Mode cần độ trễ < 1s thì WebSocket có lý; nếu chỉ cần "người xem thấy mình trong vòng vài
> giây" thì polling 1–2s đủ và rẻ hơn nhiều.

**Đề nghị:** đo trước. Dựng polling trước (rẻ, khớp ADR-0012), chỉ chuyển sang Realtime nếu
số đo cho thấy độ trễ polling không đủ. Đây đúng nguyên tắc *"thứ có thể đổi về sau ⇒ config"*.

---

## 6. Điểm kỹ thuật nhỏ nhưng đáng sửa

| Trong bản nháp | Đối chiếu repo |
|---|---|
| "nén tổng dung lượng **dưới 5 MB**" | `NFR-P-12` đã cho **file 10 MB** với p95 < 1,2 s trên 4G. 5 MB là **chặt hơn** NFR hiện có — tốt, nhưng phải ghi là *đề xuất mới*, không phải "đúng chuẩn" |
| "quét mã băm bất biến" | Repo có `terms_hash` (băm **điều kiện**, không băm build) và FastCDC 4 KiB chunking (§2.3 BuildDiff). Dùng đúng tên, đừng gộp hai thứ |
| "tỷ lệ quay lại ngày hôm sau" | Cổng đo `D_7` (**7 ngày**), không phải D1. Thu D1 như tín hiệu sớm thì tốt, nhưng **không thay** `D_7` |

---

## 7. Quyết định cần PO

| Mã | Câu hỏi |
|---|---|
| **Q28** | Viết định vị "cổng trung gian, không tự sản xuất" thành văn bản có owner — hiện **không tồn tại** trong repo |
| **Q29** | **Nhận hay bỏ** việc chặn IP? Nếu nhận: phải ghi rõ lý do là **giảm rủi ro tiếp xúc**, **không** phải "để miễn thủ tục" — và đi kèm quyết định open-source có tạo ra lỗ |
| **Q30** | Asset hash + "trần reskin": chặn reskin-trá-hình-thành-phiên-bản-mới ở tầng cổng? |
| **Q31** | Streamer Mode: polling trước (khớp ADR-0012) hay Realtime (cần đo để biện minh)? |

---

## 8. Tự phê bình

1. **Tôi đã bỏ sót phần pháp lý này suốt nhiều lượt.** `05/2025/NQ-CP` nằm trong repo từ trước;
   trích dẫn của Cục PTTH&TTĐT là công khai từ 2019. Đó là lỗi của tôi.
2. **§1.3(a) là lập luận của tôi, không phải kết luận pháp lý.** "Open-source phá geo-block" là
   suy luận kỹ thuật — đúng về mặt kỹ thuật, nhưng hệ quả pháp lý phải để luật sư nói.
3. **Tôi không biết `9K Holdings, Inc.` có thật hay chưa.** Không có trong repo. Nếu chỉ là tên
   dự kiến, §1.2 nhẹ đi.
4. **§3 có thể sai nếu `Δ_k` thực ra đã bao gồm asset.** Tôi đọc §2.3 BuildDiff là đo **thay
   đổi mã**. Nếu asset đã tính, lỗ hổng reskin không tồn tại. Cần đọc lại trước khi dùng §3.
5. **§5 — tôi đang tự mâu thuẫn với chính mình** ở lượt trước (khen tránh WebSocket). Tôi nêu
   ra thay vì lặng lẽ chọn một bên.
6. **Điểm tốt nhất của bản nháp (§4) không phải của tôi.** Tôi chỉ đề xuất ràng buộc cảm nhận;
   bạn đề xuất ràng buộc cấu trúc (không bán token trên bản mẫu). Cái đó mạnh hơn.
