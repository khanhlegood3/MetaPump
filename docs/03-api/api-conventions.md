# API Conventions & Contract Rules (P03)

> Đi kèm [`openapi.yaml`](openapi.yaml). Nếu code và file này lệch nhau, **file này thắng** và code phải sửa.
> CI chạy `redocly lint` (0 error) + `docs-drift` (so endpoint trong code với spec).

---

## 1. Phiên bản & thay đổi

- Base path: `/v1`. Breaking change ⇒ `/v2`, **không** sửa tại chỗ.
- Thay đổi **không** breaking (thêm field optional, thêm enum value mới có default, thêm endpoint) được phép.
- **Enum mở rộng:** client **bắt buộc** có nhánh `default` cho mọi enum. Đây là điều khoản hợp đồng, ghi trong review checklist.
- Deprecation: header `Sunset: <date>` + `Deprecation: true`, tối thiểu 90 ngày.
- Mọi thay đổi spec phải kèm bump `info.version` theo SemVer của API (không phải SemVer của app).

## 2. Định dạng dữ liệu

| Loại | Quy tắc | Lý do |
|---|---|---|
| Thời gian | ISO-8601 UTC, `2026-11-18T09:00:00Z` | Không ambiguity timezone |
| Số tiền on-chain | **string**, đơn vị nhỏ nhất (lamports / token base units) | JS number mất chính xác > 2^53 |
| Số tiền pháp định | **string** thập phân, 2 chữ số, USD | Tránh float |
| Tỷ lệ / bps | integer, 10000 = 100% | Không float trong hợp đồng |
| ID | ULID hoặc UUIDv7 (sortable) | Index tốt, không lộ thứ tự đoán được |
| Ví | base58, 32–44 ký tự | Chuẩn Solana |
| Hash | prefix thuật toán: `sha256:...`, `sha512:...` | Tự mô tả |
| Cursor phân trang | opaque string, base64url | Không cho client tự chế cursor |
| Ngôn ngữ | `Accept-Language`, mặc định `vi` | i18n nội dung lỗi |

## 3. Lỗi (RFC 9457)

```json
{
  "type": "https://errors.metapump.gg/play-gate",
  "title": "Chưa đủ điều kiện mua trong 24 giờ đầu",
  "status": 403,
  "code": "play_gate_not_satisfied",
  "detail": "Bạn cần 10 phút chơi được xác thực. Hiện tại: 3.2 phút.",
  "trace_id": "01JCV...",
  "meta": { "verified_minutes": 3.2, "required_minutes": 10 }
}
```

**Quy tắc `code`:** snake_case, ổn định vĩnh viễn, **không** đổi nghĩa. Client switch theo `code`, không parse `detail`.
`detail` là để hiển thị cho người dùng cuối (đã i18n); `title` cho log.

Mã lỗi chuẩn:

| HTTP | code | Khi nào |
|---|---|---|
| 400 | `malformed_request` | JSON sai, thiếu field bắt buộc |
| 401 | `unauthenticated` / `challenge_expired` / `nonce_already_used` / `session_revoked` | Auth |
| 403 | `forbidden` / `play_gate_not_satisfied` / `tier_too_low` / `studio_tier_insufficient` / `kyc_required` | Quyền/điều kiện |
| 404 | `not_found` | |
| 409 | `invalid_state_transition` / `already_rated` / `already_replied` / `epoch_cap_exceeded` / `curve_closed` / `quote_expired` / `milestone_not_reached` | Xung đột trạng thái |
| 410 | `claim_window_expired` / `refund_window_closed` | Hết hạn vĩnh viễn |
| 422 | `validation_failed` / `idempotency_key_payload_mismatch` / `stale_batch` / `changelog_too_short` | Ngữ nghĩa sai |
| 429 | `rate_limited` | Có `Retry-After` |
| 503 | `dependency_unavailable` | RPC/DB chết |

## 4. Idempotency

- Bắt buộc với **mọi mutation tiền tệ**: rating? (không) — nhưng **có** với: buy/sell prepare, submit tx, claim, refund, payout, launch create, version create, moderation decision, reply.
- Header `Idempotency-Key` (UUID v4), TTL 24h, lưu `(key, user_id, route) → (status, body_hash, response)`.
- Cùng key + payload khác ⇒ `422 idempotency_key_payload_mismatch` (không được trả response cũ).
- Cùng key + payload giống ⇒ trả response cũ + header `Idempotent-Replay: true`.

