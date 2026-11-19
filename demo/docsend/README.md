# Demo · Hồ sơ dự án có kiểm soát truy cập (kiểu DocSend)

> Chạy thật, không phải mock. Upload PDF thật → duyệt → tạo link → watermark động → thu hồi → truy vết.
> Nhưng đây **là demo**, không phải sản phẩm. Danh sách những gì cố tình làm thiếu ở §6.

```bash
node demo/docsend/server.mjs            # http://localhost:8787
DEMO_FRESH=1 node demo/docsend/server.mjs   # xoá DB, seed lại, in link mẫu
node --test "demo/docsend/test/*.test.mjs"  # 51 test
```

Cần Node ≥ 22.5 (`node:sqlite`). **Không cần `npm install`** để chạy server. Chỉ test DOM (`ui-dom.test.mjs`) cần `jsdom`.

---

## 1. Vì sao có phần này

Chủ dự án muốn phần **upload tài liệu cho profile game** — white paper công nghệ, kiến trúc, pitch deck — chia sẻ được như DocSend: `public` / `có email` / `private`, để "white paper khó bị copy hơn".

### Điều phải nói trước: không chặn được copy

Không có trình xem web nào chặn được screenshot. DocSend cũng không. Cái DocSend thực sự bán là ba thứ khác:

| Cơ chế | Tác dụng thật | Demo có |
|---|---|---|
| Không bao giờ gửi file gốc cho người xem; chỉ phục vụ qua phiên có kiểm soát | Không có "Save as" — không có file để lưu | ✅ |
| **Watermark động**: in email + giờ + mã phiên của **từng lượt xem** lên mọi trang | Ảnh chụp vẫn lan được, nhưng **truy được ai chụp** | ✅ |
| Thu hồi tức thì + audit + chặn tải/in | Giới hạn thiệt hại sau khi phát hiện | ✅ |

Nói cách khác: mục tiêu không phải "không copy được", mà là **copy thì biết ai copy**. Đây cũng là cách chứng minh trong tài liệu: `PROTECTION_NOTICE` hiện nguyên văn câu này cho người xem.

### Giới hạn kỹ thuật của cách đang dùng (nhúng PDF gốc + overlay)

Chủ dự án chọn phương án nhẹ: **nhúng PDF gốc + watermark overlay**. Phải ghi rõ hệ quả:

| Điều | Hệ quả |
|---|---|
| Trình duyệt nhận đúng file PDF gốc | Người hiểu kỹ vẫn tải được từ tab Network. Watermark **không** nằm trong file — nó phủ bên trên. |
| `Content-Disposition: attachment` không dùng | Vì cần hiển thị; nên "download" chỉ bị tắt ở UI. |
| Watermark là lớp DOM | Ảnh chụp màn hình **có** watermark; file PDF tải lậu **không** có. |
| Máy in | CSS `@media print` làm trang in trắng — nhưng đây là rào cản, không phải chặn. |

Nếu cần mức cao hơn (đúng cách DocSend làm): render PDF thành **ảnh từng trang ở server**, không bao giờ gửi PDF. Khi đó watermark được **đốt vào pixel**, tải lậu cũng dính mã. Đánh đổi: tốn storage/CPU, mất text layer, không copy được chữ. Đã ghi thành `ADR-0018` (Proposed) để chủ dự án quyết sau.

---

## 2. Mô hình quyền — 3 chế độ + 5 lớp

Chủ dự án chọn: **studio tự upload, admin duyệt trước khi share**. Nên có 2 tầng độc lập:

**Tầng vòng đời tài liệu**

```
draft ──upload──▶ draft ──submit──▶ in_review ──admin duyệt──▶ live
                                      └──admin từ chối──▶ rejected ──sửa──▶ in_review
```

`live` là điều kiện **cần** để tạo link. Không có ngoại lệ cho admin (admin duyệt chính là người chuyển trạng thái).

**Tầng quyền của link** — 3 chế độ, cộng thêm các lớp phòng thủ áp dụng cho mọi chế độ:

