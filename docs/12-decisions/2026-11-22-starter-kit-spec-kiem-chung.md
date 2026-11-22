# Đặc tả Game9K Starter Kit: kiểm chứng và ba phát hiện

**Ngày:** 2026-11-22 · **Trạng thái:** 4/6 nội dung kỹ thuật **đúng và đáng giữ**; 1 lỗ hổng
pháp lý thật; 1 lỗi nhóm G; **toàn bộ dàn khung dẫn chiếu sai repo** · **Liên quan:** Q45–Q48

---

## 0. Trước hết: bản đặc tả này mô tả một repo **khác** với repo này

Câu mở đầu của bản đặc tả:

> *"toàn bộ đặc tả sản phẩm và kiến trúc chi tiết (**docs/PRD.md,
> docs/01-user-flows-and-ux.md, docs/05-c4-architecture-and-nfr.md, docs/WHITEPAPER.md**) đều
> nằm trong kho GitHub chưa truy cập được này"* — `github.com/khanhlegood1/GameFun`

Kiểm chứng:

| Đường dẫn được dẫn | Trong repo này |
|---|---|
| `docs/PRD.md` | ❌ không có (repo dùng `docs/01-requirements/PRD-game9k.md`) |
| `docs/01-user-flows-and-ux.md` | ❌ không có (`docs/02-ux/user-flows.md`) |
| `docs/05-c4-architecture-and-nfr.md` | ❌ không có (`docs/10-architecture/c4-model.md` + `docs/06-nfr/nfr-spec.md`) |
| `docs/WHITEPAPER.md` | ❌ không có (`docs/11-whitepaper/whitepaper-vi.md`) |
| `08-legal-brief-vn-licensing.md` | ❌ không có |
| `github.com/khanhlegood1/GameFun` | `404 Not Found` (user tồn tại, **127** repo công khai, repo này không) |

⇒ Bản đặc tả **không sai vì dẫn nhầm** — nó được viết cho một hồ sơ khác có tên Game9K. Nhưng
nó có nghĩa là: **mọi câu "đã xác nhận dùng X" trong bản đặc tả không nói về repo này**, và
ngược lại, repo này có nhiều thứ bản đặc tả tưởng là thiếu.

Đây là **lần thứ sáu** trong chuỗi lỗi dẫn chiếu. Lần này không phải trích một mã sai — mà là
**cả một hệ toạ độ sai**. `check_doc_refs.py` (Q40) sẽ bắt được đúng loại này.

---

## 1. ✅ Bốn nội dung kỹ thuật đúng và đáng giữ

### 1.1 Sandbox iframe — **đã có trong repo, và đúng hơn bản đặc tả**

Bản đặc tả nói: *"không được bật đồng thời `allow-scripts` và `allow-same-origin`"*, và với
origin mờ (`null`), phải kiểm `event.source === iframe.contentWindow` thay vì `event.origin`.

Repo đã có `REQ-M3-001`:

> *"Iframe sandbox: `allow-scripts` **không** `allow-same-origin` khi khác origin; CSP nghiêm;
> **postMessage protocol có nonce**."*

⇒ Khớp. Và điểm nonce trong repo **mạnh hơn** `event.source` mà bản đặc tả đề nghị: `event.source`
chứng minh *khung nào* gửi, nonce chứng minh *thông điệp đó là của phiên này* — chống replay.

**Giữ nguyên repo.** Bản đặc tả không thêm gì.

### 1.2 R2 + Custom Domain — điểm kỹ thuật **mới và đúng**

Bản đặc tả: *"signed URL của R2 (`r2.cloudflarestorage.com`) không phân giải được ở một số nhà
mạng (Telefonica Argentina, Reliance Jio) ⇒ phải tải qua Custom Domain hoặc Worker proxy"*.

Repo chỉ nói *"Object storage dùng Cloudflare R2"* (`nfr-spec.md` dòng 54) — **không** nói trình
duyệt lấy file bằng đường nào. Đây là một **khoảng trống thật**, và rủi ro là thật với đúng thị
trường mục tiêu (Đông Nam Á / Ấn Độ).

