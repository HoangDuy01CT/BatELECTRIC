# BATELECTRIC 0.12.0 — Chức năng đã làm và chưa làm

## 0.44.0 – PLC theo mã hàng

- 12 mã PLC (FX3U, S7-1200, LOGO!, CP1E, DVP, Zelio) với số ngõ vào/ra riêng, địa chỉ kiểu hãng, ngõ vào DC/AC theo mã, hiển thị sink/source.
- Mô-đun mở rộng vào/ra gắn vào PLC chủ, địa chỉ nối tiếp.

## 0.43.0 – PLC: sơ đồ Ladder

- Ladder tô màu dòng điện theo thời gian thực, soạn được tiếp điểm/nhánh/ngõ ra, đồng bộ hai chiều với chương trình văn bản.

## 0.42.0 – PLC: RUN/STOP, giám sát, ép

- Công tắc RUN/STOP; giám sát I/Q/M/T/C/D thời gian thực; ép ngõ vào/ra có nhả ép; thời gian quét ước tính.

## Đã hoàn thành (đã kiểm tra bằng test đơn vị và trình duyệt)

**Thư viện 123 thiết bị, 12 nhóm** (11 nhóm A–K theo danh mục yêu cầu, thêm nhóm Tải điện theo SimuBus; đèn báo và động cơ chuyển sang nhóm này, mã thiết bị không đổi): mỗi thiết bị có tên tiếng Việt, hình 2D, ký hiệu nguyên lý, chân đấu nối đúng mã chân, bảng thông số riêng theo chức năng, tìm kiếm theo tên và từ khoá.

**Hai chế độ, một dữ liệu**: Sơ đồ 2D và Sơ đồ nguyên lý dùng chung dữ liệu mạch; thêm, xoá, di chuyển, chọn, đấu dây ở bên này thì bên kia cập nhật.

**Đấu dây**: kéo dây giữa chân, đi dây vuông góc tự động hoặc tự do, điểm gấp khúc, chỉnh màu / độ dày / kiểu nét / tiết diện, nhiều dây trên một chân, tránh đi xuyên thiết bị. Kết nối lưu trong dữ liệu mạch.

**Mô phỏng mức logic** (dựa trên kết nối chân, trạng thái tiếp điểm và nguồn):
- Nguồn AC 1 pha, AC 3 pha, DC; bộ nguồn AC/DC; biến áp 1 pha; chỉnh lưu cầu (xấp xỉ).
- Nút nhấn START/STOP, nút dừng khẩn cấp (khoá giữ), công tắc chọn, công tắc hành trình.
- Áp tô mát MCB / MCCB / ACB / MPCB / RCCB / RCBO (đóng/cắt tay), cầu chì.
- Contactor, relay trung gian (tiếp điểm NO/NC), relay nhiệt (nhảy tay hoặc tự nhảy theo thời gian), timer ON/OFF-delay, relay bảo vệ mất pha.
- Động cơ 1 pha, 3 pha (sao/tam giác, chiều quay, áp giảm), ngắn mạch, sai điện áp cuộn dây và đèn báo.
- Biến tần: tần số đặt, chạy thuận / nghịch qua FWD-REV, báo lỗi (R1A-R1C).
- PLC: chương trình dạng văn bản (I0-I3, Q0-Q3, M0-M7, T1-T4 với TON/TOF, AND/OR/NOT).
- Cầu đấu, cầu đấu PE, thanh cái dẫn điện.
- Khí nén (mức có áp / không áp): máy nén (có điện 3 pha 380 V thì cấp khí), bộ lọc, điều áp, tra dầu, van tiết lưu và van một chiều (chỉ cho khí đi qua), van 3/2, 5/2, 5/3 điều khiển bằng cuộn điện từ (kiểm tra điện áp cuộn), cổng xả, xi lanh đơn / kép / không trục (duỗi, thu tức thời), cảm biến từ xi lanh (gắn theo ký hiệu xi lanh), đồng hồ áp suất khí (có áp / không áp), van điện từ.
- Cảm biến tiệm cận, quang, mức nước, laser (ngõ ra rời rạc) và công tắc áp suất: bấm vào cảm biến khi đang chạy mô phỏng để đặt "có vật / có nước / đủ áp". Ngõ ra PNP (kéo BK lên +) hoặc NPN (kéo BK xuống 0 V), NO hoặc NC; cần nguồn 10-30 V DC giữa BN và BU, nếu không ngõ ra không làm việc. Công tắc áp suất đổi COM-NO / COM-NC.
- Đo lường: volt kế AC/DC (số đọc thật theo điện áp nguồn, báo sai loại và quá thang), đồng hồ tần số (50 Hz lưới hoặc tần số ngõ ra biến tần).
- 16 mạch mẫu thực hành (DOL, đảo chiều, sao–tam giác, timer, tuần tự, khẩn cấp, biến áp, DC 24 V, mất pha, biến tần, 2 mạch PLC, xi lanh khí nén, cảm biến...).

**Quản lý bản vẽ**: dự án mới / lưu / mở / nhân bản / xoá (lưu trong trình duyệt), nhập–xuất JSON (có kiểm tra định dạng), xuất PNG, xuất PDF, Undo/Redo, phóng to/thu nhỏ, kéo vùng làm việc, xoay, nhân bản, xoá thiết bị.

