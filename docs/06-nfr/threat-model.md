# Threat Model (STRIDE) — MetaPump

> P05 artifact. Phủ cả off-chain (portal, API, data) và on-chain (programs). On-chain chi tiết ở [`05-contracts/security.md`](../05-contracts/security.md).
> Quy tắc: **mỗi threat có ít nhất một mitigation đã triển khai được và một cách phát hiện.** Threat không phát hiện được là threat chưa xử lý.

---

## 1. Ranh giới tin cậy & luồng dữ liệu

```
[1] Browser (game iframe) ──untrusted──▶ [2] Edge/WAF ──▶ [3] API
                                                          │
[4] Studio console ──────────untrusted──▶ [2]             │
[5] Moderator ───────────────trusted────▶ [2]             │
                                                          ▼
                                              [6] PG / Redis / CH (private)
                                                          │
[7] Indexer (trusted, mTLS) ◀──gRPC── [8] Solana RPC ◀────┘
       │                                     ▲
       ▼                                     │
[9] Read model                    [10] Programs (immutable logic)
```

| Boundary | Tin cậy? | Kiểm soát |
|---|---|---|
| 1→2 | Không | WAF, rate limit, schema validation, CORS |
| 2→3 | Không | JWT verify, authorization per resource |
| 4→2 | Không | Studio scoping (mọi query có `studio_id`) |
| 5→2 | Có (vai trò) | RBAC + audit mọi hành động |
| 6 | Có | Network isolation, IAM |
| 7→8 | Có nhưng **xác thực dữ liệu** | Indexer verify signature/owner của account |
| 9→3 | **Không tin tuyệt đối** | Read model là *dẫn xuất*; API vẫn validate |
| 10 | Tin (code) nhưng **không tin input** | Mọi instruction validate account |

**Nguyên tắc quan trọng:** *read model không phải nguồn sự thật*. Nếu read model bị nhiễm, API vẫn phải kiểm tra lại các bất biến (ví dụ: số dư không âm, claim chưa dùng).

---

## 2. STRIDE — Off-chain

### S — Spoofing

| ID | Threat | Kịch bản | Mitigation | Phát hiện |
|---|---|---|---|---|
| S-01 | Giả mạo đăng nhập | Kẻ tấn công lấy được chữ ký cũ và replay | Nonce one-time, TTL 5', domain binding trong SIWS message | Alert khi cùng nonce dùng 2 lần |
| S-02 | Chiếm phiên | Refresh token bị đánh cắp | Rotation + reuse detection ⇒ thu hồi **toàn bộ** phiên | Event `refresh_reuse_detected` |
| S-03 | Giả studio | Người ngoài thao tác trên game của studio khác | Mọi query filter `studio_id` từ JWT; test IDOR trong CI | Access log bất thường |
| S-04 | Giả moderator | Leo thang quyền qua JWT cũ | Role đọc từ DB mỗi request (cache 60s), không nhúng lâu dài | Đối chiếu role change với audit |
| S-05 | Giả telemetry | Bot gửi batch giả để tăng phút | Session key ed25519 + 2 tín hiệu độc lập + Risk Engine | `sessions_flagged` ratio |

### T — Tampering

| ID | Threat | Kịch bản | Mitigation | Phát hiện |
|---|---|---|---|---|
| T-01 | Sửa rating snapshot | Insider sửa DB để thay đổi điểm | Merkle root on-chain mỗi giờ; verify API công khai | Job so root on-chain vs DB |
| T-02 | Sửa audit log | Xoá dấu vết takedown sai | Trigger chặn UPDATE/DELETE + hash chain | Verify chain hàng ngày |
| T-03 | Sửa điểm thưởng | Sửa `point_ledger` để tăng điểm | Append-only trigger; merkle root của season | Đối soát tổng ledger vs claim |
| T-04 | Sửa `versions.bundle_hash` | Thay build sau khi đã duyệt | Hash tính lại server-side, so với on-chain `VersionAccount.bundle_hash` | Job so hash |
| T-05 | MITM | Chặn traffic | TLS 1.3, HSTS, cert pinning ở mobile web (không bắt buộc) | — |
| T-06 | Sửa telemetry in-flight | Chèn phút vào batch | Chữ ký ed25519 trên hash payload; server reject nếu sai | Ingest reject rate |

