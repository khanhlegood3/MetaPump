# Screen Specs — Game9K (P02)

> Mỗi spec phải đủ để dev FE build mà không cần hỏi, và đủ để dev BE suy ra endpoint.
> Mọi màn hình có 4 state mặc định: `empty · loading · error · disabled`. Spec nào không nêu khác ⇒ áp dụng mặc định.
> Ký hiệu: **CTA** = hành động chính (1 cái/màn hình) · **API** = endpoint chính · **A11y** = yêu cầu tối thiểu.

---

## SCR-01 · Home / Discovery

| | |
|---|---|
| Mục đích | Trong 5 giây, người chơi chọn được một game để chơi |
| API | `GET /v1/games?sort=new_versions\|trending\|top_verified&cursor=` |
| Layout mobile | Sticky search · horizontal "Bản mới tuần này" (scroll snap) · grid 2 cột "Đang hot" · cuối trang: "Mùa này" banner |
| Layout desktop | Hero 1 game nổi bật (60/40) · 3 hàng rail · sidebar "Top verified" |
| Thành phần card | thumbnail 16:9 · tên · studio · chip `v1.5.0` · ★ score_bayes + "(n=1.2k verified)" · `VPH 7d` · badge "Bản mới" nếu < 7 ngày |
| CTA | Click card → SCR-03 |
| States | empty: "Chưa có game trong danh mục này" + gợi ý danh mục khác · loading: skeleton 8 card · error: retry inline (không full-page) · disabled: card của version bị takedown hiển thị mờ + "Tạm ẩn" |
| A11y | card là `<a>` duy nhất, không nested interactive; alt text = "Neon Drift, bản 1.5.0, 4.1 sao từ 1200 đánh giá có xác thực" |
| Ghi chú | Không hiển thị giá token ở home. Người chơi thuần không bị "crypto hoá" ngay từ trang đầu. |
| Chưa có | Chip **giai đoạn game** (developing/beta/released) và facet **thiết bị** — cả hai **chưa có trong schema**. `version_status` là trạng thái *vận hành của phiên bản*, không phải giai đoạn phát triển game. Thêm = migration, xem [`2026-11-22-catalog-va-doanh-thu.md` §3](../12-decisions/2026-11-22-catalog-va-doanh-thu.md). Không được ghi "dữ liệu đã có". |

## SCR-02 · Play Runtime

| | |
|---|---|
| Mục đích | Chơi game với latency thấp nhất, đo lường trung thực |
| API | `POST /v1/play-sessions`, `POST /v1/telemetry/batches`, `POST /v1/play-sessions/{id}/end` |
| Layout | iframe full-bleed 16:9 letterbox; overlay tối thiểu: nút thoát (trên-trái, mờ dần sau 3s), chỉ báo "đã chơi X phút" (dưới-phải, mờ), nút fullscreen |
| States | `preloading` (progress từ `gameLoadingFinished`) · `playing` · `paused` (tab hidden/overlay) · `ad` (mute + khoá input + countdown) · `ended` · `error` (3 mã: ASSET_TIMEOUT, BUNDLE_BLOCKED, WEBGL_UNSUPPORTED) |
| CTA | Không có CTA trong gameplay. Sau 8 phút: banner không chặn "Đánh giá bản này?" |
| A11y | Focus trap trong iframe là của game; ESC luôn thoát ra SCR-03 kèm xác nhận nếu đang giữa màn |
| Ghi chú | SDK fail ⇒ game vẫn chơi được (fail-open), nhưng không cộng điểm và UI ghi "chế độ không tính điểm". |

## SCR-03 · Game Page

