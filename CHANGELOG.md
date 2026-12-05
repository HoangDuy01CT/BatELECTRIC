# Nhật ký thay đổi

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
