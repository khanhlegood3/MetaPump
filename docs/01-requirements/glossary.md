# Glossary — MetaPump

Thuật ngữ dùng trong toàn bộ tài liệu. Khi tài liệu và glossary lệch nhau, **glossary thắng** và phải sửa tài liệu.

| Thuật ngữ | Định nghĩa | Ghi chú cho UI (ngôn ngữ người chơi) |
|---|---|---|
| **Version** | Một build cụ thể của một game, có `version_id` riêng, curve riêng, rating riêng. Đơn vị kinh tế gốc của MetaPump. | "Bản cập nhật" |
| **Game** | Sản phẩm phần mềm, chứa nhiều version. | "Game" |
| **VPH** (Verified Play Hours) | Tổng giờ chơi đã qua Risk Engine, theo version/tuần. North-star metric. | "Giờ chơi đã xác thực" |
| **PoPW** (Proof-of-Play Weight) | Điểm 0–1 gán cho mỗi session/wallet, dùng làm trọng số cho rating và điều kiện nhận thưởng. Không phải tiền. | "Uy tín chơi" |
| **Play session** | Một lần chơi liên tục của một player trên một version, bắt đầu bằng `startPlaySession`. | — |
| **Play gate** | Điều kiện phải có play verified mới được mua bond trong 24h đầu của launch. | "Cần chơi thử để mua sớm" |
| **Epoch** | Cửa sổ 10 phút dùng để áp giới hạn mua theo ví. | — |
| **Version Bond** | SPL token đại diện cho quyền kinh tế gắn với **một version**: nhận % revenue share có điều kiện + ưu tiên beta. | "Suất đầu tư vào bản cập nhật" |
| **Curve** | Đường giá constant-product với virtual reserves; giá do supply đã bán quyết định. | "Giá theo đợt" |
| **Virtual reserves** | Thanh khoản "ảo" (30 SOL / 1.073B token) dùng để định giá khởi điểm, không phải tiền thật. | — |
| **Real SOL** | SOL thật đã vào curve. Quyết định thời điểm graduate. | — |
| **Graduation** | Curve đóng, thanh khoản chuyển sang pool AMM, LP lock/burn. | "Hoàn tất huy động" |
| **Escrow** | Kho SOL huy động được giữ trong PDA, giải ngân theo milestone. Creator không rút tự do. | "Quỹ khoá theo mốc" |
| **Milestone** | Mốc giao hàng có bằng chứng kiểm chứng (M0 build live, M1 traction, M2 retention). | "Mốc cam kết" |
| **Player Reward Pool** | 20% supply của bond dành riêng trả cho player có play verified. Không bán được trên curve. | "Quỹ thưởng người chơi" |
| **Vesting-theo-play** | Allocation creator/token chỉ mở khoá khi version đạt VPH milestone theo tuần. | "Chỉ mở khi có người chơi thật" |
| **Exit fee** | Phí bán sớm (4%) chảy 100% vào Player Reward Pool của version. | "Phí bán sớm (trả cho người chơi)" |
| **Season** | Chu kỳ emission 2 tuần, có ngân sách thưởng cố định. | "Mùa" |
| **Traction Milestone** | Điều kiện để version đủ tư cách nhận emission (VD: 5k VPH + 200 rating verified trong 14 ngày). | — |
| **Tier** | Hạng của ví, suy ra từ lịch sử PoPW (T0–T4). Quyết định early-access window và reward multiplier. | "Hạng người chơi" |
| **`$MPUMP`** | Token nền tảng (nếu phát hành): dùng cho emission thưởng và phí protocol. Không phải bond. | — |
| **Merkle anchor** | Root hash của snapshot (rating, reward) publish on-chain để chống sửa. | — |
| **Brigading** | Tấn công rating bằng batch tài khoản mới/không chơi. | — |
| **Sybil** | Một người tạo nhiều identity để farm thưởng. | — |
| **Indexer** | Dịch vụ đọc on-chain events (qua Geyser) vào Postgres/ClickHouse. | — |
| **Read model** | Bảng đã materialize cho UI, không phải nguồn sự thật. | — |
| **Idempotency key** | Khoá client gửi để retry an toàn. | — |
| **HITL gate** | Điểm kiểm soát con người ký trước khi phase tiến (framework AI-Agile). | — |
| **ADR** | Architecture Decision Record — quyết định có bối cảnh, lựa chọn, hệ quả. | — |
| **Living doc** | Tài liệu sống trong repo, được CI kiểm tra lệch (drift). | — |
| **Fitness function** | Test tự động bảo vệ một thuộc tính kiến trúc (VD: không cycle dependency, docs khớp schema). | — |
| **PDAs** | Program Derived Addresses — tài khoản deterministic do program sở hữu. | — |
| **Token-2022** | Chuẩn SPL token mở rộng: transfer hook, permanent delegate, non-transferable. | — |
## Hồ sơ dự án (M11)

| Thuật ngữ | Nghĩa chính xác trong MetaPump |
|---|---|
| **Dossier** | Tài liệu của studio cho một game (white paper công nghệ, kiến trúc, pitch deck…), có vòng đời duyệt riêng |
| **Share link** | Đường dẫn `/v/{token}` để người ngoài xem dossier. Ba chế độ: `public` / `email` / `private` |
| **Watermark động** | Dòng chữ in lên mọi trang, riêng cho **từng lượt xem**: `email · thời điểm · mã phiên`. Dùng để truy nguồn rò rỉ |
| **Mã phiên (watermark id)** | `WM-XXXX-XXXX`. Bỏ ký tự dễ đọc nhầm `0/O/1/I`. Là khoá để tra ngược |
| **Kill switch** | Thu hồi **mọi** link còn sống của một dossier trong một thao tác |
| **Allowlist / blocklist** | Danh sách email được mời / bị chặn. Blocklist thắng mọi chế độ, kể cả `public` |
| **Pixel-burn** | Cách bảo vệ mạnh hơn: render PDF thành ảnh và đốt watermark vào pixel. **Chưa làm ở v1** ([ADR-0018](../08-adr/ADR-0018-document-drm-posture.md)) |
| **Nói đúng về giới hạn** | Không có cách chặn screenshot trên web. MetaPump hứa *truy được nguồn rò rỉ*, **không** hứa *không copy được* |
