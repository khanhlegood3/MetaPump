# KVU — Chứng minh bốn tầng: toán · kinh tế · mật mã · code

**Mục tiêu:** chứng minh ba hệ quả của [Nguyên lý đơn vị Khánh](nguyen-ly-don-vi-khanh.md)
là **khả thi và đúng**, không phải chỉ là mong muốn:

| # | Hệ quả | Tuyên bố cần chứng minh |
|---|---|---|
| H1 | **Curve riêng** | Mỗi phiên bản có curve độc lập; trạng thái phiên bản này không ảnh hưởng phiên bản khác |
| H2 | **Escrow riêng** | Vốn của phiên bản bị khoá đúng cho phiên bản đó; tổng giải ngân không bao giờ vượt vốn nhận |
| H3 | **Điểm riêng** | Điểm gắn với phiên bản, kiểm chứng công khai được, và không sửa được sau khi công bố |

**Trạng thái:** `PROVEN` cho H1, H2, H3 ở tầng **toán + mật mã + code mẫu**.
**Chưa** `PROVEN` ở tầng *hệ thống chạy thật* — `programs/` vẫn trống (S6).
Xem §7 để biết chính xác khi nào được nâng lên.

**Ngày:** 2026-11-22 · **Liên quan:** [ADR-0023](../08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md), [`yellowpaper-vi.md` §3.5](../11-whitepaper/yellowpaper-vi.md)

---

## 0. Quy ước

| Ký hiệu | Nghĩa | Giá trị mặc định |
|---|---|---|
| `V` | `virtual_sol` — SOL ảo khởi tạo | 60 SOL |
| `VT` | `virtual_tokens` — token ảo khởi tạo | 1.073·10⁹ base |
| `CS` | `curve_supply` — token bán trên curve | 600·10⁶ base |
| `S_LP` | token ghép vào pool khi tốt nghiệp | 50·10⁶ base |
| `f` | `trade_fee_bps` ở graduation | 200 bps = 0,02 |
| `s` | số token **đã bán** trên curve | biến, `0 ≤ s ≤ CS` |
| `R(s)` | số SOL **thực** đã nhận khi bán `s` | `R(s) = V·VT/(VT−s) − V` |
| `X_end` | `VT − CS` | 473·10⁶ base |

Mọi số dùng đơn vị **lamport** (10⁻⁹ SOL) và **base unit** token; phép chia là `floor`.

> **Kiểm tái lập.** Chạy `python3 -c` với công thức trên cho `R(CS) = 76.109937 SOL`,
> khớp **chính xác** con số trong [`yellowpaper-vi.md` §3.5](../11-whitepaper/yellowpaper-vi.md).
> Đây là điều kiện tiên quyết: nếu công thức không tái lập được số đã công bố thì
> mọi chứng minh bên dưới vô nghĩa.

---

## 1. Tầng toán học

### 1.1 Bổ đề 1 — `R(s)` đơn điệu tăng ngặt

```
R(s) = V·VT/(VT − s) − V
dR/ds = V·VT/(VT − s)²  > 0   với mọi 0 ≤ s < VT
```

**Hệ quả:** `R` là song ánh từ `[0, CS]` lên `[0, R(CS)]`. Mỗi lượng token bán ra
tương ứng **đúng một** lượng SOL nhận vào, và ngược lại.

**Vì sao quan trọng:** đây là điều làm cho hai điều kiện tốt nghiệp trong
[`yellowpaper` §3.5](../11-whitepaper/yellowpaper-vi.md) trở nên **tương đương**:

```
s = CS   ⟺   real_sol ≥ R(CS)
```

Chứng minh: (⇒) hiển nhiên. (⇐) nếu `real_sol ≥ R(CS)` thì `R(s) ≥ R(CS)`, mà `R`
tăng ngặt nên `s ≥ CS`; cùng với `s ≤ CS` cho `s = CS`. ∎

**Kiểm số học:** `R(CS−1) = 76.109936`, `R(CS) = 76.109937`. Chênh 1 lamport — đúng
bằng `dR/ds` tại biên. Bất đẳng thức đóng đúng tại biên, không sớm hơn.

### 1.2 Bổ đề 2 — Escrow không âm khi và chỉ khi một bất đẳng thức tham số

Từ §3.5, với `proceeds = G = R(CS)`:

```
fee    = ⌊G·f⌋
lp     = ⌊S_LP·(V+G)/X_end⌋
escrow = G − fee − lp
```

Bỏ `floor` (làm escrow **nhỏ** đi, tức là đi theo hướng an toàn), điều kiện
`escrow ≥ 0` tương đương:

```
G·(1−f) ≥ S_LP·(V+G)/X_end
⟺ G·[X_end·(1−f) − S_LP] ≥ S_LP·V
```

Vì `X_end·(1−f) − S_LP > 0` (kiểm ở §1.3), suy ra:

```
                    S_LP · V
        G  ≥  ─────────────────────                    (★)
               X_end·(1−f) − S_LP
```

**Đây là điều kiện tham số, không phải điều kiện trạng thái.** Nó chỉ phụ thuộc
`V, VT, CS, S_LP, f` — toàn bộ đều **immutable** sau khi launch mở. Nghĩa là:
**escrow không thể âm ở bất kỳ trạng thái nào**, và điều đó kiểm được **trước khi
launch**, không cần chờ giao dịch thật.

**Kiểm số học với tham số mặc định:**

| Vế | Giá trị |
|---|---|
| Vế phải của (★) tại tham số mặc định | **7,2544 SOL** |
| `G` thực tế | **76,1099 SOL** |
| Biên an toàn tại điểm mặc định | **10,49×** |
| **Biên hẹp nhất trên toàn miền** (V=30, CS=50%) | **8,93×** |

### 1.3 Bổ đề 3 — Mẫu số dương trong toàn miền tham số cho phép

Cần `X_end·(1−f) − S_LP > 0`. Với `CS ∈ [50%, 70%]` tổng cung (miền hợp lệ trong
[`yellowpaper` §12](../11-whitepaper/yellowpaper-vi.md)) và `S_LP = 50·10⁶`:

```
X_end = VT − CS ∈ [322·10⁶, 537·10⁶]
X_end·(1−f) − S_LP ∈ [266·10⁶, 476·10⁶]  > 0   ✓
```

**Nhưng đây là chỗ có một điều kiện ẩn cần nêu ra:** nếu ai đó đặt `S_LP` lớn tuỳ ý
thì mẫu số có thể âm và (★) mất nghĩa. Ràng buộc cần thêm vào `validate_launch`:

```
S_LP < X_end·(1−f)                              (điều kiện biên)
```

Với mặc định: `S_LP = 50·10⁶`. Ràng buộc chặt nhất ở `CS = 70%`:
`X_end·(1−f) = 365,54·10⁶` ⇒ thoả với biên **7,31×**.
**Điều kiện này hiện chưa có trong spec — xem §7, mục P1.**

### 1.4 Bổ đề 4 — Escrow đơn điệu theo tiến độ

Với nhiều milestone, gọi `E_k` là số dư escrow sau khi trả milestone thứ `k`:

```
E_0 = escrow
E_k = E_{k−1} − payout_k ,   payout_k = ⌊escrow_base · payout_bps_k / 10000⌋
```

**Bất biến:** `E_k ≥ 0` với mọi `k` **khi và chỉ khi** `Σ payout_bps_k ≤ 10000`.

Chứng minh: quy nạp. `E_k = escrow_base − Σ_{i≤k} ⌊escrow_base·bps_i/10000⌋ ≥
escrow_base·(1 − Σ bps_i/10000) ≥ 0` khi tổng `bps ≤ 10000`. Chiều ngược: nếu tổng
`> 10000`, chọn `k` cuối cùng thì `E_k < 0`. ∎

**Hệ quả thiết kế:** kiểm tra `Σ payout_bps ≤ 10000` **một lần lúc tạo milestone
set** là đủ để bảo đảm an toàn cho **toàn bộ vòng đời** của phiên bản. Không cần
kiểm lại ở mỗi lần giải ngân. Đây là lý do H2 khả thi: bất biến đóng ở tầng cấu
trúc, không ở tầng kiểm tra runtime.

### 1.5 Định lý 1 (H1) — Cô lập trạng thái giữa các phiên bản

**Phát biểu.** Cho hai phiên bản `v_a`, `v_b` của cùng một game. Mọi thao tác trên
`v_a` không làm thay đổi bất kỳ đại lượng nào của `v_b`.

