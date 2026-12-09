# Nhật ký thay đổi

## 0.26.0 - Vẽ lại rơ le trung gian và rơ le thời gian
- **3 rơ le mới:** rơ le đế 8 chân (2 tiếp điểm đổi: cuộn 2-7, chung 1/8, thường mở 3/6, thường đóng 4/5), rơ le đế 11 chân (3 tiếp điểm đổi: cuộn 2-10, chung 1/6/11, thường mở 3/7/9, thường đóng 4/5/8), rơ le mỏng có đèn LED và cần test (1 tiếp điểm đổi). Tổng 176 thiết bị.
- **Vẽ lại 12 loại** (rơ le 2CO, rơ le nhỏ 1CO, đế 8, đế 11, mỏng LED, rơ le mức, timer, timer đa chức năng, timer núm xoay ON/OFF, timer số ON/OFF), mỗi loại một kiểu dáng và màu riêng, không dùng logo hay tên hãng. Có lớp bóng, hốc đầu cực, ốc vít, kính phản sáng, nhãn thông số. Vòng cực: xanh dương cuộn dây, cam chung, xanh lá thường mở, vàng thường đóng.
- **Hình trạng thái khi chạy:** cuộn dây viền cam khi hút; lưỡi tiếp điểm đổi từ thường đóng sang thường mở; LED sáng; cần test gạt xuống. Timer: đèn PWR sáng khi có điện cuộn và nhấp nháy khi đang đếm, đèn OUT sáng khi tiếp điểm đã đổi; timer số đếm ngược thời gian còn lại; timer núm xoay có kim chỉ đúng thời gian đặt và công tắc chọn thang (1 s, 10 s, 60 s, 10 phút) tự nhảy theo thời gian đặt.
- Hệ thống vẽ thêm: điều kiện theo thông số bằng số, xoay hình theo thông số, cờ trạng thái phụ (`status.flags`).
- Mã chân cũ và mô phỏng giữ nguyên. Vị trí chân 2D của các loại này đổi nên dây kéo tay có thể cần chỉnh lại.
- Giới hạn: sơ đồ chân đế 11 chân đã đối chiếu tài liệu, còn đế 8 chân dùng cách đánh số thông dụng chưa xác nhận được bằng tài liệu hãng nên hãy đối chiếu nhãn in trên rơ le thật; cần test chỉ để nhìn, chưa bấm ép hút; núm xoay và công tắc thang chưa vặn được trên hình (đổi thời gian ở bảng thuộc tính); rơ le mức vẫn chỉ vẽ và nối dây; thang chỉ để hiển thị, mô phỏng vẫn dùng đúng thời gian đặt.

## 0.25.0 - Biến tần mọi hãng đều cập nhật trạng thái
- **Mặt riêng cho 7 hãng/mẫu** (Mitsubishi FR-D700, Delta VFD-EL, Schneider ATV320, Siemens SINAMICS V20, ABB ACS355, LS iG5A, INVT GD20): đổi "Hãng / mẫu" là đổi mặt ngay (màu thân, màn hình đỏ hoặc xanh lá, kiểu phím). Gợi dáng bàn phím thật, không dùng logo.
- **Trạng thái khi chạy cho mọi mẫu:** màn hình hiện tần số đặt khi dừng và tần số ra khi chạy (thấy cả lúc tăng/giảm tốc); đèn RUN, đèn FWD khi chạy thuận, đèn REV khi chạy nghịch; báo lỗi thì màn hình hiện Err, đèn FAULT đỏ sáng; quạt quay nhanh hay chậm theo tần số và dừng khi lỗi.
- Sửa mẫu chung: đèn đỏ trước đây sáng khi chạy, nay chỉ sáng khi lỗi; có chữ Err khi lỗi.
- Hệ thống vẽ có thêm điều kiện theo thông số (`when`) và trạng thái thuận/nghịch (`show: fwd/rev`).
- Giới hạn: phím trên mặt 2D chỉ để nhìn, chưa bấm được; mẫu INVT mặc định chạy bằng bàn phím (P00.01 = 0) nên vẫn phải nhấn RUN trong bảng thuộc tính hoặc đặt P00.01 = 1 để chạy bằng đầu cuối. Bộ khởi động mềm, servo và bước chưa có mặt riêng theo hãng.

## 0.24.0 - Contactor có khối, có chiều sâu
- Thân có lớp bóng, gờ sáng phía trên và gờ tối phía dưới, bóng đổ rõ hơn.
- Mỗi chân chính và cuộn dây nằm trong một hốc lõm; đầu cực có ốc vít xẻ rãnh.
- Cửa sổ tiếp điểm có kính phản sáng, đầu tiếp điểm bạc; khi hút, viền cửa sổ sáng xanh lá.
- Bảng thông số trắng ghi tên loại, cấu hình cực và điện áp cuộn dây (theo thông số của thiết bị).
- Chỉ đổi hình; mã chân, vị trí chân và mô phỏng giữ nguyên. 267 test đạt.