| | |
|---|---|
| Mục đích | Hiểu game + chọn version để chơi |
| API | `GET /v1/games/{slug}`, `GET /v1/games/{slug}/versions` |
| Thành phần | Header (thumbnail, tên, studio, tổng VPH, follow) · **Version timeline** (mỗi mốc: version, ngày, score delta so với bản trước, chip "live") · "Về game" · Rating summary theo version hiện tại · "Bản mới nhất" CTA |
| CTA | "Chơi v{latest}" (sticky bottom mobile) |
| States | version mới nhất chưa approved ⇒ CTA dùng version live gần nhất + note · game paused ⇒ CTA disabled + lý do |
| A11y | timeline là `<ol>`; mỗi mốc có text delta ("giảm 0.4 điểm so với 1.4.2") |
| Bảng thông số (kế hoạch) | Thêm khối "Thông số kỹ thuật" dưới Version timeline: số phiên Fit Test · điểm Web Fit so benchmark · win-rate Arena + 95% CI · `bundle_hash` (SHA-256) · PDA trên Solscan. **Dữ liệu đã có sẵn** (`versions.bundle_hash`, `score_bayes`, Fit Test, Arena) ⇒ chỉ cần làm UI, **không cần migration**. Đây là mục duy nhất trong ba đề xuất học từ XWG thật sự "chi phí gần 0". |

## SCR-04 · Rating Sheet

| | |
|---|---|
| Mục đích | Thu đánh giá có ngữ cảnh version, giải thích trọng số |
| API | `POST /v1/games/{slug}/versions/{v}/ratings`, `GET .../score` |
| Thành phần | Tiêu đề "Bạn thấy bản 1.5.0 thế nào?" · 5 sao (radiogroup, có label text: Rất tệ/Tệ/Bình thường/Tốt/Tuyệt) · tag chips (bug, balance, ads, performance, content) · textarea 1000 ký tự có counter · **khối trọng số** "Đánh giá của bạn nặng 0.85/1 vì bạn đã chơi 42 phút" · khối nếu weight=0: "Bạn chưa chơi đủ; đánh giá sẽ là bình luận" |
| CTA | "Gửi đánh giá" |
| States | disabled khi chưa chọn sao · loading: nút spinner 1.2s tối thiểu để tránh flash · error 409: hiển thị đánh giá cũ + "Sửa" · error 403: "Cần chơi thêm 3 phút" + CTA "Tiếp tục chơi" |
| A11y | radio group có `aria-describedby` trỏ tới khối trọng số |

## SCR-05 · Version Compare

| | |
|---|---|
| Mục đích | Trả lời "bản mới có tốt hơn bản cũ không" bằng dữ liệu |
| API | `GET /v1/games/{slug}/versions/{a}/diff/{b}` |
| Thành phần | Cột đôi A/B · Delta score ± CI · Delta VPH 7d · Delta retention D1/D7 · Top tag tăng/giảm · Changelog A→B · Nút "Chơi bản B" |
| CTA | "Chơi bản mới" |
| States | < 500 session/nhánh ⇒ banner "Dữ liệu chưa đủ để kết luận" và **không** hiển thị delta retention |
| A11y | bảng có `<caption>`; mọi delta có text dấu (+/- và từ "tăng/giảm") |

## SCR-06 · Public Rating Proof

| | |
|---|---|
| Mục đích | Người dùng tự kiểm chứng số liệu rating không bị sửa |
| API | `GET /v1/public/games/{slug}/versions/{v}/snapshots`, `GET .../snapshots/{id}/proof` |
| Thành phần | Danh sách snapshot (giờ, root, số rating, PDF count) · hướng dẫn verify bằng CLI · code snippet · link explorer tới tx anchor |
| CTA | "Copy lệnh verify" |
| States | snapshot mới nhất đang trong tx chưa finalize ⇒ chip "đang chờ finalize" |

## SCR-07 · Version Landing (shareable)

| | |
|---|---|
| Mục đích | Một URL cho mỗi version — chia sẻ lên social, SEO |
| API | `GET /v1/public/games/{slug}/versions/{v}` |
| Thành phần | Hero version (tên bản, ngày, changelog tóm tắt) · nút Play lớn · score + rating verified · nếu có launch: mini curve + "Huy động cho bản này" · OG image được render sẵn (server) |
| CTA | "Chơi bản này" |
| States | version sunset ⇒ CTA thành "Xem bản mới nhất" + lý do |

