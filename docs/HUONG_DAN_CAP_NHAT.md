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

## Thêm mã chức năng INVT (0.12.0)
Thêm một mục vào `INVT_PARAMS` (`src/devices/invt.ts`): mã, tên, mặc định, giới hạn, ý nghĩa giá trị, giá trị chưa mô phỏng. Muốn mã ảnh hưởng mô phỏng, đọc nó bằng `invtVal(d, 'Pxx.xx')` trong `vfdCfg` / `vfdState` (`engine.ts`). Bàn phím (`keypad.ts`, `VfdKeypad.tsx`) tự hiện mã mới. Làm bàn phím cho hãng khác: tạo bảng mã riêng tương tự và tham số `model` tương ứng.

## Thêm biến thể số cực (0.13.0)
Khai báo thiết bị mới trong `src/devices/definitions/protect2.ts`, rồi thêm một dòng vào `KIND_OF` (`src/devices/variants.ts`) trỏ về loại gốc (`mcb`, `fuse`, `rcd`, `isolator`). Mô phỏng dùng `kindOf()` nên chạy ngay; cặp chân 1-2, 3-4, 5-6, 7-8 tự nối khi đóng.

## Màn hình trắng trên GitHub Pages (0.13.1)
Nguyên nhân thường gặp nhất: GitHub Pages đang phục vụ **mã nguồn** (có `src/main.tsx`) thay vì **bản đã build**. Trình duyệt không chạy được tệp `.tsx` nên chỉ thấy trang trắng. Hai cách đúng:
1. **GitHub Actions (khuyên dùng):** đẩy toàn bộ gói mã nguồn lên nhánh `main` (nhớ cả thư mục ẩn `.github/workflows`), vào *Settings → Pages → Build and deployment → Source: GitHub Actions*, rồi vào tab *Actions* kiểm tra workflow chạy xanh.
2. **Tải bản build lên:** giải nén `BATELECTRIC-site.zip` và đẩy **nội dung** (có `index.html` ở thư mục gốc) lên repo; *Source: Deploy from a branch → main → / (root)*.
Từ 0.13.1, nếu ứng dụng không khởi động được, trang tự hiện thông báo kèm nội dung lỗi thay vì để trắng.

## Vẽ lại hình thiết bị (0.14.0)
Thêm hàm vẽ vào `REDRAW` trong `src/devices/protectArt.ts` (khoá là `type`). Hàm nhận định nghĩa thiết bị, trả về mảng hình thay hoàn toàn hình 2D; dùng `terms(d)` để vẽ cực đồng đúng vị trí chân. Dùng `show: 'on' | 'off'` cho phần đổi theo trạng thái.

## Thêm thiết bị kiểu băng tải (0.15.0)
Băng tải là thiết bị riêng `conveyor` (`conveyorDev` trong `src/devices/definitions/loads.ts`) nhưng dùng mô phỏng của motor 3 pha qua `KIND_OF` trong `src/devices/variants.ts`. Muốn thêm biến thể khác, khai báo hình rồi thêm một dòng vào `KIND_OF`. Hoạt ảnh dùng `slide` hoặc `cls` (ví dụ `belt-run`); lớp `.dev.is-active` bật chạy, `.dir-rev` đảo chiều (xem `src/styles.css`).

## Thêm mã chức năng INVT (0.16.0)
Khai báo trong `INVT_PARAMS` (`src/devices/invt.ts`): dùng `st(...)` cho mã chỉ lưu, hoặc đối tượng đầy đủ cho mã mô phỏng thật rồi đọc bằng `invtVal(d, 'Pxx.yy')` trong `src/simulation/engine.ts` (`vfdCfg`, `vfdState`, `vfdTarget`, `vfdRamp`). Mã `ro: true` là mã chỉ đọc, tính ở `invtLive`. Bảng và bàn phím tự lấy mã mới, không cần sửa giao diện.

## Cập nhật bảng mã INVT từ tài liệu (0.17.0)
Dữ liệu mã nằm ở `src/devices/invtManual.ts` (tự sinh từ PDF). Mã nào mô phỏng thật khai báo trong bảng `REAL` của `src/devices/invt.ts`; mã không có trong `REAL` chỉ lưu giá trị. Thêm mô phỏng cho một mã: thêm vào `REAL`, đọc bằng `invtVal(d, 'Pxx.yy')` trong `src/simulation/engine.ts`.

## Vẽ lại hình thiết bị (0.18.0)
Hình 2D thay thế nằm ở `src/devices/protectArt.ts` (bảo vệ) và `src/devices/controlArt.ts` (điều khiển), gộp trong `src/devices/index.ts`. Mỗi hàm nhận `DeviceDef`, dùng `terms(d)` để vẽ cực đồng đúng vị trí chân. Phần đổi theo trạng thái dùng `show: 'on' | 'off'` hoặc `on: {...}`; đèn theo bit dùng `btn` (xem PLC).

## Động cơ bước, servo, DC (0.19.0)
Logic nằm trong `src/simulation/engine.ts`: `evalStepper`, `evalServo`, `stepDrvState`, `servoDrvState`, `findDriver` (tìm driver theo nút điện chung), `motorOfDriver` (trạng thái driver lấy từ động cơ nối với nó) và `evalMotorDc`. Thiết bị khai báo trong `src/devices/definitions/catalog.ts`. Thêm chế độ mới (vị trí, mô-men) thì mở rộng `evalServo`.

## Bố cục chân contactor (0.22.0)
Vị trí chân 2D của họ contactor không còn do danh mục sinh ra mà do `contactorLayout(type)` trong `src/devices/contactorLayout.ts`. Thêm loại contactor mới: khai báo chân trong catalog.ts, thêm kind vào `variants.ts`, rồi thêm một nhánh `case` trong hàm `std()` của contactorLayout.ts.
