# Product Backlog — MetaPump v1

> P01 artifact. Nguồn: [PRD](PRD-metapump.md). Mỗi story phải có: persona, MoSCoW, estimate, BDD ref, screen ref, API op.
> Story thiếu 1 trong 6 trường ⇒ không đạt **DoR**, không vào sprint.

**Estimate:** Fibonacci (1,2,3,5,8,13) — 1 point ≈ 1 ngày-người có review.
**Ưu tiên:** Must (M) = GA Phase 1 bắt buộc · Should (S) = GA nếu kịp · Could (C) = sau GA · Won't (W) = ngoài scope v1.

---

## 1. Epics

| Epic | Tên | Modules | Stories | Points | Sprint |
|---|---|---|---|---|---|
| E1 | Platform Foundation | M0 | 8 | 21 | S1 |
| E2 | Game Registry & Publish | M1, M7 | 11 | 41 | S2–S3 |
| E3 | Play Runtime & Proof-of-Play | M3 | 9 | 37 | S3–S4 |
| E4 | Version Arena | M4 | 8 | 27 | S4–S5 |
| E5 | Discovery & Portal | M2 | 6 | 17 | S2, S5 |
| E6 | Version Bond Launchpad | M5, M10 | 11 | 51 | S6–S8 |
| E7 | Rewards & Seasons | M6 | 7 | 26 | S8–S9 |
| E8 | Trust, Safety & Compliance | M8, M9 | 8 | 27 | S5, S9–S10 |
| E9 | Data Platform & Transparency | M10 | 5 | 18 | S9–S10 |
| E10 | Project Dossier (hồ sơ dự án) | M11 | 7 | 24 | S5, S9–S10 |
| **Tổng** | | | **80** | **290** | 12 sprint |

---

## 2. Stories

### E1 · Platform Foundation (M0)

| ID | Story | Persona | MoSCoW | Pts | BDD | Screen | API |
|---|---|---|---|---|---|---|---|
| MP-101 | Là một khách, tôi muốn chơi game ngay mà không đăng ký, để không bị chặn ở bước đầu. | Trang | M | 3 | PLAY-01 | SCR-02 | `startPlaySession` |
| MP-102 | Là một người chơi khách, tôi muốn nâng cấp lên ví mà giữ tiến trình, để không mất dữ liệu. | Trang | M | 5 | PLAY-02 | SCR-11 | `createAuthChallenge`, `verifyAuthSignature` |
| MP-103 | Là người dùng có ví, tôi muốn đăng nhập bằng chữ ký SIWS, để không phải nhập mật khẩu. | Khoa | M | 3 | AUTH-01 | SCR-11 | `createAuthChallenge`, `verifyAuthSignature`, `getMe` |
| MP-104 | Là người dùng, tôi muốn phiên đăng nhập tự gia hạn, để không bị logout giữa game. | Trang | M | 2 | AUTH-02 | — | `refreshSession`, `logoutSession` |
| MP-105 | Là người dùng Việt, tôi muốn giao diện tiếng Việt mặc định, để dễ dùng. | All | M | 2 | — | all | — |
| MP-106 | Là PO, tôi muốn bật/tắt tính năng theo cohort, để rollout an toàn. | — | M | 3 | OPS-01 | — | `getFeatureFlags` |
| MP-107 | Là hệ thống, tôi muốn idempotency cho mọi mutation tiền tệ, để retry không nhân đôi giao dịch. | — | M | 2 | OPS-02 | — | all mutations |
| MP-108 | Là moderator, tôi muốn audit log bất biến, để bảo vệ quyết định của mình. | Hải | M | 1 | TRUST-04 | SCR-31 | `listAuditLog` |

### E2 · Game Registry & Publish (M1, M7)