### R — Repudiation

| ID | Threat | Mitigation |
|---|---|---|
| R-01 | Creator phủ nhận đã nhận cam kết escrow | Checkbox `acknowledged_terms` + snapshot nội dung terms vào audit khi tạo launch |
| R-02 | Moderator phủ nhận quyết định | Evidence hash + audit entry cùng transaction |
| R-03 | Người chơi phủ nhận đã chơi | Session key + telemetry signed |
| R-04 | Studio phủ nhận đã publish version lỗi | `bundle_hash` + release audit |

### I — Information Disclosure

| ID | Threat | Mitigation | Phát hiện |
|---|---|---|---|
| I-01 | Lộ IP/thiết bị người chơi | Chỉ lưu hash + ASN, retention 90 ngày | Data inventory review |
| I-02 | Lộ danh tính ví ↔ người | Không public mapping; display name tách khỏi wallet trong API công khai (dùng `wallet_short`) | — |
| I-03 | Lộ oracle key | Secrets manager + rotation 90 ngày + scope hẹp | Alert khi key dùng từ IP lạ |
| I-04 | Lộ doanh thu studio | Phân quyền; không lộ trong public API | — |
| I-05 | Log chứa token | Structured logging với redaction list; test trong CI | gitleaks trên log sample |
| I-06 | Lộ dữ liệu qua error message | `detail` không chứa stack; `trace_id` để tra log | Review mã lỗi |

### D — Denial of Service

| ID | Threat | Mitigation |
|---|---|---|
| D-01 | Spam telemetry | Rate limit 60 batch/phút/session; batch ≤ 5KB; edge dedupe |
| D-02 | Spam rating | 20/giờ/user + PoPW gate |
| D-03 | Flood API | WAF + per-IP/per-key limit + circuit breaker |
| D-04 | Flood `prepare-buy` để làm cạn quote pool | 30/phút/wallet; quote stateless (không lưu DB) |
| D-05 | Kéo sập risk worker bằng event độc hại | Validate schema trước khi vào queue; giới hạn depth |
| D-06 | Tấn công indexer bằng spam tx on-chain | Chỉ index program ID của MetaPump; bỏ qua tx khác sớm |
| D-07 | Làm nghẽn claim bằng nhiều ví nhỏ | Batching + minimum claim amount |

### E — Elevation of Privilege

| ID | Threat | Mitigation |
|---|---|---|
| E-01 | Studio tự approve version của mình | Route moderation tách biệt; test: studio role **không** gọi được `decideModerationCase` |
| E-02 | Moderator tự publish game | Tách role; audit |
| E-03 | SSRF qua `bundle_url` | Chỉ cho phép domain allowlist (S3 bucket của MetaPump); fetch với timeout, không follow redirect |
| E-04 | IDOR trên `session_id`/`claim_id` | Mọi resource có owner check; fuzz test với 2 user |
| E-05 | SQL injection | Prisma/sqlx parameterized; test SAST |
| E-06 | RCE qua upload | Không nhận file thực thi; chỉ bundle ZIP đã scan; upload riêng, không vào API process |

---

## 3. STRIDE — On-chain (tóm tắt, chi tiết ở security.md)

| ID | Threat | Mitigation |
|---|---|---|
| OC-S-01 | Giả `HolderAccount` | PDA + signer check |
| OC-S-02 | Giả `PlayProofAccount` | Owner program check |
| OC-T-01 | Đổi tham số curve sau launch | Immutable sau `Scheduled` |
| OC-I-01 | Lộ oracle key ⇒ mở gate sớm | 2 oracle + `min()` + rate limit on-chain |
| OC-D-01 | Spam `buy` 1 lamport | Min amount 0.01 SOL |
| OC-D-02 | Griefing graduation | Permissionless crank + test invariant |
| OC-E-01 | CPI giả vào escrow | Program ID check |
| OC-E-02 | Upgrade độc hại | Squads 4/7 + timelock 48h + immutable 90 ngày |

