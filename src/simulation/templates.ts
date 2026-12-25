import { addConnection, addDevice, createProject, parsePinKey } from '../model/circuit';
import { snap } from '../model/geometry';
import type { CircuitProject, ViewMode } from '../model/types';

/** Một mạch thực hành mẫu. Dữ liệu mạch được dựng bằng chính các hàm của dữ liệu trung tâm. */
export interface Template {
  id: string;
  name: string;
  summary: string;
  /** Các bước thử khi chạy mô phỏng. */
  howTo: string[];
  build: () => CircuitProject;
}

export interface Dev {
  key: string;
  type: string;
  tag?: string;
  params?: Record<string, string | number>;
  /** Vị trí theo ô lưới (cột, hàng). Hai trang dùng cỡ ô khác nhau và có thể sắp xếp độc lập sau đó. */
  at: [number, number];
}

const CELL: Record<ViewMode, { w: number; h: number; ox: number; oy: number }> = {
  view2d: { w: 250, h: 270, ox: 80, oy: 90 },
  schematic: { w: 310, h: 240, ox: 80, oy: 90 },
};

export function make(name: string, devs: Dev[], wires: [string, string][]): CircuitProject {
  let p = createProject(name);
  const ids: Record<string, string> = {};
  for (const d of devs) {
    const r = addDevice(p, d.type, 'view2d', { at: { x: 0, y: 0 } });
    p = r.project;
    ids[d.key] = r.id;
  }
  const devices = { ...p.devices };
  const layouts = { view2d: { ...p.layouts.view2d }, schematic: { ...p.layouts.schematic } };
  for (const d of devs) {
    const id = ids[d.key];
    devices[id] = {
      ...devices[id],
      tag: d.tag ?? devices[id].tag,
      params: { ...devices[id].params, ...(d.params ?? {}) },
    };
    for (const v of ['view2d', 'schematic'] as const) {
      layouts[v][id] = {
        x: snap(CELL[v].ox + d.at[0] * CELL[v].w),
        y: snap(CELL[v].oy + d.at[1] * CELL[v].h),
        rot: 0,
      };
    }
  }
  p = { ...p, devices, layouts };
  for (const [a, b] of wires) {
    const ref = (s: string) => {
      const [k, pin] = s.split('.');
      const r = parsePinKey(`${ids[k]}:${pin}`);
      if (!ids[k] || !r) throw new Error(`Mạch mẫu "${name}": chân không hợp lệ ${s}`);
      return r;
    };
    const res = addConnection(p, ref(a), ref(b));
    if (res.result !== 'ok') throw new Error(`Mạch mẫu "${name}": không nối được ${a} – ${b} (${res.result})`);
    p = res.project;
  }
  return p;
}

const trio = (a: string, b: string, pa: string[], pb: string[]): [string, string][] =>
  pa.map((x, i) => [`${a}.${x}`, `${b}.${pb[i]}`]);
const UP = ['1', '3', '5'];
const DOWN = ['2', '4', '6'];
const L3 = ['L1', 'L2', 'L3'];
const MOT = ['U1', 'V1', 'W1'];
const delta = (m: string): [string, string][] => [
  [`${m}.U1`, `${m}.W2`],
  [`${m}.V1`, `${m}.U2`],
  [`${m}.W1`, `${m}.V2`],
];

/* ------------------------------ 1. Đèn bật/tắt ------------------------------ */
const lamp = (): CircuitProject =>
  make(
    'Mạch đèn bật/tắt',
    [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'SA', type: 'selector', tag: 'SA1', at: [0, 1] },
      { key: 'HL', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [0, 2] },
    ],
    [
      ['G.L', 'SA.COM'],
      ['SA.P1', 'HL.X1'],
      ['HL.X2', 'G.N'],
    ],
  );

/* ------------------------------ 2. Tự giữ contactor ------------------------------ */
const selfHold = (): CircuitProject =>
  make(
    'Mạch tự giữ contactor',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [0, 1.1] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [1, 1.1] },
      { key: 'KM', type: 'contactor', tag: 'KM1', at: [0.7, 2.3] },
      { key: 'HL', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [2.2, 2.3] },
    ],
    [
      ['G.L1', 'SB1.11'],
      ['SB1.12', 'SB2.13'],
      ['SB1.12', 'KM.13'],
      ['SB2.14', 'KM.A1'],
      ['KM.14', 'KM.A1'],
      ['KM.A1', 'HL.X1'],
      ['KM.A2', 'G.N'],
      ['HL.X2', 'G.N'],
    ],
  );

/* ------------------------------ 3. Động cơ chạy trực tiếp ------------------------------ */
const direct = (): CircuitProject =>
  make(
    'Động cơ 3 pha chạy trực tiếp',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0, 1] },
      { key: 'KM', type: 'contactor', tag: 'KM1', at: [0, 2] },
      { key: 'FR', type: 'thermal', tag: 'FR1', at: [0, 3] },
      { key: 'M', type: 'motor3', tag: 'M1', at: [0, 4] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [2, 1.2] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [3, 1.2] },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM', DOWN, UP),
      ...trio('KM', 'FR', DOWN, UP),
      ...trio('FR', 'M', DOWN, MOT),
      ...delta('M'),
      ['G.PE', 'M.PE'],
      ['G.L1', 'FR.95'],
      ['FR.96', 'SB1.11'],
      ['SB1.12', 'SB2.13'],
      ['SB1.12', 'KM.13'],
      ['SB2.14', 'KM.A1'],
      ['KM.14', 'KM.A1'],
      ['KM.A2', 'G.N'],
    ],
  );

/* ------------------------------ 4. Đảo chiều quay ------------------------------ */
const reversing = (): CircuitProject =>
  make(
    'Đảo chiều quay động cơ 3 pha',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0.5, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0.5, 1] },
      { key: 'KM1', type: 'contactor', tag: 'KM1', at: [0, 2] },
      { key: 'KM2', type: 'contactor', tag: 'KM2', at: [1.1, 2] },
      { key: 'FR', type: 'thermal', tag: 'FR1', at: [0.5, 3] },
      { key: 'M', type: 'motor3', tag: 'M1', at: [0.5, 4] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [2.6, 0.9] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [3.5, 1.9] },
      { key: 'SB3', type: 'pb_start', tag: 'SB3', at: [4.4, 1.9] },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM1', DOWN, UP),
      ...trio('QF', 'KM2', DOWN, UP),
      ...trio('KM1', 'FR', DOWN, UP),
      ['KM2.2', 'FR.5'],
      ['KM2.4', 'FR.3'],
      ['KM2.6', 'FR.1'],
      ...trio('FR', 'M', DOWN, MOT),
      ...delta('M'),
      ['G.PE', 'M.PE'],
      ['G.L1', 'FR.95'],
      ['FR.96', 'SB1.11'],
      ['SB1.12', 'SB2.13'],
      ['SB1.12', 'SB3.13'],
      ['SB1.12', 'KM1.13'],
      ['SB1.12', 'KM2.13'],
      ['SB2.14', 'KM1.14'],
      ['SB3.14', 'KM2.14'],
      ['SB2.14', 'KM2.22'],
      ['KM2.21', 'KM1.A1'],
      ['SB3.14', 'KM1.22'],
      ['KM1.21', 'KM2.A1'],
      ['KM1.A2', 'G.N'],
      ['KM2.A2', 'G.N'],
    ],
  );


/* ------------------------------ 22. Băng tải thuận / nghịch ------------------------------ */
const conveyorRev = (): CircuitProject =>
  make(
    'Băng tải chạy thuận / nghịch',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0.5, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0.5, 1] },
      { key: 'KM1', type: 'contactor', tag: 'KM1', at: [0, 2] },
      { key: 'KM2', type: 'contactor', tag: 'KM2', at: [1.1, 2] },
      { key: 'FR', type: 'thermal', tag: 'FR1', at: [0.5, 3] },
      { key: 'M', type: 'conveyor', tag: 'M1', at: [0.2, 4] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [2.6, 0.9] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [3.5, 1.9] },
      { key: 'SB3', type: 'pb_start', tag: 'SB3', at: [4.4, 1.9] },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM1', DOWN, UP),
      ...trio('QF', 'KM2', DOWN, UP),
      ...trio('KM1', 'FR', DOWN, UP),
      ['KM2.2', 'FR.5'],
      ['KM2.4', 'FR.3'],
      ['KM2.6', 'FR.1'],
      ['FR.2', 'M.U'],
      ['FR.4', 'M.V'],
      ['FR.6', 'M.W'],
      ['G.PE', 'M.PE'],
      ['G.L1', 'FR.95'],
      ['FR.96', 'SB1.11'],
      ['SB1.12', 'SB2.13'],
      ['SB1.12', 'SB3.13'],
      ['SB1.12', 'KM1.13'],
      ['SB1.12', 'KM2.13'],
      ['SB2.14', 'KM1.14'],
      ['SB3.14', 'KM2.14'],
      ['SB2.14', 'KM2.22'],
      ['KM2.21', 'KM1.A1'],
      ['SB3.14', 'KM1.22'],
      ['KM1.21', 'KM2.A1'],
      ['KM1.A2', 'G.N'],
      ['KM2.A2', 'G.N'],
    ],
  );

/* ------------------------------ Băng tải đa năng ------------------------------ */
const conveyorPro = (): CircuitProject =>
  make(
    'Băng tải đa năng: thùng hàng, cảm biến, đếm',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0.5, 0] },
      { key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: 24 }, at: [4.5, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0.5, 1] },
      { key: 'KM1', type: 'contactor', tag: 'KM1', at: [0.5, 2] },
      { key: 'FR', type: 'thermal', tag: 'FR1', at: [0.5, 3] },
      { key: 'M', type: 'conveyor_pro', tag: 'M1', params: { autofeed: 5, endAct: 'Rơi khỏi băng' }, at: [0.2, 4.2] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [2.6, 0.9] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [3.5, 1.9] },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 24 }, at: [4.6, 3.2] },
      { key: 'HL2', type: 'lamp', tag: 'HL2', params: { voltage: 24 }, at: [5.6, 3.2] },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM1', DOWN, UP),
      ...trio('KM1', 'FR', DOWN, UP),
      ['FR.2', 'M.U'],
      ['FR.4', 'M.V'],
      ['FR.6', 'M.W'],
      ['G.PE', 'M.PE'],
      ['G.L1', 'FR.95'],
      ['FR.96', 'SB1.11'],
      ['SB1.12', 'SB2.13'],
      ['SB1.12', 'KM1.13'],
      ['SB2.14', 'KM1.14'],
      ['SB2.14', 'KM1.A1'],
      ['KM1.A2', 'G.N'],
      // Cảm biến 24 V: S1 (đầu băng) sáng HL1, S2 (cuối băng) sáng HL2.
      ['V.+', 'M.P'],
      ['V.-', 'M.N'],
      ['M.O1', 'HL1.X1'],
      ['HL1.X2', 'V.-'],
      ['M.O2', 'HL2.X1'],
      ['HL2.X2', 'V.-'],
    ],
  );