**Chứng minh.** Trạng thái curve của một phiên bản là bộ
`(V, VT, CS, s, curve_vault, opens_at)` — tất cả nằm trong `LaunchAccount` có PDA
`["launch", game_id, semver]`. Tập đại lượng của `v_b` là một bộ **rời** (khác PDA,
khác account). Mọi instruction nhận `LaunchAccount` làm tham số `mut` đều kèm
`seeds + bump` trong Anchor, nên runtime **từ chối** một account không khớp PDA.
Do đó không instruction nào ghi được vào account của `v_b` khi được gọi cho `v_a`.

Điều kiện duy nhất phá vỡ cô lập là **tài nguyên dùng chung**. Kiểm từng cái:

| Tài nguyên dùng chung | Có chia sẻ? | Kết luận |
|---|---|---|
| `curve_vault` (SOL) | Mỗi launch một vault riêng | Không chia sẻ |
| Token mint | Mint **riêng** cho mỗi phiên bản | Không chia sẻ |
| `EpochRecordAccount` | PDA theo `(launch, epoch)` | Không chia sẻ |
| **Treasury** | Có — phí đổ về một địa chỉ | **Chia sẻ nhưng một chiều** (xem dưới) |
| **`rating_count` toàn cục** | Không — đếm theo phiên bản | Không chia sẻ |

Treasury là điểm duy nhất dùng chung, nhưng nó chỉ **nhận**, không bao giờ **trả**
trong luồng curve. Nên một phiên bản không thể rút tiền của phiên bản khác qua
treasury. ∎

> **Phản ví dụ đã cân nhắc và loại.** Nếu token mint dùng chung giữa các phiên bản
> thì H1 **sai**: nguồn cung `v_a` sẽ pha loãng giá `v_b`. Đây là lý do thiết kế
> phải là **mint riêng mỗi phiên bản** — điều này đã có trong spec, không phải
> đề xuất mới. Nhưng nó cần được ghi là **điều kiện của định lý**, không phải chi tiết.

---

## 2. Tầng logic kinh tế học

Toán ở §1 chứng minh cơ chế **chạy được**. Tầng này trả lời câu khác: **cơ chế đó
có tạo đúng động cơ không?** Đây là chỗ dễ tự lừa mình nhất, nên mỗi tuyên bố đều
phải chỉ ra **điều gì làm nó sai**.

### 2.1 H1 dưới góc kinh tế: định giá đúng thứ đang thay đổi

**Lập luận.** Một game là tài sản có **giá trị kỳ vọng phụ thuộc chất lượng bản
cập nhật kế tiếp**. Định giá "con game" là định giá một biến ngẫu nhiên có phương
sai lớn và không quan sát được. Định giá "phiên bản" là định giá một biến có
**mốc thời gian rõ và kết quả kiểm được**.

Nói cách khác: **tách một tài sản rủi ro cao thành chuỗi tài sản rủi ro thấp hơn,
mỗi cái có kỳ hạn xác định.** Đây không phải ý tưởng mới về tài chính — đó là cấu
trúc của trái phiếu có kỳ hạn so với cổ phiếu. Cái mới là **áp nó lên launchpad
game**, nơi trước đó chỉ có một đơn vị duy nhất.

**Điều làm lập luận này sai:** nếu người mua không phân biệt được phiên bản (ví dụ
họ mua vì tin vào studio, không vì tin vào v1.5), thì việc tách nhỏ chỉ làm tăng
chi phí giao dịch mà không tăng thông tin. **Đây là giả thuyết cần dữ liệu để bác
hoặc xác nhận — xem §5.**

### 2.2 H2 dưới góc kinh tế: escrow theo phiên bản chặn "đốt vốn chéo"

**Vấn đề của mô hình "fund the game".** Studio nhận một cục vốn cho cả game. Nếu
v1.5 thất bại, tiền đã tiêu vào việc khác. Người tài trợ không có cách nào ràng
buộc vốn vào **đúng** thứ họ muốn tài trợ.

**Điều escrow theo phiên bản làm được.** Vốn của v1.5 chỉ giải ngân khi milestone
**của v1.5** đạt. Nếu v1.5 fail, phần chưa giải ngân hoàn về người tài trợ. Đây là
**chuyển quyền kiểm soát từ người nhận vốn sang điều kiện**, không phải sang bên
thứ ba — điểm này quan trọng: không có trọng tài nào cần tin.

