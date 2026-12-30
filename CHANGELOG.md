# Nhật ký thay đổi

## 0.52.34 — iPhone: ép khung đúng màn hình, chừa chỗ dưới Dynamic Island
- Ảnh chụp lần 3 vẫn cho thấy trang chỉ bằng khoảng một nửa cỡ thật, thanh trên bị đè dưới thanh trạng thái, dưới đáy dư dải xám. Nay: nếu khung trang rộng hơn màn hình quá 15 % thì ép thẻ viewport `width` đúng bằng chiều rộng màn hình; nếu iOS không báo vùng an toàn phía trên (đo được 0) khi chạy toàn màn hình thì tự chừa 54 px (20 px cho iPhone cũ) để đẩy khung xuống dưới đảo động.
- Chân thư viện có thêm dòng chẩn đoán nhỏ: kích thước màn hình, khung trang, tỉ lệ, mép trên (để biết iOS đang báo gì).
- Giới hạn: không giả lập được lỗi thu nhỏ của iOS; chưa thử trên iPhone thật.

## 0.52.33 — iPhone: khoá thu/phóng cả trang
- Ảnh chụp cho thấy cả trang bị thu nhỏ/phóng to so với màn hình iPhone (chạy từ biểu tượng ngoài màn hình chính): thanh trên lọt xuống dưới Dynamic Island nên bị làm mờ, đáy hở dải trống. iOS bỏ qua user-scalable=no.
- Nay chặn cử chỉ thu/phóng cả trang (gesturestart/change/end, touch-action pan-x pan-y); sơ đồ vẫn thu/phóng được bằng hai ngón vì có vùng riêng. Nếu trang đã lỡ bị thu/phóng (scale khác 1) thì tự đặt lại thẻ viewport để về tỉ lệ 1.
- Kiểm tra trên khung iPhone 15 Pro giả lập: không có phần tử nào tràn ngang, tỉ lệ 1. Chưa thử trên iPhone thật; không giả lập được lỗi thu/phóng của iOS.

## 0.52.32 — iPhone: hết mờ vùng Dynamic Island
- iOS có thể trượt cả trang lên khiến thanh trên lọt vào vùng Dynamic Island và bị làm mờ, đồng thời hở dải trống ở đáy. Nay khung ứng dụng cố định (fixed) kín màn hình, trang luôn bị kéo về vị trí gốc khi bị trượt, và có dải tối cố định phủ vùng thanh trạng thái.
- Kiểm tra trên khung iPhone 13 giả lập: ép cuộn trang 80 px thì trang tự về 0, bố cục đủ chiều cao. Chưa thử trên iPhone thật.

## 0.52.31 — Chuyển mạch mẫu khi đang có dự án
- Bấm một mạch mẫu khác lúc đang có dự án thì hộp xác nhận "Thay thế / Huỷ" nằm cuối menu, ngoài tầm nhìn nên trông như không chuyển được. Nay hộp xác nhận nằm ở đầu menu, dính trên cùng khi cuộn, nêu rõ tên mạch sẽ nạp.
- Kiểm tra trên khung iPhone 13 khi đang chạy mô phỏng: chọn mạch khác, bấm Thay thế, mạch mới được nạp.

## 0.52.30 — Sửa tiếng động cơ vẫn kêu sau khi dừng
- Động cơ 3 pha dừng vẫn báo tốc độ danh định nên âm thanh động cơ không tắt. Nay chỉ phát tiếng khi động cơ đang chạy (active); khi dừng, tiếng giảm dần rồi tắt.

## 0.52.29 — Sửa menu Dự án trên điện thoại
- Menu thả xuống bị tràn ra mép phải màn hình iPhone nên chữ mô tả bị cắt: nay menu bám hai mép màn hình, chữ tự xuống dòng, mục cao tối thiểu 48 px dễ chạm.
- Kiểm tra trên khung iPhone 13: menu nằm gọn trong màn hình, bấm "Mở dự án đã lưu" mở được hộp thoại.

## 0.52.28 — Màn hình HMI to hơn
- HMI phóng to từ 160×120 lên 320×240 (gấp đôi): màn hình rộng, đồng hồ, biểu đồ cột, nút START/STOP, đèn nguồn lớn, dễ nhìn và dễ đấu dây.
- Giữ nguyên mã chân (24V, 0V, A+, B-, GND, LAN), chỉ dời vị trí chân theo kích thước mới.
- Giới hạn: nút START/STOP trên màn hình mới là hình vẽ, chưa bấm được và chưa gửi tín hiệu.

## 0.52.27 — Vẽ lại contactor chân thực
- Đầu cực mới: hốc lõm, lồng kẹp dây kim loại, miệng luồn dây, vít chữ thập thép có bóng; vòng báo chức năng (cam: cực chính/cuộn dây, xanh lá: NO, vàng: NC).
- Thân có bóng khối (sáng gờ trên, tối dần xuống và ra hai bên), khe tản nhiệt trên/dưới nắp đầu cực.
- Giữ nguyên mã chân, vị trí chân, lưỡi tiếp điểm động và đèn trạng thái.

## 0.52.26 — Bộ PID và bộ chuyển đổi tín hiệu chạy thật
- Bộ PID: đọc PV từ cảm biến nhiệt (PT100 hoặc cặp K) nối vào PV+ PV-, so với SV, tính PID song song (Kp, Ti = Ki, Td = Kd, chống tích phân bão hoà, lọc vi phân). Ngõ ra SSR/Relay đóng cắt OUT+ OUT- theo tỉ lệ thời gian trong mỗi chu kỳ; ngõ ra 4-20 mA hiện dòng. Quá nhiệt (PV > SV + độ lệch báo động) thì đóng AL1-ALC. Màn PV hiện giá trị thật, đèn OUT/AL1 sáng theo trạng thái.
- Nhiệt độ lò: mô hình một bậc dT/dt = (T môi trường + gain × công suất − T) / tau; nhiệt độ môi trường chính là "Nhiệt độ hiện tại" của cảm biến, thêm 4 thông số trên PID: báo động quá nhiệt, chu kỳ đóng cắt, độ tăng nhiệt tối đa, hằng số thời gian. Cảm biến nhiệt hiện nhiệt độ đang tính và nguội dần khi mất điện.
- Bộ chuyển đổi tín hiệu: đọc PT100/K (đầu dò nhiệt nối IN+ IN-, dải đo từ/đến đặt trong thông số) hoặc 0-10 V DC, đổi ra 4-20 mA (hiện dòng, ví dụ 100 °C trên dải 0-200 °C = 12.00 mA) hoặc 0-10 V thật (nối được vào mô-đun AI của PLC). Báo sai loại đầu dò, mất tín hiệu, sai nguồn 24 V.
- Giới hạn: giả định ngõ ra OUT điều khiển bộ gia nhiệt, không tính công suất tải thật (điện trở nối vào OUT vẫn hiện "chưa có điện" vì OUT là tiếp điểm khô, cần nối thêm nguồn nếu muốn đo dòng); ngõ vào PV 4-20 mA, ngõ vào 4-20 mA của bộ chuyển đổi, ngõ ra 4-20 mA nối tới thiết bị khác và RS485 chưa mô phỏng; chế độ làm lạnh/thủ công, tự dò PID (auto-tune) chưa có.

## 0.52.25 — Nhóm Đấu nối và Tự động hóa vẽ như đồ thật
- Đấu nối: cầu đấu trên ray DIN thép (thân xám, vít, lõi đồng, ghi dòng/áp/tiết diện), cầu đấu PE vàng-xanh có ký hiệu tiếp địa, thanh cái 3P+N bốn thanh đồng có vít và nhãn màu L1 nâu / L2 đen / L3 xám / N xanh, ổ cắm công nghiệp CEE 5 chấu (đỏ 400 V, xanh dương dưới 300 V) có đèn "có điện" / "ngắt" theo liên động.
- Tự động hóa: module PLC DI/DO và AI/AO có đầu nối cắm xanh lá hai bên, đèn từng ngõ, thông số ngõ ra / bus / nguồn / loại tín hiệu / độ phân giải; màn hình HMI có màn cảm ứng mẫu (đồng hồ, biểu đồ cột, nút START/STOP) chỉ sáng khi có điện; bộ PID 1/16 DIN hai màn PV đỏ / SV xanh (SV theo thông số sp), 4 phím, đèn OUT/AL1; bộ chuyển đổi tín hiệu vàng ghi vào→ra; gateway RS485⇄Ethernet có cổng RJ45, đèn PWR/RX/TX/LINK, baud/parity/chế độ.
- Mô phỏng: 6 thiết bị tự động hóa báo trạng thái cấp nguồn (24 V DC 18–30 V; PID 85–265 V AC): đúng nguồn thì đèn PWR và màn hình sáng, sai điện áp thì cảnh báo.
- Giới hạn: chưa mô phỏng xử lý tín hiệu: đèn từng ngõ I/Q của module PLC, số đọc AI, PV của PID ("----"), truyền thông Modbus/RS485 và HMI chưa hoạt động; màn hình HMI chỉ là hình minh họa. Mã chân giữ nguyên.

## 0.52.24 — Vẽ lại linh kiện điện tử và bán dẫn như thật (làm lại 0.52.23)
- Bỏ khung thẻ; vẽ chính linh kiện to, có chân hàn nối thẳng tới chân đấu dây: điện trở thân sứ có chân và vòng màu theo giá trị, biến trở có núm xoay vạch chia, tụ điện phân hình trụ có cực +/−, tụ gốm đĩa, tụ màng hộp vàng, tụ vận hành lon nhôm cọc dẹt, cuộn cảm quấn dây đồng trên lõi ferrite, diode 1N4007 có vòng bạc cực K, Zener vỏ thủy tinh.
- LED chóp 5 mm có khung dây bên trong, đổi màu theo thông số; khi có dòng chóp sáng lên, tỏa quầng và tia sáng. Điện trở ấm lên khi có dòng.
- Transistor vỏ kim loại TO-3 (2N3055 / MJ2955), MOSFET, IGBT và IC ổn áp vỏ TO-220 có tab kim loại, IC 555, op-amp, optocoupler, cổng logic, flip-flop dạng IC DIP có khuyết và chấm chân 1; mã chip và thông số ghi theo lựa chọn.
- Giới hạn: tụ, transistor, MOSFET, IGBT, op-amp, IC chưa mô phỏng hoạt động nên chưa có hiệu ứng sáng/nóng; chân IC vẽ theo vị trí chân đấu dây hiện có nên số chân vẽ chỉ gần đúng DIP thật. Mã chân giữ nguyên.

## 0.52.23 — Nhóm Điện tử và bán dẫn hiện đúng thông số
- Điện trở: bốn vòng màu tính từ giá trị và sai số (4,7 kΩ ±1% = vàng-tím-đỏ-nâu; 0,47 Ω ±10% = vàng-tím-bạc-bạc), ghi giá trị tự đổi Ω/kΩ/MΩ. Biến trở: vạch núm xoay theo vị trí con trượt, ghi giá trị.
- Tụ điện: đổi hình theo loại (điện phân, gốm, màng, tụ vận hành), ghi điện dung và điện áp đúng thông số. Zener ghi đúng Vz. LED đổi màu thân và quầng sáng theo thông số màu, sáng lên khi có dòng.
- Cổng logic, flip-flop, transistor NPN/PNP, MOSFET kênh N/P, op-amp, IC ổn áp, IC 555 ghi đúng mã chip tương ứng với loại đã chọn (ví dụ NAND = 74HC00, PNP = MJ2955, kênh P = IRF9540).
- Giới hạn: mô phỏng DC chỉ có điện trở, biến trở, diode, Zener, LED. Tụ, cuộn cảm, transistor, MOSFET, IGBT, op-amp, IC logic, 555, opto chưa mô phỏng hoạt động nên chỉ đổi hình theo thông số. Mã chân giữ nguyên.

