# ProximaX: ví, đa chữ ký, lưu trữ — đối chiếu với quyết định đã chốt của Game9K

**Ngày:** 2026-11-22 · **Trạng thái:** phần kết luận **đúng hướng**, nhưng bác bỏ một tiền đề
không có trong repo; ba chỗ dữ liệu thật sửa lại bản nháp; một lỗ hổng thật được phát hiện
· **Liên quan:** Q41–Q44

---

## 0. Trước hết: **ProximaX không xuất hiện ở bất kỳ đâu trong repo**

```
grep -rniE "proximax|sirius|xpx" docs/   →  không có kết quả
grep -rniE "ipfs|arweave|filecoin|greenfield" docs/   →  không có kết quả
```

Nghĩa là tài liệu này đang đánh giá một phương án **chưa từng được xem xét**. Điều đó không làm
nó vô dụng — nhưng nó đổi câu hỏi: không phải *"có nên dùng ProximaX không"* (câu trả lời là
không, và không cần phân tích dài), mà là ***"ba chỗ nào trong Game9K đang thiếu mà tài liệu này
tình cờ chạm đúng"***.

Ba chỗ đó ở §2, §3, §5. Còn §4 và §6 là chỗ tài liệu **đụng quyết định đã chốt** — và phải nói
rõ.

> **Tôi cần biết:** ProximaX vào đây từ đâu? Nếu là từ một dự án khác, phần lớn tài liệu này áp
> cho dự án đó, không cho Game9K. Nếu Game9K đang thật sự cân nhắc nó, thì cần nói rõ *để làm gì*
> — vì repo đã chốt Solana + R2, và đổi thì phải mở ADR.

---

## 1. "GitHub gần như đóng băng" — **đúng với ví và lưu trữ, sai với SDK**

Bạn viết: *"Các kho lưu trữ quan trọng… có tần suất cập nhật rất thấp hoặc đã ngừng phát triển
tính năng mới từ lâu."* Tôi kiểm qua GitHub API, org `proximax-storage` (**98 repo công khai**):

| Nhóm | Repo | Push gần nhất | ⭐ |
|---|---|---|---|
| **Chain SDK** | `cpp-xpx-chain` | **2026-03-18** | 1 |
| | `tsjs-xpx-chain-sdk` | **2025-08-13** | 5 |
| | `go-xpx-chain-sdk` | **2025-02-28** | 4 |
| | `java-xpx-chain-sdk` | 2022-03-29 | 7 |
| **Ví** | `xpx-chain-mobile-wallet` | 2023-01-24 | 3 |
| | `xpx-chain-web-wallet` | 2022-11-10 | 4 |
| **DFMS (lưu trữ)** | `go-xpx-dfms-drive` | **2021-07-26** | **0** |
| | `go-xpx-dfms-api` | 2021-07-26 | 3 |
| | `sirius-stream-client-mobile-sdk` | 2020-03-03 | 0 |

**Sửa lại:**

- **SDK chain vẫn có commit** — `cpp-xpx-chain` push **03/2026**, `tsjs` **08/2025**. Câu "gần như
  đóng băng" **sai** ở tầng này.
- **Ví và DFMS thì đúng** — ví đứng từ 2022–2023, **DFMS từ 07/2021**.
- Và con số đáng chú ý nhất không phải ngày push mà là **sao**: DFMS `go-xpx-dfms-drive` có **0
  sao**, `sirius-stream-client-mobile-sdk` **0 sao**, `proximax-nem-txn-monitor` **0 sao**. Với
  98 repo công khai và SDK chính có **1–5 sao**, đây mới là dấu hiệu adoption — và nó tệ hơn cả
  "đóng băng".

> Kết luận về lưu trữ (§4) vẫn đúng. Nhưng nó đúng **mạnh hơn** bản nháp nghĩ: không phải vì
> "không ai commit" mà vì **gần như không ai dùng**.

---

## 2. ✅ Chỗ có giá trị thật: **ví** — và ADR-0003 **không** mâu thuẫn

Đây là phần tôi đánh giá cao nhất, và nó chạm đúng một khoảng trống.

Repo đã có:

| Yêu cầu | Nội dung |
|---|---|
| `REQ-M9-001` | *"Embedded wallet (không custody key): tạo/import, **social recovery tuỳ chọn**"* |
| `ADR-0003` | Server **không** giữ private key, **không** ký giao dịch di chuyển tiền |
| `user-flows.md` dòng 187 | *"client-side keygen, không gửi key lên server"* |

**Nhưng không có chỗ nào nói `passkey` / WebAuthn.** Đó là khoảng trống thật, và tài liệu này
chỉ ra đúng.