**Giao diện**: điện thoại (kể cả iPhone 14 Pro Max: vùng an toàn, nút chạm ≥ 44 px, không tràn ngang) và laptop (thư viện / vùng vẽ / thuộc tính).
**Giao diện 0.6.0 (theo ảnh SimuBus bạn gửi)**: nền sáng + lưới sáng; cực đồng có lỗ đen ở mọi thiết bị 2D, dây cáp nhiều màu bắt đầu từ tâm cực; cẩm nang linh kiện dạng lưới hình lớn, thanh nhóm bên phải; hình 2D mới (có khối, bóng) cho nút nhấn, đèn báo, áp tô mát, contactor, động cơ, bóng đèn, đèn huỳnh quang, còi. **Chưa làm**: phần lớn thiết bị còn lại (rơ le nhiệt, rơ le thời gian, cảm biến, đồng hồ, van khí nén...) vẫn là hình 2D kiểu cũ chỉ đổi cực đồng; cực xanh/vàng/xanh dương theo NO/NC; thiết bị "PRO"; chọn màu dây thủ công; hoạt ảnh dòng điện. Động cơ 2 tốc độ và động cơ rung mới chỉ vẽ/nối dây/lưu thông số, chưa mô phỏng quay.

**PWA và GitHub Pages**: logo BATELECTRIC, thêm vào màn hình chính iPhone, chế độ độc lập, màn hình khởi động, service worker (chạy ngoại tuyến, cache theo phiên bản, báo khi có bản mới), mọi đường dẫn đều tương đối nên chạy được trong thư mục con của repository.

## Chưa hoàn thành (nói rõ giới hạn)

- **Không có bộ giải mạch đầy đủ** (xem mục 0.10.0 bên dưới): dòng tính theo đường đi từ thông số tải, không giải phương trình mạch; không có quá độ.
- **Chỉ vẽ, nối dây và lưu thông số, chưa mô phỏng hành vi**: relay giám sát điện áp / dòng điện, timer đa chức năng, SSR, Safety Relay, relay xung, SPD, công tắc 3 vị trí, Cam Switch, động cơ có phanh, phanh điện từ, DOL, khởi động mềm, bộ sao–tam giác, các cảm biến nhiệt độ, encoder, load cell và cảm biến laser ngõ ra tương tự, bộ điều khiển nhiệt độ, toàn bộ linh kiện điện tử (điện trở, tụ, diode, transistor, IC...), các đồng hồ đo còn lại (ampe kế, watt kế, kWh, vạn năng, cos φ, oscilloscope, đo điện trở, đo cách điện, CT, PT, nhiệt độ, áp suất), toàn bộ thủy lực, ổ cắm công nghiệp, module PLC I/O, HMI, PID, bộ chuyển đổi tín hiệu, gateway Modbus. Khi chạy mô phỏng, phần mềm liệt kê các thiết bị này để bạn biết chúng không dẫn điện.
- RCCB/RCBO không mô phỏng dòng rò; MPCB không mô phỏng quá tải.
- Biến tần: chưa có thời gian tăng/giảm tốc, mô-men, dòng điện; không cấp từ nguồn do biến áp / chỉnh lưu tạo ra.
- PLC: chưa có ladder dạng hình vẽ, bộ đếm, so sánh số, analog; chương trình viết dạng văn bản.
- Cảm biến: trạng thái "có vật" do người dùng bật tắt bằng tay, không có khoảng cách hay vật chuyển động; công tắc áp suất không nối với đường khí nén mà do người dùng đặt trạng thái.
- Khí nén: không tính áp suất, lưu lượng, tốc độ, thời gian hành trình; van tiết lưu và van xả nhanh chỉ cho khí đi qua.
- Chuỗi biến áp nối tiếp, tải nối tiếp (chia áp) chưa tính.
- Dự án lưu trong trình duyệt của thiết bị đang dùng; sao lưu bằng xuất JSON.
- Chưa thử trên iPhone, iPad, Safari thật. Safari không hỗ trợ bộ lọc canvas nên PDF có thể bị tối. Vùng an toàn (Dynamic Island) mới chỉ được xử lý bằng `env(safe-area-inset-*)`, chưa kiểm tra trên máy thật.


## Động cơ nhóm Tải điện (0.7.0)
Đã làm và có mô phỏng, hình động cánh quạt quay (chiều và tốc độ theo trạng thái mạch):
- **Động cơ 3 pha** (6 đầu cực, đấu Y/Δ, hỗ trợ cấp từ biến tần), **Động cơ KĐB 3 pha** (3 đầu cực U-V-W, đúng điện áp định mức, đảo pha thì quay ngược).
- **Động cơ 2 tốc độ** kiểu Dahlander: tốc độ thấp (Δ, cấp U1-V1-W1, quạt quay chậm bằng một nửa), tốc độ cao (YY, nối ngắn U1-V1-W1 và cấp U2-V2-W2). Cấp cả hai nhóm cùng lúc hoặc đấu sai thì báo lỗi, không chạy.
- **Động cơ DC**: cấp DC đúng định mức vào A+/A-; kích từ độc lập/song song cần thêm DC ở F+/F-; đảo cực thì quay ngược; cấp AC hoặc sai điện áp thì không chạy.
- **Động cơ rung**: đấu như động cơ 3 pha 6 đầu cực; khi chạy thân động cơ rung và hai quả lệch tâm ở hai đầu quay.
- Mạch mẫu số 17 "Các loại động cơ tải điện" để thử tất cả.
**Chưa làm / lưu ý**: tốc độ quay hiển thị chỉ là hình minh hoạ theo tỉ lệ (không tính trượt, mô-men, dòng khởi động); động cơ 2 tốc độ chưa có mạch mẫu đổi tốc độ tự động; hình động chưa kiểm tra trên iPhone/Safari thật.


## 0.8.0 — Đi dây, màu dây, công dụng, thông báo

Đã làm: đi dây tự động/thủ công (điểm gấp khúc kéo chỉnh được), 12 màu dây, tần số đặt trên biến tần, công dụng thiết bị theo trạng thái có điện, 10 nhóm thông báo + tạm dừng/tiếp tục.

