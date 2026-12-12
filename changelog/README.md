# Nhật ký thay đổi Giao thức

> **Nhật ký này ghi thay đổi CỦA GIAO THỨC Game9K** — tham số, cổng nghiệm thu, hợp
> đồng, quy tắc, và số liệu vận hành. **Không** ghi thay đổi của từng game. Thay đổi
> của game do studio viết trong `versions.changelog` (bắt buộc ≥ 40 ký tự, hiển thị
> cho người chơi).
>
> Bản tiếng Anh: [`changelog/README.en.md`](README.en.md). Hai bản phải khớp — CI kiểm.

**Đối tượng đọc:** nhà đầu tư, studio, ban vận hành, đội phát triển.
**Tính chất:** đây là **kênh công bố chính thức** cho nhà đầu tư (PO chốt 2026-11-21).

---

## 1. Nhật ký này KHÔNG chứa gì (đọc trước)

| Không ghi | Vì sao | Ghi ở đâu thay thế |
|---|---|---|
| Thay đổi của game (`Neon Drift 1.5.0`) | Là nhật ký của studio, không phải của giao thức | `versions.changelog` |
| Dự báo, kế hoạch, lộ trình | Nhật ký là **đã xảy ra**, không phải **sẽ làm** | `docs/07-delivery/roadmap.md` |
| Số liệu **từng launch** (escrow, doanh thu của một game cụ thể) | Là dữ liệu kinh doanh của studio. Công bố theo từng launch = công bố số của người khác | On-chain, ai muốn tự truy vấn |
| `D_7`, VPH, `Δ_k` **theo từng game** | Cần ≥ 50 bản nộp, gộp theo thể loại (ADR-0022 §4.4c) | Chưa có — ghi "chưa có dữ liệu" |

---

## 2. Số liệu được công bố — chỉ **tổng hợp toàn nền tảng**

PO chốt: **có** công bố số liệu escrow/doanh thu. Nhưng hình thức quan trọng ngang
nội dung, nên có ràng buộc cứng:

| Được công bố | Không được công bố |
|---|---|
| Tổng escrow đã khoá (toàn nền tảng) | Escrow của **một** launch cụ thể |
| Tổng đã giải ngân theo cột mốc | Số tiền trả cho **một** studio cụ thể |
| Số launch đang mở / đã graduate | Doanh thu **một** game |
| Tổng phí giao thức thu được | Chi tiết từng giao dịch của studio |

**Nguyên tắc: công bố số của mình, không công bố số của người khác.** Cùng nguyên
tắc đã dùng ở ADR-0022 §4.4c cho `D_7` — bảng B3 (retention từng studio) **không bao
giờ** công bố.

**Bốn ràng buộc bắt buộc:**

| Ràng buộc | Giá trị | Chặn điều gì |
|---|---|---|
| Ẩn danh | ô có **< 3 launch** thì gộp vào "khác" | Một ô 1 launch = công bố số của đúng launch đó |
| Độ trễ | công bố theo **tháng**, không theo ngày | Số theo ngày + biết lịch release ⇒ suy ra được |
| Mọi con số phải **đối chiếu on-chain** | kèm `signature` hoặc câu query | "Đã trả 50 SOL" không có chữ ký là lời khai |
| Không trộn số đo và số ước | ghi rõ `measured` / `derived` | Trộn hai loại là chỗ để sai số lọt vào |

**Mọi số liệu công bố đều phải kèm câu lệnh truy vấn được.** Không có query thì không
phải số liệu — là tuyên bố tiếp thị.

---

## 3. Quy trình sửa — chặt hơn PR thường

Vì đây là kênh công bố chính thức cho nhà đầu tư, một mục sai không phải lỗi chính tả
mà là công bố sai. Quy trình:

| Bước | Ai | Không được bỏ qua vì |
|---|---|---|
| 1. PR sửa nhật ký | bất kỳ ai | — |
| 2. Review bởi **người thứ hai** | `maintainer` | Không ai tự duyệt mục của chính mình |
| 3. Nếu mục chứa **số tiền**: review thêm bởi người **không phải** tác giả con số | người thứ ba | Số tiền do chính người tạo ra số đó duyệt là tự xác nhận |
| 4. CI xanh: `check_changelog.py` | máy | Đủ 4 trường, ngày giảm dần, số tiền có query |
| 5. Merge | `maintainer` | — |
| 6. **Sửa lỗi đã công bố: KHÔNG xoá mục cũ** | — | Xoá là che dấu. Thêm mục `correction` |

**Mục `correction`** là loại bắt buộc khi sửa một mục đã công bố: nó ghi *"mục ngày X
sai ở chỗ nào, đúng là gì"*, và mục cũ **giữ nguyên**. Nhà đầu tư đọc lại lịch sử phải
thấy được cả cái sai — nếu chỉ thấy bản đã sửa, đó là công bố sai có chủ ý.

---

## 4. Mỗi mục phải có đủ 4 trường

| Trường | Nghĩa | Ví dụ |
|---|---|---|
| **Ngày** | Ngày có hiệu lực, ISO-8601 | `2026-11-21` |
| **Loại** | `params` · `gate` · `program` · `spec` · `breaking` · `metrics` · `correction` | `params` |
| **Bằng chứng** | PR, commit, chữ ký giao dịch, hoặc câu query | `#116`, `sig:5Kx…` |
| **Ảnh hưởng** | Ai bị ảnh hưởng, launch đang chạy có bị không | "chưa có bond nào" |

---

## 5. Nhật ký

### 2026-12-12 · `spec` · `tasks` — Bảng việc `/tasks`: đọc từ repo, không phải app thứ hai

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | `portal/public/tasks.{html,js,css}` · `scripts/extract_work_items.mjs` · `scripts/check_tasks_page.mjs` · `scripts/check_work_items_sync.py` · [ADR-0044](../docs/08-adr/ADR-0044-bang-viec-doc-tu-repo.md) |
| **Ảnh hưởng** | **Không** đổi kinh tế, không thêm dependency, không đụng on-chain. Ăn theo: trang đọc `/tasks` và cổng CI kiểm việc hiển thị khớp tài liệu |

Trang `/tasks` dựng từ `docs/08-adr`, không nhập tay. Bảng hiện có **45 ADR**, trong đó **26** còn mở; hiển thị **53** câu hỏi ADR chưa trả lời, **24** mục ngoài phạm vi và **14** việc đo chưa chạy. Các số được sinh từ tài liệu; khi tài liệu đổi, bộ sinh và cổng đồng bộ cập nhật cùng nhau.

Đây là màn hình đọc, không phải Kanban ghi được: không tạo/sửa/đóng việc, không giữ trạng thái riêng, không gọi API/GitHub, không tự gán người phụ trách. Không có cột `Done`; ADR `Accepted` tự rời bảng. `ADR-0042` đã từ chối dựng app quản lý dự án thứ hai vì hai nguồn sự thật cho cùng một việc sẽ lệch nhau.