## 0.23.0 - Mỗi loại contactor một kiểu dáng và màu riêng
- Bỏ khuôn chung: 10 loại contactor có bộ kiểu riêng (dáng thân bo tròn / bậc vai / cắt góc, màu thân, màu nắp đầu cực, dải màu, cửa sổ tiếp điểm, ốc bắt, khe thoát nhiệt hoặc gân).
- contactor 1NO+1NC: xám than, nắp xám, cửa sổ khói, dải vàng; 1NO: trắng, nắp xanh dương; 1NC: xám nhạt, cắt góc, dải đỏ; AUX 2NO2NC: xám sáng, khối phụ than đậm; 4 tiếp điểm phụ: kem xanh lá; AUX 53/61: trắng ngà, nắp cam; AUX 4 tiếp điểm: xanh navy; 4P: xám trung, dải vàng, ốc; vỏ đen AC; module DIN trắng, cần cam.
- Màu nắp chọn nhạt để nhãn chân vẫn dễ đọc. Chỉ đổi hình; mã chân, vị trí chân và mô phỏng giữ nguyên. Kiểu là gợi dáng thật, không dùng logo hay tên hãng.

## 0.22.1 - Làm gọn lại hình contactor
- Thân contactor cao hơn (240) để các hàng chân không dính nhau; nhãn chân không còn đè lên viền khối giữa hay chữ CONTACTOR.
- Chân tiếp điểm phụ nằm đúng mép thân, nhãn NO/NC ra hẳn ngoài; bốn chân bên phải cách đều.
- Cửa sổ tiếp điểm đổi từ xanh chói sang xám xanh dịu; tiếp điểm hở màu xám, khi hút chuyển cam. Đèn ON không chạm chân.
- Mã chân và ký hiệu nguyên lý giữ nguyên; chỉ đổi vị trí và hình. 267 test đạt.

## 0.22.0 - Vẽ lại contactor sáng và đặt chân theo thực tế
- **Hình mới kiểu sáng** cho cả 10 loại contactor (thân trắng xám, cửa sổ xanh thấy ba cặp tiếp điểm chính hở khi nhả và nối vàng khi hút, đèn ON). Bỏ kiểu thân đen tối cũ; loại vỏ đen vẫn giữ thân đen và chữ "AC Contactor" như ảnh SimuBus.
- **Chân đặt như thực tế:** hàng cuộn dây A1, A2 trên cùng; hàng 1/L1 3/L2 5/L3 ngay dưới; đầu ra 2/T1 4/T2 6/T3 phía dưới thẳng cột; A2 thứ hai phía dưới; tiếp điểm phụ ở cột bên phải (13NO/14NO, 21NC/22NC) hoặc thành khối hai hàng giữa thân (53NO 61NC 71NC 83NO phía trên, 54NO 62NC 72NC 84NO phía dưới); loại vỏ đen có cột NO NC NO NC hai bên; contactor module chỉ có A1, 1, 3 / 2, 4, A2.
- **Vòng cực có màu như thật:** cam cho cực chính và cuộn dây, xanh lá cho NO, vàng cho NC.
- Mã chân và ký hiệu nguyên lý giữ nguyên nên dự án và mạch mẫu đã lưu mở bình thường (vị trí chân đổi nên dây tự nối lại theo vị trí mới).
- Giới hạn: bốn bài kiểm tra "chân nằm trên mép hộp" được miễn cho họ contactor (đã thay bằng kiểm tra riêng); khối tiếp điểm giữa thân chưa vẽ chi tiết từng tiếp điểm; hình chưa giống hệt ảnh.

## 0.21.1 - Chân contactor theo ảnh SimuBus
- Đối chiếu 8 loại contactor trong ảnh: tất cả có **A1, A2 phía trên và A2 phía dưới**. Thêm chân **A2T** (đầu A2 phía trên, hiện nhãn "A2") thông nội bộ với A2: nối cuộn dây vào đầu nào cũng hút.
- Nhãn chân đúng như ảnh: 1/L1, 3/L2, 5/L3, 2/T1, 4/T2, 6/T3, 13NO, 14NO, 21NC, 22NC...
- **Thêm 2 loại** (173 thiết bị): "Contactor 3P + 4 tiếp điểm phụ NO NC NC NO" (13NO 21NC 31NC 43NO / 14NO 22NC 32NC 44NO) và "Contactor 3P + khối phụ 53NO 61NC" (kèm 13NO-14NO).
- **Sửa loại có khối phụ 4 tiếp điểm** (53NO 61NC 71NC 83NO / 54NO 62NC 72NC 84NO): bổ sung 13NO-14NO còn thiếu.
- **Contactor vỏ đen**: cột trái NO NC NO NC, cột phải NO NC NO NC, A2 chuyển lên trên theo ảnh (mã chân giữ nguyên nên dự án đã lưu mở bình thường).
- Contactor 4P có thêm chân 7/L4, 8/T4 hiện nhãn đúng.
- Giới hạn: contactor loại "khối phụ ở giữa thân" vẫn đặt chân tiếp điểm phụ ở hai bên (chưa đặt vào giữa thân như ảnh thật); hình chưa giống hệt ảnh.