Chưa làm / giới hạn (trung thực):
- Vẽ lại 2D kiểu SimuBus: 0.8.1 đã vẽ riêng hầu hết thiết bị (xem CHANGELOG). Chưa có: ảnh chụp thật từ SimuBus để so từng chi tiết; một số thiết bị chỉ đổi trạng thái màu/đèn khi chạy, chưa có chuyển động riêng.
- Thiết bị đo lường/điện tử/thủy lực chỉ báo "Có điện/không" và công dụng; chưa tính số đọc dòng, công suất, áp suất dầu.
- "Quá tải / dòng vượt định mức / công suất bất thường" chưa tính được vì mô phỏng chưa có vật lý dòng điện; chỉ có quá tải theo thời gian của rơ-le nhiệt "tự nhảy".
- Áp tô mát/RCD không tự nhảy khi ngắn mạch (chỉ báo ngắn mạch); "sai cực tính" chỉ kiểm tra ở động cơ DC.
- Màu dây tùy chọn thay màu pha khi mô phỏng; dây tự động vẫn đổi màu theo pha.
- Chưa thử trên iPhone/Safari thật; chưa đưa lên GitHub Pages.


## 0.9.0 — Chân thiết bị, màu dây hai đầu, công tắc/ổ cắm/nút nhấn

Đã làm: căn giữa chân và cách đều cho toàn bộ thiết bị ở trang 2D; màu dây riêng từng đầu A/B; 18 thiết bị mới có mô phỏng (3 chiều/trung gian điều khiển đèn nhiều nơi, thẻ từ, ổ cắm, GFCI bấm TEST/RESET, nút 2 tiếp điểm, hộp nút bấm riêng từng nút, hành trình, chân, thuận nghịch đảo hai pha, hẹn giờ theo chu kỳ).

Chưa làm / giới hạn (trung thực):
- Ký hiệu nguyên lý của thiết bị vẽ tay cũ giữ vị trí chân cũ (một số lệch tâm có chủ ý theo ký hiệu); mới căn giữa hoàn toàn ở thiết bị dạng bảng.
- "Ngược chức năng": chỉ xác định và sửa được chỗ ngược rõ ràng (Động cơ rung). Nếu bạn thấy chỗ khác, hãy cho biết thiết bị cụ thể.
- Màu đầu B hiển thị bằng nửa dây phía sau; khi mô phỏng, dây vẫn đổi màu theo pha.
- GFCI chưa tính dòng rò thực; hẹn giờ dùng đồng hồ mô phỏng (giây), chưa theo giờ trong ngày; công tắc thuận nghịch chưa có vị trí 0; hộp nút chưa có đèn.
- Nút dừng khẩn cấp và công tắc xoay trong ảnh đã có tương đương sẵn (Nút dừng khẩn cấp, Công tắc xoay 3 vị trí) nên không thêm trùng.
- Chưa thử trên iPhone/Safari thật; chưa đưa lên GitHub Pages.

## 0.10.0 — Dòng điện và bảo vệ thật

### Đã làm (có test, tsc sạch, 175 test đạt)
- Dòng/công suất từng nhánh theo tải: động cơ 3 pha/1 pha/KĐB/2 tốc độ/DC/rung, đèn, còi, cuộn dây, van điện từ, biến áp, nguồn xung, chỉnh lưu, khởi động mềm, biến tần. Dòng khởi động ~6,5 lần rồi về dòng ổn định. Hiện dòng nhỏ dưới thiết bị.
- Sụt áp trên dây theo tiết diện/chiều dài (mặc định bỏ qua).
- Bảo vệ tự nhảy theo đường cong thời gian–dòng, ngắn mạch nhảy ngay, rơ-le nhiệt "Theo dòng thật", reset bằng tay.
- Ampe kế, watt kế, đồng hồ cosφ đọc giá trị tính được.
- Dò lỗi: Y/Δ sai, thiếu PE, thiếu khoá chéo, ngắn mạch pha-pha/pha-N, tải sai điện áp (kèm nguyên nhân + cách sửa).
- Mạch mẫu: khởi động mềm, bơm luân phiên, băng tải có cảm biến, đảo chiều công tắc thuận nghịch.

### Giới hạn thật
- Đây là mô hình "dòng theo đường đi", **không phải bộ giải mạch**: không chia dòng cho các nhánh song song bất kỳ, không tổng trở, không quá độ, không sóng hài.
- Sụt áp chỉ hiển thị/cảnh báo, chưa trừ vào điện áp đặt lên tải (nên động cơ không chậm đi vì sụt áp).
- Dòng khởi động, cosφ, hiệu suất là theo thông số người dùng/giá trị mặc định, không phải đặc tính thật của từng động cơ. Dòng cuộn dây contactor/rơ-le là ước tính (đánh dấu "ước tính").
- Đường cong nhảy là dạng chuẩn hoá (B/C/D, từ tức thời), không thay thế tính chọn lọc bảo vệ thực tế; RCD chưa mô phỏng dòng rò theo thời gian.
- Thiết bị tải chưa tính dòng hiển thị "chưa mô phỏng".
- Chưa thử trên iPhone thật; chỉ kiểm tra bằng trình duyệt giả lập kích thước iPhone 14 Pro Max.

## 0.11.0 — Hãng / mẫu Biến tần và PLC

### Đã làm (có test, 191 test đạt)
- Biến tần: 7 mẫu (chung, Mitsubishi FR-D700, Delta VFD-EL, Schneider ATV320, Siemens V20, ABB ACS355, LS iG5A) với nhãn chân, nhãn + mã tham số và giá trị mặc định theo hãng.
- Thông số biến tần: tăng tốc, giảm tốc, tần số min/max, tốc độ cấp 1/2 qua DI3/DI4; tần số ra chạy theo dốc, đảo chiều qua 0.
- PLC: 7 kiểu địa chỉ (I/Q, X/Y, I0.0/Q0.0, 0.00/100.00, %I/%Q, P00/P40), chương trình viết theo địa chỉ hãng, nhãn chân theo hãng.