## 5. Xác thực & phân quyền

| Actor | Cơ chế | Scope |
|---|---|---|
| Guest | không token, `guest_id` (UUID ở localStorage) | Chơi, telemetry, đọc public |
| Player | JWT sau SIWS | Rating, quest, claim, mua bond |
| Studio member | JWT + `studio_id` claim + role (`owner`, `editor`, `finance`) | Publish, analytics, payout |
| Moderator | JWT + role `trust` | Moderation, takedown |
| Service | mTLS nội bộ (không public) | Ingest, indexer |

- Access token 15 phút, refresh 30 ngày, **refresh rotation** (dùng lại ⇒ thu hồi toàn bộ phiên).
- Không có API key dài hạn cho người dùng ở v1.
- Mọi endpoint trong spec mặc định yêu cầu auth trừ khi có `security: []`.

## 6. Mô hình transaction on-chain

Nguyên tắc: **server không bao giờ giữ khoá của người dùng**.

```
client                     API                       Solana
  │  POST /prepare-buy      │                          │
  ├────────────────────────>│ build instruction        │
  │   unsigned_tx_base64    │ (server là fee payer     │
  │<────────────────────────┤  tuỳ chọn, không ký)     │
  │  ký bằng ví (Phantom/   │                          │
  │  embedded wallet local) │                          │
  │  POST /tx/submit        │                          │
  ├────────────────────────>│ sendRawTransaction ─────>│
  │                         │ poll confirmation        │
  │  GET /tx/{sig}          │<─────────────────────────┤
  │<────────────────────────┤ status                   │
```

- `prepare-*` trả về instruction **đã mô tả bằng tiếng người** (`instructions_summary`) để ví hiển thị.
- Không có endpoint nào nhận private key, seed phrase, hay "signed transaction blob" do server tạo và server ký.
- Quote TTL 30s, gắn với `quote_id`; blockhash dùng `recent_blockhash` mới tại thời điểm prepare.
- Nếu quote hết hạn ⇒ tx fail on-chain với `QuoteExpired`; client phải lấy quote mới.

## 7. Traceability: Screen → Endpoint (fitness function)

CI kiểm tra mỗi screen trong P02 có ≥ 1 endpoint và ngược lại endpoint chính có screen.

| Screen | Endpoint chính |
|---|---|
| SCR-01 Home | `listGames` |
| SCR-02 Play | `startPlaySession`, `endPlaySession`, `postTelemetryBatch`, `getPlaySessionSummary` |
| SCR-03 Game | `getGame`, `listGameVersions` |
| SCR-04 Rating | `createRating`, `updateRating`, `replyToRating`, `reportRating`, `getVersionScore` |
| SCR-05 Compare | `getVersionDiff` |
| SCR-06 Proof | `getRatingSnapshot`, `getRatingMerkleProof` |
| SCR-07 Version landing | `getVersion` |
| SCR-08 Collection | `listCollections` |
| SCR-09 Create launch | `createLaunch` |
| SCR-10 Launch | `getLaunch`, `quoteBuy`, `quoteSell`, `prepareBuyTransaction`, `postTransactionSignature`, `getTransactionStatus`, `getLaunchHolders` |
| SCR-11 Auth | `createAuthChallenge`, `verifyAuthSignature` |
| SCR-12 Escrow | `getEscrow`, `listLaunchTrades`, `requestRefund` |
| SCR-13 Season | `getSeason`, `listQuests` |
| SCR-14 Rewards | `getRewardSummary`, `prepareClaim`, `getClaimStatus`, `getPowpBreakdown` |
| SCR-15 Wallet | `getWalletBalance`, `listWalletTransactions` |
| SCR-20 Studio | `createStudio`, `getStudio` |
| SCR-21 Game create | `createGame` |
| SCR-22 Version create | `createVersion` |
| SCR-23 Compliance | `runSdkComplianceCheck`, `getSdkComplianceRun`, `submitVersionForReview` |
| SCR-24 Release | `publishVersion`, `rollbackVersion`, `createAbTest`, `updateAbTest` |
| SCR-25 Dashboard | `getCreatorDashboard` |
| SCR-26 Payouts | `listPayouts`, `getPayout`, `requestPayout`, `getKycStatus` |
| SCR-27 Analytics | `getVersionAnalytics` |
| SCR-28 Escrow studio | `getEscrow`, `requestMilestonePayout` |
| SCR-29 Dispute | `createPayoutDispute`, `getPayoutDispute` |
| SCR-30 Queue | `listModerationQueue` |
| SCR-31 Case/Audit | `getModerationCase`, `decideModerationCase`, `listAuditLog` |
| SCR-32 Reports | `getTransparencyReport`, `getDoraMetrics` |
| SCR-33 Dossier manager | `listDossiers`, `createDossier`, `uploadDossierFile`, `submitDossier`, `getDossier` |
| SCR-34 Share control | `createDossierShareLink`, `listDossierShareLinks`, `revokeDossierShareLink`, `revokeAllDossierLinks`, `getDossierAnalytics` |
| SCR-35 Viewer | `getDossierShare`, `requestDossierEmailCode`, `verifyDossierEmailCode`, `openDossierShare`, `postDossierHeartbeat`, `closeDossierView`, `getDossierFile` |
| SCR-36 Moderation & trace | `listDossierModerationQueue`, `decideDossier`, `traceDossierWatermark` |
| SCR-37 Public dossier | `getPublicGameDossier` |