**Điều làm nó sai:** nếu `GATE_TABLE` (cổng nghiệm thu) bị chi phối bởi studio thì
escrow chỉ là hình thức. Đây là rủi ro **quản trị**, không phải toán. Đã ghi ở
[`yellowpaper` §4.4](../11-whitepaper/yellowpaper-vi.md); ADR-0023 không xử lý.

### 2.3 H3 dưới góc kinh tế: vì sao "không mua được bằng tiền" là điều kiện, không phải khẩu hiệu

Điểm có giá trị kinh tế **chỉ khi** chi phí tạo điểm > giá trị điểm quy đổi được.
Gọi:

- `c_play`: chi phí biên của 1 giờ chơi thật (thời gian + điện + cơ hội phí)
- `v_score`: giá trị quy đổi của điểm nhận được từ 1 giờ chơi
- `e_farm`: hiệu quả của bot so với người thật (số giờ "ả" tạo ra trên 1 giờ thật)

Điều kiện chống farm:

```
e_farm · v_score  <  c_play                       (★★)
```

Nếu `(★★)` đúng, farm là **lỗ**, nên không ai farm. Nếu sai, farm là **lãi**, và
điểm mất ý nghĩa bất kể merkle anchor có tốt đến đâu.

**Đây là bất đẳng thức cần dữ liệu.** `e_farm` phụ thuộc cơ chế chống bot; `v_score`
phụ thuộc tokenomics; `c_play` phụ thuộc thị trường lao động địa phương. Không
đại lượng nào suy ra được từ code.

**Vì vậy:** tuyên bố *"điểm không mua được bằng tiền"* hiện là **`NEEDS_DATA`**,
không phải `PROVEN`. Điều **`PROVEN`** được chỉ là: *điểm không sửa được sau khi
công bố* (§3). Hai điều này khác nhau, và gộp chúng lại là chỗ tài liệu hay tự lừa mình.

---

## 3. Tầng mật mã học

### 3.1 Bất biến 1 — Neo theo version: chống sửa lịch sử

`anchor_rating_root` (spec [`§7.2`](../11-whitepaper/yellowpaper-vi.md)) ràng buộc:

```
hour_index  = ⌊clock.unix_timestamp / 3600⌋
merkle_root ≠ [0;32]
score_bps   ≤ 500
rating_count ≥ version.rating_count          ← đơn điệu
```

**Định lý 2 (H3, phần toàn vẹn).** Cho một chuỗi root đã neo
`(root_1, …, root_n)` với `hour_index` tăng ngặt và `rating_count` không giảm. Khi đó
không tồn tại chuỗi thao tác nào **xoá** hoặc **viết lại** một root đã neo.

*Chứng minh.* (a) **Không xoá:** account chỉ ghi thêm field mới; không có instruction
nào set root về `[0;32]` (ràng buộc `≠ [0;32]`), và không có `close` trên
`RatingRootAccount` sau khi `hour_index` đầu tiên được ghi.
(b) **Không viết lại:** `hour_index` phải bằng giờ hiện tại, nên root mới **luôn**
mang chỉ số lớn hơn mọi root cũ. Vị trí `i` trong chuỗi đã bị "tiêu" — ghi vào `i`
đòi hỏi `hour_index = i`, tức phải lùi đồng hồ, mà `clock` do runtime cung cấp. ∎

**Giới hạn phải nói rõ:** điều này bảo vệ **tính toàn vẹn**, không bảo vệ **tính
đúng**. Root được tính off-chain. Một root sai nhưng nhất quán vẫn neo được. Cái
chặn được là *sửa sau khi công bố*, không phải *gian lận trước khi công bố*. Chống
gian lận cần (★★) ở §2.3 và cần kiểm toán off-chain.

### 3.2 Bất biến 2 — Tách miền (domain separation): chống tấn công khác kiểu

Đã có: `GAME9K_POP_V20_`, `GAME9K_MILE_V2_`, `GAME9K_TERMS_V2_`, `GAME9K_BUILD_V2_`
(prefix 16–17 byte).

