# HITL Gate Sign-offs

> Mỗi file `Pxx-signoff.md` là **cổng kiểm soát con người** cho phase tương ứng trong AI-Agile Framework.
> AI **không bao giờ** được tự đổi trạng thái sang 🟢. Chỉ người có tên trong `Owner` mới được ký.
> Ký = điền tên + ngày + commit hash + tick toàn bộ checklist. Bất kỳ mục nào không tick ⇒ **REJECTED**.

| Gate | Owner | Artifact | Hạn ký (SLA) | Trạng thái |
|---|---|---|---|---|
| [P01 Requirement](P01-signoff.md) | Product Owner | PRD, personas, backlog, BDD | 2026-11-19 | 🟡 chờ ký |
| [P02 UX](P02-signoff.md) | PO + Lead Designer | IA, flows, screen specs, prototype | 2026-11-19 | 🟡 chờ ký |
| [P03 API + Data](P03-signoff.md) | Tech Lead + Architect | OpenAPI, conventions, ERD, DDL | 2026-11-19 | 🟡 chờ ký |
| [P04 Backend](P04-signoff.md) | Dev Lead | Code, tests, coverage | 2026-11-19 | ⚪ chưa bắt đầu |
| [P05 NFR + WAF + Security](P05-signoff.md) | Principal Architect + Security | NFR, WAF gap, STRIDE, audit | 2026-11-19 | 🟡 chờ ký (phần off-chain) |
| [P06 Deploy](P06-signoff.md) | Release Manager + PO | CI/CD, observability, runbook, drills | 2026-11-19 | 🟡 chờ ký |

> **Hạn ký** = `Ngày sinh` + 24 giờ (SLA ở §Quy tắc). `Ngày sinh` là ngày sinh **artifact**, không phải ngày gate thực sự mở — gate chưa mở thì hạn không bắt đầu chạy. Máy kiểm được cấu trúc và phần đã trôi qua; việc gate đã mở chưa là do người xác nhận.
>
> Theo dõi: `python3 scripts/check_gate_deadlines.py` (bảng) hoặc `--json` (cho job nhắc). Job [`.github/workflows/gate-reminders.yml`](../../.github/workflows/gate-reminders.yml) chạy **08:00 thứ Hai hằng tuần** (giờ VN), cập nhật một issue nhắc duy nhất — không tạo issue mới mỗi tuần.

## Quy tắc

- Gate SLA: **24 giờ** kể từ khi gate mở. Quá SLA ⇒ escalate qua issue nhắc hằng tuần, **không** auto-approve. Cột `Hạn ký` bắt buộc có trong mỗi tệp `Pxx-signoff.md` — `scripts/check_gate_deadlines.py` đỏ nếu thiếu.
- Reviewer không được là tác giả của artifact (AI sinh, người khác ký).
- Mọi reject phải có lý do cụ thể + mục nào fail. "Không thích" không phải lý do.
- Sau khi ký, commit hash được ghi lại ⇒ artifact sau đó thay đổi phải ký lại.

### Khi từ chối một mục, ghi **lý do theo mã** — không chỉ ghi "fail"

Mọi mục bị từ chối phải mang **một** mã trong bốn mã dưới đây. Lý do: một bảng chỉ có ✅/❌
không cho biết **vì sao** gate bị chặn, nên không sửa được chỗ đáng sửa. Bốn mã này học từ
cách `lm-sys/FastChat` đếm lý do loại vote (`clean_battle_data.py:156`) — xem
[`ADR-0028`](../08-adr/ADR-0028-hoc-co-che-cham-tu-arena-open-source.md) §2.1.

| Mã | Dùng khi |
|---|---|
| `thieu_nguon` | Khẳng định không dẫn được về tệp/dòng **trong repo** |
| `so_lieu_khong_kiem_duoc` | Có số nhưng không có lệnh đo lại được |
| `mau_thuan` | Hai tài liệu nói khác nhau |
| `vuot_pham_vi` | Thuộc nhóm phải hỏi PO (kinh tế/pháp lý) mà AI tự quyết |