---

## 4. Threat đặc thù sản phẩm (mô hình kinh tế)

| ID | Threat | Tác động | Mitigation |
|---|---|---|---|
| EC-01 | Snipe + dump | Trích xuất giá trị người chơi | Play-gate + exit fee + epoch cap ([anti-abuse](../09-tokenomics/anti-abuse-design.md)) |
| EC-02 | Wash trading để lọt trending | Bóp méo khám phá | Volume chỉ từ Tier ≥ 1; phát hiện cụm funding |
| EC-03 | Sybil farm reward | Lạm phát điểm | Identity clustering + cap `(player,version)` + diminishing |
| EC-04 | Review bombing | Bóp méo chất lượng | Trọng số PoPW + burst detection + merkle audit |
| EC-05 | Creator bỏ dự án sau khi nhận escrow | Mất tiền nhà đầu tư | Escrow theo milestone + refund path |
| EC-06 | Launch rác (spam) | Loãng chất lượng | Permissioned launch (tier Silver+) + slot release |
| EC-07 | Studio tự mua bond rồi xả | Bất công | Không allocation trên curve; gắn nhãn ví liên quan studio |
| EC-08 | Người dùng bị lừa bởi UI mờ phí | Mất niềm tin, rủi ro pháp lý | UX-1: mọi số tiền có "nhận/trả/nếu bán ngay" cùng khối |
| EC-09 | Bán dữ liệu hành vi | Vi phạm riêng tư | Không bán; chỉ aggregate công khai |

---

## 5. Ma trận rủi ro (impact × likelihood)

| | Thấp | Trung bình | Cao |
|---|---|---|---|
| **Cao** | — | EC-04, OC-I-01 | **EC-01, EC-05, OC-E-02, S-02** |
| **Trung bình** | D-07, I-04 | T-01, E-03, D-03 | **T-02, EC-03, SE-9 (thiếu pen-test)** |
| **Thấp** | I-01, R-04 | E-04, D-05 | — |

**Ô đậm = phải có test tự động + alert trước GA.**

---

## 6. Kịch bản tấn công đầu-cuối (đã diễn tập trên giấy)

### Kịch bản A: "Bot farm 200 ví trong 3 ngày để snipe launch"
1. Tạo 200 ví, mỗi ví chơi 10 phút (headless) → **bị chặn**: headless detection + input entropy thấp + ASN cluster ⇒ PoPW = 0 ⇒ không có play proof.
2. Chuyển sang dùng browser thật trong farm → chi phí ~$0.5/giờ/máy × 200 ví × 10' = $17 + hạ tầng. **Có thể vượt play gate.**
3. Nhưng: identity clustering gom 200 ví thành ~3 identity ⇒ mỗi identity chỉ mua được cap per-identity? **Không** — cap mua theo **ví**, không theo identity (vì mua là hành vi hợp pháp). Do đó 200 ví vẫn mua được 200 × 30M... **nhưng** global epoch cap 60M/10' chặn tổng cung trong khung.
4. Kết quả: bot mua được tối đa 60M/10' = 10% curve. Trong 65 phút (6.5 epoch) có thể chiếm toàn bộ curve **nếu** người thật không mua. Nhưng khi đó giá đã tăng 5×, bot phải trả 76 SOL.
5. Bán ra: exit fee 4% (vì tier thấp/trong 72h) + 1% trade ⇒ lỗ 8.9% nếu giá không tăng thêm.
6. **Kết luận:** bot chỉ lãi nếu có người thật mua đuổi. Nghĩa là bot vẫn phụ thuộc vào giá trị do người thật tạo ra, và 4% exit fee **chảy về player pool** — tức là người chơi thật được đền bù một phần.
7. **Bổ sung cần thiết:** nếu phát hiện 200 ví cùng identity chiếm > 30% volume ⇒ loại khỏi trending + gắn nhãn cảnh báo trên launch page (không chặn mua, vì có thể là người thật dùng nhiều thiết bị).