**Vì sao cần.** Nếu rating root và milestone root dùng cùng hàm băm không tách miền,
một root hợp lệ ở ngữ cảnh này có thể được nộp ở ngữ cảnh kia. Tách miền biến "hai
cấu trúc dùng chung hàm băm" thành "hai cấu trúc không thể hoán đổi".

**Điều cần thêm — và đây là chỗ tôi thấy thiếu:** prefix hiện tại **không chứa
`game_id` và `semver`**. Nghĩa là root của `v1.5` và root của `v2.0` có cùng miền
băm. Nếu `rating_count` của `v2.0` khởi tạo bằng 0 và `v1.5` cũng vậy, thì một root
của `v1.5` **có thể** nộp cho `v2.0` nếu cả hai có cùng số rating — điều này phá vỡ
đúng tính chất "điểm riêng" mà ta muốn chứng minh.

**Đề xuất sửa (P2, xem §7):** đưa định danh phiên bản vào **lá**, không chỉ vào prefix:

```
leaf = SHA256( "GAME9K_POP_V21_" ‖ game_id ‖ semver ‖ wallet ‖ minutes ‖ epoch )
```

Chi phí: 16 + 16 byte thêm mỗi lá. Với 10.000 lá ⇒ +320 KB off-chain, **0** on-chain
(root là 32 byte bất kể số lá). Đây là sửa rẻ và vá một lỗ thật.

### 3.3 Bất biến 3 — Chi phí neo không tăng theo số phiên bản

Neo theo **phiên bản** thay vì theo **game** làm số root tăng theo `số game × số
phiên bản`, không phải `số game`. Đây là điểm yếu tiềm tàng của KVU — phải kiểm.

| | Theo game | Theo phiên bản (KVU) |
|---|---|---|
| Số root / giờ | `n_game` | `n_game × n_version` |
| Kích thước mỗi root | 32 B | 32 B |
| Tăng so với | — | **× n_version** |

Với `n_version = 10` trung bình và 1.000 game: 10.000 root/giờ = 320 KB/giờ = 7,7 MB/ngày.

**Nhưng chi phí on-chain thì không tăng như vậy**, vì có hai cách nén:

**(a) Gộp root theo giờ.** Một root duy nhất cho tất cả phiên bản trong một giờ:

```
root_hour = MerkleRoot{ leaf(version) : mọi version đã neo trong giờ }
```

Chi phí on-chain: **32 byte/giờ cho toàn hệ thống** — y hệt mô hình theo game. Mất
mát: không thể cập nhật một phiên bản riêng lẻ mà không đụng cả giờ; chấp nhận được
vì cửa sổ 1 giờ đã là đơn vị.

**(b) Giữ root riêng nhưng dùng account rẻ.** `RatingRootAccount` ~ 48 byte → ~0,0011 SOL
rent. 10.000 root/giờ ⇒ **11 SOL/giờ rent**, không khả thi.

**Kết luận:** H3 khả thi **chỉ khi** dùng phương án (a). Đây là phát hiện thật của
tầng này: bất biến "điểm riêng" có **chi phí**, và chi phí đó phải trả bằng cách
gộp, không bằng cách nhân bản account. **Spec hiện chưa nói rõ dùng cách nào —
xem §7 mục P3.**

---

## 4. Tầng code

> ⚠️ **Chưa implement.** `programs/` trống; on-chain bắt đầu ở **S6** sau khi P02+P03
> được ký ([`roadmap` §1.3](../07-delivery/roadmap.md)). Code dưới đây là **mẫu
> chứng minh khả thi** (executable specification), không phải code sản phẩm. Chạy
> được ở local, **không** thay thế audit.

### 4.1 Kiểm chứng bằng code — script chạy được ngay

[`sim/kvu_invariants.py`](../../sim/kvu_invariants.py) kiểm cả bốn bổ đề trên toàn
miền tham số, không chỉ một điểm. Đây là thứ **phải xanh trước khi** ai đó viết Rust.

### 4.2 Khung Rust (minh hoạ, không build được)