## 8. Rate limits

| Nhóm | Limit | Cửa sổ | Ghi chú |
|---|---|---|---|
| Public read | 120 req | 1 phút / IP | `getLaunch`, `listGames` cache 10s |
| Auth | 10 req | 1 phút / IP | Chống brute nonce |
| Telemetry | 60 batch | 1 phút / session | Batch > 5 KB bị từ chối |
| Rating | 20 req | 1 giờ / user | Chống spam review |
| Prepare tx | 30 req | 1 phút / wallet | |
| Moderation | 300 req | 1 phút / user | |

Header: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `Retry-After` (khi 429).

## 9. Event contract (bất đồng bộ)

Telemetry và indexer dùng schema có version. Không được đổi nghĩa field đã publish.

```json
{
  "event": "play.session.verified",
  "schema_version": "1.2.0",
  "occurred_at": "2026-11-18T09:00:00Z",
  "idempotency_key": "sess_01JCV..._0007",
  "payload": { "session_id": "...", "version_id": "...", "verified_minutes": 12.4, "powp": 0.78 }
}
```

| Event | Producer | Consumer |
|---|---|---|
| `play.session.started` | API | ClickHouse, risk |
| `play.session.verified` | Risk worker | rewards, analytics |
| `rating.created` / `rating.discounted` | API/moderation | score worker, merkle publisher |
| `launch.trade.finalized` | Indexer | read model, webhooks |
| `launch.graduated` | Indexer | treasury, comms |
| `escrow.milestone.paid` | Indexer | studio notify, transparency API |
| `reward.season.settled` | Scheduler | claim builder |
| `moderation.decided` | API | audit writer, rating recalc |

**Backwards-compat policy:** chỉ thêm field optional. Xoá/đổi kiểu ⇒ version mới của event + chạy song song 30 ngày.

## 10. Cache & tính nhất quán

- `GET` công khai: `Cache-Control: public, max-age=10, stale-while-revalidate=30`.
- Dữ liệu tiền (launch state, balance): **không cache** ở API; client đọc lại sau mỗi tx finalized.
- Read model có thể trễ ≤ 3s so với chain (SLO). UI phải hiển thị "đang cập nhật" khi vừa finalized.
- Indexer chỉ ghi read model khi `commitment=finalized` (≥ 32 slot) để chống reorg.

## 11. Ví dụ tích hợp (happy path mua bond)

```bash
# 1) quote
curl "$API/launches/L_123/quote?amount_in=500000000&slippage_bps=100"

# 2) prepare
curl -X POST "$API/launches/L_123/prepare-buy" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: $(uuidgen)" \
  -d '{"quote_id":"q_9f2","wallet_address":"7xKX..."}'

# 3) client ký bằng ví (không qua server)

# 4) submit
curl -X POST "$API/tx/submit" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: $(uuidgen)" \
  -d '{"signature":"5Nk...","intent":"bond_buy","context_id":"L_123"}'

# 5) theo dõi
curl "$API/tx/5Nk..."
```