## 0.21.0 - Thêm contactor, vẽ trạng thái hoạt động cho nhiều thiết bị
- **Contactor thêm 2 loại có đủ chân:** 3P + khối phụ 4 tiếp điểm kiểu 53/54, 61/62, 71/72, 83/84 và 3P vỏ đen + 4 tiếp điểm phụ 13/14, 21/22, 33/34, 41/42 (171 thiết bị). Mô phỏng tự nhận NO (x3-x4) và NC (x1-x2) theo chân có trên thiết bị.
- **Hình riêng, đổi theo trạng thái** cho: mọi biến thể contactor (3 tiếp điểm chính hở/nối, nút test lún xuống, đèn ON), rơ le 1 tiếp điểm đổi (cần gạt NC sang NO, đèn), rơ le mức nước, bộ điều khiển bước và servo (đèn PWR sáng khi có điện, đèn ALM đỏ khi báo lỗi, màn hình hiện tốc độ), công tắc chọn (tay gạt nghiêng trái/phải), nút dừng khẩn cấp (nấm nổi/lún xuống, báo ĐÃ NHẤN), công tắc áp suất (kim lên cao khi đủ áp, đèn xanh), biến áp và chỉnh lưu (đèn báo có điện ra).
- Động cơ bước và servo cũng đặt cờ báo lỗi khi sai dây, để thiết bị đỏ lên khi lỗi.
- Giới hạn: công tắc xoay 3 vị trí, Cam switch, ổ cắm chưa mô phỏng nên chưa đổi hình; linh kiện điện tử, khí nén phụ trợ (lọc, điều áp, tiết lưu...) không có trạng thái; hình contactor chưa giống hệt ảnh SimuBus.

## 0.20.0 - Bổ sung thiết bị điều khiển theo nhóm SimuBus
- **11 thiết bị mới** (169 thiết bị): Contactor 3P + 1NO, Contactor 3P + 1NC, Contactor 3P + khối phụ 2NO 2NC, Contactor 4P, Contactor module 2P, Rơ le trung gian 1 tiếp điểm đổi (COM/NO/NC, chọn cuộn AC hoặc DC), Rơ le thời gian núm xoay ON-delay và OFF-delay, Rơ le thời gian màn hình số ON-delay và OFF-delay, Rơ le điều khiển mức nước.
- **Mô phỏng thật:** contactor, rơ le và rơ le thời gian mới dùng chung bộ mô phỏng với thiết bị gốc (tiếp điểm chính, NO/NC phụ, COM/NO/NC, đếm thời gian). Contactor nay tính tiếp điểm theo chân thật sự có trên từng loại.
- Rơ le thời gian số có màn hình LED hiện thời gian đặt.
- Giới hạn: hình các contactor, rơ le trung gian và rơ le mức nước là kiểu vẽ chung chưa giống ảnh thật; rơ le mức nước chỉ vẽ và nối dây (chưa có mô hình nước dẫn điện giữa điện cực); chưa có rơ le thời gian kép (Twin timer), contactor có thân đen kiểu "AC Contactor", van điện từ nhiều kiểu thân.