### 2.1 Điểm quan trọng: passkey **không** phải custody

Cần nói rõ, vì rất dễ hiểu nhầm: **WebAuthn/passkey giữ khoá trong secure enclave của thiết bị**,
không phải trên server. Người dùng mở bằng FaceID/TouchID nhưng khoá **không** rời thiết bị.

⇒ Passkey **tương thích** với ADR-0003 và với `REQ-M9-001`. Đây là nâng cấp hợp lệ, không phải
phá quyết định.

### 2.2 🔴 Nhưng "social recovery qua Google/Apple/email" thì **có thể** đụng ADR-0003

Đây là chỗ tài liệu viết gọn và bỏ qua rủi ro lớn nhất.

> Nếu Game9K giữ **một phần khoá khôi phục** (share), hoặc giữ khả năng ký thay để "khôi phục
> tài khoản qua email", thì **đó là custody** — dù gọi là gì.

`ADR-0003` ghi lý do rất rõ: *"Custody ⇒ nghĩa vụ pháp lý hoàn toàn khác (money transmitter),
yêu cầu giấy phép"* và *"một vụ lộ key server = mất toàn bộ tiền người dùng"*.

⇒ Social recovery chỉ hợp lệ nếu:
1. Share khôi phục nằm trong **thiết bị thứ hai hoặc guardian bên ngoài** (không phải server
   Game9K), **hoặc**
2. Nếu server giữ share, thì share đó **một mình không đủ** để ký (ngưỡng ≥ 2, và server chỉ là
   1 trong N) — và điều này phải ghi thành điều kiện kiểm được.

**Không có vế này, "social recovery" là custody trá hình** — đúng loại lỗi đã gặp ở `9K Labs`.

---

## 3. ⚠️ "Ai trả SOL" — repo **đã trả lời**, nhưng câu trả lời còn hẹp hơn tôi tưởng

Phần "Gas Abstraction" của tài liệu viết cho EVM (paymaster, trả gas bằng USDC). Game9K ở
**Solana**, và Solana **không có** paymaster trả phí bằng token khác.

Tôi đã viết ở bản nháp đầu rằng repo *"chưa trả lời"* — **sai**. Grep lại thì repo trả lời ở
**ba** chỗ:

| Tài liệu | Nguyên văn |
|---|---|
| `PRD-game9k.md` **`REQ-M9-003`** | *"Player reward claim: batching, **sponsored fee (fee payer = protocol) cho lần claim đầu**"* |
| `api-conventions.md` dòng 89–90 | *"unsigned_tx_base64 | (server là **fee payer tuỳ chọn**, không ký)"* |
| `security.md` dòng 30 | *"fee payer trả phí ⇒ spam tốn tiền"* — dùng fee payer như **biện pháp chống DoS** |

> **Đây là lỗi của tôi, và nó cùng loại với lỗi tôi vừa phê bình ở bốn lượt trước:** tôi nói
> "repo không trả lời" mà chưa grep hết. Đường (a) tôi đề xuất ở dưới **đã là** thiết kế hiện tại.

### 3.1 Nhưng có một khoảng hẹp thật, và nó nằm đúng chỗ quan trọng

`REQ-M9-003` chỉ hứa tài trợ phí cho **"lần claim đầu"** — tức cho người chơi **nhận** thưởng.
Nó **không** nói gì về người chơi **mua bond** lần đầu.

| Bước | Ai trả phí | Đã quy định? |
|---|---|---|
| Claim reward lần đầu | protocol (fee payer) | ✅ `REQ-M9-003` |
| **Mua bond lần đầu** | **người dùng** | ❌ **không có** |
| Bán, chuyển token | người dùng | ❌ không có |

Người chơi đạt Tier 2 sau nhiều giờ chơi, muốn **mua bond** — đó là bước **tạo doanh thu** — và
họ cần SOL trong ví trước khi làm được. Không có quy định nào tài trợ phí cho bước này.

⇒ Câu hỏi đúng không phải *"ai trả SOL"* mà là ***"có tài trợ phí cho giao dịch `buy` đầu tiên
không, và nếu có thì giới hạn thế nào?"*** **(Q41, sửa lại)**

### 3.2 Ba đường, cả ba cần PO chọn

| Đường | Cơ chế | Đánh đổi |
|---|---|---|
| (a) **Mở rộng fee payer sang `buy` đầu** | Như `REQ-M9-003` nhưng cho lần mua đầu | Tốn SOL thật; phải chống lạm dụng (xem dưới) |
| (b) **Mua SOL bằng thẻ/VND** | On-ramp bên thứ ba | Phí cao; đụng quy định thanh toán |
| (c) **Phát SOL từ reward** | Thay một phần reward bằng SOL | Phải có nguồn SOL; đụng dòng doanh thu #5 |

