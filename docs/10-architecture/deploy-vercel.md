# Deploy — prototype lên Vercel

> Trả lời: **link `vercel.com/lexuankhanh1612-8971/metapump` đang trả 404**, và làm sao để nó có nội dung.

---

## 1. Hiện trạng (đã kiểm 2026-11-18)

| Kiểm tra | Kết quả |
|---|---|
| `https://metapump.vercel.app` | **404 NOT_FOUND** |
| `https://vercel.com/lexuankhanh1612-8971/metapump` | Yêu cầu đăng nhập (dashboard, không phải URL công khai) |
| Repo có `vercel.json`? | **Không** (đã thêm trong lần này) |
| Repo có `package.json`? | **Không** — đây là repo tài liệu, không phải app Next.js |
| Vercel check trên PR #1 | `Deployment was blocked` (không phải build fail) |

**Nguyên nhân 404:** repo **không có app nào để deploy**. Vercel cố build một project không tồn tại
(`package.json` không có, build command không có) ⇒ "blocked". Không phải lỗi cấu hình sai — là **thiếu target**.

## 2. Cách sửa (đã làm)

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

## 3. Việc bạn cần làm trên Vercel (không làm được từ repo)

Vercel project settings là **thao tác trên dashboard**, không phải file trong repo. Cụ thể:

1. Mở project `metapump` → **Settings → Build & Development Settings**
2. **Framework Preset** = `Other`
3. **Root Directory** = `.` (giữ nguyên, để Vercel đọc `vercel.json`)
4. **Build Command** = *(trống / override off)*
5. **Output Directory** = `prototype` *(hoặc để trống, `vercel.json` đã ghi)*
6. **Settings → General → Node.js Version** = 22.x *(không bắt buộc vì không build)*
7. **Redeploy** (Deployments → ⋯ → Redeploy, **bỏ** "Use existing Build Cache")

Nếu project đang **bị block do plan/quyền** (như thông báo `Deployment was blocked` trỏ tới
troubleshoot-project-collaboration), cần:
- Kiểm tra **team/account** có quyền deploy repo này không (repo là **private**),
- Hoặc **Vercel GitHub App** chưa được cấp quyền vào repo `MetaPump` → Settings → Git → cấp lại.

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
