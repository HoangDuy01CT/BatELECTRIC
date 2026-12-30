/**
 * Shared Circuit Data - kiểu dữ liệu trung tâm của BATELECTRIC.
 *
 * Nguyên tắc: chỉ có MỘT bộ dữ liệu mạch điện (devices + connections).
 * Hai trang (Sơ đồ 2D / Sơ đồ nguyên lý) chỉ lưu thêm vị trí hiển thị riêng (layouts).
 */

export type ViewMode = 'view2d' | 'schematic';
export type Side = 'top' | 'bottom' | 'left' | 'right';
export type Rotation = 0 | 90 | 180 | 270;

export interface Point {
  x: number;
  y: number;
}
export interface Size {
  w: number;
  h: number;
}
export interface Placement extends Point {
  rot: Rotation;
}

/* ------------------------------ Hình vẽ ------------------------------ */

export interface Paint {
  fill?: string;
  stroke?: string;
  sw?: number;
}

/**
 * `on`   : kiểu vẽ thay thế khi thiết bị đang hoạt động (dùng ở giai đoạn mô phỏng).
 * `show` : chỉ vẽ khi thiết bị đang hoạt động ('on') hoặc đang nghỉ ('off').
 */
/** Gắn chữ với dữ liệu: `param` = thông số đặt của thiết bị, `readout` = số đọc/trạng thái khi mô phỏng. */
export interface TextBind {
  src: 'param' | 'readout';
  key?: string;
  pre?: string;
  suf?: string;
  /** Số chữ số thập phân khi giá trị là số. */
  dec?: number;
  /** 'ohm': tự đổi Ω → kΩ / MΩ theo giá trị (điện trở, biến trở). */
  fmt?: 'ohm';
}

/** Phép biến đổi mượt cho chuyển động: dời (dx, dy), xoay (độ) và co giãn quanh tâm (cx, cy) của `move`. */
export interface Tf {
  dx?: number;
  dy?: number;
  rot?: number;
  sx?: number;
  sy?: number;
}

/**
 * Chuyển động mượt của một hình theo trạng thái thiết bị: `off` khi nghỉ, `on` khi tác động,
 * `flags` = tư thế riêng cho từng cờ trạng thái (vị trí công tắc xoay). `spring` nảy nhẹ khi tới nơi, `smooth` êm.
 */
export interface Move {
  off?: Tf;
  on?: Tf;
  flags?: Record<string, Tf>;
  cx?: number;
  cy?: number;
  ease?: 'spring' | 'smooth';
  ms?: number;
}

export type Shape = (
  | { t: 'rect'; x: number; y: number; w: number; h: number; r?: number }
  | { t: 'circle'; cx: number; cy: number; r: number }
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number }
  | { t: 'path'; d: string }
  | {
      t: 'text';
      x: number;
      y: number;
      text: string;
      size?: number;
      anchor?: 'start' | 'middle' | 'end';
      weight?: number;
      /** Chữ động: lấy giá trị từ thông số thiết bị hoặc số đọc mô phỏng (thay cho `text`). */
      bind?: TextBind;
    }
) &
  Paint & {
    on?: Paint;
    /** on/off: theo trạng thái tác động; trip/ok: chỉ hiện khi thiết bị đã nhảy/đứt (hoặc còn nguyên). */
    show?: 'on' | 'off' | 'trip' | 'ok' | 'fwd' | 'rev';
    /** Chỉ vẽ khi thông số thiết bị khớp (ví dụ chọn hãng/mẫu biến tần): `is` = một trong các giá trị, `not` = không thuộc các giá trị. */
    when?: { key: string; is?: string[]; not?: string[]; gte?: number; lt?: number };
    /** Chỉ vẽ khi cờ trạng thái mô phỏng của thiết bị (status.flags) đang bật / đang tắt. */
    flag?: string;
    noflag?: string;
    /** Xoay quanh (cx, cy) theo giá trị một thông số số: góc = a0 + (a1 - a0) × giá trị / max (núm xoay chỉ thời gian đặt). */
    rot?: { cx: number; cy: number; key: string; max: number; a0: number; a1: number };
    dash?: string;
    /** Vòng màu điện trở (0-2: chữ số/bội số, 3: sai số) tính từ thông số r và tol. */
    resBand?: 0 | 1 | 2 | 3;
    cls?: string;
    /** Số thứ tự nút (từ 1) trong thiết bị nhiều nút: vùng bấm riêng và trạng thái nhấn riêng. */
    btn?: number;
    /** Quay quanh (cx, cy) khi thiết bị hoạt động; period = số giây cho một vòng ở tốc độ định mức. */
    spin?: { cx: number; cy: number; period: number };
    /** Rung với biên độ (px) khi thiết bị hoạt động. */
    shake?: number;
    /** Trượt qua lại dọc theo trục x (băng tải): dx = quãng đường (px), period = giây cho một lượt ở tốc độ định mức; chiều theo chiều quay. */
    slide?: { dx: number; period: number };
    /** Chuyển động mượt giữa hai tư thế nghỉ / tác động (nhấn lún, gạt cần, xoay núm, đóng mở lưỡi tiếp điểm). */
    move?: Move;
    /** Sáng/tắt dần (ms): hình giữ nguyên trên màn hình và đổi độ mờ, màu mượt (bóng đèn nóng dần, nguội dần). */
    fade?: number;
    /** Chớp lúc khởi động (đèn huỳnh quang): chạy một lần mỗi khi hình xuất hiện. */
    flicker?: boolean;
    /** Vòng sóng lan ra (còi): bán kính nở `grow` lần, mờ dần, lặp mỗi `period` giây, trễ `delay` giây. */
    ripple?: { period: number; delay?: number; grow?: number };
  };