| ID | Story | Persona | MoSCoW | Pts | BDD | Screen | API |
|---|---|---|---|---|---|---|---|
| MP-201 | Là studio, tôi muốn tạo hồ sơ studio + ví nhận tiền, để bắt đầu publish. | Linh | M | 3 | PUB-01 | SCR-20 | `createStudio`, `getStudio`, `updateStudio` |
| MP-202 | Là studio, tôi muốn tạo game với metadata + 2 thumbnail, để hiển thị hấp dẫn trên portal. | Linh | M | 3 | PUB-02 | SCR-21 | `createGame`, `updateGame`, `getGame` |
| MP-203 | Là studio, tôi muốn tạo version với semver + build, để mỗi bản có danh tính riêng. | Linh | M | 3 | PUB-03 | SCR-22 | `createVersion`, `getVersion` |
| MP-204 | Là studio, tôi muốn hệ thống tự kiểm tra build (kích thước, SDK call, external request), để biết trước có bị từ chối. | Linh | M | 5 | PUB-04 | SCR-23 | `runSdkComplianceCheck` |
| MP-205 | Là studio, tôi muốn submit version lên review với changelog player-facing, để người chơi hiểu cái gì mới. | Linh | M | 3 | PUB-05 | SCR-23 | `submitVersionForReview` |
| MP-206 | Là studio, tôi muốn xem version nào đang live và rollback, để xử lý sự cố nhanh. | Minh | S | 3 | PUB-06 | SCR-24 | `publishVersion`, `rollbackVersion` |
| MP-207 | Là studio, tôi muốn A/B 2 version theo % traffic, để quyết định bằng dữ liệu. | Minh | S | 5 | PUB-07 | SCR-24 | `createAbTest`, `updateAbTest` |
| MP-208 | Là studio, tôi muốn dashboard VPH/DAU/retention theo version, để dồn team đúng chỗ. | Minh | M | 5 | — | SCR-25 | `getCreatorDashboard`, `getVersionAnalytics` |
| MP-209 | Là studio, tôi muốn xem payout statement theo kỳ, để đối soát doanh thu. | Linh | M | 3 | PAYOUT-01 | SCR-26 | `listPayouts`, `getPayout` |
| MP-210 | Là studio, tôi muốn biết vì sao rating version mới giảm, để sửa. | Linh | S | 3 | — | SCR-27 | `getVersionAnalytics` |
| MP-211 | Là studio, tôi muốn xem escrow milestone và yêu cầu giải ngân, để không bị kẹt vốn. | Linh | M | 5 | FUND-05 | SCR-28 | `getEscrow`, `requestMilestonePayout` |

### E3 · Play Runtime & Proof-of-Play (M3)

| ID | Story | Persona | MoSCoW | Pts | BDD | Screen | API |
|---|---|---|---|---|---|---|---|
| MP-301 | Là người chơi, tôi muốn game tải trong < 3s trong iframe an toàn, để không bỏ đi. | Trang | M | 5 | PLAY-03 | SCR-02 | `getVersion` |
| MP-302 | Là dev game, tôi muốn SDK ≤ 12KB với API giống Poki, để port game tốn ít thời gian. | Linh | M | 5 | PLAY-04 | — | — |
| MP-303 | Là hệ thống, tôi muốn nhận telemetry batch có chữ ký, để không tin dữ liệu thô. | — | M | 5 | PLAY-05 | — | `postTelemetryBatch` |
| MP-304 | Là hệ thống, tôi muốn chỉ tính phút khi tab hiển thị + có input, để không bị farm. | — | M | 3 | PLAY-06 | — | `postTelemetryBatch` |
| MP-305 | Là Risk Engine, tôi muốn gắn cờ session bất thường (quá nhanh, headless, ASN cluster), để loại khỏi PoPW. | — | M | 8 | PLAY-07 | SCR-31 | `getPlaySession` |
| MP-306 | Là người chơi, tôi muốn xem "đã chơi X phút được verify", để tin vào phần thưởng. | Khoa | M | 3 | — | SCR-03 | `getPlaySessionSummary`, `getPowpBreakdown` |
| MP-307 | Là người chơi, tôi muốn xem quảng cáo rewarded để nhận boost, để tiến nhanh hơn. | Trang | M | 3 | PLAY-08 | SCR-02 | — |
| MP-308 | Là người chơi mất mạng, tôi muốn event được buffer và gửi lại, để không mất tiến trình. | Trang | S | 2 | PLAY-09 | — | `postTelemetryBatch` |
| MP-309 | Là hệ thống, tôi muốn chống replay batch cũ, để không bị cộng điểm 2 lần. | — | M | 3 | PLAY-10 | — | `postTelemetryBatch` |

### E4 · Version Arena (M4)