### Giới hạn thật
- Là mẫu "theo kiểu hãng": tên chân, địa chỉ, mã tham số và giá trị mặc định mang tính tham khảo, có thể khác từng mã hàng và đời máy; luôn đối chiếu tài liệu hãng.
- Biến tần chưa mô phỏng: quá dòng, quá tải điện tử, mô-men, quán tính, hãm, điều khiển vector, đặt tần số bằng tín hiệu analog, tần số cơ bản khác 50 Hz.
- PLC vẫn cấu hình 4 vào / 4 ra rơ-le; chưa có bộ đếm, so sánh, analog, ladder đồ hoạ; chưa có model nhiều ngõ hơn.

## 0.12.0 — Bàn phím biến tần INVT

### Đã làm (có test, 207 test đạt)
- Bàn phím vận hành (màn hình LED, PRG, ENT, ▲, ▼, SHIFT, RUN, STOP) và menu mã chức năng P00-P10 cho mẫu INVT Goodrive GD20.
- Các mã P00.00-P10.08 liệt kê trong CHANGELOG đọc trực tiếp vào mô phỏng: kênh lệnh chạy, nguồn tần số, giới hạn tần số, tăng/giảm tốc, chiều chạy, dừng tự do, chức năng S1-S4, đa cấp tốc độ, RO1, khôi phục mặc định.

### Giới hạn thật
- Mã chức năng và ý nghĩa theo trí nhớ về dòng Goodrive; chưa đối chiếu catalogue từng đời máy. Một số mặc định là của bộ mô phỏng.
- Chưa mô phỏng: điều khiển vector, tần số AI/xung/PID/Modbus/PLC đơn giản, hãm DC, bám tốc độ, JOG, điều khiển 3 dây, quá dòng/quá áp/lỗi và mã lỗi, đường cong V/F tuỳ chỉnh, tần số cơ bản khác 50 Hz.
- Sửa mã chức năng chỉ khi dừng mô phỏng; khi chạy chỉ dùng RUN/STOP và ▲▼ chỉnh tần số đặt.
- Các hãng khác (Mitsubishi, Delta...) vẫn dùng thông số chung, chưa có bàn phím/mã riêng.

## 0.13.0 — Thiết bị bảo vệ nhiều cực, bảng chọn màu dây

### Đã làm (có test)
- Cầu chì 2P/3P/4P, MCB 1P/2P/4P, MCB nút gạt đen 1P/2P, RCD 1P+N/2P/3P, dao cách ly 3P/4P, tủ điện chính: hình 2D, ký hiệu nguyên lý, mô phỏng đóng/cắt và bảo vệ.
- Bảng chọn màu dây có hình dây thật + màu tuỳ chỉnh.

### Chưa làm
- Rơ-le nhiệt kiểu thứ hai, hai kiểu rơ-le bảo vệ động cơ (như ảnh SimuBus); bảo vệ bên trong tủ điện chính; dao cách ly có cầu chì.

## 0.14.0 — Hình nhóm đóng cắt / bảo vệ
Đã vẽ lại: rơ-le nhiệt, MPCB, MCCB, cầu chì, RCCB, RCBO, SPD, rơ-le mất pha, rơ-le giám sát dòng. Chưa vẽ lại: contactor, relay, timer, PLC, SSR, safety relay, relay xung, ACB, tủ điện chính.

## 0.15.0 — Hoạt ảnh thiết bị chạy + băng tải
### Đã làm
- Băng tải có motor giảm tốc và thùng hàng (thuận → phải, nghịch ← trái), nhãn chiều chạy, mẫu "Băng tải đảo chiều".
- Cờ báo nhảy trên thiết bị bảo vệ, cầu chì đứt, chấm chạy trên dây có dòng, piston trượt mượt, quạt biến tần quay.
### Chưa làm
- Chấm chạy trên dây không thể hiện chiều dòng điện thật.
- Hình trạng thái riêng cho nút chọn, dừng khẩn, cam.
- Băng tải chưa mô phỏng tải thùng hàng, cảm biến vị trí thùng hay hành trình dừng.

## 0.16.0 — Mã chức năng INVT mở rộng
### Đã làm (có test)
- 125 mã (P00-P11, P14, P17), bảng xem/sửa, bàn phím vào được mọi nhóm.
- Mô phỏng thật: V/f + boost, chạy nhích, tạm dừng, lỗi ngoài, tăng/giảm tốc bộ 2, 2 dây kiểu 2, RO1 thuận/ngược/nhích/sẵn sàng; P17 đo trực tiếp.
### Chưa làm
- Điều khiển 3 dây, nguồn tần số AI/PID/Modbus/PLC, vector, hãm DC, tần số nhảy, S-curve, V/f nhiều điểm, tự dò động cơ, tự reset lỗi, đầu cuối reset lỗi chốt.
- Các mã chỉ lưu chưa tác động lên mô phỏng; mã P17 về đầu cuối vào/ra, nhiệt độ, mô-men chưa có.

## 0.17.0 — Bảng mã INVT đủ theo tài liệu GD20
### Đã làm
- 393 mã theo tài liệu (P00-P11, P13, P14, P17) kèm mặc định xuất xưởng, khoảng giá trị, lựa chọn, mô tả gốc; sửa lại mã sai (P05.13, P04.00...).
### Chưa làm / hạn chế
- Khoảng giá trị trích tự động có thể lệch ở vài mã; chưa đối chiếu từng mã bằng tay.
- Nhóm không có trong tài liệu (P12, P15, P16, P18+) chưa có.
- Phần lớn mã chỉ lưu giá trị; mô phỏng thật chỉ cho nhóm mã đã liệt kê ở 0.16.0 và 0.17.0.
- Chưa mô phỏng: 3 dây, AI/HDI/PID/Modbus làm nguồn tần số, vector, hãm DC, tần số nhảy, tự dò, tự reset lỗi, lịch sử lỗi.

