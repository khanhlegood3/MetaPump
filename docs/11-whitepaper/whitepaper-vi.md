# Game9K — White Paper

## Phiên bản game là đơn vị của tài sản

**Tài liệu gọi vốn · v1.5 · tháng 11/2026**

*Thay đổi ở v1.1: thêm [phần đầu "Bốn nguyên tử"](#bốn-nguyên-tử-công-nghệ--kinh-tế-một-đơn-vị-duy-nhất) — khung khái niệm hoá toàn bộ mô hình, kèm bảng đối chiếu nơi bản nháp lệch đặc tả.*

*Thay đổi ở v1.5: **sửa 5 lỗi logic và bổ sung 3 thế mạnh**. Sửa lỗi tự mâu thuẫn (§1 còn công bố `4%–12%` trong khi §4 đã bác bỏ); thống nhất trần ví theo hồ sơ (`2%` tổng cung A / `5%` curve B — trước ghi lẫn `10% curve`); thêm ngoại lệ `Φ_prog` cho `k=1` (bản đầu tiên không có `v_0` để đấu mù ⇒ trước đây **deadlock**); ghi nhận lỗ hổng *tái sinh tựa game* kèm `Similarity Guard` ở trạng thái `Proposed`; và làm rõ `60,1998` (escrow) khác `60,22` (thặng dư trừ phí cố định — **sai**). Thêm **S8–S10** (mọi tuyên bố có artifact chạy lại được · tài liệu tự bác bỏ có ghi ngày · ngưỡng cổng khoá bằng CI), và **§5.2 Mới #5**. **Không** công bố OpEx/P&L: repo không có nguồn — xem [§12](#khoảng-trống-đã-biết--và-vì-sao-chúng-được-ghi-thay-vì-bỏ-qua)*.

*Thay đổi ở v1.4: chốt ba điểm còn treo — thêm **chú giải tên** hai hồ sơ (`VGBC-4T` = Version-Gated Bonding Curve · 4 Tranches; `VBOND-LV` = Version Bond · Low Volatility); **thống nhất phí graduation trên tổng proceeds**; và **khoá trần `b_exit = 800 bps`** (sửa tuyên bố sai "4% đến 12%")*.

*Thay đổi ở v1.3: kiểm toán lại toàn bộ số liệu. Sửa `S2` từ **+383%** (đo trên trạng thái bất khả) về **+268%** (bán thật trên DEX); siết tuyên bố sai lệch DEX sang công thức suy ra được `r·X_end/(S_LP·Y_end)`; làm rõ CU `graduate` 140k/220k. Chi tiết: [`yellowpaper-vi.md`](yellowpaper-vi.md) dòng `1.3 → 1.4`.*

*Thay đổi ở v1.2: **sửa một lỗi kinh tế** trong công thức LP tốt nghiệp (giá mở pool từng rơi **−74,08%**; nay khớp giá cuối curve) — escrow giảm còn `60,1998 SOL`; và **đóng các mục chưa đặc tả** (Build Diff, Blind Version Duel, Player Fit 500, Web Fit) bằng đặc tả thật thay cho nhãn ⚠️. Chi tiết: [`yellowpaper-vi.md §2.3, §4.4, §3.5`](yellowpaper-vi.md).*

---

> ### Một câu
> **Game9K là bệ phóng vốn đồng bộ theo phiên bản game.**
>
> Nền tảng của nó là **Nguyên lý đơn vị Khánh** — *Khanh's Version Unit (KVU)*:
> **đơn vị tài sản của một giao thức game là phiên bản, không phải con game.**
> Từ đó: mỗi phiên bản có curve riêng, escrow riêng, điểm riêng — và chỉ được mở
> khoá khi chứng minh được chất lượng bằng giờ chơi thật.
> ([định nghĩa đầy đủ](../00-framework/nguyen-ly-don-vi-khanh.md))
>
> *Chúng tôi chưa tìm thấy launchpad nào lấy phiên bản làm đơn vị tài sản. Nếu bạn
> biết, xin cho chúng tôi biết — đây là điều khác biệt, không phải điều đầu tiên.
> Tương tự gần nhất là mô hình **season/phase token** (đợt phát hành), nhưng đó là
> chia token đã có, không phải mỗi phiên bản một tài sản riêng có escrow.*
> (Phân loại: `NO_COUNTEREXAMPLE` — xem [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md))
> Người chơi chấm điểm từng bản cập nhật, cộng đồng tài trợ từng bản cập nhật, và tiền chỉ được giải ngân
> khi bản cập nhật đó chứng minh được chất lượng bằng giờ chơi thật.

> ### Vì sao bây giờ
> Ba thị trường đã chín muồi riêng lẻ nhưng **chưa ai nối chúng lại**:
> portal game (Poki, BSMNT — hàng trăm nghìn người chơi/ngày),
> tài trợ cộng đồng bằng token (pump.fun, Virtuals — hàng chục triệu USD doanh thu/tháng),
> và đánh giá có kiểm chứng (arena.io).
> Game9K nối cả ba bằng một đơn vị chung: **version**.

---

## Bốn nguyên tử công nghệ — kinh tế, một đơn vị duy nhất

**Game9K** hợp nhất **4 nguyên tử công nghệ – kinh tế** xoay quanh đơn vị duy nhất là **Phiên bản** (`version`):

1. **Immutable Version Registry (Sổ cái Phiên bản Bất biến):** Mỗi bản build HTML5 phải khai báo mã băm bản gốc cha (`base_sha256`), bị từ chối tự động nếu không tăng số phiên bản, được đo tỷ lệ thay đổi thực chất (*Build Diff*), đóng dấu `SHA-256` lên Solana và chạy trên miền cô lập riêng.
2. **Verified Play Version Rating (Định giá Chất lượng theo Phiên bản — Poki × Arena):** Chỉ người đã chơi thật (ví dụ ≥10 phút/24h với điểm *PoP/PoPW*) mới được chấm điểm có trọng số; mỗi bản cập nhật phải vượt phễu *Playtest → Player Fit 500 lượt → Web Fit* kết hợp đấu mù A/B (*Blind Version Duel:* `v(n)` *vs* `v(n-1)`), neo mã băm Merkle lên chuỗi mỗi giờ để không ai — kể cả cổng game — sửa được điểm.
3. **Version-Gated Bonding Curve, Version Bond & Fair Ragequit:** Vốn cộng đồng nằm trong hợp đồng/escrow on-chain và chỉ mở dần theo tỷ lệ lũy kế trên tổng cung ở từng cột mốc nghiệm thu dữ liệu thật (`M1: 15% → M2: 33% → M3: 53% → M4: 70%` — tức hoàn tất `100%` phần đường cong; `30%` tổng cung còn lại khóa cố định cho `15%` thanh khoản DEX, `10%` thưởng game thủ, `5%` nhà phát triển và `0%` nền tảng; hoặc dùng cấu hình *Version Bond* riêng cho từng bản cập nhật). Hoàn tất `M4` tự động chuyển thanh khoản lên DEX ở **0% chênh lệch giá**; nếu studio bỏ dở hoặc trượt mốc, cộng đồng được **hoàn SOL theo tỷ lệ (Ragequit, 0% phí phạt)**.
4. **On-Chain Play-Gate & Anti-Snipe Flywheel:** Điều kiện mua sớm dựa trên *dấu chân chơi thật* nằm ngay trong smart contract (không thể lách qua RPC), đi kèm giới hạn theo chu kỳ (*epoch cap*), trần ví và phí thoát sớm (`1–8%` theo thời gian giữ, **trần cứng `800 bps`** — xem [§④](#④-on-chain-play-gate--anti-snipe-flywheel)) biến mọi giao dịch mua-bán chớp nhoáng của bot thành **lỗ ròng chắc chắn** để nuôi quỹ thưởng game thủ thật.

> **Luận điểm Đầu tư (Investment Thesis) trong 1 câu:**
> *AI đã kéo chi phí sản xuất một bản game HTML5 về gần bằng 0, biến **kiểm định chất lượng theo phiên bản (Version Curation)** và **phân bổ vốn gắn với giờ chơi thật (Gate-First Capital Formation)** thành nút thắt cổ chai đắt giá nhất thập kỷ tới — và Game9K sở hữu trọn vẹn nút thắt đó.*

> **Đọc tiếp để thấy từng con số trên được đặc tả ở đâu.** Bốn nguyên tử trên là **khung
> khái niệm**; phần dưới (§①–§④) đối chiếu từng tuyên bố với đặc tả hình thức và chỉ rõ
> chỗ nào đã khoá bằng mã, chỗ nào còn là định hướng.

> ### Hai hồ sơ tham số — đọc tên cho đúng
>
> Tài liệu này dùng hai **định danh riêng cho hai bộ tham số**. Chúng không phải tham số,
> mà là tên gói — quy ước đầy đủ ở
> [`yellowpaper-formal-vi.md §5.1.0`](yellowpaper-formal-vi.md#510-chú-giải-tên--đọc-một-lần-dùng-suốt-tài-liệu).
>
> | Định danh | Khai triển | Nghĩa | Trạng thái |
> |---|---|---|---|
> | **`VGBC-4T`** | **V**ersion-**G**ated **B**onding **C**urve · **4 T**ranches *(4 Chặng)* | Mở vốn qua **bốn chặng nghiệm thu** `150→330→530→700M` trên toàn vòng đời game. Curve `70%`, `30 SOL` ảo, **`13,26×`** | **Tham chiếu lý thuyết** |
> | **`VBOND-LV`** | **V**ersion **Bond** · **L**ow **V**olatility *(Đầm giá)* | Version Bond **một chặng** cho một lần tài trợ phiên bản. Curve `60%`, `60 SOL` ảo, **`5,15×`** — biên độ hẹp, chống FOMO | **Mặc định đang cài** |
>
> Con số `M1–M4 = 15/33/53/70%` ở mục ③ **chỉ đúng với `VGBC-4T`**; `VBOND-LV` dùng một
> chặng duy nhất (`600M`). Đây là nguồn gốc của phần lớn lỗi trộn số trong các bản nháp trước.

---

## Bốn nguyên tử — đối chiếu với đặc tả hình thức

Game9K hợp nhất **4 nguyên tử** xoay quanh đơn vị duy nhất là **Phiên bản** (`version`).
Mỗi nguyên tử giải quyết một thất bại khác nhau, và **chúng chỉ có nghĩa khi đứng cạnh nhau**:
registry không có gate thì vô dụng, gate không có registry thì không biết gate cho bản nào.

### ① Immutable Version Registry — Sổ cái Phiên bản Bất biến

Mỗi bản build HTML5 gắn với một định danh **không thể sửa**:

| Thuộc tính | Cơ chế | Có trong đặc tả? |
|---|---|---|
| Mã băm bản gốc cha (`base_sha256`) | bản nộp phải khai nó đến từ bản nào | ✅ [`game-handoff.mjs`](../../portal/lib/game-handoff.mjs) — `base_mismatch` |
| Từ chối nếu không tăng số phiên bản | `compare(mới, cũ) ≤ 0` ⇒ `version_older` / `version_same` | ✅ đã hiện thực |
| Đóng dấu `SHA-256` lên Solana | `bundle_hash` trong `VersionAccount` | ✅ [YP §7.1](../11-whitepaper/yellowpaper-vi.md#71-danh-tính-version) |
| Chạy trên **miền cô lập riêng** | iframe sandbox `allow-scripts`, **không** `allow-same-origin`; CSP nghiêm | ✅ PRD `REQ-M3-001` (Must) |
| Đo **Build Diff** — tỷ lệ thay đổi thực chất | Jaccard có trọng số dung lượng trên khối FastCDC, `δ_k = 0.50·δ_code + 0.30·δ_asset + 0.20·δ_data`; ngưỡng `θ_diff = 8%` tách `HOTFIX` ↔ `CANDIDATE` | ✅ [YP §2.2](../11-whitepaper/yellowpaper-vi.md#23-build-diff--đo-thay-đổi-không-đo-cải-thiện) |

#### Build Diff đo chính xác cái gì

Đây là chỉ số từng bị đánh dấu "chưa đặc tả" — nay đã có định nghĩa hình thức
([YP §2.2](../11-whitepaper/yellowpaper-vi.md#23-build-diff--đo-thay-đổi-không-đo-cải-thiện)).

**Bước 1 — chuẩn hoá gói.** Giải nén thành tập tệp, sắp xếp theo **thứ tự byte của
đường dẫn**, bỏ dấu thời gian ZIP. Không có bước này thì hai lần đóng gói cùng một
mã cho hai mã băm khác nhau, và `base_sha256` mất hết ý nghĩa.

**Bước 2 — chia khối nội dung (CDC).** Mỗi tệp được cắt thành khối bằng
*Rabin / FastCDC*, kích thước trung bình **4 KiB**. Chia theo **nội dung** chứ không
theo vị trí: chèn một dòng ở đầu tệp sẽ không làm lệch toàn bộ các khối phía sau
(như cách diff theo dòng hoặc theo byte offset vẫn làm).

**Bước 3 — Jaccard có trọng số dung lượng, tách theo ba lớp tệp:**

```
δ_code  ← .js .wasm               (mã thực thi)
δ_asset ← .png .webp .ktx2 .ogg .glb   (tài nguyên)
δ_data  ← .json .bin              (cấu hình, dữ liệu màn chơi)

δ_k = 0.50·δ_code + 0.30·δ_asset + 0.20·δ_data
```

Trọng số 50/30/20 phản ánh: thay đổi **mã** mới là thay đổi hành vi; thay **hình**
không làm game khác đi về mặt logic; thay **dữ liệu màn chơi** nằm ở giữa.

**Bước 4 — phân loại tự động** bằng ngưỡng `θ_diff = 0.08` (8%):

| `δ_k` | Nhãn | Hệ quả |
|---|---|---|
| `0 < δ_k < 0.08` | `HOTFIX` | Được deploy sửa lỗi, nhưng **cấm tuyệt đối** gọi `record_version_milestone` |
| `δ_k ≥ 0.08` | `CANDIDATE` | Đủ điều kiện vào phễu Lớp 3 (Player Fit, Duel, Web Fit) |

**Vì sao ngưỡng này quan trọng:** nó chặn đứng đòn *"đổi màu một nút bấm rồi đòi mở
vốn"*. Một bản sửa 0,3% mã không thể được tính là "bản cập nhật lớn" để mở chặng
thanh khoản tiếp theo — dù số phiên bản có tăng.

> **Điều Build Diff KHÔNG làm được, và phải nói rõ:** nó đo **thay đổi**, không đo
> **cải thiện**. Một bản refactor 80% mã mà người chơi không cảm nhận được gì vẫn cho
> `δ_k` rất cao. Vì vậy `δ_k` là **điều kiện cần**, chưa đủ: mọi chặng `M2+` còn đòi
> thêm bằng chứng thống kê rằng chất lượng thật sự tốt hơn (`LCB₀.₉₅ > 0.50` ở §②).
> Build Diff chỉ trả lời *"có thay đổi thật không"*; câu *"thay đổi đó có tốt hơn
> không"* do đấu mù quyết định.

#### Lỗ hổng đã biết: `Ancestry Guard` chỉ chạy *trong* một tựa game

`Ancestry Guard` bắt `base_sha256 == latest_build_sha256` và `δ_k ≥ 8%` — nhưng **tất cả
các kiểm tra đó chỉ có nghĩa bên trong một `game_id`**. Nó trả lời *"bản này có phải con
của bản trước không"*, không trả lời *"tựa game này có phải bản sao của một tựa đã trượt
cổng không"*.

**Kịch bản lạm dụng:** một studio có bản `v0.7` trượt M2 (`LCB ≤ 0.50`). Thay vì sửa,
họ đóng gói lại **đúng mã đó**, đăng ký `game_id` mới ở `M0`, và gọi vốn lại từ đầu.
`Ancestry Guard` không cản được vì `k = 1` là hợp lệ với `base_sha256 = 0³²`. Cộng đồng
mất tiền hai lần cho cùng một bản build.

**Biện pháp đề xuất — `Similarity Guard` (chưa cài, đã ghi rõ):**

| Thành phần | Đặc tả đề xuất |
|---|---|
| Phạm vi so sánh | mọi dự án đang ở trạng thái `Stalled` / `Failed` trên **toàn hệ thống**, không phân biệt `game_id` |
| Độ đo | Jaccard **giống** `Build Diff`, nhưng trên **tập mã băm khối FastCDC toàn gói** (không tách lớp) |
| Ngưỡng từ chối | `sim ≥ 0.92` ⇒ `E_CROSS_GAME_FORK` — chặn `register_launch` |
| Chi phí | chỉ chạy khi có `register_launch`; so với danh sách `Stalled` (nhỏ), không phải mọi cặp |

> ⚠️ **Trạng thái: `Proposed`, KHÔNG phải đã cài.** Con số `0.92` là **đề xuất**, chưa
> có mô phỏng nào xác nhận nó tách được "fork thật" khỏi "studio dùng lại engine của
> chính mình" — hai thứ này có thể trùng nhau ở ngưỡng cao. Đây là **khoảng trống đã
> biết**, ghi ở [§12](#12-phụ-lục-bằng-chứng), không phải một tính năng đã có.
>
> **Vì sao chưa cài:** nó cần một quyết định sản phẩm (dùng lại engine có bị coi là
> fork?) trước khi cần một dòng code. Ghi ra để nhà đầu tư thấy lỗ hổng **đã được nhận
> diện và đo**, thay vì bị bỏ qua.

### ② Verified Play Version Rating — Định giá Chất lượng theo Phiên bản

Điểm số gắn với **bản cụ thể**, và chỉ người chơi thật mới có trọng số:

| Thành phần | Cơ chế | Trạng thái |
|---|---|---|
| Chỉ người chơi thật được chấm có trọng số | PoPW ≥ 10 phút / 24h qua play gate | ✅ [YP §4.1](../11-whitepaper/yellowpaper-vi.md#41-play-gate) |
| Neo Merkle root lên chuỗi **mỗi giờ** | `anchor_rating_root`, `hour_index` không cho back-date | ✅ [YP §7.2](../11-whitepaper/yellowpaper-vi.md#72-neo-rating--anchor_rating_root) |
| **Không ai sửa được điểm — kể cả cổng game** | root on-chain, `rating_count` đơn điệu | ✅ đây là điểm mạnh thật |
| Phễu Playtest → Player Fit 500 → Web Fit | `N_test ≥ 10` → `N_sess ≥ 500`, `d̄_act ≥ 180s` → điểm CTR/Time/C2P ≥ 3/5 + HITL | ✅ [YP §4.2 GATE_TABLE](../11-whitepaper/yellowpaper-vi.md#44-gate_table--cổng-nghiệm-thu-m1m4) |
| **Blind Version Duel** — đấu mù `v(n)` vs `v(n-1)` | Bradley–Terry có trọng số; thắng khi `LCB₀.₉₅ > 0.50` với `N_duel ≥ 50` | ✅ [YP §4.1](../11-whitepaper/yellowpaper-formal-vi.md#41-mô-hình-đối-kháng-mù-bradleyterry--openskill--điều-kiện-thắng-95-lcb) |

#### Đấu mù phiên bản — cách đo "bản mới có tốt hơn thật không"

Từng bị đánh dấu "chưa đặc tả". Nay đã có định nghĩa hình thức
([YP §4.1](../11-whitepaper/yellowpaper-formal-vi.md#41-mô-hình-đối-kháng-mù-bradleyterry--openskill--điều-kiện-thắng-95-lcb)).

**Cách chạy.** Người chơi được đưa **hai bản song song** — bản ứng viên `v_k` và bản
đương nhiệm `v_ref`. Ẩn toàn bộ số phiên bản, ẩn tên bản cập nhật, và **ngẫu nhiên
hoá trái/phải 50/50** để loại thiên lệch vị trí. Người chơi chọn bản tốt hơn; kết
quả `o_u ∈ {1, 0, 0.5}` (thắng / thua / hoà).

**Mô hình.** Năng lực tiềm ẩn của mỗi bản là một số thực `θ`; xác suất thắng theo
Bradley–Terry:

```
Pr[v_k ≻ v_ref] = σ(θ_k − θ_ref) = 1 / (1 + e^(−(θ_k − θ_ref)))
```

Ước lượng `Δ = θ_k − θ_ref` bằng hợp lý cực đại **có trọng số** (mỗi người chơi có
trọng số tin cậy `ρ̃_u`), cộng tiên nghiệm Gaussian yếu để tránh overfit khi ít mẫu.

**Điều kiện thắng — không phải "điểm trung bình cao hơn":**

```
LCB₀.₉₅ = σ( Δ̂ − 1.959964 · I(Δ̂)^(−1/2) )  >  0.50
```

Đây là **cận dưới** của khoảng tin cậy 95%, không phải điểm ước lượng. Nghĩa là: chỉ
tuyên bố bản mới tốt hơn khi **dữ liệu đủ mạnh để loại bỏ khả năng đó là may mắn**.
Với 50 trận và 52% thắng, cận dưới vẫn dưới 0.50 ⇒ **không đủ kết luận**. Đó là hành
vi đúng: thà nói "chưa biết" còn hơn mở vốn dựa trên nhiễu.

**Ngưỡng cụ thể trong `GATE_TABLE`:**

| Chặng | Điều kiện đo | Ngưỡng | Có áp khi `k = 1`? |
|---|---|---|---|
| M1 Playtest | số người test · crash · CSP · BotShare | `N_test ≥ 10`, `crash = 0`, `BotShare ≤ 8%` | ✅ có |
| M2 Player Fit | số phiên · thời lượng · **số trận đấu mù** · LCB | `N_sess ≥ 500`, `d̄_act ≥ 180s`, `N_duel ≥ 50`, `LCB > 0.50` | ⚠️ **`N_duel` và `LCB` bị bỏ qua** — xem dưới |
| M3 Web Fit | CTR / Time / C2P · phân vị thể loại · người duyệt | mỗi chỉ số `≥ 3/5`, `percentile ≥ 60%`, HITL | ⚠️ bỏ `LCB`, giữ `percentile ≥ 60%` + HITL |
| M4 Global | D7 · crash · LCB · SDK ads · người duyệt | `D7 ≥ θ_C`, `crash < 0.5%`, `LCB > 0.50`, HITL | ⚠️ bỏ `LCB`, giữ `D7` + `crash` + HITL |

#### Ngoại lệ `Φ_prog` — bản đầu tiên không thể tự so với chính nó

Đấu mù so `v_k` với `v_{k-1}`. Nhưng **bản đầu tiên (`k = 1`) không có `v_0`** — không có
bản nào để dựng cặp A/B. Nếu đọc `GATE_TABLE` theo nghĩa đen thì `N_duel ≥ 50` đòi 50
trận đấu mù mà **không tồn tại đối thủ**, nên bản `v1.0` **không bao giờ qua được cổng**.
Đây là một **deadlock thiết kế**, không phải một ngưỡng khó:

| Trường hợp | `N_duel ≥ 50` | `LCB > 0.50` | Điều kiện thay thế |
|---|---|---|---|
| `k = 1` (bản đầu tiên) | **bỏ qua** | **bỏ qua** | phải qua **`N_sess ≥ 500` + `d̄_act ≥ 180s` + `BotShare ≤ 8%`**, và `percentile_C ≥ 60%` ở M3 |
| `k ≥ 2` (mọi bản sau) | áp dụng | áp dụng | như bảng gốc |

**Vì sao nới như vậy mà không mở lỗ:** `k = 1` là bản **duy nhất** được miễn, và nó
không được miễn phễu còn lại — vẫn cần 500 phiên chơi thật, thời lượng ≥ 180 giây trung
bình, và người duyệt ở M3/M4. Điều mất đi là *"bản này tốt hơn bản trước"*, và với
`k = 1` thì **câu đó không có nghĩa** — chứ không phải khó trả lời.

> **Ghi chú phạm vi:** ngoại lệ này thuộc `GATE_TABLE` của [`yellowpaper-formal-vi.md §4.2`](yellowpaper-formal-vi.md#42-bảng-vị-từ-cổng-bất-biến-gate_table-m1--m4)
> và phải được cài trong cùng bản vá. Nó **chưa** có trong đặc tả hình thức tại thời
> điểm viết dòng này — xem [§12](#12-phụ-lục-bằng-chứng) mục *khoảng trống đã biết*.


**Chống gian lận — ba lớp:**

1. **Trọng số tin cậy `ρ̃_u`** — người chơi có dấu hiệu bot (qua `BotShare`) đóng góp ít hơn.
2. **`RatingTrust ≥ 0.85`** — nếu tỷ lệ đóng góp nghi ngờ bot vượt 15%, cả đợt đo bị loại, không phải chỉ giảm trọng số.
3. **Neo Merkle mỗi giờ** — mọi phiếu được băm vào cây Merkle RFC 6962 và root ghi lên Solana. Sửa phiếu sau khi chấm là **không thể**, kể cả với cổng game.

> **Điều đấu mù KHÔNG giải quyết được:** nó so sánh **hai bản cụ thể**, nên không
> cho biết bản mới tốt hơn **mức trung bình của thể loại** — việc đó do `percentile_C`
> ở M3 lo. Và nếu cả hai bản đều tệ, đấu mù vẫn chọn ra một bản "thắng".

### ③ Version-Gated Bonding Curve, Version Bond & Fair Ragequit

Vốn cộng đồng nằm on-chain và chỉ mở theo **dữ liệu thật**:

#### Hai hồ sơ tham số, không phải một

Điểm quan trọng nhất: **các con số ở mục ③ thuộc hồ sơ `VGBC-4T`**, không phải hồ sơ
mặc định. Giao thức có hai hồ sơ khoá cứng, cùng một bộ mã:

| | **A · `VGBC-4T`** (toàn vòng đời) | **B · `VBOND-LV`** (Version Bond đầm giá) |
|---|---|---|
| Cung mở bán trên đường cong | **70%** (700M) | **60%** (600M) |
| Trần cung lũy kế | `150M → 330M → 530M → 700M` | `600M` (một chặng) |
| Thanh khoản DEX khoá | 15% (khoá vĩnh viễn) | 5% (khoá ≥ 12 tháng) |
| Quỹ thưởng người chơi | 10% + 50% SOL phạt | 20% + 50% SOL phạt |
| Quỹ creator (vest theo VPH) | 5% + 10 SOL grant M4 | 15% |
| **Nền tảng** | **0%** | **0%** |
| SOL ảo khởi tạo | 30 SOL | 60 SOL |
| SOL thực tại graduation | **79,245283 SOL** | **76,109937 SOL** |
| Hệ số tăng giá `P_grad/P₀` | **13,2606×** | **5,1461×** |
| Phụ phí thoát sớm | `<1h` **800bps** ⚠️ · `<24h` 500 · `<7d` 200 · `≥7d` 0 | `<7d` 400 · `≥7d` 0 |

Cả hai cộng lại đúng 100% và **đều để 0% cho nền tảng** (Tiên đề A3).
Kiểm chứng: [`yellowpaper-vi.md §5.1`](yellowpaper-vi.md#51-hàm-f_exit--đặc-tả-đầy-đủ).

| Cơ chế | Hồ sơ B (mặc định) | Ghi chú |
|---|---|---|
| Escrow giải ngân theo milestone | **M0 30% → M1 40% → M2 30%** | PRD `REQ-M5-006` · `tokenomics.md §5` |
| *Version Bond* tuỳ chỉnh | `[MilestoneInit; 4]`, tổng = 10000 bps | [`instructions.md` B1](../05-contracts/instructions.md) |
| Thanh khoản lên DEX | LP ghép **theo tỷ lệ dự trữ** `S_LP·Y_end/X_end` = **14,3879 SOL** | sim §3b · `S3c` |
| Ragequit khi studio bỏ dở | `r_u = Δq·(R_t+F_t)/Q_t`, **sai lệch ≤ 1 lamport** giữa mọi thứ tự rút | YP `Định lý 5` |

#### Ba con số cần đọc đúng

Ba điểm dưới đây **không phải lỗi** — chúng đúng, nhưng dễ đọc sai nếu chỉ đọc một câu:

| Tuyên bố | Đọc đúng là | Vì sao dễ sai |
|---|---|---|
| **`60,1998` vs `60,22` SOL** | `60,199795` = **escrow** hồ sơ B sau khi trừ `2%×R_end` **và** LP. `60,221994` = **thặng dư** `R_end − S_LP` trừ một khoản phí **cố định `1,50 SOL`** | Hai số chỉ cách nhau `0,0222 SOL`, và **chỉ số thứ nhất là số đúng**. Dùng `60,22` nghĩa là quay lại phí graduation cố định — thứ đã bị bỏ ở v1.4 |
| `M1–M4 = 15/33/53/70%` | **Trần cung lũy kế** của hồ sơ A, tính trên **70% curve** — không phải % giải ngân escrow | Trùng ký hiệu `M1…M4` với milestone escrow (`M0 30/40/30`). Hai hệ `M` khác nhau |
| Ragequit **0% phí phạt** | Không có **hình phạt**; nhưng SOL nhận = giá trị vị thế tại thời điểm rút | "0% phạt" ≠ "nhận lại đủ 100% đã bỏ vào" — giá đã đổi |
| DEX **0% chênh lệch giá** | Sai lệch tương đối `3,45×10⁻¹¹` (hồ sơ B) / `1,13×10⁻¹¹` (A), luôn `< X_end/(S_LP·Y_end)` | Không phải "giá không bao giờ đổi sau đó"; sau graduation giá do thị trường quyết |

> **Phần đúng và đáng giá nhất của ③:** *"chỉ mở dần theo tỷ lệ lũy kế trên tổng cung
> ở từng cột mốc nghiệm thu dữ liệu thật"*. Đó chính xác là thiết kế — và nó là thứ
> khiến "lời hứa của studio" trở thành điều kiện cưỡng chế được.

#### Sửa một lỗi kinh tế phát hiện khi viết phần này

Tuyên bố *"chuyển thanh khoản lên DEX ở 0% chênh lệch giá"* trước đây **sai**, và sai
theo hướng bất lợi cho người dùng. Cách tính cũ lấy 5% của phần còn lại sau phí
(3,7294 SOL) ghép với 50M token — cho giá mở pool `7,4588e-08`, **thấp hơn giá cuối
curve 74,08%**. Người mua cuối cùng trên curve mất 3/4 giá trị ngay ở khối đầu tiên.

Công thức đúng — ghép **theo tỷ lệ dự trữ** để giá mở pool bằng đúng giá cuối curve:

```
lp_sol = S_LP · Y_end / X_end  =  50M · 136,109937 / 473M  =  14,3879 SOL
```

Sai lệch còn lại chỉ do làm tròn lamport: **`3,45×10⁻¹¹`** (trần `6,95×10⁻¹¹`) — đủ để tuyên bố "0% chênh lệch"
là đúng. **Đổi lại escrow giảm 70,86 → 60,20 SOL (−15%)**, vì 14,39 SOL phải rời escrow
để mua thanh khoản thật. Đây là đánh đổi có chủ đích: studio nhận ít hơn, người mua
không bị rơi giá.

### ④ On-Chain Play-Gate & Anti-Snipe Flywheel

| Cơ chế | Con số | Trạng thái |
|---|---|---|
| Dấu chân chơi thật nằm trong smart contract | `play_gate_minutes = 10` trong 24h đầu | ✅ [YP §4.1](../11-whitepaper/yellowpaper-vi.md#41-play-gate) |
| Không lách qua RPC | kiểm trong `buy`, không ở UI | ✅ đã đặc tả |
| Epoch cap | global 10% · mỗi ví 5% curve / 600s | ✅ [YP §4.2](../11-whitepaper/yellowpaper-vi.md#42-hai-epoch-cap--vì-sao-cần-cả-hai) |
| Phí thoát sớm | Hồ sơ A: **1–8% theo thời gian giữ** *(trần cứng 800 bps)* · Hồ sơ B: **4%** dưới 7 ngày | ✅ [YP §5.1](../11-whitepaper/yellowpaper-vi.md#51-hàm-f_exit--đặc-tả-đầy-đủ) |
| Bot mua-bán chớp nhoáng **lỗ ròng chắc chắn** | **−8,92%** trên 1 SOL | ✅ sim S1, assertion `net_bot < 0.95` |

> ⚠️ **"4% đến 12%" trong bản nháp cũ là SAI — trần là `800 bps` (8%).**
>
> Hồ sơ A có bốn mức theo thời gian giữ: **`800 bps` (8%)** dưới 1 giờ, `500` (5%) dưới
> 24 giờ, `200` (2%) dưới 7 ngày, `0` sau đó; **cộng** phí giao dịch cơ bản `1%` cho tổng
> tối đa **9%** ở trường hợp bán trong giờ đầu. Hồ sơ B chỉ có một mức `400 bps` (4%),
> tổng `5%`.
>
> **Trần `early_exit_fee_bps ∈ [0, 800]` áp cho CẢ HAI hồ sơ.** Thiết kế gốc của hồ sơ A
> ghi `1,100 bps` (11%) cho bậc dưới 1 giờ — nhưng `1,100 > 800` nên **không cài được**;
> nó đã bị kẹp về trần. Vì vậy con số `−12,88%` đôi khi xuất hiện trong tài liệu là
> **cận lý thuyết khi bỏ trần**, không phải con số chạy được: ở trần `800 bps`, bot lỗ
> **`−8,92%`**. Xem [`yellowpaper-formal-vi.md`](yellowpaper-formal-vi.md) mục *Xuất xứ*,
> dòng ⚠️ 2.
>
> **Vì sao không nâng trần lên `1,100`:** bot chỉ cần chờ hết 7 ngày là thoát phí ở **cả
> hai** mức (chịu `1% + 1% = −1,99%`), nên nâng trần **không chặn thêm được gì** — nó chỉ
> làm người chơi thật đổi ý trong giờ đầu thiệt thêm. Kiểm bằng số:
> [`check_paper_numerics.py`](../../scripts/check_paper_numerics.py).

Mỗi bước trong flywheel đều đo được: bot lỗ **−8,92%** ⇒ phần lỗ đó chảy vào quỹ
thưởng người chơi thật. Đây không phải khẩu hiệu — nó là một assertion trong CI.

---

> ### Luận điểm đầu tư trong 1 câu
>
> *AI đã kéo chi phí sản xuất một bản game HTML5 về gần bằng 0, biến **kiểm định chất
> lượng theo phiên bản (Version Curation)** và **phân bổ vốn gắn với giờ chơi thật
> (Gate-First Capital Formation)** thành nút thắt cổ chai đắt giá nhất thập kỷ tới —
> và Game9K sở hữu trọn vẹn nút thắt đó.*
>
> **Điều câu này KHÔNG nói:** rằng nút thắt đó đã được chứng minh là đắt giá. Đó là
> **luận điểm**, không phải dữ kiện. Game9K hiện có đặc tả đầy đủ, một mô phỏng chạy
> lại được, và **chưa có chương trình nào trên mainnet** — xem [YP §14](../11-whitepaper/yellowpaper-vi.md#14-những-gì-chưa-đặc-tả-và-chưa-có-code).

---

## Mục lục

0. [**Bốn nguyên tử công nghệ — kinh tế**](#bốn-nguyên-tử-công-nghệ--kinh-tế-một-đơn-vị-duy-nhất) — đọc trước nếu chỉ có 3 phút
1. [Vấn đề](#1-vấn-đề) — vì sao game tốt vẫn chết
2. [Giải pháp](#2-giải-pháp) — version là đơn vị; ngành game KHÔNG có quy ước version ([§2.1b](#21b-ngành-game-không-có-quy-ước-version-cố-định--và-đó-chính-là-lỗ-hổng))
3. [5W1H](#3-5w1h) — What / Why / Who / Where / When / How
4. [SWOT](#4-swot)
5. [Vì sao điều này mới](#5-vì-sao-điều-này-mới) — đối chiếu 6 mô hình
6. [Mô hình kinh doanh](#6-mô-hình-kinh-doanh) — kèm đối chiếu mốc ngành ([§6.2b](#62b-đối-chiếu-mức-trung-bình-ngành--và-hai-phép-tính-chúng-tôi-làm-sai))
7. [Kinh tế đơn vị](#7-kinh-tế-đơn-vị)
8. [Lộ trình & cột mốc](#8-lộ-trình--cột-mốc)
9. [Rủi ro & cách tự khoá tay](#9-rủi-ro--cách-tự-khoá-tay) — gồm 4 nguyên tắc hiến pháp ([§9.2b](#92b-bốn-nguyên-tắc-hiến-pháp--không-phải-khẩu-hiệu-mà-là-cấu-trúc))
10. [Đội ngũ & nguồn lực](#10-đội-ngũ--nguồn-lực)
11. [Điều chúng tôi KHÔNG hứa](#11-điều-chúng-tôi-không-hứa)
12. [Phụ lục: bằng chứng](#12-phụ-lục-bằng-chứng)

---

## 1. Vấn đề

### 1.1 Nghịch lý của nhà phát triển game web

Một studio Việt Nam làm game HTML5 tốt. Họ phát hành lên một portal. Game được 4 sao.

Tháng sau, họ sửa 40 lỗi, thêm 12 màn chơi, game tốt hơn **rõ rệt**.

**Không có gì xảy ra.**

- Điểm vẫn là 4 sao (vì điểm chấm cho *game*, không cho *bản mới*).
- Doanh thu vẫn vậy (vì không ai biết bản mới tốt hơn).
- Không gọi được vốn (vì không có cơ chế nào để cộng đồng tài trợ một bản cụ thể).
- Không ai khen, không ai biết, và quan trọng nhất: **không có lý do để làm tiếp**.

Đây không phải vấn đề của một portal. Đó là **lỗi cấu trúc của toàn ngành**:
ngành công nghiệp game vận hành bằng *bản cập nhật*, nhưng mọi nền tảng phân phối lại đo bằng *tựa game*.

### 1.2 Ba thất bại đã được chứng minh bằng số liệu

| Mô hình | Cách làm | Kết quả công khai (năm đo được) |
|---|---|---|
| **Portal game** (Poki, BSMNT.fun) | Xếp hạng theo *game*, "most plays" không có proof | Poki **2025**: 625 triệu người chơi, 1 tỷ lượt chơi/tháng, 227 game mới — nhưng **không công bố lượt chơi theo từng bản cập nhật**. Studio sửa 40 lỗi vẫn không được trả thêm, vì không có số nào ghi nhận việc đó |
| **Launchpad không gate** (pump.fun, Virtuals) | Mở vốn cho bất kỳ ai, càng sớm càng tốt | **pump.fun 2025**: tỷ lệ tốt nghiệp **0,89%** trên 11,6 triệu token. **Virtuals 2026**: 1.232 agent tốt nghiệp, **85% chết hoặc gần chết**, chỉ **6 agent** giao dịch trên $1M |
| **Social trading** (FOMO) | Tối ưu cho *số lệnh*, không cho chất lượng tài sản | Doanh thu cao ($10,5M/30 ngày) nhưng không tạo ra tài sản tốt hơn |

> **Ba con số trên không phải ước lượng của chúng tôi.** Đó là số công khai, có năm,
> và mỗi số nằm trong [§12](#12-phụ-lục-bằng-chứng) kèm đường dẫn.
> Nguyên tắc: **số nào không có năm và nguồn thì không được đưa vào white paper.**

**Điểm chung:** cả ba đều **không trả lời được câu hỏi "bản này có tốt hơn bản trước không?"**
một cách công khai, có trọng số, và có hệ quả kinh tế.

### 1.2b Giải thích thuật ngữ — cho người không làm ngành game

Mọi thuật ngữ chuyên ngành trong tài liệu này đều được giải thích bằng **một case
study cụ thể**, không bằng định nghĩa trừu tượng. Mỗi case study kết thúc bằng
**thế mạnh tương ứng của Game9K**, và ghi rõ nó nằm ở mục nào.

| Thuật ngữ | Hiểu đơn giản là | Case study (có số, có năm) | Game9K làm khác gì |
|---|---|---|---|
| **Bản cập nhật (version)** | Một lần sửa/thêm nội dung cho game, phát hành lại | Studio Việt sửa 40 lỗi, thêm 12 màn (xem [§1.1](#11-nghịch-lý-của-nhà-phát-triển-game-web)). Trên Poki **2025**, điểm và doanh thu của game **không đổi**, vì portal xếp hạng theo *tựa game* chứ không theo *bản* | Version là **đơn vị của tài sản**: mỗi bản có điểm, doanh thu và vốn riêng ([§2.1](#21-đơn-vị-của-tài-sản-là-phiên-bản-không-phải-tựa-game)) |
| **Tỷ lệ tốt nghiệp (graduation rate)** | Phần trăm dự án vượt qua được ngưỡng tối thiểu để tồn tại thật | **pump.fun 2025**: **0,89%** trên 11,6 triệu token; **2026**: khoảng **1,15%**. Nghĩa là cứ **100 dự án thì 99 không qua nổi ngưỡng** | Có **cổng trước khi mở vốn**: dự án phải chứng minh bằng giờ chơi thật rồi mới được huy động ([§2.3](#23-kết-quả-kỳ-vọng), §9) |
| **Bonding curve** | Đường cong giá: mua càng nhiều thì giá càng cao, theo công thức cố định, không cần người bán | **pump.fun**: giá tăng theo đường cong đến ~85 SOL (~$69.000) thì "tốt nghiệp" sang sàn mở. Cơ chế này **không tự lọc chất lượng** — 0,89% qua được, và trong số qua được, **84,1%** tụt còn dưới 1/3 giá trong 20 phút (nghiên cứu 41.470 token, 2026) | Đường cong **gắn với chất lượng bản cập nhật**: giá chỉ mở khi bản đó có giờ chơi thật được kiểm ([§7](#7-kinh-tế-đơn-vị)) |
| **Ký quỹ theo mốc (escrow + milestone)** | Tiền được giữ bởi bên thứ ba, chỉ trả khi giao đúng từng phần | Mô hình phổ biến trong đầu tư game: trả theo milestone. Nhưng milestone **do người tài trợ tự đánh giá**, và không ai kiểm được "bản này có tốt hơn bản trước" | Mốc **do dữ liệu chấm**: giờ chơi, retention, crash ([ADR-0016](../08-adr/)), không do người tài trợ tự chấm |
| **VPH (giờ chơi thật/người/tuần)** | Mỗi người chơi thật bỏ ra bao nhiêu giờ mỗi tuần | **Mốc ngành:** phiên web game trung bình **30 phút** (CrazyGames, 5/2026, 1,74 tỷ phiên); mobile median **3,1–3,5 phút** (GameAnalytics 2026). Trong whitepaper này VPH là đơn vị tính doanh thu: **~$2,37 chi phí hạ tầng cho mỗi 1.000 VPH** (§6.2) | VPH là **đơn vị đo và đơn vị trả tiền** cùng lúc. Xem [§6.2](#62-kinh-tế-đơn-vị-base-scenario) |
| **PoPW (Proof of Play Work)** | Bằng chứng rằng người chơi đã chơi thật, không phải bot | Bot bơm số là lý do **0,52%** tốt nghiệp ở nhóm ví tạo nhiều token nhất (138.885 token, chỉ 729 qua; Arkham 2025). Số ảo làm mọi mô hình thưởng thành vô nghĩa | Thưởng **chỉ** dựa trên PoPW; có phí thoát sớm 4% khiến bot mua-bán vòng tròn **lỗ −8,92%** (mô phỏng S1) |
| **Retention D1 / D7** | D1 = bao nhiêu % người quay lại ngày hôm sau; D7 = sau 7 ngày | **pump.fun 2025**: **75%** token chết trong ngày đầu, **93%** chết trong tháng đầu. **Mốc ngành game** (GameAnalytics 2026, 16.262 game): D1 median ~22%, **D7 median dưới 4%**, D7 top 25% là 6–7% | Mục tiêu P0: **D7 ≥ 20%** (§8) — nằm giữa **top 10% và top 1%** của ngành, nên là **mục tiêu tham vọng**, không phải kỳ vọng trung bình. Công bố như mục tiêu, **không** như cam kết ([§11](#11-điều-chúng-tôi-không-hứa)) |

**Cách đọc bảng này:** cột cuối trả lời câu "vậy Game9K có gì khác?". Nếu một
dòng không có câu trả lời cụ thể, dòng đó không nên có trong tài liệu.

**Bốn chữ viết tắt xuất hiện nhiều nhất, hiểu trong một câu:**

| Viết tắt | Nghĩa đầy đủ | Hiểu trong một câu |
|---|---|---|
| **VPH** | View-Play-Hour, *giờ chơi thật mỗi người mỗi tuần* | Người chơi bỏ ra bao nhiêu giờ thật; đây là đơn vị đo **và** đơn vị trả tiền của Game9K |
| **PoPW** | Proof of Play Work, *bằng chứng chơi thật* | Bằng chứng người chơi là người thật chứ không phải bot; không có nó thì mọi phần thưởng đều bị farm |
| **D1 / D7** | Day 1 / Day 7 retention | Bao nhiêu % người chơi quay lại vào ngày hôm sau (D1) hoặc sau 7 ngày (D7) |
| **eCPM** | Effective Cost Per Mille | Số tiền quảng cáo thu được cho mỗi 1.000 lượt hiển thị |

### 1.2c Mọi con số trong tài liệu này được đo thế nào

Nguyên tắc: **mỗi số phải trả lời được ba câu** — đo năm nào, trên mẫu nào, và
lấy trung bình theo cách nào. Số nào không trả lời được thì bị bỏ, không bị ước lượng.

| Số | Đo năm | Mẫu | Lấy trung bình kiểu gì |
|---|---|---|---|
| pump.fun **0,89%** tốt nghiệp | 2025 (cả năm) | 11,6 triệu token tạo mới | Tổng số token tốt nghiệp ÷ tổng số token tạo trong năm — **không** phải trung bình của các tháng |
| pump.fun **~1,15%** tốt nghiệp | 2026 (đầu năm) | Toàn bộ token tạo mới | Cùng công thức, cửa sổ 30 ngày |
| pump.fun **84,1%** tụt dưới 1/3 giá | 2026 | 41.470 token **đã** tốt nghiệp | Đếm token có giá sau 20 phút < 1/3 giá lúc tốt nghiệp ÷ 41.470 |
| Virtuals **85% chết** | 10/2026 | 1.232 agent **đã** tốt nghiệp (census registry Base) | Đếm agent không còn giao dịch đáng kể ÷ 1.232. **Mẫu số không phải** "18.000+ agent" mà Virtuals quảng cáo — đó là số prototype nhiều chuỗi, khác đơn vị đo |
| Poki **625 triệu người chơi** | 2025 | Toàn hệ Poki | Số người chơi **duy nhất** trong năm, cộng dồn — không phải MAU. MAU tự công bố là 100 triệu; phân tích độc lập đặt ~30 triệu |
| Poki **1 tỷ lượt chơi** | riêng tháng 6/2025 | Toàn hệ Poki | Tổng game session trong **một** tháng, không nhân lên thành năm |
| Game9K **~$2,37 hạ tầng / 1.000 VPH** | dự phóng base | Kịch bản base (§6.2) | $1.230 ÷ (120.000 VPH/tuần × 4,33) × 1.000. Đây là **dự phóng**, không phải số đo — và là **chỉ hạ tầng**, chưa có chi phí người |
| **Mốc ngành eCPM** | 2026 | Benchmark công khai | Rewarded **$8–$12** pha trộn toàn cầu; **$15–$28** Mỹ/Canada; **$1–$3** bậc 3. Xem [§6.2b](#62b-đối-chiếu-mức-trung-bình-ngành--và-hai-phép-tính-chúng-tôi-làm-sai) |
| **Mốc ngành retention** | 2025 | 16.262 game mobile (GameAnalytics 2026) | D1 median ~22%; D7 median **dưới 4%**; D7 top 25% 6–7% |

> **Chỗ dễ hiểu sai nhất:** "85% chết" của Virtuals không nói 85% *ý tưởng* thất bại.
> Nó nói 85% trong số **đã qua cổng** thất bại. Tỷ lệ trên toàn bộ dự án tạo ra còn
> thấp hơn nhiều. Đây chính là lập luận cho việc **cổng phải đặt trước khi mở vốn**.

### 1.2d Ba case study — chỗ Game9K khác biệt

Ba câu chuyện dưới đây đều dùng **số công khai có năm**, và mỗi câu kết bằng
**đúng một thế mạnh** của Game9K. Không câu nào kết bằng "chúng tôi tốt hơn"
chung chung — vì câu đó không kiểm được.

#### Case 1 — Poki: nền tảng phân phối lớn nhất, nhưng không đo được *bản cập nhật*

**Số liệu (2025):** Poki đón **625 triệu người chơi**, đạt **1 tỷ lượt chơi trong
một tháng** (6/2025), thêm **227 game mới**, đội từ 50 lên 65 người.

**Nghịch lý:** với 1 tỷ lượt chơi mỗi tháng, Poki **vẫn không công bố** một con số
duy nhất mà studio cần nhất: *"bản cập nhật này được chơi nhiều hơn bản trước bao
nhiêu?"* Bảng xếp hạng là theo **tựa game**, không theo **bản**.

**Hệ quả với studio:** họ sửa 40 lỗi, thêm 12 màn, và **không có con số nào đổi**.
Không phải vì Poki tệ — Poki trả 100% doanh thu cho traffic tự mang, và chia 50/50
khi Poki mang traffic. Nhưng "chất lượng bản mới" không phải thứ họ đo.

**Thế mạnh Game9K:** **đo ở cấp bản cập nhật**, không ở cấp tựa game. Đó là toàn
bộ §2. Không có thế mạnh nào khác trong tài liệu này đứng độc lập được — nếu
không đo được theo bản thì không định giá được theo bản.

#### Case 2 — pump.fun: mở vốn cho tất cả, và 99% không qua nổi

**Số liệu (2025–2026):** tỷ lệ tốt nghiệp **0,89%** trong năm 2025 (11,6 triệu
token); đầu 2026 khoảng **1,15%**. Ngưỡng tốt nghiệp là **~85 SOL** (khoảng
$69.000 theo giá lúc đó), không phải mốc $69k cố định như nhiều bài viết nói.

**Con số ít ai nhắc:** trong **41.470 token đã tốt nghiệp**, **84,1%** tụt còn dưới
**một phần ba** giá trong vòng **20 phút** sau khi chuyển sàn (nghiên cứu 2026).
Nghĩa là: *qua được cổng không có nghĩa là sống.*

**Thế mạnh Game9K:** **cổng trước khi mở vốn**, không phải sau. Một bản cập nhật
phải có giờ chơi thật rồi mới được huy động. Và điều kiện "qua cổng" của chúng
tôi là **chất lượng đo được**, không phải **vốn đổ vào đủ nhiều** — hai thứ rất
khác nhau, và sự khác nhau đó chính là lý do 84,1% kia tồn tại.

#### Case 3 — Virtuals: thêm hạ tầng không cứu được chất lượng

**Số liệu (10/2026):** **1.232** agent đã tốt nghiệp; **85%** chết hoặc gần chết;
chỉ **6** agent còn giao dịch trên $1M trong 30 ngày.

Virtuals đã thêm nhiều hạ tầng (ACP, EconomyOS, x402) để cải thiện chất lượng.
Tỷ lệ sống **không cải thiện tương ứng**.

**Thế mạnh Game9K:** **cổng là điều kiện, không phải tính năng.** Chúng tôi
không bán hạ tầng cho dự án yếu — chúng tôi **không mở vốn** cho dự án chưa qua
cổng. Đây là lý do §9 tồn tại (rủi ro & cách tự khoá tay), và lý do chúng tôi cam
kết **không mở bond trước khi có 500 người chơi/tuần** — đúng điểm chết của Virtuals.

> **Điều ba case này KHÔNG chứng minh:** rằng Game9K sẽ thành công. Chúng chỉ
> chứng minh **khoảng trống là thật** và **có số đo**. Xem [§11](#11-điều-chúng-tôi-không-hứa).

### 1.3 Câu hỏi mà thị trường chưa có sản phẩm nào trả lời

> **"Bản cập nhật này có xứng đáng được đầu tư tiếp không?"**

Trả lời được câu này một cách đáng tin, ở quy mô lớn, là toàn bộ cơ hội kinh doanh.

---

## 2. Giải pháp

### 2.1 Đơn vị của tài sản là **phiên bản**, không phải tựa game

```
                          MỘT TỰA GAME
        ┌──────────────────────────────────────────────────┐
        │                                                  │
        │   v1.0          v1.5           v2.0         v2.5 │
        │  ┌──────┐      ┌──────┐      ┌──────┐    ┌──────┐│
        │  │ 3.8★ │      │ 4.3★ │      │ 3.9★ │    │ 4.6★ ││
        │  │ 12k  │      │ 28k  │      │ 19k  │    │ 41k  ││
        │  │ VPH  │      │ VPH  │      │ VPH  │    │ VPH  ││
        │  └──┬───┘      └──┬───┘      └──┬───┘    └──┬───┘│
        │     │             │             │           │    │
        │   bond #1       bond #2       bond #3     bond #4 │
        │   (đã xong)     (đã xong)   (giảm sút)  (đang mở)│
        └──────────────────────────────────────────────────┘
```

Mỗi version có **bốn thứ riêng biệt**:

| Thành phần | Nội dung | Vì sao riêng |
|---|---|---|
| **Điểm chất lượng** | Bayesian score có trọng số proof-of-play | Để bản mới tốt hơn được ghi nhận ngay |
| **Dữ liệu thật** | VPH, D1/D7 retention, crash rate, theo version | Để nhà đầu tư có mốc đánh giá |
| **Version Bond** | Đợt tài trợ cộng đồng cho bản đó | Để cộng đồng đặt tiền vào bản họ tin |
| **Escrow theo milestone** | Tiền giải ngân từng phần khi đạt mốc | Để không ai rút hết rồi bỏ đi |

### 2.1b Ngành game KHÔNG có quy ước version cố định — và đó chính là lỗ hổng

Câu hỏi đáng hỏi nhất về mô hình của Game9K là: *nếu trình duyệt và hệ điều hành đã có
quy ước số phiên bản cố định, sao ngành game không có?* Trả lời trung thực: **ngành game
cố ý không có**, và chính khoảng trống đó là thứ Game9K khai thác.

**Bốn hệ thống có quy ước thật, để so sánh:**

| Hệ thống | Quy ước | Ai cưỡng chế | Có ngữ nghĩa chất lượng? |
|---|---|---|---|
| **Trình duyệt** (Chrome/Chromium) | `MAJOR.MINOR.BUILD.PATCH` — 4 phần, ví dụ `137.0.7151.56` | Google, theo lịch 6–7 tuần | **Không.** `MAJOR` là *lịch phát hành*, không phải mức độ thay đổi |
| **Hệ điều hành** (Windows, macOS, iOS, Android) | `MAJOR.MINOR` + số build nội bộ | Nhà sản xuất | **Không.** macOS 10.15 → 11.0 là đổi tên thương mại, không phải đổi kiến trúc |
| **Google Play / App Store** | `versionName` tự do + `versionCode` **số nguyên tăng nghiêm ngặt** | **Có — cửa hàng từ chối upload** | **Không.** `versionCode` chỉ cần *lớn hơn*, không cần *tốt hơn* |
| **Ngành game (PC/console)** | Mỗi studio một kiểu. `1.0` = gold master, patch `1.1`, `1.2`… | **Không ai** | **Không.** Không có tổ chức nào định nghĩa "1.0 nghĩa là gì" |

**Ba điểm quan trọng nhất từ bảng trên:**

**① Ngay cả nơi có luật cứng nhất, luật đó cũng không nói gì về chất lượng.**
Google Play là nơi duy nhất *cưỡng chế* bằng cách từ chối upload — nhưng nó chỉ kiểm
`versionCode` có **tăng** hay không. Một bản cập nhật làm game tệ đi vẫn được chấp nhận,
miễn số lớn hơn số cũ. Đây là điểm khác biệt cốt lõi: **luật hiện có bảo đảm "mới hơn",
Game9K bảo đảm "tốt hơn".** Hai thứ đó không liên quan.

**② Ngành game cố ý không chuẩn hoá, vì chuẩn hoá sẽ bất lợi cho họ.**
Nếu có một chuẩn quốc tế định nghĩa `v2.0` là "thay đổi lớn về cơ chế", thì một studio
phát hành bản sửa lỗi rồi dán nhãn `v2.0` để marketing sẽ bị bắt lỗi công khai. Giữ mờ
nghĩa là **giữ quyền tự định nghĩa**. Với người mua, sự mờ này là bất lợi thuần tuý.

**③ Poki cũng không ngoại lệ — và đây là chỗ gần nhất với mô hình của chúng tôi.**
Poki có khái niệm "Version" trong bảng điều khiển nhà phát triển: studio bấm *Upload New
Version* để nộp bản mới, và bản mới **phải qua lại đúng quy trình QA như lần đầu**. Đó là
**cổng chất lượng thật**, không phải nhãn trang trí. Nhưng Poki dừng ở đó: các bản đã qua
cổng **không có số liệu so sánh công khai** giữa bản trước và bản sau, và **không có vốn
gắn vào từng bản**. Nói cách khác, Poki có *cổng* nhưng không có *thị trường* cho kết quả
của cổng đó.

**Vậy Game9K thêm đúng hai thứ còn thiếu:**

| Thiếu gì | Ai đã có | Game9K thêm |
|---|---|---|
| Số version **bất biến, kiểm chứng được** | Google Play (`versionCode` tăng) | Băm `SHA-256` của cả gói build, ghi on-chain ⇒ không chỉ "mới hơn" mà **chứng minh được đúng bản nào đã chạy** |
| **Ngữ nghĩa chất lượng** cho số version | Không ai | `v(n)` phải **thắng `v(n-1)`** bằng đấu mù trên người chơi thật, nếu không thì không mở được chặng vốn tiếp theo |
| **Hệ quả kinh tế** gắn với số version | Không ai | Mỗi version có bond riêng; bản tệ hơn **không huy động được** vốn mới |

> **Cách nói chính xác nhất, và chúng tôi giữ đúng câu này:** Game9K **không phát minh
> ra cách đánh số phiên bản** — chúng tôi dùng lại quy ước `MAJOR.MINOR.PATCH` mà ngành đã
> quen. Cái mới là **gắn ngữ nghĩa chất lượng và hệ quả kinh tế vào con số đó**, và
> **cưỡng chế nó bằng hợp đồng** thay vì bằng niềm tin.

**Hệ quả trực tiếp lên sản phẩm** — cổng nộp bài của portal hiện đã cưỡng chế đúng nguyên
tắc này ở tầng mã: bản nộp bị **từ chối** nếu số phiên bản không lớn hơn bản đang có
(`version_older`, `version_same`), và mỗi bản nộp phải khai **đúng bản gốc nó phát triển
từ đó** (`base_sha256`). Không khai được thì không nộp được.

### 2.2 Ba cơ chế tạo nên hào kinh tế

**① Proof-of-Play (PoPW)** — không chơi thì không được chấm

- Phải chơi ≥ 10 phút trong 24 giờ mới được đánh giá.
- Trọng số của mỗi đánh giá tính từ **giờ chơi thật + lịch sử tài khoản + mẫu thiết bị**.
- Kết quả neo on-chain bằng merkle root mỗi giờ ⇒ studio không thể nói "portal sửa điểm của tôi".

*Cơ chế kinh tế:* muốn thao túng điểm, phải **chơi thật hàng nghìn giờ**. Chi phí thao túng cao hơn giá trị thao túng.

**② Play-gate on-chain** — không chơi thì không được mua

- Điều kiện mua token của một version nằm **trong smart contract**, không ở giao diện.
- Kèm giới hạn mỗi **epoch** (một chu kỳ thanh toán, ở đây là 24 giờ): một ví tối đa 5% lượng bán trong 10 phút.

*Cơ chế kinh tế:* bot sniper không thể vào trước vì **chưa có "dấu chân chơi"**. Muốn có, phải chơi thật.

**③ Escrow theo milestone** — không đạt thì không có tiền

- Vốn nằm trong escrow on-chain, giải ngân theo M0→M3.
- Fail M0 ⇒ người mua được hoàn tiền.
- Sau 90 ngày, program trở thành **immutable** — không ai sửa được luật giữa đường.

*Cơ chế kinh tế:* biến "lời hứa của studio" thành **điều kiện có thể cưỡng chế**.

### 2.3 Kết quả kỳ vọng

| Chỉ số | Không có Game9K | Có Game9K | Cơ chế tạo ra |
|---|---|---|---|
| Studio cải thiện được ghi nhận | Không | **Ngay, bằng điểm + VPH** | Rating theo version |
| Nhà đầu tư có mốc đánh giá | Không | **Có, bằng dữ liệu version** | VPH + retention công khai |
| Bot sniper chiếm giá đáy | Có | **Không** | Play-gate on-chain |
| Người chơi đóng góp được cho game họ thích | Không | **Có** | Version Bond |
| Tỷ lệ dự án chết | 85% (Virtuals) | **Mục tiêu < 50%** | Gate trước khi mở vốn |

> Mục tiêu < 50% là **giả thuyết cần kiểm chứng**, không phải cam kết. Chúng tôi ghi rõ ở [§11](#11-điều-chúng-tôi-không-hứa).

---

## 3. 5W1H

### WHAT — Sản phẩm là gì?

**Một nền tảng phân phối game web, trong đó đơn vị tài trợ và đánh giá là phiên bản.**

Ba lớp sản phẩm:

| Lớp | Người dùng | Giá trị |
|---|---|---|
| **Portal** | Người chơi, studio | Khám phá, chơi game không cần ví, chấm điểm từng bản |
| **Version Arena** | Người chơi | So sánh hai bản, thấy rõ delta điểm / delta retention / changelog |
| **Version Launchpad** | Studio (Silver+), cộng đồng | Tài trợ một bản cụ thể, escrow theo milestone, minh bạch on-chain |

**Không làm:** không tự phát triển game, không làm trọng tài đầu tư, không giữ khoá người dùng.

### WHY — Vì sao vấn đề này đáng giải?

**(a) Vì nó chưa được giải.** Không đối thủ nào dùng version làm đơn vị cho cả ba: rating + vốn + tăng trưởng.
Chi tiết so sánh 6 mô hình: [`competitive-reference §6`](../01-requirements/competitive-reference.md#6-ba-đối-thủ-năm-2026--ai-có-version-ai-không).

**(b) Vì cái sai đã có bằng chứng.** Virtuals thêm hạ tầng (ACP, EconomyOS, x402) để cứu chất lượng.
Kết quả (đo tháng 10/2026): 1.232 agent tốt nghiệp, **85% chết hoặc gần chết**, chỉ **6 agent**
giao dịch trên $1M trong 30 ngày. Hạ tầng không thay được cổng.

**(c) Vì nó tạo ra dữ liệu không ai có.** Mỗi version tạo ra một vector (điểm, VPH, retention, crash, D7).
Theo thời gian, đây là **bộ dữ liệu về "cái gì làm game tốt hơn"** — có giá trị độc lập với sản phẩm.

**(d) Vì Việt Nam + Đông Nam Á là thị trường bị bỏ trống.** Poki mời-mới-mới-được-vào. Studio SEA
không có kênh phân phối + không có kênh gọi vốn. Game9K mở cả hai.

### WHO — Ai tham gia, ai trả tiền?

| Vai | Họ là ai | Họ nhận gì | Họ trả gì |
|---|---|---|---|
| **Người chơi** | 16–34, mobile-first, ĐNA | Chơi miễn phí, thưởng theo mùa | Thời gian (và tuỳ chọn: tiền) |
| **Studio** | 2–20 người, làm HTML5 | Phân phối, dữ liệu, vốn theo version | 30% doanh thu ads, 1% phí giao dịch bond |
| **Người tài trợ** | Người chơi có ví, cộng đồng game | Quyền nhận % revenue share của **một version** | Vốn, chịu rủi ro |
| **Người xác minh** | Cộng đồng độc lập, có stake | Phí xác minh milestone | Stake (bị slash nếu sai) |

**Ai trả tiền cho nền tảng:** quảng cáo (chủ yếu), phí giao dịch bond, phí dịch vụ studio.
**Không** kiếm tiền từ việc người chơi thua lỗ.

### WHERE — Thị trường nào, ở đâu?

| | |
|---|---|
| **Thị trường vào** | Việt Nam + Đông Nam Á trước (game HTML5, chi phí sản xuất thấp, dân số trẻ) |
| **Hạ tầng** | Cloud single-region (Singapore), Cloudflare edge |
| **On-chain** | Solana mainnet-beta (chi phí giao dịch thấp, thanh khoản tốt) |
| **Pháp lý** | **Không mở bán token cho nhà đầu tư Việt Nam** ở giai đoạn 1. Xem [§9](#9-rủi-ro--cách-tự-khoá-tay) — đây là ràng buộc, không phải lựa chọn |

### WHEN — Khi nào, theo mốc nào?

| Giai đoạn | Thời lượng | Cột mốc quyết định đi tiếp |
|---|---|---|
| **P0 · Portal** | Sprint 0–5 | 3 studio ngoài, 500 người chơi/tuần, D7 ≥ 20% (mốc ngành: median dưới 4%, top 25% là 6–7% — xem [§6.2b](#62b-đối-chiếu-mức-trung-bình-ngành--và-hai-phép-tính-chúng-tôi-làm-sai)) |
| **P1 · Launchpad** | Sprint 6–8 | 10 studio Silver+, **3 version bond hoàn thành**, escrow giải ngân đúng hạn |
| **P2 · Kinh tế** | Sprint 9–12 | 40k VPH/tuần, BotShare < 8%, RatingTrust ≥ 85% |

**Điều kiện dừng (kill criteria) — ghi trước, không thương lượng sau:**
nếu hết P1 mà **không có 3 bond nào hoàn thành milestone**, mô hình không hoạt động ⇒ pivot sang
revenue-share thuần (không có bond). Xem [ADR-0011](../08-adr/ADR-0011-legal-posture.md).

### HOW — Làm thế nào, và làm bằng gì?

**Cách tiếp cận: frontend-first + contract-first.**

```
P01 Yêu cầu  →  P02 UX (prototype click được)  →  P03 API + data model
                          ↓
                P04 Backend từng module
                          ↓
                P05 NFR / bảo mật  →  P06 Deploy
```

Mỗi phase có **cổng do con người ký** (HITL), không tự động pass.
Đây không phải quy trình đẹp trên giấy — nó được **thực thi bằng CI**: 9 bài kiểm tự động chặn
tài liệu lệch với code (`scripts/check_*.py`).

**Công nghệ (đã chọn có lý do, không theo trend):**

| Tầng | Chọn | Vì sao |
|---|---|---|
| Web | Next.js 14 | SEO cho discovery + preview per PR |
| API | NestJS + PostgreSQL 16 | Modular monolith đủ cho 12 sprint; tách sau khi cần |
| **Telemetry** (số đo tự động gửi từ game về: giờ chơi, crash, màn bị bỏ) | Valkey Streams + ClickHouse | 90% traffic là telemetry ⇒ tách khỏi API |
| On-chain | Anchor 0.32.x, 4 program | Tách theo vòng đời tiền (registry/curve/escrow/rewards) |
| Indexer | Rust | 1k+ tx/s, không GIL |

Chi tiết đầy đủ: [C4 model](../10-architecture/c4-model.md) · [Roadmap 12 sprint](../07-delivery/roadmap.md).

---

## 4. SWOT

### Strengths — Điểm mạnh

| # | Điểm mạnh | Bằng chứng / vì sao khó copy |
|---|---|---|
| S1 | **Version là đơn vị kinh tế** — không đối thủ nào làm cả 3 cùng lúc | [Bảng so sánh 6 mô hình](../01-requirements/competitive-reference.md#6-ba-đối-thủ-năm-2026--ai-có-version-ai-không) |
| S2 | **Play-gate nằm on-chain** — không bypass được qua RPC | Thiết kế program, [instructions B3](../05-contracts/instructions.md) |
| S3 | **Escrow + milestone + immutable 90 ngày** — cưỡng chế được lời hứa | [ADR-0007](../08-adr/ADR-0007-program-upgrade-policy.md) |
| S4 | **Tham số kinh tế đã mô phỏng** — không chọn bằng cảm tính | 9 kịch bản PASS, 1.000 kịch bản curve không arbitrage ([`sim/`](../../sim/RESULTS.md)) |
| S5 | **Chi phí hạ tầng thấp** — ~$1.230/tháng ở base, tức **~$2,37/1.000 VPH**. Để so: eCPM rewarded pha trộn toàn cầu là **$8–$12** (2026), nên chi phí hạ tầng chỉ chiếm **~20–30%** doanh thu quảng cáo *nếu* bán được ở mức giá đó | [deployment §8](../10-architecture/deployment.md) · [§6.2b](#62b-đối-chiếu-mức-trung-bình-ngành--và-hai-phép-tính-chúng-tôi-làm-sai) |
| S6 | **Quy trình đã kiểm chứng bằng CI** — tài liệu không lệch code | 9 fitness function, gate không tự ký |
| S7 | **Guest-first** — 70% người chơi không bị chặn ở bước nối ví | [ADR-0004](../08-adr/ADR-0004-guest-first.md) |
| S8 | **Mỗi tuyên bố có một artifact chạy lại được** — không có "tin chúng tôi" nào trong tài liệu này. 63 tuyên bố số học khoá bằng `check_paper_numerics.py` (83 kiểm), 4 nguyên tử đối chiếu `yellowpaper-formal-vi.md`, và mọi tham số kinh tế do `sim/tokenomics_sim.py` sinh ra. Người phản biện **không cần tin** — chỉ cần chạy một lệnh | [§12](#12-phụ-lục-bằng-chứng) · [`scripts/check_paper_numerics.py`](../../scripts/check_paper_numerics.py) · [`sim/RESULTS.md`](../../sim/RESULTS.md) |
| S9 | **Tài liệu tự bác bỏ chính nó, có ghi ngày.** §6.2b công bố *hai phép tính chúng tôi đã làm sai*; §③ ghi *"0% chênh lệch giá"* từng sai và sai theo hướng bất lợi cho người mua; §④ ghi `−12,88%` là **cận lý thuyết không cài được** thay vì con số đẹp hơn. Một whitepaper sửa lỗi công khai thì lỗi còn lại **đáng tin hơn**, không kém đi | [§6.2b](#62b-đối-chiếu-mức-trung-bình-ngành--và-hai-phép-tính-chúng-tôi-làm-sai) · [§11](#11-điều-chúng-tôi-không-hứa) |
| S10 | **Ngưỡng cổng được bảo vệ bởi CI, không bởi lời hứa.** Việc dễ nhất khi gọi vốn là *hạ ngưỡng cho mọi dự án đều qua*. `check_governance.py` khoá `N_duel ≥ 50`, `LCB > 0.50`, `RatingTrust ≥ 0.85`, `θ_diff = 800 bps`; `check_paper_numerics.py` chứng minh `N=50` ở `52%` **vẫn trượt** `LCB` ⇒ ngưỡng còn tác dụng. Sửa ngưỡng = CI đỏ | [`scripts/check_governance.py`](../../scripts/check_governance.py) · [`scripts/check_paper_numerics.py`](../../scripts/check_paper_numerics.py) §9 |

### Weaknesses — Điểm yếu

| # | Điểm yếu | Mức | Cách xử lý (thật, không né) |
|---|---|---|---|
| W1 | **Chưa có người dùng nào** — cold start hai chiều (cần game + cần người chơi) | **Cao** | Bắt đầu bằng 3 studio quan hệ sẵn; không mở launchpad trước khi có 500 người chơi/tuần |
| W2 | **Đội nhỏ, chưa từng vận hành hệ thống giữ tiền** | **Cao** | Audit ngoài bắt buộc; multisig 4/7; immutable sau 90 ngày; bug bounty |
| W3 | **Phụ thuộc pháp lý** — chưa có ý kiến luật sư về token tại VN | **Cao** | [ADR-0011](../08-adr/ADR-0011-legal-posture.md) đang `Proposed — blocking GA`; fallback = bỏ bond |
| W4 | **Không sở hữu game nào** ⇒ không có nội dung độc quyền | Trung bình | Đây là lựa chọn có chủ đích (trung lập). Bù bằng dữ liệu + phân phối |
| W5 | **Cần thanh khoản sau graduation** — bond mỏng thì giá sập | Trung bình | Lock LP 12 tháng; cảnh báo công khai; không hứa thanh khoản |
| W6 | **Chưa có thương hiệu** | Trung bình | Cần 2–3 case study studio thành công trước khi gọi vốn vòng sau |

### Opportunities — Cơ hội

| # | Cơ hội | Quy mô / tín hiệu |
|---|---|---|
| O1 | **Portal game vẫn tăng trưởng** — BSMNT đạt 6M ví, 140K DAU | Nhu cầu phân phối có thật |
| O2 | **Tài trợ cộng đồng có thật** — B3 nhận $21M để làm đúng việc này | Nhà đầu tư tin mô hình |
| O3 | **Virtuals bỏ trống phần version** — họ có cơ chế nhưng không công khai/không gắn vốn | Cửa sổ 12–24 tháng trước khi họ làm |
| O4 | **Studio ĐNA không có kênh** — Poki mời-mới-vào, không có kênh vốn | Thị trường bị bỏ trống, cạnh tranh thấp |
| O5 | **Dữ liệu version là tài sản** — "cái gì làm game tốt hơn" | Có thể bán analytics (P2), không chỉ ads |
| O6 | **Chi phí on-chain thấp** — Solana | Bond nhỏ ($500–5k) khả thi, mở cho cộng đồng nhỏ |

### Threats — Mối đe dọa

| # | Đe dọa | Xác suất | Cách chống |
|---|---|---|---|
| T1 | **Đối thủ lớn copy** (Poki, B3 thêm rating theo version) | **Cao** | Lợi thế không nằm ở feature mà ở **dữ liệu tích luỹ** + quan hệ studio. Đi trước 12 tháng |
| T2 | **Quy định VN siết token** | **Cao** | Fallback đã thiết kế: bỏ bond → revenue-share off-chain. Sản phẩm vẫn sống |
| T3 | **Bot tinh vi lách PoPW** | Cao | Nhiều tín hiệu độc lập + lấy mẫu người thật 0,5% + trả tiền chậm 7 ngày + **clawback** (thu hồi lại tiền đã trả nếu phát hiện gian lận) |
| T4 | **Vụ rug pull lớn làm mất niềm tin toàn ngành** | Trung bình | Escrow + milestone + không hứa lợi nhuận. Nhưng **không kiểm soát được** thị trường |
| T5 | **Studio tốt nhất bị Poki độc quyền** | Trung bình | Không bắt exclusive; cạnh tranh bằng dữ liệu + vốn theo version |
| T6 | **Không ai dùng bond** vì quá phức tạp | Trung bình | Onboard bằng "sponsor một version" thay vì "đầu tư"; copy đơn giản hoá |

### Ma trận chiến lược (TOWS)

| | **O** (cơ hội) | **T** (đe dọa) |
|---|---|---|
| **S** (mạnh) | **SO — tấn công:** dùng play-gate + escrow để chiếm khoảng trống version mà Virtuals bỏ trống (O3), nhắm studio ĐNA không có kênh (O4). Bán **tính kiểm chứng được** (S8, S10) cho quỹ: đây là thứ một launchpad thông thường không thể copy bằng marketing | **ST — phòng thủ:** dữ liệu tích luỹ + quan hệ studio là hào chống copy (T1); ngưỡng cổng khoá bằng CI nên **không ai hạ được lặng lẽ** (S10) — kể cả đội này; fallback pháp lý đã có sẵn (T2) |
| **W** (yếu) | **WO — sửa điểm yếu bằng cơ hội:** dùng nhu cầu B3 đã chứng minh (O2) để có 3 studio đầu tiên; giải W1 (cold start) | **WT — tránh vùng chết:** **không** mở bond trước khi có 500 người chơi/tuần. Đây là điểm chết của Virtuals (85%) |

> **Đọc TOWS thế nào:** ô **WT** quan trọng nhất. Nó nói rằng **thứ tự** quan trọng hơn **tính năng**.
> Làm launchpad trước khi có người chơi = lặp lại sai lầm của Virtuals.

---

## 5. Vì sao điều này mới

### 5.1 Đối chiếu 6 mô hình

| | Có portal | Có vốn cộng đồng | Có version | Có proof-of-play |
|---|---|---|---|---|
| Poki | ✅ | ❌ | 🟡 (ẩn) | ❌ |
| arena.io | ✅ | ❌ | ✅ chỉ rating | 🟡 |
| pump.fun | ❌ | ✅ | ❌ | ❌ |
| Notcoin | ❌ | 🟡 | ❌ | 🟡 |
| FOMO | ❌ | ❌ | ❌ | ❌ |
| Virtuals | ❌ | ✅ | 🟡 nội bộ | ❌ |
| BSMNT / B3 | ✅ | ✅ theo game | ❌ | ❌ |
| **Game9K** | **✅** | **✅ theo version** | **✅** | **✅** |

### 5.2 Điều mới cụ thể (không phải "chúng tôi tốt hơn")

> Năm điều dưới đây đều là **hệ quả** của một phát biểu duy nhất —
> [**Nguyên lý đơn vị Khánh (KVU)**](../00-framework/nguyen-ly-don-vi-khanh.md):
> *đơn vị tài sản là phiên bản, không phải con game.* Mới #1 và #3 là hệ quả trực
> tiếp; #2, #4, #5 là cơ chế cần có để đơn vị đó đáng tin.

**Mới #1 — Version Bond.** Một đợt tài trợ cộng đồng gắn với **một bản cập nhật cụ thể**
có milestone, có escrow, và có hoàn tiền nếu fail. Không phải "fund the game", mà là "fund v1.5 với 3 mục tiêu".
*Chúng tôi chưa tìm thấy launchpad nào làm đúng như vậy ở cấp phiên bản — IGO gắn với **game**, không với **version**.
Đây là **hệ quả trực tiếp của KVU**: nếu đơn vị là phiên bản thì escrow phải theo phiên bản.
Phân loại: `NO_COUNTEREXAMPLE` ([ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md)).*

**Mới #2 — Play-gate on-chain áp lên tài trợ.** Quyền tham gia một đợt tài trợ bị ràng buộc
bởi **hành vi sử dụng thật** (giờ chơi), được kiểm bởi smart contract, không bởi giao diện.
*Play-gate tự nó không mới; áp nó **lên quyền tài trợ** thì chúng tôi chưa tìm thấy ở nơi khác.
Phân loại: `NO_COUNTEREXAMPLE`.*

**Mới #3 — Điểm version có trọng số proof-of-play + neo merkle.** Điểm của một bản game
là **có thể kiểm chứng công khai** và **không mua được** bằng tiền (chỉ mua được bằng giờ chơi,
và mua bằng giờ chơi thì đắt hơn giá trị thu được).
*Neo merkle đã phổ biến; neo **điểm version** thì chúng tôi chưa tìm thấy.
Phân loại: `NO_COUNTEREXAMPLE`.*

**Mới #4 — Tăng trưởng gắn với cột mốc đo được.** Emission (thưởng mùa) chỉ mở khi version đạt
Traction Milestone (VPH, rating, retention). Không có thưởng cho việc "tồn tại".

**Mới #5 — Ngưỡng chất lượng được khoá bằng CI thay vì bằng cam kết.** Ở mọi mô hình cùng loại,
"ngưỡng" là một con số trong tài liệu, và tài liệu đó do chính người gọi vốn viết. Ở đây
`N_duel ≥ 50`, `LCB > 0.50`, `RatingTrust ≥ 0.85`, `b_exit ≤ 800 bps` nằm trong
[`check_governance.py`](../../scripts/check_governance.py) và
[`check_paper_numerics.py`](../../scripts/check_paper_numerics.py): hạ ngưỡng làm **CI đỏ**.
Đây không phải điều mới về *ý tưởng* (ai cũng nói mình kỷ luật), mà mới về **cơ chế cưỡng chế**
— và cơ chế thì kiểm được, còn lời hứa thì không.

### 5.3 Điều KHÔNG mới (thừa nhận rõ)

Chúng tôi đứng trên vai người khác, và nói rõ:

- Bonding curve: **không mới** — học từ pump.fun, chọn lại tham số bằng mô phỏng.
- SDK 5 hàm: **không mới** — tương thích Poki để giảm chi phí port cho studio.
- Merkle airdrop: **không mới** — kỹ thuật phổ biến.
- Guest-first: **không mới** — Notcoin đã chứng minh.
- **Token riêng cho từng game: không mới** — **Illuvium** đã làm: phát hành `ILV` cộng với
  token riêng cho từng game trong bộ ba của họ. Đây là **tiền lệ gần nhất** với điều chúng
  tôi làm, và phải nêu ra.

**Ranh giới chính xác — vì dễ nói sai:**

| | Illuvium (2021) | Game9K |
|---|---|---|
| Đơn vị tách | **tựa game** | **phiên bản** của một tựa game |
| Một game lên v1.0 → v5.0 | vẫn **một** tài sản | **năm** tài sản riêng, mỗi cái có curve + escrow + điểm |
| Escrow + milestone theo đơn vị | Không | Có |
| Cổng chất lượng on-chain theo đơn vị | Không | `GATE_TABLE` theo `(thể loại, phiên bản)` |

> **Vì vậy chúng tôi KHÔNG nói "chưa ai từng tách tài sản".** Illuvium đã tách, ở cấp game.
> Điều chúng tôi chưa tìm thấy ai làm là tách **đến cấp phiên bản**: mỗi lần studio phát
> hành v1.5, đó là một đơn vị tài sản mới với escrow và cổng chất lượng riêng. Nếu bạn biết
> ai đã làm điều đó, xin cho chúng tôi biết — phân loại: `NO_COUNTEREXAMPLE`, xem
> [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md).

**Cái mới nằm ở việc ghép chúng lại quanh một đơn vị khác: version.** Ghép đúng là khó, không phải dễ.

---

## 6. Mô hình kinh doanh

### 6.1 Năm nguồn thu (thứ tự theo độ chắc chắn)

| # | Nguồn | Cách tính | Bắt đầu từ | Đặc tả | Độ chắc chắn |
|---|---|---|---|---|---|
| 1 | **Chia sẻ doanh thu quảng cáo** | 70% studio / 30% nền tảng (100% nếu traffic tự mang) | P0 | ⚠️ mô hình, chưa có hợp đồng | **Cao** — mô hình Poki đã chứng minh |
| 2 | **Phí giao dịch Version Bond** | 100 bps (1%) mỗi lần mua/bán trên curve | P1 | ✅ **đặc tả đầy đủ** — `LaunchAccount`, **bất biến** | Cao — xem ghi chú |
| 3 | **Phí dịch vụ studio** | Analytics nâng cao, slot nổi bật | P1 | ⚠️ chưa có bảng giá | Trung bình |
| 4 | **Phí graduation** | 200 bps của `proceeds` = **1,5222 SOL**/launch | P1 | ✅ **đặc tả đầy đủ** — có công thức | Trung bình |
| 5 | **Phí xác minh milestone** | Tính trên mỗi lần verify | P2 | ⚠️ chưa có đơn giá | Thấp |

**Không có nguồn thu nào từ:** người chơi thua lỗ, phí ẩn, bán dữ liệu cá nhân.

> **Chỉ 2 trong 5 dòng có đặc tả đầy đủ** (dòng 2 và 4). Ba dòng còn lại là **mô hình
> chưa có hợp đồng hoặc đơn giá**. Khi báo cáo cho nhà đầu tư, phải nói rõ điều này —
> không được trình bày cả năm dòng như nhau.
>
> **Phí giao dịch (dòng 2) là bất biến theo launch.** Ghi vào `LaunchAccount` lúc
> `register_launch`, không có instruction nào sửa được sau đó, và `terms_hash` không
> đổi. Muốn đổi phí cho launch **tương lai** phải upgrade cả program qua Squads 4/7 +
> 48h. Đây là quyết định của PO ngày 2026-11-22, chốt cách đọc (A) của
> [`yellowpaper §2.4.7`](yellowpaper-vi.md#247-mâu-thuẫn-đã-phát-hiện-đổi-trade_fee_bps-không-có-instruction).

### 6.1b Đối chiếu với mô hình doanh thu của các nền tảng đã có

X World Games — nền tảng 203 game, thành lập 2018 — công bố **4 dòng doanh thu**:
NFT sales · player subscriptions/services · transaction fees · advertising & partnerships.

| | X World Games | Game9K |
|---|---|---|
| Số dòng công bố | 4 | 5 |
| Dòng gắn với **hành động thật** của người chơi/studio | 2 (subscriptions, transaction fees) | **5** — cả năm đều gắn hành động |
| Dòng từ **phát hành token** | **Có** — mining pool 49% tổng cung | **Không có** |
| Dòng từ **bán NFT của chính nền tảng** | Có | Không (NFT thuộc studio) |
| Kết quả vốn hoá token (11/2026) | ~$154K | chưa có token |

**Điều đáng chú ý:** XWG có 4 dòng doanh thu nhưng **49% tổng cung** dành cho mining pool —
tức nguồn cung theo lịch trình tăng nhanh hơn doanh thu. Game9K **không có mining pool**,
nên không có dòng nào phải trả bằng lạm phát.

*Số liệu XWG: whitepaper v2.0.0 §Token Metrics; vốn hoá token theo dữ liệu thị trường công
khai tháng 10/2026, **bên thứ ba, chưa tự kiểm chứng**.*

### 6.2 Kinh tế đơn vị (base scenario)

| Mục | Số | Cách tính ra số đó |
|---|---|---|
| VPH/tuần (base) | 120.000 | Mục tiêu GA Phase 1 (S12) |
| Hạ tầng/tháng | ~$1.230 | [`deployment §8`](../10-architecture/deployment.md) — chỉ hạ tầng, không có người |
| **Chi phí hạ tầng / 1.000 VPH** | **~$2,37** | $1.230 ÷ (120.000 × 4,33 VPH/tháng) × 1.000 |
| Doanh thu ads / 1.000 VPH | ~$2,40 | **Xem phép tính kiểm tra ngay dưới — cần đọc kèm giả định** |
| **Chênh lệch (doanh thu − hạ tầng)** | **~$0,03** | $2,40 − $2,37 — **gần như hoà, không phải biên 73%** |

Ba kịch bản đầy đủ (pessimistic / base / optimistic): [`waf-review §5.1`](../06-nfr/waf-review.md).

### 6.2b Đối chiếu mức trung bình ngành — và hai phép tính chúng tôi làm sai

Khi chuẩn bị mục này, chúng tôi viết hết các phép tính ra giấy thay vì tin con số có sẵn.
**Hai phép tính không khớp.** Cả hai đều nằm trong bản trước của tài liệu này. Sửa công
khai quan trọng hơn che đi — nhất là khi tài liệu này dùng số học để thuyết phục.

#### Lỗi 1 — doanh thu ads tính ra không khớp eCPM và thời lượng phiên

Con số **$2,40 / 1.000 VPH** được dựng từ hai giả định: **eCPM $3** và **phiên 8 phút**.
Hai giả định đó không khớp nhau.

**Phép tính đầy đủ — ai cũng kiểm lại được:**

```
1 VPH = 60 phút người chơi
Số phiên trong 1 VPH      = 60 ÷ 8            = 7,5 phiên
Nếu 1 quảng cáo mỗi phiên = 7,5 lượt hiển thị
Doanh thu 1 VPH           = 7,5 × $3 ÷ 1.000  = $0,0225
Doanh thu 1.000 VPH       = $0,0225 × 1.000   = $22,50   ← không phải $2,40
```

**Nghĩa là:** với eCPM $3 và phiên 8 phút, **chỉ cần một lượt hiển thị mỗi phiên** thì
1.000 VPH đã cho **$22,50**, gấp gần **10 lần** con số đang ghi. Để ra đúng $2,40 thì phải
giả định **0,107 lượt hiển thị mỗi phiên** — tức khoảng **1 quảng cáo mỗi 9 phiên chơi**.

Giả định đó **không sai về mặt thận trọng** (nó rất bảo thủ), nhưng nó **không được nêu
ra**, và đó là lỗi. Từ nay bảng ghi rõ cả ba tham số, không chỉ eCPM.

**Mức trung bình ngành để so — mọi số có năm và nguồn:**

| Chỉ số | Trung bình ngành | Nguồn (năm) |
|---|---|---|
| **eCPM quảng cáo thưởng (rewarded) — Mỹ/Canada** | **$15 – $28** | Benchmark công khai 2026 (PixelGameCraft, Playgama) |
| eCPM rewarded — EU | $8 – $15 | cùng nguồn |
| eCPM rewarded — thị trường bậc 3 (Ấn Độ, Brazil) | $1 – $3 | cùng nguồn |
| **eCPM rewarded — pha trộn toàn cầu** | **$8 – $12** | cùng nguồn (dùng $10 làm mốc giữa) |
| eCPM quảng cáo xen (interstitial) | $3 – $12 (Mỹ), $2 – $8 (EU), $0,50 – $2 (bậc 3) | cùng nguồn |
| eCPM banner | $0,20 – $1,50 | cùng nguồn — "gần bằng 0" |
| **Tỷ lệ người chơi chọn xem quảng cáo thưởng** | **50 – 65%** người dùng hoạt động | Benchmark công khai 2026 |
| **Thời lượng phiên — web game (Mỹ)** | **30 phút** (1,74 tỷ phiên, 5/2025–5/2026) | CrazyGames, công bố 5/2026 |
| Thời lượng phiên — mobile median | 3,1 – 3,5 phút | GameAnalytics 2026 (dữ liệu 2025) |
| Thời lượng phiên — mobile top 25% | ~5,2 phút | cùng nguồn |
| **D1 retention — mobile median** | **~22%** | GameAnalytics 2026 (16.262 game) |
| **D7 retention — mobile median** | **dưới 4%** | cùng nguồn |
| D7 retention — mobile top 25% | 6 – 7% | cùng nguồn |
| D1 retention — web game casual (cao) | 48 – 52% | Case study 1 game web, Q3–Q4 2025 |

> **Ba điều bảng này nói về chúng tôi, và điều thứ ba là điều khó nghe nhất:**
>
> **① Giả định 8 phút/phiên rất thận trọng so với web game.** CrazyGames đo **30 phút**
> trung bình trên 1,74 tỷ phiên. Nhưng đó là *toàn bộ* web game; game arcade ngắn hơn
> nhiều, và game của chúng tôi ở P0 là game arcade. Giữ 8 phút là hợp lý cho tới khi có
> số đo thật từ telemetry của chính mình.
>
> **② Mục tiêu D7 ≥ 20% ở §8 là rất tham vọng, không phải mức trung bình.** D7 median
> của toàn ngành mobile là **dưới 4%**; top 25% là 6–7%; top 10% là 11–12%. Mục tiêu 20%
> nằm giữa top 10% và top 1%. Chúng tôi giữ mục tiêu đó **vì đây là mục tiêu, không phải
> dự phóng** — nhưng phải nói rõ nó không phải kỳ vọng trung bình, và nếu không đạt thì
> mô hình vẫn sống (xem bảng độ nhạy dưới).
>
> **③ Con số $2,40 đang thận trọng hơn ngành rất nhiều, và điều đó làm mô hình trông
> tệ hơn thực tế.** Với eCPM pha trộn toàn cầu $10 và 1 quảng cáo thưởng mỗi phiên, doanh
> thu là **$75 / 1.000 VPH** — gấp 31 lần con số đang ghi. Chúng tôi **không** đổi con số
> cơ sở sang $75, vì lý do ở dưới.

**Vì sao vẫn giữ con số cơ sở thấp — ba lý do, không phải một:**

1. **Chưa có số đo của chính mình.** Mọi số ngành ở trên là của người khác, trên traffic
   của người khác, thường là traffic Mỹ/EU. Traffic của chúng tôi ở P0 là Đông Nam Á —
   nơi eCPM rơi vào nhóm **$1–$3**. Dùng $10 cho traffic Việt Nam là tự lừa mình.
2. **Chưa có fill rate.** eCPM chỉ có ý nghĩa khi quảng cáo thực sự được lấp. Ở thị
   trường mới, fill rate thấp hơn nhiều so với mức >95% của traffic tier-1.
3. **Mô hình phải sống ở kịch bản xấu.** Một whitepaper gọi vốn mà cơ sở đã là kịch bản
   lạc quan thì không còn chỗ cho kịch bản xấu — và nhà đầu tư sẽ tự trừ đi phần lạc quan
   đó, nhưng trừ nhiều hơn mức chúng tôi cộng vào.

**Bảng độ nhạy — để nhà đầu tư tự chọn giả định thay vì tin con số của chúng tôi:**

| eCPM pha trộn | Lượt hiển thị / phiên | Doanh thu / 1.000 VPH | Chênh lệch vs $2,37 hạ tầng | Ghi chú |
|---|---|---|---|---|
| **$1** (bậc 3, chỉ interstitial) | **0,32** | **$2,40** | **~$0,03 (≈ hoà)** | **kịch bản cơ sở đang dùng** |
| $3 (interstitial toàn cầu) | 0,107 | $2,41 | ~$0,04 | cùng doanh thu, eCPM cao hơn nhưng ít quảng cáo hơn |
| $3 | 1,0 | $22,50 | ~$20,13 (**89%**) | một interstitial mỗi phiên |
| $8 (rewarded, pha trộn thấp) | 0,6 | $36,00 | ~$33,63 (**93%**) | rewarded + 60% chọn xem |
| $10 (rewarded pha trộn giữa) | 1,0 | $75,00 | ~$72,63 (**97%**) | **kịch bản lạc quan, không dùng làm cơ sở** |

**Kiểm chứng phép tính trong bảng** (chạy được, không phải đọc bằng mắt):
`lượt/phiên × (60 ÷ 8) × eCPM = $/1.000 VPH`. Ví dụ dòng cơ sở: `0,32 × 7,5 × $1 = $2,40`.

> **Cách đọc bảng này — hai điều dễ hiểu sai:**
>
> **① "Chênh lệch" chỉ so với chi phí hạ tầng, không phải lợi nhuận.** Con số 89–97% ở
> các dòng dưới **không** có nghĩa lãi 89–97%. Nó có nghĩa *chi phí hạ tầng* gần như
> không đáng kể so với doanh thu quảng cáo. Toàn bộ chi phí thật — đội ngũ, marketing,
> pháp lý — nằm ngoài bảng này (xem [§10.2](#102-vốn-cần-dùng-để-làm-gì-không-phải-để-chạy)).
>
> **② Dòng cơ sở gần như hoà, và đó là sự thật cần nói.** Ở $2,40 doanh thu và $2,37 hạ
> tầng, mô hình **không có lãi ở tầng hạ tầng** — nó chỉ vừa đủ. Điều này không làm mô
> hình sụp, vì (a) $2,37 là chi phí ở mức 120.000 VPH/tuần, và chi phí này **giảm theo quy
> mô** nhanh hơn doanh thu tăng; (b) doanh thu thật gần như chắc chắn cao hơn $2,40 khi có
> số đo thật. Nhưng nếu ai đó đọc bản trước và tin "biên 73%", họ đã tin một con số sai.

#### Lỗi 2 — chi phí mỗi 1.000 VPH, và biên gộp, đều sai

Bản trước ghi **"chi phí / 1.000 VPH ~$0,65"** và **"biên gộp ~73%"**. Phép tính:

```
$1.230 hạ tầng/tháng ÷ (120.000 VPH/tuần × 4,33 tuần/tháng) × 1.000
= $1.230 ÷ 520.000 × 1.000
= $2,37 / 1.000 VPH          ← không phải $0,65
```

Để ra $0,65 thì cần **4,77 triệu VPH/tháng** — gấp **9 lần** mục tiêu 120.000 VPH/tuần.
Con số $0,65 không đến từ phép tính nào trong tài liệu này.

**Hệ quả, và đây là phần phải nói thẳng:** với doanh thu cơ sở $2,40 và chi phí hạ tầng
$2,37, **chênh lệch chỉ còn ~$0,03 / 1.000 VPH — gần như hoà**, không phải biên 73%.
Ở kịch bản cơ sở, doanh thu quảng cáo **vừa đủ trả tiền hạ tầng**, chưa nói tới đội ngũ.

**Nguồn gốc của $0,65:** con số này có thật trong [`waf-review §5.1`](../06-nfr/waf-review.md),
nhưng ở đó hạ tầng là **$3.100/tháng** (đã gồm buffer), không phải $1.230:

```
$3.100 ÷ 520.000 × 1.000 = $5,96   ← cũng không phải $0,65
```

Nên $0,65 **không đúng ở cả hai nguồn**. Đây là lỗi số học lan từ `waf-review` sang
whitepaper, và nó đã tồn tại qua nhiều lần rà soát vì **không có test nào kiểm số học
trong tài liệu** — chỉ có test kiểm link và anchor.

**Ba việc đã làm để lỗi này không lặp lại:**

| Việc | Trạng thái |
|---|---|
| Ghi phép tính ngay trong bảng, cạnh con số | ✅ đã làm — cột "Cách tính ra số đó" |
| Tách rõ **chi phí hạ tầng** khỏi **chi phí vận hành có người** | ✅ đã làm — hai tài liệu đo hai thứ khác nhau |
| **Thêm test kiểm số học, chạy trong CI** | ✅ đã làm — [`scripts/check_whitepaper_math.py`](../../scripts/check_whitepaper_math.py), gắn vào workflow `docs` |
| Đối chiếu mọi con số với mốc trung bình ngành | ✅ đã làm — bảng ngay trên |

**Test đó bắt lỗi thật, không phải trang trí.** Đã kiểm bằng cách đột biến tham số:
đổi hạ tầng về $3.100 (mức `waf-review`) → **2 phép tính đỏ**; đổi thời lượng phiên
8 → 3 phút → **6 phép tính đỏ**. Nghĩa là nếu ai sửa tham số trong tài liệu mà không
sửa bảng, CI sẽ chặn.

> **Về dòng "biên gộp 73%":** kể cả khi phép tính đúng, "biên gộp" ở đây chỉ trừ **chi phí
> hạ tầng**. Nó không trừ đội ngũ, marketing, pháp lý, kiểm toán — tức gần như toàn bộ chi
> phí thật (xem [§10.2](#102-vốn-cần-dùng-để-làm-gì-không-phải-để-chạy)). Một con số "biên
> gộp" chỉ trừ hạ tầng là con số dễ gây hiểu sai, nên bảng nay gọi nó là **"chênh lệch"**
> và ghi rõ nó chỉ so với hạ tầng.

**Điều chúng tôi sẽ làm thay vì đoán thêm:** thay con số này bằng **số đo thật từ
telemetry của chính mình** ngay khi có, và ghi rõ ngày đo. Cho tới lúc đó, bảng độ nhạy
ở trên là cách trung thực nhất để trình bày một con số chưa biết.

### 6.3 Mô hình doanh thu nhìn 3 năm

```
Năm 1 ─── Ads + phí bond nhỏ          →  kiểm chứng mô hình, không tối ưu doanh thu
Năm 2 ─── Ads + bond + dịch vụ studio →  doanh thu thuê bao studio bắt đầu
Năm 3 ─── Ads + bond + analytics + marketplace item  →  đa dạng hoá
```

**Nguyên tắc:** không đánh đổi niềm tin lấy doanh thu ngắn hạn. Nếu một tính năng tăng doanh thu
nhưng làm tăng khả năng người chơi mất tiền, nó **không được làm** — bất kể số liệu đẹp.

---

## 7. Kinh tế đơn vị

### 7.1 Tham số Version Bond (đã khoá bằng mô phỏng)

| Tham số | Giá trị | Mốc ngành để so | Vì sao chọn giá trị này |
|---|---|---|---|
| Curve | constant-product `x*y = k` | pump.fun dùng cùng dạng | Đơn giản, đã kiểm chứng |
| Virtual SOL | 60 SOL | — | Đủ sâu để biến động nhỏ không phá giá |
| Supply trên curve | 600M / 1B (60%) | pump.fun: tỷ lệ tương tự | 60% cho cộng đồng |
| Graduation | 76,11 SOL thật (~$11.416 @ $150) | pump.fun **~85 SOL** (~$69.000 ở giá lúc đó), **theo phân tích on-chain 776.306 token (7/2026)** | Ngưỡng thấp hơn ⇒ cộng đồng nhỏ cũng đưa được game qua, không chỉ whale |
| Giá tăng trước graduation | **5,15×** | — | Đủ hấp dẫn, không tạo FOMO cực đoan |
| Phí giao dịch | 1% | **pump.fun 2026: 1,25%/lệnh trên curve** (trang phí 26/9/2025), hoặc **1%** theo tài liệu cũ hơn. PumpSwap sau graduation: **0,25%** | Thấp hơn mức 1,25% hiện hành của pump.fun |
| **Phí thoát sớm** | **4%** | **pump.fun không có phí này** — đây là điểm khác biệt cấu trúc, không phải khác biệt tham số | **Cơ chế chống bot quan trọng nhất** — xem §7.2 |
| Epoch / cap | `600s` · epoch tổng `10%` curve · **trần ví: `2%` tổng cung (hồ sơ A) / `5%` curve (hồ sơ B)** | — | Chặn bơm vốn làm méo giá |

> **Một chỗ trước đây chúng tôi ghi chưa chính xác:** bản trước nói phí 1% "thấp hơn
> pump.fun". Nếu lấy mốc là **1,25%/lệnh** (trang phí pump.fun, 26/9/2025) thì đúng.
> Nhưng nhiều nguồn vẫn ghi 1% — và pump.fun đã nhiều lần đổi mô hình phí (Project Ascend
> 9/2025, chia phí creator 1/2026, và tuyên bố miễn phí giao dịch trên app 7/2026).
> **Kết luận trung thực: mức phí của pump.fun là biến động, nên so sánh "thấp hơn" không
> phải một khẳng định bền.** Điều bền là **cấu trúc**: chúng tôi có phí thoát sớm, họ không.

### 7.2 Kiểm chứng: bot có lãi không?

| Kịch bản | Kết quả | Ý nghĩa |
|---|---|---|
| Bot mua rồi bán ngay (round-trip) | **−8,92%** | **Bot lỗ.** Đây là toàn bộ mục tiêu của phí thoát sớm |
| Người chơi mua và giữ đến graduation | **+268%** (bán thật trên DEX) · **+401%** (đánh dấu theo giá, không bán được hết) | Người kiên nhẫn + có niềm tin được thưởng |
| Người chơi 20% thời gian nhận | 5,0% pool | Thưởng theo đóng góp thật |
| Bán toàn bộ curve | Không thiếu collateral | Không có lỗ hổng kế toán |

Chi tiết 9 kịch bản S1–S9: [`sim/RESULTS.md`](../../sim/RESULTS.md).
Kiểm tra 1.000 kịch bản ngẫu nhiên: không arbitrage, giá đơn điệu, không vượt supply.

### 7.3 Phân bổ supply một Version Bond (khác pump.fun ở đâu)

| Phần | % | Ghi chú |
|---|---|---|
| Curve (cộng đồng) | 60% | Mua bán tự do |
| Player Reward Pool | 20% | Trả cho người chơi theo PoPW — **pump.fun không có** |
| Creator | 15% | **Vest theo giờ chơi thật**, không vest theo thời gian — **pump.fun không có** |
| LP | 5% | Lock 12 tháng |
| Team/đội nền tảng | **0%** | Nền tảng chỉ nhận phí, không nhận token |

> Dòng cuối là điểm đạo đức quan trọng: **nền tảng không có token của version nào**.
> Nếu có, nền tảng sẽ có động lực đẩy giá — và mọi thứ khác sẽ mất nghĩa.

---

## 8. Lộ trình & cột mốc

| Sprint | Nội dung | Cột mốc đo được |
|---|---|---|
| S0 | Cổng P01 + P02, prototype click được | Gate P01/P02 có người ký |
| S1–S2 | Nền tảng, registry, publish | Studio đầu tiên upload được game |
| S3–S4 | Play runtime, telemetry, PoPW v1 | Đo được VPH thật, chống spam cơ bản |
| S5 | Discovery, moderation, merkle | Rating neo on-chain mỗi giờ |
| **S6–S7** | **Curve program, escrow, indexer** | **3 bond trên devnet, escrow giải ngân** |
| S8 | Graduation, refund, season engine | 1 bond graduate thành công |
| S9 | Claim, payout, transparency | Người chơi nhận thưởng thật |
| S10 | **Sybil** v2 (một người tạo nhiều danh tính giả để farm thưởng), dispute, A/B | BotShare < 8% đo được |
| S11 | Hardening, load test, audit | 10 drill pass, audit không Critical |
| S12 | GA Phase 1 + buffer | 40k VPH/tuần |

**Đường găng:** P01 → P02 → P03 → S6 → Audit#1 → S8 → Audit#2 → GA.
Trễ ở S6 thì dời GA, **không** cắt test.

---

## 9. Rủi ro & cách tự khoá tay

### 9.1 Rủi ro lớn nhất không đến từ thị trường — nó đến từ chính chúng tôi

Rủi ro **R11** trong PRD là rủi ro **tự gây**: *nới điều kiện để tăng volume*.

Vì sao nó nguy hiểm: người đề xuất sẽ **đúng trong ngắn hạn**. Volume tăng thật, số liệu đẹp thật.
Hậu quả chỉ hiện ra 2–3 quý sau, khi người mua thua lỗ bỏ đi và không ai quay lại.

Virtuals là bằng chứng: họ chọn mở rộng thay vì siết, và có **85% agent chết**.

### 9.2 Cách chúng tôi làm cho việc "nới" trở nên khó

| Cơ chế | Tác dụng kinh doanh |
|---|---|
| Play-gate **on-chain**, không ở UI | Muốn nới phải sửa program đã deploy, không phải sửa config |
| Nâng cấp qua **Squads 4/7 + timelock 48h** | Cần 4/7 người ký; không thể sửa nhanh lúc 2h sáng |
| Program **immutable sau 90 ngày** | Sau 90 ngày, **không ai** nới được — kể cả founder |
| Tham số khoá bằng **file mô phỏng có test** | Đổi tham số phải pass 9 kịch bản, không đổi bằng cảm tính |

> **Câu để nhà đầu tư đánh giá chúng tôi:**
> *"Chúng tôi không hứa sẽ không bao giờ nới điều kiện. Chúng tôi làm cho việc đó không thể làm một mình,
> không thể làm nhanh, và sau 90 ngày là không thể làm nữa."*

### 9.2b Bốn nguyên tắc hiến pháp — không phải khẩu hiệu, mà là cấu trúc

§9.2 nói *cách* làm cho việc nới trở nên khó. Mục này nói **bốn điều không được viết
lại**, kể cả bởi người sáng lập, kể cả khi doanh thu đang chậm. Mỗi điều được chọn vì
nó chặn đúng một cách tự huỷ cụ thể mà các nền tảng tương tự đã dùng để tự huỷ.

#### ① Tách quyền kinh doanh khỏi quyền kiểm định

Bộ phận tăng trưởng doanh thu **không có quyền**: sửa ngưỡng Player Fit, sửa điểm
Arena, hay sửa danh sách ví đạt PoPW.

*Vì sao:* đây là nguyên tắc tách ban biên tập khỏi phòng quảng cáo trong toà soạn, và
tách khối thẩm định tín dụng khỏi khối kinh doanh trong ngân hàng. Nơi nào hai khối này
chung một người ký, nơi đó bị bán rẻ. Cụ thể hoá ở tầng mã: ngưỡng Gate nằm trong
`GATE_TABLE` có version và test khoá, không phải biến cấu hình đọc từ môi trường.

#### ② Bất biến luật chơi cho dự án đang chạy

Tham số đường cong, trần mua, và thời hạn hoàn tiền của một bond **chốt cứng lúc bond
mở** (`terms_hash` trên Solana). Ngay cả ban quản trị cũng **không thể sửa giữa đường**
mà không đổi được hash đó — và đổi hash là việc công khai, không phải việc cấu hình.

*Vì sao:* đây là chỗ `escrow` khác `config`. Một escrow có thể bị rút bằng admin key là
escrow **trên danh nghĩa**. Chốt bằng hash nghĩa là muốn lừa phải lừa **công khai**.

#### ③ Minh bạch hoá bằng chứng — để thị trường tự giám sát

Mỗi lần mở một chặng vốn, các con số dùng để quyết định **được ghi công khai**: VPH
trung bình, tỷ lệ phiên giữ chân, tỷ lệ thắng Arena, và **mã băm của báo cáo**. Ai
cũng đọc được.

*Vì sao:* nếu sàn hạ chuẩn mà không ai kiểm được, quy tắc ① và ② chỉ là giấy. Ghi hash
lên chain nghĩa là một người ngoài có thể **tự tính lại** từ dữ liệu thô và phát hiện
lệch. Đây là cách duy nhất để "đừng hạ chuẩn" không phải lời hứa.

#### ④ KPI Bắc Đẩu (North Star) không được là "số token đã tạo"

KPI duy nhất của CEO: **khối lượng giao dịch và tổng giờ chơi thật của các game sống
trên 90 ngày** (M2–M4+).

*Vì sao:* đây là nguyên tắc quan trọng nhất, và là nguyên tắc bị vi phạm nhiều nhất
trong ngành. Nếu KPI là "số token đã tạo", thì hạ chuẩn là cách **tăng KPI nhanh nhất** —
và bộ máy khuyến khích sẽ tự làm điều đó, không cần ai xấu tính. Chọn KPI chỉ tăng được
bằng cách làm **nhiều game tốt hơn** là bước duy nhất định hình hành vi thật.

> **Bảng kiểm để đọc lại mỗi quý** — nếu bất kỳ ô nào trả lời KHÔNG, mô hình đã bị nới
> và chữ "đầu tiên" ở câu mở không còn đúng:
>
> | Câu hỏi | Nếu KHÔNG |
> |---|---|
> | Người sửa ngưỡng Gate có độc lập với người hưởng doanh thu? | ① đã hỏng |
> | Hash điều khoản bond có đổi mà không công bố? | ② đã hỏng |
> | Dữ liệu thô của mọi lần mở chặng có đọc được từ ngoài? | ③ đã hỏng |
> | KPI đang chạy có phải "số game tốt hơn" thay vì "số token đã tạo"? | ④ đã hỏng |

### 9.2c Cám dỗ sẽ đến vào tháng thứ 3–6 — và câu trả lời phải viết trước

Một mục rủi ro thường chỉ nói "rủi ro là X". Mục này ghi rõ **câu sẽ được nói trong
phòng họp**, và câu trả lời. Viết trước vì lúc đó sẽ có người nói rất hợp lý:

> *"Tháng này chỉ có ít game vượt được cổng nên phí tăng chậm. Hay mình hạ ngưỡng chơi
> thử xuống, giảm số trận Arena, hoặc mở cho ví lớn mua tự do ngay giờ đầu để doanh số
> tháng này tăng?"*

**Câu trả lời bắt buộc: KHÔNG.** Ba lý do, xếp theo mức độ nghiêm trọng:

**① Thứ chúng tôi bán không phải "chỗ tạo token" — mà là "chứng nhận niềm tin".**
Tạo một token trên Solana tốn chưa tới $2; ai cũng làm được. Thứ khiến một nhà đầu tư
dám bỏ tiền vào một bond là **niềm tin rằng con số đằng sau nó không làm giả được**.
Hạ ngưỡng là **pha nước lã vào rượu để bán được nhiều chai hơn**: quý này lãi to, quý
sau mất thương hiệu, và **không lấy lại được** — vì thứ bị mất chính là thứ đang bán.

**② Nới cổng đưa chúng tôi vào vùng chết chiến lược.** Nếu nới, Game9K **quá lỏng**
để bảo vệ nhà đầu tư nghiêm túc, nhưng vẫn **quá rườm rà** so với một launchpad
không cổng trong mắt người lướt sóng 5 phút. Mất cả hai tệp khách hàng cùng lúc. Đây
không phải rủi ro lý thuyết — đó chính là vị trí Virtuals đang đứng, với 85% agent chết.

**③ Có cách tăng doanh thu không cần chạm vào cổng.** Muốn nhiều game qua cổng hơn thì
**nâng chất lượng studio**, không hạ xà ngang: báo cáo playtest nhanh, công cụ chỉ ra
người chơi bỏ đi ở phút thứ mấy, SDK gắn trong 10 phút. Muốn doanh thu mỗi game lớn hơn
thì **kéo dài tuổi thọ game đã qua cổng**: mùa giải, phí thanh khoản trên DEX, doanh thu
quảng cáo. Cả hai đều khó hơn hạ ngưỡng — và đó chính là lý do chúng đúng.

### 9.3 Ba rủi ro phải có người nhận

| # | Rủi ro | Ai chịu | Điều kiện dừng |
|---|---|---|---|
| R11 | Nới play-gate | Founder + 4/7 multisig | Không có ngoại lệ "khẩn cấp" |
| R1 | Bond bị coi là chứng khoán | Legal | Không GA nếu chưa có ý kiến luật sư |
| R2 | Bot lách PoPW | Risk lead | BotShare > 8% ⇒ dừng mở bond mới |

### 9.4 Pháp lý: ràng buộc cứng, không phải lựa chọn

Nghị quyết 05/2025/NQ-CP về thí điểm thị trường tài sản mã hoá (hiệu lực 09/09/2025, thí điểm 5 năm):
tài sản mã hoá theo cơ chế này **chỉ được chào bán cho nhà đầu tư nước ngoài**, thông qua đơn vị
được Bộ Tài chính cấp phép (vốn điều lệ tối thiểu 10.000 tỷ đồng).

**Hệ quả với Game9K:**
1. Giai đoạn 1: **không chào bán token cho nhà đầu tư Việt Nam**.
2. Version Bond chỉ hoạt động với người tham gia ngoài phạm vi điều chỉnh, hoặc trên devnet.
3. Fallback đã thiết kế: bỏ bond → **revenue-share off-chain** cho studio. Sản phẩm vẫn sống.

> Đây là lý do [ADR-0011](../08-adr/ADR-0011-legal-posture.md) đang `Proposed — blocking GA`.
> Chúng tôi **không** giả vờ rằng vấn đề này đã được giải.

---

## 10. Đội ngũ & nguồn lực

### 10.1 Cơ cấu cần có (11 người)

| Vai | Số lượng | Ghi chú |
|---|---|---|
| Product Owner | 1 | **Đang thiếu — Q-01 blocking gate P01** |
| Tech Lead / Architect | 1 | — |
| Backend (NestJS) | 2 | — |
| Frontend (Next.js) | 2 | — |
| On-chain (Rust/Anchor) | 1 | **Vị trí khó tuyển nhất** |
| Data/Risk (Python) | 1 | PoPW + sybil |
| Designer | 0,5 | P02 nặng, sau đó 0,5 |
| Trust/Moderation | 1 | Từ S5 |
| Compliance/Legal | 0,3 | Từ S0 |

### 10.2 Vốn cần (dùng để làm gì, không phải "để chạy")

| Hạng mục | Tỷ trọng | Vì sao |
|---|---|---|
| Nhân sự 12 sprint | ~70% | Chi phí chính; 290 điểm backlog |
| **Audit smart contract ×2** | ~12% | Bắt buộc trước mainnet; không thể cắt |
| Hạ tầng + RPC 12 tháng | ~8% | ~$1.230/tháng base |
| Legal opinion | ~5% | Chặn GA |
| Bug bounty + dự phòng | ~5% | Trả cho người tìm lỗi trước khi kẻ xấu tìm |

**Điều chúng tôi KHÔNG dùng vốn để:** mua người dùng, trả thưởng giả để tạo số liệu, mua thanh khoản.

> ⚠️ **Chưa có tổng số tiền.** Bảng trên là **tỷ trọng**, không phải ngân sách. Tài liệu
> này **không** công bố quy mô vòng gọi vốn và **không** có dự phóng OpEx theo năm —
> xem [§12 → *khoảng trống đã biết*](#khoảng-trống-đã-biết--và-vì-sao-chúng-được-ghi-thay-vì-bỏ-qua).
> Con số chi phí duy nhất có nguồn trong repo là **hạ tầng ~`$1.230`/tháng**
> ([`deployment §8`](../10-architecture/deployment.md)); nó **không** gồm lương, audit,
> hay pháp lý. Cộng sai ba khoản đó chính là lỗi `$760k` vs `$850k` từng có trong bản nháp.

### 10.3 Cái đã có sẵn (giảm rủi ro cho nhà đầu tư)

Toàn bộ tài liệu P01–P06 đã hoàn thành và **được CI kiểm chứng**:

| Artifact | Số lượng |
|---|---|
| Yêu cầu | 90 REQ, 80 story / 290 điểm, 79 kịch bản BDD |
| UX | 32 màn hình có spec, prototype click được 17 màn |
| API | OpenAPI 3.1, 99 operation, lint 0 error |
| Dữ liệu | 45 bảng, DDL parse 136 statement, ERD đầy đủ |
| On-chain | 4 program, 20 instruction, 10 account layout |
| Kiến trúc | C4 L1–L4, 6 sơ đồ động, deploy view |
| Quyết định | **18 ADR** có trạng thái + người ký |
| Kiểm chứng | 9 fitness function + 9 kịch bản kinh tế + 1.000 kịch bản curve |

Đây không phải slide. Đây là **repo có thể cho kỹ thuật đọc trong 1 ngày** để đánh giá.

---

## 11. Điều chúng tôi KHÔNG hứa

Phần này tồn tại vì một lý do: **các dự án khác không có nó**, và đó là dấu hiệu xấu.

| Không hứa | Vì sao nói rõ |
|---|---|
| ❌ Không hứa lợi nhuận, APY, "x100" | Bất hợp pháp ở nhiều nơi; và không ai biết trước |
| ❌ Không hứa token tăng giá | Token phản ánh sử dụng, không phải lời hứa |
| ❌ Không hứa tỷ lệ dự án chết < 50% | Đó là **mục tiêu**, chưa có dữ liệu. Ghi ở [§2.3](#23-kết-quả-kỳ-vọng) |
| ❌ Không hứa thanh khoản sau graduation | Bond mỏng thì giá sập — chúng tôi cảnh báo, không cam kết |
| ❌ Không hứa pháp lý đã rõ | [ADR-0011](../08-adr/ADR-0011-legal-posture.md) **đang chặn GA** |
| ❌ Không hứa không bao giờ nới điều kiện | Chúng tôi hứa làm cho việc nới **khó, cần 4/7 chữ ký, và bất khả thi sau 90 ngày** |
| ❌ Không hứa thắng đối thủ lớn | Poki có 10 năm; chúng tôi có 12 tháng đi trước ở một điểm cụ thể |

**Điều chúng tôi dám hứa:**

1. Mọi con số trong tài liệu này **kiểm lại được** — có nguồn, có ngày, có script.
2. Mọi tham số kinh tế **đã mô phỏng**, không chọn bằng cảm tính.
3. Mọi quyết định kiến trúc **có ADR** ghi lý do và phương án bị loại.
4. Nếu mô hình sai, chúng tôi **pivot công khai** theo kill criteria ở [§3 WHEN](#3-5w1h).

---

## 12. Phụ lục: bằng chứng

Mỗi tuyên bố trong white paper này có một artifact kiểm chứng được.

| Tuyên bố | Bằng chứng | Đường dẫn |
|---|---|---|
| Không ai làm version làm đơn vị | Bảng 6 mô hình | [`competitive-reference §6`](../01-requirements/competitive-reference.md#6-ba-đối-thủ-năm-2026--ai-có-version-ai-không) |
| Virtuals 1.232 agent, 85% chết, 6 agent > $1M | Census 10/2026 | `ownyourmind.ai/projects/virtuals` — registry census, không phải số tự công bố |
| pump.fun tốt nghiệp 0,89% (2025), ~1,15% (2026) | Dune/The Block 2025–2026 | `solanacompass.com`, `cryptopolitan.com` (2/2026) |
| 84,1% token tốt nghiệp tụt dưới 1/3 giá trong 20 phút | Nghiên cứu 41.470 token, 2026 | `pegasus.botdoctor.dev/guides/pump-fun-graduation-rate` |
| Ngưỡng tốt nghiệp pump.fun là ~85 SOL, không phải $69k | Phân tích on-chain 776.306 token, 7/2026 | `trader.scorplabs.online` |
| Arkham: 0,52% tốt nghiệp ở nhóm ví tạo nhiều nhất (2025) | 138.885 token, 729 tốt nghiệp | `medium.com/@porwalabhay830301` |
| Poki 2025: 625M người chơi, 1 tỷ lượt/tháng, 227 game mới | Phỏng vấn đồng sáng lập, 2/2026 | `mobidictum.com` · `techfundingnews.com` |
| Poki: 100M người chơi/tháng, 1.500 tựa, 600+ studio | Số tự công bố của Poki, 2026 | `developers.poki.com` · lưu ý: phân tích độc lập đặt MAU ~30M |
| **Ngành game không có quy ước version cố định** | Stack Exchange GameDev, 2013–2015; thực tiễn studio | `gamedev.stackexchange.com/q/48325` · `gamedev.stackexchange.com/q/108199` — "no standard… there is no such thing as a best practice" |
| **Chrome dùng `MAJOR.MINOR.BUILD.PATCH`, MAJOR là lịch phát hành** | Chromium release docs | `chromium.org/getting-involved/dev-channel` · Wikipedia *Chromium (web browser)* |
| **Google Play bắt buộc `versionCode` tăng nghiêm ngặt, không bắt buộc `versionName` tăng** | Google Play policy, 2026 | `appcircle.io/use-cases/android-app-versioning` · `uxcam.com/blog/app-versioning-best-practices` |
| **Poki có "Version" + Upload New Version, phải qua lại QA** | Poki For Developers docs, 2026 | `sdk.poki.com/what-is-p4d` · `sdk.poki.com/releaseprocess` |
| **eCPM rewarded: $15–28 (Mỹ/CA), $8–15 (EU), $1–3 (bậc 3), pha trộn $8–12** | Benchmark công khai 2026 | `pixelgamecraft.com/blog/html5-game-income` · `playgama.com/blog/main/10-ways-to-monetize-html5-games-that-actually-work-in-2026` |
| **eCPM interstitial $3–12 (Mỹ); banner $0,20–1,50** | cùng nguồn, 2026 | như trên |
| **Tỷ lệ chọn xem quảng cáo thưởng 50–65%** | Benchmark công khai 2026 | như trên |
| **Phiên web game Mỹ: 30 phút trung bình** | CrazyGames, 1,74 tỷ phiên, 5/2025–5/2026 | `pocketgamer.biz` (21/5/2026) · `gamespress.com` |
| **Retention mobile: D1 median ~22%, D7 median <4%, D7 top 25% 6–7%** | GameAnalytics 2026 (16.262 game, dữ liệu 2025) | `gameanalytics.com/reports/2026-mobile-pc-gaming-benchmarks` · `innovecsgames.com/blog/mobile-game-retention-benchmarks` |
| **Phiên mobile median 3,1–3,5 phút** | GameAnalytics 2026 | như trên |
| **Phí pump.fun 1,25%/lệnh trên curve (26/9/2025); PumpSwap 0,25%** | Trang phí pump.fun | `blofin.com/en/academy/education/pumpfun/pump-fun-app-zero-fee-trading` · `datawallet.com/crypto/what-is-pump-fun` |
| **pump.fun đổi mô hình phí nhiều lần (Project Ascend 9/2025; creator share 1/2026)** | Báo cáo thị trường 2025–2026 | `ainvest.com` (9/1/2026) |
| Bot round-trip lỗ 8,92% | Mô phỏng S1 | [`sim/RESULTS.md`](../../sim/RESULTS.md) |
| Curve không arbitrage | 1.000 kịch bản | [`sim/differential_curve_test.py`](../../sim/differential_curve_test.py) |
| Chi phí $1.230/tháng | Bảng hạ tầng | [`deployment §8`](../10-architecture/deployment.md) |
| Kiến trúc đầy đủ | C4 L1–L4 | [`c4-model.md`](../10-architecture/c4-model.md) |
| Quy trình có kiểm soát | 9 fitness function | [`scripts/README.md`](../../scripts/README.md) |
| Pháp lý chưa xong | ADR blocking | [`ADR-0011`](../08-adr/ADR-0011-legal-posture.md) |
| Tham số kinh tế | 9 kịch bản PASS | [`tokenomics.md`](../05-contracts/tokenomics.md) |

### Khoảng trống đã biết — và vì sao chúng được ghi thay vì bỏ qua

Bốn mục dưới đây **không có** bằng chứng trong repo. Chúng được ghi ra thay vì lấp
bằng một con số nghe hợp lý, vì một con số không có nguồn sẽ trở thành một lời hứa
mà không ai kiểm được.

| Khoảng trống | Trạng thái | Hệ quả với nhà đầu tư |
|---|---|---|
| **Chi phí vận hành (OpEx) theo năm** | ❌ **Chưa có trong repo.** Tài liệu này chỉ có **chi phí hạ tầng** (~`$1.230`/tháng, [`deployment §8`](../10-architecture/deployment.md)) — chưa có quỹ lương, chưa có audit, chưa có pháp lý. Mọi con số OpEx/EBITDA từng xuất hiện trong bản nháp là **chưa có nguồn** | **Không có dự phóng P&L.** Bất kỳ ai đưa bảng P&L 4 năm cho bạn kèm logo Game9K thì đó là **bản nháp, không phải tài liệu này** |
| **Quy mô vòng gọi vốn** | ❌ Chưa chốt trong tài liệu này. [`§10.2`](#102-vốn-cần-dùng-để-làm-gì-không-phải-để-chạy) chỉ nêu **tỷ trọng** phân bổ, không nêu tổng số tiền | Không thể suy runway từ tài liệu này — cần bảng ngân sách riêng |
| **`Similarity Guard`** (chống tái sinh tựa game) | ⚠️ `Proposed` — ngưỡng `sim ≥ 0.92` là **đề xuất**, chưa mô phỏng (xem [§①](#①-immutable-version-registry--sổ-cái-phiên-bản-bất-biến)) | Lỗ hổng đã nhận diện và đo, **chưa** vá |
| **Ngoại lệ `Φ_prog` cho `k = 1`** | ⚠️ Đã đặc tả ở [§②](#②-verified-play-version-rating--định-giá-chất-lượng-theo-phiên-bản), **chưa** vào `yellowpaper-formal-vi.md §4.2` | Chưa có, thì `v1.0` của mọi game **không qua được M2**. Phải vá trước mainnet |

> **Nguyên tắc đọc phần này:** một tài liệu nói *"chưa có"* ở bốn chỗ **đáng tin hơn**
> một tài liệu nói *"có"* ở mọi chỗ. Mục đích của bảng này không phải khiêm tốn — mà là
> để người phản biện biết **chính xác chỗ nào cần hỏi**, thay vì phải đoán.

### Đọc thêm theo thứ tự (10 phút)

1. [PRD §3 — bốn vòng lặp](../01-requirements/PRD-game9k.md) — cơ chế cốt lõi
2. [Chống bot & chống xả](../09-tokenomics/anti-abuse-design.md) — trả lời trực tiếp vấn đề sniper
3. [C4 model](../10-architecture/c4-model.md) — kiến trúc cho người kỹ thuật
4. [Gate sign-off](../gates/README.md) — cái gì cần con người ký

---

## Miễn trừ trách nhiệm

Tài liệu này là **tài liệu thông tin và thảo luận**, không phải lời chào bán chứng khoán, không phải
lời mời đầu tư, và không cấu thành tư vấn tài chính hay pháp lý.

- Không có token nào được chào bán trong tài liệu này.
- Không có cam kết lợi nhuận nào, ngụ ý hay tường minh.
- Mọi thông tin về đối thủ lấy từ nguồn công khai, ghi ngày kiểm, có thể thay đổi.
- Các tuyên bố về tương lai là **mục tiêu**, không phải dự báo.

Người đọc phải tự đánh giá và tham vấn chuyên gia tài chính, pháp lý trước bất kỳ quyết định nào.

---

*Game9K White Paper v1.4 · 2026-11 · soạn theo AI-Agile-Framework*
*Repo nguồn: [github.com/lexuankhanh1612/MetaPump](https://github.com/lexuankhanh1612/MetaPump)*
