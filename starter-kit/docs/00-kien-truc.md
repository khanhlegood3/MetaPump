# Kiến trúc Starter Kit — và hai chỗ cố ý trùng lặp

**Ngày:** 2026-11-22 · **Trạng thái:** bản mẫu, chưa nối vào cổng

---

## 1. Đường đi của một sự kiện

```
TikTok (không chính thức) ─┐
YouTube Live Chat (chính thức) ─┼→ adapter → normalizeEvent() → ingest()
sim (bấm trong game) ────────┘                                    │
                                                                  ↓
                                              boost[lane] (một con số)
                                                                  ↓
                                          simulate(seed, boost) → frames[]
                                                                  ↓
                                                     renderer phát lại frames
```

Ba ranh giới, theo thứ tự tin cậy **tăng dần**:

1. **Ranh giới nền tảng** (`adapters.mjs`) — dữ liệu thô, KHÔNG tin.
2. **Ranh giới chuẩn hoá** (`types.mjs:normalizeEvent`) — cắt, kẹp, loại. Đây là chỗ duy nhất
   dữ liệu ngoài đi vào.
3. **Lõi mô phỏng** (`race.mjs:simulate`) — hàm thuần, chỉ nhận `seed` và số.

> Không có đường nào khác vào lõi. Nếu có, ranh giới tin cậy đã hỏng.

---

## 2. 🔁 Trùng lặp có chủ ý #1: `game.html` chứa bản sao của lõi

`game.html` **không** `import` từ `src/engine/race.mjs`. Nó chứa một bản rút gọn của cùng thuật
toán.

Đây là **quyết định**, không phải lười:

| Lý do | Chi tiết |
|---|---|
| Chạy `file://` được | ES module từ `file://` bị CORS chặn. Bản mẫu phải mở được bằng cách kéo thả |
| Chèn vào OBS | Browser Source không có build step |
| 0 request ngoài | Yêu cầu của R2/nén và của in-app browser |

**Rủi ro:** hai bản có thể trôi khỏi nhau. Đó là rủi ro thật.

**Giảm thiểu:** `test/race.test.mjs` kiểm **lõi** `src/engine/race.mjs`. Và `game.html` phơi
`window.Game9K.simulate` để kiểm chạy được. Nhưng **không có test nào chứng minh hai bản giống
nhau** — đây là nợ kỹ thuật đã biết. **Q59.**

> Cách sửa đúng khi có build step: sinh `game.html` từ `src/` bằng một script, giống cách repo
> này sinh `llms.txt` từ `generate_llms_txt.py`. Khi đó nợ này biến mất.

---

## 3. 🔁 Trùng lặp có chủ ý #2: logic mô phỏng nằm ở cả `race.mjs` và `game.html`

Cùng lý do như §2, nhưng đáng tách ra vì đây là **logic**, không chỉ là dữ liệu:

- `race.mjs` là bản **có test** (14 bất biến).
- `game.html` là bản **chạy được trong trình duyệt**.

**Trước đây** hai bản khác nhau ở chỗ `game.html` cộng `boost[lane]` trực tiếp vào `step`,
còn `race.mjs` có `config.giftBoostPerCoin` mặc định `0` và không dùng. Đó là nợ thật, và nó
đã **được trả**: `boost` giờ là một phần **INPUT** của `simulate(config)` ở cả hai bản.

```js
simulate({ seed: "demo-1", boost: { 1: 0.15, 2: 0, 3: 0.4, 4: 0 } })
// raceId: "demo-1@0.15,0,0.4,0"
```

Vì sao đổi: `boost` là **trạng thái đến từ ngoài** (quà của người xem). Để nó ngoài `config`
nghĩa là `simulate("demo-1")` cho hai kết quả khác nhau tuỳ lúc gọi — phá đúng bất biến mà cả
kiến trúc dựa vào. Đưa vào `config` thì **cùng `(seed, boost)` ⇒ cùng cuộc đua**, và `raceId`
gộp cả hai nên người xem kiểm được *cuộc đua thật*, không chỉ seed.

Bậc thang vẫn ở **lớp chơi**, không ở lõi: `PLAY.coinToSpeed = 0.02`, `PLAY.maxBoostPerLane = 1.2`.
Lõi **không biết quà tồn tại** — nó chỉ biết có một con số cộng thêm.

Hai điều dễ sai, đã khoá bằng test:

1. `boost` cộng **sau** hệ số surge, không trước. Đổi thứ tự là đổi kết quả.
2. `raceIdFor` bỏ phần `@` khi mọi boost bằng 0 — nên `demo-1` và `demo-1@0,0,0,0` là **một**
   cuộc đua, không phải hai.

---

## 4. Vì sao `NormalizedEvent` không mang `raw` qua ranh giới

`normalizeEvent()` cố ý **bỏ** trường `raw`. Sự kiện gốc của TikTok/YouTube có thể chứa:
ảnh đại diện (URL), id người dùng của nền tảng, nội dung chat đầy đủ.

Repo này có luật cứng: **không commit PII, không lưu dữ liệu không cần**
([`NFR-S-07`](../../docs/06-nfr/nfr-spec.md) và `AGENTS.md`). Giữ `raw` trong bộ nhớ để gỡ lỗi là
được; đưa nó qua ranh giới là mở đường cho nó vào log hoặc vào DB.

---

## 5. Giới hạn cứng, và vì sao chúng nằm ở ranh giới

| Giới hạn | Giá trị | Chặn cái gì |
|---|---|---|
| `userMaxLen` | 40 | Tên 500 ký tự làm vỡ layout |
| `eventsPerSecond` | 40 | "Gift bomb" làm sập OBS browser source |
| `maxCoinsPerEvent` | 99 | Một quà khổng lồ phá cân bằng cuộc đua |
| `maxViewers` | 5000 | Tràn bộ nhớ |

Đặt ở `normalizeEvent`, **không** đặt ở adapter riêng lẻ — nếu không, thêm nền tảng thứ ba là
thêm một chỗ quên kiểm.

---

## 6. Điều chưa làm

| | Vì sao |
|---|---|
| ~~Không có test so sánh `game.html` ↔ `src/`~~ | **Đã xong (Q59):** `build.py --check` + 7 test parity. Cả hai đã reverse-test |
| Lõi chưa mô hình hoá quà tặng | Chỉ `game.html` có (§3) |
| Không có render khủng long thật | Là khối chữ nhật. Đây là mẫu kiến trúc, không phải mỹ thuật |
| Không có âm thanh | Cố ý — autoplay bị chặn, và Web Audio trong TikTok WebView cần kiểm riêng |
| Không có chống gian lận phía client | Không thể: client luôn bị kiểm soát. Kết quả nên tính lại ở server từ seed |