| | `public` | `email` | `private` |
|---|---|---|---|
| Ai xem được | ai có link | người nhập email + xác thực mã | chỉ email được mời + xác thực mã |
| Watermark | ✅ | ✅ | ✅ |
| Vào audit | ✅ (mã phiên) | ✅ (email + mã phiên) | ✅ (email + mã phiên) |
| Cần danh sách mời | không | không | ✅ |

Lớp cộng thêm, bật/tắt độc lập cho **mọi** chế độ:

1. **passcode** — mã dùng chung, kiểm cả khi link public
2. **hạn dùng** — `expires_at`, kiểm theo **thời điểm** chứ không theo ngày
3. **giới hạn lượt xem** — `max_views`
4. **allowlist** — chỉ email có trong danh sách
5. **blocklist** — chặn một email; **thắng mọi chế độ**, kể cả public

Thứ tự kiểm trong `policy.mjs` là cố định và có test cho từng nhánh — vì đây là chỗ dễ sai nhất.

---

## 3. Watermark và truy vết

Mỗi lượt xem sinh một **mã phiên** dạng `WM-XXXX-XXXX` (bỏ ký tự dễ đọc nhầm `0/O/1/I`).

```
leaker@fund.vc · 2026-11-18 10:30Z · WM-LR9V-7KEV
```

Mã này in lặp, xoay chéo, trên mọi trang. Từ một ảnh chụp bị rò, admin tra:

```bash
GET /api/_internal/trace/WM-LR9V-7KEV      # cần role admin
```

→ ra **email, link (nhãn + chế độ), thời điểm bắt đầu, số giây đã đọc, trang đã xem**.

Thiết kế có chủ ý:
- Mã nằm trong `document_views.watermark_id`, **UNIQUE** ⇒ không đoán được, không trùng.
- IP **không** lưu thô, chỉ `sha256(salt + ip)` (NFR-S-07). Watermark cũng không chứa IP — in IP lên tài liệu là rò dữ liệu cá nhân của người xem.
- Mỗi lần tra cứu đều ghi `audit_log` — tra ai cũng là hành động có dấu vết.

---

## 4. Góc nhìn người dùng: studio → nhà đầu tư

**Studio:**
1. Tạo tài liệu (`draft`) → upload PDF (kiểm magic bytes, giới hạn 40MB, bỏ path traversal)
2. Gửi duyệt → admin thấy trong hàng đợi
3. Duyệt xong → tạo link: chọn chế độ, passcode, hạn, số lượt, danh sách mời
4. **Link chỉ hiện một lần** — DB chỉ giữ `sha256(token)`, không giữ token gốc
5. Xem ai đã mở, đọc trang nào, bao lâu
6. Bị rò → kill switch thu hồi **mọi** link → tra mã watermark

**Nhà đầu tư:**
1. Mở link → thấy tên tài liệu, không thấy nội dung
2. Nhập email → nhận mã 6 số → nhập mã
3. Đọc: mỗi trang có mã riêng của **chính họ**
4. Không có nút tải; in ra trang trắng

---

## 5. API

| Method | Path | Quyền |
|---|---|---|
| POST | `/api/studios/:sid/documents` | studio (đúng chủ) |
| POST | `/api/documents/:id/file` | studio (đúng chủ) |
| POST | `/api/documents/:id/submit` | studio (đúng chủ) |
| GET | `/api/admin/moderation` | admin |
| POST | `/api/documents/:id/decision` | **chỉ admin** |
| POST | `/api/documents/:id/links` | studio (đúng chủ), tài liệu phải `live` |
| POST | `/api/links/:id/revoke` | studio (đúng chủ) |
| POST | `/api/documents/:id/kill-switch` | studio (đúng chủ) |
| GET | `/api/share/:token` | công khai (rate limit) |
| POST | `/api/share/:token/verify` | công khai (rate limit) |
| POST | `/api/share/:token/verify-code` | công khai (rate limit) |
| POST | `/api/share/:token/open` | công khai — **kiểm lại toàn bộ điều kiện** |
| GET | `/api/file/:vtoken` | chỉ với phiên đang mở |
| POST | `/api/file/:vtoken/heartbeat` | chỉ với phiên đang mở |
| GET | `/api/public/games/:slug/profile` | công khai |
| GET | `/api/_internal/trace/:watermarkId` | **admin** |