## 0.19.3 - GitHub Pages không còn hiện lỗi khi phục vụ mã nguồn
- Nguyên nhân màn hình trắng trên điện thoại: GitHub Pages đang để ở "Deploy from a branch" nên phục vụ thẳng `index.html` mã nguồn (tải `/src/main.tsx`), không phải bản build.
- Gói mã nguồn nay có sẵn thư mục **site/** (bản đã build). Nếu trang gốc bị phục vụ dạng mã nguồn, nó **tự chuyển sang ./site/** và chạy bình thường, không cần đổi cài đặt Pages. Nếu dùng GitHub Actions thì vẫn chạy như cũ.
- `npm run build` tự cập nhật thư mục site/ (scripts/sync-site.mjs). Sau khi sửa code, build rồi commit cả site/.
- Đã thử: phục vụ nguyên cây mã nguồn (không build) bằng máy chủ tĩnh, mở trên giả lập iPhone: tự chuyển sang site/ và hiện giao diện.

## 0.19.2 - Chống màn hình trắng trên điện thoại
- Thêm **khung bắt lỗi**: nếu giao diện gặp lỗi lúc vẽ, thay vì màn hình trắng sẽ hiện nội dung lỗi cùng hai nút "Mở lại, bỏ dự án gần nhất" và "Xoá toàn bộ dữ liệu rồi mở lại".
- Mở dự án gần nhất khi vào trang được bọc để dự án hỏng không làm sập cả trang.
- Thêm **?reset=1**: mở địa chỉ trang kèm `?reset=1` để gỡ service worker, xoá bộ nhớ đệm và dự án gần nhất rồi tải bản mới (không xoá các dự án đã lưu).
- Màn hình lỗi khởi động ghi thêm thông báo lỗi của giao diện.
- Giới hạn: tôi chưa tái hiện được lỗi màn hình trắng bạn gặp (đã thử cập nhật bản mới trên giả lập iPhone, mở 24 mạch mẫu ở dạng dự án đã lưu, kể cả thiếu thông số: đều chạy bình thường), nên bản này là biện pháp chẩn đoán và khôi phục chứ chưa chắc là sửa đúng nguyên nhân.

## 0.19.1 - Băng tải dài hơn
- Băng tải (nhóm Tải điện) dài từ 300 lên 480 đơn vị; thùng hàng đi quãng đường dài hơn (220 thay vì 100), chạy chậm lại cho dễ nhìn. Chân, thông số, mô phỏng không đổi; hai mạch mẫu băng tải vẫn không bị chồng thiết bị.

## 0.19.0 - Động cơ DC chỉnh tốc độ, servo và động cơ bước
- **DC:** tốc độ tỉ lệ điện áp phần ứng (ví dụ nguồn 12 V cho động cơ 24 V quay 50 %); quá 110 % định mức thì dừng, dưới 15 % không quay.
- **Thiết bị mới:** Bộ điều khiển bước và Bộ điều khiển servo (158 thiết bị).
- **Động cơ bước:** tốc độ theo tần số xung, vi bước và góc bước; DIR đảo chiều, ENA ngắt dòng, giữ vị trí khi chưa có xung, báo mất bước khi quá tốc độ, báo lỗi khi sai cặp cuộn dây hoặc thiếu dây.
- **Servo:** chế độ tốc độ nội, SON/CCW/CW, kiểm tra U-V-W và encoder, giới hạn theo tốc độ định mức.
- **Mạch mẫu mới:** bước + driver, servo + driver (24 mạch).
- Giới hạn: không điều khiển vị trí, không quán tính/mô-men; servo chỉ chế độ tốc độ; hình driver là kiểu mặc định.

## 0.18.0 - Vẽ lại thiết bị điều khiển và sửa giao diện điện thoại xoay ngang
- **Hình 2D mới** (chân, thông số, ký hiệu nguyên lý giữ nguyên): contactor 3P (nút test cam nhấn xuống, đèn ON, khối tiếp điểm phụ NC/NO), rơ-le trung gian (vỏ trong, cuộn đồng, cần tiếp điểm đổi sang NO khi hút), timer ON-delay và đa chức năng (2 núm RANGE/TIME, đèn Ur/REL), SSR, rơ-le an toàn (vỏ vàng, đèn POWER/K1/K2), rơ-le xung, PLC và module DI/DO, AI/AO.
- **PLC:** đèn I0-I3 và Q0-Q3 sáng theo trạng thái thật khi mô phỏng (PLC chính; module DI/DO, AI/AO chỉ vẽ).
- **Giao diện điện thoại:** thanh trên gọn lại khi xoay ngang, nút Tạm dừng không còn bị bóp hẹp, bảng mô phỏng mở sẵn dạng thu gọn trên màn hình thấp (iPhone SE, xoay ngang) để chừa chỗ cho mạch. Đã kiểm tra bằng giả lập iPhone 14 Pro Max, iPhone SE, Pixel 7, iPad Mini: không có tràn ngang, không lỗi script.
- Giới hạn: chưa thử trên máy thật; ACB và tủ điện chính chưa vẽ lại; module DI/DO, AI/AO chưa mô phỏng.

## 0.17.0 - Nhập đủ bảng mã chức năng INVT theo tài liệu GD20
- Nhập **393 mã** (P00-P11, P13, P14, P17) trích từ tài liệu GD20 tiếng Việt do bạn gửi: tên, mặc định xuất xưởng, khoảng giá trị, danh sách lựa chọn và mô tả gốc (xem trong bảng mã, mục "Mô tả trong tài liệu").
- **Sửa các mã tôi từng nhập sai từ trí nhớ:** chế độ 2 dây/3 dây là **P05.13** (P05.11 là thời gian lọc); P04.00 chỉ có 2 kiểu (0 tuyến tính, 1 giảm mô-men); P00.00 gồm SVC0/SVC1/SVPWM; danh sách chức năng đầu cuối và RO1 theo tài liệu; bỏ các mã không có trong tài liệu (P00.17, P01.21, P01.22, P02.00).
- Mô phỏng vẫn tác động thật cho: V/f, chạy nhích, tạm dừng, lỗi ngoài, tăng/giảm tốc bộ 2, 2 dây kiểu 2, RO1, đa cấp tốc độ, nguồn lệnh, giới hạn tần số, chiều quay. Mã còn lại chỉ lưu giá trị. P17 chỉ có số đo cho 8 mã (tần số, điện áp, dòng, tốc độ, công suất, bus DC); mã đọc khác hiện "----".
- Mặc định của bộ mô phỏng khác xuất xưởng ở một số mã (P00.00 = 2, S1-S4, đa cấp P10.02-08, thời gian tăng/giảm tốc, thông số động cơ) và được ghi rõ cạnh mã.
- Giới hạn: khoảng giá trị và danh sách lựa chọn được trích tự động từ PDF nên một số mã có thể lệch hoặc để khoảng rộng; luôn đối chiếu phần "mô tả trong tài liệu". Tài liệu là bản dịch V1.3, không có P12, P15, P16 và các nhóm P18 trở đi.

## 0.16.0 - Mở rộng mã chức năng biến tần INVT
- Từ 29 lên 125 mã chức năng kiểu Goodrive GD20 (nhóm P00 đến P11, P14, P17). Mã và giá trị theo trí nhớ về dòng Goodrive, chưa đối chiếu catalogue từng đời máy.
- **Bảng mã chức năng** trong bảng thuộc tính của biến tần: lọc theo nhóm, tìm theo mã/tên, sửa trực tiếp (khi dừng mô phỏng), hiện khoảng giá trị, mặc định và nhãn "có mô phỏng / chỉ lưu / đo trực tiếp".
- **Có tác dụng thật khi mô phỏng:** đường cong V/f và tăng mô-men (P04.00-02, P02.04); chạy nhích thuận/ngược (đầu cuối 4/5, P08.06-08); tạm dừng (8); lỗi ngoài (9); thời gian tăng/giảm tốc bộ 2 (đầu cuối 21, P08.00/01); điều khiển 2 dây kiểu 2 (P05.11 = 1); rơ-le RO1 báo chạy thuận/ngược/nhích/sẵn sàng (P06.03 = 2/3/4/12).
- **Nhóm P17 chỉ đọc:** tần số đặt/ra, điện áp ra, dòng ra, tốc độ, công suất ước tính, điện áp bus DC ước tính; xem được trên bàn phím và trong bảng.
- **Chỉ lưu** (nhập, sửa, khôi phục được nhưng mô phỏng chưa dùng): sóng mang, hãm DC, vector P03, V/f nhiều điểm, PID P09, bảo vệ P11, truyền thông P14, hiển thị P07... Khi chạy, thông báo liệt kê mã chỉ lưu mà bạn đã đổi.
- Dự án cũ mở bình thường (mã mới lấy mặc định). Thứ tự mã trong bàn phím thay đổi vì có thêm mã.
- Giới hạn: dốc tăng/giảm tốc, kể cả bộ 2 và chạy nhích, chỉ áp dụng khi P00.11 hoặc P00.12 > 0; điều khiển 3 dây, tốc độ AI/PID/Modbus, vector, hãm DC, tần số nhảy, đường cong V/f nhiều điểm chưa mô phỏng; lỗi không chốt nên đầu cuối reset (7) không có tác dụng.

## 0.15.0 - Hoạt ảnh thiết bị chạy và băng tải có motor giảm tốc
- **Băng tải mới** (nhóm Tải điện, 156 thiết bị): motor giảm tốc gắn sẵn (U, V, W, PE), băng tải và thùng hàng. Chạy thuận thì thùng trượt sang phải, quạt/con lăn quay, vạch băng chạy; đảo 2 pha thì chạy nghịch, thùng trượt sang trái. Nhãn "Băng tải chạy thuận →/nghịch ←" hiện trên thiết bị. Dùng chung mô phỏng với motor 3 pha (khởi động, quá tải, mất pha, đảo chiều) nên dự án cũ không bị ảnh hưởng.
- Mẫu mới "Băng tải đảo chiều" (22 mẫu).
- Hoạt ảnh: cờ báo nhảy trên MCB/MCCB/MPCB/rơ-le nhiệt, cầu chì hiện trạng thái đứt, dây dẫn có chấm chạy khi có dòng, piston xi lanh trượt mượt, quạt biến tần quay.
- Giới hạn: chấm chạy trên dây chỉ báo "dây có dòng", không chỉ chiều dòng điện; chưa có hình trạng thái riêng cho nút chọn, dừng khẩn, cam; người dùng bật "giảm chuyển động" của hệ điều hành sẽ không thấy hoạt ảnh.

## 0.14.0 - Vẽ lại hình nhóm đóng cắt, điều khiển và bảo vệ
- Hình 2D mới (theo ảnh SimuBus) cho: rơ-le nhiệt (núm xanh, STOP/RESET, khối đấu NO/NC), áp tô mát bảo vệ động cơ MPCB (thân đen, STOP đỏ/START), MCCB (thân sáng, cần gạt ON/OFF lớn), cầu chì (thân trắng, chấm đỏ), RCCB/RCBO (cần gạt từng cực, nút T/R), SPD (4 cửa sổ báo trạng thái), rơ-le bảo vệ mất pha và rơ-le giám sát dòng điện (nhãn "Motor Protection Relay", núm xanh, đèn FAULT/RUN).
- Chỉ đổi hình: chân, vị trí chân, thông số, ký hiệu nguyên lý và mô phỏng giữ nguyên nên dự án cũ mở bình thường.
- Chưa vẽ lại: contactor, relay trung gian, timer, PLC, SSR, safety relay, relay xung, ACB, tủ điện chính (vẫn kiểu cũ).
## 0.13.1 - Chẩn đoán màn hình trắng
- Trang tự hiện thông báo (kèm nội dung lỗi) khi ứng dụng không tải/khởi động được, thay vì để trắng.
- Thêm gói `BATELECTRIC-site.zip` chỉ gồm bản đã build để tải thẳng lên GitHub Pages; hướng dẫn xử lý màn hình trắng trong docs.
## 0.13.0 - Thêm thiết bị bảo vệ nhiều cực và bảng chọn màu dây

- **14 thiết bị mới** (155 thiết bị): cầu chì 2P/3P/4P; MCB 1P/2P/4P; MCB nút gạt đen 1P/2P; RCD 1P+N, 2P, 3P; dao cách ly 3P/4P; tủ điện chính (công tắc tổng). Cùng bộ mô phỏng với thiết bị gốc: đóng/cắt bằng tay, tự nhảy khi quá tải/ngắn mạch (MCB), nhảy khi dòng rò (RCD), đứt dây chì (cầu chì), thông báo sự cố và reset như cũ. Thiết bị cũ (MCB 3P, cầu chì, RCD 4P) giữ nguyên nên dự án đã lưu vẫn mở được.
- **Bảng "Chọn màu dây dẫn"** kiểu SimuBus: mỗi màu là hình sợi dây có đầu tuốt lộ lõi đồng, dây xanh-vàng sọc, mục "tự động", và "Tuỳ chỉnh màu dây" chọn bất kỳ màu nào. Dùng cho dây mới (thanh công cụ) và cho từng đầu A/B của dây đã nối.
- Giới hạn: tủ điện chính chỉ là công tắc tổng (chưa có bảo vệ bên trong); dao cách ly không tự nhảy; chưa thêm rơ-le nhiệt kiểu thứ hai và hai kiểu rơ-le bảo vệ động cơ trong ảnh SimuBus.
## 0.12.1 - Tối ưu cho điện thoại

- Thanh công cụ (xoay, nhân bản, xoá, kiểu dây, màu dây, thu/phóng) cuộn ngang được, không còn bị cắt mất nút ở hai đầu.
- Nút Tạm dừng chỉ còn biểu tượng trên màn hình hẹp, nhường chỗ cho tên dự án.
- Bảng mô phỏng thấp hơn (20% chiều cao); khi chọn thiết bị, bảng thuộc tính dạng ngăn kéo không còn đè lên nội dung bảng mô phỏng.
- Ngăn thuộc tính cuộn được trong giới hạn 60% màn hình; ô nhập chữ 16px để iOS không tự phóng to khi chạm.
- Cột thư viện hẹp hơn trên màn hình nhỏ. Giới hạn: chỉ kiểm tra bằng trình giả lập iPhone 14 Pro Max, chưa thử máy thật.
## 0.12.0 - Bàn phím biến tần INVT và mã chức năng

- **Mẫu mới "INVT Goodrive GD20"** (biến tần có 8 mẫu): chân R/S/T, S1-S4, COM, RO1; khi chọn mẫu này bảng thuộc tính hiện **bàn phím vận hành**: màn hình LED, phím PRG/ESC, DATA/ENT, ▲, ▼, SHIFT, RUN, STOP/RST. PRG vào nhóm (P00...P10), DATA/ENT vào mã (P00.01...), sửa giá trị bằng ▲▼ và SHIFT (chọn chữ số), DATA/ENT lưu, PRG huỷ.
- **Mã chức năng thật sự đổi cách chạy**: P00.00 chế độ điều khiển (chỉ V/F), P00.01 kênh lệnh chạy (bàn phím / đầu cuối), P00.03-05 tần số tối đa / giới hạn trên / dưới, P00.06 nguồn tần số (bàn phím / đa cấp), P00.10 tần số đặt, P00.11-12 thời gian tăng/giảm tốc, P00.13 chiều chạy, P00.18 khôi phục mặc định, P01.08 dừng giảm tốc / tự do, P02.02-03 tần số và tốc độ định mức (tính vòng/phút), P05.01-04 chức năng S1-S4 (thuận, ngược, dừng tự do, đa cấp 1-2), P06.03 rơ-le RO1 (đang chạy / báo lỗi), P10.02-08 tốc độ đa cấp (% tần số tối đa).
- Mặc định xuất xưởng P00.01 = 0 (chạy bằng bàn phím): lệnh S1/S2 bị bỏ qua và có gợi ý đặt P00.01 = 1. Mã nào chưa mô phỏng (AI, PLC đơn giản, PID, Modbus, vector, hãm DC...) vẫn nhập được nhưng có cảnh báo và không giả hành vi.
- Khi đang mô phỏng: RUN/STOP và ▲▼ (tần số đặt) dùng được; sửa các mã khác chỉ khi đã dừng mô phỏng.
- Giới hạn: mã và giá trị theo trí nhớ về dòng Goodrive, một số mặc định là của bộ mô phỏng (S1-S4, đa cấp, RO1 chọn để mạch mẫu chạy được); chưa mô phỏng quá dòng/lỗi, JOG, hãm, điều khiển 3 dây, tần số cơ bản khác 50 Hz.

## 0.11.0 - Chọn hãng / mẫu cho Biến tần và PLC

- **Biến tần có 7 mẫu**: chung (BATELECTRIC), Mitsubishi FR-D700, Delta VFD-EL, Schneider ATV320, Siemens SINAMICS V20, ABB ACS355, LS iG5A. Chọn mẫu thì nhãn chân (STF/STR/SD, LI1/LI2, DI1/DI2, FX/RX...) và nhãn thông số (kèm mã như Pr.7, 01.09, ACC, P1120, 2202) đổi theo hãng, giá trị mặc định đặt theo mẫu.
- **Thông số biến tần mới**: thời gian tăng tốc, giảm tốc, tần số tối thiểu, tối đa, tốc độ cấp 1 và cấp 2. Tần số ra tăng/giảm theo dốc (V/f), đảo chiều thì giảm về 0 rồi mới đổi chiều, tần số đặt vượt tối đa bị giới hạn và có cảnh báo. Thêm 2 chân DI3, DI4: nối với COM để chạy tốc độ cấp 1 / cấp 2.
- **PLC có 7 kiểu địa chỉ**: chung (I/Q), Mitsubishi (X/Y), Siemens (I0.0/Q0.0), Omron (0.00/100.00), Delta (X/Y), Schneider (%I/%Q), LS (P00/P40). Chương trình viết theo địa chỉ của hãng (địa chỉ gốc I/Q/M vẫn dùng được ở mọi mẫu); nhãn chân và dải ngõ vào/ra trên mặt thiết bị đổi theo mẫu, nguồn cấp đặt theo mẫu.
- Mã chân gốc không đổi nên dây và dự án đã lưu vẫn đúng. Dự án cũ không có thời gian tăng/giảm tốc thì biến tần chạy tức thời như trước.
- Ký hiệu nguyên lý của biến tần cao hơn (đủ chỗ cho DI3, DI4).
- Giới hạn: mẫu "theo kiểu hãng", không phải đúng từng mã hàng; chưa mô phỏng quá dòng/quá tải biến tần, mô-men, quán tính, hãm; PLC vẫn 4 vào / 4 ra rơ-le, chưa có bộ đếm.
- 191 kiểm thử.

## 0.10.0 - Dòng điện và bảo vệ thật

- **Dòng và công suất từng nhánh**: động cơ (P, cosφ, hiệu suất, tải %, dòng khởi động ~6,5 lần trong thời gian khởi động rồi chạy ổn định), đèn/còi, cuộn dây contactor/rơ-le/timer, van điện từ, biến áp, nguồn, chỉnh lưu, khởi động mềm, biến tần. Dòng được lần theo đường đi qua tiếp điểm đang đóng về nguồn; dây trung tính cộng theo pha. Sao–tam giác: dòng dây khi sao bằng 1/3 tam giác.
- **Sụt áp trên dây**: thông số "tiết diện / chiều dài" trên dây (mặc định bỏ qua); ΔU = I·ρ·L/S, chỉ hiển thị và cảnh báo, chưa trừ vào điện áp tải.
- **Bảo vệ tự nhảy**: MCB/MCCB/ACB/MPCB/RCD... nhảy theo đường cong thời gian–dòng (quá tải nhảy chậm, ngắn mạch nhảy ngay), rơ-le nhiệt chế độ "Theo dòng thật" nhảy theo dòng thật. Reset bằng tay khi đang mô phỏng. Tắt "tự nhảy" thì chỉ cảnh báo.
- **Số đọc thiết bị đo**: ampe kế, watt kế, đồng hồ cosφ hiện giá trị tính được; chưa đấu hoặc thiếu cuộn áp thì báo rõ, không giả số.
- **Dò lỗi đấu dây có nguyên nhân + cách sửa**: sao/tam giác sai, thiếu PE, đảo chiều thiếu khoá chéo, ngắn mạch pha-pha / pha-trung tính, tải sai điện áp; xếp vào đúng nhóm trong 10 nhóm thông báo.
- **4 mạch mẫu mới** (tổng 21): khởi động mềm, bơm luân phiên, băng tải có cảm biến, đảo chiều bằng công tắc thuận nghịch; mỗi mạch có test hành vi.
- Dự án đã lưu mở như cũ (không đổi cấu trúc dữ liệu). 175 kiểm thử.

## 0.9.0

- **Chân đấu dây làm lại**: mọi nhóm chân (2D) được căn giữa và cách đều trên từng cạnh thân thiết bị, cực đồng/vít dời theo chân. Dây vẫn nối đúng chân cũ nên dự án đã lưu mở bình thường (chỉ vị trí chân dịch nhẹ).
- Sửa chân ngược: Động cơ rung có U1-V1-W1 (đầu cấp điện) nằm dưới, nay nằm trên như các động cơ khác.
- **Màu dây riêng từng đầu A và B**: bảng thuộc tính dây có hai hàng màu; đầu B chọn "= A" để cùng màu đầu A. Dự án cũ vẫn đúng (không có màu đầu B = cả dây một màu).
- **18 thiết bị mới** (nhóm Nút nhấn và công tắc): công tắc 1 cực, 3 chiều, trung gian, thẻ từ, ổ cắm, ổ GFCI/AFCI, nút nhấn tự phục hồi/tự giữ (xanh, đỏ), hộp nút nhấn 2 và 3 nút (bấm riêng từng nút), công tắc hành trình tự giữ/tự phục hồi, công tắc chân NO/NC, công tắc thuận nghịch, công tắc hẹn giờ. Tất cả có mô phỏng logic thật.

## 0.8.1

- Vẽ lại hình 2D kiểu SimuBus cho các nhóm còn lại: đồng hồ đo (kim/số/dao động ký), linh kiện điện tử (điện trở vạch màu, tụ, cuộn cảm, diode, LED sáng khi có điện, transistor/IGBT/MOSFET, vi mạch DIP), khí nén (máy nén có quạt quay, bộ lọc/điều áp/tra dầu, van 3/2-5/2-5/3, xi lanh duỗi/thu), thủy lực, đấu nối (cầu đấu, PE, thanh cái, ổ cắm), tự động hóa (module I/O, HMI, PID, gateway), truyền động (servo, bước, phanh, khởi động mềm, Y-Δ), rơ le, cảm biến, nguồn, biến áp, PLC.
- Thiết bị khai báo riêng (nguồn, rơ le, timer, nhiệt, PLC, cảm biến...) được phủ mặt sáng giữa thân; chân đấu nối, mã thiết bị và ký hiệu nguyên lý không đổi nên dự án cũ vẫn mở bình thường.

## 0.8.0

- Đi dây tự động / thủ công: nút chuyển ở thanh công cụ. Thủ công: bấm chân đầu, bấm từng điểm gấp khúc, bấm chân cuối (Esc hoặc "Huỷ dây" để bỏ). Kéo chấm tròn trên dây đã chọn để chỉnh; "Về đi dây tự động" để bỏ đường thủ công. Đường thủ công lưu riêng cho từng trang (2D / nguyên lý).
- Chọn màu dây: 12 màu cho dây mới (thanh công cụ) và đổi màu dây đã nối (bảng thuộc tính). Màu và đường đi được lưu trong dự án/JSON; dự án cũ vẫn mở bình thường.
- Biến tần: màn hình hiển thị "SET xx.x Hz" (tần số đặt, đổi theo thông số) và "OUT xx.x Hz" khi chạy; ký hiệu nguyên lý hiện f = xx Hz.
- Công dụng thiết bị: nhóm Đo lường, Điện tử, Khí nén, Đấu nối, Tự động hóa, Thủy lực (và cảm biến, truyền động…) hiện công dụng dưới tên thiết bị khi mô phỏng; thiết bị chưa mô phỏng chức năng báo "Có điện" / "Tắt – chưa có điện".
- Bảng mô phỏng gom thông báo thành 10 nhóm: Trạng thái, Nguồn điện, Đấu nối, Ngắn mạch, Quá tải, Thiết bị, Bảo vệ, Đo lường, Lỗi mô phỏng, Hướng dẫn. Thêm Tạm dừng / Tiếp tục, nhật ký trạng thái, tổng kết "Mô phỏng hoàn tất".
- Kiểm tra mới: chưa đấu dây, đầu dây chưa kết nối (A1/A2, X1/X2, U1-V1-W1…), nối sai chân cùng thiết bị, kết nối không hợp lệ, mất nguồn, chạm đất, rơ-le nhiệt nhảy, áp tô mát đang cắt, timer chưa đủ thời gian, lỗi tính toán.
- Thân thiết bị 2D dùng chung kiểu nhựa bóng SimuBus (dải sáng, bóng đổ, viền vát) cho mọi thiết bị dùng thân chung.

## 0.7.0 - Động cơ tải điện có hình động
- Thêm **Động cơ KĐB 3 pha** (U-V-W); làm lại hình 2D động cơ 3 pha, 1 pha, 2 tốc độ, DC, rung theo kiểu SimuBus (thân có gân, bảng tên, cánh quạt vàng/cam).
- Mô phỏng: động cơ KĐB, 2 tốc độ (Dahlander thấp/cao), DC (theo cực tính, kích từ), rung; cánh quạt quay theo chiều và tốc độ, động cơ rung thì thân rung và quả lệch tâm quay.
- Mạch mẫu mới số 17: "Các loại động cơ tải điện". Tổng 123 thiết bị, 17 mạch mẫu, 107 kiểm thử.

## 0.6.0 - Theo ảnh SimuBus
- Nhóm mới **Tải điện** (12 nhóm, 122 thiết bị): đèn báo xanh/đỏ/vàng, bóng đèn sợi đốt, đèn huỳnh quang, còi báo hiệu (mô phỏng sáng/kêu khi đủ điện áp), động cơ 2 tốc độ, động cơ rung (chỉ vẽ/nối dây). Đèn báo, động cơ 1/3 pha, động cơ DC, động cơ có phanh chuyển vào nhóm này (mã thiết bị giữ nguyên).
- Cẩm nang linh kiện: lưới hình lớn 3 cột, tiêu đề nhóm nét đứt, thanh nhóm bên phải (kiểu SimuBus).
- Cực đấu dây 2D là vòng đồng có lỗ đen; dây bắt đầu từ tâm cực (cực lùi vào thân 10 px).
- Hình 2D có khối/bóng mới: nút nhấn, đèn báo, áp tô mát, contactor, động cơ.

## 0.5.0 - Giao diện sáng kiểu SimuBus
- Vùng làm việc nền sáng, lưới sáng (thanh logo giữ nền đen vàng); thư viện, thuộc tính, bảng mô phỏng, hộp thoại đổi sang tông sáng.
- Cực đấu dây 2D vẽ lại: hốc đen + đầu vít inox có rãnh chữ thập, vòng chân màu hổ phách; nhãn chân in đậm có viền trắng, dễ đọc trên nền sáng.
- Dây 2D là cáp nhiều màu có viền, vệt sáng và đầu cos hai đầu. Màu mặc định theo tên chân (L1 vàng, L2 xanh lá, L3 đỏ, N/0V xanh dương, PE xanh lục, BN nâu), chân khác tự chọn màu ổn định theo mã dây. Khi chạy mô phỏng, màu theo pha như cũ.
- Sơ đồ nguyên lý: nét mực sẫm trên nền trắng, khung thiết bị dạng hộp nền trắng, chấm chân đặc khi đã nối.
- Dữ liệu mạch không đổi: dự án đã lưu mở bình thường; xuất PNG/PDF dùng nền sáng.

## 0.4.0
- Mô phỏng cảm biến tiệm cận, quang, mức nước, laser (PNP/NPN, NO/NC, cần nguồn 10-30 V DC) và công tắc áp suất; bấm vào cảm biến khi chạy để đặt trạng thái.
- Mạch mẫu "Cảm biến và công tắc áp suất" (tổng 16 mạch mẫu).

## 0.3.0
- Mô phỏng khí nén: máy nén, van 3/2 – 5/2 – 5/3, xi lanh, cảm biến từ xi lanh, đồng hồ áp suất khí; mạch mẫu xi lanh khí nén (tổng 15 mạch mẫu).
- Mô phỏng volt kế AC/DC và đồng hồ tần số.

## 0.2.0
- Thư viện mở rộng lên 114 thiết bị, 11 nhóm; thiết bị cũ giữ nguyên mã nên dự án đã lưu vẫn mở được.
- Mô phỏng thêm: biến tần, PLC (chương trình văn bản), nút dừng khẩn cấp, RCCB/RCBO/MPCB, cầu đấu, thanh cái; 3 mạch mẫu mới (tổng 14).
- PWA: service worker ngoại tuyến + cập nhật theo phiên bản, màn hình khởi động iPhone, biểu tượng maskable, vùng an toàn, nút chạm lớn hơn.
- Đường dẫn tương đối, triển khai GitHub Pages bằng GitHub Actions.

## 0.1.0
- Bốn giai đoạn đầu: thư viện, đấu dây và đồng bộ hai chế độ, mô phỏng, lưu/xuất.