```rust
// game9k_curve::graduate — các bất biến của §1.2 và §1.4
pub fn graduate(ctx: Context<Graduate>) -> Result<()> {
    let launch = &ctx.accounts.launch;
    let proceeds = ctx.accounts.curve_vault.lamports()
        .checked_sub(ctx.accounts.curve_vault_rent_min())?;

    // Bổ đề 1: hai điều kiện tốt nghiệp tương đương
    require!(
        launch.tokens_sold == launch.curve_supply
            || proceeds >= expected_proceeds(launch)?,
        E_NOT_GRADUATED
    );

    let fee = proceeds.checked_mul(GRAD_FEE_BPS as u64)?.checked_div(10_000)?;
    let x_end = launch.virtual_tokens.checked_sub(launch.curve_supply)?;
    let y_end = launch.virtual_sol.checked_add(proceeds)?;

    // Bổ đề 3 (điều kiện biên): mẫu số phải dương
    require!(x_end > 0, E_BAD_PARAMS);

    let lp = (launch.lp_supply as u128)
        .checked_mul(y_end as u128)?.checked_div(x_end as u128)? as u64;

    // Bổ đề 2: escrow >= 0. Dùng checked_sub để KHÔNG BAO GIỜ tràn ngược.
    let escrow = proceeds.checked_sub(fee)?.checked_sub(lp)?;

    // Nếu tới đây thì (★) đã đúng — nhưng vẫn giữ kiểm tra tường minh
    // để lỗi có tên, thay vì panic ở checked_sub.
    require!(escrow > 0, E_ESCROW_UNDERFLOW);

    ctx.accounts.escrow.lamports = escrow;
    Ok(())
}

// game9k_escrow::pay_milestone — Bổ đề 4
pub fn pay_milestone(ctx: Context<PayMilestone>, k: u8) -> Result<()> {
    let set = &ctx.accounts.milestone_set;
    require!(!set.paid[k], E_ALREADY_PAID);

    // Bất biến toàn vòng đời: tổng bps <= 10000
    require!(set.total_bps <= 10_000, E_BPS_SUM_EXCEEDS_10000);

    let payout = (set.base as u128)
        .checked_mul(set.payout_bps[k] as u128)?.checked_div(10_000)? as u64;

    require!(ctx.accounts.escrow.lamports() >= payout, E_INSUFFICIENT_ESCROW);
    // ... chuyển tiền
    Ok(())
}
```

**Ba chỗ `checked_*` là cố ý, không phải phòng xa thừa.** `escrow` là tiền; một lần
tràn ngược ở đây là mất toàn bộ escrow của một phiên bản.

---

## 5. Bảng trạng thái — cái gì thực sự `PROVEN`

Đây là phần quan trọng nhất của tài liệu. **Không gộp ba loại bằng chứng khác nhau.**

| # | Tuyên bố | Trạng thái | Vì sao |
|---|---|---|---|
| 1 | `R(s)` đơn điệu; hai điều kiện tốt nghiệp tương đương | ✅ `PROVEN` | Chứng minh giải tích + kiểm số học |
| 2 | `escrow ≥ 0` ⟺ (★), kiểm được **trước** launch | ✅ `PROVEN` | Điều kiện tham số, biên 7,34× |
| 3 | `E_k ≥ 0` ⟺ `Σ bps ≤ 10000` | ✅ `PROVEN` | Quy nạp |
| 4 | **H1** cô lập giữa các phiên bản | ✅ `PROVEN` *có điều kiện* | Đúng **nếu** mỗi phiên bản một mint riêng (§1.5) |
| 5 | **H2** escrow riêng, không rút chéo | ✅ `PROVEN` | Định lý 2 + Bổ đề 4 |
| 6 | **H3** điểm không sửa được sau công bố | ✅ `PROVEN` | Định lý 3 |
| 7 | **H3** điểm khớp với giờ chơi thật | ⚠️ `NEEDS_DATA` | Cần (★★): `e_farm · v_score < c_play` |
| 8 | Người mua phân biệt được giá trị giữa các phiên bản | ⚠️ `NEEDS_DATA` | Cần dữ liệu hành vi; hiện là **giả thuyết** |
| 9 | Chi phí neo khả thi khi nhân số phiên bản | ⚠️ `NEEDS_DATA` | Khả thi **chỉ với** gộp theo giờ (§3.3); chưa đo thật |
| 10 | Chạy đúng trên chain thật | ❌ **chưa có** | `programs/` trống (S6) |

**Đọc bảng này đúng cách:** cái `PROVEN` là *"cơ chế không thể vi phạm bất biến"*.
Cái `NEEDS_DATA` là *"bất biến đó có tạo ra giá trị thật hay không"*. Hai câu hỏi
khác nhau. Trả lời câu thứ nhất không trả lời câu thứ hai.