/* ------------------------------ Băng tải phân loại ------------------------------ */
const sortRig = (height: boolean): CircuitProject =>
  make(
    height ? 'Băng tải phân loại thùng cao/thấp bằng cảm biến khoảng cách' : 'Băng tải phân loại: PLC gạt thùng theo encoder',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0.5, 0] },
      { key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: 24 }, at: [5.5, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0.5, 1] },
      { key: 'KM1', type: 'contactor', tag: 'KM1', at: [0.5, 2] },
      { key: 'FR', type: 'thermal', tag: 'FR1', at: [0.5, 3] },
      { key: 'M', type: 'conveyor_sort', tag: 'M1', params: height ? { autofeed: 6, endAct: 'Rơi khỏi băng', boxMix: 'Xen kẽ nhỏ-vừa-to' } : { autofeed: 6, endAct: 'Rơi khỏi băng' }, at: [0.2, 4.2] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [2.6, 0.9] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [3.5, 1.9] },
      { key: 'SA1', type: 'selector', tag: 'SA1', at: [4.5, 1.2] },
      { key: 'P', type: 'plc_fx3u14', tag: 'PLC1', params: { program: height
        ? '// I0 = S1, I1 = cho phép gạt, I2 = xung encoder, AI0 = chiều cao thùng dưới S1 (0-10 V, 10 V = 0,5 m)\n// Thùng cao hơn 0,3 m (AI0 > 2450) thì nhớ vào M0 rồi gạt xuống nhánh\nC1 = HSC(I2, I0, 99999)\nSET M0 = I0 AND I1 AND AI0 > 2450\nRESET M0 = C1.CV >= 1300\nQ0 = M0 AND C1.CV >= 780 AND C1.CV < 1300'
        : '// I0 = S1 (đầu băng), I1 = chọn gạt, I2 = xung encoder EA\n// Q0 = cuộn gạt Y1\nC1 = HSC(I2, I0, 99999)\nQ0 = I1 AND C1.CV >= 780 AND C1.CV < 1300' }, at: [3, 3.2] },
      ...(height ? [{ key: 'XA', type: 'plcx_ai4', tag: 'EXP1', at: [4.5, 3.2] as [number, number] }] : []),
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM1', DOWN, UP),
      ...trio('KM1', 'FR', DOWN, UP),
      ['FR.2', 'M.U'], ['FR.4', 'M.V'], ['FR.6', 'M.W'], ['G.PE', 'M.PE'],
      ['G.L1', 'FR.95'], ['FR.96', 'SB1.11'], ['SB1.12', 'SB2.13'], ['SB1.12', 'KM1.13'],
      ['SB2.14', 'KM1.14'], ['SB2.14', 'KM1.A1'], ['KM1.A2', 'G.N'],
      // PLC cấp điện 220 V; ngõ vào nhận 24 V PNP (chung nối 0 V).
      ['G.L1', 'P.L'], ['G.N', 'P.N'], ['V.-', 'P.IC'],
      ['V.+', 'M.P'], ['V.-', 'M.N'],
      ['M.O1', 'P.I0'], ['M.EA', 'P.I2'],
      ['V.+', 'SA1.COM'], ['SA1.P1', 'P.I1'],
      // Ngõ ra Q0 cấp 24 V DC cho cuộn gạt Y1-Y2.
      ['V.+', 'P.1L'], ['P.Q0', 'M.Y1'], ['M.Y2', 'V.-'],
      ...(height ? [['M.AO', 'XA.AI0'], ['V.-', 'XA.AIC']] : []),
    ] as [string, string][],
  );
/* ------------------------------ Băng tải an toàn / cân ------------------------------ */
const safeRig = (weigh: boolean): CircuitProject =>
  make(
    weigh ? 'Băng tải cân: PLC loại thùng thiếu hàng' : 'Băng tải an toàn: dây kéo dừng khẩn cấp và chống lệch băng',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0.5, 0] },
      ...(weigh ? [{ key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: 24 }, at: [5.5, 0] as [number, number] }] : []),
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0.5, 1] },
      { key: 'KM1', type: 'contactor', tag: 'KM1', at: [0.5, 2] },
      { key: 'FR', type: 'thermal', tag: 'FR1', at: [0.5, 3] },
      { key: 'M', type: 'conveyor_safe', tag: 'M1', params: weigh ? { autofeed: 6, endAct: 'Rơi khỏi băng', lightEvery: 4 } : { autofeed: 6, endAct: 'Rơi khỏi băng', burn: 'Không (chỉ cảnh báo)' }, at: [0.2, 4.2] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [2.6, 0.9] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [3.5, 1.9] },
      ...(weigh ? [
        { key: 'SA1', type: 'selector', tag: 'SA1', at: [4.5, 1.2] as [number, number] },
        { key: 'P', type: 'plc_fx3u14', tag: 'PLC1', params: { program: '// I0 = S1, I1 = cho phép loại, I2 = xung encoder, AI0 = cân (0-10 V, 10 V = 10 kg)\n// Thùng nhẹ hơn 4 kg (AI0 < 1640) lúc nằm trên bàn cân thì nhớ vào M0 rồi gạt xuống nhánh\nC1 = HSC(I2, I0, 99999)\nSET M0 = I1 AND C1.CV >= 220 AND C1.CV <= 350 AND AI0 > 100 AND AI0 < 1640\nRESET M0 = C1.CV >= 1300\nQ0 = M0 AND C1.CV >= 780 AND C1.CV < 1300' }, at: [3, 3.2] as [number, number] },
        { key: 'XA', type: 'plcx_ai4', tag: 'EXP1', at: [4.5, 3.2] as [number, number] },
      ] : []),
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM1', DOWN, UP),
      ...trio('KM1', 'FR', DOWN, UP),
      ['FR.2', 'M.U'], ['FR.4', 'M.V'], ['FR.6', 'M.W'], ['G.PE', 'M.PE'],
      // Mạch dừng: hai dây kéo và hai cảm biến lệch băng (thường đóng) mắc nối tiếp trước nút STOP.
      ['G.L1', 'FR.95'], ['FR.96', 'M.ZA1'], ['M.ZA2', 'M.ZB1'], ['M.ZB2', 'M.MA1'], ['M.MA2', 'M.MB1'], ['M.MB2', 'SB1.11'],
      ['SB1.12', 'SB2.13'], ['SB1.12', 'KM1.13'],
      ['SB2.14', 'KM1.14'], ['SB2.14', 'KM1.A1'], ['KM1.A2', 'G.N'],
      ...(weigh ? [
        ['V.+', 'M.P'], ['V.-', 'M.N'],
        ['G.L1', 'P.L'], ['G.N', 'P.N'], ['V.-', 'P.IC'],
        ['M.O1', 'P.I0'], ['M.EA', 'P.I2'],
        ['V.+', 'SA1.COM'], ['SA1.P1', 'P.I1'],
        ['V.+', 'P.1L'], ['P.Q0', 'M.Y1'], ['M.Y2', 'V.-'],
        ['M.AW', 'XA.AI0'], ['V.-', 'XA.AIC'],
      ] : []),
    ] as [string, string][],
  );
const conveyorSafe = () => safeRig(false);
const conveyorWeigh = () => safeRig(true);
const conveyorSort = () => sortRig(false);
const conveyorHeight = () => sortRig(true);

/* ------------------------------ 5. Khởi động sao – tam giác ------------------------------ */
const starDelta = (): CircuitProject =>
  make(
    'Khởi động sao – tam giác',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0, 1] },
      { key: 'KM1', type: 'contactor', tag: 'KM1', at: [0, 2] },
      { key: 'FR', type: 'thermal', tag: 'FR1', at: [0, 3] },
      { key: 'M', type: 'motor3', tag: 'M1', at: [0, 4.3] },
      { key: 'KM3', type: 'contactor', tag: 'KM3', at: [1.2, 3.5] },
      { key: 'KM2', type: 'contactor', tag: 'KM2', at: [1.2, 5.3] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [2.7, 0.9] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [3.6, 1.9] },
      { key: 'KT', type: 'timer', tag: 'KT1', params: { delay: 5, mode: 'ON-delay' }, at: [3.6, 3.4] },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM1', DOWN, UP),
      ...trio('KM1', 'FR', DOWN, UP),
      ...trio('FR', 'M', DOWN, MOT),
      // Tam giác (KM3): đầu vào lấy từ sau rơ-le nhiệt, đầu ra vào W2, U2, V2.
      ['KM3.1', 'FR.2'],
      ['KM3.3', 'FR.4'],
      ['KM3.5', 'FR.6'],
      ['KM3.2', 'M.W2'],
      ['KM3.4', 'M.U2'],
      ['KM3.6', 'M.V2'],
      // Sao (KM2): chập ba đầu cuối U2, V2, W2.
      ['KM2.1', 'M.U2'],
      ['KM2.3', 'M.V2'],
      ['KM2.5', 'M.W2'],
      ['KM2.2', 'KM2.4'],
      ['KM2.4', 'KM2.6'],
      ['G.PE', 'M.PE'],
      // Điều khiển
      ['G.L1', 'FR.95'],
      ['FR.96', 'SB1.11'],
      ['SB1.12', 'SB2.13'],
      ['SB1.12', 'KM1.13'],
      ['SB2.14', 'KM1.14'],
      ['SB2.14', 'KM1.A1'],
      ['SB2.14', 'KT.A1'],
      ['SB2.14', 'KT.15'],
      ['KT.16', 'KM3.22'],
      ['KM3.21', 'KM2.A1'],
      ['KT.18', 'KM2.22'],
      ['KM2.21', 'KM3.A1'],
      ['KM1.A2', 'G.N'],
      ['KM2.A2', 'G.N'],
      ['KM3.A2', 'G.N'],
      ['KT.A2', 'G.N'],
    ],
  );

/* ------------------------------ 6. Rơ-le thời gian ------------------------------ */
const timer = (): CircuitProject =>
  make(
    'Mạch rơ-le thời gian ON-delay',
    [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'SA', type: 'selector', tag: 'SA1', at: [0, 1.2] },
      { key: 'KT', type: 'timer', tag: 'KT1', params: { delay: 5, mode: 'ON-delay', coilVoltage: '220 V AC' }, at: [1.3, 2.3] },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [0.9, 3.7] },
      { key: 'HL2', type: 'lamp', tag: 'HL2', params: { voltage: 220 }, at: [2.1, 3.7] },
    ],
    [
      ['G.L', 'SA.COM'],
      ['SA.P1', 'KT.A1'],
      ['SA.P1', 'KT.15'],
      ['KT.A2', 'G.N'],
      ['KT.16', 'HL1.X1'],
      ['KT.18', 'HL2.X1'],
      ['HL1.X2', 'G.N'],
      ['HL2.X2', 'G.N'],
    ],
  );


/* ------------------------------ 7. Hai động cơ chạy tuần tự ------------------------------ */
const sequence = (): CircuitProject =>
  make(
    'Hai động cơ chạy tuần tự',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0.7, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0.7, 1] },
      { key: 'KM1', type: 'contactor', tag: 'KM1', at: [0, 2] },
      { key: 'FR1', type: 'thermal', tag: 'FR1', at: [0, 3] },
      { key: 'M1', type: 'motor3', tag: 'M1', at: [0, 4] },
      { key: 'KM2', type: 'contactor', tag: 'KM2', at: [1.5, 2] },
      { key: 'FR2', type: 'thermal', tag: 'FR2', at: [1.5, 3] },
      { key: 'M2', type: 'motor3', tag: 'M2', at: [1.5, 4] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [3.2, 0.9] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [4.1, 1.9] },
      { key: 'SB3', type: 'pb_start', tag: 'SB3', at: [5.0, 2.9] },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM1', DOWN, UP),
      ...trio('QF', 'KM2', DOWN, UP),
      ...trio('KM1', 'FR1', DOWN, UP),
      ...trio('KM2', 'FR2', DOWN, UP),
      ...trio('FR1', 'M1', DOWN, MOT),
      ...trio('FR2', 'M2', DOWN, MOT),
      ...delta('M1'),
      ...delta('M2'),
      ['G.PE', 'M1.PE'],
      ['G.PE', 'M2.PE'],
      // Điều khiển: rơ-le nhiệt của cả hai động cơ nối tiếp để cắt chung.
      ['G.L1', 'FR1.95'],
      ['FR1.96', 'FR2.95'],
      ['FR2.96', 'SB1.11'],
      ['SB1.12', 'SB2.13'],
      ['SB1.12', 'KM1.13'],
      ['SB2.14', 'KM1.A1'],
      ['KM1.14', 'SB2.14'],
      // M2 chỉ khởi động được khi KM1 đang giữ (nút SB3 lấy điện từ nhánh tự giữ của KM1).
      ['SB2.14', 'SB3.13'],
      ['SB3.14', 'KM2.A1'],
      ['KM2.13', 'SB2.14'],
      ['KM2.14', 'SB3.14'],
      ['KM1.A2', 'G.N'],
      ['KM2.A2', 'G.N'],
    ],
  );