`scripts/check_gates.py` đỏ nếu tệp signoff có mục `REJECTED` mà không kèm mã hợp lệ.

### Bằng nhau thì tính là gì?

Mục nào so sánh hai phương án bằng số phải ghi **giá trị của thế hoà**. Không để mặc định.

`arena-rank` khai báo `tie = 0.5` và `both_bad = 0.5`
(`arena_rank/preprocessing/common.py:6`) — `both_bad = 0.5` là chủ ý: *cả hai đều dở* là **hoà**,
không phải *cả hai đều thua*. Tính 0 cho cả hai thì tổng điểm không bảo toàn.

## Bằng chứng tự động (CI xanh ≠ gate pass)

| Gate | Bằng chứng máy kiểm được | Bằng chứng máy KHÔNG kiểm được (phải do người) | **Ai có thể CHẶN** |
|---|---|---|---|
| P01 | 90/90 REQ có mapping · 79 BDD có ID + truy vết · 80 story phân bổ đủ sprint | MoSCoW có đúng không · Q-01/Q-06 đã đóng chưa | **PO** — Q-01/Q-06 là quyết định sản phẩm, không phải kỹ thuật |
| P02 | 15/15 màn hình render · 70 button click không lỗi · 0 request ra ngoài · 0 anchor chết | Usability test 5 người · chất lượng copy | **PO** — chưa có usability test nào chạy |
| P03 | `redocly lint` 0 error · 99 operationId duy nhất · DDL parse 136 stmt · DBML ↔ SQL 45 bảng · 32/32 screen có endpoint | Idempotency có đúng chỗ không · event contract có đủ | **Principal Architect** (idempotency) · **luật sư** (ADR-0011) |
| P04 | (chưa có code) | Coverage · fuzz · differential test | **Principal Architect** — không có mã thì không gate nào qua được |
| P05 | 55 anchor link hợp lệ · mọi ADR được dẫn · sim S1–S9 PASS · 1.000 kịch bản curve không arbitrage | Threat model có bỏ sót · unit economics có thật | **Security Lead** + **luật sư** (`ADR-0011` đang chặn GA) |
| P06 | 6 gate file đủ cấu trúc · alert A01–A20 có runbook | Drill thật · staging soak · pen-test | **Security Lead** — pen-test chưa hợp đồng |

> Cột phải là lý do gate tồn tại. Nếu chỉ cần cột trái, sẽ không cần con người ký.
>
> **Cột "Ai có thể CHẶN" (thêm 2026-11-18, [`ADR-0043`](../08-adr/ADR-0043-hoc-tu-fde-roadmap.md) §3.2):**
> mỗi cổng đã ghi **ai ký**; trước bản này **không** ghi **ai chặn**. Hai câu khác nhau: người ký là
> người **cho qua**; người chặn là người **có quyền dừng**. Khi chỉ có một tên, một cổng bị treo
> trông giống "chưa ai xem" thay vì "**một người cụ thể đang chặn**".
>
> Nguồn gốc ý này: repo `Awesome-FDE-Roadmap` (MIT) có **Discovery Checklist** hỏi đúng hai câu —
> *"The Champion: ai trong nội bộ đang đấu cho dự án này?"* và *"The Blocker: bộ phận nào dễ dừng dự
> án nhất?"*. Repo này **đã có** câu thứ nhất (mỗi signoff có `Owner (người ký)`) và **thiếu** câu
> thứ hai.

### Trước khi ký: đọc mức độ chắc chắn, không chỉ đọc checklist

```bash
export GEMINI_API_KEY=...        # Google AI Studio. Không commit.
node scripts/decide_gate.mjs docs/gates/P05-signoff.md
```