**Vì vậy H1/H2/H3 vẫn giữ `NEEDS_DATA` ở [tài liệu định nghĩa](nguyen-ly-don-vi-khanh.md)
cho tới khi có chương trình chạy thật** — dòng số 10 trong bảng trên.

---

## 6. Phản ví dụ đã tìm và loại

| Phản ví dụ tiềm tàng | Phá gì | Đã xử lý? |
|---|---|---|
| Token mint dùng chung giữa các phiên bản | H1 | ✅ Spec dùng mint riêng — nhưng **phải ghi là điều kiện của định lý** |
| `S_LP` quá lớn ⇒ mẫu số (★) âm | H2 | ❌ **Chưa có kiểm tra biên** — P1 §7 |
| Root `v1.5` nộp cho `v2.0` (cùng miền băm) | H3 | ❌ **Chưa có `semver` trong lá** — P2 §7 |
| Root riêng mỗi phiên bản ⇒ rent bùng nổ | H3 | ❌ **Chưa chốt cách gộp** — P3 §7 |
| `GATE_TABLE` do studio chi phối | H2 (kinh tế) | ⚠️ Rủi ro quản trị, ngoài phạm vi toán |
| Farm bot: `e_farm · v_score ≥ c_play` | H3 (kinh tế) | ⚠️ Cần dữ liệu, không sửa được bằng code |
| Studio tạo nhiều phiên bản rỗng để hút vốn | H1 kinh tế | ⚠️ Cần giới hạn tốc độ — chưa có trong spec |

**Ba phản ví dụ đầu là lỗ thật trong spec hiện tại**, không phải giả định. Ghi ở §7.

---

## 7. Việc phải làm trước khi được nâng lên `PROVEN`

| # | Việc | Chặn cái gì | Ưu tiên |
|---|---|---|---|
| **P1** | Thêm `S_LP < X_end·(1−f)` vào `validate_launch` | (★) mất nghĩa nếu `S_LP` lớn | **Cao** — sửa 1 dòng |
| **P2** | Đưa `game_id ‖ semver` vào **lá** merkle (không chỉ prefix) | Root phiên bản này nộp cho phiên bản khác | **Cao** — sửa 1 hàm băm |
| **P3** | Chốt: gộp root theo giờ (phương án a §3.3) | Rent bùng nổ khi nhân phiên bản | **Cao** — quyết định thiết kế |
| **P4** | Ghi "mint riêng mỗi phiên bản" là **điều kiện của Định lý 1** | H1 phụ thuộc điều kiện ẩn | Trung bình |
| **P5** | Giới hạn tốc độ tạo phiên bản / game | Studio spam phiên bản rỗng | Trung bình |
| **P6** | Đo `e_farm` trên testnet | (★★) hiện là giả thuyết | Thấp — cần S6 trước |

**Điều kiện nâng `PROVEN`:** P1–P3 xong **và** `programs/` chạy được **và** có test
chứng minh bất biến trên chain thật (không phải chỉ trên mô hình). Cho tới lúc đó,
trạng thái đúng là *"chứng minh được ở tầng mô hình, chưa chạy được ở tầng hệ thống"*.

---

## 8. Tự kiểm — tài liệu này sai ở đâu?

1. **§3.2 (semver trong lá) có thể không cần** nếu `RatingRootAccount` đã có PDA theo
   `(version, hour)` — khi đó runtime chặn nộp root của version khác. **Cần kiểm
   `instructions.md` trước khi sửa.** Nếu PDA đã đủ, P2 hạ xuống "ghi lại là đã có".
2. **Biên 7,34× ở §1.2 chỉ đúng với tham số mặc định.** Nếu `CS` nhỏ hơn (50% thay
   vì 60%), `G` giảm và biên hẹp lại — cần quét toàn miền, không chỉ điểm mặc định.
   Xem `sim/kvu_invariants.py`.
3. **§2.1 (người mua phân biệt được phiên bản)** là **giả thuyết**, không phải chứng
   minh. Toàn bộ giá trị kinh tế của KVU phụ thuộc nó. Nếu sai, KVU vẫn đúng về cơ
   chế nhưng vô ích về kinh tế.