## SCR-08 · Collection

| | |
|---|---|
| Mục đích | Curation/SEO |
| API | `GET /v1/public/collections/{slug}` |
| Thành phần | Tiêu đề + mô tả editor · grid game · thời điểm cập nhật |
| States | collection rỗng ⇒ ẩn khỏi public (không index) |

## SCR-09 · Create Launch (Studio)

| | |
|---|---|
| Mục đích | Studio tạo launch cho version đã approved, có hiểu biết về cam kết |
| API | `POST /v1/launches`, `GET /v1/launches/{id}` |
| Thành phần | Chọn version (chỉ approved & chưa launch) · preview supply split (pie) · **milestone builder** (3 mốc, có mô tả điều kiện kiểm được) · preview tham số curve (chỉ đọc, trong biên cho phép) · khối "cam kết của bạn" bằng ngôn ngữ thường · checkbox xác nhận 3 điều khoản |
| CTA | "Gửi duyệt launch" |
| States | studio tier thấp ⇒ form disabled + "Cần tier Silver: xem điều kiện" · version đã launch ⇒ không cho chọn |
| A11y | pie chart có bảng thay thế; checkbox có label đầy đủ |

## SCR-10 · Launch Page (Investor)

| | |
|---|---|
| Mục đích | Quyết định mua/bán với đầy đủ thông tin phí và rủi ro |
| API | `GET /v1/launches/{id}`, `GET .../quote`, `POST .../prepare-buy`, `POST /v1/tx/submit` |
| Thành phần | ① Header: game, version, trạng thái (đang mở/đã graduate/refund) ② Curve chart + % bán + real SOL ③ Panel trade (buy/sell tab): input, quote block (**token nhận / giá TB / price impact / fee / tổng trả / nếu bán ngay thì nhận**), slippage setting ④ Khối điều kiện: play-gate countdown, epoch cap còn lại ⑤ Khối rủi ro: phân bố tier, top10%, cảnh báo snipe, escrow milestone ⑥ Recent trades (public) |
| CTA | "Mua" / "Bán" (một CTA theo tab) |
| States | quote hết hạn ⇒ refresh tự động + notice · 403 PLAY_GATE ⇒ panel thay bằng "Mở khoá bằng cách chơi" · graduated ⇒ trade disabled + link pool · refund window ⇒ banner đỏ + CTA refund |
| A11y | số tiền có `aria-live="polite"` khi đổi; không dùng chỉ màu xanh/đỏ để thể hiện lãi/lỗ |

## SCR-11 · Auth

| | |
|---|---|
| Mục đích | Ví chỉ khi cần, không chặn chơi |
| API | `POST /v1/auth/challenge`, `POST /v1/auth/verify`, `POST /v1/auth/refresh` |
| Thành phần | 3 lựa chọn: "Tạo ví mới (không cần cài gì)" · "Kết nối ví có sẵn" · "Để sau" · dòng giải thích "Chúng tôi không giữ khoá riêng tư của bạn" + link chính sách |
| CTA | Tuỳ lựa chọn |
| States | ví từ chối ký ⇒ "Bạn đã huỷ ký" + retry · nonce hết hạn ⇒ tự tạo challenge mới |

## SCR-12 · Escrow & Transparency

| | |
|---|---|
| Mục đích | Trả lời "tiền của tôi đang ở đâu" |
| API | `GET /v1/launches/{id}/escrow`, `GET /v1/public/launches/{id}/trades` |
| Thành phần | 3 milestone với trạng thái (chờ/đã verify/đã giải ngân), % và số SOL từng mốc · lịch sử giải ngân có tx link · refund status nếu có · bảng trades công khai (phân trang) |
| CTA | "Yêu cầu refund" (nếu đủ điều kiện) |
| States | chưa tới hạn ⇒ CTA disabled + ngày · đã hết cửa sổ refund ⇒ ẩn CTA + note |