Kiểm: jsdom đếm DOM thật; bộ kiểm đồng bộ sinh lại dữ liệu từ ADR; cổng tài nguyên tải CSS/JS qua server thật và xác nhận MIME.

---

### 2026-11-24 · `gate` · `adr-0043` — Bốn mục bắt buộc trong ADR, và cột "ai có thể CHẶN"

| | |
|---|---|
| **Loại** | `gate` |
| **Bằng chứng** | `docs/08-adr/_TEMPLATE.md` · `scripts/check_adr_structure.py` · `.github/workflows/docs.yml` · [ADR-0043](../docs/08-adr/ADR-0043-hoc-tu-fde-roadmap.md) §6 |
| **Ảnh hưởng** | **Không** thay đổi kinh tế, không thêm dependency, không đụng on-chain. Ăn theo: từ nay ADR mới **thiếu mục ngoài phạm vi là đỏ CI** |

Bảng cổng nghiệm thu (`docs/gates/README.md`) có thêm cột thứ tư **"Ai có thể CHẶN"**. Trước
bản này bảng chỉ trả lời *ai ký cho qua*; nó không trả lời *ai có thể dừng lại*. Hai câu hỏi
khác nhau: P02 (kiểm thử khả dụng) có người ký mà **chưa ai chạy thử với người thật** — người
chặn là PO; P05 (bảo mật) bị chặn bởi **luật sư**, không phải bởi kỹ thuật (`ADR-0011`, đang
`Proposed`, ghi rõ *"blocking cho GA"*).

Bốn mục nay **bắt buộc** trong mọi ADR từ số 0027, do `scripts/check_adr_structure.py` cưỡng chế
trong workflow `docs`: `## 0. Trả lời ngắn`, mục **Điều ADR này KHÔNG bao gồm**, mục **Ranh giới
trung thực**, và dòng **Người quyết:**. 26 ADR viết trước 2026-11-18 được miễn (chúng ra đời
trước khi có mẫu). ADR-0027, 0031, 0032, 0034 đã được **bổ sung nội dung thật** để qua cổng —
không nới cổng, không thêm mã vào danh sách miễn.

Vì sao thành cổng: `ADR-0023` §3, `ADR-0040` §5, `ADR-0042` §6 đều **tự nguyện** có mục ngoài
phạm vi. Chính vì tự nguyện nên nó có thể thiếu — và đã thiếu ở bốn ADR khác.

---


