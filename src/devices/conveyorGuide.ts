/** Hướng dẫn sử dụng các băng tải, hiện trong bảng thuộc tính khi chọn thiết bị. */
export interface GuideSection {
  h: string;
  items: string[];
}

const POWER: GuideSection = {
  h: 'Cấp điện cho motor',
  items: [
    'Nối nguồn 3 pha qua áp tô mát, contactor và rơ-le nhiệt tới ba đầu U, V, W của băng; nối PE với dây tiếp địa.',
    'Mạch điều khiển mẫu: nút STOP thường đóng nối tiếp, nút START thường mở song song với tiếp điểm tự giữ 13-14 của contactor, cuộn A1-A2 của contactor về N.',
    'Đảo chiều: dùng hai contactor đổi hai pha, công tắc đảo pha, hoặc biến tần (thuận/nghịch). Chiều thuận thì thùng đi sang phải, nghịch thì sang trái.',
    'Muốn chạy chậm hoặc nhanh: cấp qua biến tần, tần số càng thấp băng càng chậm.',
  ],
};

const SENSOR: GuideSection = {
  h: 'Cảm biến S1, S2',
  items: [
    'Cấp 24 V DC cho chân +24V và 0V (từ nguồn DC hoặc bộ nguồn). Không cấp thì cảm biến không có tín hiệu.',
    'Loại PNP (mặc định): khi có thùng, chân S nối với +24V. Nối S vào ngõ vào PLC (nguồn chung 0 V) hoặc vào đèn rồi về 0 V. Loại NPN: chân S nối với 0V khi có thùng, dùng cho ngõ vào PLC kiểu sink.',
    'S1 gần đầu trái, S2 gần đầu phải. Đặt "độ cao lắp" lớn hơn 0 thì cảm biến chỉ thấy thùng cao hơn độ cao đó.',
  ],
};

const FEED: GuideSection = {
  h: 'Thả thùng và quan sát',
  items: [
    'Nhấn START mô phỏng rồi bấm nút THẢ xanh trên băng để thả một thùng ở đầu cấp, hoặc đặt thông số "Tự thả thùng mỗi" (giây).',
    'Dưới tên thiết bị có trạng thái chạy, số thùng và số đếm; thanh thông báo phía dưới hiện cảnh báo quá tải, trượt dốc, lỗi đấu dây.',
    'Chọn "Rơi khỏi băng" thì thùng rơi và biến mất ở cuối; chọn "Dừng ở cuối" thì thùng xếp hàng chờ (tối đa 12 thùng).',
  ],
};

const TUNE: GuideSection = {
  h: 'Thông số nên chỉnh',
  items: [
    'Chiều dài, mặt băng (cao su, PVC trơn, con lăn), góc nghiêng: dốc lớn hơn mức ma sát của mặt băng thì thùng trượt ngược.',
    'Khối lượng và cỡ thùng ("Một cỡ", "Xen kẽ", "Chỉ thùng nhỏ", "Chỉ thùng to"), tải tối đa của băng: vượt tải tối đa băng chạy chậm một nửa.',
    'Tải trên motor tính từ khối lượng, ma sát, dốc và tốc độ: trên 100 % có cảnh báo, trên 160 % băng chậm lại; để lâu mà không có rơ-le nhiệt thì cuộn dây cháy. Rơ-le nhiệt nên chỉnh theo dòng định mức của motor.',
    'Thời gian tăng/giảm tốc hoặc bật "Phanh dừng" để băng dừng gần như tức thì.',
  ],
};

const SORT: GuideSection = {
  h: 'Bộ gạt, băng nhánh, encoder',
  items: [
    'Cuộn gạt Y1-Y2 là 24 V DC: nối Y1 với ngõ ra PLC (cấp +24V), Y2 về 0 V. Có điện thì cần duỗi, thùng nằm đúng vị trí gạt bị đẩy xuống băng nhánh; mất điện thì cần thụt về.',
    'LS1 đóng khi cần thụt hết, LS2 đóng khi duỗi hết; mỗi chân nối từ +24V đưa về ngõ vào PLC để biết vị trí cần.',
    'S3 ở cuối băng nhánh báo thùng đã sang nhánh. Băng nhánh chạy chung motor và cùng chiều với băng chính.',
    'Encoder: nối EA vào ngõ vào tốc độ cao I0-I3 của PLC (kiểu sink/source theo PLC). Dùng lệnh HSC, ví dụ C1 = HSC(I2, I0, 99999): bộ đếm về 0 khi S1 còn thấy thùng, rồi đếm theo quãng đường băng chạy. Gạt theo số xung thì vẫn đúng chỗ khi đổi tốc độ băng, gạt theo thời gian thì lệch.',
    'Cảm biến khoảng cách AO: cấp 24 V cho +24V và 0V, nối AO vào mô-đun AI của PLC (AI0..). 0-10 V theo chiều cao thùng dưới S1, 10 V ứng với "tầm đo". Dùng để phân loại thùng cao và thấp.',
  ],
};

