# AGENTS.md — Quy ước làm việc trong repo Game9K

Hợp đồng cho mọi tác nhân (người hoặc AI) sửa nội dung trong repo này. Nó tồn tại vì một lý
do cụ thể: phần lớn nội dung ở đây là **con số tài chính và đặc tả giao thức**, nơi một con số
sai **không làm hỏng build** mà làm hỏng một vòng gọi vốn.

> **Đọc hết tệp này trước khi sửa bất kỳ con số nào.** Nếu chỉ có 30 giây, đọc
> [Ba luật không được vi phạm](#ba-luật-không-được-vi-phạm).

---

## Ba luật không được vi phạm

1. **Không có số liệu không kiểm chứng được.** Mọi con số tài chính trong
   `docs/11-whitepaper/` và deck phải tái lập được bằng một lệnh trong `scripts/`. Nếu bạn
   không chỉ ra được lệnh đó, con số chưa được phép vào tài liệu.
2. **Sửa nguồn, không sửa bản dựng.** PDF **không bao giờ** được sửa tay. Chúng sinh từ
   `scripts/build_pitch_deck.py` và `scripts/build_whitepaper_pdf.py`. Sửa PDF trực tiếp sẽ bị
   ghi đè ở lần dựng sau và làm mất khả năng tái lập.
3. **Khai báo khoảng trống, đừng lấp bằng lời hứa.** Khi một điều kiện chưa tồn tại (pháp nhân
   phát hành token chưa thành lập, `programs/` chưa có code), ghi thẳng vào mục **Known Gap**.
   Không dùng ngôn ngữ mô tả nó như đã có.

---

## Luật thứ tư, thêm sau tám lần vi phạm: **grep trước khi khẳng định**

> *"Repo **chưa** trả lời X"* / *"**không** có Y trong repo"* — hai câu này đã sai **tám lần**.

Đã xảy ra thật: `FR-POP-01`, `d̄_act`, `docs/17`, `docs/18`, `§54`, `sybil_cluster_id`, ALTCHA,
`verify_pop_decay`, và `ADR-00xx` — **không cái nào tồn tại**, nhưng đều đã được viết ra như
thể có. *(Định danh không tồn tại trong tệp này được viết dạng `ADR-00xx`, để `check_doc_refs.py`
không báo đỏ chính bản ghi lỗi.)* Ba trong tám lỗi là của tác nhân AI, không phải người.

**Luật:**

- Khẳng định **thiếu** phải kèm **lệnh grep đã chạy** và **phạm vi** của nó. *"Không có trong
  repo"* ≠ *"không tồn tại"*.
- `grep` **trước** khi viết, không phải sau. Và grep **cả** chữ hoa/thường, cả dấu `.` và `,`
  trong số (xem [Bẫy](#bẫy-đã-từng-gặp--đừng-lặp-lại)).
- **`scripts/check_doc_refs.py` chạy trong CI** và là hàng rào tự động cho luật này.

---

## Văn phong tài liệu

Phần số liệu ở trên là luật cứng; phần này là luật mềm nhưng vẫn phải theo.

| Quy ước | Cụ thể | Không làm |
|---|---|---|
| **Một ý một câu** | Câu dài hơn 35 từ thì tách | Ba mệnh đề nối bằng dấu phẩy |
| **Kết luận trước** | Mỗi mục mở bằng câu trả lời, rồi mới giải thích | Mở bài bằng bối cảnh dài |
| **Gọi tên con số có nguồn** | "`7.254,4 SOL` (`§5.3`)" | "khoảng 7.254 SOL" |
| **Nêu rõ cái KHÔNG biết** | "chưa kiểm chứng", "bên thứ ba", "không tìm thấy bằng chứng" | Viết như sự thật đã xác nhận |
| **Trích dẫn phải có loại** | *quan sát trực tiếp* / *tự công bố* / *bên thứ ba* / *tự đo lại* | Trộn bốn loại trong một câu |
| **Callout thay đoạn văn** | Dùng `>` cho cảnh báo ngắn | Chôn cảnh báo giữa đoạn |
| **Tiếng Việt, một ngôn ngữ** | Thuật ngữ kỹ thuật giữ tiếng Anh khi chuẩn là tiếng Anh (`commit`, `hash`, `nonce`) | Dịch nửa vời (`băm xâu` cho `hash`) |

> **Không** dùng từ mang tính hứa hẹn: "sẽ sớm", "gần như chắc chắn", "dẫn đầu thị trường" —
> trừ khi có số liệu tái lập được ngay bên cạnh.

---

## Thứ bậc nguồn sự thật

| Câu hỏi | Đọc ở đâu | Không đọc ở đâu |
|---|---|---|
| Đơn vị tài sản là gì, vì sao | [`docs/00-framework/nguyen-ly-don-vi-khanh.md`](docs/00-framework/nguyen-ly-don-vi-khanh.md) | bất kỳ bản tóm tắt nào |
| Yêu cầu sản phẩm, `REQ-*` | [`docs/01-requirements/PRD-game9k.md`](docs/01-requirements/PRD-game9k.md) | deck |
| Ngưỡng phi chức năng, `NFR-*` | [`docs/06-nfr/nfr-spec.md`](docs/06-nfr/nfr-spec.md) | whitepaper |
| Đặc tả hình thức, bất biến | [`docs/11-whitepaper/yellowpaper-formal-vi.md`](docs/11-whitepaper/yellowpaper-formal-vi.md) | whitepaper |
| Số liệu kinh tế, phí | [`docs/11-whitepaper/whitepaper-vi.md`](docs/11-whitepaper/whitepaper-vi.md) | deck |
| Vì sao một quyết định được đưa ra | [`docs/08-adr/`](docs/08-adr/) | nhật ký `docs/12-decisions/` |
| Điều đã bị **từ chối** và vì sao | [`docs/12-decisions/`](docs/12-decisions/) | — |

**Deck là bản tóm tắt, không phải nguồn.** Nếu deck và whitepaper lệch nhau, whitepaper đúng.

**`docs/12-decisions/` ≠ `docs/08-adr/`.** ADR là quyết định **đang có hiệu lực**. Nhật ký
`12-decisions` là biên bản **kiểm chứng** — nó ghi lại cả những gì đã bị bác bỏ, kể cả lỗi của
chính tác nhân. Đừng đọc nhật ký như thể nó là đặc tả.

---

## Quy trình sửa một con số

```bash
# 1. Sửa nguồn (whitepaper-vi.md hoặc yellowpaper-formal-vi.md)
# 2. Nếu con số ở deck, sửa cả scripts/build_pitch_deck.py
# 3. Nếu con số được kiểm tự động, cập nhật script kiểm tương ứng
# 4. Chạy toàn bộ cổng
for f in scripts/check_*.py; do python3 "$f" || echo "FAIL $f"; done
python3 scripts/generate_llms_txt.py --check
```

### Khi thêm một cổng kiểm mới

Một cổng mới **phải thất bại được**. Nếu nó luôn xanh thì nó không kiểm gì. Bắt buộc:

1. **Reverse-test:** gây lỗi nhân tạo, chạy cổng, xác nhận **đỏ**, gỡ lỗi, xác nhận **xanh**.
2. Ghi vào mục tự phê bình / PR body rằng đã reverse-test.

> **"Xanh vì chưa có gì để kiểm" không phải bảo vệ.** `check_doc_refs.py` xanh ở lần chạy đầu
> là vô nghĩa; nó chỉ có giá trị sau khi 6 lỗi nhân tạo đều bị bắt.

---

## Bẫy đã từng gặp — đừng lặp lại

| Bẫy | Triệu chứng | Cách tránh |
|---|---|---|
| **Khẳng định thiếu mà chưa grep** | Viết "repo chưa trả lời ai trả SOL" — nhưng `REQ-M9-003` trả lời rồi | `grep -ri` trước, luôn luôn. Đây là bẫy đã xảy ra **8 lần** |
| **Grep sai dạng số** | `grep "76109936576"` không thấy gì, nhưng repo ghi `76,109937 SOL` | Grep **cả** dạng thô, dạng có dấu phẩy, và đơn vị khác (lamports ↔ SOL) |
| **Chỉ grep tên tệp** | Kết luận "khác dự án" từ tên tệp, trong khi program/supply/pha giống hệt | Grep **định danh nội dung** (program, supply, symbol), không chỉ tên tệp |
| **"Không tồn tại" thiếu phạm vi** | Nói script "không tồn tại" khi nó không có **trong repo** nhưng có trong bộ tài liệu khác | Nói rõ phạm vi: *"không có trong repo này"* |
| **Lịch sử git không chứng minh được gì** | Dùng `git log --diff-filter=A` để nói "chưa từng có", trong repo chỉ có 1 commit | Kiểm độ sâu lịch sử trước khi dùng lịch sử làm bằng chứng |
| **Literal `\n` trong heredoc** | `printf '\nX'` trong `python3 - <<'EOF'` chèn `\n` nguyên văn | Dùng `printf` với `$'...'` hoặc ghi thẳng bằng `edit_file` |
| **Nhầm nhãn cấu hình** | Thay `"hồ sơ A"` làm hỏng `"hồ sơ ADR"` | Sau khi thay chuỗi hàng loạt, grep **cả chữ hoa và chữ thường** |
| **PDF "tái lập được" giả** | Dựng lại cùng máy → trùng; máy khác → khác | Dựng vào **hai cache độc lập** rồi so md5 |
| **Script xanh cho bảng số viết cứng** | `assert revenue == [214_000, …]` PASS, nhưng `mau = 20_000_000` không có nguồn | Xanh ≠ đúng. Kiểm **giả định**, không chỉ **số học** |
| **Nhiều bản cùng tên, khác nội dung** | `WHITEPAPER.md`, `(1)`, `(2)`, `(4)`, `-2` — ba bản không có P&L, hai bản có | Không nhận nhiều bản song song; một bản có hiệu lực |

---

## Phạm vi ngoài repo này

- **Thành lập pháp nhân** (`9K Holdings, Inc.`) — hồ sơ pháp lý, không phải tài liệu kỹ thuật.
  Repo chỉ ghi *trạng thái* (Known Gap) và *yêu cầu*.
- **Giấy phép kinh doanh game tại Việt Nam** — phụ thuộc tư vấn luật sư. Không tự suy diễn điều
  kiện cấp phép vào tài liệu.
- **Thông tin định danh cá nhân, khoá API, địa chỉ ví thật** — không bao giờ commit.
- **Số liệu người dùng thật** — chưa có sản phẩm chạy, nên mọi MAU/doanh thu là **dự phóng** và
  phải được gọi đúng như vậy.

---

## Tác nhân AI chạy lệnh: sandbox và giới hạn

Một agent có quyền chạy shell trong repo này là **công cụ dev**, không phải thành viên có quyền.
Cùng một luật đã áp cho game của studio trong [`portal/lib/sandbox-profile.mjs`](portal/lib/sandbox-profile.mjs):

> *"Không phải 'chặn cái xấu', mà là 'không cấp cái chưa xin'."*

| Được | Không được |
|---|---|
| Chạy lệnh trong một sandbox dùng một lần, egress khai báo trước | Chạy lệnh trên máy chủ mà không có ghi chú vì sao |
| Đọc repo, đề xuất bản vá dưới dạng PR | Tự chuyển gate sang 🟢, tự merge, tự sửa PDF đã dựng |
| Ghi vào `docs/` **qua PR có người review** | Ghi thẳng vào nhánh `main` |

**Ba điều cấm, và chúng không phải quy ước — `check_gates.py` và `README` đã thi hành:**

1. Agent **không** ký gate, **không** chuyển trạng thái gate. (`README` dòng 82.)
2. Agent **không** được đưa vào `.github/workflows/`. Cổng chặn merge phải offline và tất định;
   một agent gọi mô hình thì không tính được kết quả trước, và tốn tiền mỗi lần chạy.
3. Agent **không** mang khoá bí mật vào repo, vào log, hay vào môi trường sandbox.

**Chưa có quyết định nào cho phép chạy agent tự chủ trên repo này.** Xem
[`ADR-0039`](docs/08-adr/ADR-0039-hermes-agent-e2b-cho-quy-trinh-dev.md) — nó đề xuất sandbox cho
tác nhân và **bị chặn bởi Q62a** (câu hỏi mở: có cho phép gọi mạng từ máy dev không).

---

## Khi bạn không chắc

Mặc định đúng là **hỏi lại**, không phải tự quyết:

- Con số kinh tế → hỏi trước khi đổi, vì nó lan sang nhiều tài liệu.
- Nhãn/định danh kỹ thuật (`REQ-*`, `NFR-*`, tên module, route) → hỏi, vì đổi nó phá tham chiếu.
- Câu chữ tiếp thị → có thể đề xuất, nhưng không tự đổi thông điệp định vị.
- Bất cứ điều gì liên quan **pháp lý, thuế, chứng khoán** → không tự kết luận.