| ID | Story | Persona | MoSCoW | Pts | BDD | Screen | API |
|---|---|---|---|---|---|---|---|
| MP-401 | Là người chơi, tôi muốn đánh giá **version cụ thể**, để phản hồi đúng bản tôi vừa chơi. | Khoa | M | 3 | RATE-01 | SCR-04 | `createRating` |
| MP-402 | Là người chơi, tôi muốn thấy trọng số đánh giá của mình và vì sao, để thấy công bằng. | Khoa | M | 2 | RATE-02 | SCR-04 | `createRating`, `getVersionScore` |
| MP-403 | Là người chưa chơi, tôi muốn bình luận không ảnh hưởng điểm, để không thao túng được. | — | M | 2 | RATE-03 | SCR-04 | `createRating` |
| MP-404 | Là hệ thống, tôi muốn phát hiện brigading và giảm trọng số batch, để bảo vệ điểm. | Hải | M | 8 | RATE-04 | SCR-31 | `listModerationQueue` |
| MP-405 | Là người chơi, tôi muốn so sánh 2 version (delta score, changelog, tag), để chọn bản tốt. | Khoa | S | 5 | RATE-05 | SCR-05 | `getVersionDiff` |
| MP-406 | Là studio, tôi muốn trả lời review 1 lần, để giải thích mà không xoá. | Linh | M | 2 | RATE-06 | SCR-04 | `replyToRating` |
| MP-407 | Là người dùng, tôi muốn report review sai, để giữ chất lượng. | Trang | S | 2 | RATE-07 | SCR-04 | `reportRating` |
| MP-408 | Là bất kỳ ai, tôi muốn verify rating snapshot bằng merkle proof, để tin số liệu không bị sửa. | Khoa | S | 3 | RATE-08 | SCR-06 | `getRatingSnapshot`, `getRatingMerkleProof` |

### E5 · Discovery & Portal (M2)

| ID | Story | Persona | MoSCoW | Pts | BDD | Screen | API |
|---|---|---|---|---|---|---|---|
| MP-501 | Là người chơi, tôi muốn thấy "version mới" và "trending" trên home, để luôn có cái mới. | Trang | M | 3 | — | SCR-01 | `listGames`, `listGameVersions` |
| MP-502 | Là người chơi, tôi muốn tìm game theo tên/tag, gõ không dấu vẫn ra, để tìm nhanh. | Trang | M | 3 | DISC-01 | SCR-01 | `listGames` |
| MP-503 | Là người chơi, tôi muốn game card hiện version + điểm verified, để chọn game chất lượng. | Khoa | M | 2 | DISC-02 | SCR-01 | `listGames` |
| MP-504 | Là người chơi, tôi muốn trang game có timeline version + chart VPH, để hiểu lịch sử game. | Khoa | M | 3 | — | SCR-03 | `getGame`, `listGameVersions` |
| MP-505 | Là người dùng, tôi muốn landing page riêng cho mỗi version, để share lên mạng xã hội. | Linh | S | 3 | — | SCR-07 | `getVersion` |
| MP-506 | Là editor, tôi muốn tạo collection (curation), để làm bộ nội dung SEO. | — | C | 3 | — | SCR-08 | `listCollections` |

### E6 · Version Bond Launchpad (M5, M10)

| ID | Story | Persona | MoSCoW | Pts | BDD | Screen | API |
|---|---|---|---|---|---|---|---|
| MP-601 | Là studio tier Silver+, tôi muốn tạo launch cho version đã approved, để huy động vốn cho bản cập nhật. | Minh | M | 5 | FUND-01 | SCR-09 | `createLaunch`, `getLaunch` |
| MP-602 | Là nhà đầu tư, tôi muốn xem giá thực trả sau phí + price impact trước khi mua, để không bị bất ngờ. | Khoa | M | 5 | FUND-02 | SCR-10 | `quoteBuy` |
| MP-603 | Là nhà đầu tư, tôi muốn biết nếu bán ngay thì nhận bao nhiêu (sau exit fee), để hiểu rủi ro. | Khoa | M | 3 | FUND-03 | SCR-10 | `quoteSell` |
| MP-604 | Là nhà đầu tư mới (chưa chơi), tôi muốn biết mình bị giới hạn 24h đầu, và cách mở khoá, để không thấy bị lừa. | Khoa | M | 3 | FUND-04 | SCR-10 | `getLaunch` |
| MP-605 | Là hệ thống, tôi muốn enforce play-gate + epoch cap **on-chain**, để không thể bypass qua API. | — | M | 8 | FUND-04 | — | `prepareBuyTransaction` |
| MP-606 | Là nhà đầu tư, tôi muốn ký mua trong ví của mình (không qua server), để không phải tin tưởng lưu ký. | Khoa | M | 3 | FUND-02 | SCR-10 | `prepareBuyTransaction`, `postTransactionSignature` |
| MP-607 | Là nhà đầu tư, tôi muốn theo dõi tiến độ curve + phân bố holder, để đánh giá rủi ro. | Khoa | M | 3 | — | SCR-10 | `getLaunchHolders`, `listLaunchTrades` |
| MP-608 | Là hệ thống, tôi muốn tự động graduate sang pool khi đủ điều kiện, để có thanh khoản thật. | — | M | 5 | FUND-06 | SCR-10 | indexer → `getLaunch` |
| MP-609 | Là nhà đầu tư, tôi muốn được refund nếu studio fail Milestone 0, để giảm rủi ro bị bỏ rơi. | Khoa | M | 5 | FUND-07 | SCR-12 | `requestRefund` |
| MP-610 | Là nhà đầu tư, tôi muốn xem mọi giải ngân escrow công khai, để kiểm chứng tiền đi đâu. | Khoa | M | 3 | — | SCR-12 | `getEscrow`, `listEscrowMilestones` |
| MP-611 | Là hệ thống, tôi muốn indexer idempotent + chống reorg, để số liệu không nhảy. | — | M | 8 | OPS-03 | — | — |