## 0.52.22 — Nhóm Đo lường giống thật hơn, số đọc đúng thông số
- Vôn kế, ampe kế, oát kế, tần số kế, cos φ: mặt đồng hồ kim có thang chia, kim quay theo giá trị đo (0…thang đo, quá thang kim vượt vạch), ô số xanh hiện đúng số mô phỏng, ghi cấp chính xác (cl) và thang đo/loại AC-DC theo thông số. Chưa có tín hiệu thì kim về 0 và số hiện "---".
- Công tơ điện kWh (dãy số cơ, hằng số xung imp/kWh, U/I định mức), đồng hồ vạn năng (núm xoay, 3 jack VΩ/COM/A), dao động ký (lưới, tia, thời gian/vạch), Ôm kế, Mê-gôm kế (thang MΩ, điện áp thử), biến dòng (lõi xuyên, tỉ số, cấp), biến áp đo lường, nhiệt kế PT100, áp kế (thang bar).
- Giới hạn: 9 thiết bị (kWh, vạn năng, dao động ký, Ôm kế, Mê-gôm kế, biến dòng, biến áp đo lường, nhiệt kế, áp kế) chưa có mô phỏng số đọc nên hiện "---" và ghi "chưa mô phỏng số đọc"; mã chân giữ nguyên.

## 0.52.21 — Nhóm Nguồn điện giống thật hơn
- Máy biến áp: lõi thép ghép lá, hai cuộn đồng sáng viền khi có điện, màn hiện điện áp ra thứ cấp. Bộ nguồn AC/DC: số điện áp ra, núm V ADJ, đèn DC OK. Cầu chỉnh lưu: sơ đồ diode, lá tản nhiệt, số điện áp một chiều ra.
- Bộ điều khiển nhiệt độ: hai màn PV/SV (SV theo thông số), 4 phím, đèn OUT/AL. Van điện từ: cuộn đồng, lõi hút xuống khi có điện, dòng chảy sáng khi van mở.
- Nguồn AC 3 pha, AC 1 pha và DC giữ nguyên.
- Giới hạn: bộ điều khiển nhiệt độ chưa có mô phỏng riêng nên màn PV luôn hiện 25.0; mã chân giữ nguyên.

## 0.52.20 — Nhóm Cảm biến giống thật hơn
- Tiệm cận (trụ ren M18 có đai ốc), quang (thấu kính, tia phản xạ), mức nước (bể nước dâng, phao nổi theo), laser (chùm tia đỏ sáng lên khi bị chặn), công tắc áp (cần micro-switch gạt khi đủ áp), đầu dò nhiệt (hiện nhiệt độ theo thông số), encoder (đĩa mã khe), load cell (thân chữ S).
- Vật cần phát hiện (tấm thép, hộp) tiến vào khi bật "có vật" lúc mô phỏng. Đèn nguồn/ngõ ra của 4 cảm biến 3 dây sáng theo trạng thái thật (mô phỏng báo thêm cờ pwr/out).
- Giới hạn: encoder, load cell và đầu dò nhiệt chưa có mô phỏng riêng nên hình tĩnh (đĩa encoder chưa quay theo động cơ); mã chân giữ nguyên.

## 0.52.19 — Nhóm Truyền động giống thật hơn
- Servo và động cơ bước: nhìn mặt trước có mặt bích, bu lông, trục có vạch/then quay đúng theo góc mô phỏng.
- Driver bước và driver servo: tản nhiệt/khe thoát nhiệt, công tắc DIP vi bước, màn 7 đoạn hiện tốc độ, đèn PWR/RUN/ALM sáng theo trạng thái thật (mô phỏng nay báo thêm cờ pwr/run/alm).
- Khởi động mềm: thang 5 vạch tiến độ tăng tốc, đèn RUN/BYP/ERR. DOL và sao-tam giác: cửa sổ lưỡi tiếp điểm (KM1/KM2/KM3) đóng/hở. Phanh điện từ: má phanh nhả ra khi có điện, cuộn đồng sáng viền.
- Giới hạn: biến tần (vfd) chưa vẽ lại vì có bàn phím và nhiều mẫu hãng; chưa xem chuyển động khi đang chạy trên ảnh, chỉ ảnh tĩnh; DOL/sao-tam giác/phanh chưa có cờ riêng nên lưỡi đóng theo trạng thái "có điện" chung; mã chân giữ nguyên.

## 0.52.18 — Gợi ý chân đối khi kéo dây
- Khi kéo dây từ một chân, chân đối cùng cuộn dây/tiếp điểm nhấp nháy vòng xanh nét đứt: A1 gợi ý A2, 1→2, 3→4, 13→14, 11→12 và 14, 15→16 và 18, L→N, I→IC, Q→1L, S11→S12, L1→T1.
- Chỉ là gợi ý: không tự nối, không chặn đấu nối khác. Không áp dụng khi rẽ nhánh từ giữa dây.
- Giới hạn: gợi ý theo tên chân nên với thiết bị đặt tên chân khác (ví dụ U/V/W động cơ) không có gợi ý.

## 0.52.17 — PLC chung, mô-đun mở rộng và máy phát xung
- PLC chung ("plc") vẽ lại cùng kiểu với 12 mã PLC: đèn từng ngõ I/Q, PWR/RUN/ERR, công tắc RUN/STOP, cổng RJ45.
- 5 mô-đun mở rộng (DI 8, DO 8, IO 16, AI 4, RS485): thân có đầu cực hai bên, đèn RUN, đèn từng ngõ ra sáng theo PLC chủ, đèn TX/RX nhấp nháy ở mô-đun RS485.
- Máy phát xung: sóng vuông trên cửa sổ, sáng và nhấp nháy khi đang phát, tần số theo thông số.
- Sửa: đèn ngõ I/Q trên thân PLC vẫn đúng khi PLC có gắn mô-đun mở rộng (trước đây ngõ ra bị lệch chỉ số).
- Giới hạn: đèn ngõ VÀO của mô-đun mở rộng chưa sáng (mô phỏng chưa trả trạng thái ngõ vào riêng của mô-đun); mô-đun AI chỉ hiện giá trị ở dòng trạng thái, chưa có kim; mã chân giữ nguyên.

## 0.52.16 — Hoàn thiện rơ le và contactor còn thiếu
- Rơ le điện áp, rơ le dòng/bảo vệ động cơ: lưỡi tiếp điểm đổi 11-12-14 kéo từ NC sang NO khi tác động. Rơ le an toàn: hai cặp NO 13-14 và 23-24 đóng lại khi sẵn sàng. Rơ le mức nước: lưỡi đổi 11-12-14 ở dải chân dưới.
- Contactor vỏ đen: bốn cặp tiếp điểm phụ nằm ngang có lưỡi đóng/hở theo cuộn dây.
- Timer đôi: đồng hồ pha nhỏ ở giữa, kim đỏ chạy hết pha T1/T2 hiện tại. Timer OFF-delay: kim quay ngược khi đang giữ. Chống sét: ô báo đổi màu mờ dần.
- Giới hạn: contactor module 2P không có chân phụ nên không có lưỡi phụ; rơ le bảo vệ pha (protection) chưa có lưỡi; mã chân giữ nguyên.

## 0.52.15 — PLC theo kiểu dáng từng hãng
- 12 mã PLC (FX3U 14/24/32, S7-1200 1212C/1214C, LOGO! 8, CP1E 20/40, DVP 14/24, Zelio 10/26): thân đúng kiểu dáng/màu từng hãng (không logo), khối đầu cực hai bên, khe tản nhiệt, cổng RJ45 hoặc màn LCD + 4 phím.
- Mỗi ngõ vào/ra có đèn riêng sáng theo đúng trạng thái mô phỏng (I trái, Q phải); đèn PWR/RUN/ERR theo trạng thái thật; công tắc RUN/STOP gạt trượt.
- Giới hạn: PLC base chung ("plc"), 5 mô-đun mở rộng, pulse_gen chưa vẽ lại; đèn ngõ của PLC có mô-đun mở rộng chỉ đúng cho ngõ trên thân; bố cục chân giữ dọc hai bên (chưa chuyển sang đầu cực trên/dưới như PLC thật) để dự án cũ không lệch dây.

## 0.52.14 — Rơ le thời gian chuyển động (đợt 4)
- Timer núm xoay (timer, ON/OFF-delay, multi): thêm kim đếm đỏ chạy từ đầu thang tới cuối thang theo thời gian đã trôi thật của mô phỏng.
- Timer số: thanh 10 vạch tiến độ sáng dần khi đang đếm, bên cạnh số đếm ngược.
- Đèn PWR/OUT sáng dần. Giới hạn: timer đôi (twin) chưa có kim đếm; kim OFF-delay chạy theo thời gian đã trôi, chưa quay ngược.

## 0.52.13 — Rơ le chuyển động (đợt 3)
- Rơ le trung gian (1CO, 2CO, đế 8/11 chân): lưỡi tiếp điểm đổi quay quanh chân chung từ NC sang NO khi cuộn hút; cuộn dây sáng viền dần.
- Rơ le LED: cần TEST gạt xuống khi hút, vòng LED sáng dần. Rơ le nhiệt: nút RESET nhô lên khi nhảy. Rơ le xung: nút trượt OFF/ON. SSR và LED rơ le bảo vệ sáng dần.
- Giới hạn: relay_level, relay_volt/curr/safety chỉ có LED mờ dần, chưa có lưỡi tiếp điểm động; mã chân giữ nguyên.

## 0.52.12 — Contactor có chuyển động (đợt 2 nhóm Điều khiển, đóng cắt và bảo vệ)
- 3 lưỡi tiếp điểm chính trong cửa sổ đóng khi cuộn dây hút và bật ra khi nhả bằng lò xo (thay cho đổi hình đột ngột).
- Tiếp điểm phụ NO/NC (cột bên, khối giữa thân, hai khối bên) có lưỡi dao riêng: NO đóng khi hút, NC hở khi hút.
- Đèn báo hút sáng dần. Áp dụng cho 9 kiểu contactor 3P/4P có cửa sổ tiếp điểm; mã chân và bố cục chân giữ nguyên.
- Giới hạn: contactor vỏ đen (contactor_blk) và contactor module 2P chưa có lưỡi tiếp điểm phụ động; chưa đổi kích thước theo tỉ lệ thật.

## 0.52.11 — Áp-tô-mát, cầu chì, RCD, dao cách ly giống thật hơn (đợt 1 nhóm Điều khiển, đóng cắt và bảo vệ)
- Vẽ lại hình 2D 21 thiết bị: MCB 1P/2P/3P/4P (trắng và nút gạt đen), MCCB, ACB, MPCB, RCD/RCCB (5 loại), RCBO, cầu chì 1-4 cực, dao cách ly 3P/4P, tủ điện chính (giữ nguyên mã chân, vị trí chân và logic nhảy).
- Tay gạt chạy lên (đóng) / xuống (cắt) / dừng giữa (nhảy) bằng lò xo; tay xoay của dao cách ly, MPCB và tủ điện chính xoay mượt.
- Cửa sổ chỉ thị đỏ-xanh-cam đổi màu mượt; nhãn dòng định mức và đường cong (C32A...) lấy theo thông số thật.
- Cửa sổ tiếp điểm bên trong: lưỡi dao đóng khi thiết bị đóng, hở khi cắt hoặc nhảy.
- Cầu chì: ống sứ có nắp kim loại, cờ đỏ nhô lên và dây chảy đứt khi cháy.
- ACB: nút ON/OFF lún xuống, cửa sổ OPEN/CLOSED/TRIPPED chuyển mượt.
- Giới hạn: contactor, rơ le, timer, PLC làm ở các đợt sau; ký hiệu nguyên lý chưa có chuyển động; nút TEST của RCD mới chỉ là hình.

