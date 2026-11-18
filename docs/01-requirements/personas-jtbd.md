# Personas & Jobs-To-Be-Done — MetaPump

> P01 artifact. Mỗi persona phải xuất hiện trong ≥ 1 user story của [backlog](backlog.md), nếu không ⇒ xoá persona.
> Mỗi persona có **anti-persona** để tránh thiết kế cho người không tồn tại.

---

## P1 · Linh — Indie developer (27, TP.HCM)

*"Mình làm game một mình. Mình không cần VC, mình cần biết tháng sau có tiền trả tiền nhà."*

| | |
|---|---|
| Bối cảnh | 3 năm làm hyper-casual, đã ship 4 game trên 2 portal nước ngoài; thu nhập ads ~$600–1.400/tháng, biến động mạnh |
| Công cụ | Unity WebGL / Phaser, Git, Photoshop cơ bản; không biết Rust/Anchor |
| Thiết bị | Laptop Windows + điện thoại Android tầm trung để test |
| Kiến thức crypto | Thấp — có ví Phantom vì bạn rủ, chưa từng ký tx ngoài swap |
| **JTBD** | *Khi tôi có một bản cập nhật lớn, tôi muốn huy động được một khoản nhỏ (5–20 SOL) để thuê artist, để version đó đủ đẹp để cạnh tranh.* |
| | *Khi tôi publish version mới, tôi muốn biết ngay version đó tốt hơn hay tệ hơn version trước, để không tiêu 3 tuần vào sai hướng.* |
| Đau | (1) Portal trả tiền chậm/không minh bạch. (2) Review portal bị bomb bởi người chưa chơi. (3) Không có kênh huy động vốn nhỏ. (4) Sợ "token hoá" làm loãng thương hiệu. |
| Sợ nhất | Ký một tx làm mất ví; bị gọi là "rug" vì hiểu sai cơ chế |
| Success | Version mới đạt 10k VPH trong 30 ngày, huy động được 15 SOL, nhận USDC đúng ngày |
| Câu nói dùng cho thiết kế | *"Đừng bắt mình đọc whitepaper. Cho mình thấy mình nhận được bao nhiêu, khi nào."* |
| **Anti-persona** | Dev đến chỉ để airdrop-farm (tạo 50 game rác). Không phục vụ — chặn bằng permissioned launch + milestone gate. |

**Hệ quả thiết kế:** Creator Console phải có 1 màn hình duy nhất trả lời "tháng này tôi được bao nhiêu, khi nào" (M7-004); publish wizard phải chạy SDK check **trước** khi bắt ký tx; không được đặt thuật ngữ "bonding curve" làm nhãn chính — dùng "bán theo đợt" + tooltip.

---

## P2 · Minh — Studio lead (34, Đà Nẵng)

*"Tôi có 3 game live. Vấn đề không phải tiền, mà là dồn 12 người vào đâu."*

| | |
|---|---|
| Bối cảnh | Studio 12 người, 3 game, doanh thu ổn định; đang cân nhắc có nên làm web3 hay không |
| Công cụ | Jira, Unity, có 1 dev backend |
| Kiến thức crypto | Trung bình — hiểu tokenomics, lo ngại pháp lý |
| **JTBD** | *Khi tôi có 3 version song song, tôi muốn dữ liệu so sánh được (retention theo cohort, ARPDAU, rating theo version) để quyết định dồn team.* |
| | *Khi tôi launch bond, tôi muốn cơ chế đủ "sạch" để không bị cộng đồng game coi là bán token.* |
| Đau | Số liệu portal không đủ chi tiết; lo ngại reputation; lo ngại phải tự viết smart contract |
| Sợ nhất | Một launch thất bại làm mất uy tín studio với player hiện tại |
| Success | A/B 2 version có ý nghĩa thống kê; escrow giải ngân đúng milestone; không có sự cố pháp lý |
| **Anti-persona** | Studio lớn chỉ muốn dùng MetaPump làm CDN. Không ưu tiên. |

**Hệ quả thiết kế:** cần A/B version routing (M7-003) với khoảng tin cậy hiển thị; cần "reputation shield" — cho phép launch **không** mở curve công khai (private placement cho cộng đồng hiện có).

---

## P3 · Khoa — Player-investor (22, Hà Nội)

*"Mình muốn tìm game hay trước khi nó viral. Nhưng mình muốn cái mình bỏ công chơi thật sự được đền."*

| | |
|---|---|
| Bối cảnh | Sinh viên CNTT, chơi 2–3h/ngày, có ví Solana, từng bị "úp bô" 2 lần trên pump.fun |
| Hành vi | Theo dõi Discord, dùng bot Telegram, đọc chart; nhưng cũng thực sự chơi game |
| Kiến thức crypto | Cao |
| **JTBD** | *Khi một version mới ra mắt, tôi muốn mua sớm **mà không bị bot nhanh hơn tôi** — nghĩa là lợi thế phải đến từ việc tôi chơi/hiểu game, không phải từ việc tôi có bot.* |
| | *Khi tôi bỏ 30 phút chơi để đánh giá, tôi muốn công đó có giá trị đo được và không bị người chưa chơi làm loãng.* |
| Đau | Bị bot front-run; rating vô nghĩa; không biết creator có thực sự ship không |
| Sợ nhất | Mua ở đỉnh curve, creator bỏ dự án |
| Success | Mua trong 24h đầu ở mức giá hợp lý vì có PoPW Tier; thấy escrow milestone; không bị xả |
| **Anti-persona** | Sniper bot operator. Chủ động chống — xem [anti-abuse](../09-tokenomics/anti-abuse-design.md). |

