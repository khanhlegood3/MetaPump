# User Flows — MetaPump

> P02 artifact. Sáu luồng bắt buộc phải click được trong [prototype](../../prototype/index.html).
> Mỗi bước ghi rõ: màn hình, hành động, API call, trạng thái lỗi. Một luồng không có lỗi = một luồng chưa được thiết kế.

---

## F1 · PLAY — Chơi không cần đăng ký

```
[SCR-01 Home]
   │ click card "Neon Drift"
   ▼
[SCR-03 Game page]  → GET /v1/games/{slug}
   │ click "Chơi bản mới nhất" (version 1.5.0)
   ▼
[SCR-02 Play runtime]  → POST /v1/play-sessions  (guest ok)
   │  ├─ loading: skeleton + progress thật từ SDK gameLoadingFinished
   │  ├─ error ASSET_TIMEOUT → "Game tải chậm" + nút "Thử lại" (không mất session)
   │  └─ error BUNDLE_BLOCKED → "Bản này tạm không khả dụng" + link version trước
   ▼
   gameplayStart → telemetry batch 30s
   │
   ├── sau 3 phút: toast "Bạn đã chơi 3 phút được xác thực" (lần đầu, có thể tắt)
   ├── kết thúc màn → interstitial (nếu ad timer cho phép) → gameplayStart
   ├── click "Thoát" → gameplayStop → POST batch cuối (flush) → SCR-03
   └── chơi ≥ 8 phút → banner không chặn: "Đánh giá bản này?" → SCR-04
```

**States bắt buộc:** loading, playing, paused (tab hidden → tự pause + overlay), ad-playing (mute + khoá input), ended, error.

**Quyết định thiết kế:** không hiển thị bất kỳ UI token nào trong 60 giây đầu. Player thuần không được thấy "ví" trước khi thấy game hay.

---

## F2 · RATE — Đánh giá theo phiên bản có trọng số

```
[SCR-02] chơi ≥ 8 phút verified
   │ banner "Đánh giá bản 1.5.0" (không modal chặn)
   ▼
[SCR-04 Rating sheet]  → GET /v1/games/{slug}/versions/{v} (context)
   │  ├─ chọn 1..5 sao (radiogroup)
   │  ├─ chọn tag nhanh: bug / balance / ads / performance / content
   │  ├─ textarea ≤ 1000 ký tự (không bắt buộc)
   │  └─ hiển thị inline: "Đánh giá của bạn sẽ nặng 0.85 vì bạn đã chơi 42 phút"
   │ click "Gửi"
   ▼
POST /v1/games/{slug}/versions/{v}/ratings  (Idempotency-Key)
   │
   ├─ 201 → optimistic update score với animation nhẹ
   │        hiển thị "0.85/1 trọng số · ảnh hưởng +0.01 điểm"
   ├─ 409 ALREADY_RATED → hiển thị đánh giá cũ + nút "Sửa đánh giá"
   ├─ 403 UNVERIFIED_PLAY → "Bạn cần chơi thêm 3 phút" + nút "Tiếp tục chơi"
   └─ 429 RATE_LIMITED → "Bạn đánh giá hơi nhanh" + thời gian chờ

Nhánh "người chưa chơi":
[SCR-04] khi weight = 0 → gửi thành "bình luận"
   → UI ghi rõ "Bình luận không ảnh hưởng điểm"
   → không có animation score (tránh hiểu sai)
```

**Trạng thái lỗi quan trọng:** nếu đánh giá rơi vào batch bị gắn cờ brigading, người dùng thật vẫn thấy đánh giá của mình, nhưng có nhãn "đang xem xét" nếu batch bị giữ. Không xoá im lặng.

---

## F3 · FUND — Mua bond của một version

```
[SCR-07 Version landing] hoặc feed "Bản mới"
   │ click "Huy động cho bản này"
   ▼
[SCR-10 Launch page]  → GET /v1/launches/{id}
   │  ① Curve chart + % đã bán
   │  ② Panel mua: nhập SOL
   │       → GET /v1/launches/{id}/quote?side=buy&amount=...
   │       → hiển thị: token nhận, giá TB, price impact, fee, tổng phải trả, hạn quote 30s
   │  ③ Nếu ví chưa đủ điều kiện: panel thay bằng "Mở khoá bằng cách chơi"
   │       → CTA "Chơi 10 phút để mở khoá" → F1 (giữ nguyên launch id để quay lại)
   │  ④ Khối rủi ro: phân bố holder theo tier, top 10 %, cảnh báo snipe nếu cần
   │ click "Mua"
   ▼
POST /v1/launches/{id}/prepare-buy  → { unsigned_tx_base64, quote_id }
   │
   ├─ ký trong ví người dùng (không qua server)
   ▼
POST /v1/launches/{id}/submit-signature  → { signature }  (Idempotency-Key)
   │
   ├─ success → tx drawer: 4 trạng thái (submitted / confirmed / finalized / failed)
   │             sau finalized: cập nhật số dư + "vị thế của bạn"
   ├─ 403 PLAY_GATE → "Cần 10 phút chơi để mua trong 24h đầu" + nút chơi
   ├─ 409 EPOCH_CAP → "Bạn đã đạt giới hạn trong 10 phút này" + countdown
   ├─ 422 SLIPPAGE → "Giá đã thay đổi" + quote mới tự động
   └─ 402 INSUFFICIENT_SOL → gợi ý mua SOL (không affiliate link)

Bán:
[SCR-10] tab "Bán" → quote hiển thị exit fee 4% riêng dòng
   → dòng giải thích "4% này vào quỹ thưởng người chơi của bản này"
   → bắt buộc tick "Tôi hiểu phí bán sớm" nếu trong 72h đầu
```