**Cái bẫy của (a), và nó đáng chú ý:** `security.md` dùng fee payer để **chống DoS** — *"spam
tốn tiền"*. Nếu mở fee payer cho `buy`, thì kẻ tấn công **spam `buy` cũng tốn tiền của protocol**
thay vì của hắn. Mở rộng tài trợ phí **làm yếu** một biện pháp chống DoS đang có.

⇒ Nếu chọn (a), phải kèm giới hạn cứng: một lần mỗi wallet, có ngưỡng Tier, có budget trần.

<details>
<summary>Cách tôi đã viết sai ở bản nháp đầu (giữ lại để đối chiếu)</summary>

> *"Lỗ hổng thật: ai trả SOL cho người chơi chưa từng dùng crypto? … repo chưa trả lời."*

Sai. Repo trả lời ở `REQ-M9-003` + `api-conventions.md` + `security.md`. Lỗi này cùng loại với
lỗi tôi đang phê bình: khẳng định "không có" mà chưa grep hết.
</details>

### 3.3 Vì sao chỗ hẹp này quan trọng

| Bước trong funnel | Cần gì | Quy định hiện có |
|---|---|---|
| Chơi thử | Không gì (`ADR-0004`) | ✅ rõ |
| Claim reward lần đầu | SOL cho phí | ✅ `REQ-M9-003` tài trợ |
| **Mua bond lần đầu** | **SOL cho phí** | ❌ không có |

> Mọi thứ trước đó **miễn phí**, và bước đầu tiên **cần tiền** là bước **tạo ra doanh thu**.
> Đó là chỗ hẹp tệ nhất để có một khoảng trống.

---

## 4. Đa chữ ký: repo đã ở chuẩn hiện đại, không cần gì thêm

Tài liệu kết luận Safe/Squads "linh hoạt hơn nhiều" so với multisig cấp giao thức.