### E7 · Rewards & Seasons (M6)

| ID | Story | Persona | MoSCoW | Pts | BDD | Screen | API |
|---|---|---|---|---|---|---|---|
| MP-701 | Là người chơi, tôi muốn thấy quest của season và tiến độ, để có mục tiêu. | Trang | M | 3 | REWARD-01 | SCR-13 | `listQuests`, `getQuest` |
| MP-702 | Là người chơi, tôi muốn quest "thử version mới" được tính tự động khi chơi đủ phút, để không phải khai báo. | Khoa | M | 5 | REWARD-02 | SCR-13 | `completeQuest` |
| MP-703 | Là người chơi, tôi muốn biết chính xác vì sao nhận X điểm (breakdown), để không thấy hộp đen. | Khoa | M | 3 | REWARD-03 | SCR-14 | `getRewardSummary`, `getPowpBreakdown` |
| MP-704 | Là người chơi, tôi muốn claim thưởng theo tuần và gộp nhiều tuần, để phí thấp. | Khoa | M | 5 | REWARD-04 | SCR-14 | `prepareClaim`, `getClaimStatus` |
| MP-705 | Là PO, tôi muốn emission chỉ mở khi version đạt milestone, để không tài trợ game rác. | — | M | 5 | REWARD-05 | — | `getSeasonRewards` |
| MP-706 | Là hệ thống, tôi muốn cap reward theo (player, version), để không farm 1 game mãi. | — | M | 3 | REWARD-06 | — | `getSeasonRewards` |
| MP-707 | Là hệ thống, tôi muốn phát hiện multi-account, để chỉ trả 1 identity/tín hiệu. | — | M | 2 | REWARD-07 | SCR-31 | `listModerationQueue` |

### E8 · Trust, Safety & Compliance (M8, M9)

| ID | Story | Persona | MoSCoW | Pts | BDD | Screen | API |
|---|---|---|---|---|---|---|---|
| MP-801 | Là moderator, tôi muốn hàng đợi hợp nhất (game/version/review/dispute), để không bỏ sót. | Hải | M | 3 | TRUST-01 | SCR-30 | `listModerationQueue`, `getModerationCase` |
| MP-802 | Là moderator, tôi muốn quyết định kèm evidence pack, để bảo vệ quyết định sau 6 tháng. | Hải | M | 3 | TRUST-02 | SCR-30 | `decideModerationCase` |
| MP-803 | Là compliance, tôi muốn takedown tức thời có audit, để xử lý nội dung vi phạm. | Vy | M | 3 | TRUST-03 | SCR-30 | `takedownContent`, `listAuditLog` |
| MP-804 | Là creator, tôi muốn khiếu nại số liệu VPH, để được xem xét. | Linh | S | 3 | TRUST-05 | SCR-29 | `createPayoutDispute`, `getPayoutDispute` |
| MP-805 | Là creator, tôi muốn nhận USDC payout theo kỳ, để có tiền mặt. | Linh | M | 5 | PAYOUT-02 | SCR-26 | `requestPayout`, `listPayouts` |
| MP-806 | Là người dùng, tôi muốn embedded wallet không lưu private key server, để tin tưởng. | Trang | M | 5 | — | SCR-11 | — |
| MP-807 | Là người chơi, tôi muốn xem số dư và lịch sử nhận thưởng, để đối soát. | Khoa | M | 2 | — | SCR-15 | `getWalletBalance`, `listWalletTransactions` |
| MP-808 | Là compliance, tôi muốn KYC gate theo ngưỡng payout, để tuân thủ. | Vy | M | 3 | — | SCR-26 | `getKycStatus` |

### E9 · Data Platform & Transparency (M10)