⇒ **Nên ghi thành yêu cầu**: mọi asset phục vụ trình duyệt đi qua **Custom Domain**, không bao
giờ qua signed URL gốc. Rẻ, và chặn được một lớp sự cố ở thị trường mục tiêu.

### 1.3 `cache-control: no-transform` — chi tiết đúng, dễ bỏ sót

Nếu build đã nén sẵn tài nguyên, Cloudflare nén lại có thể làm sai gói (đặc biệt với tài nguyên
đã nén như `.br`/`.gz`). Gắn `no-transform` cho đúng những tệp đó.

Với bundle game có hash bất biến (`REQ-M1-003`), một gói bị nén lại **không còn khớp hash** ⇒
kiểm định sai. Đây không phải chi tiết nhỏ.

### 1.4 Google H5 Games Ads — bản đặc tả **đúng**, và repo đang thiếu

Repo chỉ nói *"Ad revenue (interstitial/rewarded) | eCPM × impression, mediation"*
(`PRD-game9k.md` dòng 390) — **không** nói dùng SDK/API nào.

Bản đặc tả nêu `adConfig()` / `adBreak()`, và ba điều quan trọng:

| Điều | Vì sao quan trọng với Game9K |
|---|---|
| `adBreakDone()` **luôn** chạy, kể cả không có quảng cáo | Chặn treo màn hình chờ — đúng loại lỗi làm hỏng `d̄_act` |
| **Cấm** interstitial giữa lúc người chơi đang tương tác liên tục | Đụng trực tiếp Q22: ads xen giữa ván phải là **lúc nghỉ**, không phải giữa chặng |
| Tên miền phải được duyệt riêng cho **H5 Games Ads Beta** | Nếu chỉ có AdSense thường, `breakStatus=other` ở môi trường thật — **tức doanh thu bằng 0 mà không có lỗi rõ ràng** |
| Nếu nhúng trong **WebView của chính mình** ⇒ phải dùng AdMob | Đụng câu hỏi app di động, nếu có |

> Điểm thứ ba là loại lỗi tệ nhất: **im lặng**. Không có ngoại lệ, không có log rõ — chỉ là
> không có tiền. Cần thành mục kiểm tra trước khi launch.

---

## 2. 🔴 Lỗ hổng pháp lý thật: giới hạn giờ chơi cho người dưới 18 tuổi

Đây là phát hiện quan trọng nhất của cả bản đặc tả, và nó **không có trong repo**.

Bản đặc tả dẫn Điều 56 NĐ 147/2024: người chơi **dưới 18 tuổi** không quá **60 phút/ngày** với
một trò chơi, và không quá **180 phút/ngày** cho tất cả trò chơi của cùng doanh nghiệp. Và đề
nghị: *"logic đếm phiên nên nằm ở lớp vỏ cổng bên ngoài `<iframe>`"*.

Repo có gì về tuổi:

| Tài liệu | Nội dung |
|---|---|
| `nfr-spec.md` **`NFR-L-02`** | *"Người dùng **< 13 tuổi**: chặn đăng ký, không thu thập dữ liệu (COPPA-style)"* |
| — | **Không có gì** cho nhóm 13–17 |

⇒ Hiện repo chỉ xử lý ngưỡng **13**, và xử lý bằng **chặn**. NĐ 147/2024 yêu cầu một thứ khác:
**giới hạn thời gian** cho nhóm **13–17**, không phải chặn.

### 2.1 Vì sao điều này đụng cấu trúc, không chỉ thêm một NFR

| Điều kiện NĐ 147/2024 | Repo hiện tại |
|---|---|
| Đếm thời gian chơi theo **tổng mọi game của doanh nghiệp** | Mỗi game chạy iframe riêng, **không** biết game khác |
| Đếm theo **ngày** (00:00–24:00) | Không có khái niệm "ngày chơi" |
| Phải **biết tuổi** người chơi | `ADR-0004` guest-first: **không có** danh tính, không tuổi |
| Duy trì **06 tháng** sau khi ngừng chơi | Chưa có |