## 0.18.0 — Hình thiết bị điều khiển và điện thoại
### Đã làm
- Vẽ lại contactor, rơ-le trung gian, timer (2 loại), SSR, rơ-le an toàn, rơ-le xung, PLC, module DI/DO và AI/AO; đèn I/Q của PLC theo mô phỏng.
- Sửa giao diện điện thoại xoay ngang và màn hình thấp; kiểm tra 5 kích thước giả lập.
### Chưa làm
- Thử trên điện thoại thật (cần bạn kiểm tra và báo lỗi); ACB và tủ điện chính chưa vẽ lại; module DI/DO, AI/AO chưa mô phỏng.

## 0.19.0 — Động cơ DC, servo và động cơ bước
### Đã làm
- Động cơ DC: tốc độ tỉ lệ điện áp phần ứng (kích từ không đổi); dưới 15 % định mức không quay, trên 110 % định mức coi là quá áp và dừng.
- Thiết bị mới: Bộ điều khiển bước (V+/V-, PUL, DIR, ENA, A+/A-/B+/B-) và Bộ điều khiển servo (L1/L2/PE, SON/CCW/CW/COM, U/V/W, encoder). Tổng 158 thiết bị.
- Động cơ bước: tốc độ = tần số xung × góc bước / (6 × vi bước) vg/ph; DIR đảo chiều; ENA ngắt dòng; chưa có xung thì giữ vị trí; quá tốc độ không mất bước thì báo mất bước; sai cặp cuộn dây thì báo lỗi; nguồn sai cực/AC/ngoài 12-48 V thì driver không chạy.
- Servo: chế độ tốc độ nội; SON bật, CCW/CW chọn chiều, cả hai cùng đóng thì không chạy; kiểm tra thứ tự U-V-W và dây encoder (EA, EB, 5V, 0V); tốc độ bị giới hạn bởi định mức động cơ.
- Mạch mẫu mới: "Động cơ bước và driver", "Servo và driver" (tổng 24 mạch mẫu).
### Chưa làm / hạn chế
- Không có điều khiển vị trí, không mô phỏng số bước/vòng, quán tính, mô-men, tải; xung PUL được coi là chuỗi xung ở tần số cài đặt khi có điện áp tín hiệu 3-30 V.
- Servo chỉ có chế độ tốc độ nội; chưa có chế độ vị trí/mô-men, cảnh báo quá tải, hãm.
- Hình driver dùng kiểu vẽ mặc định, chưa vẽ lại chi tiết.
- Động cơ DC chưa mô phỏng dòng theo tải hay quán tính; dòng phần ứng vẫn là giá trị cố định.

## 0.20.0 — Thiết bị điều khiển bổ sung
### Đã làm
- Thêm 5 loại contactor, rơ le trung gian 1 tiếp điểm đổi, 4 rơ le thời gian (núm xoay/số, ON/OFF-delay), rơ le mức nước. Tổng 169 thiết bị. Các loại đầu mô phỏng thật như contactor, rơ le, timer gốc.
### Chưa làm
- Hình chi tiết giống thiết bị thật cho contactor và rơ le mới; mô phỏng rơ le mức nước; rơ le thời gian kép; van điện từ các kiểu thân.

## 0.21.0 — Trạng thái hoạt động trên hình thiết bị
### Đã làm
- 2 contactor mới có khối phụ 4 tiếp điểm; hình có trạng thái cho contactor các loại, rơ le đổi, driver bước/servo, công tắc chọn, nút dừng khẩn cấp, công tắc áp suất, biến áp, chỉnh lưu.
### Chưa làm
- Mô phỏng và hình trạng thái cho công tắc 3 vị trí, cam switch, ổ cắm; rơ le mức nước; hình giống ảnh thật cho từng contactor.

## 0.21.1 — Chân contactor theo ảnh SimuBus
- Contactor có A2 hai đầu (A2T thông nội bộ với A2), nhãn chân đúng ảnh, thêm contactor 4 tiếp điểm phụ NO NC NC NO và khối phụ 53NO 61NC; tổng 173 thiết bị.
- Chưa làm: đặt tiếp điểm phụ vào giữa thân contactor như ảnh thật (hiện ở hai bên).

## 0.22.0 — Contactor vẽ lại và đặt chân thực tế
- Hình sáng, chân theo hàng cuộn dây / L / T / phụ như thật, vòng cực màu NO xanh NC vàng. Cơ chế: `src/devices/contactorLayout.ts` (bố cục + hình), áp trong `src/devices/index.ts`.
- Chưa làm: vẽ chi tiết từng tiếp điểm trong khối phụ giữa thân.

## 0.22.1 — Làm gọn hình contactor
Thân cao hơn, chân phụ nằm đúng mép thân, cửa sổ tiếp điểm màu dịu; không còn nhãn đè nhau. Mã chân không đổi.

## 0.23.0 — Contactor mỗi loại một kiểu
Mười loại contactor có dáng thân, màu thân/nắp/dải và cửa sổ riêng. Chỉ đổi hình, không đổi chân hay mô phỏng.

## 0.24.0 — Contactor có khối
Lớp bóng, hốc đầu cực, ốc vít, kính cửa sổ, bảng thông số; viền xanh khi hút. Chỉ đổi hình.

## 0.25.0 — Biến tần theo hãng
Bảy mẫu biến tần có mặt riêng; màn hình, đèn RUN/FWD/REV/FAULT và quạt cập nhật theo trạng thái mô phỏng. Phím trên mặt 2D chưa bấm được.

## 0.26.0 — Rơ le và timer vẽ lại
Thêm rơ le đế 8 chân, đế 11 chân, rơ le mỏng LED + cần test; 12 loại rơ le/timer có kiểu dáng riêng và hình trạng thái (cuộn hút, tiếp điểm đổi, LED, timer đếm, kim chỉ thời gian đặt, công tắc thang). Cần test và núm xoay chưa bấm/vặn được trên hình.