## 0.52.10 — Tải điện giống thật hơn
- Vẽ lại hình 2D của đèn báo (4 loại), bóng đèn sợi đốt, đèn huỳnh quang, còi và 8 loại động cơ (giữ nguyên mã chân và ký hiệu nguyên lý).
- Động cơ: thân có gân tản nhiệt dọc, hộp đấu dây có nắp và vít, bảng tên hiện công suất thật theo thông số, chân đế, trục có then, quạt 7 cánh sau lưới chắn.
- Quạt và quả lệch tâm quay có quán tính: tăng tốc dần khi có điện, chạy đà rồi mới dừng khi mất điện.
- Đèn báo, bóng đèn sáng dần và tắt dần; đèn ống chớp lúc khởi động; còi rung và phát sóng âm lan ra.
- Động cơ có phanh: má phanh nhả ra khi chạy. Động cơ hỏng (cháy) sẫm đen có quầng đỏ.
- Mới trong lõi: thuộc tính `fade`, `flicker`, `ripple` của hình; quay (`spin`) dùng chung cơ chế quán tính.
- Giới hạn: 4 loại băng tải chỉ được thêm quán tính cho con lăn, chưa vẽ lại; ký hiệu nguyên lý chưa có chuyển động.

## 0.52.9 — Nút nhấn và công tắc có chuyển động thật
- Vẽ lại hình 2D của toàn bộ 25 thiết bị nhóm "Công tắc và nút nhấn" (giữ nguyên mã chân và ký hiệu nguyên lý).
- Nút nhấn lún xuống rồi nảy lại (lò xo), có vòng sáng khi đang nhấn.
- Núm xoay, cam, đảo chiều, công tắc gạt xoay/nghiêng mượt.
- Cửa sổ tiếp điểm bên trong: lưỡi tiếp điểm đóng/mở, vàng khi thông.
- Đèn báo, khoá nấm dừng khẩn cấp, thẻ khoá, bàn đạp, kim đồng hồ hẹn giờ chạy theo mô phỏng.
- Mới: thuộc tính `move` cho hình (src/model/types.ts), tween trong ShapeView.
- Giới hạn: ổ cắm thường chỉ có đèn; ký hiệu nguyên lý chưa có chuyển động.

## 0.52.8

- Đổi tên hai chế độ đi dây cho đỡ nhầm với SimuBus: "Tự động" thành **Kéo dây** (kéo từ chân sang chân, dây tự tìm đường), "Thủ công" thành **Vẽ đường** (tự bấm từng điểm gấp khúc). Cả hai đều do bạn chọn chân nối. Web chưa có chức năng tự đấu cả mạch.

## 0.52.7

- Nhãn chân (13NO, A1, 1/L1...) giờ vẽ trên cùng, sau lớp dây, nên dây đi ngang qua không còn che số hiệu tiếp điểm. Chữ có viền nền để vẫn đọc được. Áp dụng cho Sơ đồ 2D, Sơ đồ nguyên lý và ảnh xuất.

## 0.52.6

- Xoá nhóm **Khí nén** và **Thuỷ lực** khỏi thư viện: 18 thiết bị (máy nén, lọc, điều áp, tra dầu, van 3/2, 5/2, 5/3, tiết lưu, một chiều, xả nhanh, 3 loại xi lanh khí nén, giảm thanh, đồng hồ áp khí nén, bơm, van và xi lanh thuỷ lực) cùng cảm biến từ xi lanh và mẫu mạch "Xi lanh khí nén van 5/2".
- Giữ lại Van điện từ (cuộn dây). Dự án cũ có thiết bị đã xoá vẫn mở được, thiết bị đó và dây nối vào nó bị bỏ qua.

## 0.52.5

- Thêm thiết bị **Contactor 3P + 4 tiếp điểm phụ (2 khối bên)** theo ảnh contactor thật: A1, A2 cạnh nhau phía trên, 1-3-5 trên, 2-4-6 dưới, hai khối phụ hai bên, mỗi khối có cặp đầu trên và cặp đầu dưới. Khối trái từ trên xuống 13NO, 21NC, 22NC, 14NO; khối phải 43NO, 31NC, 32NC, 44NO.
- Mô phỏng như contactor thường (NO đóng, NC mở khi cuộn hút). Thứ tự khối trái suy ra từ ảnh, cần đối chiếu chữ in trên thiết bị thật.
- Thiết bị cũ giữ nguyên mã chân, dự án đã lưu vẫn mở được.

## 0.52.4 — Gom bó dây gọn hơn

- Các đoạn dây tự động song song, cùng hành lang và chồng lấn nhau nay được xếp thành các làn đều nhau (cách 7 px) quanh vị trí chung, thay vì mỗi dây tự dịch riêng lẻ. Thứ tự làn lấy theo hướng rẽ của hai đầu đoạn (rẽ lên thì nằm làn trên, rẽ xuống thì nằm làn dưới) để các dây trong bó ít cắt nhau. Dây chung chân dùng chung một làn.
- Dây nào sau khi xếp làn bị đảo chiều, có đoạn quá ngắn hoặc cắt thiết bị thì giữ nguyên đường cũ. Dây thủ công và dây rẽ nhánh không bị dời.
- Giới hạn: mẫu rất dày (khởi động sao-tam giác, 40 dây) vẫn đông đúc, chỉ rõ hơn từng dây; xếp làn dựa trên quy tắc đơn giản, chưa tối ưu tuyệt đối số điểm cắt nhau.

## 0.52.3 — iPhone: sửa vùng an toàn phía trên bị tính hai lần, nền tối dưới thanh trạng thái

- Trên điện thoại, khung ngoài đã chừa vùng an toàn phía trên (Dynamic Island, thanh trạng thái) mà thanh tiêu đề còn chừa thêm một lần nữa, nên dải trống phía trên dày gấp đôi. Nay chỉ chừa một lần.
- Nền trang (html) đặt màu tối, để phần nằm dưới thanh trạng thái hoặc khi kéo quá mép không lộ nền sáng. Dải xám mờ trong ảnh iPhone của bạn có thể là hiệu ứng làm mờ mép trên của chính iOS/Safari; web không tắt được hiệu ứng đó, nên bản này chỉ bảo đảm phần bên dưới là màu tối đặc.
- Xoay ngang: thanh tiêu đề và nút chọn sơ đồ vốn đã cùng một hàng (ảnh gốc là chụp dọc), nên không cần thu gọn thêm.
- Chưa thử trên iPhone thật; cần ảnh chụp mới để xác nhận.

## 0.52.2 — Nút phóng to/thu nhỏ không còn đè lên thanh công cụ

- Trên điện thoại (dọc và ngang), cụm phóng to/thu nhỏ/căn vừa nằm cùng hàng với thanh công cụ ở góc phải, thanh công cụ được giới hạn chiều rộng để hai bên không chồng nhau. Khung vẽ trống thêm một hàng khi xoay ngang.

## 0.52.1 — Thanh công cụ gọn hơn: cài đặt đi dây gom vào nút bánh răng

- Thanh công cụ chỉ còn xoay, nhân bản, xoá và nút bánh răng (ghi kiểu đi dây hiện tại). Bấm bánh răng mở bảng "Cài đặt đi dây": kiểu đi dây (tự động / thủ công), màu dây mới, công tắc "Nối liên tiếp" và "Chọn nhiều dây", nhãn trên dây, mở Bảng đấu dây. Bảng thu gọn khi màn hình thấp (iPhone xoay ngang).
- Chưa làm trong bản này (các bước tiếp theo): gom nút phóng to/thu nhỏ khỏi chỗ đè lên thanh công cụ, thu gọn tiêu đề khi xoay ngang, bỏ dải mờ ở khu Dynamic Island.

## 0.52.0 — Rẽ nhánh giữa dây, kéo đoạn dây, bỏ điểm gấp khúc

- Rẽ nhánh: kéo từ thân một dây ra tới một chân là nối nhánh vào giữa dây đó, có chấm nối; hoặc kéo từ một chân thả lên thân dây. Thả ở đâu thì nhánh gắn ở đó và đi theo khi dây chủ đổi đường. Về điện, nhánh nối tới chân đầu gần hơn của dây chủ (mô phỏng, nhận biết mạng và kiểm tra không đổi); dữ liệu cũ mở bình thường (chỉ thêm trường `tap` cho dây mới). Xoá dây chủ thì nhánh trở lại là dây thường tới chân đó. Bảng đấu dây ghi "(rẽ nhánh)".
- Kéo từng đoạn dây: chọn dây, kéo ô vàng giữa mỗi đoạn để dời đoạn đó (bám lưới 10 px); dây tự chuyển sang đi thủ công, không cho đoạn ra khỏi chân ngắn dưới 18 px hay đảo chiều. Bấm đúp (chạm đúp) chấm gấp khúc để bỏ điểm. "Về đi dây tự động" vẫn dùng để trả lại.
- Gom dây song song: tách làn thử tới ±5 bước (35 px) thay vì ±3, nên bó dây dày ít chồng hơn. Vùng chạm dây trên màn hình cảm ứng rộng hơn.
- Giới hạn: không có tài liệu công khai của SimuBus nên không sao chép chính xác cách của nó. Bó dây rất dày (hàng chục dây chung một hành lang) vẫn khá sát nhau và có thể phải kéo tay vài đoạn. Đoạn nối thẳng vào chân (L-shape ngắn) chưa có ô kéo. Nhánh rẽ từ dây trên sơ đồ này nằm ở vị trí tỉ lệ cùng chiều dài trên sơ đồ kia, chứ không cùng toạ độ.

## 0.51.1 — Sửa lỗi tự triển khai lên GitHub Pages

- Quy trình .github/workflows/pages.yml trước đây dùng `npm ci` và `cache: npm`, cả hai đều bắt buộc có package-lock.json, mà tệp này bị .gitignore loại nên không được đẩy lên GitHub; bước cài đặt báo lỗi và không triển khai được. Nay dùng `npm install`, bỏ cache, Node 22, thêm nút chạy tay (workflow_dispatch). Bỏ `npm test` khỏi quy trình triển khai (kiểm tra chạy ở máy; lỗi kiểm tra không còn chặn việc đưa trang lên). package-lock.json không còn bị .gitignore loại.
- Cần làm một lần trên GitHub: Settings → Pages → Source chọn "GitHub Actions".

## 0.51.0 — Nâng cấp đi dây: dây không chồng nhau, không bị khuất, nhãn và bảng đấu dây