const SAFE: GuideSection = {
  h: 'An toàn: dây kéo và lệch băng',
  items: [
    'Dây kéo A, B (ZA1-ZA2, ZB1-ZB2) và cảm biến lệch băng trái, phải (MA1-MA2, MB1-MB2) là tiếp điểm thường đóng. Mắc cả 8 chân nối tiếp trong mạch dừng, ví dụ giữa rơ-le nhiệt và nút STOP; chỉ cần một tiếp điểm mở là cuộn contactor mất điện.',
    'Bấm tay nắm DÂY KÉO A hoặc B để giật. Dây giật là chốt: băng dừng và START không chạy lại cho tới khi bấm tay nắm lần nữa để reset.',
    'Bấm LỆCH TRÁI hoặc LỆCH PHẢI để giả lập băng lệch. Mạch an toàn phải dừng băng; để chạy lệch quá thời gian đặt thì băng rách mép và kẹt, phải chạy lại mô phỏng.',
    'Nếu giật dây mà băng vẫn chạy, bảng thông báo báo lỗi: tiếp điểm chưa được mắc vào mạch dừng.',
  ],
};

const WEIGH: GuideSection = {
  h: 'Cân thùng',
  items: [
    'Cấp 24 V cho +24V và 0V rồi nối AW vào mô-đun AI của PLC. AW là 0-10 V theo khối lượng thùng đang đè lên bàn cân; 10 V ứng với "khối lượng ứng với 10 V" (mặc định 10 kg).',
    'Điện áp tăng dần khi thùng trượt lên bàn, đạt cực đại khi thùng nằm trọn trên bàn, rồi giảm. PLC nên đọc khi thùng ở giữa bàn: đếm xung encoder kể từ lúc thùng rời S1 (khoảng 220-350 xung với cấu hình mặc định).',
    'Đặt "cứ mỗi N thùng có 1 thùng thiếu hàng" để có thùng nhẹ 60 %; PLC so sánh AI với ngưỡng rồi gạt thùng nhẹ xuống nhánh.',
  ],
};

const SAMPLE = (name: string): GuideSection => ({ h: 'Mẫu để thử', items: [`Mở Thư viện mẫu và chọn "${name}"; làm theo các bước ghi trong khung mẫu.`] });

const LIMITS = (items: string[]): GuideSection => ({ h: 'Giới hạn cần biết', items });

export const CONVEYOR_GUIDE: Record<string, GuideSection[]> = {
  conveyor: [
    { h: 'Cách dùng', items: ['Nối U, V, W và PE như một motor 3 pha giảm tốc; cấp đúng điện áp thì băng chạy và thùng đi theo.', 'Thứ tự pha thuận thì thùng đi sang phải, đổi hai pha thì sang trái.', 'Qua biến tần thì tần số càng thấp băng càng chậm.'] },
    LIMITS(['Băng đơn giản, không có cảm biến và không có thùng thật. Cần cảm biến, đếm hoặc phân loại thì dùng băng tải đa năng, phân loại hoặc an toàn có cân.']),
  ],
  conveyor_pro: [POWER, SENSOR, FEED, TUNE, SAMPLE('Băng tải đa năng: thùng hàng, cảm biến, đếm'), LIMITS(['Thùng là khối chữ nhật một hàng; không có băng 2 tầng, băng cong; thùng chỉ tồn tại trong phiên mô phỏng, không lưu trong dự án.'])],
  conveyor_sort: [POWER, SENSOR, FEED, SORT, TUNE, SAMPLE('Băng tải phân loại: PLC gạt thùng theo encoder'), LIMITS(['Một băng nhánh duy nhất, chạy chung motor; gạt vẽ dạng cần đẩy từ trên xuống.', 'Encoder đếm theo tần số, không có pha A/B thật; cuộn gạt là cuộn điện 24 V, chưa nối khí nén.'])],
  conveyor_safe: [POWER, SENSOR, FEED, SORT, SAFE, WEIGH, TUNE, SAMPLE('Băng tải an toàn: dây kéo dừng khẩn cấp và chống lệch băng'), { h: 'Mẫu cân', items: ['Mở mẫu "Băng tải cân: PLC loại thùng thiếu hàng": bật SA1, nhấn START, xem AI0 và thùng thiếu hàng bị gạt xuống nhánh.'] }, LIMITS(['Dây kéo và lệch băng chỉ là tiếp điểm thường đóng, mạch dừng do bạn mắc.', 'Cân không lọc rung, không hiệu chuẩn; sự cố lệch băng do bạn bấm nút giả lập.'])],
};