/* ------------------------------ 8. Dừng khẩn cấp ------------------------------ */
const emergency = (): CircuitProject =>
  make(
    'Động cơ có dừng khẩn cấp',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0, 1] },
      { key: 'KM', type: 'contactor', tag: 'KM1', at: [0, 2] },
      { key: 'FR', type: 'thermal', tag: 'FR1', at: [0, 3] },
      { key: 'M', type: 'motor3', tag: 'M1', at: [0, 4] },
      { key: 'SB0', type: 'pb_stop', tag: 'SB0', at: [2.1, 0.4] },
      { key: 'SB3', type: 'pb_start', tag: 'SB3', at: [3.0, 1.1] },
      { key: 'KA', type: 'relay', tag: 'KA1', params: { coilVoltage: '220 V AC' }, at: [2.3, 2.2] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [4.0, 2.6] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [4.9, 3.5] },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [2.1, 4.3] },
      { key: 'HL2', type: 'lamp', tag: 'HL2', params: { voltage: 220 }, at: [3.4, 4.3] },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM', DOWN, UP),
      ...trio('KM', 'FR', DOWN, UP),
      ...trio('FR', 'M', DOWN, MOT),
      ...delta('M'),
      ['G.PE', 'M.PE'],
      // Mạch an toàn: KA1 chỉ hút khi SB0 không bị nhấn, giữ bằng tiếp điểm 11-14, phải bấm SB3 (reset) để hút lại.
      ['G.L1', 'SB0.11'],
      ['SB0.12', 'SB3.13'],
      ['SB3.14', 'KA.A1'],
      ['SB0.12', 'KA.11'],
      ['KA.14', 'KA.A1'],
      ['KA.A2', 'G.N'],
      // Mạch chạy: chỉ có điện khi KA1 đã hút (tiếp điểm 21-24).
      ['G.L1', 'KA.21'],
      ['KA.24', 'FR.95'],
      ['FR.96', 'SB1.11'],
      ['SB1.12', 'SB2.13'],
      ['SB1.12', 'KM.13'],
      ['SB2.14', 'KM.A1'],
      ['KM.14', 'KM.A1'],
      ['KM.A2', 'G.N'],
      // Đèn: HL1 báo chạy, HL2 báo đang dừng khẩn cấp / chưa reset (KA1 nhả).
      ['KM.A1', 'HL1.X1'],
      ['HL1.X2', 'G.N'],
      ['KA.22', 'HL2.X1'],
      ['HL2.X2', 'G.N'],
    ],
  );

/* ------------------------------ 9. Biến áp điều khiển ------------------------------ */
const trafoControl = (): CircuitProject =>
  make(
    'Điều khiển 24 V qua biến áp',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0, 1] },
      { key: 'KM', type: 'contactor', tag: 'KM1', params: { coilVoltage: '24 V AC' }, at: [0, 2] },
      { key: 'FR', type: 'thermal', tag: 'FR1', at: [0, 3] },
      { key: 'M', type: 'motor3', tag: 'M1', at: [0, 4] },
      { key: 'T', type: 'transformer', tag: 'T1', params: { primary: 380, secondary: 24 }, at: [2.1, 0.5] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [2.6, 1.6] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [3.5, 2.6] },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 24 }, at: [2.4, 3.8] },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM', DOWN, UP),
      ...trio('KM', 'FR', DOWN, UP),
      ...trio('FR', 'M', DOWN, MOT),
      ...delta('M'),
      ['G.PE', 'M.PE'],
      // Sơ cấp biến áp 380 V lấy giữa hai pha; thứ cấp 24 V AC cấp cho mạch điều khiển.
      ['G.L1', 'T.1U1'],
      ['G.L2', 'T.1U2'],
      ['T.2U1', 'FR.95'],
      ['FR.96', 'SB1.11'],
      ['SB1.12', 'SB2.13'],
      ['SB1.12', 'KM.13'],
      ['SB2.14', 'KM.A1'],
      ['KM.14', 'KM.A1'],
      ['KM.A2', 'T.2U2'],
      ['KM.A1', 'HL1.X1'],
      ['HL1.X2', 'T.2U2'],
    ],
  );

/* ------------------------------ 10. Nguồn DC 24 V điều khiển tải AC ------------------------------ */
const dcControl = (): CircuitProject =>
  make(
    'Điều khiển DC 24 V đóng cắt tải AC',
    [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'FU', type: 'fuse', tag: 'FU1', at: [0, 1.1] },
      { key: 'PS', type: 'psu', tag: 'PS1', params: { output: 24 }, at: [0, 2.2] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [1.7, 1.2] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [2.6, 2.2] },
      { key: 'KA', type: 'relay', tag: 'KA1', params: { coilVoltage: '24 V DC' }, at: [1.6, 3.3] },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 24 }, at: [0.5, 4.4] },
      { key: 'HL2', type: 'lamp', tag: 'HL2', params: { voltage: 220 }, at: [2.8, 4.4] },
    ],
    [
      ['G.L', 'FU.1'],
      ['FU.2', 'PS.L'],
      ['G.N', 'PS.N'],
      // Mạch điều khiển 24 V DC: tự giữ bằng tiếp điểm 21-24 của KA1.
      ['PS.+', 'SB1.11'],
      ['SB1.12', 'SB2.13'],
      ['SB1.12', 'KA.21'],
      ['KA.24', 'SB2.14'],
      ['SB2.14', 'KA.A1'],
      ['KA.A2', 'PS.-'],
      ['KA.A1', 'HL1.X1'],
      ['HL1.X2', 'PS.-'],
      // Tiếp điểm 11-14 của KA1 đóng cắt đèn 220 V (mạch lực AC cách ly với mạch DC).
      ['FU.2', 'KA.11'],
      ['KA.14', 'HL2.X1'],
      ['HL2.X2', 'G.N'],
    ],
  );

/* ------------------------------ 11. Bảo vệ mất pha ------------------------------ */
const phaseLoss = (): CircuitProject =>
  make(
    'Bảo vệ mất pha cho động cơ',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0.7, 0] },
      { key: 'SA', type: 'selector', tag: 'SA1', params: { initial: 'I' }, at: [2.2, 0.7] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0.7, 1.4] },
      { key: 'KP', type: 'protection', tag: 'KP1', at: [2.3, 2.3] },
      { key: 'KM', type: 'contactor', tag: 'KM1', at: [0.7, 2.6] },
      { key: 'FR', type: 'thermal', tag: 'FR1', at: [0.7, 3.6] },
      { key: 'M', type: 'motor3', tag: 'M1', at: [0.7, 4.6] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [3.8, 1.2] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [4.7, 2.2] },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [3.5, 4.2] },
      { key: 'HL2', type: 'lamp', tag: 'HL2', params: { voltage: 220 }, at: [4.7, 4.2] },
    ],
    [
      ['G.L1', 'QF.1'],
      ['G.L2', 'QF.3'],
      // Pha L3 đi qua công tắc SA1: gạt về 0 để mô phỏng mất pha.
      ['G.L3', 'SA.COM'],
      ['SA.P1', 'QF.5'],
      ...trio('QF', 'KM', DOWN, UP),
      ...trio('KM', 'FR', DOWN, UP),
      ...trio('FR', 'M', DOWN, MOT),
      ...delta('M'),
      ['G.PE', 'M.PE'],
      // Rơ-le giám sát pha đo sau áp tô mát; tiếp điểm 11-14 cho phép chạy, 11-12 báo lỗi.
      ['QF.2', 'KP.L1'],
      ['QF.4', 'KP.L2'],
      ['QF.6', 'KP.L3'],
      ['G.L1', 'KP.11'],
      ['KP.14', 'FR.95'],
      ['FR.96', 'SB1.11'],
      ['SB1.12', 'SB2.13'],
      ['SB1.12', 'KM.13'],
      ['SB2.14', 'KM.A1'],
      ['KM.14', 'KM.A1'],
      ['KM.A2', 'G.N'],
      ['KM.A1', 'HL1.X1'],
      ['HL1.X2', 'G.N'],
      ['KP.12', 'HL2.X1'],
      ['HL2.X2', 'G.N'],
    ],
  );

/* ------------------------------ 12. Biến tần ------------------------------ */
const vfdDrive = (): CircuitProject =>
  make(
    'Động cơ chạy qua biến tần',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0.4, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0.4, 1] },
      { key: 'INV', type: 'vfd', tag: 'INV1', params: { frequency: 30 }, at: [0.4, 2.1] },
      { key: 'M', type: 'motor3', tag: 'M1', at: [0.4, 3.6] },
      { key: 'SA1', type: 'selector', tag: 'SA1', params: { initial: '0' }, at: [2.3, 1.7] },
      { key: 'SA2', type: 'selector', tag: 'SA2', params: { initial: '0' }, at: [3.4, 1.7] },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [3.4, 3.2] },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'INV', DOWN, L3),
      ['INV.U', 'M.U1'],
      ['INV.V', 'M.V1'],
      ['INV.W', 'M.W1'],
      ...delta('M'),
      ['G.PE', 'M.PE'],
      // Lệnh chạy: SA1 nối FWD với COM, SA2 nối REV với COM.
      ['INV.FWD', 'SA1.COM'],
      ['SA1.P1', 'INV.COM'],
      ['INV.REV', 'SA2.COM'],
      ['SA2.P1', 'INV.COM'],
      // Rơ-le báo lỗi R1A-R1C cấp cho đèn đỏ.
      ['G.L1', 'INV.R1A'],
      ['INV.R1C', 'HL1.X1'],
      ['HL1.X2', 'G.N'],
    ],
  );

/* ------------------------------ 13. PLC khởi động / dừng ------------------------------ */
const plcMotor = (): CircuitProject =>
  make(
    'PLC điều khiển động cơ start / stop',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0, 1] },
      { key: 'KM', type: 'contactor', tag: 'KM1', at: [0, 2.1] },
      { key: 'M', type: 'motor3', tag: 'M1', at: [0, 3.6] },
      {
        key: 'PLC',
        type: 'plc',
        tag: 'PLC1',
        params: { program: '// Q0 tự giữ; SB1 (thường đóng) mở ra thì I1 mất điện\nQ0 = (I0 OR Q0) AND I1\nQ1 = Q0' },
        at: [2.4, 1.1],
      },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [1.5, 0.1] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [2.5, 0.1] },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [4.4, 1.5] },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM', DOWN, UP),
      ['KM.2', 'M.U1'],
      ['KM.4', 'M.V1'],
      ['KM.6', 'M.W1'],
      ...delta('M'),
      ['G.PE', 'M.PE'],
      // Nguồn PLC và nguồn ngõ vào (220 V AC giữa L1 và N).
      ['G.L1', 'PLC.L'],
      ['G.N', 'PLC.N'],
      ['G.N', 'PLC.IC'],
      ['G.L1', 'SB1.11'],
      ['SB1.12', 'PLC.I1'],
      ['G.L1', 'SB2.13'],
      ['SB2.14', 'PLC.I0'],
      // Ngõ ra Q0 điều khiển cuộn KM1, Q1 sáng đèn báo chạy.
      ['G.L1', 'PLC.1L'],
      ['PLC.Q0', 'KM.A1'],
      ['KM.A2', 'G.N'],
      ['PLC.Q1', 'HL1.X1'],
      ['HL1.X2', 'G.N'],
    ],
  );

/* ------------------------------ 14. PLC đèn nháy luân phiên ------------------------------ */
const plcBlink = (): CircuitProject =>
  make(
    'PLC đèn luân phiên dùng bộ định thời',
    [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0.4] },
      { key: 'SA1', type: 'selector', tag: 'SA1', params: { initial: '0' }, at: [1.2, 0] },
      {
        key: 'PLC',
        type: 'plc',
        tag: 'PLC1',
        params: {
          program:
            '// Bật SA1: HL1 sáng 2 s, rồi HL2 sáng 2 s, lặp lại\nT1 = TON(I0 AND NOT T2, 2)\nT2 = TON(T1, 2)\nQ0 = I0 AND NOT T1\nQ1 = T1',
        },
        at: [2.4, 0.8],
      },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [4.3, 0.3] },
      { key: 'HL2', type: 'lamp', tag: 'HL2', params: { voltage: 220 }, at: [4.3, 1.5] },
    ],
    [
      ['G.L', 'PLC.L'],
      ['G.N', 'PLC.N'],
      ['G.N', 'PLC.IC'],
      ['G.L', 'SA1.COM'],
      ['SA1.P1', 'PLC.I0'],
      ['G.L', 'PLC.1L'],
      ['PLC.Q0', 'HL1.X1'],
      ['HL1.X2', 'G.N'],
      ['PLC.Q1', 'HL2.X1'],
      ['HL2.X2', 'G.N'],
    ],
  );

