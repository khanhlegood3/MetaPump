# Đối chiếu sản phẩm tham chiếu: Poki · arena.io · pump.fun · Notcoin

> Mục đích: nêu rõ **học gì** và **không copy gì**. Mỗi mục "không copy" phải có cơ chế thay thế trong MetaPump, nếu không ⇒ đó là lỗ hổng thiết kế.

---

## 1. Poki — chuẩn mực phân phối web game

### Học
- **Curation có chủ đích, giới hạn số release/ngày** ⇒ mỗi game có cơ hội thật. MetaPump áp dụng: slot release theo tuần (mặc định 40/game-free, 4 bond-launch).
- **SDK tối giản, đúng 5 hàm** (`gameLoadingFinished`, `gameplayStart`, `gameplayStop`, `commercialBreak`, `rewardedBreak`) + `measure()`. MetaPump dùng **tập con tương thích** để giảm chi phí port (xem A-03 — rủi ro legal).
- **Yêu cầu kỹ thuật rõ ràng, tự kiểm được**: initial download ≤ 8MB (khuyến nghị 5MB), 16:9 canvas scale, incognito-safe (`localStorage` trong try/catch), **chặn external request** (bundle fonts/assets), không splash/outgoing link, không thông báo "tắt adblock". ⇒ MetaPump biến những điều này thành **automated SDK compliance check** (REQ-M1-004), fail ⇒ không cho submit.
- **Revenue model dễ hiểu**: 100% doanh thu nếu traffic tự mang, 50/50 nếu Poki mang traffic. MetaPump dùng cấu trúc tương tự nhưng minh bạch hoá bằng log đối soát: 70/30 mặc định + 100% self-sourced.
- **Playtest & Player Fit Test trước khi release**: đo chất lượng với người thật trước khi đẩy traffic. MetaPump: **canary 5% traffic** trong 48h trước khi "live".
- **Game events & funnel** (`start/complete/fail`, `visible/interact`) để đo mất mát ở đâu. MetaPump bổ sung `version_id` vào mọi event.

### Không copy
| Điểm của Poki | Vì sao không copy | MetaPump thay bằng |
|---|---|---|
| **Đóng, mời mới được vào** | Chặn dev SEA, không scale | Mở nhưng theo **tier** + automated QA; permissioned chỉ ở tầng *bond launch* |
| **Web exclusivity** | Dev không thể đa dạng doanh thu | Không bắt exclusive; bù bằng **version-first traffic** + reward cho player đến từ MetaPump |
| **Chỉ ads, không IAP** | ARPDAU thấp cho game có chiều sâu | Ads + IAP + bond + subscription |
| **Không có dữ liệu chất lượng công khai** | Creator không học được gì | Version score + VPH + retention công khai theo version |

---

## 2. arena.io — trải nghiệm & đánh giá theo **phiên bản**

### Học
- Đơn vị review là **build/version**, không phải "game" ⇒ phản ánh đúng việc game thay đổi theo thời gian. MetaPump lấy đây làm **đơn vị kinh tế gốc** (đi xa hơn arena.io: version có curve + escrow riêng).
- **Snapshot/version compare**: người chơi thấy rõ "cái gì đã đổi" giữa 2 build. MetaPump: REQ-M4-006 diff view với changelog + delta score + delta retention.
- **Cộng đồng như lớp QA**: rating sớm phát hiện regression. MetaPump: nếu rating version mới giảm > 0.5 trong 48h ⇒ auto-alert creator + có thể auto-rollback (REQ-M1-006).

### Không copy
| Điểm | Vấn đề | Thay bằng |
|---|---|---|
| Rating không gắn với hành vi chơi | Review bomb, review mua | **Trọng số PoPW** + brigading detection + merkle anchor |
| Không có hệ quả kinh tế | Rating không tạo động lực cho creator cải thiện | Version Score là **điều kiện mở emission** và **tín hiệu cho nhà đầu tư bond** |
| Chỉ desktop-focused | Bỏ lỡ mobile | Mobile-first, guest mode |

---

## 3. pump.fun — launch & minh bạch giao dịch

### Học
- **Zero-friction launch**: không cần code, không cần liquidity ban đầu, token có giá ngay lập tức.
- **Constant-product curve với virtual reserves** (≈ 30 SOL / 1.073B token; ~793M bán trên curve; graduate ~85 SOL real ⇒ ~$69k MC khi SOL=$110). Công thức `Price = (SOL_reserves + virtual_SOL)/(token_reserves + virtual_tokens)`; `x·y=k`.
- **Không có LP position của creator trên curve** ⇒ không có "rug pull thanh khoản" theo nghĩa cổ điển; rủi ro chuyển sang **tập trung nguồn cung**.
- **Minh bạch realtime**: mọi trade on-chain, ai cũng xem được tiến độ curve.
- **Graduation** là sự kiện có ý nghĩa (curve đóng, pool thật mở).