> **Guest-first không thể giới hạn giờ chơi**, vì không biết ai là ai và bao nhiêu tuổi. Hai yêu
> cầu này loại trừ nhau ở dạng hiện tại.

Và nếu làm đúng — đếm giờ theo người — thì cần **danh tính đã xác thực có tuổi**, tức là:
**xác thực số điện thoại + ngày sinh** ⇒ đúng thứ mà §2 của ghi chú `ADR-0011` vs YP §12.2 đang
treo (Q24).

⇒ Đây không phải "thêm một NFR". Đây là **cùng một quyết định** (có mở VN không) nhìn từ góc
khác. Ghi vào **Q45**.

---

## 3. ❌ Lỗi nhóm G: "chạy cục bộ, không gọi API" **không** thoát G4

Bảng của bản đặc tả xếp *"Tải về trình duyệt chạy hoàn toàn cục bộ, không gọi API"* vào **G4**,
kèm ghi chú *"câu hỏi miễn giấy xác nhận theo Điều 37 đang được xin tư vấn"*.

Nhưng chính bản đặc tả ở phần trên nói: *"gói game từ R2 nên chạy dưới origin tách biệt"* —
nghĩa là game **được tải từ máy chủ của doanh nghiệp**.

Định nghĩa G4 (Điều 37 NĐ 147/2024): *"được **tải về** qua mạng, **không có sự tương tác** giữa
người chơi với nhau và giữa người chơi với **hệ thống máy chủ** trò chơi"*.

Hai điểm làm chữ "không gọi API" không đủ:

1. **Tải gói từ R2 là tương tác với hệ thống máy chủ của doanh nghiệp** — cùng loại lập luận đã
   bác ở lượt trước với "leaderboard lưu Supabase".
2. **Ads là một cuộc gọi ra ngoài**, và doanh thu quảng cáo là doanh thu từ trò chơi. Một game
   có ads không phải "game chạy cục bộ".

⇒ Đừng ghi G4 cho bất kỳ biến thể nào của bản mẫu. **Bản mẫu là G2 ở mức thấp nhất.**

> Đây là **lần thứ hai** cùng một lỗi: lần trước là "leaderboard Supabase = G4", lần này là
> "không gọi API = G4". Cùng một nguyên nhân: **coi tải nội dung không phải là tương tác**.

---

## 4. ⚠️ Supabase: bản đặc tả đọc đúng giới hạn, nhưng repo đã chốt **không dùng**

Bản đặc tả dành một mục dài và **chính xác** cho giới hạn Supabase Realtime (bảng 4 gói, 5 lần
Presence/30 giây, payload, replay). Đó là loại nghiên cứu tốt.

Nhưng nó giả định Supabase **là** tầng dữ liệu của Game9K, trong khi `ADR-0015` đã kết luận:
*"dùng được nhưng **không cần**: đã có Postgres + NestJS + Prisma. Thêm = thêm một hệ auth song
song."*

Điều đáng giữ từ phần này, **bỏ Supabase ra**:

| Quy tắc | Áp vào stack thật |
|---|---|
| Một client/thực thể mỗi tab, dọn kênh khi thoát | Không áp dụng (không có WebSocket client) |
| **Broadcast cho vị trí/vận tốc thời gian thực** | Nếu làm multiplayer thật ⇒ cần kênh riêng, **không** dùng Postgres |
| Presence **5 lần/30 giây** là ngưỡng cứng | Đây là lý do kỹ thuật để **không** làm multiplayer thật ở P0 — khớp `PRD §2.2` |
| Postgres Changes 50–200 ms, hợp cho **bảng xếp hạng sau chặng** | ✅ đúng cho async leaderboard của repo |

⇒ Kết luận: phần Realtime **củng cố** quyết định đã có (async leaderboard, không multiplayer),
nhưng qua một sản phẩm repo không dùng.

---

## 5. Con số kích thước gói: **dùng được**, nhưng phải đọc đúng

Bản đặc tả: PixiJS ~472 KB min / **126 KB gzip** (Bundlephobia), Phaser ~1–1,2 MB min /
**274 KB gzip**, Phaser custom-build **122 KB min+gz**.