## 0.27.0 — Khí cụ bảo vệ vẽ lại
- MCB (trắng/đen), MCCB, ACB, tủ điện chính, RCD, RCBO, MPCB, rơ le nhiệt: mỗi loại một kiểu dáng, màu riêng.
- Hình trạng thái: đóng, cắt, nhảy do sự cố (màu cam) và nhãn/nút RESET. Chân và logic trip giữ nguyên.

## 0.28.0 — Bộ giải mạch DC
- Phân tích nút cho mạch một chiều: điện thế từng nút, dòng từng nhánh, hiển thị trên dây, thiết bị và đồng hồ.
- Phần tử: nguồn, điện trở, biến trở, đèn, cuộn dây DC, diode, LED, Zener, tiếp điểm, volt kế, ampe kế, cảm biến 3 dây.
- Cảnh báo ngắn mạch, hở mạch, quá dòng, quá công suất, thiếu / quá áp bằng tiếng Việt.
- 2 mạch mẫu mới (tổng 26). Giới hạn: không có tụ, cuộn cảm, quá độ; động cơ DC / PLC / biến tần chưa vào bộ giải.

## 0.29.0 — Rơ le mức nước
- relay_level được mô phỏng: 3 điện cực, ngưỡng nhạy chỉnh được, tiếp điểm đổi theo mức nước có trễ, bấm đổi mức Cạn / Giữa / Đầy khi chạy.
- Hình trạng thái: bể nước, mức nước, điện cực chạm nước, đèn PWR / OUT.
- Mạch mẫu "Bơm nước tự động" (tổng 27 mạch). Giới hạn: mức nước do người dùng bấm, chưa tự dâng hạ theo bơm.

## 0.30.0 — Công tắc xoay, cam switch, ổ cắm
- selector3, cam, socket (công nghiệp) được mô phỏng; socket1 / socket_gfci báo có điện theo điện áp thật.
- Bấm nửa trái / nửa phải để đổi vị trí khi chạy; cam 3 vị trí đảo chiều động cơ; ổ công nghiệp có chân ra và công tắc liên động.
- Hình trạng thái: kim vị trí, nhãn VT, ĐẢO PHA, cần gạt, đèn có điện.
- Giới hạn: ký hiệu nguyên lý chưa đổi theo vị trí; bảng cam 4 / 6 vị trí tự chọn; chưa tính dòng tải ổ cắm.

## 0.31.0 — Servo và động cơ bước: định vị, quán tính, đồ thị
- Góc trục và tốc độ thực tích phân theo thời gian; chế độ định vị theo số xung (bước) hoặc góc mỗi lệnh (servo); tăng / giảm tốc hình thang có quán tính.
- Đồ thị tốc độ và góc theo thời gian ở bảng thuộc tính; kim góc trên hình động cơ; 2 mạch mẫu quay đúng 180° (tổng 29 mạch).
- Giới hạn: không có mô-men tải, ma sát, cộng hưởng; servo lý tưởng không vọt lố; mất điện thì dừng ngay không chạy đà; chưa có bộ đếm xung hay đầu ra xung PLC.

## 0.32.0 — Timer đôi
- timer_twin mô phỏng nháy luân phiên theo T1 / T2, bắt đầu bằng T1 hoặc T2, số chu kỳ, reset khi mất điện cuộn; hình riêng hai núm; mạch mẫu đèn nháy (tổng 30 mạch, 177 thiết bị).
- Giới hạn: thời gian chỉnh ở bảng thuộc tính, ký hiệu nguyên lý chưa đổi theo pha, thang núm 0-60 s.

## 0.33.0 — Đóng cắt và bảo vệ (nhóm 1)
- Icu và hỏng thiết bị (hàn tiếp điểm, thay thiết bị), dòng sản phẩm tự điền Icu.
- Vùng cắt từ MCB B/C/D, hệ số nhiệt độ môi trường.
- MCCB/ACB điện tử LSI, chọn lọc theo thời gian.
- Cầu chì gG/aM/gR, RCD loại S, cảnh báo sát ngưỡng, rơ le nhiệt tự reset.
- Giới hạn: xem CHANGELOG 0.33.0.

## 0.34.0 — Truyền động (nhóm 2)
- Dòng khởi động giảm dần theo tốc độ, tốc độ có độ trượt (số cực, trượt).
- Kẹt rôto, mô hình nhiệt cuộn dây, động cơ cháy và thay mới; cấp cách điện.
- Khởi động mềm có giới hạn dòng khởi động.
- Giới hạn: xem CHANGELOG 0.34.0.

## 0.35.0 — Biến tần và khởi động mềm (hoàn tất nhóm 2)
- Biến tần: quá tải OL, quá dòng OC, chốt lỗi, reset lỗi.
- Khởi động mềm: giảm tốc mềm, quá nhiệt khi khởi động liên tiếp, reset lỗi.
- Giới hạn: xem CHANGELOG 0.35.0.

## 0.36.0 — Hoàn tất nhóm 2 (truyền động)
- Chạy đà và tốc độ tăng dần, xung dòng chuyển sao - tam giác.
- Biến tần: quá áp DC bus OV, điện trở hãm, chống kẹt.
- Khởi động mềm: tuỳ chọn bypass.
- Giới hạn: xem CHANGELOG 0.36.0.

## 0.37.0 — Nhóm 3 (điều khiển và PLC)
- Cuộn dây contactor/rơ le/timer cháy khi sai điện áp hoặc kẹt lõi từ; mã hàng, tuổi thọ điện, hàn tiếp điểm.
- Sai số timer, tuổi thọ nút nhấn, lọc đầu vào và kiểu ngõ ra PLC (quá tải rơ le/transistor).
- Giới hạn: xem CHANGELOG 0.37.0.

## 0.38.0 — Âm thanh thiết bị
- Tiếng đóng cắt, nhảy bảo vệ, cháy hỏng và tiếng chạy liên tục (động cơ, biến tần, biến áp, còi); nút loa bật/tắt, âm lượng.
- Giới hạn: xem CHANGELOG 0.38.0.