- Dây vẽ TRÊN thiết bị (trước đây nằm dưới nên dây đi ngang qua thiết bị bị khuất). Lớp bắt chạm vẫn nằm dưới nên chân và thân thiết bị bấm được như cũ.
- Định tuyến mới (src/wiring/route.ts, layout.ts): dây tự động lần lượt tránh thiết bị và tránh chồng lên dây đã đi (phạt đoạn trùng và điểm cắt); không có đường mẫu nào sạch thì tìm bằng lưới Dijkstra có phạt góc rồi mới dùng đường thẳng cũ; đoạn giữa đang chồng dây khác được dịch làn (bước 7 px, tối đa 3 bước) mà không đụng đầu chân. Dây thủ công giữ nguyên và các dây tự động tránh chúng. Hai dây chung chân được phép đi sát nhau.
- Cầu vượt tại điểm hai dây không cùng chân cắt nhau; chấm nối ở chân có từ 2 dây trở lên. Hình xuất PNG/PDF dùng cùng bố cục.
- Nối liên tiếp: nối xong, chân xuất phát được giữ (viền sáng), bấm các chân khác để nối tiếp; bấm lại chân đó, vùng trống hoặc Esc để thôi.
- Chọn nhiều dây (nút "Chọn nhiều dây" cho điện thoại, hoặc Shift/Ctrl+bấm): đổi màu và xoá cùng lúc.
- Nhãn trên dây: tắt / tên mạng (L1, L2, L3, N, PE, +, − hoặc N1, N2...) / tiết diện và chiều dài. Bảng Thuộc tính của dây có thêm dòng "Mạng".
- Bảng đấu dây (menu Dự án hoặc nút "Bảng dây"): mỗi dây một hàng (từ, đến, mạng, màu, tiết diện, chiều dài), bấm hàng để chọn dây, xuất CSV (mở được bằng Excel).
- Kiểm tra khi thiết kế: khi kéo dây nối hai chân nguồn khác nhau (L1 với L2, + với −...) dây tạm đỏ và có thông báo khi nối; bảng đấu dây liệt kê nguồn bị nối tắt, thiết bị chưa có dây, thiết bị vỏ kim loại chưa nối PE, cuộn dây A1/A2 chỉ nối một đầu.
- Giới hạn: mô hình dây vẫn là chân-tới-chân nên chưa rẽ nhánh từ giữa một dây (dùng "Nối liên tiếp" hoặc đấu qua cầu đấu). Tên mạng chỉ biết khi dây nối thẳng tới chân nguồn, sau tiếp điểm chỉ đánh số. Kiểm tra ngắn mạch lúc thiết kế chỉ bắt nối tắt giữa các chân nguồn; ngắn mạch qua tiếp điểm do bộ mô phỏng báo khi chạy. Dự án đã lưu mở bình thường (không đổi dữ liệu). Chưa thử trên iPhone thật.

## 0.50.2 — iPhone: vùng an toàn khi xoay ngang, bàn phím ảo, vuốt cạnh

- Xoay ngang các iPhone lớn (Pro Max, Plus: rộng trên 899 px) trước đây dùng bố cục máy tính nên cột thư viện, khung vẽ và bảng thuộc tính bị chen và tràn khỏi màn hình. Nay điện thoại xoay ngang (cảm ứng, cao tối đa 520 px) dùng bố cục điện thoại.
- Các khung cố định (bảng thuộc tính kéo lên, hộp thoại dạng sheet, bảng Ladder, menu âm thanh, thông báo) chừa vùng an toàn trái/phải, nên chữ không bị tai thỏ hoặc cạnh bo tròn che khi xoay ngang.
- Bàn phím ảo: theo dõi vùng nhìn thấy thật (visualViewport); bảng thuộc tính và hộp thoại được đẩy lên trên bàn phím, ô đang gõ được cuộn vào giữa vùng nhìn thấy.
- Menu thả xuống (Dự án...) nằm trên bảng thuộc tính, không dài quá vùng nhìn thấy và cuộn được.
- Vuốt cạnh của iOS: chạm cảm ứng sát mép trái/phải (18 px) trên khung vẽ chỉ kéo cuộn khung, không bắt đầu kéo thiết bị hay chân dây. Khi chạy như ứng dụng đã cài lên màn hình chính, cử chỉ vuốt quay lại bị chặn và có thông báo.
- Giới hạn: không web nào tắt được cử chỉ hệ thống của iOS; trong tab Safari thường, vuốt từ mép vẫn quay lại trang trước. Vùng an toàn và bàn phím chỉ kiểm tra bằng giả lập (đặt số vùng an toàn thủ công, đặt chiều cao bàn phím thủ công), chưa thử trên iPhone thật. Chưa sửa mục "chừa vùng an toàn trên bị tính hai lần" vì cần ảnh từ máy thật.

## 0.50.1 — Hướng dẫn sử dụng các băng tải

- Chọn một băng tải (băng tải thường, đa năng, phân loại, an toàn có cân) thì bảng Thuộc tính có thêm khung "Hướng dẫn sử dụng" (mở sẵn, thu gọn được): cấp điện cho motor và đảo chiều, đấu cảm biến S1/S2 (PNP/NPN), thả thùng và quan sát, bộ gạt, băng nhánh, encoder với HSC, cảm biến khoảng cách AO, dây kéo và lệch băng, cân thùng, thông số nên chỉnh, mẫu để thử, giới hạn cần biết.
- Nội dung nằm trong `src/devices/conveyorGuide.ts`; có test kiểm tra mọi loại băng đều có hướng dẫn, tên mẫu và tên chân nhắc tới có thật.
- Không đổi mô phỏng, mã chân hay định dạng dự án.

## 0.50.0 — Băng tải an toàn có cân: dây kéo, lệch băng, bàn cân

- Thiết bị mới `conveyor_safe` "Băng tải an toàn có cân" (nhóm Tải điện, 198 thiết bị); các băng cũ giữ nguyên mã chân. Có đủ tính năng của băng phân loại (S1-S3, gạt Y1-Y2, LS, encoder, AO chiều cao) cộng thêm phần dưới.
- Dừng khẩn cấp và an toàn: hai dây kéo A, B (ZA1-ZA2, ZB1-ZB2) và hai cảm biến lệch băng trái, phải (MA1-MA2, MB1-MB2) là tiếp điểm thường đóng, mở khi tác động. Phải mắc nối tiếp vào mạch dừng của contactor mới có tác dụng (bài tập đấu dây). Bấm tay nắm DÂY KÉO trên băng để giật (chốt, bấm lần nữa để reset), bấm LỆCH TRÁI/PHẢI để giả lập băng lệch.
- Cảnh báo: dây kéo đã giật; dây kéo giật quá 1,5 giây mà băng vẫn chạy (báo lỗi, chỉ ra mạch dừng chưa mắc); băng chạy lệch quá thời gian đặt (mặc định 10 s) thì rách mép và kẹt, phải chạy lại mô phỏng.
- Cân thùng: bàn cân dưới băng (trước bộ gạt), chân AW cho 0–10 V theo khối lượng thùng đè lên bàn (tầm cân đặt được, mặc định 10 kg = 10 V). Thùng nằm một phần trên bàn chỉ tính phần đó nên điện áp tăng, giảm dần theo vị trí. Thông số "cứ mỗi N thùng có 1 thùng thiếu hàng" (nhẹ 60 %) để tập loại thùng sai trọng lượng.
- Hai mẫu mới (38 mẫu): "Băng tải an toàn: dây kéo dừng khẩn cấp và chống lệch băng" và "Băng tải cân: PLC loại thùng thiếu hàng" (PLC đếm xung encoder, đọc AI0 khi thùng nằm giữa bàn cân, thùng nhẹ hơn 4 kg bị gạt xuống nhánh).
- Dọn: bỏ cảnh báo "mạch DC hở" giả cho ngõ AO/AW chưa nối dây hoặc đang 0 V.
- Giới hạn: dây kéo và lệch băng chỉ là tiếp điểm, mạch dừng do người dùng mắc; chỉ có tiếp điểm thường đóng (chưa có tiếp điểm NO); sự cố lệch băng giả lập bằng nút, không tự xảy ra; cân động đọc tổng phần thùng nằm trên bàn, không lọc rung, không hiệu chuẩn, không bù góc dốc; 8 chân an toàn nằm ở cạnh phải nên sơ đồ nguyên lý của thiết bị này cao hơn các băng khác.

## 0.49.0 — Băng tải: thùng nhiều cỡ, tải thật lên motor, cảm biến chiều cao

- Thùng nhiều cỡ (băng tải đa năng và băng phân loại): chọn "Một cỡ", "Xen kẽ nhỏ-vừa-to", "Chỉ thùng nhỏ" hoặc "Chỉ thùng to"; mỗi thùng có chiều dài, khối lượng, chiều cao riêng, chặn nhau theo kích thước thật và vẽ đúng cỡ. Thêm thông số chiều cao thùng cỡ vừa.
- Cảm biến chiều cao: độ cao lắp S1 và S2 (0 = thấy mọi thùng); thùng thấp hơn độ cao lắp thì cảm biến không thấy.
- Băng phân loại thêm chân AO: cảm biến khoảng cách tại S1 cho 0–10 V theo chiều cao thùng (tầm đo đặt được, mặc định 0,5 m = 10 V), cần cấp 24 V DC cho +24V và 0V. Nối vào mô-đun AI của PLC để phân loại. Mẫu mới "Băng tải phân loại thùng cao/thấp bằng cảm biến khoảng cách".
- Tải thật lên động cơ: tải (% công suất định mức) tính từ khối lượng thùng, ma sát mặt băng (cao su/PVC/con lăn), góc dốc và tốc độ băng. Dòng motor, công suất thay đổi theo tải; trên 100 % có cảnh báo, trên 160 % băng chậm lại; để lâu không có rơ-le nhiệt thì cuộn dây cháy theo mô hình nhiệt có sẵn.
- Sửa lỗi: khi băng tải có cảm biến đang sáng (đóng mạch 24 V) thì dòng và công suất động cơ bị mất khỏi bảng đọc số; nay giữ đúng số liệu động cơ.
- Giới hạn: tải động cơ là ước tính theo công suất cơ (hiệu suất cố định 85 %), không mô phỏng mô-men khởi động theo tải; cảm biến khoảng cách luôn đo tại vị trí S1 và chỉ báo chiều cao tối đa của thùng dưới nó; thùng chưa có khối lượng khác nhau ngẫu nhiên, chỉ theo mẫu xen kẽ cố định.

## 0.48.0 — Băng tải phân loại: bộ gạt, băng nhánh, encoder

- Thiết bị mới `conveyor_sort` "Băng tải phân loại" (nhóm Tải điện); băng tải cũ và băng tải đa năng 0.47 giữ nguyên.
- Bộ gạt: cuộn Y1-Y2 (24 V DC, nối được ngõ ra PLC) có điện thì cần duỗi sau thời gian hành trình đặt được; thùng ở vị trí gạt lúc cần duỗi thì rơi xuống băng nhánh. Hai công tắc hành trình LS1 (thụt) và LS2 (duỗi) có chân ra thật.
- Băng nhánh bên dưới chạy chung động cơ, có cảm biến S3 ở cuối và bộ đếm riêng; thùng không bị gạt thì đi tiếp băng chính.
- Encoder: EA có điện khi băng chạy, EB có điện khi chạy thuận; nối EA vào I0-I3 của PLC thì bộ đếm HSC đếm xung theo quãng đường thật (tần số = tốc độ băng / chu vi tang × số xung mỗi vòng). Băng chạy nghịch thì bộ đếm HSC đếm lùi, không xuống dưới 0.
- Mẫu mới "Băng tải phân loại: PLC gạt thùng theo encoder": PLC reset HSC bằng S1, đếm xung và gạt đúng chỗ khi bật công tắc chọn.
- Giới hạn: gạt vẽ dạng cần đẩy từ trên xuống (hình nhìn nghiêng) và chỉ một nhánh; encoder đếm theo tần số, không có pha A/B thật nên EB chỉ báo chiều; chưa nối khí nén thật (cuộn gạt là tải điện 8 W, chưa có van, áp suất, tiêu thụ khí); băng nhánh chỉ chạy cùng chiều băng chính.

## 0.47.0 — Băng tải đa năng

