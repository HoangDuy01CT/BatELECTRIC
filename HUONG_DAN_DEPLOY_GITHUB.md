# Hướng dẫn Deploy BATELECTRIC lên GitHub Pages

## Cách khuyên dùng: GitHub Actions (build tự động)
1. Giải nén ZIP này và upload toàn bộ nội dung bên trong lên repository GitHub (không upload cả thư mục bao ngoài).
2. Đảm bảo repository có thư mục `.github/workflows/pages.yml` và file `package.json`, `package-lock.json` ở thư mục gốc.
3. Push code lên nhánh `main` hoặc `master`. Workflow cũng có thể chạy thủ công tại tab **Actions** → **Deploy BATELECTRIC to GitHub Pages** → **Run workflow**.
4. Vào **Settings → Pages → Build and deployment → Source**, chọn **GitHub Actions**.
5. Mở tab **Actions**, chờ các bước Install dependencies, Run tests, Build website và Deploy to GitHub Pages đều màu xanh.
6. Mở URL GitHub Pages được hiển thị trong job deploy.

## Nếu Actions báo lỗi
- Mở tab Actions → chọn lượt chạy lỗi → mở bước màu đỏ và sao chép phần log lỗi.
- Không chọn `Deploy from a branch` khi muốn workflow này build mã nguồn React/Vite.
- Không xóa `package-lock.json` hoặc thư mục `.github/workflows`.

Workflow đã được cấu hình để chạy trên cả `main` và `master`, Node.js 22, chạy test và build `dist` rồi deploy thư mục build.