### Không copy — và đây là phần quan trọng nhất của PRD
| Vấn đề của pump.fun | Bằng chứng | MetaPump thay bằng |
|---|---|---|
| **Bot snipe giây đầu rồi xả** | Tốc độ block + ai nhanh hơn thắng; người thật luôn mua giá cao hơn | **Play-gate 24h đầu**: ví phải có ≥ 10 phút play verified mới được mua; **epoch cap 0.5% curve/10'**; **Tier-based early access window** (Tier 3 mở trước 30') |
| **~98% token chết trên curve** | 1.0–1.4% graduate | **Permissioned launch** (chỉ studio có track record) + **Milestone 0 bắt buộc** (build phải live trước khi mở bán) ⇒ giảm launch rác; không hứa graduation |
| **Creator không có cam kết giao hàng** | Không ràng buộc | **Escrow theo milestone** — SOL huy động không vào ví creator cho tới khi milestone verified; **refund path** nếu fail M0 trong 14 ngày |
| **Toàn bộ supply bán ngay, creator có thể xả** | Cấu trúc đơn giản | **Creator allocation vest theo play** (không tồn tại nếu không có VPH) ⇒ loại bỏ "unlock cliff xả" |
| **Exit fee thấp (1%)** | Xả gần như miễn phí | **Exit fee động 4%** trong 72h đầu hoặc ví Tier thấp; **100% vào Player Reward Pool** (không vào protocol) ⇒ bot xả = trợ cấp player |
| **Không có tiện ích** | Memecoin thuần | Bond gắn với **revenue share có điều kiện** của version + quyền ưu tiên chơi beta |

> Ghi chú pháp lý: bỏ hẳn ngôn ngữ "memecoin" khỏi sản phẩm. Bond được mô tả là *quyền nhận phần doanh thu có điều kiện của một phiên bản phần mềm*, có geo-fence, không marketing lợi nhuận ([ADR-0011](../08-adr/ADR-0011-legal-posture.md)).

---

## 4. Notcoin — vòng lặp kinh tế & tương tác cộng đồng

### Học
- **Zero-friction entry** (không ví, không cài app) ⇒ 35–40M người dùng. MetaPump: guest mode + embedded wallet tạo sau.
- **Fair distribution, không private sale**: ~78–96% supply về cộng đồng. MetaPump: 20% supply của mỗi bond là **Player Reward Pool**, không bán được, chỉ trả cho play verified.
- **Energy/limit để chống bot + chống lạm phát**: energy bar giới hạn tap. MetaPump: **epoch cap** + **PoPW** + **quest có nội dung**.
- **Staking for tiers** để mở quyền lợi. MetaPump: **Tier từ PoPW lịch sử** (không cần stake tiền) + tier mở early access window.
- **Explore-to-earn** giữ người dùng sau TGE. MetaPump: "try new version" quest — tương đương explore nhưng đo bằng play.

### Không copy
| Vấn đề | Vì sao | Thay bằng |
|---|---|---|
| **Tap-to-earn không gắn chất lượng** | Reward cho hành vi vô nghĩa; sau TGE người dùng rời đi | Emission chỉ mở khi version đạt **Traction Milestone**; quest yêu cầu *chơi version mới* |
| **Airdrop 1 lần, xả mạnh sau TGE** | Người nhận bán ngay, giá sập | **Vest theo season** + claim tuần + hạn 90 ngày; reward nhỏ & lặp lại |
| **Sybil bằng multi-account** | Phổ biến | Device graph + funding graph + behavior clustering; 1 identity/tín hiệu |
| **Inflation không kiểm soát** | Emission vô hạn làm loãng | Season budget cố định, phần dư quay lại treasury, không đốt mù |
| **Token là sản phẩm** | Không có giá trị ngoài đầu cơ | Token là **phương tiện**; sản phẩm là VPH và game hay |

---

## 5. Bảng tổng hợp: cơ chế học được → requirement

| Học từ | Cơ chế MetaPump | Requirement |
|---|---|---|
| Poki | SDK compliance automated | REQ-M1-004 |
| Poki | Curation theo slot | REQ-M2-006 |
| Poki | Revenue share minh bạch | §8 PRD |
| arena.io | Version diff & compare | REQ-M4-006 |
| arena.io | Rating theo build | REQ-M4-001 |
| pump.fun | Constant-product curve, virtual reserves | [tokenomics §3](../05-contracts/tokenomics.md#3-version-bond-curve) |
| pump.fun | Graduation → pool | REQ-M5-005 |
| pump.fun | Realtime transparency | REQ-M10-004 |
| *(chống pump.fun)* | Play-gate + epoch cap | REQ-M5-004, [anti-abuse §2](../09-tokenomics/anti-abuse-design.md) |
| *(chống pump.fun)* | Escrow theo milestone | REQ-M5-006 |
| *(chống pump.fun)* | Creator vest theo play | [tokenomics §4](../05-contracts/tokenomics.md#4-phân-bổ-supply--vesting-theo-play) |
| Notcoin | Zero-friction entry | REQ-M0-002 |
| Notcoin | Community allocation | §3.3 Player Reward Pool |
| Notcoin | Season + quest | REQ-M6-003, REQ-M6-007 |
| *(chống Notcoin)* | Milestone-gated emission | REQ-M6-004 |
| *(chống Notcoin)* | Sybil resistance | REQ-M6-008 |