/* ------------------------------ 14b. PLC đếm sản phẩm ------------------------------ */
/* ------------------------------ PLC FX3U-24MR có mô-đun mở rộng ------------------------------ */
const plcExpand = (): CircuitProject =>
  make(
    'PLC FX3U-24MR có mô-đun mở rộng vào/ra',
    [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0.2] },
      { key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: 24 }, at: [0, 1.6] },
      {
        key: 'PLC',
        type: 'plc_fx3u24',
        tag: 'PLC1',
        params: {
          program:
            '// X20, X21 là ngõ vào 1 và 2 của mô-đun mở rộng; Y20 là ngõ ra 1 của mô-đun ra\nY20 = (X20 OR Y20) AND X21\nY0 = Y20',
        },
        at: [2.4, 0.2],
      },
      { key: 'XI', type: 'plcx_i8', tag: 'EXP1', params: { host: 'PLC1' }, at: [1.2, 1.4] },
      { key: 'XO', type: 'plcx_o8', tag: 'EXP2', params: { host: 'PLC1' }, at: [4.2, 1.4] },
      { key: 'SB1', type: 'pb_start', tag: 'SB1', at: [0.2, 3.1] },
      { key: 'SB2', type: 'pb_stop', tag: 'SB2', at: [1.2, 3.1] },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [5.6, 1.2] },
      { key: 'HL2', type: 'lamp', tag: 'HL2', params: { voltage: 220 }, at: [5.6, 0.1] },
    ],
    [
      ['G.L', 'PLC.L'],
      ['G.N', 'PLC.N'],
      // Ngõ vào của mô-đun mở rộng dùng nguồn 24 V DC, chung IC nối 0 V.
      ['V.-', 'XI.IC'],
      ['V.+', 'SB1.13'],
      ['SB1.14', 'XI.I0'],
      ['V.+', 'SB2.11'],
      ['SB2.12', 'XI.I1'],
      // Ngõ ra Q16 (Y20) của mô-đun ra sáng HL1; ngõ ra Q0 (Y0) của CPU sáng HL2.
      ['G.L', 'XO.1L'],
      ['XO.Q0', 'HL1.X1'],
      ['HL1.X2', 'G.N'],
      ['G.L', 'PLC.1L'],
      ['PLC.Q0', 'HL2.X1'],
      ['HL2.X2', 'G.N'],
    ],
  );

const plcModbus = (): CircuitProject =>
  make(
    'PLC chủ-tớ Modbus RS485',
    [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0.2] },
      { key: 'P1', type: 'plc', tag: 'PLC1', params: { program: '// PLC chủ: ghi I0 vào D0 của tớ, đọc D1 của tớ về Q0\nMBW(2, 0, I0)\nD2 = MBR(2, 1)\nQ0 = D2 > 0' }, at: [2.2, 0.2] },
      { key: 'P2', type: 'plc', tag: 'PLC2', params: { program: '// PLC tớ (địa chỉ 2): D0 do chủ ghi\nQ0 = D0 > 0\nD1 = I0' }, at: [2.2, 3.4] },
      { key: 'M1', type: 'plcx_485', tag: 'COM1', params: { host: 'PLC1', role: 'Master' }, at: [4.6, 1.6] },
      { key: 'M2', type: 'plcx_485', tag: 'COM2', params: { host: 'PLC2', role: 'Slave', addr: 2 }, at: [4.6, 3.4] },
      { key: 'SB1', type: 'pb_start', tag: 'SB1', at: [0.2, 1.8] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [0.2, 3.6] },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [6.2, 0.2] },
      { key: 'HL2', type: 'lamp', tag: 'HL2', params: { voltage: 220 }, at: [6.2, 3.4] },
    ],
    [
      ['G.L', 'P1.L'], ['G.N', 'P1.N'], ['G.L', 'P2.L'], ['G.N', 'P2.N'],
      ['G.N', 'P1.IC'], ['G.N', 'P2.IC'],
      ['G.L', 'SB1.13'], ['SB1.14', 'P1.I0'], ['G.L', 'SB2.13'], ['SB2.14', 'P2.I0'],
      ['G.L', 'P1.1L'], ['P1.Q0', 'HL1.X1'], ['HL1.X2', 'G.N'],
      ['G.L', 'P2.1L'], ['P2.Q0', 'HL2.X1'], ['HL2.X2', 'G.N'],
      ['M1.A', 'M2.A'], ['M1.B', 'M2.B'],
    ],
  );

const plcCount = (): CircuitProject =>
  make(
    'PLC đếm số lần nhấn bằng bộ đếm CTU',
    [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0.6] },
      { key: 'SB1', type: 'pb_start', tag: 'SB1', at: [1.2, 0] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [1.2, 1.4] },
      {
        key: 'PLC',
        type: 'plc',
        tag: 'PLC1',
        params: {
          program:
            '// SB1 (I0) đếm sản phẩm, SB2 (I1) xoá bộ đếm. Đủ 3 lần thì HL1 sáng.\nC1 = CTU(I0, I1, 3)\nQ0 = C1\n// HL2 sáng khi đã đếm được ít nhất 1 sản phẩm\nQ1 = C1.CV >= 1',
        },
        at: [2.6, 0.8],
      },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [4.5, 0.3] },
      { key: 'HL2', type: 'lamp', tag: 'HL2', params: { voltage: 220 }, at: [4.5, 1.5] },
    ],
    [
      ['G.L', 'PLC.L'],
      ['G.N', 'PLC.N'],
      ['G.N', 'PLC.IC'],
      ['G.L', 'SB1.13'],
      ['SB1.14', 'PLC.I0'],
      ['G.L', 'SB2.13'],
      ['SB2.14', 'PLC.I1'],
      ['G.L', 'PLC.1L'],
      ['PLC.Q0', 'HL1.X1'],
      ['HL1.X2', 'G.N'],
      ['PLC.Q1', 'HL2.X1'],
      ['HL2.X2', 'G.N'],
    ],
  );

/* ------------------------------ 15. Xi lanh khí nén ------------------------------ */
const pneumatic = (): CircuitProject =>
  make(
    'Xi lanh khí nén điều khiển van 5/2',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0, 1] },
      { key: 'MC', type: 'compressor', tag: 'MC1', at: [0, 2.2] },
      { key: 'AF', type: 'airfilter', tag: 'AF1', at: [1.6, 2.2] },
      { key: 'AR', type: 'regulator', tag: 'AR1', at: [2.8, 2.2] },
      { key: 'YV', type: 'valve52', tag: 'YV1', at: [2.8, 3.4] },
      { key: 'MA', type: 'cyl_double', tag: 'MA1', at: [4.3, 3.4] },
      { key: 'PS', type: 'psu', tag: 'PS1', params: { output: 24 }, at: [1.6, 0.2] },
      { key: 'SB1', type: 'pb_start', tag: 'SB1', at: [3.0, 1.0] },
      { key: 'BM', type: 'cylsensor', tag: 'BM1', params: { cylinder: 'MA1', position: 'Duỗi hết hành trình' }, at: [4.4, 1.0] },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 24 }, at: [4.4, 2.1] },
    ],
    [
      ['G.L1', 'QF.1'], ['G.L2', 'QF.3'], ['G.L3', 'QF.5'],
      ['QF.2', 'MC.U'], ['QF.4', 'MC.V'], ['QF.6', 'MC.W'],
      // Đường khí: máy nén → lọc → điều áp → van 5/2 → xi lanh (cổng 4 → A đẩy ra, cổng 2 → B kéo về).
      ['MC.OUT', 'AF.IN'], ['AF.OUT', 'AR.IN'], ['AR.OUT', 'YV.1'],
      ['YV.4', 'MA.A'], ['YV.2', 'MA.B'],
      // Điện điều khiển 24 V DC từ bộ nguồn.
      ['G.L1', 'PS.L'], ['G.N', 'PS.N'],
      ['PS.+', 'SB1.13'], ['SB1.14', 'YV.A1'], ['YV.A2', 'PS.-'],
      ['PS.+', 'BM.BN'], ['BM.BK', 'HL1.X1'], ['HL1.X2', 'PS.-'],
    ],
  );

/* ------------------------------ 16. Cảm biến và công tắc áp suất ------------------------------ */
const sensors = (): CircuitProject =>
  make(
    'Cảm biến tiệm cận, quang và công tắc áp suất',
    [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'PS', type: 'psu', tag: 'PS1', params: { output: 24 }, at: [0, 1.2] },
      { key: 'BP1', type: 'proximity', tag: 'BP1', params: { kind: 'PNP - NO' }, at: [1.6, 0] },
      { key: 'KA', type: 'relay', tag: 'KA1', params: { coilVoltage: '24 V DC' }, at: [2.8, 0] },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 24 }, at: [4.1, 0] },
      { key: 'BP2', type: 'photo', tag: 'BP2', params: { kind: 'NPN - NO' }, at: [1.6, 1.6] },
      { key: 'HL2', type: 'lamp', tag: 'HL2', params: { voltage: 24 }, at: [2.8, 1.6] },
      { key: 'SP', type: 'pressure_sw', tag: 'SP1', at: [1.6, 3.0] },
      { key: 'HL3', type: 'lamp', tag: 'HL3', params: { voltage: 24 }, at: [2.8, 3.0] },
      { key: 'HL4', type: 'lamp', tag: 'HL4', params: { voltage: 24 }, at: [4.1, 3.0] },
    ],
    [
      ['G.L', 'PS.L'], ['G.N', 'PS.N'],
      // BP1 (PNP): BK = +24 V khi có vật, điều khiển cuộn KA1; tiếp điểm KA1 sáng đèn HL1.
      ['PS.+', 'BP1.BN'], ['PS.-', 'BP1.BU'], ['BP1.BK', 'KA.A1'], ['KA.A2', 'PS.-'],
      ['PS.+', 'KA.11'], ['KA.14', 'HL1.X1'], ['HL1.X2', 'PS.-'],
      // BP2 (NPN): BK = 0 V khi có vật; tải nối giữa + và BK.
      ['PS.+', 'BP2.BN'], ['PS.-', 'BP2.BU'], ['PS.+', 'HL2.X1'], ['HL2.X2', 'BP2.BK'],
      // Công tắc áp suất: COM-NO khi đủ áp, COM-NC khi thấp áp.
      ['PS.+', 'SP.COM'], ['SP.NO', 'HL3.X1'], ['SP.NC', 'HL4.X1'], ['HL3.X2', 'PS.-'], ['HL4.X2', 'PS.-'],
    ],
  );

/* ------------------------------ 17. Các loại động cơ (nhóm Tải điện) ------------------------------ */
const motorsDemo = (): CircuitProject =>
  make(
    'Các loại động cơ tải điện',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [1.5, 0] },
      { key: 'QF1', type: 'mcb', tag: 'QF1', at: [0, 1.1] },
      { key: 'QF2', type: 'mcb', tag: 'QF2', at: [1, 1.1] },
      { key: 'QF3', type: 'mcb', tag: 'QF3', at: [2, 1.1] },
      { key: 'QF4', type: 'mcb', tag: 'QF4', at: [3, 1.1] },
      { key: 'M1', type: 'motor3', tag: 'M1', at: [0, 2.3] },
      { key: 'M2', type: 'motor3_kdb', tag: 'M2', at: [1, 2.3] },
      { key: 'M3', type: 'motor_2speed', tag: 'M3', at: [2, 2.3] },
      { key: 'M4', type: 'motor_vibration', tag: 'M4', at: [3, 2.3] },
      { key: 'PS', type: 'psu', tag: 'PS1', params: { output: 24 }, at: [4.3, 0.2] },
      { key: 'SA', type: 'selector', tag: 'SA1', at: [4.3, 1.3] },
      { key: 'M5', type: 'motor_dc', tag: 'M5', params: { voltage: 24, excitation: 'Nam châm vĩnh cửu' }, at: [4.3, 2.3] },
    ],
    [
      ...trio('G', 'QF1', L3, UP),
      ...trio('G', 'QF2', L3, UP),
      ...trio('G', 'QF3', L3, UP),
      ...trio('G', 'QF4', L3, UP),
      ...trio('QF1', 'M1', DOWN, MOT),
      ...delta('M1'),
      ...trio('QF2', 'M2', DOWN, ['U', 'V', 'W']),
      ...trio('QF3', 'M3', DOWN, MOT),
      ...trio('QF4', 'M4', DOWN, MOT),
      ...delta('M4'),
      ['G.L1', 'PS.L'],
      ['G.N', 'PS.N'],
      ['PS.+', 'SA.COM'],
      ['SA.P1', 'M5.A+'],
      ['M5.A-', 'PS.-'],
    ],
  );