/* ------------------------------ Thiết bị ------------------------------ */

export type CategoryId =
  // Nhóm theo thư viện BATELECTRIC (11 nhóm)
  | 'protect'
  | 'operator'
  | 'load'
  | 'drive'
  | 'sensor'
  | 'power'
  | 'electronic'
  | 'meter'
  | 'pneumatic'
  | 'wiring'
  | 'automation'
  | 'hydraulic'
  // Nhóm cũ dùng nội bộ trong các tệp định nghĩa ban đầu; được chuyển sang nhóm mới trong devices/index.ts
  | 'switching'
  | 'control';

export interface PinDef {
  /** Mã chân trong thiết bị, ví dụ "A1", "13", "L1". Duy nhất trong một thiết bị. */
  id: string;
  /** Nhãn hiển thị (số chân / tên chân). */
  label: string;
  side: Side;
  /** Vị trí chân trong hệ toạ độ cục bộ của hình 2D. */
  pos2d: Point;
  /** Vị trí chân trong hệ toạ độ cục bộ của ký hiệu nguyên lý. */
  posSch: Point;
}

export interface ParamDef {
  key: string;
  label: string;
  kind: 'number' | 'text' | 'select' | 'multiline';
  default: string | number;
  unit?: string;
  options?: string[];
  min?: number;
  /** Thông số nội bộ (do mẫu/hãng đặt), không hiện trong bảng thuộc tính. */
  hidden?: boolean;
}

export interface DeviceDef {
  type: string;
  name: string;
  /** Tên tiếng Anh / từ khoá phụ để tìm kiếm. */
  en: string;
  category: CategoryId;
  /** Tiền tố ký hiệu thiết bị (QF, KM, KA, ...). */
  prefix: string;
  size2d: Size;
  sizeSch: Size;
  pins: PinDef[];
  shapes2d: Shape[];
  shapesSch: Shape[];
  params: ParamDef[];
  /** Thông số kỹ thuật cơ bản (hiển thị tham khảo). */
  specs: [string, string][];
  /** Nguyên lý hoạt động. */
  description: string;
}

export interface CategoryDef {
  id: CategoryId;
  name: string;
}

/* ------------------------------ Mạch điện ------------------------------ */

export interface DeviceInstance {
  id: string;
  type: string;
  tag: string;
  params: Record<string, string | number>;
}

export interface PinRef {
  deviceId: string;
  pinId: string;
}

export interface Connection {
  id: string;
  from: PinRef;
  to: PinRef;
  /** Màu dây do người dùng chọn (mã #rrggbb). Không có = màu tự động theo tên chân. */
  color?: string;
  /** Màu riêng của đầu B (đầu "Đến"). Không có = đầu B cùng màu với đầu A. */
  colorB?: string;
  /** Dây đi thủ công: các điểm gấp khúc (không gồm hai đầu chân) riêng cho từng trang. Không có = tự động. */
  route?: { view2d?: Point[]; schematic?: Point[] };
  /** Tiết diện ruột dẫn (mm²) và chiều dài dây (m): dùng tính sụt áp khi mô phỏng. Không có = bỏ qua sụt áp. */
  section?: number;
  length?: number;
  /**
   * Rẽ nhánh: đầu B (`to`) nằm giữa dây `wireId` tại vị trí s (0..1 theo chiều dài dây). Về điện đầu B vẫn là một
   * chân (chân đầu gần nhất của dây đó), nên mô phỏng và kiểm tra không đổi; tap chỉ quyết định hình vẽ.
   */
  tap?: { wireId: string; s: number };
}

export interface Layouts {
  view2d: Record<string, Placement>;
  schematic: Record<string, Placement>;
}

export interface CircuitProject {
  id: string;
  name: string;
  devices: Record<string, DeviceInstance>;
  /** Thứ tự tạo thiết bị (ổn định cho hiển thị và lưu trữ). */
  order: string[];
  connections: Connection[];
  layouts: Layouts;
}

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}
