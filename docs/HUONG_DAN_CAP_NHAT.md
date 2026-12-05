# Hướng dẫn cập nhật phiên bản

## Phát hành bản mới
1. Sửa mã nguồn, chạy `npm test`.
2. Tăng `version` trong `package.json` (ví dụ 0.2.0 → 0.3.0).
3. `npm run build`. Mỗi lần build, `dist/sw.js` được sinh lại với mã phiên bản mới (gồm cả ngày giờ build), nên máy khách tự tải bản mới.
4. Đẩy lên nhánh `main`: GitHub Actions (`.github/workflows/pages.yml`) tự test, build và đăng GitHub Pages.

## Người dùng nhận bản mới thế nào
Khi mở lại ứng dụng có mạng, trình duyệt tải ngầm bản mới và báo "Đã có phiên bản mới". Đóng hẳn rồi mở lại ứng dụng (iPhone: vuốt tắt ứng dụng trên màn hình chính) để dùng bản mới. Bản vẽ đã lưu không bị ảnh hưởng. Phiên bản hiện tại hiển thị ở cuối thư viện thiết bị.

## Thêm thiết bị mới
- Thiết bị đơn giản: thêm một dòng `add({...})` trong `src/devices/definitions/catalog.ts` (mã, tên, nhóm, chân, thông số, mô tả).
- Thiết bị có hình vẽ riêng: tạo bằng `defineDevice` trong một tệp `definitions/` rồi đưa vào `src/devices/index.ts`.
- Muốn thiết bị dẫn điện trong mô phỏng: thêm vào `SIMULATED` và xử lý trong `src/simulation/engine.ts` (`internalLinks`, `evaluate`), rồi viết test trong `tests/`.
- Không đổi `type` của thiết bị đã có để dự án người dùng đã lưu vẫn mở được.

## Tương thích dữ liệu
Dự án lưu dạng `{format:'batelectric-project', version:1, project}`. Mọi thay đổi cấu trúc dữ liệu phải có bước chuyển đổi trong `src/storage/projects.ts` (`validateProject`) cho dữ liệu cũ.

## Kiểm tra trước khi phát hành
`npm test` (kiểm tra thư viện, chân, dây, mô phỏng, lưu/mở) → `npm run build` → mở `dist` bằng `npm run preview` và thử trên điện thoại + laptop → thử ngoại tuyến.

## Thêm tải có dòng điện (0.10.0)
Tải mới muốn hiện dòng: thêm một `case` trong `gatherLoads` (`src/simulation/engine.ts`) trả về `LoadSpec` (chân vào/ra, dòng, P, cosφ). Bộ biến đổi (biến áp, nguồn...) khai báo trong `converters`. Việc lần dòng, đo đạc và bảo vệ nằm ở `src/simulation/current.ts`; nếu chưa tính được dòng, thiết bị phải rơi vào danh sách `unknown` để hiện "chưa mô phỏng". Mạch mẫu mới: thêm vào `TEMPLATES` (`templates.ts`), cập nhật số lượng trong test và viết test hành vi.

## Thêm hãng / mẫu (0.11.0)
Thêm một mục vào `VFD_MODELS` hoặc `PLC_MODELS` trong `src/devices/models.ts` (tên, nhãn chân, nhãn thông số, thông số mặc định; PLC thêm địa chỉ vào `PLC_ADDR`). Chỉ dùng mã chân và khoá thông số có sẵn của thiết bị (test `v110.test.ts` kiểm tra). Không đổi mã chân gốc để dự án đã lưu vẫn đúng.
