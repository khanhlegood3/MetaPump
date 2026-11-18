# Deploy — prototype lên Vercel

> Trả lời: **link `vercel.com/lexuankhanh1612-8971/metapump` đang trả 404**, và làm sao để nó có nội dung.

---

## 1. Hiện trạng (cập nhật sau khi sửa — 2026-11-18)

### Nguyên nhân gốc của 404: commit author không gắn tài khoản GitHub

Đây là phát hiện quan trọng nhất, và **không phải lỗi cấu hình Vercel**:

```
Vercel | failure | GitHub couldn't verify an account for the commit.
```

Commit được tạo với author `MetaPump Agent <agent@metapump.local>` — email không thuộc tài khoản
GitHub nào. Vercel từ chối deploy vì không xác định được ai chịu trách nhiệm cho commit đó.

**Sửa:** đặt `git config user.name` / `user.email` trùng tài khoản GitHub thật (`lexuankhanh1612`),
rồi amend commit và force-push. Sau đó **Vercel deploy thành công** và check trên PR chuyển sang `pass`.

> **Bài học:** nếu Vercel báo `Deployment was blocked`, đọc **description của status check** trước khi
> sửa `vercel.json`. Hai nguyên nhân khác nhau hoàn toàn:
> - `GitHub couldn't verify an account for the commit` → sửa **commit author**
> - lỗi build/plan → sửa **cấu hình**

### Trạng thái sau khi sửa

| Kiểm tra | Kết quả |
|---|---|
| Check `Vercel` trên PR | ✅ **pass** (deployment tạo được) |
| Preview URL | ⚠️ **bị Vercel Authentication chặn** — cần tắt Deployment Protection (xem §3) |
| `https://metapump.vercel.app` | **404** — production chưa được promote / domain chưa gán |

### Hiện trạng ban đầu (trước khi sửa)

| Kiểm tra | Kết quả |
|---|---|
| `https://metapump.vercel.app` | **404 NOT_FOUND** |
| `https://vercel.com/lexuankhanh1612-8971/metapump` | Yêu cầu đăng nhập (dashboard, không phải URL công khai) |
| Repo có `vercel.json`? | **Không** (đã thêm trong lần này) |
| Repo có `package.json`? | **Không** — đây là repo tài liệu, không phải app Next.js |
| Vercel check trên PR #1 | `Deployment was blocked` (không phải build fail) |

**Nguyên nhân 404:** repo **không có app nào để deploy**. Vercel cố build một project không tồn tại
(`package.json` không có, build command không có) ⇒ "blocked". Không phải lỗi cấu hình sai — là **thiếu target**.

## 2. Cấu hình output (đã làm)

Thêm [`vercel.json`](../../vercel.json) ở root, trỏ Vercel deploy **thư mục `prototype/`** như static site:

```json
{
  "framework": null,
  "buildCommand": null,
  "outputDirectory": "prototype",
  "cleanUrls": true,
  "headers": [ ... CSP, X-Frame-Options, nosniff ... ]
}
```

Vì sao chọn cách này:

| Phương án | Đánh giá |
|---|---|
| **Static `prototype/`** | ✅ Chọn. Không build step, không dependency, không thể fail vì npm |
| Dựng Next.js thật | ❌ Chưa có app; sẽ là repo thứ hai. Sprint S1 mới bắt đầu |
| Bỏ Vercel, dùng GitHub Pages | ✅ Được, nhưng Vercel đã nối sẵn với repo |

**Security headers đã đặt:** CSP chặn mọi request ra ngoài (`default-src 'self'`). Điều này **khớp** với
yêu cầu Poki-parity trong [screen-specs](../02-ux/screen-specs.md) và được kiểm bởi
[`scripts/check_prototype.mjs`](../../scripts/check_prototype.mjs) (0 external ref).

## 3. Việc bạn cần làm trên Vercel dashboard

Vercel project settings là **thao tác trên dashboard**, không phải file trong repo.

### 3a. Bắt buộc — tắt Deployment Protection để xem được preview

Hiện preview URL trả về trang **"Protected Deployment"** (Vercel Authentication). Nghĩa là deploy
**đã thành công**, chỉ bị chặn xem.

1. Mở project → **Settings → Deployment Protection**
2. **Vercel Authentication** → chọn **Disabled** (hoặc "Standard Protection" chỉ cho Production)
3. **Save** → **Redeploy**

> ⚠️ Chỉ làm điều này cho **prototype tĩnh** (không có dữ liệu, không có secret).
> Khi S1 dựng app thật có API, **bật lại** — nếu không preview sẽ lộ môi trường staging cho Internet.

### 3b. Nên kiểm — output directory

1. **Settings → Build & Development Settings**
2. **Framework Preset** = `Other`
3. **Root Directory** = `.` (để Vercel đọc `vercel.json`)
4. **Build Command** = *(trống / override off)*
5. **Output Directory** = `prototype` *(hoặc để trống — `vercel.json` đã ghi)*

### 3c. Production domain

`metapump.vercel.app` trả 404 vì chưa có deployment nào được promote lên production, hoặc domain
chưa gán vào project. Sau khi merge PR này vào `main`, Vercel sẽ tạo production deployment tự động.
Nếu vẫn 404: **Settings → Domains** → kiểm tra `metapump.vercel.app` đang trỏ đúng project.

### 3d. `.vercelignore`

Đã thêm [`.vercelignore`](../../.vercelignore) để **chỉ upload `prototype/`**, không upload
`docs/` (8.200 dòng markdown), `sim/`, `scripts/`. Giảm thời gian upload và tránh deploy tài liệu
nội bộ ra ngoài.

## 4. Kiểm chứng sau khi deploy

```bash
# phải trả 200 và có nội dung prototype
curl -sI https://<deployment>.vercel.app | head -3
curl -s  https://<deployment>.vercel.app | grep -c "MetaPump"

# phải KHÔNG có request ra ngoài (CSP + self-contained)
curl -s https://<deployment>.vercel.app | grep -E '(src|href)="https?://' && echo "❌ có external ref" || echo "✅ self-contained"
```

## 5. Ghi chú cho gate P02

Deploy prototype **không** phải điều kiện pass [P02](../gates/P02-signoff.md).
Gate P02 yêu cầu **usability test với 5 người thật** — việc deploy chỉ làm cho bước đó dễ hơn
(người test mở link thay vì chạy `python3 -m http.server`).

Nhưng nếu **không có link chạy được**, usability test sẽ không ai làm ⇒ P02 trượt.
Đó là lý do file này tồn tại.

## 6. Khi nào thay bằng app thật

Sprint S1 dựng Next.js app thật (`apps/web`). Lúc đó:

- `vercel.json` đổi `outputDirectory` → bỏ, thay bằng framework `nextjs`
- Root Directory → `apps/web`
- Giữ nguyên security headers (đã đúng)
- `prototype/` vẫn giữ làm **tài liệu tham chiếu P02** — không xoá, vì nó là bằng chứng của gate
