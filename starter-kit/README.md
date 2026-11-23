# Game9K Starter Kit — hai game mẫu

Hai game cho **TikTok Live và YouTube Live**, tất định theo seed, không realtime, không phụ
thuộc nền tảng live:

| Tệp | Game | Số người | Ghi chú |
|---|---|---|---|
| `game.html` | Đua khủng long 4 làn | 4 làn cố định | Bản gốc, **giữ nguyên hành vi** |
| `marble.html` | **Đua bi** | **2..256 viên** | Mỗi viewer là một viên; xem [`ADR-0041`](../docs/08-adr/ADR-0041-marble-race-va-ba-gioi-han-cua-no.md) |

> **Vì sao đua bi là module RIÊNG, không sửa `race.mjs`:** đua khủng long là *4 làn cố định*
> khai trong mã; đua bi là *N người, roster do host truyền vào*. Đó là **kiểu dữ liệu khác**,
> không phải "thêm vài làn". Giữ `race.mjs` nguyên vẹn ⇒ 47 test cũ vẫn là cổng cho bản gốc,
> và nếu `marble.mjs` sai thì nó sai một mình.

**Ba thứ `marble.html` KHÔNG làm**, ghi ở đây để không ai đọc nhầm:
1. **Không tải avatar thật** từ TikTok/YouTube — vẽ chữ cái đầu + màu suy từ `id`. Tải từ CDN sẽ
   phá cam kết *0 request ngoài* và làm kết quả **không tất định**.
2. **Không có PK thả chướng ngại realtime** — input sau khi bắt đầu ⇒ mất tất định ⇒ G2→G1
   (NĐ 147/2024). Xem `ADR-0041` §3.
3. **Chướng ngại chỉ làm chậm**, không đẩy lùi — giữ bất biến vị trí đơn điệu (INV-04).

> **Đây là bản mẫu, không phải sản phẩm.** Chưa có người dùng thật. Chưa nối vào cổng Game9K.

---

## Chạy thử (không cần build, không cần cài gì)

```bash
python3 -m http.server 4180 -d starter-kit
# mở http://localhost:4180/game.html   (đua khủng long)
# hoặc http://localhost:4180/marble.html (đua bi, 12 viên giả lập)
```

Hoặc mở thẳng `game.html` bằng trình duyệt, hoặc kéo vào OBS làm Browser Source.
Toàn bộ nằm trong **một tệp, 0 request ngoài**.

| | |
|---|---|
| Kích thước thô | **31.603 B** |
| Kích thước gzip | **11.865 B** |
| Đo lúc | 2026-11-18 |

`game.html` là **sản phẩm sinh tự động** từ `src/`. Sửa `src/`, rồi chạy
`python3 starter-kit/build.py`. Đừng sửa tay khối giữa `<<<BUILD:START>>>` và
`>>>BUILD:END<<<` — lần build sau sẽ ghi đè.