## SCR-13 · Season

| | |
|---|---|
| Mục đích | Cho người chơi mục tiêu trong 2 tuần |
| API | `GET /v1/seasons/{id}`, `GET /v1/seasons/{id}/quests` |
| Thành phần | Tên mùa + đếm ngược · tổng ngân sách & đã phát · quest list (mỗi quest: tiêu đề, điều kiện, tiến độ thanh, phần thưởng, nút "Làm") · "Vì sao mùa này có ít quest hơn" (minh bạch khi version không đạt milestone) |
| CTA | "Làm quest" |
| States | quest completed ⇒ hiển thị ✓ + điểm đã cộng (không cần claim) · season ended ⇒ banner "Đã kết thúc, xem SCR-14" |

## SCR-14 · My Rewards

| | |
|---|---|
| Mục đích | Minh bạch hoá phần thưởng tới từng dòng |
| API | `GET /v1/rewards/summary`, `POST /v1/rewards/claims/prepare`, `GET /v1/rewards/claims/{id}` |
| Thành phần | Tổng điểm mùa · breakdown table (quest, version, điểm, hệ số tier, thời điểm) · phần "có thể claim" · nút claim (gộp) · lịch sử claim + tx · giải thích tier và cách tăng |
| CTA | "Nhận thưởng" |
| States | tier < 2 ⇒ CTA disabled + "Cần hạng 2" + progress bar tới hạng 2 · claim đang chờ finalize ⇒ stepper · hết hạn ⇒ thông báo chính sách |

## SCR-15 · Wallet

| | |
|---|---|
| Mục đích | Xem số dư và lịch sử |
| API | `GET /v1/wallet/balance`, `GET /v1/wallet/transactions` |
| Thành phần | Số dư (token nền tảng, bond tokens, USDC) · danh sách tx có nhãn (claim, buy, sell, refund, payout) · link explorer |
| CTA | "Nạp SOL" (chỉ hướng dẫn, không fiat) |

## SCR-20 · Studio Profile
`GET/POST /v1/studios` — tên, logo, mô tả, payout wallet (có cảnh báo multisig), KYC state, tier + lý do tier. CTA "Lưu". States: tier chưa đủ để launch ⇒ panel "Cách lên tier".

## SCR-21 · Create Game
`POST /v1/studios/{id}/games` — tên, slug (auto), category, tags, 2 thumbnail (static + animated, ≤ 500KB), mô tả, ngôn ngữ. Validate slug unique, thumbnail 16:9. CTA "Tạo game".

## SCR-22 · Create Version
`POST /v1/studios/{id}/games/{gid}/versions` — semver (validate > previous), changelog player-facing bắt buộc ≥ 40 ký tự, bundle upload (client hash + server hash, hiển thị cả hai), ghi chú nội bộ. Hiển thị "kích thước sau gzip".

## SCR-23 · SDK Compliance + Submit
`POST /v1/versions/{id}/compliance-runs` — 6 check dạng list có trạng thái pass/fail/running, mỗi fail có: mã lỗi, mô tả ngôn ngữ người, file/line nếu có, link docs. Nút "Chạy lại" và "Gửi duyệt" (disabled khi fail). Hiển thị thời điểm chạy + build hash.

## SCR-24 · Release Control
`POST /v1/versions/{id}/publish`, `POST /v1/versions/{id}/rollback`, `POST /v1/ab-tests` — slider canary %, card so sánh canary vs baseline (error rate, rating, VPH), toggle auto-rollback + ngưỡng, A/B config, nút rollback có confirm 2 bước (gõ tên version).