Đối chiếu: Game9K **đã dùng Squads 4/7 + 48h timelock** cho việc nâng cấp program (quyết định
T1, PR #133). Đó chính là mô hình hiện đại mà tài liệu khuyến nghị.

⇒ Không có việc gì để làm ở mục này. Ghi lại để lần sau không ai phân tích lại.

---

## 5. Lưu trữ: kết luận đúng, nhưng **tôi đã kiểm và nó KHÔNG đụng NFR** — và đó là điều đáng nói

Bạn khuyến nghị Arweave cho asset tĩnh, BNB Greenfield cho state/save/UGC.

Repo đã chốt: **Cloudflare R2** (`nfr-spec.md` dòng 54), với ghi chú *"không self-host MinIO:
MinIO là AGPL-3.0 và đã bị archive (2026-04)"*.

### 5.1 Chỗ tôi **tự bác bỏ** một phản đối

Phản đối dễ nghĩ nhất: *"Arweave lưu vĩnh viễn, nhưng `NFR-L-09` buộc xoá cứng sau 90 ngày."*

Tôi đã đọc `NFR-L-09`. Nó nói:

> *"Tài liệu hết hạn / thu hồi | Nội dung không phục vụ nữa ngay; xoá cứng sau 90 ngày"*

Đây là **tài liệu pháp lý** (cùng nhóm `NFR-L-07/08` nói về email người xem), **không phải
bundle game**. ⇒ **Phản đối đó sai.** Tôi ghi ra đây thay vì dùng nó để làm lập luận mạnh hơn
thực tế.

### 5.2 Nhưng có một lý do **thật** để không dùng Arweave cho bundle

`erd.md` dòng 537: *"Blob (bundle, ảnh) | Object storage + CDN | **theo lifecycle**"*.

Bundle có **vòng đời**, không phải vĩnh viễn. Lý do: version chết thì bundle không cần phục vụ
nữa, và `REQ-M1-003` đã lưu **hash SHA-256** của bundle trong Postgres để bảo đảm tính toàn vẹn
— tức **bằng chứng** về bundle nằm ở nơi khác, không cần bundle tồn tại mãi.

> Trả tiền một lần để giữ **vĩnh viễn** một file mà mình **có kế hoạch xoá** là trả tiền cho
> một thuộc tính mình không dùng.

Và ngược lại: `REQ-M1-003` nghĩa là **integrity đã được giải** — nên lập luận "cần Arweave để
không mất link" yếu hơn vẻ ngoài của nó.

### 5.3 🔴 Chỗ **thật sự** phải chặn: BNB Greenfield cho "player data / file save / UGC"

Đây là khuyến nghị duy nhất trong tài liệu mà tôi cho là **nguy hiểm**, và cần nói mạnh.

**Lý do 1 — phá bất biến kiến trúc.** `c4-model.md` dòng 175:

> *"Postgres là sự thật về tiền; Solana là sự thật về token."*

Đưa state/save/UGC lên một chain khác tạo ra **nguồn sự thật thứ ba** — và không có ADR nào cho
điều đó.

**Lý do 2 — PII lên chain là không xoá được.** `NFR-L-08`: email người xem *"xoá theo yêu cầu
trong 30 ngày"*. `NFR-S-07`: *"Không lưu IP thô; hash + retention 90 ngày"*.

> Dữ liệu trên chain **không xoá được**. Nếu bất kỳ trường nào trong save/UGC chứa PII — tên
> người chơi, email, chat — thì nghĩa vụ xoá **không thực hiện được**, vĩnh viễn.

**Lý do 3 — chậm và đắt hơn Postgres** cho đúng loại truy vấn mà save game cần (đọc/ghi nhỏ,
nhiều, theo user).

⇒ Nếu cần "save chống mất", đường đúng là **versioning trên R2 + audit log Postgres**, không
phải chain khác.

---

## 6. ⚠️ Con số "giảm 95%+ tỷ lệ chuyển đổi" — không dùng được

Bạn viết: *"bắt họ phải mua token XPX để làm phí gas sẽ làm giảm **95%+** tỷ lệ chuyển đổi."*

Không có nguồn. Đây đúng loại số mà `ADR-0023` cấm dùng trong tài liệu công bố. Định hướng
("bắt mua token lạ làm giảm chuyển đổi") là hợp lý và **không cần** con số để đứng vững — nên
bỏ số đi, giữ lập luận.

Tương tự: *"ProximaX bắt buộc phải có XPX trong ví mới giao dịch được"* — nghe hợp lý với kiến
trúc NEM/Catapult (phí trả bằng token native), nhưng tôi **không kiểm được** từ repo của họ.

---

## 7. Quyết định cần PO

| Mã | Câu hỏi |
|---|---|
| **Q41** | Có **mở rộng `REQ-M9-003`** để tài trợ phí cho giao dịch **`buy` đầu tiên** không? Nếu có, kèm giới hạn cứng (1 lần/wallet, ngưỡng Tier, budget trần) — vì mở rộng này **làm yếu** biện pháp chống DoS hiện có |
| **Q42** | Passkey/WebAuthn: thêm vào `REQ-M9-001`? (tương thích `ADR-0003`, không phải custody) |
| **Q43** | Social recovery: **share khôi phục nằm ở đâu**, và server có giữ không? Nếu server giữ ⇒ phải là ngưỡng ≥2/N, nếu không là custody |
| **Q44** | Xác nhận: **không** đưa state/save/UGC lên chain (giữ Postgres + R2 versioning)? |

---

## 8. Tự phê bình

1. **Tôi không biết ProximaX vào đây từ đâu**, và đó là câu hỏi quan trọng nhất. Nếu từ dự án
   khác thì 80% tài liệu này áp cho dự án đó. Tôi đã hỏi ở §0 thay vì giả định.
2. **Tôi tự bác bỏ một phản đối có lợi cho mình.** §5.1: `NFR-L-09` là về tài liệu pháp lý, không
   phải bundle — dùng nó để chống Arweave sẽ là lỗi cùng loại với các lỗi dẫn chiếu ở bốn lượt
   trước. Tôi đã kiểm và ghi ra.
3. **§1 sửa lại bản nháp theo cả hai chiều.** "Đóng băng" **sai** với SDK chain (push 2025–2026),
   **đúng** với ví và DFMS (2021–2023). Việc sửa này làm lập luận của bạn *yếu* ở một chỗ — nên
   càng phải ghi.
4. **Tôi không kiểm được nội dung repo** (chỉ ngày push và sao). Ngày push không nói được là
   "phát triển tính năng mới" hay "sửa typo". Muốn biết phải đọc commit — tôi chưa đọc.
5. **`NFR-S-07` tôi chỉ trích theo tên, chưa kiểm nội dung đầy đủ.** Dùng nó làm lý do chặn PII
   lên chain là suy luận, không phải kết luận pháp lý.
6. **§3: tôi tự mắc đúng lỗi tôi đang phê bình.** Bản nháp đầu của tệp này viết *"repo chưa trả
   lời"* về ai trả SOL — trong khi `REQ-M9-003` đã trả lời. Tôi chỉ phát hiện khi grep lại lần
   hai. Đây là lần thứ **năm** trong chuỗi, và là lần đầu **do tôi** gây ra chứ không phải bản
   nháp. Đó là lý do `check_doc_refs.py` (Q40) giờ là việc khẩn, không phải việc nên làm.