Vì sao tăng từ 18.775 B (bản #147) lên 31.603 B: bản #147 **chép tay** lõi và **thiếu**
`nonce.mjs`. Bản hiện tại nhúng cả ba module (`rng`, `race`, `nonce`) bằng build script.
Con số cũ nhỏ hơn vì nó **thiếu code**, không phải vì nó tốt hơn.

---

## Chạy test

```bash
node --test "starter-kit/test/*.test.mjs"
```

Hiện tại: **72 test, 72 pass** — 14 lõi khủng long · **25 lõi đua bi** · 13 bridge · 13 nonce · 7 parity.

`marble.test.mjs` gồm **2 reverse-test** (MB-24, MB-25): tiêm lỗi thật vào bản sao lõi và khẳng
định cổng tương ứng **đỏ được** — vì "script xanh ≠ bằng chứng" (`ADR-0027` §7).

Test DOM (cần `jsdom`, nên nằm ở thư mục con): `node --test "starter-kit/test/dom/*.test.mjs"`
— **8 test** cho **cả hai** game (5 của đua bi), chạy trong `portal.yml`.

Hai cổng chống trôi giữa `game.html` và `src/`:

```bash
python3 starter-kit/build.py --check   # byte-for-byte
node --test "starter-kit/test/build-parity.test.mjs"   # so hành vi simulate()
```

Cả hai **đã được reverse-test**: tiêm `surgeMultiplier 2.2 → 2.3` vào bản nhúng ⇒
`build.py --check` exit 1, và 2 test parity đỏ.

---

## Bốn quyết định thiết kế, và vì sao

### 1. Tất định — không realtime

`simulate(seed)` là **hàm thuần**: cùng seed ⇒ cùng kết quả, trên mọi máy, mọi lúc. Không
`Date.now()`, không `Math.random()`, không `performance.now()`.

Lý do không phải kỹ thuật mà là **pháp lý**: multiplayer realtime đẩy game từ G2 sang **G1** theo
NĐ 147/2024 ([`dua-vit-tiktok-va-phan-loai-game.md`](../docs/12-decisions/2026-11-22-dua-vit-tiktok-va-phan-loai-game.md)).
Đua tất định giữ nguyên kịch tính mà không cần đồng bộ, nên **không vào G1**.

Hệ quả phụ có giá trị: người xem **tự kiểm được**. Nhấn `D` trong game, hoặc gọi
`window.Game9K.verify()` — nó chạy lại từ seed và in bảng kết quả.

### 2. Bridge trung lập — hai adapter, một hợp đồng

Game **không** đọc sự kiện của nền tảng nào. Nó chỉ đọc `NormalizedEvent`
([`src/bridge/types.mjs`](src/bridge/types.mjs)). Thêm nền tảng = thêm adapter, **không sửa game**.

| Nền tảng | Nguồn | Chính thức? |
|---|---|---|
| TikTok | thư viện cộng đồng | ❌ có thể hỏng bất kỳ lúc nào |
| YouTube | Live Chat API | ✅ nhưng cần OAuth + quota |
| `sim` | nút bắn quà trong game | — (để thử) |

### 3. Chỉ học ý tưởng, không copy code

Mười repo tham khảo có **ba loại license khác nhau**, và hai loại trong đó **không dùng được**:

| Repo | License | Dùng được? |
|---|---|---|
| `jakesgordon/javascript-racer` · `qafaraz/Horse-Race` · `belumokasl-hub/juego-huevo-ancestral-*` | MIT | ✅ |
| `zerodytrash/TikTok-Live-Connector` (và fork `khanhlx6`) | **AGPL-3.0** | ❌ |
| `vamnguyen/tiktok-live-games` · `livecade/marble-race-*` · `khanhlx6/TikTok-Chat-Reader` | **không có LICENSE** | ❌ |

`ADR-0016` đã kết luận AGPL lây nhiễm với phần mềm phục vụ qua network. Một SDK phát hành cho
studio **không thể** chứa hoặc phụ thuộc AGPL. Và "không có LICENSE" theo luật là **giữ toàn bộ
quyền**, không phải dùng tự do.

⇒ Không có dòng code nào được copy. Adapter TikTok nhận sự kiện qua một cổng do host tự nối —
host muốn dùng thư viện AGPL thì đó là quyết định của host, ở **tiến trình riêng**, ngoài gói này.

### 4. Quảng cáo hiển thị trạng thái, không im lặng

Theo tài liệu Google H5 Games Ads, nếu tên miền chưa được duyệt riêng cho chương trình
**H5 Games Ads Beta**, môi trường thật trả `breakStatus=other` — tức **doanh thu bằng 0 mà không
có lỗi rõ ràng**.

Bản mẫu vì thế **hiển thị** trạng thái ads ở góc trên (`ads: no-sdk`, `ads: viewed`, …) thay vì
giả vờ hoạt động. Và `adBreakDone()` luôn chạy — có chốt an toàn 4 giây nếu SDK không gọi.

---

## Cấu trúc

```
starter-kit/
├── game.html                  # bản mẫu chạy được, một tệp, 0 request ngoài
├── src/
│   ├── engine/rng.mjs         # mulberry32, tất định
│   ├── engine/race.mjs        # simulate() — lõi, hàm thuần
│   ├── bridge/types.mjs       # NormalizedEvent + giới hạn cứng
│   └── bridge/adapters.mjs    # TikTok + YouTube + sim
├── test/
│   ├── race.test.mjs          # 14 bất biến của lõi
│   └── bridge.test.mjs        # 13 bất biến của ranh giới tin cậy
└── docs/
    ├── 00-kien-truc.md        # vì sao tách, và chỗ nào cố ý trùng lặp
    └── 01-tich-hop.md         # nối vào cổng Game9K, và nối TikTok/YouTube thật
```

---

## Điều **không** có trong bản mẫu này

| Không có | Vì sao |
|---|---|
| Kết nối TikTok thật | Cần thư viện AGPL hoặc tự viết client — xem [`docs/01-tich-hop.md`](docs/01-tich-hop.md) |
| Kết nối YouTube thật | Cần OAuth + quota; adapter đã sẵn, host tự nối |
| Ghi điểm lên server | Bản mẫu **chưa** gọi Game9K. Khi nối, nó là **G2**, không phải G4 |
| Xác thực người chơi | Không có trong bản mẫu. Nối vào cổng thì phải theo luật VN |
| Vật lý, va chạm, nhiều màn | Bản mẫu là một đường đua phẳng. Đây là mẫu **kiến trúc**, không phải game thương mại |

> ⚠️ **Bản mẫu có quà tặng nhưng chưa có cơ chế quà → tiền.** Nếu một ngày nối quà TikTok thành
> giá trị quy đổi được, đó là **hoạt động kinh doanh có điều kiện** ở Việt Nam —
> [`docs/01-tich-hop.md`](docs/01-tich-hop.md) §4 nêu rõ.