Script hỏi **Gemini Decisions API** bốn câu đóng trên chính tệp signoff (`co_nguon`,
`tu_mau_thuan`, `con_no`, `muc_do_san_sang`) và in ra **ba dải**: `dat` / `hoi` / `khong_dat`.
Chi tiết: [`ADR-0029`](../08-adr/ADR-0029-gemini-decisions-api-cho-gate.md).

| | |
|---|---|
| Nó **làm** | Chỉ ra chỗ tài liệu tự mâu thuẫn hoặc thiếu nguồn |
| Nó **không làm** | Ký hộ. `gateHint()` luôn trả `mayQuyet: false` — có test khoá |
| Chạy trong CI? | ❌ Gọi API thì tự thoát 2. `--dry-run` **vẫn chạy** (không gọi mạng) |
| Đã thử với API thật? | ❌ **Chưa** — sandbox không tới được endpoint. Xem ADR-0029 §6.1 |

#### Nhà cung cấp thứ hai: OpenRouter (tuỳ chọn, mặc định tắt)

```bash
node scripts/gate_decide.mjs --dry-run docs/gates/P05-signoff.md   # không cần khoá, không gọi mạng
export OPENROUTER_API_KEY=...                                       # nếu muốn gọi thật
node scripts/gate_decide.mjs --provider openrouter docs/gates/P05-signoff.md
```

Cùng bốn câu hỏi, cùng ba dải. **Có hai khoá mà không truyền `--provider` ⇒ lỗi** (`exit 2`),
không chọn ngầm — vì chọn ngầm nghĩa là hoá đơn đi một đường mà người dùng không biết.
Thiếu khoá của nhà cung cấp đã chọn cũng là lỗi, không fallback.
Chi tiết: [`ADR-0035`](../08-adr/ADR-0035-openrouter-cho-decisions-api.md).

| | |
|---|---|
| Nó **không làm** | Ký hộ. `mayQuyet: false` ở **mọi** nhánh, kể cả `0.999` |
| Chạy trong CI? | ❌ Gọi thật thì thoát 2. `--dry-run` chạy **trước** khối `CI` nên vẫn qua |
| Đã thử với API thật? | ❌ **Chưa** — sandbox không có `OPENROUTER_API_KEY`. Có test tự vô hiệu sẽ đỏ nếu có |
| Hai nhà cung cấp có cho cùng dải? | ❓ **Chưa biết.** Lệch nhau là **thông tin**, không phải lỗi cần che |

> **OpenRouter cho GAME (không phải cho gate) là chuyện khác:** [`ADR-0038`](../08-adr/ADR-0038-openrouter-cho-game9k.md)
> bàn việc dùng nó để **đọc bản nộp của studio** trong portal. Ở đó luật còn chặt hơn: `ai_cannot_approve`
> chặn AI **trước khi** xét vai trò, và ADR-0038 **không sửa** dòng nào trong `game-handoff.mjs`.

> **Tác nhân AI chạy lệnh trong repo — sandbox, không phải quyền:** [`ADR-0039`](../08-adr/ADR-0039-hermes-agent-e2b-cho-quy-trinh-dev.md).
> Một agent chạy shell trong sandbox dùng một lần thì **vẫn** không được ký gate, không được vào CI.
> Sandbox giảm bán kính thiệt hại, **không** nới quyền: `check_gates.py` vẫn từ chối gate tự khai
> `APPROVED`. ADR-0039 đang **bị chặn bởi Q62a** (có cho phép gọi mạng từ máy dev không).

> **Bán trước theo bậc giá và tầng ưu tiên thanh toán:** [`ADR-0040`](../08-adr/ADR-0040-ban-truoc-theo-bac-va-tang-seniority.md).
> Ghi nhận: `4 Tranches` trong `VGBC-4T` là tranche **escrow** (phía studio), **không** phải tranche
> quyền kinh tế (phía nhà đầu tư) — chưa có cơ chế ưu tiên thanh toán. Tầng đó **không** được cài
> trước legal opinion của ADR-0011. Bốn mệnh đề "an toàn hơn trái phiếu quốc gia" phải hạ xuống
> `NO_COUNTEREXAMPLE`/`NEEDS_DATA` (ADR-0023).