/* ------------------------------ 18. Khởi động mềm ------------------------------ */
const softStart = (): CircuitProject =>
  make(
    'Động cơ khởi động mềm',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0.5, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', params: { rating: 16 }, at: [0.5, 1] },
      { key: 'QS', type: 'softstart', tag: 'QS1', params: { power: 2.2, voltage: 380, rampUp: 6, kick: 30 }, at: [0.5, 2.2] },
      { key: 'M', type: 'motor3', tag: 'M1', params: { power: 2.2 }, at: [0.5, 3.6] },
      { key: 'SA', type: 'selector', tag: 'SA1', params: { initial: '0' }, at: [2.4, 1.6] },
      { key: 'HL', type: 'lamp_green', tag: 'HL1', params: { voltage: 220 }, at: [2.4, 3] },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'QS', DOWN, ['L1', 'L2', 'L3']),
      ...trio('QS', 'M', ['T1', 'T2', 'T3'], MOT),
      ...delta('M'),
      ['G.PE', 'M.PE'],
      // Lệnh chạy: SA1 nối RUN với COM của bộ khởi động mềm.
      ['QS.RUN', 'SA.COM'],
      ['SA.P1', 'QS.COM'],
      // Tiếp điểm R1A-R1C đóng khi hết tăng tốc (bypass): sáng đèn báo.
      ['G.L1', 'QS.R1A'],
      ['QS.R1C', 'HL.X1'],
      ['HL.X2', 'G.N'],
    ],
  );

/* ------------------------------ 19. Bơm luân phiên ------------------------------ */
const altPumps = (): CircuitProject =>
  make(
    'Hai bơm chạy luân phiên (PLC)',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [1.2, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [1.2, 1] },
      { key: 'KM1', type: 'contactor', tag: 'KM1', at: [0, 2.2] },
      { key: 'KM2', type: 'contactor', tag: 'KM2', at: [2.4, 2.2] },
      { key: 'FR1', type: 'thermal', tag: 'FR1', at: [0, 3.4] },
      { key: 'FR2', type: 'thermal', tag: 'FR2', at: [2.4, 3.4] },
      { key: 'M1', type: 'motor3', tag: 'M1', at: [0, 4.6] },
      { key: 'M2', type: 'motor3', tag: 'M2', at: [2.4, 4.6] },
      { key: 'SA', type: 'selector', tag: 'SA1', params: { initial: '0' }, at: [4, 0.2] },
      {
        key: 'PLC',
        type: 'plc',
        tag: 'PLC1',
        params: {
          program:
            '// SA1 (I0) = yêu cầu bơm. Mỗi lần có yêu cầu mới thì đổi bơm: lần 1 bơm 1, lần 2 bơm 2, ...\nM2 = I0 AND NOT M1\nM0 = (M0 OR M2) AND NOT (M0 AND M2)\nM1 = I0\nQ0 = I0 AND M0\nQ1 = I0 AND NOT M0',
        },
        at: [4, 1.6],
      },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM1', DOWN, UP),
      ...trio('QF', 'KM2', DOWN, UP),
      ...trio('KM1', 'FR1', DOWN, UP),
      ...trio('KM2', 'FR2', DOWN, UP),
      ...trio('FR1', 'M1', DOWN, MOT),
      ...trio('FR2', 'M2', DOWN, MOT),
      ...delta('M1'),
      ...delta('M2'),
      ['G.PE', 'M1.PE'],
      ['G.PE', 'M2.PE'],
      // PLC: nguồn 220 V, SA1 vào I0, Q0/Q1 (qua tiếp điểm rơ-le nhiệt) điều khiển KM1/KM2.
      ['G.L1', 'PLC.L'],
      ['G.N', 'PLC.N'],
      ['G.N', 'PLC.IC'],
      ['G.L1', 'SA.COM'],
      ['SA.P1', 'PLC.I0'],
      ['G.L1', 'PLC.1L'],
      ['PLC.Q0', 'FR1.95'],
      ['FR1.96', 'KM1.A1'],
      ['KM1.A2', 'G.N'],
      ['PLC.Q1', 'FR2.95'],
      ['FR2.96', 'KM2.A1'],
      ['KM2.A2', 'G.N'],
    ],
  );

/* ------------------------------ 20. Băng tải có cảm biến ------------------------------ */
const conveyor = (): CircuitProject =>
  make(
    'Băng tải có cảm biến dừng cuối tuyến',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0, 1] },
      { key: 'KM', type: 'contactor', tag: 'KM1', at: [0, 2.2] },
      { key: 'FR', type: 'thermal', tag: 'FR1', at: [0, 3.4] },
      { key: 'M', type: 'motor3', tag: 'M1', at: [0, 4.6] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [2.2, 1.1] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [3.1, 1.1] },
      { key: 'KA', type: 'relay', tag: 'KA1', params: { coilVoltage: '24 V DC' }, at: [2.2, 2.6] },
      { key: 'PS', type: 'psu', tag: 'PS1', params: { output: 24 }, at: [3.4, 2.6] },
      { key: 'BP', type: 'proximity', tag: 'BP1', params: { kind: 'PNP - NO' }, at: [4.6, 1.1] },
      { key: 'HL', type: 'lamp', tag: 'HL1', params: { voltage: 24 }, at: [4.6, 2.6] },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM', DOWN, UP),
      ...trio('KM', 'FR', DOWN, UP),
      ...trio('FR', 'M', DOWN, MOT),
      ...delta('M'),
      ['G.PE', 'M.PE'],
      // Điều khiển 220 V: STOP, tiếp điểm NC của KA1 (cảm biến), START tự giữ.
      ['G.L1', 'FR.95'],
      ['FR.96', 'SB1.11'],
      ['SB1.12', 'KA.11'],
      ['KA.12', 'SB2.13'],
      ['KA.12', 'KM.13'],
      ['SB2.14', 'KM.A1'],
      ['KM.14', 'KM.A1'],
      ['KM.A2', 'G.N'],
      // Mạch cảm biến 24 V DC: BP1 (PNP-NO) có vật thì kéo cuộn KA1, KA1 sáng đèn HL1.
      ['G.L1', 'PS.L'],
      ['G.N', 'PS.N'],
      ['PS.+', 'BP.BN'],
      ['PS.-', 'BP.BU'],
      ['BP.BK', 'KA.A1'],
      ['KA.A2', 'PS.-'],
      ['PS.+', 'KA.21'],
      ['KA.24', 'HL.X1'],
      ['HL.X2', 'PS.-'],
    ],
  );

/* ------------------------------ 21. Đảo chiều bằng công tắc thuận nghịch ------------------------------ */
const revSwitch = (): CircuitProject =>
  make(
    'Đảo chiều bằng công tắc thuận nghịch',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0, 1] },
      { key: 'KM', type: 'contactor', tag: 'KM1', at: [0, 2.2] },
      { key: 'FR', type: 'thermal', tag: 'FR1', at: [0, 3.4] },
      { key: 'SA', type: 'revsw', tag: 'SA1', params: { initial: 'Thuận' }, at: [0, 4.4] },
      { key: 'M', type: 'motor3', tag: 'M1', at: [0, 5.6] },
      { key: 'SB1', type: 'pb_stop', tag: 'SB1', at: [2.2, 1.1] },
      { key: 'SB2', type: 'pb_start', tag: 'SB2', at: [3.1, 1.1] },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM', DOWN, UP),
      ...trio('KM', 'FR', DOWN, UP),
      ...trio('FR', 'SA', DOWN, L3),
      ...trio('SA', 'M', ['T1', 'T2', 'T3'], MOT),
      ...delta('M'),
      ['G.PE', 'M.PE'],
      ['G.L1', 'FR.95'],
      ['FR.96', 'SB1.11'],
      ['SB1.12', 'SB2.13'],
      ['SB1.12', 'KM.13'],
      ['SB2.14', 'KM.A1'],
      ['KM.14', 'KM.A1'],
      ['KM.A2', 'G.N'],
    ],
  );


/* ------------------------------ Động cơ bước + driver ------------------------------ */
const stepperTpl = (): CircuitProject =>
  make(
    'Động cơ bước và driver',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'PS', type: 'psu', tag: 'PS1', params: { output: 24 }, at: [1.2, 0] },
      { key: 'SA1', type: 'selector', tag: 'SA1', at: [0, 1.2] },
      { key: 'SA2', type: 'selector', tag: 'SA2', at: [1.2, 1.2] },
      { key: 'DR', type: 'stepper_driver', tag: 'DR1', params: { pulseFreq: 1000, microstep: '1' }, at: [2.6, 1.4] },
      { key: 'M', type: 'stepper', tag: 'M1', at: [2.6, 2.8] },
    ],
    [
      ['G.L1', 'PS.L'], ['G.N', 'PS.N'],
      ['PS.+', 'DR.V+'], ['PS.-', 'DR.V-'],
      // SA1: cấp tín hiệu xung PUL (có xung thì quay).
      ['PS.+', 'SA1.COM'], ['SA1.P1', 'DR.PUL+'], ['DR.PUL-', 'PS.-'],
      // SA2: tín hiệu DIR đảo chiều.
      ['PS.+', 'SA2.COM'], ['SA2.P1', 'DR.DIR+'], ['DR.DIR-', 'PS.-'],
      ['DR.A+', 'M.A+'], ['DR.A-', 'M.A-'], ['DR.B+', 'M.B+'], ['DR.B-', 'M.B-'],
    ],
  );

/* ------------------------------ Mạch DC 24 V: phân áp và LED ------------------------------ */
const dcDividerTpl = (): CircuitProject =>
  make(
    'Phân áp và LED 24 V DC',
    [
      { key: 'G', type: 'source_dc', tag: 'G1', params: { voltage: 24 }, at: [0, 0.6] },
      { key: 'PA', type: 'ammeter', tag: 'PA1', params: { kind: 'DC', range: 1 }, at: [1.2, 0] },
      { key: 'R1', type: 'resistor', tag: 'R1', params: { r: 1000, power: 0.5 }, at: [2.4, 0] },
      { key: 'R2', type: 'resistor', tag: 'R2', params: { r: 2000, power: 0.5 }, at: [3.6, 0] },
      { key: 'PV', type: 'voltmeter', tag: 'PV1', params: { kind: 'DC', range: 30 }, at: [3.6, 1.2] },
      { key: 'R3', type: 'resistor', tag: 'R3', params: { r: 1200, power: 0.5 }, at: [1.2, 2.4] },
      { key: 'D', type: 'led', tag: 'VD1', params: { vf: 2, if: 20 }, at: [2.6, 2.4] },
    ],
    [
      ['G.+', 'PA.1'], ['PA.2', 'R1.A'], ['R1.B', 'R2.A'], ['R2.B', 'G.-'],
      ['PV.1', 'R2.A'], ['PV.2', 'R2.B'],
      ['G.+', 'R3.A'], ['R3.B', 'D.A'], ['D.K', 'G.-'],
    ],
  );

/* ------------------------------ Mạch DC 24 V: rơ le qua biến trở, diode dập xung ------------------------------ */
const dcRelayTpl = (): CircuitProject =>
  make(
    'Rơ le 24 V DC qua biến trở',
    [
      { key: 'G', type: 'source_dc', tag: 'G1', params: { voltage: 24, imax: 2 }, at: [0, 0.8] },
      { key: 'SA', type: 'sw1', tag: 'SA1', at: [1.2, 0] },
      { key: 'RP', type: 'pot', tag: 'RP1', params: { r: 1000, pos: 10 }, at: [2.4, 0] },
      { key: 'KA', type: 'relay', tag: 'KA1', params: { coilVoltage: '24 V DC' }, at: [3.6, 0.8] },
      { key: 'D', type: 'diode', tag: 'VD1', at: [3.6, 2.4] },
      { key: 'PV', type: 'voltmeter', tag: 'PV1', params: { kind: 'DC', range: 30 }, at: [2.4, 2.4] },
      { key: 'HL', type: 'lamp', tag: 'HL1', params: { voltage: '24 V DC', power: 3 }, at: [4.9, 1.6] },
    ],
    [
      ['G.+', 'SA.COM'], ['SA.L1', 'RP.A'], ['RP.W', 'RP.B'], ['RP.W', 'KA.A1'], ['KA.A2', 'G.-'],
      ['D.K', 'KA.A1'], ['D.A', 'KA.A2'],
      ['PV.1', 'KA.A1'], ['PV.2', 'KA.A2'],
      ['G.+', 'KA.11'], ['KA.14', 'HL.X1'], ['HL.X2', 'G.-'],
    ],
  );

