# BATELECTRIC — Electrical Design & Simulation

Nền tảng web thiết kế, đấu nối và mô phỏng mạch điện (Vite + React + TypeScript).

- Hai không gian làm việc: **Sơ đồ 2D** và **Sơ đồ nguyên lý**, dùng chung một dữ liệu mạch.
- Thư viện **123 thiết bị** trong 12 nhóm (có nhóm Tải điện) (có tìm kiếm), đấu dây giữa các chân, 17 mạch mẫu thực hành.
- Mô phỏng mức logic: contactor, rơ-le, timer, biến áp, nguồn DC, rơ-le mất pha, rơ-le nhiệt, biến tần (tần số + chiều quay), PLC (chương trình văn bản, TON/TOF), khí nén (van, xi lanh), cảm biến PNP/NPN, công tắc áp suất, volt kế.
- Lưu dự án trong trình duyệt, xuất/nhập JSON, xuất PNG/PDF.

> Mô phỏng **không** tính dòng điện, công suất hay quá độ; những thiết bị chưa mô phỏng chỉ vẽ và nối dây.

Chi tiết: [`docs/DANH_SACH_CHUC_NANG.md`](docs/DANH_SACH_CHUC_NANG.md) (đã làm / chưa làm) và [`docs/HUONG_DAN_CAP_NHAT.md`](docs/HUONG_DAN_CAP_NHAT.md).

Cài vào màn hình chính iPhone: mở trang bằng Safari → Chia sẻ → *Thêm vào MH chính*. Hoạt động ngoại tuyến sau lần mở đầu tiên.

## Chạy thử
```bash
npm install
npm run dev      # http://localhost:5173
npm test         # test đơn vị
npm run build    # bản chạy thật trong dist/
```

## Đưa lên GitHub Pages
Đẩy lên nhánh `main`, vào *Settings → Pages → Source: GitHub Actions*. Workflow `.github/workflows/pages.yml` sẽ test, build và đăng tự động.

## Cấu trúc
`src/model` dữ liệu mạch trung tâm · `src/devices` định nghĩa thiết bị · `src/renderers` vẽ 2D / nguyên lý · `src/wiring` dây · `src/simulation` bộ máy mô phỏng, PLC, mạch mẫu · `src/storage` lưu/nhập dự án · `src/export` PNG/PDF.

## Gặp màn hình trắng?
Mở địa chỉ trang kèm `?reset=1` (ví dụ `https://tên.github.io/repo/?reset=1`). Nếu vẫn lỗi, chụp màn hình dòng chữ đỏ hiện ra và gửi để tìm nguyên nhân. Đảm bảo Settings → Pages → Source là **GitHub Actions** và thư mục `.github/workflows` đã được đẩy lên (thư mục bắt đầu bằng dấu chấm hay bị bỏ sót khi tải lên bằng web).

## Về thư mục site/
`site/` là bản đã build, được `npm run build` cập nhật. Giữ nó trong repo: khi GitHub Pages để ở chế độ "Deploy from a branch", trang gốc sẽ tự chuyển sang `./site/`. Địa chỉ chạy được sẽ là `https://tên.github.io/repo/site/` (tự chuyển từ gốc). Muốn địa chỉ gốc chạy trực tiếp không chuyển hướng thì chọn Source = GitHub Actions.