---

## F4 · EARN — Quest mùa và claim

```
[SCR-01] click "Mùa S3"
   ▼
[SCR-13 Season]  → GET /v1/seasons/{id}/quests
   │  danh sách quest, tiến độ, phần thưởng, hạn
   │  quest "Thử bản mới: Neon Drift 1.5.0" (0/15 phút)
   │  ├─ click quest → SCR-07 version landing → F1
   │  └─ khi đủ phút: tự chuyển completed + toast + điểm cộng
   ▼
[SCR-14 Rewards]  → GET /v1/rewards/summary
   │  tổng điểm mùa, breakdown từng dòng (quest, version, hệ số tier)
   │  nút "Nhận thưởng" (enabled khi ≥ ngưỡng tối thiểu)
   ▼
POST /v1/rewards/claims/prepare  → unsigned tx (gộp nhiều tuần)
   │ ký ví → POST submit-signature
   ├─ success → claim status "confirmed" sau finalize; hiển thị tx link
   ├─ 403 TIER_TOO_LOW → "Cần hạng 2 để nhận token; điểm vẫn được giữ"
   └─ 410 EXPIRED → "Kỳ thưởng đã hết hạn" + giải thích chính sách
```

---

## F5 · PUBLISH — Studio đưa version mới lên

```
[SCR-25 Studio dashboard]
   │ "Phát hành bản mới"
   ▼
[SCR-22 Create version]  → POST /v1/studios/{id}/games/{gid}/versions
   │  semver (validate so với bản trước), changelog player-facing (bắt buộc),
   │  chọn bundle (drag/drop) → tính sha256 client-side + server-side
   ▼
[SCR-23 SDK compliance]  → POST /v1/versions/{id}/compliance-runs
   │  chạy 6 check: size, aspect ratio, sdk-events, external-request,
   │  incognito-safe, no-splash/outgoing-link
   │  ├─ FAIL → danh sách lỗi có file/line + link docs + nút "Chạy lại"
   │  └─ PASS → nút "Gửi duyệt" bật
   ▼
submit → trạng thái in_review (SLA hiển thị: thường < 24h)
   ▼
moderator approve → studio nhận email
   ▼
[SCR-24 Release control]
   │  chọn canary 5% / 25% / 100%; chọn A/B (nếu muốn)
   │  dashboard canary: error rate, rating, VPH, "auto-rollback nếu error > 3%"
   ▼
   ├─ sau 48h ổn → "Tăng lên 100%"
   └─ bất thường → "Rollback ngay" (1 click, có xác nhận, ghi audit)
```

---

## F6 · TRUST — Moderator xử lý một case

```
[SCR-30 Queue]  → GET /v1/moderation/cases?status=open
   │  case "rating_burst" ưu tiên cao · SLA còn 6h
   ▼
[SCR-31 Case detail]  → GET /v1/moderation/cases/{id}
   │  ① Evidence pack: biểu đồ thời gian, tuổi ví, ASN cluster, mẫu đánh giá
   │  ② Lịch sử: ai đã xem, ghi chú trước
   │  ③ Hành động: discount_batch / keep / remove / escalate
   │     → bắt buộc lý do ≥ 20 ký tự
   ▼
POST /v1/moderation/cases/{id}/decision
   │  → ghi decision + hash(evidence) + audit chain
   │  → nếu "discount_batch": tính lại score version, publish event
   ▼
Toast + link "Xem audit entry" → SCR-31 (tab audit)
```

**Nguyên tắc:** không có hành động nào của moderator mà không sinh audit entry trong cùng transaction.

---

## F7 · Guest → ví (upgrade flow, cross-cutting)

```
Bất kỳ đâu có lợi ích cần ví (nhận thưởng, mua sớm, giữ tiến trình)
   ▼
[SCR-11 Auth]
   ├─ "Tạo ví mới" → embedded wallet (client-side keygen, không gửi key lên server)
   ├─ "Kết nối ví có sẵn" → SIWS
   └─ "Để sau" → quay lại đúng màn hình trước đó (state preserved)
   ▼
sau đăng nhập: POST /v1/play-sessions/{id}/claim-guest
   → gắn session + quest progress vào ví
   → hiển thị "Đã giữ 12 phút chơi và 340 điểm của bạn"
```

**Không được:** chặn gameplay để đòi ví; mất tiến trình khi đăng nhập; tạo ví im lặng mà không thông báo.

---

## Ma trận luồng × màn hình × API

| Flow | Screens | API ops chính |
|---|---|---|
| F1 Play | SCR-01, 03, 02 | `getGame`, `getVersion`, `startPlaySession`, `postTelemetryBatch` |
| F2 Rate | SCR-02, 04 | `createRating`, `getVersionScore` |
| F3 Fund | SCR-07, 10, 12 | `getLaunch`, `quoteBuy`, `prepareBuyTransaction`, `submitTransactionSignature` |
| F4 Earn | SCR-13, 14 | `listQuests`, `getRewardSummary`, `prepareClaim`, `getClaimStatus` |
| F5 Publish | SCR-25, 22, 23, 24 | `createVersion`, `runSdkComplianceCheck`, `submitVersionForReview`, `publishVersion` |
| F6 Trust | SCR-30, 31 | `listModerationQueue`, `decideModerationCase` |
| F7 Upgrade | SCR-11 | `createAuthChallenge`, `verifyAuthSignature` |