> **Đua bi cho live và ba giới hạn của nó:** [`ADR-0041`](../08-adr/ADR-0041-marble-race-va-ba-gioi-han-cua-no.md).
> Lõi `starter-kit/src/engine/marble.mjs` **đã cài** (2..256 viên, tất định, 25 test). Nhưng:
> chướng ngại **chỉ làm chậm** — "đẩy lùi" phá INV-04 (vị trí đơn điệu) và mất khả năng người
> xem tự kiểm; **PK realtime bị từ chối** vì input sau khi bắt đầu ⇒ mất tất định ⇒ G2→G1 theo
> NĐ 147/2024. Bốn repo Marble Race tham khảo: **3 không có license, 1 là GPL-3.0** ⇒ không dùng được.

> **Không áp `v0-task-manager`, không dùng Supabase:** [`ADR-0042`](../08-adr/ADR-0042-v0-task-manager-va-supabase.md).
> Repo đó **license `null`** ở cả bản fork và bản gốc, **0 tệp test**, và **không có tầng dữ liệu**
> (task là hằng số trong `useState`) ⇒ không có gì để "chuyển sang Supabase". `portal/` **đã có**
> board Kanban + drawer + `issues`/`issue_events`/`branches` lưu trong Postgres, và **514 test**.
> Supabase đã bị loại ở `ADR-0015` dòng 142 và 4 tệp khác: hai hệ auth ⇒ hai nguồn `user_id`.

> **Học từ `Awesome-FDE-Roadmap` (MIT):** [`ADR-0043`](../08-adr/ADR-0043-hoc-tu-fde-roadmap.md).
> Repo **không có** eval nào cho hệ thống AI: `test-strategy.md` §5 có **9 chỉ số**, **0** chỉ số
> về AI; `ADR-0038` §6 tự ghi *"phân loại thể loại — CHƯA ĐO"*. Áp được: **golden set `genre_id`**
> + ma trận nhầm lẫn. **Bị cấm:** Pairwise / Model-as-a-Judge để đo chất lượng game (`ADR-0038` §5.2
> — nó đo model, không đo game). **Không áp:** stack GCP, `web/` Vite.

> `p` không đọc được ⇒ dải `khong_ro`, **không** phải `dat`. Không có số không có nghĩa là đạt.

### Chữ ký **không** phải số phiếu

`arena-rank` tính **cỡ mẫu hiệu dụng** để một người vote 100 lần không được tính như 100 người
(`arena_rank/preprocessing/datasets.py:94`). Áp vào đây: nếu **một** người ký cả 6 gate, thì
"6/6 gate đã ký" là **một** người đồng ý **6 lần** — không phải 6 người đồng ý.

Hiện repo **không** phân biệt hai điều đó. Có nên giới hạn không là **Q61a**, chờ PO
([`ADR-0028`](../08-adr/ADR-0028-hoc-co-che-cham-tu-arena-open-source.md) §2.3).

## Trạng thái hiện tại (cập nhật tay khi có thay đổi lớn)

```
P01  🟡  artifacts complete, 2 blocking open questions (Q-01, Q-06)
P02  🟡  prototype đã verify tự động (15/15 màn hình render, 0 button lỗi, 0 request ngoài);
     còn thiếu usability test với 5 người thật
P03  🟡  openapi lint pass (0 error), DDL parse pass, 45 bảng khớp DBML
P04  ⚪  chưa bắt đầu (code bắt đầu S1 off-chain, S6 on-chain)
P05  🟡  off-chain complete + C4 L1–L4; chờ ký ADR-0016 (license) & ADR-0017 (Anchor); on-chain chờ audit
P06  🟡  docs complete; chờ staging soak + rollback drill
```