### Kịch bản B: "Studio rug: huy động rồi biến mất"
1. Studio tier Silver tạo launch, milestone M0 = build live trong 14 ngày.
2. Huy động đủ, graduation ⇒ 70 SOL vào escrow, **0 SOL vào ví studio**.
3. Studio biến mất ⇒ M0 fail ⇒ refund mở 30 ngày ⇒ holder nhận lại 97% (3% phí protocol).
4. Thiệt hại tối đa của holder: 3% + thời gian. Thiệt hại của studio: mất tier, mất uy tín, **không nhận được đồng nào**.
5. **Kết luận:** rug pull trở thành hành vi vô nghĩa về mặt kinh tế.

### Kịch bản C: "Insider mua trước khi public"
1. Studio biết trước `opens_at` ⇒ muốn mua trước.
2. `opens_at` công bố ≥ 24h trước; on-chain `buy` fail nếu `now < opens_at` (kể cả authority).
3. Early access theo tier: studio cần Tier 3 (240' play thật) ⇒ không có lợi thế đặc biệt.
4. **Kết luận:** không có cửa sổ insider.

### Kịch bản D: "Oracle key bị lộ"
1. Kẻ tấn công có oracle key, set tier 3 cho 500 ví bot.
2. On-chain: `update_play_proof` giới hạn +240 phút/24h/ví ⇒ cần 2 ngày để đạt Tier 3; cần cả oracle B ký (min của 2).
3. **Chặn:** oracle B là service độc lập (khác cloud, khác key management). Alert khi oracle A vs B lệch > 20%.
4. Nếu vẫn bị: verifier `freeze_play_proof` cho các ví liên quan, replay từ raw telemetry.
5. **Thiệt hại tối đa:** 1 launch (không phải toàn hệ thống). Ngân sách rủi ro chấp nhận được.

---

## 7. Verification (làm sao biết threat model này đúng)

| Cách kiểm | Tần suất | Owner |
|---|---|---|
| Review threat model với security lead | Mỗi sprint (nếu có thay đổi kiến trúc) | Security |
| Pentest độc lập | Trước GA + hàng năm | External |
| Smart contract audit | Trước mainnet + mỗi upgrade lớn | External |
| Bug bounty | Liên tục từ trước GA 14 ngày | Security |
| Tabletop exercise (kịch bản A–D) | Trước GA 1 lần | All leads |
| Red team nội bộ (sybil) | Hàng quý | Trust + Eng |
| Chaos + DR drill | Hàng quý | SRE |

## 8. Điều kiện qua gate P05 (security)

- [ ] 100% threat ở §2/§3 có mitigation implemented hoặc ACCEPT có ADR.
- [ ] 4 kịch bản §6 đã diễn tập, có ghi chú kết quả trong repo.
- [ ] Pentest + audit hợp đồng đã ký; mọi Critical/High phải đóng trước GA.
- [ ] Bug bounty live ≥ 14 ngày.
- [ ] Alert đã được test bằng cách giả lập sự cố (fire drill).

---

## 4. STRIDE — Hồ sơ dự án (M11)

Bề mặt mới: file PDF do người ngoài cung cấp, link chia sẻ công khai, và **PII của người xem** (email). Ba thứ này thường không xuất hiện cùng nhau trong một hệ thống.

| ID | Threat | Mitigation | Kiểm bằng |
|---|---|---|---|
| D-08 | Dò token của link (32 byte base64url) | 256 bit entropy; rate limit 30/phút/IP; không có endpoint "liệt kê link theo tiền tố" | `api.test.mjs` rate limit |
| D-09 | Brute-force mã 6 số | TTL 10 phút, dùng một lần, 10 lần thử / 10 phút / IP, mọi lần sai đều ghi nhận | `verify` + `verify-code` |
| D-10 | Spam upload để làm cạn storage | 40MB/file, 20 upload/giờ/studio, mỗi hồ sơ tối đa 20 version | `upload` limiter |
| D-11 | Gửi file ZIP/HTML đổi tên `.pdf` | Kiểm **magic bytes** `%PDF-`, không tin `Content-Type` hay phần mở rộng; từ chối < 800 byte | `looksLikePdf` + test |
| D-12 | Làm server treo bằng PDF dị dạng (bomb) | Chỉ parse để **đếm trang** bằng regex, không render; file > 40MB bị chặn trước khi đọc hết vào RAM | giới hạn body |
| | | **Chưa xử lý ở v1:** PDF có object lồng sâu vẫn tốn CPU khi trình duyệt mở. Production cần normalize PDF (`qpdf --linearize`) ở worker | — |

| ID | Threat | Mitigation |
|---|---|---|
| I-07 | **Rò rỉ nội dung white paper** (mối đe doạ chính của M11) | Watermark động theo phiên (email + giờ + mã) + không gửi file gốc ở chế độ cao + kill switch + truy vết. **Không hứa chặn được screenshot** — xem [ADR-0018](../08-adr/ADR-0018-document-drm-posture.md) |
| I-08 | Lộ danh sách nhà đầu tư đang được mời | `/verify` trả **cùng một thông điệp** cho email có và không có trong danh sách; `code_sent` không phân biệt hai trường hợp |
| I-09 | Lộ email người xem qua analytics bị rò | Analytics chỉ cho chủ hồ sơ + admin; email không bao giờ nằm trong URL; response analytics không trả email (chỉ `unique_viewers` dạng số) |
| I-10 | Lộ IP người xem | Chỉ lưu `sha256(salt+ip)`, không lưu IP thô ([NFR-S-07](nfr-spec.md)); watermark **không** chứa IP |
| I-11 | Ảnh chụp bị cắt mất watermark | Watermark lặp toàn trang, không chỉ một góc; mỗi trang có; nếu bị cắt thì vẫn còn ở phần lớn diện tích |
| I-12 | File cũ bị xoá để phi tang sau khi rò rỉ | `dossier_files` **không ghi đè**, mỗi upload là version mới; xoá chỉ qua lifecycle job có audit |

| ID | Threat | Mitigation |
|---|---|---|
| T-09 | Studio sửa file sau khi admin đã duyệt (duyệt A, publish B) | Upload bản mới ⇒ hồ sơ tự chuyển về `in_review`, link cũ **không phục vụ** nội dung mới cho tới khi duyệt lại (`DOSSIER-11`) |
| T-10 | Studio sửa `watermark_id`/`ip_hash` để che dấu vết | `document_views` chỉ ghi qua service; `audit_log` append-only + chuỗi hash; sửa trực tiếp DB bị phát hiện bởi `verify_audit_chain` |
| T-11 | Studio tự chuyển hồ sơ sang `live` không qua duyệt | Transition `in_review → live` chỉ trong route `decideDossier` yêu cầu role moderator; test `DOSSIER-03` |
| T-12 | Tráo nội dung file sau khi đã băm | `sha256` lưu cùng file; job đối chiếu định kỳ băm lại object trên storage và so với DB |

| ID | Threat | Mitigation |
|---|---|---|
| R-05 | Chối bỏ "tôi không mở tài liệu đó" khi bị phát hiện rò rỉ | `document_views` ghi nhận mỗi phiên + `audit_log` bất biến; watermark gắn danh tính người xem. Đây là bằng chứng kỹ thuật, **không phải** bằng chứng pháp lý — cần legal xác nhận giá trị sử dụng |
| R-06 | Studio chối "tôi chưa từng thu hồi link đó" | `share_links.revoked_at` + audit entry `share_link.revoke_all` có actor + thời điểm |

| ID | Threat | Mitigation |
|---|---|---|
| E-07 | IDOR: đoán `dossier_id`/`link_id` của studio khác | Mọi route quản lý kiểm `dossier.studio_id === actor`; test `cách ly studio` |
| E-08 | Leo thang qua `view_token` của người khác | `view_token` 24 byte, chỉ dùng được cho đúng `view_id`; phiên đã đóng ⇒ 410 |
| E-09 | RCE qua PDF | Không có thư viện parse PDF đầy đủ trong API process ở v1 (chỉ regex magic bytes + đếm trang). Production: parse trong worker sandbox, không trong API |