## SCR-25 · Creator Dashboard
`GET /v1/studios/{id}/dashboard` — 4 KPI (VPH, DAU, retention D7, revenue) có sparkline 14 ngày · bảng version (score, VPH, trạng thái, alert) · "việc cần làm" (version bị alert, payout chờ KYC, milestone sắp hạn).

## SCR-26 · Payouts
`GET /v1/studios/{id}/payouts` — bảng theo kỳ: doanh thu ads/IAP, share, phí, thuế, net, trạng thái (pending_kyc/approved/paid/failed), tx link. Export CSV. CTA "Yêu cầu payout" (nếu eligible). Banner KYC nếu cần.

## SCR-27 · Version Analytics
`GET /v1/studios/{id}/games/{gid}/versions/{v}/analytics` — funnel (load → start → 5' → 15' → 完成 tutorial), cohort retention heatmap, tag complaints, so sánh với version trước (cùng số ngày). Có filter 7/14/28 ngày.

## SCR-28 · Escrow Milestones (Studio)
`GET /v1/launches/{id}/escrow` — 3 milestone: điều kiện, trạng thái, bằng chứng cần nộp, nút "Nộp bằng chứng", log giải ngân. CTA "Yêu cầu giải ngân" (khi đủ điều kiện).

## SCR-29 · Payout Dispute
`POST /v1/disputes`, `GET /v1/disputes/{id}` — chọn kỳ payout, liệt kê session bị loại (tối đa 200, có lý do), textarea giải trình, upload bằng chứng (≤ 5 file). Timeline phản hồi với SLA.

## SCR-30 · Moderation Queue
`GET /v1/moderation/cases` — bảng: loại, đối tượng, ưu tiên, SLA còn lại, người được gán. Filter + bulk assign. CTA mở case.

## SCR-31 · Case Detail / Audit
`GET /v1/moderation/cases/{id}`, `POST .../decision`, `GET /v1/audit/log` — evidence pack (chart, mẫu, hash), lịch sử case, form quyết định (bắt buộc lý do ≥ 20 ký tự), preview tác động ("score 1.5.0 sẽ giảm 0.12"). Tab audit: tìm kiếm theo actor/action/time, hiển thị hash-chain status.

## SCR-32 · Trust Reports
`GET /v1/public/transparency`, `GET /v1/ops/dora` — transparency report (takedown, ban, token flag, dispute) theo quý; DORA metrics; doc-drift status; uptime.


## SCR-33 · Dossier Manager (Studio)
`GET /v1/studios/{id}/dossiers`, `POST /v1/studios/{id}/dossiers`, `POST /v1/dossiers/{id}/file`.
Bảng tài liệu: loại · tiêu đề · số trang · trạng thái (`draft`/`in_review`/`live`/`rejected`) · số link đang sống · lượt xem 7 ngày.
Nút "Tạo tài liệu", "Upload PDF", "Gửi duyệt". Khi `rejected` hiện lý do của moderator ngay trên dòng.
Upload hiển thị tiến trình + sau khi xong hiện **SHA-256** và số trang để studio tự đối chiếu với file gốc.
States: chưa có file ⇒ "Gửi duyệt" disabled kèm lý do; file > 40MB ⇒ báo trước khi upload; sai định dạng ⇒ lỗi nêu rõ "chỉ nhận PDF".

## SCR-34 · Dossier Share Control (Studio)
`POST /v1/dossiers/{id}/links`, `GET /v1/dossiers/{id}/links`, `POST /v1/dossier-links/{id}/revoke`,
`POST /v1/dossiers/{id}/revoke-all`, `GET /v1/dossiers/{id}/analytics`.
Form tạo link: chế độ (public/email/private) · passcode · hạn dùng · số lượt tối đa · danh sách email mời · cho tải xuống (mặc định tắt).
**Link chỉ hiện một lần** trong khối màu, kèm câu "DB chỉ lưu hash — mất là tạo lại", và nút copy.
Bảng link đang sống: nhãn · chế độ · lượt xem/giới hạn · hết hạn · nút "Thu hồi".
Nút đỏ **"Thu hồi tất cả link"** có xác nhận 2 bước (gõ tên tài liệu) — dùng khi bị rò rỉ.
Panel analytics: lượt xem · người xem riêng biệt · thời gian đọc TB · bảng theo trang (thanh bar) · bảng theo link.
States: tài liệu chưa `live` ⇒ toàn bộ form bị chặn với lý do "chờ duyệt"; link đã thu hồi ⇒ dòng mờ + nhãn "đã thu hồi".