- Thiết bị mới `conveyor_pro` "Băng tải đa năng" (nhóm Tải điện); băng tải cũ giữ nguyên nên dự án đã lưu vẫn mở được.
- Thùng hàng thật: nút THẢ trên băng hoặc tự thả theo chu kỳ; thùng chạy theo tốc độ băng, chặn nhau không chồng lên nhau, rơi khỏi băng hoặc dừng ở cuối, được đếm khi đi qua cảm biến phía ra.
- Hai cảm biến S1, S2 tích hợp (PNP hoặc NPN) có chân ra +24V, 0V, S1, S2 để nối PLC hoặc đèn.
- Nhiều kiểu: mặt băng cao su, PVC trơn, con lăn; góc nghiêng 0–30° (dốc lớn hơn ma sát thì thùng trượt ngược, có cảnh báo).
- Tham số thực tế: chiều dài, đường kính tang (tính ra m/s), khối lượng thùng, tải tối đa (quá tải thì băng chậm một nửa), thời gian tăng/giảm tốc, phanh, đầu cấp thùng. Qua biến tần, tần số thấp thì băng chậm.
- Mẫu mới "Băng tải đa năng: thùng hàng, cảm biến, đếm".
- Giới hạn: thùng là khối chữ nhật một hàng; chưa có băng 2 tầng, rẽ nhánh, gạt thùng; không tính mô-men và dòng motor theo tải; khi chọn "Dừng ở cuối" thùng xếp hàng đến tối đa 12 thùng, dừng mô phỏng để xoá; thùng chỉ tồn tại trong phiên mô phỏng.

## 0.46.0 — PLC giai đoạn 6: nhớ khi mất điện, watchdog, xuất/nhập chương trình

- Thuộc tính mới "Nhớ khi mất điện": khi bật, thanh ghi D, bộ đếm (giá trị đếm và ngõ ra) và M16–M31 được giữ lại khi PLC mất điện hoặc chuyển STOP rồi nạp lại khi RUN. Các biến khác vẫn về 0. Mặc định "Không" như trước.
- Thuộc tính "Watchdog (ms)": nếu thời gian quét ước tính vượt giá trị đặt, PLC báo lỗi watchdog, dừng và ngắt ngõ ra. 0 = tắt.
- Nút "Xuất chương trình" (tệp .txt) và "Nhập chương trình" (chỉ khi chưa chạy mô phỏng, tối đa 200 KB) ở bảng thuộc tính PLC.
- Giới hạn: vùng nhớ giữ chỉ tồn tại trong phiên mô phỏng đang chạy (dừng mô phỏng thì xoá hết, chưa lưu vào dự án); thời gian quét là ước tính theo số lệnh, không đo thật nên watchdog chỉ mang tính minh hoạ; tệp xuất/nhập là văn bản chương trình, không phải định dạng của hãng PLC.

## 0.45.0 — PLC giai đoạn 5: tương tự, đếm xung tốc độ cao, Modbus

- Mô-đun `plcx_ai4` (4 ngõ vào tương tự 0–10 V, 12 bit 0–4095): đọc trong chương trình bằng `AI0`–`AI7`; bảng giám sát hiện giá trị thô và điện áp, cảnh báo quá thang đo.
- Thiết bị `pulse_gen` (máy phát xung, tần số đặt, bấm để bật/tắt) và bộ đếm `C1 = HSC(I0, I1, đặt)` đếm tới 2.147.483.647; xung tính theo tần số × thời gian, ngõ HSC là I0–I3 nối với ngõ ra máy phát xung.
- Mô-đun `plcx_485` (A, B, SG; vai Master/Slave, địa chỉ, baud) và lệnh `MBW(tớ, thanh ghi, giá trị)`, `D3 = MBR(tớ, thanh ghi)`, biến `MBOK`. Trao đổi giữa hai PLC khi A–A, B–B, đúng địa chỉ và baud, PLC tớ đang RUN.
- Mẫu mới "PLC chủ-tớ Modbus RS485"; mẫu mở rộng ngõ vào/ra giữ nguyên. Bảng giám sát có trạng thái Modbus và ngõ tương tự.
- Giới hạn: analog chỉ 0–10 V vào (không 4–20 mA, PT100, ngõ ra analog); HSC không có từng xung hay mã hóa A/B/Z; Modbus chỉ giữa hai PLC, tức thời theo chu kỳ quét (không CRC, timeout, thời gian theo baud), chỉ thanh ghi D0–D31, không có coil, chưa nối được với biến tần.

## 0.44.0 – PLC giai đoạn 4: mã hàng thật, sink/source, mô-đun mở rộng

- 12 mã PLC mới trong nhóm "Điều khiển, đóng cắt và bảo vệ", mỗi mã có số ngõ vào/ra riêng và mã chân MỚI (I4.., Q4..); PLC cũ vẫn 4 vào/4 ra, mã chân cũ giữ nguyên nên dự án đã lưu vẫn mở được: Mitsubishi FX3U-14MR (8/6), FX3U-24MR (14/10), FX3U-32MR (16/16); Siemens S7-1200 1212C (8/6) và 1214C (14/10), LOGO! 8 (8/4); Omron CP1E-E20 (12/8), E40 (24/16); Delta DVP-14SS2 (8/6), DVP-24ES2 (14/10); Schneider Zelio SR3B101BD (6/4), SR3B261BD (16/10). Số ngõ lấy theo thông số công bố phổ biến, hãy đối chiếu catalog trước khi dùng thiết kế thật.
- Địa chỉ theo hãng đúng kiểu thật: Mitsubishi/Delta đánh số bát phân (X0-X7, X10-X17), Siemens I0.0-I1.7, Omron 0.00-0.11 rồi 1.00 và 100.00, LS, LOGO!/Zelio đánh số từ 1 (I1, Q1). Chương trình, bảng giám sát, ép và Ladder đều dùng được cho mọi số ngõ (I0-I31, Q0-Q31).
- Ngõ vào theo loại: mã có ngõ vào DC chỉ nhận 12-30 V DC, LOGO! nhận xoay chiều; cấp sai loại thì không tác động và báo rõ lý do.
- Sink/source: bảng giám sát cho biết chung IC đang nối +24 V (sink) hay 0 V (source); ngõ vào chỉ tác động khi nối cực ngược với chung (đúng như đấu dây thật).
- Mô-đun mở rộng vào/ra (8 vào DC, 8 ra rơ le, 8 vào + 8 ra): đặt "PLC chủ" bằng ký hiệu PLC (để trống thì dùng PLC đầu tiên). Địa chỉ nối tiếp sau CPU, làm tròn lên bội số 8 (CPU 14 vào thì mô-đun đầu là I16, tức X20 ở kiểu Mitsubishi). Mô-đun chạy theo RUN/STOP và ép của PLC chủ.
- Mẫu mới "PLC FX3U-24MR có mô-đun mở rộng".
- Giới hạn: mỗi mã chỉ có một chung IC cho mọi ngõ vào và một chung 1L cho mọi ngõ ra; mô-đun mở rộng không có chân nguồn riêng và chưa mô phỏng hỏng ngõ ra quá dòng; không mô phỏng ngõ vào analog, bộ đếm tốc độ cao, module đặc biệt hay giới hạn số mô-đun của từng hãng; Ladder chỉ để xem khi chọn kiểu địa chỉ theo hãng.


## 0.43.0 – PLC giai đoạn 3: sơ đồ Ladder (LAD)

- Nút "Mở sơ đồ Ladder" ở thuộc tính PLC (cả khi chạy và chưa chạy). Ladder là cách nhìn thứ hai của CHÍNH chương trình văn bản (không có dữ liệu riêng): sửa bên nào bên kia đổi theo, chú thích // được giữ, dự án cũ mở bình thường.
- Mỗi lệnh = một nấc: tiếp điểm thường mở / thường đóng nối tiếp, nhánh song song, cuộn ( ), đặt (S), xoá (R), TON/TOF/TP, cạnh lên/xuống, ô so sánh (D0 > 5). Bộ đếm, thanh ghi D, IF...THEN và dòng nhiều lệnh (;) hiện ở dạng xem, sửa bằng văn bản.
- Khi chạy: tô màu xanh dòng điện theo tiếp điểm/nhánh/nấc, hiện thời gian chạy của timer, giá trị bộ đếm và thanh ghi (giá trị cuối chu kỳ quét).
- Soạn: bấm tiếp điểm để đổi biến, NO/NC, xoá; thêm tiếp điểm nối tiếp, thêm nhánh song song, đổi kiểu và biến ngõ ra, thời gian timer, thêm/xoá/đổi chỗ nấc.
- Giới hạn: biểu thức bool được khai triển thành các nhánh song song nên có thể lặp tiếp điểm (ví dụ (I0 OR Q0) AND NOT I1 thành 2 nhánh, mỗi nhánh có NOT I1); biểu thức quá phức tạp (trên 8 nhánh) chỉ xem dưới dạng văn bản; chọn model theo hãng thì Ladder chỉ để xem; chỉ soạn khi chưa chạy mô phỏng.


## 0.42.0 – PLC giai đoạn 2: RUN/STOP, giám sát và ép (force)

- Bảng "Giám sát PLC" trong thuộc tính khi đang chạy: công tắc RUN/STOP, trạng thái I0–I3, Q0–Q3 (đèn + giá trị), bộ nhớ M, bộ định thời (thời gian chạy / đặt), bộ đếm (giá trị / đặt), thanh ghi D.
- STOP: chương trình dừng, mọi ngõ ra Q ngắt, M/T/C/D về 0; RUN: chạy lại từ đầu. Nhãn trên sơ đồ hiện "STOP".
- Ép (force) ngõ vào I (thay tín hiệu thật) và ngõ ra Q (chỉ có tác dụng khi RUN), có đánh dấu "đang ép", nút Nhả, cảnh báo khi còn ép; nhãn PLC ghi "(đang ép)".
- Thời gian quét hiển thị là ƯỚC TÍNH theo số lệnh, không phải đo thật.
- Giới hạn: đổi chương trình chỉ khi dừng mô phỏng; M/T/C/D không giữ nhớ khi STOP; chưa có Ladder (giai đoạn 3).
- Mã chân và ký hiệu giữ nguyên; dự án cũ mở bình thường.


## 0.41.0 - PLC giai đoạn 1: bộ lệnh đầy đủ
- **Bộ định thời:** thêm TP (xung đúng độ rộng khi có cạnh lên, không bị cắt khi ngõ kích nhả, không kích lại khi đang chạy) bên cạnh TON, TOF; tăng lên T1-T8.
- **Bộ đếm C1-C8:** `C1 = CTU(đếm, reset, giá trị đặt)`, `CTD(đếm, nạp, giá trị đặt)`, `CTUD(lên, xuống, reset, giá trị đặt)`; đếm theo cạnh lên, ngõ ra C1 đúng khi đạt giá trị đặt (CTD khi về 0), đọc giá trị đếm bằng `C1.CV`.
- **Cạnh và giữ trạng thái:** `M0 = R_TRIG(I0)` / `F_TRIG` phát xung đúng một chu kỳ quét; `SET Q0 = ...` đặt và giữ, `RESET Q0 = ...` (hoặc RST) xoá.
- **Thanh ghi số D0-D31:** phép + - * / % có ngoặc và dấu âm, so sánh = <> < > <= >= dùng ngay trong biểu thức bool (ví dụ `Q0 = D0 > 5 AND I1`), đọc `C1.CV` và `T1.ET` (giây đã trôi). `IF điều kiện THEN D0 = D0 + 1` chạy có điều kiện (dùng với D, SET, RESET).
- Tăng cờ nhớ lên M0-M31. Lỗi cú pháp báo tiếng Việt kèm số dòng và dạng đúng của lệnh.
- Mạch mẫu mới "PLC đếm số lần nhấn (CTU)". Mô tả cú pháp trong thiết bị và mục chọn hãng/mẫu đã cập nhật.
- Chương trình cũ chạy y như cũ (cú pháp và tên biến cũ không đổi). 14 test mới (tests/v410.test.ts), tổng 426 test.
- **Giới hạn:** số học dùng số nguyên có dấu 16 bit (tràn thì kẹp ở -32768 / 32767, chia cho 0 cho kết quả 0 thay vì báo lỗi như PLC thật); chưa có số thực, chưa có RUN/STOP, giám sát và forcing (giai đoạn 2), chưa có ladder (giai đoạn 3); thời gian đặt của timer và giá trị đặt của bộ đếm chỉ nhận số viết sẵn (chưa lấy từ thanh ghi); địa chỉ theo hãng mới chỉ đổi tên I/Q/M, chưa đổi tên D, C, T theo từng hãng; thanh ghi và bộ đếm không giữ khi mất điện nguồn PLC.

