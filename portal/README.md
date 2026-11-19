# portal/ — Portal đóng góp mở + Playground

```bash
node portal/server.mjs        # → http://localhost:8890
```

Node ≥ 22.5 (`node:sqlite`). **Không `npm install`, không build.**

| Tài liệu | Nội dung |
|---|---|
| [`docs/portal/README.md`](../docs/portal/README.md) | Thiết kế: quyền, cổng, vòng làm việc, SDK, giới hạn |
| [`docs/08-adr/ADR-0019`](../docs/08-adr/ADR-0019-portal-khong-fork.md) | Vì sao **không fork** Plane/OpenProject/etc. |

## Cấu trúc

```
portal/
  server.mjs                  HTTP + routing; mọi quyết định quyền gọi can()
  lib/
    policy.mjs                QUYỀN — hàm thuần, test được từng nhánh
    handoff.mjs               tên nhánh, commit, PR body, lệnh gh
    github.mjs                adapter: mô phỏng mặc định, thật khi PORTAL_GITHUB=live
    gates.mjs                 bản sao cơ học §4 của framework
    store.mjs                 SQLite (node:sqlite)
    seed.mjs                  dữ liệu mẫu = trạng thái thật của repo
  public/
    index.html · app.css · app.js
    games/neon-drift.mjs          engine (không DOM ⇒ test được)
    games/neon-drift.render.mjs   canvas
  test/                       168 test
```

## Ba tệp phải đọc trước khi sửa

1. **`lib/policy.mjs`** — mọi luật chặn nằm ở đây. Không thêm `if (role === 'po')` ở chỗ khác; thêm vào `can()` và viết test.
2. **`lib/gates.mjs`** — sửa một chữ trong checklist là `scripts/check_portal_gates.py` fail. Đó là chủ ý: tài liệu là nguồn, không phải bản sao.
3. **`server.mjs`** — không có route merge. Đừng thêm.

## Kiểm

```bash
node --test "portal/test/*.test.mjs"      # 168 test
python3 scripts/check_portal_gates.py      # checklist ↔ tài liệu
node scripts/check_portal_ui.mjs           # 39 kiểm tra DOM (cần: npm i --no-save jsdom)
```

## Bật GitHub thật

```bash
GITHUB_TOKEN=... PORTAL_GITHUB=live node portal/server.mjs
```

Thiếu **một trong hai** ⇒ chạy mô phỏng. Một mình token **không** đủ. Token chỉ đọc từ env — portal không có ô nhập token, và không route nào nhận token từ request.