## 0.38.1 — Đổi tên "Đi dây tự động" / "Đi dây thủ công"
- Chỉ đổi tên hiển thị, chức năng giữ nguyên.

## 0.39.0 — Dự án mới có sẵn nguồn AC 3 pha G1
- Áp dụng khi mở ứng dụng và khi tạo dự án trống mới.

## 0.39.1 — Gọn giao diện
- Bỏ các dòng chữ hướng dẫn thừa và nhãn trang trùng lặp.

## 0.40.0 — Tối ưu iPhone
- Cụm nút zoom nổi, thanh trên và thanh công cụ gọn, xoay ngang không bị cắt, căn mạch vừa khung, nút Thư viện không đè.
- Giới hạn: xem CHANGELOG 0.40.0.

## 0.41.0 — PLC giai đoạn 1: bộ lệnh đầy đủ
- Timer TON/TOF/TP, counter CTU/CTD/CTUD, R_TRIG/F_TRIG, SET/RESET, thanh ghi D0-D31, số học, so sánh, IF ... THEN; mạch mẫu PLC đếm.
- Giới hạn: xem CHANGELOG 0.41.0.


## PLC giai đoạn 5 (0.45.0)
- Mô-đun tương tự 4 kênh 0–10 V (`plcx_ai4`), đọc bằng AI0–AI7.
- Máy phát xung (`pulse_gen`) và bộ đếm tốc độ cao HSC.
- Mô-đun RS485 (`plcx_485`) và Modbus chủ-tớ giữa hai PLC bằng MBW/MBR/MBOK.
- Mẫu "PLC chủ-tớ Modbus RS485". Giới hạn xem CHANGELOG 0.45.0.


## PLC giai đoạn 6 (0.46.0)
- Nhớ khi mất điện (D, bộ đếm, M16-M31), watchdog theo thời gian quét ước tính.
- Xuất/nhập chương trình PLC ra tệp .txt. Giới hạn xem CHANGELOG 0.46.0.


## Băng tải đa năng (0.47.0)
- Thùng hàng thật, cảm biến S1/S2, đếm, băng nghiêng, mặt băng cao su/PVC/con lăn, tải tối đa, phanh. Mẫu "Băng tải đa năng". Giới hạn xem CHANGELOG 0.47.0.


## Băng tải phân loại (0.48.0)
- Bộ gạt Y1-Y2 + LS1/LS2, băng nhánh + S3, encoder EA/EB vào HSC của PLC. Mẫu "Băng tải phân loại: PLC gạt thùng theo encoder". Giới hạn xem CHANGELOG 0.48.0.


## Băng tải nâng cao (0.49.0)
- Thùng nhiều cỡ, độ cao lắp cảm biến S1/S2, cảm biến khoảng cách AO 0-10 V, tải thật lên động cơ. Mẫu "Băng tải phân loại thùng cao/thấp bằng cảm biến khoảng cách". Giới hạn xem CHANGELOG 0.49.0.

## Băng tải an toàn có cân (0.50.0)
- Dây kéo dừng khẩn cấp A/B, cảm biến lệch băng trái/phải (tiếp điểm thường đóng, mắc vào mạch dừng), rách mép khi chạy lệch quá lâu; bàn cân AW 0-10 V theo khối lượng, thùng thiếu hàng. Hai mẫu: "Băng tải an toàn" và "Băng tải cân: PLC loại thùng thiếu hàng". Giới hạn xem CHANGELOG 0.50.0.

## Hướng dẫn sử dụng băng tải (0.50.1)
- Khung "Hướng dẫn sử dụng" trong bảng Thuộc tính cho 4 loại băng tải (nội dung ở src/devices/conveyorGuide.ts).

## iPhone: vùng an toàn, bàn phím, vuốt cạnh (0.50.2)
- Bố cục điện thoại cho iPhone xoay ngang, khung cố định chừa vùng an toàn trái/phải, đẩy bảng lên trên bàn phím ảo, chặn kéo từ mép màn hình, chặn vuốt quay lại khi chạy như ứng dụng đã cài (src/viewportGuard.ts).

## Nâng cấp đi dây (0.51.0)
- Dây vẽ trên thiết bị, định tuyến tránh thiết bị và tránh chồng dây (tách làn, cầu vượt, chấm nối), nối liên tiếp, chọn nhiều dây, nhãn tên mạng/tiết diện, bảng đấu dây xuất CSV, kiểm tra đấu dây khi thiết kế (src/wiring/layout.ts, nets.ts, src/ui/WiringDialog.tsx).

## Rẽ nhánh và kéo đoạn dây (0.52.0)
- Kéo từ thân dây ra chân để rẽ nhánh có chấm nối, kéo ô vàng để dời từng đoạn dây, bấm đúp điểm gấp khúc để bỏ (src/wiring/layout.ts: nearestOnWire, moveSegment; src/model/circuit.ts: addTapConnection).

## Cài đặt đi dây gom vào bánh răng (0.52.1)
- Nút bánh răng trên thanh công cụ mở bảng kiểu đi dây, màu, nối liên tiếp, chọn nhiều dây, nhãn, bảng đấu dây.

## Thu phóng cùng hàng thanh công cụ (0.52.2)
- Trên điện thoại, nút thu phóng nằm cùng hàng thanh công cụ, không đè lên nhau.

## iPhone: vùng an toàn trên không tính hai lần (0.52.3)
- Chỉ chừa vùng an toàn phía trên một lần; nền html tối.

## Gom bó dây (0.52.4)
- Xếp làn đều cho các đoạn dây song song chồng nhau (src/wiring/layout.ts: bundleLanes).

## 0.52.5 – Contactor khối phụ hai bên

- Thiết bị `contactor_mc`: 3 cực chính, cuộn A1/A2 phía trên, 4 tiếp điểm phụ ở hai khối bên (13-14, 21-22, 31-32, 43-44).

## 0.52.6 – Gọn thư viện