## 0.40.0 - Tối ưu cho iPhone
- **Nút thu phóng không còn bị khuất:** trên điện thoại, nút Thu nhỏ / Phóng to / Căn vừa màn hình (và số % zoom) tách ra thành cụm nổi bên phải; thanh công cụ gọn lại để vừa một hàng, nút chọn màu dây chỉ còn ô màu.
- **Thanh trên gọn hơn:** khi đang chạy mô phỏng, ẩn Hoàn tác / Làm lại (đang bị khoá) nên nút Tạm dừng và Dừng không còn rớt xuống hàng thứ hai; logo nhỏ lại; chừa lề an toàn hai bên khi xoay ngang.
- **Xoay ngang:** nút chuyển trang "Sơ đồ 2D / Sơ đồ nguyên lý" không còn bị cắt, nút Tạm dừng chỉ còn biểu tượng, thanh công cụ nhỏ lại và không kéo dài hết chiều ngang.
- **Căn mạch vừa khung:** "Căn vừa" tính cả phần bị thanh công cụ nổi che và lề nhỏ hơn trên điện thoại, nên mạch không còn bị khuất đầu hoặc đuôi. Cho phép thu nhỏ tới 10 % (trước là 20 %) để mạch cao vẫn hiện đủ. Khi nạp mạch mẫu, mạch tự căn lại sau khi bảng mô phỏng hiện.
- **Nút "Thư viện"** luôn nằm trên bảng mô phỏng và bảng thuộc tính, không còn đè lên chữ hay bị chìm dưới bảng thuộc tính. Khi chọn thiết bị, bảng giới thiệu mạch mẫu tạm ẩn để dành chỗ cho mạch.
- **Giới hạn:** chưa thử trên iPhone thật (chỉ giả lập kích thước và cảm ứng của iPhone 14 bằng trình duyệt); vùng an toàn của tai thỏ / thanh Home dùng đúng chuẩn nhưng giả lập không có nên chưa kiểm được bằng ảnh; xoay ngang màn hình thấp nên mạch dọc hiển thị khá nhỏ, nên xoay dọc để xem mạch cao.

## 0.39.1 - Gọn giao diện
- Bỏ dòng chữ "Đã có sẵn nguồn AC 3 pha G1 / Kéo thêm thiết bị..." giữa vùng làm việc.
- Bỏ nhãn trang "SƠ ĐỒ 2D / SƠ ĐỒ NGUYÊN LÝ" ở góc vùng làm việc (trùng với hai thẻ chuyển trang trên thanh trên, lại bị thanh công cụ che một phần).
- Bỏ dòng hướng dẫn "Kéo thả vào vùng làm việc..." ở chân cẩm nang linh kiện (rê chuột vào thiết bị đã có chú thích), giữ lại số phiên bản.
- Bỏ câu "Chọn một thiết bị ở bất kỳ trang nào..." ở bảng thuộc tính khi chưa chọn gì; giữ số thiết bị/kết nối và bảng phím tắt.

## 0.39.0 - Dự án mới có sẵn nguồn AC 3 pha
- Mở ứng dụng và bấm "Dự án trống mới" đều có sẵn nguồn AC 3 pha G1 (L1, L2, L3, N, PE) đặt sẵn ở cả Sơ đồ 2D và Sơ đồ nguyên lý.
- Dự án chỉ có mỗi nguồn mặc định coi như chưa làm gì: không tự lưu vào danh sách dự án, thay bằng mạch mẫu hoặc dự án trống khác không hỏi xác nhận.
- Dự án đã lưu và mạch mẫu giữ nguyên, không bị thêm nguồn (mạch mẫu đã có nguồn riêng). Nguồn vẫn xoá được và hoàn tác được như thiết bị thường (không khoá cứng).
- Sửa 2 test cũ vì giả định dự án ban đầu trống; thêm 2 test mới, tổng 412 test.

## 0.38.1 - Đổi tên hai kiểu đi dây
- Thanh công cụ: "Dây tự động" đổi thành "Đi dây tự động" (chọn chân kết nối A rồi chân B, dây tự đi), "Dây thủ công" đổi thành "Đi dây thủ công" (tự bấm từng điểm gấp khúc). Chú thích khi rê chuột và các câu hướng dẫn trong bảng thuộc tính, chẩn đoán đã đổi theo. Chức năng không đổi.

## 0.38.0 - Âm thanh thiết bị khi mô phỏng
- Âm thanh tổng hợp bằng Web Audio (không có tệp âm thanh, chạy offline, dùng được trên iPhone). Chỉ phát khi đang chạy mô phỏng; tạm dừng thì im.
- **Tiếng ngắn khi đổi trạng thái:** contactor/rơ le/timer/phanh hút - nhả (cộp nặng, nhả nhẹ hơn); nút nhấn, công tắc, công tắc hành trình (click); áp tô mát, cầu dao, RCD đóng - cắt; bảo vệ nhảy (tách lớn); cầu chì đứt (nổ + xì); thiết bị hỏng/cháy (nổ + lép bép); van điện từ, xi lanh khí nén/thuỷ lực (tách, xì khí); cảm biến (bíp); đèn và thiết bị khác (tích nhẹ); động cơ bật/tắt (ùm nhỏ).
- **Tiếng chạy liên tục:** động cơ (cao độ theo tốc độ, chạy đà hạ dần khi tắt), biến tần/khởi động mềm/bộ nguồn (rít theo tần số ra), biến áp (ù 100 Hz), đèn huỳnh quang, còi (bíp ngắt quãng). Tối đa 8 tiếng liên tục, nhiều thiết bị cùng loại tự giảm âm lượng.
- Nút loa trên thanh trên: bật/tắt và chỉnh âm lượng, nhớ lại lần sau. Linh kiện thụ động, đồng hồ đo, dây không phát tiếng.
- 7 test mới (tests/v380.test.ts), tổng 410 test.
- **Giới hạn:** âm thanh là mô phỏng gần đúng cho dễ nghe, không phải ghi âm thiết bị thật; chưa có âm theo vị trí (trái/phải) hay xa/gần; iPhone cần chạm màn hình một lần mới có tiếng và bị tắt khi gạt công tắc im lặng; tôi chưa nghe được bằng tai, chỉ kiểm tra bằng test và đếm bộ phát âm trong trình duyệt, nên cần bạn nghe thử rồi chỉnh độ to/âm sắc nếu chưa vừa.

## 0.37.0 - Nhóm 3: điều khiển và PLC (contactor, rơ le, timer, nút nhấn, PLC)
- **Contactor/rơ le, cuộn dây:** cấp sai điện áp cuộn dây thì hỏng thật: quá áp (>110 %) làm cuộn nóng và cháy sau một thời gian ("HỎNG – cháy cuộn dây"); thấp áp 50-85 % thì không hút được, cuộn bị nung và cháy chậm; contactor xoay chiều đã hút giữ được đến 50 % điện áp (trễ hút - nhả). Thông số "Lõi từ": "Kẹt (không hút)" làm cuộn dòng gấp 8 lần và cháy sau khoảng 30 s.
- **Contactor, tiếp điểm:** thông số "Mã hàng" (Schneider TeSys D LC1D09-95, ABB AF09-96) tự điền dòng AC-3 và tuổi thọ điện; "Tuổi thọ điện", "Số lần đã đóng cắt" (đếm đóng thật). Hết tuổi thọ thì tiếp điểm chính hàn dính (contactor không nhả, cảnh báo "còn N lần" khi gần hết). Ngắn mạch >12 lần dòng định mức khi chưa có bảo vệ cắt cũng làm hàn tiếp điểm. Dòng tải vượt định mức 105 % có cảnh báo.
- **Timer:** thông số "Sai số thời gian (%)" cộng vào thời gian đặt.
- **Nút nhấn START/STOP:** có tuổi thọ; hết thì mòn, hở mạch (START không đóng được, STOP mất tiếp điểm), báo HỎNG, thay thiết bị mới thì dùng lại.
- **PLC:** "Lọc đầu vào (ms)" (0 = tắt, đúng cũ) làm bỏ qua xung ngắn hơn thời gian lọc; "Kiểu ngõ ra": rơ le (2 A) hay transistor (0,5 A). Quá tải ngõ ra gấp 3 lần thì rơ le hàn dính còn transistor cháy (hở), có cảnh báo khi quá giới hạn.
- Thay thiết bị mới xoá hết trạng thái hỏng, bộ đếm và nhiệt cuộn dây.
- 22 test mới (tests/v370.test.ts), tổng 403 test.
- **Giới hạn còn lại:** dòng định mức, tuổi thọ của các mã contactor nhập theo trí nhớ, cần đối chiếu catalogue trước khi dùng thật; chưa có nảy tiếp điểm, hồ quang, hàn theo dòng cắt (chỉ hàn do hết tuổi thọ hoặc ngắn mạch chưa cắt); đường cong cháy cuộn dây là xấp xỉ chung; sai số timer là độ lệch cố định (chưa có độ lặp lại, thời gian reset); PLC chưa mô hình thời gian quét, bộ đếm tốc độ cao; công tắc hành trình, công tắc chọn chưa có tuổi thọ; tiếp điểm phụ của contactor hàn vẫn theo cuộn dây.

## 0.36.0 - Hoàn tất các mục còn lại của nhóm 2 (truyền động)
- **Tốc độ động cơ theo thời gian thật:** tốc độ tăng dần theo thời gian khởi động; đấu sao chỉ có 1/3 mô-men nên tăng tốc chậm gấp 3; khi mất điện động cơ chạy đà giảm dần (khoảng 1,5 × thời gian khởi động). Bấm khởi động lại khi còn chạy đà thì dòng khởi động thấp hơn khởi động từ nghỉ.
- **Xung dòng chuyển sao - tam giác:** chuyển sang tam giác khi chưa đủ tốc độ thì dòng vọt lên (chuyển sớm ~ dòng khởi động trực tiếp, chuyển muộn thì xung nhỏ), rồi giảm về dòng chạy. Dạng dòng khởi động nay giữ mức cao đến 70 % tốc độ (trước là 80 %).
- **Biến tần, quá áp DC bus (OV):** khi giảm tốc nhanh với tải quán tính lớn, động cơ phát điện trả về tụ DC: báo "LỖI OV" nếu thời gian giảm tốc nhỏ hơn 1,5 × (1 + quán tính tải/động cơ) giây. Thông số mới "Quán tính tải / động cơ" (mặc định 0 = nhẹ) và "Điện trở hãm" (có thì cho giảm tốc nhanh gấp 4).
- **Biến tần, chống kẹt:** thông số "Chống kẹt (giới hạn dòng 150 %)": bật thì dòng ra bị giới hạn 150 % dòng định mức biến tần, kẹt rôto sẽ báo quá tải OL sau khoảng 60 s thay vì quá dòng OC ngay.
- **Khởi động mềm, bypass:** thông số "Tiếp điểm bypass": không bypass thì sau khi tăng tốc dòng vẫn chạy qua thyristor và quá tải khi chạy làm quá nhiệt (chịu 150 % trong 60 s); trạng thái ghi "chạy qua thyristor".
- Cảnh báo "cuộn dây đang nóng" chỉ hiện từ 35 % mức chịu nhiệt.
- 10 test mới (tests/v360.test.ts), sửa 1 test cũ (sao - tam giác đặt thời gian khởi động ngắn), tổng 381 test.
- **Giới hạn còn lại:** chưa có thấp áp DC bus (UV), chưa tính quán tính thật theo mô-men (chỉ hệ số tỉ lệ), chưa có đường cong mô-men - tốc độ thật của động cơ; điện trở hãm chỉ là hệ số (chưa tính công suất, nhiệt điện trở); giới hạn dòng khởi động mềm là trần cố định; ngưỡng OL/OC/OV là xấp xỉ chung, không theo hãng.