**Hệ quả thiết kế:** play-gate phải **có lợi thế rõ cho người chơi thật** (Tier ≥ 2 mua trước 30'); UI phải hiển thị "lợi thế của bạn" minh bạch; exit-fee phải preview trước khi bán.

---

## P4 · Trang — Casual player (19, Cần Thơ)

*"Mình chỉ muốn chơi game vui. Đừng bắt mình tạo ví."*

| | |
|---|---|
| Bối cảnh | Dùng điện thoại Android, 4G, chơi game web trên Facebook/TikTok links |
| Kiến thức crypto | Không có, và không muốn có |
| **JTBD** | *Khi mình bấm vào một game từ mạng xã hội, mình muốn chơi được trong 5 giây, không đăng ký, không ví.* |
| | *Khi mình thấy "nhận thưởng", mình muốn hiểu nó là gì mà không phải học crypto.* |
| Đau | Popup đăng ký; lag; quảng cáo chen giữa gameplay; không rõ dữ liệu bị dùng thế nào |
| Sợ nhất | Bị lừa tiền; bị lộ thông tin |
| Success | Chơi ngay, thấy game hay, quay lại lần sau |
| **Anti-persona** | Người chơi game cờ bạc. Không phục vụ, chặn ở moderation. |

**Hệ quả thiết kế:** guest mode bắt buộc (REQ-M0-002); mọi thứ liên quan token phải **opt-in** và có bản dịch ngôn ngữ thường; reward phải hiển thị dạng "điểm" trước, token sau.

---

## P5 · Hải — Trust & Moderation (30)

*"Tôi phải quyết định trong 24h, và phải giải thích được quyết định đó 6 tháng sau."*

| | |
|---|---|
| **JTBD** | *Khi một batch rating bị gắn cờ, tôi muốn thấy bằng chứng cô đọng để quyết định nhanh và bảo vệ được quyết định.* |
| | *Khi có nội dung vi phạm, tôi muốn gỡ trong 1 cú click và có log bất biến.* |
| Đau | Thiếu bằng chứng; sợ kiện; công cụ rời rạc |
| Sợ nhất | Bỏ sót nội dung CSAM/vi phạm bản quyền |
| Success | 100% quyết định có evidence pack; appeal rate < 5% |
| **Anti-persona** | — |

**Hệ quả thiết kế:** mỗi quyết định moderation phải sinh `evidence_pack` (hash + snapshot + lý do) lưu vĩnh viễn; audit log hash-chain (REQ-M0-006).

---

## P6 · Vy — Compliance / Legal (31)

*"Tôi không cần sản phẩm thú vị. Tôi cần nó không bị đóng."*

| | |
|---|---|
| **JTBD** | *Khi sản phẩm thêm một cơ chế tài chính, tôi muốn biết nó có bị coi là chào bán chứng khoán / cờ bạc / dịch vụ thanh toán tại VN, EU, US hay không — trước khi code.* |
| Đau | Tài liệu kỹ thuật không nói ngôn ngữ pháp lý; thay đổi tham số không được thông báo |
| Sợ nhất | Bị yêu cầu ngừng dịch vụ sau khi đã có tiền người dùng |
| Success | Có legal opinion cho từng cơ chế; geo-fence hoạt động; transparency report đúng hạn |
| **Anti-persona** | — |

**Hệ quả thiết kế:** mọi tham số kinh tế nằm trong bảng có cột "legal review" ([tokenomics §6](../05-contracts/tokenomics.md#6-bảng-tham-số--legal-review)); thay đổi phí/tham số cần ADR + sign-off compliance.

---

## Ma trận persona × module (đảm bảo không module "mồ côi")

| Module | P1 Linh | P2 Minh | P3 Khoa | P4 Trang | P5 Hải | P6 Vy |
|---|---|---|---|---|---|---|
| M0 Core | ● | ● | ● | ● | ● | ○ |
| M1 Registry | ● | ● | ○ | ○ | ● | ○ |
| M2 Discovery | ● | ● | ● | ● | ○ | ○ |
| M3 Play/Telemetry | ○ | ● | ● | ● | ○ | ● |
| M4 Version Arena | ● | ● | ● | ○ | ● | ○ |
| M5 Launchpad | ● | ● | ● | ○ | ○ | ● |
| M6 Rewards | ● | ● | ● | ○ | ○ | ● |
| M7 Creator Console | ● | ● | ○ | ○ | ○ | ● |
| M8 Moderation | ○ | ○ | ○ | ● | ● | ● |
| M9 Wallet/Payout | ● | ● | ● | ○ | ○ | ● |
| M10 Indexer | ● | ● | ● | ○ | ● | ● |

● primary ○ secondary