- Bỏ nhóm Khí nén, Thuỷ lực và mẫu mạch xi lanh khí nén. Thư viện còn 10 nhóm, 180 thiết bị.

## 0.52.7 – Nhãn chân nằm trên dây

- Lớp `PinLabels` vẽ sau `WireLayer` ở cả hai trang và khi xuất ảnh.

## 0.52.8 – Đổi tên chế độ đi dây

- Kéo dây (tự tìm đường) và Vẽ đường (bấm điểm gấp khúc) thay cho Tự động và Thủ công.

## 0.52.9 — Chuyển động nút nhấn và công tắc
- 25 thiết bị nhóm công tắc/nút nhấn: nhấn lún nảy lại, xoay mượt, tiếp điểm trong đóng mở, đèn và khoá cơ.

## 0.52.10 — Tải điện giống thật hơn
- Đèn báo, bóng đèn, đèn ống, còi và 8 động cơ vẽ lại; quay có quán tính, sáng tắt dần, đèn ống chớp, sóng âm của còi.

## 0.52.11 — Khí cụ đóng cắt giống thật hơn (đợt 1)
- 21 thiết bị: tay gạt lò xo, cửa sổ chỉ thị, tiếp điểm bên trong, cầu chì cháy hiện cờ đỏ, tay xoay dao cách ly.

## 0.52.12 — Contactor chuyển động
- Tiếp điểm chính và phụ đóng/hở bằng lưỡi dao có lò xo theo trạng thái cuộn dây; đèn hút sáng dần.

## 0.52.13 — Rơ le chuyển động
- Lưỡi tiếp điểm đổi động, cần TEST, nút RESET nhảy, nút xung trượt, LED sáng dần.

## 0.52.14 — Timer chuyển động
- Kim đếm đỏ theo thời gian mô phỏng, thanh tiến độ timer số.

## 0.52.15 — PLC theo hãng
- Đèn I/Q từng ngõ, PWR/RUN/ERR, công tắc RUN/STOP, thân theo kiểu từng hãng.

## 0.52.16 — Rơ le/contactor còn thiếu
- Lưỡi động cho rơ le áp/dòng/an toàn/mức, contactor vỏ đen; kim pha timer đôi; kim ngược OFF-delay.

## 0.52.17 — PLC chung, mô-đun mở rộng, máy phát xung
- Hình thật hơn, đèn ngõ ra mô-đun, sóng xung; sửa lệch chỉ số đèn khi có mô-đun mở rộng.

## 0.52.18 — Gợi ý chân đối
- Vòng xanh nhấp nháy ở chân đối khi kéo dây.

## 0.52.19 — Truyền động
- 8 thiết bị vẽ lại: servo/bước (trục quay theo góc), driver, khởi động mềm, DOL, sao-tam giác, phanh.

## 0.52.20 — Cảm biến
- 8 cảm biến vẽ lại; vật phát hiện tiến vào, nước dâng, tia laser, cần áp suất; đèn pwr/out theo trạng thái.

## 0.52.21 — Nguồn điện
- Biến áp, bộ nguồn, chỉnh lưu, bộ điều khiển nhiệt, van điện từ vẽ lại; số điện áp ra theo mô phỏng.

## 0.52.22 — Đo lường
- 14 thiết bị đo vẽ lại; 5 đồng hồ kim (V, A, W, Hz, cos φ) có kim quay theo giá trị mô phỏng và số đọc; 9 thiết bị còn lại hiện thông số, chưa mô phỏng số đọc.

## 0.52.23 — Điện tử và bán dẫn
- Vòng màu điện trở theo giá trị, tụ 4 loại, LED 5 màu, mã chip theo loại chọn; chỉ điện trở/biến trở/diode/Zener/LED có mô phỏng DC.

## 0.52.24 — Linh kiện điện tử vẽ như thật
- 16 linh kiện vẽ lại không khung thẻ (electronicArt.ts): chân hàn, vòng màu, LED sáng, TO-3/TO-220, IC DIP.

## 0.52.25 — Đấu nối và Tự động hóa
- 10 thiết bị vẽ lại (connectArt.ts); 6 thiết bị tự động hóa có trạng thái cấp nguồn (đèn PWR, màn sáng); chưa mô phỏng tín hiệu/truyền thông.

## 0.52.26 — PID và bộ chuyển đổi tín hiệu
- PID thật (PV từ đầu dò nhiệt, PID song song, đóng cắt tỉ lệ thời gian, AL1), mô hình lò một bậc; bộ chuyển đổi PT100/K/0-10 V → 4-20 mA / 0-10 V (0-10 V nối được vào AI của PLC).

## 0.52.27 — Contactor chân thực
Đầu cực có lồng kẹp dây + vít chữ thập, thân bóng khối, khe tản nhiệt cho 11 loại contactor. Chỉ thay đổi hình vẽ, không đổi mô phỏng.

## 0.52.28 — HMI cỡ lớn
HMI 320×240, giao diện lớn hơn; nút trên màn hình chưa mô phỏng thao tác.

## 0.52.29 — Menu Dự án trên điện thoại
Menu bám hai mép màn hình nhỏ, chữ xuống dòng, không bị cắt.

## 0.52.30 — Sửa tiếng động cơ
Động cơ dừng không còn phát tiếng chạy.

## 0.52.31 — Xác nhận thay mạch mẫu
Hộp xác nhận đặt đầu menu, luôn nhìn thấy.

## 0.52.32 — Sửa mờ vùng Dynamic Island
Khung app fixed, khoá cuộn trang, dải tối phủ vùng an toàn phía trên.

## 0.52.33 — Khoá thu/phóng trang trên iPhone
Chặn nhúm hai ngón/chạm đúp thu phóng cả trang, tự đặt lại tỉ lệ 1.

## 0.52.34 — Khung iPhone
Ép viewport đúng màn hình, tự chừa vùng an toàn trên, dòng chẩn đoán kích thước ở chân thư viện.