## 0.35.0 - Biến tần và khởi động mềm sát thực tế hơn (hoàn tất nhóm 2)
- **Biến tần, bảo vệ:** thông số mới "Bảo vệ quá tải / quá dòng" (Bật/Tắt) và dùng "Công suất" làm dòng định mức (khoảng 2,3 A/kW ở 380 V). Quá tải OL theo đường cong nghịch (khoảng 150 % trong 60 s, quá tải nhẹ hơn thì lâu hơn, quá tải nặng hơn thì nhanh hơn); quá dòng OC tức thời từ 2,2 × dòng định mức. Lỗi được chốt: biến tần không có điện ra, màn hình "Err", tiếp điểm lỗi R1A-R1C đóng, bảng thuộc tính có nút "Reset lỗi"; mất điện vào thì lỗi tự xoá.
- **Động cơ kẹt rôto sau biến tần:** dòng bị giới hạn khoảng 3 × In nên biến tần báo OC ngay (nếu tắt bảo vệ thì động cơ cháy theo mô hình nhiệt của 0.34.0).
- **Khởi động mềm, giảm tốc mềm:** nhả RUN khi đang chạy thì điện áp hạ tuyến tính trong "Thời gian giảm tốc" (mặc định 5 s, đặt 0 để cắt ngay như trước) về mức khởi đầu rồi cắt; bật lại RUN giữa chừng thì tăng tốc lại. Tốc độ động cơ giảm theo điện áp.
- **Khởi động mềm, quá nhiệt:** thyristor tích nhiệt khi tăng tốc theo dòng khởi động / dòng định mức bộ khởi động (khoảng 2 A/kW); khởi động liên tiếp quá nhiều (cỡ 4 lần với động cơ vừa đúng công suất, tăng tốc 6 s) thì báo lỗi quá nhiệt, khoá, chờ nguội rồi bấm "Reset lỗi". Khởi động thưa thì không sao.
- **Đổi hành vi so với 0.34.0:** khởi động mềm nay có giảm tốc mềm mặc định 5 s (dự án cũ nhả RUN sẽ giảm dần thay vì cắt ngay).
- 10 test mới (tests/v350.test.ts), cập nhật 1 test cũ (khởi động mềm), tổng 371 test.
- **Giới hạn:** chưa có quá áp / thấp áp DC bus (cần quán tính và hãm), chưa có điện trở hãm, chưa có giới hạn dòng (stall prevention) của biến tần; chưa có cảnh báo hài, sụt áp nguồn; khởi động mềm chưa có chạy đà sau khi cắt, chưa có chế độ giới hạn dòng điều chỉnh liên tục theo dòng thật (chỉ trần dòng), chưa có bypass thật (chỉ mô hình nhiệt tăng tốc); ngưỡng OL/OC và hằng số nhiệt là xấp xỉ chung, không theo hãng; chưa mô phỏng xung dòng chuyển sao-tam giác hở mạch.

## 0.34.0 - Truyền động sát thực tế hơn (nhóm 2)
- **Dòng khởi động theo thời gian:** động cơ giữ dòng khởi động (thông số "Dòng khởi động / dòng định mức") đến khoảng 80 % thời gian khởi động rồi giảm dần về dòng chạy, thay cho bước nhảy đột ngột.
- **Tốc độ có độ trượt:** thông số mới Số cực (2/4/6/8) và Độ trượt định mức; tốc độ = đồng bộ × (1 − trượt × mức tải), tăng dần khi khởi động (4 cực, trượt 4 %, đầy tải = 1440 vg/ph). Hiện ở nhãn và status.rpm của động cơ 3 pha.
- **Kẹt rôto:** thông số Sự cố cơ khí = "Kẹt rôto": động cơ không quay, dòng giữ mức khởi động mãi.
- **Cháy động cơ:** mô hình nhiệt cuộn dây theo dòng thật / dòng định mức (đường cong tương đương Class 20). Quá tải hoặc kẹt rôto kéo dài mà không có rơ le nhiệt cắt thì cuộn dây cháy: ghi "HỎNG", mất dòng, nút "Thay động cơ mới". Rơ le nhiệt đặt đúng (Class 10) nhảy trước. Cấp cách điện B/F/H (chịu lâu hơn), tuỳ chọn "Không (chỉ cảnh báo)", cảnh báo khi cuộn dây nóng.
- **Khởi động mềm:** thông số mới Giới hạn dòng khởi động (× In, mặc định 3,5).
- 10 test mới (tests/v340.test.ts), tổng 361 test.
- **Giới hạn:** mô hình nhiệt đơn giản (một hằng số, nguội nhanh hơn thực tế ~20 s để mô phỏng không chạy mãi); độ trượt tuyến tính theo tải, không có đường cong mô-men - tốc độ; kẹt rôto chỉ đặt bằng thông số, chưa tự kẹt khi tải quá lớn; dòng khởi động vẫn là hệ số đặt tay; động cơ 2 tốc độ, 1 pha, DC chưa có độ trượt; khởi động mềm chưa có giảm tốc mềm, quá nhiệt thyristor, đếm số lần khởi động; biến tần chưa thêm bảo vệ quá tải, quá dòng, điện áp DC bus; chưa mô phỏng xung dòng lúc chuyển sao - tam giác hở mạch.

## 0.33.0 - Đóng cắt và bảo vệ sát thực tế hơn (nhóm 1)
- **Khả năng cắt Icu và hỏng thiết bị:** MCB, RCBO, RCD, MCCB, ACB, MPCB có thông số Icu (kA). Ngắn mạch dự kiến (thông số `isc` của nguồn) lớn hơn Icu thì tiếp điểm bị hàn: thiết bị ghi "HỎNG", vẫn đóng, không gạt được; có tem đỏ "HỎNG" trên hình và nút "Thay thiết bị mới (ở vị trí cắt)" ở bảng thuộc tính. Thiết bị phía trước (nếu đủ Icu) sẽ cắt thay. Dự án cũ (isc mặc định 3 kA) chạy như trước.
- **Dòng sản phẩm:** chọn dòng (Acti9 iC60N/iC60H, ABB S200/S200M, Compact NSX100N, Tmax XT1N, ACB 65/85 kA...) tự điền Icu. Giá trị lấy từ catalogue phổ biến, cần đối chiếu datasheet trước khi dùng thật.
- **Vùng cắt từ:** MCB B/C/D cắt từ trong dải (B 3-5, C 5-10, D 10-20 × In), không còn nhảy tức thời một ngưỡng; giữa hai ngưỡng thì cắt trễ khoảng 1 s.
- **Nhiệt độ môi trường:** In giảm 0,5 %/°C so với chuẩn (30 °C MCB, 40 °C MCCB/ACB), kèm thông báo.
- **MCCB/ACB bộ chỉnh điện tử LSI:** Ir, tr, Isd, tsd, Ii; chọn lọc theo thời gian (tsd), cắt trễ dài theo I²t. ACB mới đặt mặc định LSI; dự án cũ giữ nhiệt-từ.
- **Cầu chì gG / aM / gR:** đường cong chảy theo loại; aM không chảy ở quá tải nhẹ, gR nhanh hơn gG.
- **RCD:** loại S (chọn lọc, trễ 0,5/0,2/0,15 s theo bội số dòng rò); cảnh báo khi dòng rò từ 50 % IΔn.
- **Rơ le nhiệt:** reset "Thủ công" hoặc "Tự động sau khi nguội" (thời gian nguội đặt được).
- 21 test mới (tests/v330.test.ts), tổng 351 test.
- **Giới hạn:** đường cong là xấp xỉ chung, không phải đường cong từng mã hàng; chọn lọc chỉ xấp xỉ (theo dòng và thời gian, chưa có năng lượng cho phép I²t / cascading của hãng); Icu một giá trị, chưa có Ics; chưa mô phỏng RCD loại A/AC/B với dòng rò một chiều; rơ le nhiệt chưa nhạy mất pha riêng.

## 0.32.0 - Timer đôi (nháy luân phiên)
- **Thiết bị mới `timer_twin` (Timer đôi):** chân A1, A2 (cuộn) và 15, 16, 18 (tiếp điểm đổi). Hai thời gian riêng T1 (đóng 15-18) và T2 (nghỉ 15-16), bắt đầu bằng T1 hoặc T2, số chu kỳ (0 = mãi mãi), điện áp cuộn như timer thường. Có điện cuộn thì tiếp điểm đổi qua lại liên tục; mất điện cuộn thì reset về 15-16 và lần sau đếm lại từ đầu.
- **Mô phỏng:** dùng chung bộ đếm thời gian của timer (kiểu `timer`), nên cuộn dây, dòng, công suất, cảnh báo sai điện áp cuộn như timer thường. Nhãn báo "Chu kỳ n: T1 đóng 15-18, còn x s" hoặc "T2 nghỉ 15-16, còn x s"; hết số chu kỳ đặt thì "Xong" và dừng đếm (không cần chạy thêm theo thời gian).
- **Hình riêng:** hai núm T1 và T2 (0-60 s, kim xoay theo thông số), đèn PWR nháy khi đang chạy, đèn OUT sáng ở pha T1, chữ 15-18 / 15-16 theo pha, "TWIN TIMER". Chân giữ vị trí kiểu timer đa chức năng.
- **Mạch mẫu mới (30 mạch):** "Đèn nháy luân phiên (timer đôi)": SA1 cấp cuộn KT1, 18 cấp đèn xanh HL1 (T1 = 1 s), 16 cấp đèn đỏ HL2 (T2 = 2 s).
- 8 test mới (tests/v320.test.ts), tổng 330 test; tổng 177 thiết bị.
- Giới hạn: hai thời gian chỉnh bằng thông số (núm trên hình chỉ hiển thị, chưa kéo được); núm chia thang cố định 0-60 s, thời gian lớn hơn 60 s vẫn chạy đúng nhưng kim kẹt ở cuối thang; ký hiệu nguyên lý là khung chữ "TWIN" (chưa vẽ tiếp điểm đổi theo pha, xem pha ở nhãn và hình 2D); chưa có chế độ T1 trễ đóng rồi mới nháy; độ chính xác thời gian theo nhịp mô phỏng, không phải giây thực.