Đối chiếu repo: `NFR-P-11` — **Bundle SDK ≤ 12 KB gzip**. Đó là **SDK**, không phải **engine**.

> Đừng nhầm hai ngân sách: SDK bridge ≤ 12 KB, còn engine + asset là ngân sách khác. Bản đặc tả
> không nêu ngân sách engine; repo cũng không. **Đây là khoảng trống**: `NFR-P-12` chỉ nói
> *"file 10 MB"* cho hồ sơ, không nói tổng gói game.

⇒ **Q46:** ngân sách tổng gói game (engine + asset, gzip) là bao nhiêu? Không có số này thì
"tải tức thì" là khẩu hiệu.

---

## 6. Một chỗ bản đặc tả **hay hơn** repo

Bản đặc tả nêu rõ: TikTok in-app browser **không** hỗ trợ đầy đủ `playsinline` cho `<video>`, nên
*"giao diện khởi động nên dựng trực tiếp trên `<canvas>` thay vì `<video>`"*.

Với Game9K — nơi kênh phân phối chính dự kiến là **TikTok Live** (các lượt trước) — đây là chi
tiết có thể làm hỏng **toàn bộ** điểm vào. Repo không có gì về in-app browser.

⇒ Ghi thành yêu cầu tương thích, không phải ghi chú.

---

## 7. Quyết định cần PO

| Mã | Câu hỏi |
|---|---|
| **Q45** | Giới hạn giờ chơi 13–17 tuổi (NĐ 147/2024): chấp nhận rằng nó **buộc** phải có danh tính + tuổi, tức mâu thuẫn guest-first? Hay hoãn cùng Q24 (mở VN hay không)? |
| **Q46** | Ngân sách tổng gói game (gzip) — con số cụ thể? |
| **Q47** | R2 **chỉ** qua Custom Domain (không signed URL gốc) — thành yêu cầu cứng? |
| **Q48** | Bản mẫu: xác nhận là **G2 ở mức thấp nhất**, không bao giờ ghi G4? |

---

## 8. Tự phê bình

1. **Tôi không thể đọc bản đặc tả bằng `read_file`** (tên tệp có dấu tổ hợp); phải dùng `sed`.
   Không ảnh hưởng nội dung, nhưng đáng ghi.
2. **§0 là phát hiện lớn nhất và tôi có thể đã hiểu sai.** Có thể `GameFun` là tên cũ của repo
   này trước khi đổi thành `MetaPump`/Game9K, và các tệp `docs/PRD.md` là tên cũ. Tôi **không
   kiểm được** (repo 404). Nếu vậy, §0 nhẹ đi rất nhiều. Nhưng `docs/05-c4-architecture-and-nfr.md`
   gộp **hai** thứ mà repo này tách làm hai (`c4-model` + `nfr-spec`) — đó là dấu hiệu cấu trúc
   khác, không chỉ tên khác.
3. **§2 (giờ chơi) tôi chỉ đối chiếu `NFR-L-02`, chưa đọc hết Điều 56 NĐ 147/2024.** Tôi tin bản
   đặc tả ở điểm này vì nó trích số cụ thể (60/180 phút) và khớp cấu trúc luật, nhưng **chưa tự
   đọc nguyên văn**. Phải kiểm trước khi đưa vào hồ sơ pháp lý.
4. **§5: tôi không kiểm lại Bundlephobia.** Các con số PixiJS/Phaser là của bản đặc tả, không
   phải của tôi.
5. **Tôi không nêu** phần lớn nội dung về Google Ads Policy §5 — chỉ nêu ba điều đụng Game9K.
   Phần còn lại đúng nhưng không hành động được.
6. **Bản đặc tả này tốt hơn hẳn sáu bản nháp trước** về mặt kỹ thuật: nó trích nguồn, nêu giới
   hạn, và **nói rõ chỗ chưa biết**. Vấn đề của nó không phải chất lượng nghiên cứu mà là **hệ
   toạ độ**.