| ID | Story | Persona | MoSCoW | Pts | BDD | Screen | API |
|---|---|---|---|---|---|---|---|
| MP-901 | Là public, tôi muốn API minh bạch mọi trade của bond, để tự kiểm chứng. | Khoa | M | 3 | OPS-04 | SCR-12 | `listLaunchTrades` |
| MP-902 | Là public, tôi muốn xem mọi snapshot rating + root, để verify merkle. | Khoa | S | 3 | RATE-08 | SCR-06 | `getRatingSnapshot` |
| MP-903 | Là analyst, tôi muốn funnel & cohort theo version trong ClickHouse, để tối ưu. | Minh | M | 5 | — | SCR-25 | `getVersionAnalytics` |
| MP-904 | Là on-call, tôi muốn health/readiness rõ ràng, để xử lý sự cố. | — | M | 2 | OPS-05 | — | `getHealth`, `getReadiness` |
| MP-905 | Là PO, tôi muốn dashboard DORA + doc-drift, để biết quá trình có khoẻ. | — | S | 5 | — | SCR-32 | — |

---


### E10 · Project Dossier (M11)

| ID | Story | Persona | MoSCoW | Pts | BDD | Screen | API |
|---|---|---|---|---|---|---|---|
| MP-1001 | Là chủ studio, tôi muốn tạo tài liệu cho một game và upload PDF, để nhà đầu tư đọc được white paper công nghệ. | Minh | M | 5 | DOSSIER-01 | SCR-33 | `createDossier`, `uploadDossierFile` |
| MP-1002 | Là moderator, tôi muốn duyệt tài liệu trước khi nó được chia sẻ, để không có tài liệu sai công khai dưới tên nền tảng. | — | M | 3 | DOSSIER-02 | SCR-36 | `listDossierModerationQueue`, `decideDossier` |
| MP-1003 | Là chủ studio, tôi muốn tạo link chia sẻ public/email/private, để kiểm soát ai xem được tài liệu. | Minh | M | 5 | DOSSIER-03 | SCR-34 | `createDossierShareLink` |
| MP-1004 | Là chủ studio, tôi muốn mọi trang đều in email + mã phiên của người xem, để nếu tài liệu bị rò thì biết ai đã mở. | Minh | M | 5 | DOSSIER-04 | SCR-35 | `openDossierShare` |
| MP-1005 | Là chủ studio, tôi muốn thu hồi mọi link trong một thao tác, để giới hạn thiệt hại khi phát hiện rò rỉ. | Minh | M | 2 | DOSSIER-05 | SCR-34 | `revokeDossierShareLink`, `revokeAllDossierLinks` |
| MP-1006 | Là moderator, tôi muốn tra từ mã watermark ra email và phiên xem, để xử lý khi có rò rỉ. | Khoa | M | 3 | DOSSIER-06 | SCR-36 | `traceDossierWatermark` |
| MP-1007 | Là chủ studio, tôi muốn xem ai đã đọc trang nào và bao lâu, để biết nhà đầu tư quan tâm phần nào. | Minh | S | 2 | DOSSIER-07 | SCR-34 | `getDossierAnalytics` |

## 3. Sprint allocation (chi tiết: [roadmap](../07-delivery/roadmap.md))

| Sprint | Trọng tâm | Stories | Gate |
|---|---|---|---|
| S0 | Kickoff, ADR-0001..0006, prototype P02 | — | P01 + P02 sign-off |
| S1 | Foundation: auth, guest, i18n, flags, audit | MP-101…108 | P03 sign-off (core) |
| S2 | Registry + publish wizard + SDK check | MP-201…204, MP-501, MP-502 | — |
| S3 | Play runtime + SDK + telemetry + risk v1 | MP-301…304, MP-205, MP-209 | P03 sign-off (play) |
| S4 | Version Arena + brigading | MP-401…404, MP-305, MP-306 | — |
| S5 | Discovery polish, moderation v1, merkle anchor | MP-503…505, MP-801…803, MP-407, MP-408 | P05 sign-off (off-chain) |
| S6 | Curve program: create/quote/buy/sell + tests | MP-601, MP-602, MP-605, MP-606 | P03 sign-off (launchpad) |
| S7 | Escrow + graduation + indexer | MP-607, MP-608, MP-611, MP-210 | Audit #1 |
| S8 | Refund, creator console, season engine | MP-609, MP-610, MP-208, MP-701, MP-702 | P05 sign-off (on-chain) |
| S9 | Claim, payouts, KYC, transparency | MP-703…706, MP-805, MP-901, MP-902 | — |
| S10 | Sybil v2, disputes, A/B, analytics | MP-707, MP-804, MP-207, MP-903 | P06 staging |
| S11 | Hardening, load test, audit remediation | MP-904, MP-905, MP-806…808 | **GA Phase 1** |
| S12 | Buffer + GA Phase 2 prep | MP-506, backlog refinement | Go-live gate |