## SCR-35 · Dossier Viewer (có cổng + watermark)
`GET /v1/dossier-share/{token}` → quyết định cổng; `POST .../verify`; `POST .../verify-code`; `POST .../open`; `GET /v1/dossier-file/{view_token}`.
Ba trạng thái cổng:
1. **public** — vào thẳng.
2. **email** — nhập email → nhận mã 6 số → nhập mã.
3. **private** — như trên, nhưng email phải có trong danh sách mời; email lạ nhận **cùng một thông điệp** như email không tồn tại (không lộ danh sách).
Viewer: PDF nhúng, **không** nút tải, không toolbar tải/in. Mỗi trang phủ watermark lặp: `email · thời điểm · mã phiên`, xoay chéo, opacity thấp nhưng đọc được.
Footer cố định: mã phiên + email người xem. Banner giải thích **giới hạn thật**: "chặn copy tuyệt đối là không thể trên web — mục tiêu là mọi bản rò đều truy được".
States: passcode sai ⇒ lỗi tại chỗ, không đếm vào giới hạn lượt xem; link hết hạn ⇒ trang riêng "link đã hết hạn", không hiện tên tài liệu; phiên đóng ⇒ file không phục vụ nữa.

## SCR-36 · Dossier Moderation & Trace (Trust)
`GET /v1/moderation/dossiers`, `POST /v1/dossiers/{id}/decision`, `GET /v1/dossier-views/trace?watermark_id=`.
Hàng đợi duyệt: tài liệu `in_review`, có preview trang đầu, loại, studio, thời gian chờ SLA.
Form quyết định: duyệt / từ chối (bắt buộc lý do ≥ 20 ký tự).
Tab **Truy vết**: nhập mã `WM-XXXX-XXXX` từ ảnh bị rò ⇒ ra email · link (nhãn, chế độ) · thời điểm mở · số giây đã đọc · các trang đã xem. Mỗi lần tra hiện cảnh báo "hành động này được ghi audit".

---

## Traceability screen → flow → story

| Screen | Flows | Stories |
|---|---|---|
| SCR-01 | F1, F4 | MP-501, 502, 503 |
| SCR-02 | F1, F2 | MP-101, 301, 307 |
| SCR-03 | F1, F2 | MP-504 |
| SCR-04 | F2 | MP-401…403, 406, 407 |
| SCR-05 | F2 | MP-405 |
| SCR-06 | F2 | MP-408, 902 |
| SCR-07 | F3 | MP-505 |
| SCR-08 | — | MP-506 |
| SCR-09 | F3 | MP-601 |
| SCR-10 | F3 | MP-602…607 |
| SCR-11 | F7 | MP-102, 103, 806 |
| SCR-12 | F3 | MP-609, 610, 901 |
| SCR-13 | F4 | MP-701, 702 |
| SCR-14 | F4 | MP-703, 704, 707 |
| SCR-15 | — | MP-807 |
| SCR-20…29 | F5 | MP-201…211, 801, 804, 805 |
| SCR-30…32 | F6 | MP-801…803, 905 |
| SCR-33 | F5 | MP-1001, 1002 |
| SCR-34 | F5 | MP-1003, 1005, 1007 |
| SCR-35 | F5 | MP-1004 |
| SCR-36 | F6 | MP-1002, 1006 |
| SCR-37 | F1 | MP-1001 |