### 2026-11-23 · `spec` · `adr-0034` — Hồ sơ sandbox cho game bên thứ ba

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | `portal/lib/sandbox-profile.mjs` · `portal/test/sandbox-profile.test.mjs` · [#159](https://github.com/lexuankhanh1612/MetaPump/pull/159) |
| **Ảnh hưởng** | **Không** thay đổi kinh tế, không thêm dependency, không đụng on-chain. Ăn theo: **cấp ít quyền hơn** cho iframe game |

Mỗi game nay có một **hồ sơ sandbox khai báo trước** trong `GAME_CATALOG`. Trước bản này,
iframe dùng một thuộc tính **viết cứng** cho mọi game, và máy chủ **không gửi**
`Permissions-Policy` — nghĩa là game bên thứ ba được ngầm cấp camera/micro/vị trí/toàn màn
hình theo **mặc định của trình duyệt**, và không có dòng nào trong mã nguồn nói ra.

Nay danh sách là **đóng** (`scripts`, `autoplay`, `fullscreen`, `pointer_lock`, `storage`),
không khai báo ⇒ chỉ `scripts`, gõ sai ⇒ 500 kèm lý do. Header khoá **tường minh** 14 quyền
gồm `camera`, `microphone`, `geolocation`, `payment`. **Không bao giờ** cấp `allow-same-origin`.

Lấy **nguyên tắc** của e2b (sandbox = hồ sơ khai báo trước, không khai báo thì không có),
**không** lấy mã và không thêm dependency. e2b chạy code trong microVM trên máy chủ; ở đây
code chạy trong trình duyệt người chơi — thay iframe bằng VM là đổi toàn bộ kiến trúc.

Quyết định: [`ADR-0034`](../docs/08-adr/ADR-0034-ho-so-sandbox-cho-game-ben-thu-ba.md).

---

### 2026-11-21 · `spec` · `yp-1.8` — Chốt Q4–Q6

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | [#117](https://github.com/lexuankhanh1612/MetaPump/pull/117) |
| **Ảnh hưởng** | Thêm danh mục 6 thể loại; `M3`/`M4` nay chạy được. Chưa có launch nào |

Thêm §4.4a danh mục `genre_id` (6 nhóm, đóng), §4.4b `θ_D7,C` neo top 25% thể loại,
§4.4c chính sách công bố. Sửa lỗi `GATE_TABLE` còn sót `δ_k ≥ 800 bps` sau `yp-1.7`.

### 2026-11-21 · `params` · `yp-1.7` — `BuildDiff` chuyển sang đại lượng tuyệt đối

| | |
|---|---|
| **Loại** | `params` |
| **Bằng chứng** | [#116](https://github.com/lexuankhanh1612/MetaPump/pull/116) · `scripts/build_diff_granularity.mjs` |
| **Ảnh hưởng** | Ngưỡng mở cột mốc đổi. Game lớn không còn bị phạt |

`δ_k` (tỷ lệ) → `Δ_k = |S_k Δ S_{k−1}|` (số khối), `θ_diff = 800 bps` → `θ_abs = 8` khối.
Đo trên 4 game thật 70 KB – 4,8 MB: thêm 50 KB cho đúng 8 khối ở cả bốn.

### 2026-11-21 · `breaking` — Đổi tên `MetaPump` → `Game9K`

| | |
|---|---|
| **Loại** | `breaking` |
| **Bằng chứng** | [#119](https://github.com/lexuankhanh1612/MetaPump/pull/119) |
| **Ảnh hưởng** | **4 domain separator đổi byte** ⇒ mọi chữ ký theo layout cũ hỏng. Chưa có bond nào |

`METAPUMP_*` → `GAME9K_*`, bump `V1`/`V10` → `V2`/`V20`. Giữ nguyên độ dài nên offset
không đổi, nhưng `terms_hash` đổi. Nếu đã có launch, phải có kế hoạch migrate.

### 2026-11-21 · `spec` — Nhật ký này thành kênh công bố chính thức

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | [#122](https://github.com/lexuankhanh1612/MetaPump/pull/122) · quyết định PO 2026-11-21 |
| **Ảnh hưởng** | Thêm quy trình review §3, loại `metrics` + `correction`, ràng buộc số liệu §2 |

---


### 2026-11-18 · `spec` · `adr-0035` — OpenRouter là đường đọc thứ hai, không phải quan toà

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | `scripts/lib/decisions-openrouter.mjs` · `scripts/lib/decisions-openrouter.test.mjs` · `scripts/gate_decide.mjs` · `scripts/lib/gate-decide-cli.test.mjs` |
| **Ảnh hưởng** | **Không** thay đổi kinh tế, không thêm dependency, không đụng on-chain, không chạy trong CI. **Chưa có lời gọi mạng thật nào** |

Lớp đọc `P0x-signoff.md` nay có **nhà cung cấp thứ hai**. OpenRouter phục vụ đúng bộ primitive
`noul`/`choice`/`score` mà `decisions.mjs` đã dùng, nên phần đọc kết quả dùng lại được. Ba bất
biến: có hai khoá mà không truyền `--provider` ⇒ **lỗi**, không chọn ngầm; thiếu khoá ⇒ **lỗi**,
không fallback im lặng; **không** nhánh nào tự tick (`mayQuyet: false` kể cả ở `0.999`).

Hai lỗi thật phát hiện trong lúc làm, cả hai đã sửa và có test khoá: (1) một kết luận của tôi
được đo trên **tệp đã bị đột biến** — số đúng là **41,4%** ca lệch, không phải 0 như bản sai báo;
(2) `0.7 + 0.1` trong IEEE-754 là `0.7999999999999999`, nên **80% khối lượng ở nửa dưới** bị đọc
thành dưới ngưỡng 0.8 và rơi nhầm vào `hoi`.

**Chưa chạy thật:** sandbox không có `OPENROUTER_API_KEY`. Hình dạng phản hồi lấy từ tài liệu, và
có một test **tự vô hiệu** sẽ đỏ nếu ai đó có khoá — buộc cập nhật ADR trước khi tin.

Quyết định: [`ADR-0035`](../docs/08-adr/ADR-0035-openrouter-cho-decisions-api.md).

### 2026-11-18 · `spec` · `adr-0036` — Hai nguồn e2b: một chỗ meta sai, một chỗ contract thiếu

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | `docs/08-adr/ADR-0036-hai-nguon-e2b-agent-va-contract.md` · `docs/10-opensource/README.md` |
| **Ảnh hưởng** | **Không** thay đổi kinh tế, không thêm dependency, không đụng on-chain. **Không** thêm agent nào |

Hai nguồn được nêu không dạy cách làm agent — chúng chỉ ra hai chỗ trong repo này đang sai/thiếu.

**Một chỗ SAI:** bảng license xếp `awesome-ai-agents` (CC BY-NC-SA 4.0) là không dùng được, nhưng
`license.yml` chỉ kiểm bảy cái tên viết cứng, **không** kiểm họ license NC/SA. Đã thử gỡ toàn bộ
dòng cảnh báo CC BY-NC-SA khỏi bảng: **`license-audit` vẫn xanh**.

**Một chỗ THIẾU:** ba route đang phục vụ production — `/play/:game`, `/api/play/sdk`,
`/assets/:file` — **không có** trong `docs/03-api/openapi.yaml`. Contract thiếu đúng bề mặt công
khai của sản phẩm.

Ghi nhận thêm: các gate P01–P06 **không có ràng buộc thứ tự**. Hôm nay chưa gây hại (cả 6 chưa
ký), nhưng sẽ thành lỗi khi bắt đầu ký.

Không lấy: nội dung CC BY-NC-SA (NC + SA), số liệu phỏng vấn của e2b làm số liệu của Game9K, và
**không** thêm agent tự chủ — ADR-0026 đã trả lời, và bài e2b còn nói agent cần ~99,9% tin cậy để
vào doanh nghiệp, tức là ngược lại với việc đặt nó lên đường găng.

Quyết định: [`ADR-0036`](../docs/08-adr/ADR-0036-hai-nguon-e2b-agent-va-contract.md).

### 2026-11-18 · `correction` · `kvu-2` — Chất lượng game do NGƯỜI test; sửa lỗi trong chính KVU-2

| | |
|---|---|
| **Loại** | `correction` |
| **Bằng chứng** | `docs/00-framework/nguyen-ly-don-vi-khanh-tang-hai.md` §0, §1.4, §6.2 · `portal/test/play-sdk.test.mjs` |
| **Ảnh hưởng** | **Không** thay đổi kinh tế, không đụng on-chain. Sửa một **cách hiểu sai** do chính tài liệu này gây ra |

Bản đầu của KVU-2 đặt `(model, phiên bản)` cạnh "điều kiện mở khoá" như thể nó thay được **giờ
chơi người thật**. **Sai.** Đó là hai đơn vị khác nhau: một cái là **tài sản** (mở khoá bằng người
chơi thật), một cái là **phép đo** (ghi lại bằng máy). Repo đã có đúng mô hình cho cái thứ nhất từ
trước — `play_sessions`, `users.verified_minutes`, và luật trong `store.mjs`: *"không có gì ràng
buộc UUID đó với một con người"* thì phút đó **không được tính là đã xác thực**.

**Lỗ hổng thật tìm được khi sửa:** `PLAY_SDK_VERSION` được khai và trả về, nhưng **không test nào
nhắc tới**. Xoá `version:` khỏi `describeSdk()` ⇒ không gì đỏ, và `sdkVersion` trên route thành
`undefined`. Đã thêm test; phá thử ⇒ đỏ đúng.

**"AI SDK" thì tách làm hai:** SDK **bên thứ ba** chỉ *quan sát* được (ghi lại phiên bản đã phục
vụ); SDK **của repo** (`play-sdk.mjs`) mới *quản lý* được version. Bản đầu gộp hai chuyện làm một.

### 2026-11-18 · `spec` · `adr-0037` + `kvu-2` — Danh sách không có LICENSE, và đơn vị biên bản

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | `docs/08-adr/ADR-0037-awesome-ai-sdks-khong-co-license.md` · `docs/00-framework/nguyen-ly-don-vi-khanh-tang-hai.md` · `docs/10-opensource/README.md` |
| **Ảnh hưởng** | **Không** thay đổi kinh tế, không thêm dependency, không đụng on-chain. **Không** thêm agent, **không** tuyên bố xu hướng |

**`awesome-ai-sdks` KHÔNG CÓ LICENSE** — GitHub API trả `license: null`, cây tệp không có `LICENSE`.
Đây là ca **khó hơn** CC BY-NC-SA: không có tệp nào để grep, nên `license.yml` không thể phát hiện.
Mặc định pháp lý là all-rights-reserved. Đã thêm vào bảng license với nhãn `❌ Không (nội dung)`,
và ghi rõ nó **khác** `awesome-ai-agents` (có `LICENSE` CC BY-NC-SA) để lần sau không ai gộp hai repo.

**Tầng hai của Nguyên lý đơn vị Khánh (KVU-2):** đơn vị kiểm toán của một lần đo bằng AI là
`(model, phiên bản)`, không phải "model". Đây là **hệ quả** của cùng tiền đề với KVU gốc — không
định giá được thứ đang trôi — áp sang một loại thứ trôi khác.

**Phần "hot trend" thì KHÔNG làm, và có lý do cụ thể:** cả ba nguồn đã đọc (hai danh mục của e2b,
một bài khảo sát) đều không có số cài đặt, không có doanh thu, không có mốc tăng trưởng. Bài khảo
sát chỉ có phát biểu founder trong phỏng vấn. Một danh sách do bên bán lập, không số, không phải
bằng chứng xu hướng — và "hot trend" không phải thứ một giao thức nên tối ưu. Thay vào đó: cơ chế
**quan sát** (biên bản có khoá), không phải tuyên bố **xu hướng**.

Quyết định: [`ADR-0037`](../docs/08-adr/ADR-0037-awesome-ai-sdks-khong-co-license.md) ·
[`KVU-2`](../docs/00-framework/nguyen-ly-don-vi-khanh-tang-hai.md).

### 2026-11-18 · `spec` · `adr-0043` — Học từ `Awesome-FDE-Roadmap`: bốn thứ áp được, ba thứ không

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | `docs/08-adr/ADR-0043-hoc-tu-fde-roadmap.md` |
| **Ảnh hưởng** | **Không** thay đổi mã, không thêm phụ thuộc. Thêm một ADR và một mục ở `docs/gates/README.md` |

**Repo này là MIT — khác bốn repo vừa xét.** Bốn repo liên tiếp trước có `license: null` hoặc
GPL-3.0 (`non4me/marble-race`, `non4me/marbles2d`, `livecade/marble-race-*`, `v0-task-manager`), nên
không dùng được. Repo này **đọc và học được**. Nhưng nó là **giáo trình**: 22 tệp, phần lớn là
`README.md` 55 KB. Học, không chép.

**Chỗ trống thật, và nó độc lập với repo:** `test-strategy.md` §5 **Đo chất lượng** có **9 chỉ số**
(line coverage, mutation, flaky, fuzz…) và **0 chỉ số nào về AI**. `ADR-0038` §6 tự ghi
*"phân loại thể loại — ❌ **CHƯA ĐO.** Không có nhãn người để đối chiếu."* ⇒ Repo đang chạy một bộ
phân loại AI và **không có phép đo nào** cho nó.

**Áp được:** golden set **≥ 200 game có nhãn người** cho `genre_id` + **ma trận nhầm lẫn theo từng
nhóm** (không dùng "một điểm"), ngưỡng chặn precision 0,8 ⇒ dưới ngưỡng thì **tắt** tính năng và
quay về `source: assumed`. Đây là đo **bộ phân loại bằng nhãn người**, **không** phải đo chất lượng
game bằng AI.

**Bị cấm — và đây là chỗ dễ áp sai nhất:** repo FDE đề xuất **Pairwise / Model-as-a-Judge**, nghe rất
hợp với **Blind Version Duel** đã có. Nhưng `ADR-0038` §5.2 cấm: *"chất lượng một phiên bản đo bằng
giờ chơi người thật… **Không** nhét một phép đo AI vào chuỗi đó."* Lý do gốc ở `KVU-2` §1.4: đơn vị
kiểm toán của phép đo AI là `(model, phiên bản)` — nó đo **model**, không đo **game**.

**Không áp:** stack GCP (BigQuery/GKE/VPC SC/ADK/Vertex/LlamaParse — Game9K là Postgres + ClickHouse +
Solana + Valkey), và `web/` (Vite + React) — portal là `node:http` thuần.

**Đối chiếu ngược, và nó không dễ chịu:** repo FDE có mục **🚩 Red Flags**, mục #1 là *"Data will be
ready in 2 weeks (It never is)"*. Game9K **có dấu hiệu này**: `θ_D7,C` cho `idle-incremental` và
`multiplayer-arena` là `source: assumed`, và `percentile_C` cần **≥ 200 game/genre** mà hôm nay là
**0** — và ba tham số đó nằm trong đường đi của cổng `M2`.

Quyết định: [`ADR-0043`](../docs/08-adr/ADR-0043-hoc-tu-fde-roadmap.md).

### 2026-11-18 · `spec` · `adr-0042` — Không áp `v0-task-manager`, không dùng Supabase

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | `docs/08-adr/ADR-0042-v0-task-manager-va-supabase.md` |
| **Ảnh hưởng** | **Không** thay đổi mã, không thêm phụ thuộc, **không thêm dòng mã nào**. Thêm một ADR và một mục ở `docs/gates/README.md` |

**Ba lý do độc lập, mỗi lý do đủ để dừng:**

**① License `null` ở cả bản fork và bản gốc.** `gh api repos/lexuankhanh1612/v0-task-manager --jq
.license` ⇒ `null`; repo gốc `dilums/v0-task-manager` cũng `null`; **0 tệp LICENSE**. Không có license
= giữ toàn bộ quyền. Cùng ranh giới `ADR-0016` đã áp cho 5 repo khác.

**② Không có tầng dữ liệu.** Grep toàn bộ tarball (89 blob): `supabase` ⇒ **0 tệp**; `fetch(` /
`localStorage` / `axios` / `useSWR` ⇒ **0 kết quả**; `app/api/**` ⇒ **0 tệp**; dữ liệu task là
**hằng số trong `useState`**. ⇒ Không có database để "chuyển sang Supabase" — hai nửa yêu cầu
không nối được với nhau.

**③ `portal/` đã có thứ tương đương và hơn.** Board Kanban 4 cột, drawer có `acceptance`, nhật ký
`issue_events` append-only, tạo **nhánh + PR từ thẻ** (`/api/issues/:key/branch`), gắn **cổng chất
lượng** (`gate` + `/handoff`), phân quyền `policy.mjs`, lưu trong Postgres, **514 test pass**. Repo
kia: **0 test**.

**Supabase đã bị loại ở 5 chỗ** (ADR-0015 dòng 142, `docs/10-opensource` dòng 39 + 273, hai nhật ký
quyết định). Lý do kỹ thuật: hai hệ auth ⇒ hai nguồn `user_id` không ràng buộc được; Supabase **là**
Postgres nên không thay Postgres, chỉ thêm nhà cung cấp **giữa** ứng dụng và nguồn sự thật về tiền;
RLS thay `policy.mjs` = mất 514 test.

**Đính chính trong chính ADR:** bản nháp đầu báo *"`issues` thiếu `estimate`"*. Đã đọc đủ
`CREATE TABLE issues`: **`assignee_id` và `points` đều có**. Tôi suýt báo thiếu một thứ đang tồn tại
— đã sửa §5 thay vì để nguyên.

Quyết định: [`ADR-0042`](../docs/08-adr/ADR-0042-v0-task-manager-va-supabase.md).

### 2026-11-18 · `program` · `adr-0041` — Đua bi N người cho live, và ba thứ **không** làm được

| | |
|---|---|
| **Loại** | `program` |
| **Bằng chứng** | `starter-kit/src/engine/marble.mjs` · `starter-kit/marble.html` · `starter-kit/test/marble.test.mjs` (25 test) · `starter-kit/test/dom/marble-boot.test.mjs` (5 test) |
| **Ảnh hưởng** | **Có thêm mã**, **không** đổi kinh tế, **không** đụng on-chain. `game.html` **không đổi hành vi** |

**Làm được, đã làm:** lõi mới `marble.mjs` cho **2..256 viên**, mỗi viewer là một viên, tất định
theo `(seed, roster)`. Bán kính co theo `1/√N` nên 256 viên **không đè hình** (r ≈ 4 px; ở 4 viên
r ≈ 15 px). `marble.html` **35.293 B thô · 13.439 B gzip**, **0 request ngoài**.

**Chướng ngại: đã cài, nhưng CHỈ LÀM CHẬM.** `factor` bị kẹp cứng vào `[0.2, 1]` để giữ
**INV-04** (vị trí đơn điệu không giảm) — bất biến đó là thứ cho phép người xem tua lại và kiểm
kết quả. "Đẩy lùi" phá nó, nên **không** có. Đánh đổi: mất "lội ngược dòng từ cuối lên đầu".

**PK realtime bị TỪ CHỐI — và lý do là pháp lý, không phải kỹ thuật.** Quà đến sau khi cuộc đua
bắt đầu là **input mới** ⇒ mất tất định ⇒ phải đồng bộ hai phòng ⇒ **G2 → G1** (NĐ 147/2024).
`dua-vit-tiktok` §3 đã xét đúng cơ chế này: *"tác động lên kết quả của người khác… dễ bị nhìn như
cá cược"*. Thay thế: quà **chốt trước** giờ đua, hai phòng hai `obstacleCount` — giữ tất định.

**Hai điều trong yêu cầu KHÔNG đúng với repo, ghi lại thay vì làm theo:**
① *"2 game khủng long"* — `grep Jurassic` ⇒ **0 kết quả**; repo có **một** (`game.html`), còn
`Jurassic Sanctuary Sprint` là tệp PO gửi kèm, `ADR-0027` §5 đã đo nó **không có** `Game9KBridge`,
**0 chỗ nhắc YouTube**. ② *"đã có Gateway Multi-Tenant + TikTok-Live-Connector v2 + youtube-chat"*
— `grep` ⇒ **0 kết quả**; connector TikTok là **AGPL-3.0** nên **cố ý** không nhúng
(`ADR-0027` §2).

**Bốn repo Marble Race tham khảo, đo bằng GitHub API:** `non4me/marble-race` **license null** ·
`non4me/marbles2d` **null** · `livecade/marble-race-tiktok-live-game` **null** ·
`mwood77/YouTubePlays-vs-TwitchPlays` **GPL-3.0** và **2,5 năm không cập nhật**. Cả bốn ≤ 2 sao.

**Một lỗi thật test bắt được:** MB-02 đỏ lần đầu — RNG tiêu theo **thứ tự roster**, nên cùng
`seed` + cùng **tập** người nhưng khác **thứ tự mảng** ra kết quả khác, trong khi `raceId` lại
giống. Sửa: sắp roster theo `id` **trước khi** tiêu RNG.

Quyết định: [`ADR-0041`](../docs/08-adr/ADR-0041-marble-race-va-ba-gioi-han-cua-no.md).

### 2026-11-18 · `spec` · `q70`–`q74` — Đơn vị tăng trưởng là lượt chơi, không phải lượt đo

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | `docs/12-decisions/2026-11-18-don-vi-tang-truong-va-mo-hinh-hoc.md` · `ADR-0040` §2.5 |
| **Ảnh hưởng** | **Không** thay đổi kinh tế, không đụng on-chain, **không thêm dòng mã nào**. Thêm một nhật ký quyết định và một mục đính chính ở ADR-0040 §2.5 |

**Đính chính ADR-0040:** mục §2 nói bán trước gói chơi "đụng hai luật" — thực ra **ba**.
`tokenomics.md` §8 đã cấm **presale trước khi có curve** vì *"chính là chỗ bot & VC xả lên retail"*.
Phân biệt quyết định: bán trước **vật phẩm tiêu dùng** (không có thị trường thứ cấp ⇒ không xả được)
khác **presale quyền kinh tế** (bị cấm, và lý do cấm vẫn đúng).

**"Mạnh ở testing hơn chơi game" — đúng một nửa.** Đúng ở tầng dữ liệu: `M2` có bốn trong bảy điều
kiện là **đo chất lượng**, không phải tăng trưởng. Sai ở tầng sản phẩm: nếu testing là **thứ bán
được** thì `N_sess`/`d̄_act`/`D_7` thành thứ **mua được** — đúng thứ cơ chế tồn tại để chặn. Câu đúng
là *"biến việc chơi thành dữ liệu kiểm chứng được"*, bắt buộc có người chơi thật.

**Đấu mù không phải trung tâm.** §4 của YP đã ghi giới hạn: nó so **hai bản cụ thể**, và *"nếu cả
hai bản đều tệ, đấu mù vẫn chọn ra một bản thắng"*. Nó không nói được game nào đáng vào catalog — đó
là việc của `Web Fit` (`M3`) và `percentile_C`.

**Học ba mô hình, không một:** Steam (dữ liệu hành vi là sản phẩm) · Kickstarter (người trả tiền ≠
người dùng, hợp pháp khi bán **phần thưởng** không phải **lợi nhuận**) · Apple review (đo cái người
ta **làm**, không đo cái người ta **nói**). Cả ba đã giải bài toán *"người không chơi vẫn trả tiền
mà không bị lừa"*; Game9K **chưa**.

**Phát hiện chính — dòng tiền ngược với cổng:** doanh thu đến từ **người mua token** (`tokenomics`
§5: ~$285/launch), nhưng cổng chất lượng được thiết kế để **giảm** số người mua. Đây là đánh đổi có
chủ ý, nhưng **chưa ai tính**: *nếu play-gate lọc bỏ X% người mua thì cần bao nhiêu launch mới đủ
sống?* (`Q71`).

**"Game G mấy" — không trả lời được, và không nên trả lời.** `G1`–`G4` là phân loại **cấp phép**
(NĐ 147/2024, Điều 37), không phải phân loại **khách hàng**. Bảng đúng cho khách hàng mục tiêu đã có
tên khác: `genre_id` (6 nhóm, §4.4a). Trả lời đúng là **bảng hai chiều**: `genre_id` quyết định qua
được `M2` không; `G` quyết định được phép mở ở VN không. Và repo **không định nghĩa `G3`** — tôi
không viết ra khi chưa đọc nguyên văn (`Q73`).

Quyết định: [`2026-11-18-don-vi-tang-truong-va-mo-hinh-hoc.md`](../docs/12-decisions/2026-11-18-don-vi-tang-truong-va-mo-hinh-hoc.md).

### 2026-11-18 · `spec` · `adr-0040` — Bán trước theo bậc giá: đúng cơ chế, hở cách hoàn chênh lệch

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | `docs/08-adr/ADR-0040-ban-truoc-theo-bac-va-tang-seniority.md` |
| **Ảnh hưởng** | **Không** thay đổi kinh tế, không đụng on-chain, **không thêm dòng mã nào**. Thêm một ADR và một mục ở `docs/gates/README.md` |

Bốn đề nghị được đánh giá riêng vì chúng không cùng mức độ đúng. **Bán trước theo bậc giá giảm
dần** đúng về cơ chế và có lợi thế đo được so với bonding curve: mỗi người vào sau **hạ giá cho
người đã ở trong**, thay vì làm giá người cũ tăng. Nhưng nó **không bổ sung** cho curve — nó
**mâu thuẫn**: mua ở bậc thấp rồi bán trên curve là arbitrage miễn phí, nên phải chọn một.

**Kênh thu sớm cho studio** đúng nhu cầu (mốc `M2` cần `N_sess ≥ 500` và `N_duel ≥ 50`, có thể mất
hàng tháng) nhưng đụng **play-gate** (`FUND-04`) và **chưa có cơ chế hoàn tiền cho pre-order**.

**Phát hiện chính:** `VGBC-4T` nghĩa là *4 Tranches*, và escrow đã chia bốn mốc — nên "tách thành
chuỗi tài sản" **đã có trong repo**. Nhưng grep cho `senior`/`subordinat` trong
`docs/11-whitepaper/` **không có kết quả**: đó là tranche **escrow** (phía studio), **không** phải
tranche **quyền kinh tế** (phía nhà đầu tư). Chưa có luật nào nói ai được trả trước khi tiền không
đủ. Tầng đó chưa tồn tại, và thêm nó **làm nặng** câu hỏi đang chặn GA ở `ADR-0011`.

**"An toàn hơn trái phiếu quốc gia" phải hạ xuống.** `kvu-chung-minh-bon-tang.md` §7 nói H1–H3
chỉ `PROVEN` ở **tầng mô hình**, *"chưa chạy được ở tầng hệ thống — `programs/` vẫn trống"*. Cơ chế
có `HITL_curator`/`HITL_release` — **có** người trong đường đi. Grep `zero-knowledge` trong
`docs/01-requirements/` và `docs/02-nfr/`: **không có**. Trái phiếu quốc gia được bảo đảm bằng
quyền đánh thuế; đây là quyền kinh tế có điều kiện — **khác loại**, không phải kém hơn.

Quyết định: [`ADR-0040`](../docs/08-adr/ADR-0040-ban-truoc-theo-bac-va-tang-seniority.md).

### 2026-11-18 · `spec` · `adr-0039` — Hermes Agent + e2b: sandbox cho tác nhân, KHÔNG phải quy trình tự động

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | `docs/08-adr/ADR-0039-hermes-agent-e2b-cho-quy-trinh-dev.md` · `AGENTS.md` §Tác nhân AI chạy lệnh |
| **Ảnh hưởng** | **Không** thay đổi kinh tế, không đụng on-chain, **không thêm dòng mã nào**. Thêm một ADR và một mục quy ước |

Câu hỏi tách làm hai, vì hai nửa khác nhau về bản chất:

| Nửa | |
|---|---|
| Sandbox cho tác nhân (mọi lệnh shell chạy trong máy ảo dùng một lần) | ✅ **đáng làm** |
| "Tự động hoá quy trình dev" (agent tự sửa, tự ký gate) | ❌ **đã bị cấm bằng mã** |

`hermes-plugin-e2b` là **backend terminal**, không phải agent: nó đẩy lệnh shell vào sandbox E2B. Nó
**không** quyết định agent được làm gì, không tạo PR, không ký gate. **MIT**, khác hẳn
`awesome-ai-sdks` (`license: null`) và `awesome-ai-agents` (CC BY-NC-SA) ở ADR-0037.

**Điểm khớp thật:** `portal/lib/sandbox-profile.mjs` đã có đúng luật này cho game của studio —
*"không phải chặn cái xấu, mà là không cấp cái chưa xin"*. Plugin e2b làm điều đó ở tầng hạ tầng:
`allow_internet_access: false` là **deny-all**, và **thế bảo mật nằm trong danh tính sandbox** (siết
nó ⇒ sandbox mới, không dùng lại sandbox đang chạy dưới chính sách cũ). Đó là cùng bài học với
KVU-2 §1.4: cấu hình thay đổi được thì phải khoá vào danh tính.

**Khác ADR-0026 ở một chỗ quan trọng:** plugin cần Python **3.11+**, repo chạy 3.11 ⇒ **không** có
chặn 3.12 như `agent-sdk`. Nhưng vẫn cần `e2b`, `hermes-agent`, `E2B_API_KEY` — ba thứ của **máy
dev**, không phải CI.

**Chặn thật nhất: Q62a.** *Có cho phép gọi mạng từ máy dev không?* — chưa ai trả lời, từ ADR-0029.
Hermes gọi mô hình qua mạng. Nếu Q62a = không, §4.1 bước 2 và 3 vô hiệu.

**Không nên làm:** đưa Hermes vào CI (cổng chặn merge phải offline, tất định); cho agent quyền ghi
`docs/` rồi commit tự động (ADR-0026 §4); `container_persistent: true` trên hai máy cùng tài khoản
E2B (plugin nói rõ là không hỗ trợ).

**Chưa cài, chưa chạy, chưa gọi mạng.** Toàn bộ hiểu biết đến từ README + metadata GitHub API.

Quyết định: [ADR-0039](../docs/08-adr/ADR-0039-hermes-agent-e2b-cho-quy-trinh-dev.md).

### 2026-11-18 · `spec` · `q-adr38-a` + `q-adr38-b` — PO chấp thuận: OpenRouter đọc bản nộp, route CHỈ ĐỌC

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | `portal/lib/review-packet.mjs` · `portal/test/review-packet.test.mjs` (34) · `portal/test/review-route.test.mjs` (8) · openapi `reviewSubmission` · ADR-0038 §9 |
| **Ảnh hưởng** | **Không** thay đổi kinh tế, không đụng on-chain. Thêm một route **chỉ đọc**; **không** đường duyệt mới nào |

**Q-ADR38-b, PO trả lời CÓ (2026-11-23):** gửi `manifest` + changelog + danh sách đường dẫn sang
bên thứ ba là chấp nhận được. Ba loại đó là **toàn bộ** phạm vi; không gửi nội dung tệp, không gửi
mã nguồn.

**Đã hiện thực §3 của ADR-0038.** Route `GET /api/submissions/:id/review`, cần quyền
`release.publish`. Ba tầng giữ cho "chỉ đọc" là thật:

1. **Schema.** `game_handoffs` không có cột nào chứa nội dung tệp ⇒ route *không thể* gửi mã nguồn
   dù muốn. Ranh giới do DB thi hành, không bằng lời hứa.
2. **Hàm dựng.** Một `content` lọt vào mảng đầu vào bị bỏ. Test truyền cố tình một API key giả và
   khẳng định nó không có mặt trong gói.
3. **Đầu ra.** Không trường `ok`/`status`/`decision`. `mayQuyet` là hằng số, không phải tham số.

Ba câu `noul`: mô tả có khớp tệp đã đổi · version có nhảy bất thường · có dấu hiệu né `base_sha256`.
Câu trả lời "có" nghĩa là **"nên đọc lại chỗ đó"**, không phải "từ chối". Có test khẳng định không
câu nào hỏi chất lượng game hay "có nên duyệt".

**Một lỗi thật do cổng cũ bắt:** bản nháp import `../scripts/lib/decisions-openrouter.mjs`.
`bundle.test.mjs` B-01 đỏ ngay — `vercel.json` chỉ ship `portal/**`, nên import đó chạy trên máy
nhưng **500 trên production**. Đã chuyển transport vào `portal/` và thêm test khoá hằng số
(endpoint, model) không trôi khỏi bản CLI.

**Lần thứ hai một test của tôi bắt được lỗi của tôi:** `fetchReviewAnswers` ban đầu trả trường tên
`status` (mã HTTP). Trong một kết quả nói về bản nộp, `status` **đọc thành trạng thái duyệt**. Đổi
thành `httpStatus`.

**Chưa làm:** chưa có lời gọi OpenRouter thật nào (sandbox không có key); ngưỡng 0.5 **chưa hiệu
chỉnh**; chưa nối vào giao diện.

Quyết định: [ADR-0038 §9](../docs/08-adr/ADR-0038-openrouter-cho-game9k.md).

### 2026-11-18 · `correction` · `q-adr37-b` — Cột license chưa từng được đối chiếu API: 1/25 lệch

| | |
|---|---|
| **Loại** | `correction` |
| **Bằng chứng** | `docs/10-opensource/README.md` §2.1 · `scripts/check_license_table.py` luật 5 · ADR-0037 §5.2 |
| **Ảnh hưởng** | **Không** thay đổi kinh tế, không đụng on-chain, không đụng `portal/`. Sửa một dòng bảng và thêm một luật CI |

Cột `License (API)` là người đọc rồi ghi. Chưa ai đối chiếu nó với API một cách hệ thống. Đã đối
chiếu **25 repo** bằng `GET /repos/{owner}/{repo}` → `license.spdx_id`:

| Kết quả | Số |
|---|---|
| Khớp | 21 |
| Không có LICENSE / `NOASSERTION` — API cũng `null` | 3 |
| **Lệch** | **1** |
| Đã kiểm tay từ trước (`gamehub`) | 1 |

**Chỗ lệch: `theshaneobrien/tickle`.** Bảng ghi `CC BY-NC-SA 4.0`; API trả `null`, `/license`
404, **không có file `LICENSE`** — nhưng `README.md` dòng 185–187 ghi
`[CC BY-NC-SA](https://creativecommons.org/licenses/by-nc-sa/4.0/)`.

⇒ **"không có LICENSE" ≠ "không có license"**. README, badge, `package.json` đều có thể là nơi tác
giả khai báo. Điều này làm yếu chứ không phá kết luận ADR-0037 §1: `e2b-dev/awesome-ai-sdks` không
có LICENSE **và** README cũng không nói gì — đã kiểm.

**Điểm đáng lo hơn con số 1/25:** chỗ lệch duy nhất rơi vào đúng một dòng mà **nhãn vẫn tình cờ
đúng** (❌ Không, vì NC). Nếu nhãn đã sai thay vì tình cờ đúng, không phép kiểm nào trong repo bắt
được — `check_license_table.py` kiểm *nhãn có hợp với license đã ghi*, không kiểm *license đã ghi có
đúng*.

Thêm luật 5: bắt buộc dấu `⚠️ *API: null*` trên những dòng đã đo được là license không nằm trong file
`LICENSE`. Danh sách tường minh, vì bản đầu của luật 5 chỉ kiểm dòng đang có — gỡ dấu là nó im lặng.
Đây là lần **thứ ba** trong cùng tệp mắc đúng lỗi đó.

**Còn mở:** luật 5 chỉ phủ repo đã đo. Một repo mới với license chép tay vẫn lọt. Việc này cần **rà
soát định kỳ có người ký**, không phải cổng CI — gọi API từ CI cần token, dễ rate limit, và license
thay đổi được.

Quyết định: [ADR-0037 §5.2](../docs/08-adr/ADR-0037-awesome-ai-sdks-khong-co-license.md).

### 2026-11-18 · `correction` · `q-adr36-a` + `q-adr37-a` + `q-adr38-c` — Ba lỗ hổng đã vá: CI kiểm license, và test khoá đường duyệt

| | |
|---|---|
| **Loại** | `correction` |
| **Bằng chứng** | `scripts/check_license_table.py` · `portal/test/game-handoff-invariant.test.mjs` · ADR-0036 §7.1 · ADR-0037 §5.1 · ADR-0038 §5.1 |
| **Ảnh hưởng** | **Không** thay đổi kinh tế, không đụng on-chain, **không sửa hành vi nào trong `portal/`**. Chỉ thêm một tệp test và một script CI |

Ba câu hỏi mở được trả lời bằng mã, không bằng lời.

**Q-ADR36-a / Q-ADR37-a — CI license.** `license.yml` kiểm một danh sách **bảy tên repo viết
cứng**: nó kiểm *"tên X có trong README và ADR không"*, không kiểm *"license của X có được quyết
đúng không"*. Hệ quả đã đo: gỡ **toàn bộ** dòng `CC BY-NC-SA 4.0 — ❌ Không` thì CI vẫn in
"✅ license risk register đồng bộ". Một license **cấm dùng thương mại** biến mất khỏi tài liệu
mà không ai biết.

Thay bằng `scripts/check_license_table.py`, kiểm **cặp (license, cách dùng, nhãn)**: license
cấm thương mại / lây nhiễm / không xác định không được mang nhãn ✅; mọi dòng phải có nhãn quyết
định; và một danh sách **nhóm license đã từng được đọc** phải còn mặt — thiếu cả nhóm là đỏ.

Chi tiết đáng ghi: **bản đầu của phép kiểm mới vẫn xanh khi gỡ cả ba dòng CC BY-NC-SA** — đúng
lỗi nó sinh ra để bắt. Ba luật đầu chỉ kiểm dòng **đang có**, nên xoá dòng thì chúng im lặng.
Luật thứ tư ra đời từ chính lần phá thử đó.

Một luật phải nới, có ý thức: `Squads-Protocol/v4` là AGPL nhưng dùng **program đã deploy
on-chain** — ADR-0016 §"Vấn đề 4" đã kết luận không tạo tác phẩm dẫn xuất. Luật sai sẽ bị **tắt**
chứ không bị sửa, nên miễn trừ được viết thành: ✅ chỉ khi nhãn **nói rõ** cách dùng loại trừ
nghĩa vụ ("đã deploy" / "không fork" / "không copy").

**Q-ADR38-c — test khoá đường duyệt.** `canApproveSubmission` đã có test, nhưng test hàm không bắt
được **đường vòng**: thêm một route gọi thẳng `decideHandoff`, thêm `approveNow()` ghi `'approved'`
trực tiếp, hoặc cho `createSubmission` nhận tham số `status` — chính chú thích trong `store.mjs`
cảnh báo điều thứ ba.

`portal/test/game-handoff-invariant.test.mjs` kiểm **ở mức nguồn**: `UPDATE game_handoffs` xuất
hiện đúng một lần và nằm trong `decideHandoff`; `createSubmission` không có tham số `status`; route
duyệt kiểm quyền **trước** khi ghi; `game-handoff.mjs` không chứa SQL; nhánh `kind === 'ai'` đứng
trước `can(...)`. Đã phá thử **cả năm** — cả năm đều đỏ, mỗi lần đỏ đúng lý do.

**Chưa xong.** Q-ADR37-b còn mở (bảng vẫn cho phép một dòng ghi license mà không ai xác minh).
Test mới không bắt SQL dựng bằng chuỗi nối, và không chứng minh hệ thống an toàn — nó là hàng rào
cho năm đường vòng đã biết.

**Q-ADR38-b vẫn là câu pháp lý, không phải câu kỹ thuật.** Gửi `manifest` + changelog + danh sách
đường dẫn sang bên thứ ba có chấp nhận được theo hợp đồng studio không — phải PO trả lời.

Quyết định: [ADR-0036 §7.1](../docs/08-adr/ADR-0036-hai-nguon-e2b-agent-va-contract.md) · [ADR-0037 §5.1](../docs/08-adr/ADR-0037-awesome-ai-sdks-khong-co-license.md) · [ADR-0038 §5.1](../docs/08-adr/ADR-0038-openrouter-cho-game9k.md).

### 2026-11-18 · `spec` · `adr-0038` — OpenRouter cho Game9K: đọc bản nộp, KHÔNG duyệt bản nộp

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | `docs/08-adr/ADR-0038-openrouter-cho-game9k.md` · `portal/lib/game-handoff.mjs` |
| **Ảnh hưởng** | **Không** thay đổi kinh tế, không đụng on-chain, **không sửa dòng nào trong `portal/`** |

Câu hỏi: OpenRouter có giúp áp dụng cho **Game9K** (sản phẩm, không phải quy trình gate)? Trả lời:
**được, nhưng hẹp hơn** — ở chỗ **đọc và mô tả**, không ở chỗ **quyết định và đo**.

Chỗ trống thật mà nó lấp: `validateSubmission` chỉ kiểm **so khớp và bất biến** (JSON hợp lệ,
`base_sha256` khớp, version lớn hơn, gói không giống hệt). **Không** kiểm **nội dung có mâu thuẫn
không** — changelog nói "sửa lỗi âm thanh" nhưng diff không chạm tệp âm thanh. PO đọc thủ công,
và đó là chỗ trôi.

Ba thứ **không** được làm: không duyệt (`ai_cannot_approve` đã chặn, ADR này **không sửa**), không
đo chất lượng game (đo bằng giờ chơi **người thật**, `play_sessions`), không gửi mã nguồn studio
sang bên thứ ba (changelog + manifest + danh sách đường dẫn là đủ; gửi mã là **quyết định pháp lý**,
cần ADR riêng).

Lý do loại Clef **một lần nữa**: nó đọc ~2.000 token đầu của `state` rồi bỏ phần còn lại **không
báo lỗi** — một gói game vượt ngưỡng đó rất nhanh.

**Chưa chạy thật.** Sandbox không có `OPENROUTER_API_KEY`; chưa đo được phân loại thể loại đúng đến
đâu, và không có nhãn người để đối chiếu.

Quyết định: [`ADR-0038`](../docs/08-adr/ADR-0038-openrouter-cho-game9k.md).

### 2026-11-18 · `spec` · `adr-0033` — Play SDK + Xsolla sandbox

| | |
|---|---|
| **Loại** | `spec` |
| **Bằng chứng** | [#155](https://github.com/lexuankhanh1612/MetaPump/pull/155) · `portal/lib/play-sdk.mjs` · `portal/lib/xsolla.mjs` · `scripts/check_play_ui.mjs` |
| **Ảnh hưởng** | Thêm trang `/play/:game` và Play SDK. **Không thay đổi kinh tế**: không có token nào được phát hành, không có giao dịch thật nào. Chưa có launch nào |

Thêm SDK cho game chạy trong portal: năm hàm **trùng tên** tập con Poki
(`gameLoadingFinished`, `gameplayStart`, `gameplayStop`, `commercialBreak`,
`rewardedBreak`) — nhưng **không phải SDK Poki**, chưa qua Inspector, không có quảng cáo.
Phần thưởng là **phút chơi đã xác thực**, do MÁY CHỦ đếm (client gửi delta 5 giây, trần
240 phút/ngày).

Thêm đường Xsolla Pay Station **chỉ ở sandbox**. `XSOLLA_ENV=live` bị từ chối ở ba tầng,
vì `REQ-M5-009` (Must) cấm mua bằng thẻ/fiat ở giai đoạn 1. Webhook chỉ cấp vật phẩm **một
lần** cho mỗi đơn. Không thêm dependency nào.

Quyết định: [`ADR-0033`](../docs/08-adr/ADR-0033-play-sdk-va-xsolla-sandbox.md).

## 6. Còn mở — cần luật sư

PO đã chốt **có** công bố số liệu. Điều đó **không** thay thế ý kiến pháp lý. Ba điểm
dưới đây vẫn cần luật sư Mỹ xem **trước khi công bố lần đầu**:

1. **Công bố escrow/doanh thu theo tháng có bị coi là "projection" hay "guidance" không?**
   Nếu bị đọc là dự báo tài chính thì có nghĩa vụ riêng.
2. **Cần disclaimer nào trên mỗi mục số liệu?** (không phải lời khuyên đầu tư, số liệu
   quá khứ không bảo đảm tương lai)
3. **Có phải nộp/hiển thị theo Reg CF hoặc luật chứng khoán bang nào không**, nếu
   Game9K bị xem là người chào bán chứng khoán.

Cho tới khi có ý kiến pháp lý, nhật ký **có thể** ghi số liệu tổng hợp, nhưng mỗi mục
số liệu phải có dòng `Chưa qua thẩm định pháp lý` cho tới khi điều đó thay đổi.