Ba quy tắc áp dụng cho mọi route:

1. **Không lộ sự tồn tại.** Tài liệu chưa `live` hoặc link sai đều trả cùng một câu 404/410.
2. **Không tin bước trước.** `/open` kiểm lại từ đầu, không dựa vào việc `/verify` đã trả `ok`.
3. **Không lộ stack.** Lỗi 500 trả `{error, message}` cố định; stack chỉ ra console.

---

## 6. Cố tình làm thiếu (để không ai nhầm là production)

| Thiếu | Hệ quả | Production cần |
|---|---|---|
| Đăng nhập thật | Vai trò do header `x-role` khai; ai cũng tự nhận admin | SIWS + session (REQ-M0-001) |
| Quét virus | File PDF lạ được lưu nguyên | ClamAV ở worker riêng, không trong API process (STRIDE E-06) |
| Gửi email thật | Mã xác thực nằm ở `/api/_dev/outbox` | SES/Postmark + template + bounce handling |
| Job nền | Hết hạn kiểm lúc truy cập, không phải lúc hết hạn | Scheduler quét `expires_at` mỗi giờ |
| Storage thật | File trên đĩa cục bộ | R2 + presigned upload + lifecycle |
| Rate limit liên pod | Bộ đếm trong RAM | Valkey/Redis |
| Xoay mã phiên | Mã cố định suốt phiên xem | Có thể xoay theo trang (chống ghép ảnh) |
| Đốt watermark vào pixel | Watermark là lớp DOM | Render ảnh server-side (ADR-0018) |
| RLS / mã hoá DB | SQLite, không có row-level security | Postgres + RLS theo `studio_id` |
| Trang bị xoá khi hết hạn | Không có | Xoá cứng sau N ngày, hoặc khi thu hồi |

---

## 7. Test

```
node --test "demo/docsend/test/*.test.mjs"     # 51 test
```

| File | Nội dung | Số test |
|---|---|---|
| `policy.test.mjs` | quyết định truy cập: từng chế độ, từng lớp, thứ tự ưu tiên; passcode; tên file; magic bytes | 21 |
| `api.test.mjs` | HTTP thật: upload, duyệt, link, cổng email, passcode, thu hồi, kill switch, truy vết, audit chain, rate limit | 24 |
| `ui-dom.test.mjs` | dựng trang trong jsdom, nạp JS thật, bắt lỗi runtime + kiểm watermark/cổng hiện đúng | 3 |
| `ui.test.mjs` | asset tồn tại, không tài nguyên ngoài, CSP, chặn path traversal | 6 |

Ba test đáng chú ý vì chúng bắt lỗi thật đã xảy ra trong lúc làm:

- **`link riêng tư: email lạ bị chặn`** — bản đầu cho phép người lạ *tự tạo dòng* viewer rồi coi dòng đó là "đã mời" ⇒ ai gõ email cũng vào được. Đã sửa: link allowlist không cho tự tạo dòng.
- **`audit phát hiện sửa đổi nếu kẻ tấn công tắt trigger`** — trigger SQLite chặn UPDATE, nhưng nếu tắt được trigger thì phải còn chuỗi hash để phát hiện. Test này chứng minh hai lớp độc lập.
- **`trình xem cần email: không lộ nội dung`** — khẳng định **không có** `<iframe>` trước khi qua cổng.

---

## 8. Liên kết tới tài liệu chính

- Yêu cầu: [`PRD §5 M11`](../../docs/01-requirements/PRD-metapump.md#m11--project-dossier-hồ-sơ-dự-án)
- Màn hình: [`screen-specs.md`](../../docs/02-ux/screen-specs.md) SCR-33…36
- API: [`openapi.yaml`](../../docs/03-api/openapi.yaml) tag `Dossier`
- Dữ liệu: [`schema.sql`](../../docs/04-data/schema.sql) §13
- Quyết định: [`ADR-0018`](../../docs/08-adr/ADR-0018-document-drm-posture.md) — mức bảo vệ và cái giá của nó
- Mối đe doạ: [`threat-model.md`](../../docs/06-nfr/threat-model.md) mục Dossier