/* ------------------------------ Bơm nước tự động bằng rơ le mức ------------------------------ */
const waterPumpTpl = (): CircuitProject =>
  make(
    'Bơm nước tự động (rơ le mức)',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0, 1] },
      { key: 'KM', type: 'contactor', tag: 'KM1', at: [0, 2] },
      { key: 'FR', type: 'thermal', tag: 'FR1', at: [0, 3] },
      { key: 'M', type: 'motor3', tag: 'M1', at: [0, 4] },
      { key: 'KL', type: 'relay_level', tag: 'KL1', params: { mode: 'Bơm cấp (điền đầy)', sens: 50, water: 10 }, at: [2.4, 1.2] },
      { key: 'HL', type: 'lamp_green', tag: 'HL1', params: { voltage: 220 }, at: [4.4, 2.4] },
    ],
    [
      ...trio('G', 'QF', L3, UP),
      ...trio('QF', 'KM', DOWN, UP),
      ...trio('KM', 'FR', DOWN, UP),
      ...trio('FR', 'M', DOWN, MOT),
      ...delta('M'),
      ['G.PE', 'M.PE'],
      // Nguồn điều khiển 220 V (L1 - N) cho rơ le mức; tiếp điểm 11-14 cấp cuộn KM1 qua tiếp điểm bảo vệ FR1.
      ['G.L1', 'KL.L'], ['G.N', 'KL.N'],
      ['G.L1', 'FR.95'], ['FR.96', 'KL.11'],
      ['KL.14', 'KM.A1'], ['KM.A2', 'G.N'],
      ['KM.A1', 'HL.X1'], ['HL.X2', 'G.N'],
    ],
  );

/* ------------------------------ Servo + driver ------------------------------ */
const servoTpl = (): CircuitProject =>
  make(
    'Servo và driver',
    [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'SA1', type: 'selector', tag: 'SA1', at: [1.2, 0.2] },
      { key: 'SA2', type: 'selector', tag: 'SA2', at: [2.2, 0.2] },
      { key: 'SA3', type: 'selector', tag: 'SA3', at: [3.2, 0.2] },
      { key: 'DR', type: 'servo_drive', tag: 'DR1', params: { speed: 1500 }, at: [1.2, 1.5] },
      { key: 'M', type: 'servo', tag: 'M1', at: [1.2, 3] },
    ],
    [
      ['G.L1', 'DR.L1'], ['G.N', 'DR.L2'], ['G.PE', 'DR.PE'], ['G.PE', 'M.PE'],
      // SA1 = SON, SA2 = CCW, SA3 = CW: mỗi công tắc nối chân lệnh với COM.
      ['DR.COM', 'SA1.COM'], ['SA1.P1', 'DR.SON'],
      ['DR.COM', 'SA2.COM'], ['SA2.P1', 'DR.CCW'],
      ['DR.COM', 'SA3.COM'], ['SA3.P1', 'DR.CW'],
      ['DR.U', 'M.U'], ['DR.V', 'M.V'], ['DR.W', 'M.W'],
      ['DR.EA', 'M.EA'], ['DR.EB', 'M.EB'], ['DR.EZ', 'M.EZ'], ['DR.5V', 'M.5V'], ['DR.0V', 'M.0V'],
    ],
  );


/* ------------------------------ Động cơ bước quay đúng một góc rồi dừng ------------------------------ */
const stepAngleTpl = (): CircuitProject => {
  const p = stepperTpl();
  const dr = Object.values(p.devices).find((d) => d.tag === 'DR1')!;
  dr.params = { ...dr.params, mode: 'Định vị (số xung)', pulses: 100, pulseFreq: 500, microstep: '1', ramp: 150 };
  p.name = 'Động cơ bước quay đúng 180° rồi dừng';
  return p;
};

/* ------------------------------ Servo quay đúng một góc rồi dừng ------------------------------ */
const servoAngleTpl = (): CircuitProject => {
  const p = servoTpl();
  const dr = Object.values(p.devices).find((d) => d.tag === 'DR1')!;
  dr.params = { ...dr.params, mode: 'Vị trí', angle: 180, speed: 200, accel: 100 };
  p.name = 'Servo quay đúng 180° rồi dừng';
  return p;
};

/* ------------------------------ Đèn nháy luân phiên bằng timer đôi ------------------------------ */
const flasherTpl = (): CircuitProject =>
  make(
    'Đèn nháy luân phiên (timer đôi)',
    [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'QF', type: 'mcb1', tag: 'QF1', at: [1.2, 0] },
      { key: 'SA', type: 'selector', tag: 'SA1', at: [2.6, 0.2] },
      { key: 'KT', type: 'timer_twin', tag: 'KT1', params: { coilVoltage: '220 V AC', t1: 1, t2: 2 }, at: [2.6, 1.6] },
      { key: 'H1', type: 'lamp_green', tag: 'HL1', params: { voltage: 220 }, at: [1.2, 3.6] },
      { key: 'H2', type: 'lamp_red', tag: 'HL2', params: { voltage: 220 }, at: [3.8, 3.6] },
    ],
    [
      ['G.L', 'QF.1'],
      ['QF.2', 'SA.COM'], ['SA.P1', 'KT.A1'], ['KT.A2', 'G.N'],
      // Tiếp điểm đổi: 15 nhận pha, 18 (đóng trong T1) cấp HL1, 16 (đóng trong T2) cấp HL2.
      ['QF.2', 'KT.15'], ['KT.18', 'H1.X1'], ['KT.16', 'H2.X1'],
      ['H1.X2', 'G.N'], ['H2.X2', 'G.N'],
    ],
  );

