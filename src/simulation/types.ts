import type { PinRef } from '../model/types';

export type Tone = 'ok' | 'warn' | 'error' | 'info';

export type MsgCat = 'state' | 'power' | 'wiring' | 'short' | 'overload' | 'device' | 'protect' | 'measure' | 'error' | 'guide';

export interface SimMessage {
  /** Nhóm thông báo; engine tự gán khi trả kết quả. */
  cat?: MsgCat;
  tone: Tone;
  text: string;
  deviceId?: string;
}

export interface TimerState {
  powered: boolean;
  elapsed: number;
  out: boolean;
}

/** Trạng thái chạy của mạch. Không chứa dữ liệu hình vẽ: chỉ phụ thuộc dữ liệu mạch trung tâm. */
export interface SimState {
  time: number;
  /** Đầu vào do người dùng thao tác: nút nhấn đang giữ, công tắc/áp tô mát đang đóng, rơ-le nhiệt đã nhảy... */
  inputs: Record<string, boolean>;
  /** Cuộn dây contactor / rơ-le đang hút. */
  coils: Record<string, boolean>;
  timers: Record<string, TimerState>;
  oscillating: boolean;
  /** Ngắn mạch xuất hiện trong lúc các tiếp điểm đổi trạng thái (có thể không còn ở trạng thái cuối). */
  faults: string[];
  /** Tích nhiệt mô phỏng của rơ-le nhiệt đã bật "tự nhảy" (giây). */
  heat: Record<string, number>;
  /** Biến của từng PLC: RUN, Q0-Q3, M0-M7 (chỉ lưu biến đang true). */
  plc: Record<string, Record<string, boolean>>;
  /** Xi lanh khí nén: true = đang duỗi ra. */
  cyl: Record<string, boolean>;
  /** Mức "tích nhiệt" 0..1 của thiết bị bảo vệ theo đường cong thời gian - dòng (1 = nhảy). */
  i2t: Record<string, number>;
  /** Thiết bị bảo vệ đã nhảy / đứt: lý do. Xoá khi người dùng reset (đóng lại áp tô mát, reset rơ-le, thay cầu chì). */
  trips: Record<string, string>;
  /** Thời điểm (giây mô phỏng) tải bắt đầu chạy: dùng để tính dòng khởi động. */
  started: Record<string, number>;
  /** Tần số ra hiện tại (Hz) và chiều của biến tần có đặt thời gian tăng/giảm tốc. */
  vfd?: Record<string, { f: number; dir: 1 | -1 }>;
}

export type Phase = 'L1' | 'L2' | 'L3' | 'N' | 'PE' | 'DC+' | 'DC-' | 'L' | 'none';

export interface DeviceStatus {
  /** Thiết bị ở trạng thái "tác động" để vẽ (hút, sáng, quay, nhấn, đóng...). */
  active: boolean;
  label: string;
  tone: Tone;
  /** Chiều quay: 1 thuận, -1 nghịch (chỉ động cơ). */
  dir?: 1 | -1;
  /** Tốc độ quay tương đối (1 = định mức) để vẽ chuyển động cánh quạt. */
  speed?: number;
  /** Số đọc hiển thị trên thiết bị (ví dụ tần số ra của biến tần). */
  readout?: string;
  /** Đã nhảy / đứt (áp tô mát, rơ-le nhiệt, cầu chì): dùng để vẽ cờ báo nhảy. */
  tripped?: boolean;
  /** Tần số ra (Hz) của biến tần. */
  freq?: number;
  /** Cờ trạng thái phụ để vẽ (ví dụ timer: pwr = có điện cuộn, cnt = đang đếm giờ). */
  flags?: Record<string, boolean>;
  /** Trạng thái từng nút (thiết bị nhiều nút như hộp nút nhấn). */
  bits?: boolean[];
  /** Công dụng của thiết bị ở trạng thái hiện tại (hiện dưới tên thiết bị khi mô phỏng). */
  usage?: string;
  /** Dòng điện (A) tính được; null = chưa mô phỏng được dòng của thiết bị này. */
  amps?: number | null;
  /** Công suất tác dụng (W) và biểu kiến (VA) của tải, hệ số công suất. */
  watts?: number;
  va?: number;
  pf?: number;
  /** Đang trong giai đoạn khởi động (dòng khởi động). */
  starting?: boolean;
  /** Lý do thiết bị bảo vệ đã nhảy (nếu có). */
  trip?: string;
}

export interface SimResult {
  status: Record<string, DeviceStatus>;
  /** Màu/pha của từng dây (id kết nối). */
  wires: Record<string, { phase: Phase; live: boolean; short: boolean; /** Dòng (A) của thiết bị lớn nhất nối vào dây này; > 0 nghĩa là dây đang mang dòng. */ flow?: number }>;
  messages: SimMessage[];
  shorted: boolean;
  /** Dòng điện từng chân / từng nhánh. Không có khi chưa tính được. */
  currents?: CurrentReport;
}

export interface CurrentReport {
  /** Dòng qua từng chân thiết bị, khoá "<deviceId>:<pin>" (A, trị hiệu dụng). */
  pins: Record<string, number>;
  /** Dòng lớn nhất qua các cực dẫn của thiết bị (A). */
  device: Record<string, number>;
  /** Tải: dòng, công suất, hệ số công suất. */
  loads: Record<string, LoadReading>;
  /** Sụt áp trên dây (V) theo id kết nối, chỉ khi dây có khai báo tiết diện và chiều dài. */
  drops: Record<string, number>;
  /** Công suất tác dụng (W) / biểu kiến (VA) đi qua thiết bị theo hướng từ nguồn tới tải (cho watt kế, cos φ). */
  power: Record<string, { p: number; s: number }>;
  /** Tải chưa tính được dòng (thiết bị có điện nhưng chưa mô phỏng dòng). */
  unknown: string[];
}

export interface LoadReading {
  amps: number;
  /** Dòng ở trạng thái chạy ổn định (không tính khởi động). */
  ampsRun: number;
  watts: number;
  va: number;
  pf: number;
  starting: boolean;
  estimated?: boolean;
}

export type { PinRef };