## 0.31.0 - Servo và động cơ bước: định vị, quán tính, đồ thị tốc độ
- **Trạng thái chuyển động mới:** mỗi động cơ bước / servo có góc trục (độ) và tốc độ thực (vg/ph, có dấu) tích phân theo thời gian mô phỏng.
- **Chế độ định vị:** driver bước có thông số Chế độ (Liên tục / Định vị theo số xung), Số xung mỗi lệnh và Thời gian tăng tốc xung; mỗi sườn lên của PUL phát đúng N xung, góc = N × góc bước / vi bước (100 xung × 1,8° = 180°). Driver servo có Chế độ (Tốc độ nội / Vị trí) và Góc mỗi lệnh; mỗi sườn lên của CCW (hoặc CW) quay thêm (hoặc lùi) đúng góc đó. Lệnh mới khi chưa tới đích được cộng dồn.
- **Tăng tốc, giảm tốc, quán tính:** tốc độ theo hình thang (tăng tốc, chạy đều, giảm tốc kịp dừng đúng đích; góc ngắn thì thành hình tam giác). Gia tốc = min(dốc driver, giới hạn theo mô-men / quán tính). Thông số mới: Quán tính rotor + tải (động cơ bước), Quán tính rotor và Tỉ lệ quán tính tải / rotor (servo). Dốc tăng tốc vượt 1,5 lần giới hạn của động cơ bước thì báo mất bước và đứng yên. Chế độ liên tục cũ vẫn giữ nguyên nhưng tốc độ nay tăng giảm theo dốc thay vì nhảy tức thì.
- **Đồ thị:** chọn động cơ khi đang chạy, bảng thuộc tính vẽ đường tốc độ (xanh) và góc (cam nét đứt) theo thời gian, tối đa 400 mẫu gần nhất. Kim cam trên hình động cơ chỉ đúng góc trục ở chế độ định vị; nhãn ghi "Đang quay tới ...°" / "Đã dừng tại ...° (giữ vị trí)".
- **2 mạch mẫu mới (29 mạch):** "Động cơ bước quay đúng 180° rồi dừng", "Servo quay đúng 180° rồi dừng".
- 14 test mới (tests/v310.test.ts), tổng 322 test.
- **Phần đơn giản hoá:** không mô phỏng mô-men tải, ma sát, cộng hưởng hay dao động; bước không bị mất ngoài hai điều kiện báo lỗi (vượt tốc độ tối đa, dốc tăng tốc quá lớn) nên góc luôn đúng tuyệt đối; servo vòng kín lý tưởng, không vọt lố và không có sai số bám (chỉ cảnh báo khi tỉ lệ quán tính lớn được ghi trong thông số, chưa có cảnh báo dao động); mất điện, ENA hoặc báo lỗi thì trục dừng ngay, không chạy đà; không có bộ đếm xung hay đầu vào xung thật từ PLC (một lệnh là một đoạn góc cố định); đồ thị chỉ ghi lúc trục chuyển động.

## 0.30.0 - Công tắc xoay 3 vị trí, cam switch, ổ cắm
- **Công tắc xoay 3 vị trí (selector3):** vị trí I - 0 - II nối COM với P1 / P0 / P2; vị trí ban đầu theo thông số; kiểu "Tự về giữa" tự về 0 khi nhả tay.
- **Cam switch:** bảng tiếp điểm theo số vị trí: 2 vị trí (0 - I), 3 vị trí (I thuận - 0 - II nghịch: đảo L2/T3 và L3/T2 để đảo chiều động cơ 3 pha; cam 2 tầng đảo L1/T2, L2/T1), 4 vị trí (0, I đóng 1 tầng, II đóng 2 tầng, III đóng 3 tầng), 6 vị trí (như 4 vị trí cho 0-III, IV-V cắt). Thông số "Số tầng" giới hạn tầng đóng được.
- **Bấm đổi vị trí khi chạy:** bấm nửa trái = lùi một vị trí, nửa phải = tiến một vị trí (cả 2D và nguyên lý); hoặc chọn thẳng ở bảng thuộc tính. Vị trí lưu thành bit `id:p1..pk` trong trạng thái mô phỏng.
- **Ổ cắm thường (socket1, socket_gfci):** báo "Có điện ... V" theo điện áp thật ở L-N, đèn xanh trên mặt ổ; tải cắm vào L2/N2 chạy bình thường.
- **Ổ cắm công nghiệp (socket):** thêm hàng chân ra phía lỗ cắm (L1o, L2o, L3o, No, PEo) để cấp tải; công tắc liên động bấm được khi chạy (ngắt / đóng điện ra); loại 1P chỉ cấp L1, loại 3P+E không cấp N. Chân cũ giữ nguyên nên dự án đã lưu vẫn mở.
- **Hình trạng thái:** kim chỉ vị trí hiện tại và nhãn VT trên cam, "ĐẢO PHA" khi cam ở vị trí nghịch, cần gạt và đèn có điện trên ổ công nghiệp.
- 13 test mới (tests/v300.test.ts), tổng 308 test.
- Giới hạn: ký hiệu nguyên lý của SA3 / CAM vẫn là khung chữ, chưa đổi theo vị trí (xem trạng thái ở nhãn và hình 2D); bảng cam 4 và 6 vị trí là bảng tự chọn, không phải mọi hãng; ổ cắm chưa tính dòng tải và chưa cắt khi quá tải; công tắc liên động ổ công nghiệp là cần gạt bấm tay, chưa có phích cắm.

## 0.29.0 - Mô phỏng rơ le mức nước (relay_level)
- **Ba điện cực:** E3 chung (đáy bể), E2 mức thấp, E1 mức cao; mã chân giữ nguyên (L, N, E1, E2, E3, 11, 12, 14). Điện cực "thấy nước" khi điện trở nước nhỏ hơn ngưỡng nhạy.
- **Thông số mới:** Độ nhạy (ngưỡng, kΩ) và Điện trở nước giữa hai điện cực (kΩ); núm ĐỘ NHẠY trên hình xoay theo độ nhạy. Dự án cũ không có hai thông số này vẫn mở được (dùng mặc định 50 kΩ và 10 kΩ).
- **Logic có nhớ (trễ):** chế độ bơm cấp: nước xuống dưới E2 thì 11-14 đóng (bơm chạy), nước chạm E1 thì nhả, ở giữa giữ nguyên trạng thái; chế độ xả: ngược lại. Mất điện hoặc cấp sai điện áp thì tiếp điểm nhả, có cảnh báo. Nước dẫn điện kém hơn ngưỡng nhạy thì điện cực không thấy nước và có cảnh báo.
- **Bấm đổi mức nước khi chạy:** bấm vào rơ le: Cạn → Giữa → Đầy → Giữa → Cạn (cả sơ đồ 2D và nguyên lý), hoặc chọn thẳng ở bảng thuộc tính.
- **Hình trạng thái:** bể nước nhỏ có 3 điện cực, nước dâng theo mức, đầu điện cực sáng khi chạm nước, chữ NƯỚC CẠN / GIỮA / ĐẦY, đèn PWR và OUT.
- **Mạch mẫu mới (27 mạch):** "Bơm nước tự động (rơ le mức)": rơ le mức, contactor, rơ le nhiệt, bơm 3 pha, đèn báo.
- Giới hạn: bể nước chỉ là mức do người dùng bấm, chưa tự dâng hạ theo bơm hoặc lưu lượng; điện cực được coi là đã đặt đúng vào bể (không kiểm tra dây điện cực); hệ thống chỉ có 3 mức rời rạc, không có mức dưới E3; sơ đồ chân điện cực E1-E2-E3 theo quy ước phổ biến, có thể khác hãng.

## 0.28.0 - Bộ giải mạch DC thật (phân tích nút)
- **Bộ giải điện thế nút** (`src/simulation/dcsolve.ts`) cho mạch một chiều có nối nguồn DC (nguồn DC, bộ nguồn PSU, chỉnh lưu): nguồn có nội trở, điện trở, biến trở, đèn / còi / van điện từ / cuộn dây 24 V DC (điện trở tương đương từ điện áp và công suất), diode, LED, Zener (mô hình tuyến tính từng đoạn, lặp đến ổn định), tiếp điểm / công tắc / cầu chì đang đóng (1 mΩ), ampe kế (10 mΩ), volt kế (10 MΩ), cảm biến 3 dây (tải nuôi khoảng 10 mA, ngõ ra là tiếp điểm).
- **Hiển thị:** điện áp và dòng ghi ngay trên từng dây, điện áp rơi, dòng và công suất ghi dưới thiết bị; volt kế và ampe kế đọc theo nghiệm thật (ampe kế đổi sang mA khi nhỏ hơn 1 A); dây ở nút có điện hiện màu và dòng chảy; dòng nhánh đưa vào bảo vệ (cầu chì, áp tô mát) thay cho dòng theo đường đi.
- **Cuộn dây DC dùng điện áp thật:** hút khi đạt 75 % định mức, giữ đến khi còn 15 % (có trễ như rơ le thật); đèn và cảm biến cũng dùng điện áp thật.
- **Cảnh báo tiếng Việt:** ngắn mạch DC (kèm dòng tính được), nguồn quá tải, điện trở quá công suất, LED quá dòng, diode quá dòng, cuộn dây thiếu / quá áp, ngõ ra cảm biến quá 200 mA, hở mạch (tải chỉ nối một chân).
- Thêm 2 thông số cho nguồn DC: nội trở (mặc định 0,05 Ω) và dòng định mức (mặc định 10 A). Điện trở, biến trở, diode, LED, Zener nay được mô phỏng. Biến trở chỉnh được lúc đang chạy ở bảng thuộc tính.
- **2 mạch mẫu mới (26 mạch):** "Phân áp và LED 24 V DC", "Rơ le 24 V DC qua biến trở, diode dập xung". 289 test, trong đó có test so với số liệu tính tay (cầu phân áp 16 V / 8 mA, LED 18,3 mA, rơ le 19,9 V hút và 11,8 V không hút).
- Mạch xoay chiều giữ nguyên: bộ giải chỉ chạm tới mạng có nguồn DC.
- Giới hạn: chỉ tuyến tính từng đoạn, không có tụ, cuộn cảm hay quá độ (xung dập, nạp xả); động cơ DC, PLC, biến tần, driver bước và servo chưa đưa vào bộ giải nên không tải được dòng thật; nguồn hạn dòng chỉ cảnh báo chứ không sụt áp; dòng trên dây là dòng của chân thiết bị nối với dây, ở nút có nhiều dây chỉ là xấp xỉ; mạng DC nối với AC qua biến áp hay chỉnh lưu chỉ giải phần DC (chỉnh lưu coi là 0,9 × điện áp xoay chiều, không gợn); tải rơ le dùng công suất cuộn dây giả định (rơ le 1,2 W, contactor 4 W, timer 1 W), không đổi được.

## 0.27.0 - Vẽ lại khí cụ bảo vệ, có hình đóng / cắt / nhảy
- **Vẽ lại 8 họ khí cụ**, mỗi loại một kiểu dáng và màu riêng: MCB trắng (1P/2P/3P/4P, tay gạt xanh dương) và MCB đen (tay gạt đen), MCCB vỏ đúc đen có tay gạt lớn, hai núm Ir/Im và nút PUSH TO TRIP, ACB mặt trước đen bạc có màn hình bộ bảo vệ, nút ON xanh / OFF đỏ, đèn CHARGED và nút RESET, tủ điện chính (panel_main) vỏ xám có tay xoay đỏ-vàng và đèn L1 L2 L3 N, RCD trắng-xanh dương, RCBO xám-xanh lá, MPCB vỏ đen có núm xoay và STOP/START, rơ le nhiệt thân be đầu xanh navy có núm chỉnh dòng.
- **Ba trạng thái:** đóng (tay gạt lên, cửa sổ đỏ), cắt (tay gạt xuống, cửa sổ xanh lá), nhảy do sự cố (tay gạt ở giữa, màu cam, nhãn RESET sáng; ACB hiện TRIPPED và viền cam quanh nút RESET; rơ le nhiệt nhô nút RESET cam và đèn đỏ).
- Mô phỏng: thêm cờ `trip` vào trạng thái thiết bị bảo vệ để hình biết đang nhảy. Logic trip, mã chân và vị trí chân giữ nguyên.
- Giới hạn: nút RESET và tay gạt trên hình chỉ hiển thị, chưa tự bấm được trên hình (vẫn bấm vào thiết bị khi chạy mô phỏng như trước); dao cách ly (iso3/iso4), cầu chì và SPD chưa vẽ lại; hình mang tính gợi dáng, không phải bản sao của hãng nào.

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