export const TEMPLATES: Template[] = [
  {
    id: 'lamp',
    name: 'Đèn bật/tắt',
    summary: 'Công tắc xoay đóng cắt một đèn 220 V.',
    howTo: ['Bấm vào công tắc SA1 để chuyển sang vị trí I: đèn HL1 sáng.', 'Bấm lại để về vị trí 0: đèn tắt.'],
    build: lamp,
  },
  {
    id: 'selfhold',
    name: 'Tự giữ contactor',
    summary: 'START/STOP và tiếp điểm phụ 13-14 tự giữ cuộn dây KM1.',
    howTo: [
      'Nhấn giữ SB2 (START) rồi nhả: KM1 vẫn hút nhờ tiếp điểm tự giữ, đèn HL1 sáng.',
      'Nhấn SB1 (STOP): KM1 nhả.',
    ],
    build: selfHold,
  },
  {
    id: 'direct',
    name: 'Động cơ chạy trực tiếp',
    summary: 'Áp tô mát, contactor, rơ-le nhiệt, động cơ đấu tam giác, có START/STOP tự giữ.',
    howTo: [
      'Nhấn SB2 (START): KM1 hút, động cơ M1 quay.',
      'Nhấn SB1 (STOP): động cơ dừng.',
      'Bấm vào rơ-le nhiệt FR1 để mô phỏng quá tải: mạch điều khiển bị cắt, động cơ dừng. Bấm lần nữa để reset.',
    ],
    build: direct,
  },
  {
    id: 'reversing',
    name: 'Đảo chiều quay',
    summary: 'KM1 chạy thuận, KM2 chạy nghịch (đổi 2 pha), khoá liên động bằng tiếp điểm thường đóng.',
    howTo: [
      'Nhấn SB2: động cơ quay thuận (KM1).',
      'Nhấn SB3 khi đang chạy: KM2 bị khoá liên động, không hút.',
      'Nhấn SB1 (STOP) rồi nhấn SB3: động cơ quay nghịch (KM2).',
    ],
    build: reversing,
  },
  {
    id: 'stardelta',
    name: 'Khởi động sao – tam giác',
    summary: 'KM1 chính, KM2 đấu sao, KM3 đấu tam giác, rơ-le thời gian KT1 chuyển sau 5 s.',
    howTo: [
      'Nhấn SB2 (START): KM1 và KM2 hút, động cơ chạy đấu sao (áp giảm).',
      'Sau khoảng 5 s KT1 tác động: KM2 nhả, KM3 hút, động cơ chạy đấu tam giác.',
      'Nhấn SB1 (STOP) để dừng.',
    ],
    build: starDelta,
  },
  {
    id: 'timer',
    name: 'Rơ-le thời gian ON-delay',
    summary: 'Cấp điện cho KT1: đèn HL1 sáng lúc chờ, sau 5 s chuyển sang đèn HL2.',
    howTo: ['Bấm SA1 sang vị trí I: HL1 sáng, KT1 bắt đầu đếm.', 'Sau 5 s: HL1 tắt, HL2 sáng.', 'Bấm SA1 về 0: reset.'],
    build: timer,
  },
  {
    id: 'sequence',
    name: 'Hai động cơ chạy tuần tự',
    summary: 'M2 chỉ chạy được sau khi M1 đã chạy; dừng M1 hoặc STOP thì cả hai dừng.',
    howTo: [
      'Nhấn SB3 trước: M2 không chạy vì M1 chưa chạy.',
      'Nhấn SB2: M1 chạy. Sau đó nhấn SB3: M2 chạy.',
      'Nhấn SB1 (STOP): cả hai dừng. Bấm vào rơ-le nhiệt FR1 hoặc FR2 để mô phỏng quá tải: cả hai dừng.',
    ],
    build: sequence,
  },
  {
    id: 'emergency',
    name: 'Dừng khẩn cấp',
    summary: 'Nút khẩn cấp SB0 cắt toàn bộ, phải reset bằng SB3 mới chạy lại được.',
    howTo: [
      'Lúc đầu đèn đỏ HL2 sáng (chưa reset): nhấn SB2 động cơ không chạy.',
      'Nhấn SB3 (reset): KA1 hút, HL2 tắt. Nhấn SB2: động cơ chạy, đèn HL1 sáng.',
      'Nhấn SB0 (khẩn cấp): động cơ dừng, HL2 sáng. Nhả SB0 vẫn không chạy lại cho đến khi reset SB3 rồi START.',
    ],
    build: emergency,
  },
  {
    id: 'trafo',
    name: 'Điều khiển 24 V qua biến áp',
    summary: 'Biến áp 380/24 V cấp mạch điều khiển 24 V AC cho contactor và đèn báo.',
    howTo: [
      'Nhấn SB2 (START): KM1 hút bằng điện 24 V từ biến áp, động cơ chạy, đèn 24 V sáng.',
      'Nhấn SB1 (STOP): dừng.',
      'Muốn thử sai điện áp: dừng mô phỏng, chọn T1 và đổi "Điện áp sơ cấp" thành 220 V, chạy lại: biến áp không có điện ra, KM1 không hút.',
    ],
    build: trafoControl,
  },
  {
    id: 'dc24',
    name: 'Điều khiển DC 24 V đóng cắt tải AC',
    summary: 'Bộ nguồn AC/DC 24 V cấp mạch START/STOP cho rơ-le KA1; tiếp điểm KA1 đóng cắt đèn 220 V.',
    howTo: [
      'Nhấn SB2: KA1 (cuộn 24 V DC) hút và tự giữ, đèn 24 V sáng, đèn 220 V sáng qua tiếp điểm.',
      'Nhấn SB1: KA1 nhả, cả hai đèn tắt.',
    ],
    build: dcControl,
  },
  {
    id: 'phaseloss',
    name: 'Bảo vệ mất pha',
    summary: 'Rơ-le giám sát pha KP1 cho phép chạy khi đủ 3 pha; gạt SA1 về 0 để mô phỏng mất pha L3.',
    howTo: [
      'Nhấn SB2: động cơ chạy khi đủ pha.',
      'Gạt SA1 về vị trí 0 (mất pha L3): KP1 nhả, động cơ dừng, đèn đỏ HL2 sáng.',
      'Gạt SA1 về I rồi nhấn lại SB2 để chạy tiếp.',
    ],
    build: phaseLoss,
  },
  {
    id: 'vfd',
    name: 'Biến tần điều khiển động cơ',
    summary: 'Biến tần INV1 cấp cho động cơ; SA1 chạy thuận, SA2 chạy nghịch; tần số đặt 30 Hz; đèn đỏ báo lỗi.',
    howTo: [
      'Gạt SA1 sang I: tần số ra tăng dần theo thời gian tăng tốc (xem nhãn INV1) rồi động cơ quay thuận ổn định ở 30 Hz; gạt về 0 thì giảm tốc dần.',
      'Gạt SA1 về 0 rồi SA2 sang I: động cơ quay nghịch.',
      'Gạt cả SA1 và SA2 sang I: biến tần báo lỗi, không có điện ra, đèn đỏ HL1 sáng.',
      'Dừng mô phỏng, chọn INV1 và đổi "Tần số đặt" để xem tần số hiển thị thay đổi.',
    ],
    build: vfdDrive,
  },
  {
    id: 'plcmotor',
    name: 'PLC điều khiển start / stop',
    summary: 'PLC đọc SB2 (START) và SB1 (STOP) rồi đóng Q0 cho contactor KM1; chương trình tự giữ nằm trong PLC.',
    howTo: [
      'Nhấn SB2: Q0 đóng, KM1 hút, động cơ chạy, đèn HL1 sáng, và Q0 tự giữ khi nhả nút.',
      'Nhấn SB1: I1 mất điện, Q0 ngắt, động cơ dừng.',
      'Chọn PLC1, sửa ô "Chương trình" (ví dụ bỏ "AND I1") rồi chạy lại để thấy chương trình quyết định hành vi.',
    ],
    build: plcMotor,
  },
  {
    id: 'plcblink',
    name: 'PLC đèn luân phiên',
    summary: 'Chương trình PLC dùng hai bộ định thời TON làm HL1 và HL2 sáng luân phiên mỗi 2 s.',
    howTo: [
      'Gạt SA1 sang I: HL1 sáng, sau 2 s HL1 tắt và HL2 sáng, rồi lặp lại.',
      'Gạt SA1 về 0: cả hai tắt, bộ định thời được đặt lại.',
      'Đổi số giây trong chương trình để đổi chu kỳ.',
    ],
    build: plcBlink,
  },
  {
    id: 'conveyorheight',
    name: 'Băng tải phân loại thùng cao/thấp bằng cảm biến khoảng cách',
    summary: 'Thùng ba cỡ chạy xen kẽ. Cảm biến khoảng cách AO (0-10 V) vào mô-đun AI cho PLC biết chiều cao thùng; thùng cao hơn 0,3 m được gạt xuống băng nhánh.',
    howTo: [
      'Nhấn START (SB2), bật SA1 (cho phép gạt); thùng nhỏ, vừa, to xuất hiện xen kẽ mỗi 6 giây.',
      'Chọn PLC1 và mở bảng giám sát: AI0 hiện điện áp cảm biến, 10 V ứng với 0,5 m. Thùng to (0,375 m) cho 7,5 V, thùng vừa 5 V, thùng nhỏ 3 V.',
      'Chỉ thùng to bị gạt sang băng nhánh (S3 sáng); thùng vừa và nhỏ đi thẳng tới cuối băng chính.',
      'Đổi ngưỡng AI0 > 2450 trong chương trình để phân loại theo mức khác.',
    ],
    build: conveyorHeight,
  },
  {
    id: 'conveyorsort',
    name: 'Băng tải phân loại: PLC gạt thùng theo encoder',
    summary: 'Băng có bộ gạt xi lanh, băng nhánh và encoder. PLC đếm xung encoder kể từ khi thùng rời S1 để gạt đúng lúc xuống băng nhánh.',
    howTo: [
      'Nhấn START (SB2) cho băng chạy; thùng tự thả mỗi 6 giây (hoặc bấm THẢ).',
      'Bật công tắc chọn SA1 (I1): PLC gạt thùng xuống băng nhánh khi đếm đủ xung; tắt SA1 thì thùng đi thẳng tới cuối băng chính.',
      'Mở bảng giám sát PLC để xem bộ đếm HSC C1: nó về 0 khi S1 có thùng rồi đếm theo quãng đường băng chạy.',
      'Đổi tốc độ băng (qua tang, tỉ số truyền) thì số xung theo quãng đường không đổi, nên gạt vẫn đúng chỗ; nếu chỉ dùng thời gian thì sẽ lệch.',
    ],
    build: conveyorSort,
  },
  {
    id: 'conveyorsafe',
    name: 'Băng tải an toàn: dây kéo dừng khẩn cấp và chống lệch băng',
    summary: 'Hai dây kéo hai đầu băng và hai cảm biến lệch băng (thường đóng) mắc nối tiếp vào mạch dừng của contactor KM1.',
    howTo: [
      'Nhấn START (SB2): băng chạy, thùng tự thả mỗi 6 giây.',
      'Bấm vào tay nắm DÂY KÉO A (hoặc B) trên băng: tiếp điểm mở, KM1 nhả, băng dừng. Nhấn START không chạy lại được cho tới khi bấm dây kéo lần nữa để reset.',
      'Bấm LỆCH TRÁI hoặc LỆCH PHẢI để giả lập băng chạy lệch: cảm biến lệch băng mở mạch và băng dừng.',
      'Thử tháo một dây ra khỏi chuỗi nối tiếp rồi giật dây kéo: băng vẫn chạy, bảng báo "dây kéo đã giật nhưng băng vẫn chạy". Nếu băng chạy lệch quá 10 giây thì rách mép và kẹt.',
    ],
    build: conveyorSafe,
  },
  {
    id: 'conveyorweigh',
    name: 'Băng tải cân: PLC loại thùng thiếu hàng',
    summary: 'Bàn cân dưới băng cho 0-10 V theo khối lượng thùng vào mô-đun AI của PLC; cứ 4 thùng có 1 thùng thiếu hàng (nhẹ 60 %) bị gạt xuống băng nhánh.',
    howTo: [
      'Nhấn START (SB2), bật công tắc SA1 (I1) để PLC được phép loại thùng.',
      'Quan sát điện áp AW và giá trị AI0: thùng 5 kg cho khoảng 5 V, thùng thiếu hàng 3 kg cho khoảng 3 V, tăng dần khi thùng trượt lên bàn cân.',
      'PLC đọc AI0 khi thùng nằm giữa bàn cân (đếm xung từ lúc rời S1), thùng nhẹ hơn 4 kg thì nhớ lại và gạt đúng lúc xuống nhánh; thùng đủ cân đi thẳng.',
      'Đổi tham số "Cứ mỗi N thùng có 1 thùng thiếu hàng", khối lượng thùng hoặc tầm cân; thêm dây kéo/lệch băng đã có sẵn trong mạch dừng.',
    ],
    build: conveyorWeigh,
  },
  {
    id: 'conveyorpro',
    name: 'Băng tải đa năng: thùng hàng, cảm biến, đếm',
    summary: 'Băng tải có thùng hàng thật chạy theo băng, hai cảm biến S1/S2 sáng đèn khi thùng đi qua, tự thả thùng mỗi 5 giây, thùng rơi ở cuối và được đếm.',
    howTo: [
      'Nhấn START (SB2) để contactor KM1 cấp điện cho motor; băng chạy và thùng được thả ở đầu trái.',
      'Thùng đi qua S1 làm HL1 sáng, tới S2 làm HL2 sáng, rồi rơi khỏi băng. Số thùng và số đếm hiện dưới tên thiết bị.',
      'Nhấn nút THẢ trên băng để thả thêm thùng; nhấn STOP (SB1) thì băng giảm tốc rồi dừng, thùng đứng yên.',
      'Chọn M1 để đổi chiều dài, mặt băng, góc nghiêng (dốc lớn hơn ma sát thì thùng trượt ngược), khối lượng thùng, tải tối đa, phanh, cuối băng "Dừng ở cuối".',
    ],
    build: conveyorPro,
  },
  {
    id: 'plcexpand',
    name: 'PLC FX3U-24MR có mô-đun mở rộng',
    summary: 'CPU FX3U-24MR (14 vào / 10 ra) cộng mô-đun mở rộng 8 vào và 8 ra: địa chỉ X20, X21 và Y20 nối tiếp sau CPU, đấu ngõ vào DC 24 V.',
    howTo: [
      'Nhấn SB1 (nối X20 của mô-đun vào): Y20 tự giữ, HL1 trên mô-đun ra và HL2 trên CPU cùng sáng.',
      'Nhấn SB2 (thường đóng, X21): mở X21 làm Y20 nhả, hai đèn tắt.',
      'Chọn PLC1, bật bảng giám sát khi chạy: ngõ I16-I23 là mô-đun vào, Q16-Q23 là mô-đun ra. Thử ép ngõ ra Q16 để HL1 sáng không cần chương trình.',
      'Xem kiểu đấu chung: IC nối 0 V là kiểu source (ngõ vào nối +24 V mới tác động).',
    ],
    build: plcExpand,
  },
  {
    id: 'plcmodbus',
    name: 'PLC chủ-tớ Modbus RS485',
    summary: 'Hai PLC nối qua mô-đun RS485 (A-A, B-B): PLC chủ ghi và đọc thanh ghi D của PLC tớ địa chỉ 2.',
    howTo: [
      'Nhấn SB1 (vào I0 của PLC chủ): chủ ghi 1 vào D0 của tớ nên HL2 trên PLC tớ sáng.',
      'Nhấn SB2 (vào I0 của PLC tớ): tớ đặt D1 = 1, chủ đọc về nên HL1 trên PLC chủ sáng.',
      'Đổi địa chỉ tớ, baud hoặc đấu chéo dây A/B: liên lạc mất, MBOK = 0 và đèn không sáng. Mô phỏng chỉ có thanh ghi D0-D31, trao đổi tức thời mỗi chu kỳ quét.',
    ],
    build: plcModbus,
  },
  {
    id: 'plccount',
    name: 'PLC đếm số lần nhấn (CTU)',
    summary: 'PLC dùng bộ đếm C1 = CTU(I0, I1, 3): nhấn SB1 ba lần thì HL1 sáng, nhấn SB2 để xoá bộ đếm.',
    howTo: [
      'Nhấn SB1 một lần: HL2 sáng vì đã đếm được ít nhất 1 (C1.CV >= 1).',
      'Nhấn SB1 thêm hai lần nữa (đủ 3): HL1 sáng vì C1 đạt giá trị đặt.',
      'Nhấn SB2 (nút reset, thường hở): bộ đếm về 0, cả hai đèn tắt.',
      'Chọn PLC1 và đổi số 3 trong chương trình để đổi giá trị đặt; thử CTD, CTUD hoặc R_TRIG theo mô tả cú pháp.',
    ],
    build: plcCount,
  },
  {
    id: 'pneumatic',
    name: 'Xi lanh khí nén van 5/2',
    summary: 'Máy nén cấp khí qua lọc và điều áp cho van 5/2; nút SB1 cấp điện cuộn van, xi lanh duỗi ra; cảm biến từ báo hết hành trình.',
    howTo: [
      'Chạy mô phỏng: máy nén có điện nên đường khí có áp, xi lanh ở vị trí thu về.',
      'Nhấn giữ SB1: cuộn YV1 hút, van đổi hướng, xi lanh MA1 duỗi ra, cảm biến BM1 phát hiện và đèn HL1 sáng.',
      'Nhả SB1: lò xo đưa van về, xi lanh thu về, đèn tắt.',
      'Dừng mô phỏng, đổi "Điện áp cuộn" của YV1 thành 220 V AC rồi chạy lại: cuộn không hút vì sai điện áp.',
    ],
    build: pneumatic,
  },
  {
    id: 'sensors',
    name: 'Cảm biến và công tắc áp suất',
    summary: 'Cảm biến tiệm cận PNP điều khiển relay, cảm biến quang NPN sáng đèn trực tiếp, công tắc áp suất chọn đèn đủ áp / thấp áp.',
    howTo: [
      'Chạy mô phỏng rồi bấm vào cảm biến BP1 để đặt "có vật": ngõ ra lên 24 V, KA1 hút, HL1 sáng. Bấm lần nữa để bỏ vật.',
      'Bấm BP2 (quang, NPN): ngõ ra kéo xuống 0 V nên đèn HL2 sáng; khác với PNP là tải nối giữa + và BK.',
      'Bấm SP1 để đặt "đủ áp": đèn HL3 (NO) sáng, HL4 (NC) tắt; bỏ đi thì ngược lại.',
      'Dừng mô phỏng, đổi kiểu ngõ ra của BP1 sang "PNP - NC" rồi chạy lại: ngõ ra đảo ngược (có vật thì tắt).',
    ],
    build: sensors,
  },
  {
    id: 'motors',
    name: 'Các loại động cơ tải điện',
    summary: 'Động cơ 3 pha, KĐB 3 pha, 2 tốc độ (tốc độ thấp), rung và động cơ DC; đóng áp tô mát để thấy cánh quạt quay.',
    howTo: [
      'Chạy mô phỏng: các áp tô mát đang đóng thì động cơ chạy, cánh quạt quay (động cơ rung thì thân rung). Bấm QF1-QF4 để mở/đóng từng động cơ.',
      'Gạt SA1 sang I: động cơ DC 24 V chạy từ nguồn PS1.',
      'M3 đang đấu tốc độ thấp (Δ, quạt quay chậm). Muốn tốc độ cao: nối ngắn U1-V1-W1, cấp 3 pha vào U2-V2-W2 rồi bỏ nối cũ.',
      'Đổi chỗ hai pha cấp cho một động cơ (ví dụ L1↔L2) để thấy cánh quạt quay ngược; đảo cực A+/A- để đảo chiều động cơ DC.',
    ],
    build: motorsDemo,
  },
  {
    id: 'softstart',
    name: 'Khởi động mềm',
    summary: 'Bộ khởi động mềm tăng điện áp đặt vào động cơ từ 30 % lên 100 % trong 6 s; hết tăng tốc thì đèn báo sáng.',
    howTo: [
      'Gạt SA1 sang I: QS1 bắt đầu tăng tốc, tốc độ cánh quạt tăng dần; xem dòng trên M1 (nhỏ hơn nhiều so với chạy trực tiếp).',
      'Sau 6 s QS1 báo "Hết tăng tốc – bypass", đèn HL1 sáng, dòng về định mức.',
      'Gạt SA1 về 0: bộ khởi động mềm ngắt điện ra ngay (giảm tốc mềm chưa mô phỏng).',
    ],
    build: softStart,
  },
  {
    id: 'altpumps',
    name: 'Bơm luân phiên',
    summary: 'PLC đổi bơm sau mỗi lần có yêu cầu: lần 1 chạy bơm M1, lần 2 chạy bơm M2, mỗi bơm có rơ-le nhiệt riêng.',
    howTo: [
      'Gạt SA1 sang I: bơm M1 chạy. Gạt về 0: bơm dừng.',
      'Gạt SA1 sang I lần nữa: bơm M2 chạy (luân phiên). Lần sau lại là M1.',
      'Bấm rơ-le nhiệt của bơm đang chạy để mô phỏng quá tải: bơm đó dừng (mạch chưa tự chuyển sang bơm dự phòng).',
    ],
    build: altPumps,
  },
  {
    id: 'conveyor',
    name: 'Băng tải có cảm biến',
    summary: 'START chạy băng tải; cảm biến tiệm cận BP1 ở cuối tuyến phát hiện vật thì rơ-le KA1 cắt mạch điều khiển, băng tải dừng.',
    howTo: [
      'Nhấn SB2 (START): băng tải M1 chạy.',
      'Bật cảm biến BP1 (vật tới cuối băng tải): KA1 hút, băng tải dừng, đèn HL1 sáng.',
      'Bỏ vật (tắt BP1) rồi nhấn SB2 để chạy tiếp. SB1 là nút dừng.',
    ],
    build: conveyor,
  },
  {
    id: 'conveyor-rev',
    name: 'Băng tải chạy thuận / nghịch',
    summary: 'Băng tải có motor giảm tốc và thùng hàng: SB2 chạy thuận (thùng đi sang phải), SB3 chạy nghịch (sang trái), có khoá liên động KM1/KM2.',
    howTo: [
      'Nhấn SB2: KM1 hút, băng tải chạy thuận, thùng hàng đi sang phải.',
      'Nhấn SB1 (STOP) rồi SB3: KM2 hút (đổi 2 pha), băng tải chạy nghịch, thùng đi sang trái.',
      'Nhấn SB3 khi đang chạy thuận: không đổi chiều được vì khoá liên động (phải dừng trước).',
    ],
    build: conveyorRev,
  },
  {
    id: 'revswitch',
    name: 'Đảo chiều bằng công tắc thuận nghịch',
    summary: 'Công tắc thuận nghịch SA1 đổi thứ tự hai pha; contactor KM1 đóng cắt bằng START/STOP.',
    howTo: [
      'Nhấn SB2: động cơ quay thuận. Nhấn SB1 để dừng.',
      'Bấm SA1 sang Nghịch khi động cơ đã dừng, rồi nhấn SB2: động cơ quay ngược.',
      'Đảo SA1 khi động cơ đang chạy cũng đảo chiều ngay (đảo ngược khi đang quay gây dòng và va đập lớn ngoài đời).',
    ],
    build: revSwitch,
  },
  {
    id: 'stepper',
    name: 'Động cơ bước và driver',
    summary: 'Nguồn 24 V DC cấp cho driver bước; công tắc SA1 cấp xung PUL, SA2 đổi chiều DIR. Tốc độ theo tần số xung và vi bước.',
    howTo: [
      'Chạy mô phỏng: có điện, chưa có xung nên động cơ giữ vị trí.',
      'Bật SA1 (có xung PUL 1000 Hz): động cơ quay khoảng 300 vg/ph.',
      'Bật SA2 để đảo chiều. Thử tăng tần số xung lên rất cao: động cơ mất bước và đứng yên. Thử đổi dây A+ với B+ để thấy lỗi sai cặp cuộn dây.',
    ],
    build: stepperTpl,
  },
  {
    id: 'servo',
    name: 'Servo và driver',
    summary: 'Driver servo 220 V chạy chế độ tốc độ nội: SA1 = SON, SA2 = CCW (thuận), SA3 = CW (nghịch). Có kiểm tra thứ tự U-V-W và encoder.',
    howTo: [
      'Bật SA1 (SON) rồi SA2 (CCW): servo quay thuận 1500 vg/ph.',
      'Tắt SA2, bật SA3 (CW): servo quay nghịch.',
      'Thử đổi dây U và V giữa driver và động cơ, hoặc bỏ dây encoder: driver báo lỗi, không chạy.',
    ],
    build: servoTpl,
  },
  {
    id: 'stepangle',
    name: 'Động cơ bước quay đúng 180° rồi dừng',
    summary: 'Driver bước ở chế độ định vị: mỗi lần bật SA1 (sườn lên của PUL) driver phát 100 xung, động cơ 1,8°/bước quay đúng 180° rồi giữ vị trí. Có tăng tốc / giảm tốc và đồ thị tốc độ.',
    howTo: [
      'Chạy mô phỏng, chọn động cơ M1 để xem đồ thị tốc độ và góc ở bảng thuộc tính.',
      'Bật SA1: M1 quay thuận 500 Hz = 150 vg/ph, tăng tốc 150 ms, giảm tốc êm rồi dừng đúng 180,0°. Tắt rồi bật SA1 lần nữa: quay thêm 180° (360°).',
      'Bật SA2 (DIR) rồi bật SA1: quay ngược 180°. Đổi "Số xung mỗi lệnh" ở driver (200 xung = 360° ở bước đủ) hoặc vi bước để đổi góc; tăng quán tính rotor + tải lên rất lớn để thấy báo mất bước.',
    ],
    build: stepAngleTpl,
  },
  {
    id: 'servoangle',
    name: 'Servo quay đúng 180° rồi dừng',
    summary: 'Driver servo ở chế độ vị trí: SA1 = SON, mỗi lần bật SA2 (CCW) servo quay thêm 180°, bật SA3 (CW) quay ngược 180°, rồi giữ vị trí. Có đồ thị tốc độ hình thang.',
    howTo: [
      'Chạy mô phỏng, bật SA1 (SON), chọn M1 để xem đồ thị.',
      'Bật SA2: servo quay 180° với tốc độ tối đa 200 vg/ph, tăng tốc 100 ms, giảm tốc rồi dừng đúng 180,0°. Tắt rồi bật SA2 thêm lần nữa: 360°.',
      'Bật SA3 (CW): quay ngược 180°. Đổi "Góc mỗi lệnh" ở driver để đặt góc khác, hoặc chuyển chế độ về Tốc độ nội để quay liên tục.',
    ],
    build: servoAngleTpl,
  },
  {
    id: 'flasher',
    name: 'Đèn nháy luân phiên (timer đôi)',
    summary: 'Timer đôi KT1 có hai thời gian: T1 = 1 s đóng 15-18 làm đèn xanh HL1 sáng, T2 = 2 s đóng 15-16 làm đèn đỏ HL2 sáng, lặp mãi khi bật SA1.',
    howTo: [
      'Chạy mô phỏng rồi bật SA1: KT1 có điện, đèn xanh HL1 sáng 1 s, đèn đỏ HL2 sáng 2 s, luân phiên mãi mãi.',
      'Chọn KT1 và đổi T1, T2 trong bảng thuộc tính (ví dụ T1 = T2 = 0,5 s để nháy đều). Đổi "Bắt đầu bằng" thành Nghỉ T2 trước để đèn đỏ sáng trước.',
      'Đặt "Số chu kỳ" = 3: sau 3 chu kỳ timer dừng ở 15-16. Tắt SA1 rồi bật lại: timer reset và đếm lại từ đầu.',
    ],
    build: flasherTpl,
  },
  {
    id: 'dcdivider',
    name: 'Phân áp và LED 24 V DC',
    summary: 'Nguồn 24 V cấp cầu phân áp R1 = 1 kΩ, R2 = 2 kΩ (volt kế đo trên R2) và nhánh LED có điện trở hạn dòng R3. Bộ giải DC tính điện áp từng nút và dòng từng nhánh.',
    howTo: [
      'Chạy mô phỏng: PV1 đọc khoảng 16 V, PA1 khoảng 8 mA (24 V chia cho 3 kΩ); trên dây hiện điện áp và dòng.',
      'LED VD1 sáng với khoảng 18,3 mA = (24 − 2) V / 1,2 kΩ. Chọn R3 rồi giảm điện trở xuống vài chục Ω: báo LED quá dòng.',
      'Nối thẳng cực + với cực − của G1: báo ngắn mạch DC. Rút dây của R2 khỏi G1: PV1 đo lại điện áp mới, chân R2 báo hở mạch.',
    ],
    build: dcDividerTpl,
  },
  {
    id: 'dcrelay',
    name: 'Rơ le 24 V DC qua biến trở, diode dập xung',
    summary: 'Công tắc SA1 cấp 24 V qua biến trở RP1 (mắc như điện trở nối tiếp) vào cuộn KA1 24 V DC; diode VD1 dập xung song song cuộn; tiếp điểm KA1 bật đèn HL1.',
    howTo: [
      'Bật SA1 với RP1 = 10 %: điện trở nối tiếp 100 Ω, cuộn nhận khoảng 19,9 V (83 %), KA1 hút, đèn HL1 sáng.',
      'Dừng mô phỏng, đặt RP1 = 50 %, chạy lại rồi bật SA1: cuộn chỉ còn khoảng 11,8 V (49 %), thấp hơn mức hút 75 % nên KA1 không hút, đèn tắt và có cảnh báo thiếu điện áp cuộn dây.',
      'Khi KA1 đang hút, kéo thanh trượt RP1 (ở bảng thuộc tính, chỉnh được lúc đang chạy) lên 50 %: KA1 vẫn giữ vì cuộn dây giữ được đến khi điện áp xuống dưới 15 % định mức (như rơ le thật). Với biến trở 1 kΩ, kéo hết cỡ cuộn vẫn còn khoảng 7,8 V (32 %) nên chưa nhả; muốn thấy nhả khi đang chạy, dừng mô phỏng và đặt điện trở tổng của biến trở lên 5 kΩ.',
      'Diode VD1 bị phân cực ngược khi chạy bình thường nên không có dòng (nhãn Khoá). Đảo chiều VD1 (đổi chân A và K): diode dẫn, nối tắt cuộn (còn khoảng 0,7 V), KA1 nhả và đèn tắt; điện trở nối tiếp RP1 giữ dòng ở mức vài trăm mA.',
    ],
    build: dcRelayTpl,
  },
  {
    id: 'waterpump',
    name: 'Bơm nước tự động (rơ le mức)',
    summary: 'Rơ le mức KL1 với 3 điện cực E1 (cao), E2 (thấp), E3 (chung) điều khiển contactor KM1 chạy bơm M1: nước cạn thì bơm, nước đầy thì dừng, ở giữa giữ nguyên trạng thái.',
    howTo: [
      'Chạy mô phỏng: bể đang cạn nên KL1 đóng 11-14, KM1 hút, bơm M1 quay, đèn HL1 sáng.',
      'Bấm vào KL1 (hoặc chọn mức ở bảng thuộc tính): Cạn → Giữa → Đầy → Giữa → Cạn. Ở mức Giữa bơm vẫn chạy khi đang dâng; chạm E1 (Đầy) thì bơm dừng và giữ dừng cho đến khi nước hạ dưới E2 (Cạn).',
      'Dừng mô phỏng, đặt "Điện trở nước" của KL1 lớn hơn "Độ nhạy" (ví dụ 80 kΩ so với 50 kΩ): điện cực không thấy nước, bơm chạy mãi và có cảnh báo. Đổi chế độ sang Xả (hút cạn) để chạy ngược lại.',
    ],
    build: waterPumpTpl,
  },
];