---

## 4. Traceability: REQ → Story → Screen → API

| REQ | Stories | Screens | API ops |
|---|---|---|---|
| REQ-M0-001 | MP-103 | SCR-11 | `createAuthChallenge`, `verifyAuthSignature` |
| REQ-M0-002 | MP-101, MP-102 | SCR-02, SCR-11 | `startPlaySession`, `verifyAuthSignature` |
| REQ-M0-003 | MP-105 | all | — |
| REQ-M0-004 | MP-106 | — | `getFeatureFlags` |
| REQ-M0-005 | MP-107 | — | all mutations |
| REQ-M0-006 | MP-108 | SCR-31 | `listAuditLog` |
| REQ-M1-001 | MP-201 | SCR-20 | `createStudio`, `updateStudio` |
| REQ-M1-002 | MP-202, MP-203 | SCR-21, SCR-22 | `createGame`, `createVersion` |
| REQ-M1-003 | MP-203 | SCR-22 | `createVersion` (bundle hash) |
| REQ-M1-004 | MP-204 | SCR-23 | `runSdkComplianceCheck` |
| REQ-M1-005 | MP-205, MP-206 | SCR-23, SCR-24 | `submitVersionForReview`, `publishVersion` |
| REQ-M1-006 | MP-206 | SCR-24 | `rollbackVersion` |
| REQ-M1-007 | MP-506 (Won't v1 — xem Q-04) | — | — |
| REQ-M1-008 | MP-205 | SCR-23 | `submitVersionForReview` |
| REQ-M7-002 | MP-204, MP-205 | SCR-23 | `runSdkComplianceCheck`, `submitVersionForReview` |
| REQ-M2-001 | MP-501 | SCR-01 | `listGames`, `listGameVersions` |
| REQ-M2-002 | MP-502 | SCR-01 | `listGames` (q param) |
| REQ-M2-003 | MP-503 | SCR-01 | `listGames` |
| REQ-M2-004 | MP-504 | SCR-03 | `getGame`, `listGameVersions` |
| REQ-M2-005 | MP-506 | SCR-08 | `listCollections` |
| REQ-M2-006 | MP-505 | SCR-07 | `getVersion` |
| REQ-M2-007 | MP-503 | SCR-01 | `listGames` (lọc theo region policy) |
| REQ-M3-001 | MP-301 | SCR-02 | `getVersion` |
| REQ-M3-002 | MP-302 | — | — (SDK package) |
| REQ-M3-003 | MP-303 | — | `postTelemetryBatch` |
| REQ-M3-004 | MP-307 | SCR-02 | — |
| REQ-M3-005 | MP-305 | SCR-31 | `getPlaySession` |
| REQ-M3-006 | MP-304 | — | `postTelemetryBatch` |
| REQ-M3-007 | MP-308, MP-309 | — | `postTelemetryBatch` |
| REQ-M4-001 | MP-401 | SCR-04 | `createRating` |
| REQ-M4-002 | MP-402 | SCR-04 | `getVersionScore` |
| REQ-M4-003 | MP-403 | SCR-04 | `createRating` |
| REQ-M4-004 | MP-408 | SCR-06 | `getRatingSnapshot` |
| REQ-M4-005 | MP-404 | SCR-31 | `listModerationQueue` |
| REQ-M4-006 | MP-405 | SCR-05 | `getVersionDiff` |
| REQ-M4-007 | MP-406 | SCR-04 | `replyToRating` |
| REQ-M4-008 | MP-408 | SCR-06 | `getRatingMerkleProof` |
| REQ-M4-009 | MP-501 | SCR-01 | `listPlayerLeaderboard` |
| REQ-M4-010 | MP-402 (`Could` — media đính kèm, sau GA) | SCR-04 | `createRating` (field media bật sau) |
| REQ-M5-001 | MP-601 | SCR-09 | `createLaunch` |
| REQ-M5-002 | MP-601 | SCR-09 | `createLaunch` (tier check) |
| REQ-M5-003 | MP-602, MP-603 | SCR-10 | `quoteBuy`, `quoteSell` |
| REQ-M5-004 | MP-604, MP-605 | SCR-10 | `prepareBuyTransaction` |
| REQ-M5-005 | MP-608 | SCR-10 | `getLaunch` |
| REQ-M5-006 | MP-610, MP-211 | SCR-12, SCR-28 | `getEscrow`, `requestMilestonePayout` |
| REQ-M5-007 | MP-609 | SCR-12 | `requestRefund` |
| REQ-M5-008 | MP-607 | SCR-10 | `getLaunchHolders` |
| REQ-M5-009 | MP-602, MP-606 | SCR-10 | `quoteBuy`, `prepareBuyTransaction` (không hỗ trợ fiat) |
| REQ-M5-010 | MP-607 | SCR-10 | `getLaunch` (snipe_risk) |
| REQ-M6-001 | MP-703 | SCR-14 | `getPowpBreakdown` |
| REQ-M6-002 | MP-701, MP-702 | SCR-13 | `listQuests`, `completeQuest` |
| REQ-M6-003 | MP-704 | SCR-14 | `prepareClaim` |
| REQ-M6-004 | MP-705 | — | `getSeasonRewards` |
| REQ-M6-005 | MP-704 | SCR-14 | `getClaimStatus` |
| REQ-M6-006 | MP-703 | SCR-14 | `getRewardSummary` |
| REQ-M6-007 | MP-701 | SCR-13 | `listQuests` |
| REQ-M6-008 | MP-707 | SCR-31 | `listModerationQueue` |
| REQ-M7-001 | MP-208 | SCR-25 | `getCreatorDashboard` |
| REQ-M7-003 | MP-207 | SCR-24 | `createAbTest` |
| REQ-M7-004 | MP-209 | SCR-26 | `listPayouts`, `getPayout` |
| REQ-M7-005 | MP-210 | SCR-27 | `getVersionAnalytics` |
| REQ-M7-006 | MP-211 | SCR-28 | `getEscrow`, `requestMilestonePayout` |
| REQ-M8-001 | MP-801 | SCR-30 | `listModerationQueue` |
| REQ-M8-002 | MP-803 | SCR-30 | `takedownContent` |
| REQ-M8-004 | MP-804 | SCR-29 | `createPayoutDispute` |
| REQ-M8-003 | MP-801, MP-802 | SCR-30 | `listModerationQueue`, `decideModerationCase` (AI pre-classify + human confirm) |
| REQ-M8-005 | MP-903 | SCR-25 | `getVersionAnalytics` (số liệu cho transparency report) |
| REQ-M9-001 | MP-806 | SCR-11 | — |
| REQ-M9-002 | MP-805 | SCR-26 | `requestPayout` |
| REQ-M9-003 | MP-704 | SCR-14 | `prepareClaim` |
| REQ-M9-005 | MP-806 | SCR-11 | — |
| REQ-M9-004 | MP-805 | SCR-26 | `requestPayout`, `listPayouts` (sổ cái kép + đối soát on-chain hằng ngày) |
| REQ-M10-001 | MP-611 | — | — |
| REQ-M10-002 | MP-607 | SCR-10 | `listLaunchTrades` |
| REQ-M10-003 | MP-903 | SCR-25 | `getVersionAnalytics` |
| REQ-M10-004 | MP-901, MP-902 | SCR-12, SCR-06 | `listLaunchTrades`, `getRatingSnapshot` |
| REQ-M10-005 | MP-611 | — | — |
| REQ-M11-001 | MP-1001 | SCR-33 | `createDossier` |
| REQ-M11-002 | MP-1001 | SCR-33 | `uploadDossierFile` |
| REQ-M11-003 | MP-1002 | SCR-36 | `listDossierModerationQueue`, `decideDossier` |
| REQ-M11-004 | MP-1003 | SCR-34 | `createDossierShareLink` |
| REQ-M11-005 | MP-1003 | SCR-34 | `createDossierShareLink` (passcode/expiry/max_views) |
| REQ-M11-006 | MP-1003 | SCR-34 | `createDossierShareLink` |
| REQ-M11-007 | MP-1004 | SCR-35 | `openDossierShare` |
| REQ-M11-008 | MP-1006 | SCR-36 | `traceDossierWatermark` |
| REQ-M11-009 | MP-1005 | SCR-34 | `revokeAllDossierLinks` |
| REQ-M11-010 | MP-1003 | SCR-34 | `createDossierShareLink` (download_allowed) |
| REQ-M11-011 | MP-1007 | SCR-34 | `getDossierAnalytics` |
| REQ-M11-012 | MP-1001 | SCR-37 | `getPublicGameDossier` |
| REQ-M11-013 | MP-1004 (phương án B hoãn — [ADR-0018](../08-adr/ADR-0018-document-drm-posture.md)) | SCR-35 | — |

**Kiểm tra (CI `scripts/check_req_mapping.py` + `scripts/check_traceability.py`):** 90 REQ trong PRD, tất cả đều có dòng mapping · **80 story / 290 điểm** · 32 screen (SCR-01…15, 20…32, 33…37) · 90 API operation. Không REQ nào mồ côi. Các REQ ngoài scope được đánh dấu rõ: REQ-M1-007 (`Won't` v1 — Q-04), REQ-M4-010 (`Could`), REQ-M11-013 (`Could` — quyết ở ADR-0018).

---

## 4b. BDD scenario coverage (79 kịch bản, sinh từ backlog)

Mỗi kịch bản BDD có ID và được tham chiếu ở đây. CI (`scripts/check_bdd.py`) fail nếu một ID không xuất hiện trong tài liệu khác ngoài file feature.

| Feature file | Scenarios | Story mapping |
|---|---|---|
| [`play.feature`](bdd/play.feature) | PLAY-02 (nâng cấp guest), PLAY-11 (rewarded ad) | MP-102, MP-307 |
| [`play.feature`](bdd/play.feature) | PLAY-01, 03, 04, 05, 06, 07, 09, 10 | MP-101, 301, 302, 303, 304, 305, 308, 309 |
| [`auth.feature`](bdd/auth.feature) | AUTH-01, AUTH-02, AUTH-03 (nonce hết hạn), AUTH-04 (refresh bị thu hồi khi dùng lại), AUTH-05 (idempotency), AUTH-06 (audit bất biến) | MP-103, MP-104, MP-107, MP-108 |
| [`publish.feature`](bdd/publish.feature) | PUBLISH-01, PUBLISH-02, PUBLISH-03 (thiếu SDK event), PUBLISH-04 (external request), PUBLISH-05 (canary), PUBLISH-06 (auto rollback), PUBLISH-07 (A/B), PUBLISH-08 (invalid state) | MP-203, MP-204, MP-205, MP-206, MP-207 |
| [`rate.feature`](bdd/rate.feature) | RATE-01..08 | MP-401..408 |
| [`fund.feature`](bdd/fund.feature) | FUND-01..07, FUND-08 (cảnh báo snipe risk), FUND-09 (không fiat on-ramp), FUND-10 (indexer reorg) | MP-601..611 |
| [`reward.feature`](bdd/reward.feature) | REWARD-01..07, REWARD-08 (không tap-to-earn vô hạn), REWARD-09 (claim hết hạn) | MP-701..707 |
| [`trust.feature`](bdd/trust.feature) | TRUST-01..05, TRUST-06 (KYC theo ngưỡng), TRUST-07 (đối soát sổ cái kép), TRUST-08 (không lưu private key) | MP-801..808 |
| [`ops.feature`](bdd/ops.feature) | OPS-01..06 | MP-106, MP-107, MP-611, MP-901, MP-904, MP-905 |
| [`dossier.feature`](bdd/dossier.feature) | DOSSIER-01 (upload + gửi duyệt), DOSSIER-02 (không phải PDF), DOSSIER-03 (studio không tự duyệt), DOSSIER-04 (public vẫn watermark), DOSSIER-05 (cần email + mã), DOSSIER-06 (không dò được danh sách mời), DOSSIER-07 (chặn email), DOSSIER-08 (hết hạn theo thời điểm), DOSSIER-09 (kill switch), DOSSIER-10 (truy ngược watermark), DOSSIER-11 (upload mới phải duyệt lại), DOSSIER-12 (hồ sơ công khai không lộ link) | MP-1001..1007 |

## 5. Won't (v1) — ghi lại để không quên

| ID | Mô tả | Lý do | Xem lại khi |
|---|---|---|---|
| MP-W1 | Self-host bundle (CDN riêng studio) | Tăng bề mặt tấn công, phức tạp CSP | Sau GA, nếu ≥ 30 studio yêu cầu |
| MP-W2 | Multiplayer realtime | Không cần để chứng minh mô hình | GA Phase 2 |
| MP-W3 | Native mobile app | App store chặn token | Web-first |
| MP-W4 | Fiat on-ramp bằng thẻ | Chargeback + quy định | Khi có đối tác licensed |
| MP-W5 | Governance DAO cho treasury | Chưa có cộng đồng đủ lớn; multisig đủ tốt | Sau 12 tháng vận hành |
| MP-W6 | Marketplace bán bond thứ cấp trước graduation | Vấn đề pháp lý phức tạp | Sau legal opinion |
| MP-W7 | Render PDF thành ảnh ở server để đốt watermark vào pixel | Tốn storage/CPU, mất text layer; overlay đủ cho mục tiêu "truy được nguồn" | Khi có ≥ 5 vụ rò rỉ, hoặc khi nhà đầu tư yêu cầu ([ADR-0018](../08-adr/ADR-0018-document-drm-posture.md)) |
