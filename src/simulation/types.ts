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
  /** Biến của từng PLC: RUN, Q0-Q3, M0-M31, C1-C8 (bool), D0-D31 và giá trị đếm C#cv (số); chỉ lưu biến khác 0/false. */
  plc: Record<string, Record<string, boolean | number>>;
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
  /** Chuyển động của động cơ bước / servo: góc trục (độ), tốc độ (vg/ph, có dấu), góc đích đang chạy tới, mức tín hiệu lệnh lần trước (để bắt sườn lên). */
  /** Băng tải đa năng: vị trí thùng, tốc độ băng, trạng thái cảm biến, số thùng đếm được. */
  belt?: Record<string, import('../devices/belt').BeltState>;
  motion?: Record<string, { pos: number; vel: number; goal: number | null; trig: boolean }>;
  /** Đồ thị: mỗi mẫu là [thời gian (s), tốc độ (vg/ph), góc (độ)]. */
  scope?: Record<string, [number, number, number][]>;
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
  /** Băng tải đa năng: tâm thùng (tỉ lệ 0-1 theo chiều dài băng), bề rộng thùng (tỉ lệ), góc nghiêng (độ). */
  belt?: { boxes: { f: number; w: number; h: number }[]; tilt: number; branch?: { f: number; w: number; h: number }[] };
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
  /** Góc trục (độ) và tốc độ thực (vg/ph, có dấu) của động cơ bước / servo. */
  angle?: number;
  rpm?: number;
  /** Lý do thiết bị bảo vệ đã nhảy (nếu có). */
  trip?: string;
  /** Điện áp rơi trên thiết bị (V) hoặc điện áp ra của nguồn, chỉ có ở mạch một chiều do bộ giải DC tính. */
  volts?: number;
}

export interface SimResult {
  status: Record<string, DeviceStatus>;
  /** Màu/pha của từng dây (id kết nối). */
  wires: Record<string, { phase: Phase; live: boolean; short: boolean; /** Dòng (A) của thiết bị lớn nhất nối vào dây này; > 0 nghĩa là dây đang mang dòng. */ flow?: number; /** Điện thế nút (V, so với cực âm nguồn) và dòng (A) trên dây, chỉ ở mạch DC. */ volts?: number; amps?: number }>;
  messages: SimMessage[];
  shorted: boolean;
  /** Dòng điện từng chân / từng nhánh. Không có khi chưa tính được. */
  currents?: CurrentReport;
  /** Màn hình giám sát từng PLC (khoá = id PLC). */
  plc?: Record<string, PlcView>;
}

export interface PlcView {
  mode: 'RUN' | 'STOP' | 'OFF';
  inputs: { on: boolean; forced: boolean }[];
  outputs: { on: boolean; forced: boolean }[];
  mems: { name: string; on: boolean }[];
  timers: { name: string; mode: string; pt: number; et: number; q: boolean }[];
  counters: { name: string; type: string; pv: number; cv: number; q: boolean }[];
  regs: { name: string; v: number }[];
  /** Thời gian quét ước tính (ms), tính theo số lệnh, KHÔNG phải đo thật. */
  scanMs: number;
  /** Kiểu đấu chung của ngõ vào DC: chung nối +24 V (sink) hoặc nối 0 V (source). */
  common?: 'sink' | 'source';
  /** Chương trình có dùng Modbus (MBR/MBW) và lần trao đổi gần nhất có thành công không. */
  modbus?: { ok: boolean };
  /** Ngõ vào analog AI0.. của các mô-đun AI: giá trị số 0-4095, điện áp thật (V). */
  analog: { raw: number; volts: number; over: boolean }[];
  /** Giá trị cuối chu kỳ quét của mọi biến bool / số (dùng tô màu ladder). */
  bools: Record<string, boolean>;
  nums: Record<string, number>;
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
  /** Dòng ra (A) của biến tần / khởi động mềm / biến áp theo id thiết bị. */
  convOut?: Record<string, number>;
}

export interface LoadReading {
  amps: number;
  /** Dòng ở trạng thái chạy ổn định (không tính khởi động). */
  ampsRun: number;
  /** Dòng định mức của động cơ (A), dùng cho mô hình nhiệt cuộn dây. */
  rated?: number;
  watts: number;
  va: number;
  pf: number;
  starting: boolean;
  /** Đang chạy ở điện áp giảm (đấu sao): tăng tốc chậm hơn. */
  reduced?: boolean;
  estimated?: boolean;
}

export type { PinRef };
