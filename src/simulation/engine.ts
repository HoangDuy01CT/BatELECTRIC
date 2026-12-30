import { beltCfg, emptyBelt, isBelt, isSortBelt, stepBelt } from '../devices/belt';
import { getDef } from '../devices';
import { kindOf } from '../devices/variants';
import { pinKey } from '../model/circuit';
import type { CircuitProject, DeviceInstance } from '../model/types';
import { compile, scan, timerKey } from './plc';
import { diagnose } from './diagnostics';
import { solveDc } from './dcsolve';
import type { DcSolution } from './dcsolve';
import { INVT_PARAMS, invtStoredChanged, invtVal, invtVolts, isInvt } from '../devices/invt';
import { pinName, plcProgramText } from '../devices/models';
import { MAGNETIC, breakerTripTime, computeFlow, thermalTripTime } from './current';
import { MAGNETIC_BAND, ambientFactor, fuseInstantMult, fuseMeltTime, icuAmps, isLsi, isSelectiveRcd, lsiLongTime, lsiOf, rcdSelectiveTime } from './protection';
import { lifeOf, opsTotal } from '../devices/contactorSeries';
import type { ConverterSpec, CurveClass, FlowInput, FlowResult, LoadSpec, SourceTerm } from './current';
import type { DeviceStatus, Phase, PlcView, SimMessage, SimResult, SimState, TimerState } from './types';

/**
 * Bộ máy mô phỏng mức logic: xác định chân nào có điện, cuộn dây nào hút, tiếp điểm nào đổi
 * trạng thái, đèn nào sáng, động cơ nào chạy theo chiều nào. KHÔNG tính dòng điện, công suất
 * hay quá độ: các giá trị đó không được mô phỏng và không được hiển thị như thể có.
 */

const SQRT3 = Math.sqrt(3);
const MAX_SETTLE = 60;

/** Thiết bị đã có hành vi trong bộ mô phỏng. Thiết bị ngoài danh sách chỉ vẽ và nối dây, không dẫn điện. */
export const SIMULATED = new Set([
  'contactor', 'relay', 'relay_level', 'thermal', 'timer', 'protection', 'vfd', 'plc', 'plcx', 'pulse_gen', 'rectifier', 'psu', 'transformer',
  'resistor', 'pot', 'diode', 'led', 'zener', 'pb_start', 'pb_stop', 'estop', 'selector', 'limit', 'lamp', 'lamp_green', 'lamp_red', 'lamp_yellow', 'bulb', 'fluorescent', 'buzzer', 'motor3', 'motor1', 'motor3_kdb', 'motor_2speed', 'motor_dc', 'motor_vibration',
  'source_ac3', 'source_ac1', 'source_dc', 'mcb', 'mccb', 'acb', 'rcd', 'rcbo', 'mpcb', 'fuse',
  'terminal', 'pe_terminal', 'busbar',
  'compressor', 'airfilter', 'regulator', 'lubricator', 'throttle', 'checkvalve', 'quickexhaust', 'silencer', 'airgauge',
  'valve32', 'valve52', 'valve53', 'cyl_single', 'cyl_double', 'cyl_rodless', 'cylsensor', 'solenoid',
  'softstart', 'voltmeter', 'freqmeter', 'ammeter', 'wattmeter', 'cosphi', 'proximity', 'photo', 'level', 'laser', 'pressure_sw',
  'sw1', 'sw3', 'sw_mid', 'keycard', 'socket1', 'socket_gfci', 'selector3', 'cam', 'socket', 'pb_mom_g', 'pb_mom_r', 'pb_lat_g', 'pb_lat_r', 'pb_box2', 'pb_box3',
  'lim_latch', 'lim_mom', 'foot_no', 'foot_nc', 'revsw', 'timeswitch',
  'stepper_driver', 'stepper', 'servo_drive', 'servo',
  'plc_dio', 'plc_aio', 'hmi', 'pid', 'converter', 'gateway', 'temperature',
]);

/* ---------------------------- Khởi tạo ---------------------------- */

export function createSim(project: CircuitProject): SimState {
  const inputs: Record<string, boolean> = {};
  for (const d of Object.values(project.devices)) {
    switch (kindOf(d.type)) {
      case 'selector':
        inputs[d.id] = d.params.initial === 'I';
        break;
      case 'limit':
        inputs[d.id] = d.params.initial === 'Nhấn';
        break;
      case 'selector3':
      case 'cam':
        Object.assign(inputs, posInputs(d, initialPos(d)));
        break;
      case 'socket':
        inputs[d.id] = true; // công tắc liên động mặc định đóng
        break;
      case 'revsw':
        inputs[d.id] = d.params.initial === 'Nghịch';
        break;
      case 'mcb':
      case 'mccb':
      case 'acb':
      case 'rcd':
      case 'rcbo':
      case 'mpcb':
      case 'isolator':
        inputs[d.id] = true; // áp tô mát / dao cách ly mặc định đóng
        break;
      case 'pressure_sw':
      case 'proximity':
      case 'photo':
      case 'level':
      case 'laser':
      case 'estop':
      case 'pb_start':
      case 'pb_stop':
      case 'thermal':
        inputs[d.id] = false;
        break;
    }
  }
  return { time: 0, inputs, coils: {}, timers: {}, oscillating: false, faults: [], heat: {}, plc: {}, cyl: {}, i2t: {}, trips: {}, started: {}, vfd: {} };
}

/** Hộp nút nhấn: số nút; trạng thái từng nút lưu ở `inputs["<id>:<số nút>"]`. */
export const BOX_BUTTONS: Record<string, number> = { pb_box2: 2, pb_box3: 3, conveyor_pro: 1, conveyor_sort: 1, conveyor_safe: 5 };
const MOMENTARY = ['pb_start', 'pb_stop', 'pb_mom_g', 'pb_mom_r', 'lim_mom', 'foot_no', 'foot_nc'];
export const isMomentary = (type: string) => MOMENTARY.includes(type) || type in BOX_BUTTONS;
export const isToggle = (type: string) =>
  ['selector', 'limit', 'sw1', 'sw3', 'sw_mid', 'keycard', 'socket_gfci', 'pb_lat_g', 'pb_lat_r', 'lim_latch', 'revsw', 'mcb', 'mccb', 'acb', 'rcd', 'rcbo', 'mpcb', 'isolator', 'estop', 'thermal', ...DETECTORS, 'pressure_sw', 'pulse_gen'].includes(kindOf(type));

/** Cảm biến 3 dây (BN, BK, BU) có ngõ ra rời rạc; trạng thái "có vật / có nước" do người dùng bật tắt khi chạy mô phỏng. */
const DETECTORS = ['proximity', 'photo', 'level', 'laser'];
const detectorKind = (d: DeviceInstance): { pnp: boolean; nc: boolean; analog: boolean } => {
  const k = String(d.params.kind ?? 'PNP NO');
  return { pnp: /PNP/i.test(k), nc: /NC/i.test(k), analog: /mA|V$/i.test(k) && !/PNP|NPN/i.test(k) };
};

/* ---------------------------- Công tắc xoay nhiều vị trí (selector3, cam) ---------------------------- */

/** Nhãn các vị trí, từ trái sang phải (chỉ số 0 là vị trí đầu tiên). */
export function posLabels(d: DeviceInstance): string[] {
  if (kindOf(d.type) === 'selector3') return ['I', '0', 'II'];
  const n = Number(d.params.positions ?? 4);
  if (n === 2) return ['0', 'I'];
  if (n === 3) return ['I', '0', 'II'];
  return ['0', 'I', 'II', 'III', 'IV', 'V'].slice(0, n === 6 ? 6 : 4);
}
/** Vị trí "cắt" (số 0) của công tắc cam, dùng làm vị trí mặc định. */
const zeroIndex = (d: DeviceInstance) => Math.max(0, posLabels(d).indexOf('0'));
function initialPos(d: DeviceInstance): number {
  if (kindOf(d.type) === 'selector3') return d.params.initial === 'I' ? 0 : d.params.initial === 'II' ? 2 : 1;
  return zeroIndex(d);
}
/** Vị trí lưu thành các bit nối tiếp `id:p1..pk`: có k bit bật = đang ở vị trí thứ k (đếm từ 0). */
export function posOf(sim: SimState, id: string): number {
  let k = 0;
  while (sim.inputs[`${id}:p${k + 1}`]) k++;
  return k;
}
function posInputs(d: DeviceInstance, pos: number): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  const n = posLabels(d).length;
  for (let k = 1; k < n; k++) out[`${d.id}:p${k}`] = k <= pos;
  return out;
}
export function setPos(project: CircuitProject, sim: SimState, id: string, pos: number): SimState {
  const d = project.devices[id];
  if (!d) return sim;
  const n = posLabels(d).length;
  const want = Math.max(0, Math.min(n - 1, Math.round(pos)));
  let s = sim;
  for (const [key, v] of Object.entries(posInputs(d, want))) s = setInput(s, key, v);
  return s;
}
export const stepPos = (project: CircuitProject, sim: SimState, id: string, dir: 1 | -1): SimState => setPos(project, sim, id, posOf(sim, id) + dir);
/** Công tắc 3 vị trí kiểu "tự về giữa" (lò xo): nhả tay thì về vị trí 0. */
export const isSpringSelector = (d: DeviceInstance | undefined) => !!d && kindOf(d.type) === 'selector3' && d.params.return === 'Tự về giữa';
export const springBack = (project: CircuitProject, sim: SimState, id: string): SimState => (isSpringSelector(project.devices[id]) ? setPos(project, sim, id, 1) : sim);

/** Số tầng tiếp điểm của cam switch. */
const camPoles = (d: DeviceInstance) => (String(d.params.poles).startsWith('1') ? 1 : String(d.params.poles).startsWith('2') ? 2 : 3);
/**
 * Bảng tiếp điểm cam switch:
 *  - 2 vị trí: 0 cắt, I đóng L-T từng tầng.
 *  - 3 vị trí: I thuận (L1-T1, L2-T2, L3-T3), 0 cắt, II nghịch (đảo hai tầng cuối: L2-T3, L3-T2; cam 2 tầng đảo L1-T2, L2-T1).
 *  - 4 vị trí: 0 cắt, I đóng tầng 1, II đóng tầng 1-2, III đóng cả 3 tầng.
 *  - 6 vị trí: như 4 vị trí cho 0-III; IV, V không có tiếp điểm (cắt).
 *  Số tầng thật (param "Số tầng") giới hạn các tầng đóng được.
 */
export function camLinks(d: DeviceInstance, pos: number): [string, string][] {
  const label = posLabels(d)[pos];
  const n = posLabels(d).length;
  const poles = camPoles(d);
  const straight: [string, string][] = [['L1', 'T1'], ['L2', 'T2'], ['L3', 'T3']];
  let out: [string, string][] = [];
  if (n === 2) out = label === 'I' ? straight : [];
  else if (n === 3) {
    if (label === 'I') out = straight;
    else if (label === 'II') out = poles === 3 ? [['L1', 'T1'], ['L2', 'T3'], ['L3', 'T2']] : poles === 2 ? [['L1', 'T2'], ['L2', 'T1']] : [['L1', 'T1']];
  } else {
    const k = label === 'I' ? 1 : label === 'II' ? 2 : label === 'III' ? 3 : 0;
    out = straight.slice(0, k);
  }
  if (n === 3 && label === 'II') return out;
  return out.filter(([a]) => Number(a[1]) <= poles);
}

/* ---------------------------- Rơ le mức nước ---------------------------- */

export const WATER_LEVELS = ['Cạn (dưới E2)', 'Giữa (E2 chạm nước)', 'Đầy (E1 chạm nước)'];
/** Mức nước người dùng đặt: 0 cạn, 1 giữa (chạm E2), 2 đầy (chạm E1). */
export const levelOf = (sim: SimState, id: string): 0 | 1 | 2 => (sim.inputs[`${id}:e1`] ? 2 : sim.inputs[`${id}:e2`] ? 1 : 0);
export function setLevel(sim: SimState, id: string, lv: 0 | 1 | 2): SimState {
  let s = setInput(sim, `${id}:e2`, lv >= 1);
  s = setInput(s, `${id}:e1`, lv >= 2);
  return s;
}
/** Bấm vào rơ le: Cạn → Giữa → Đầy → Giữa → Cạn (nước dâng rồi hạ). */
export function cycleLevel(sim: SimState, id: string): SimState {
  const lv = levelOf(sim, id);
  const down = !!sim.inputs[`${id}:dn`];
  let next: 0 | 1 | 2;
  let dn = down;
  if (lv === 0) { next = 1; dn = false; }
  else if (lv === 2) { next = 1; dn = true; }
  else next = down ? 0 : 2;
  return setInput(setLevel(sim, id, next), `${id}:dn`, dn);
}
/** Trạng thái điện cực: nước dẫn điện đủ (điện trở nước < ngưỡng nhạy) thì E2, E1 mới "thấy" nước. */
function levelProbe(sim: SimState, d: DeviceInstance) {
  const sens = num(d.params.sens, 50);
  const water = num(d.params.water, 10);
  const conduct = water <= sens;
  const lv = levelOf(sim, d.id);
  return { conduct, lv, lo: conduct && lv >= 1, hi: conduct && lv >= 2, sens, water };
}
function levelPowered(project: CircuitProject, net: Net, d: DeviceInstance): { ok: boolean; v: number | null } {
  const a = net.of.get(pinKey({ deviceId: d.id, pinId: 'L' }));
  const b = net.of.get(pinKey({ deviceId: d.id, pinId: 'N' }));
  const volt = voltageBetween(project, net, a, b);
  if (!volt) return { ok: false, v: null };
  return { ok: volt.kind === parseCoil(d.params.voltage).kind && near(volt.v, num(d.params.voltage, 220)), v: volt.v };
}
/** Tiếp điểm ra có hút không: có nhớ trạng thái giữa hai điện cực (trễ). */
function levelWant(project: CircuitProject, net: Net, sim: SimState, d: DeviceInstance): boolean {
  if (!levelPowered(project, net, d).ok) return false;
  const pr = levelProbe(sim, d);
  const fill = !String(d.params.mode ?? '').startsWith('Xả');
  let want = !!sim.coils[d.id];
  if (fill) {
    if (!pr.lo) want = true;
    else if (pr.hi) want = false;
  } else if (pr.hi) want = true;
  else if (!pr.lo) want = false;
  return want;
}

/** Cảm biến phải có nguồn một chiều 10-30 V giữa BN và BU thì ngõ ra mới làm việc. */
function detectorPowered(project: CircuitProject, net: Net, d: DeviceInstance): boolean {
  const dv = dcOf(project, net).between(d.id, 'BN', 'BU');
  if (dv !== null) return dv >= 10 && dv <= 30;
  const v = voltageBetween(project, net, net.of.get(pinKey({ deviceId: d.id, pinId: 'BN' })), net.of.get(pinKey({ deviceId: d.id, pinId: 'BU' })));
  return !!v && v.kind === 'DC' && v.v >= 10 && v.v <= 30;
}
export const isInteractive = (type: string) => isMomentary(type) || isToggle(type) || type === 'relay_level';

/** Thiết bị đóng cắt đã hỏng (tiếp điểm bị hàn khi cắt ngắn mạch vượt khả năng cắt): không thao tác được nữa. */
export const isFailed = (sim: SimState, id: string): boolean => !!sim.trips?.[id]?.startsWith('HỎNG');
/** Thay thiết bị mới cho thiết bị đã hỏng: xoá hỏng hóc, thiết bị mới ở vị trí cắt. */
export function replaceDevice(sim: SimState, id: string): SimState {
  const sub = Object.keys(sim.trips ?? {}).filter((k) => k.startsWith(`${id}#`) && sim.trips[k].startsWith('HỎNG'));
  if (!isFailed(sim, id) && sub.length === 0) return sim;
  const trips = { ...sim.trips };
  delete trips[id];
  for (const k of sub) delete trips[k];
  const heat = { ...sim.heat };
  delete heat[`${id}#ops`];
  return {
    ...sim,
    trips,
    heat,
    inputs: { ...sim.inputs, [id]: false },
    i2t: { ...sim.i2t, [id]: 0, [`m:${id}`]: 0, [`c:${id}`]: 0 },
  };
}
/** Tiếp điểm contactor / rơ le bị hàn (kẹt ở trạng thái hút). */
export const isWelded = (sim: SimState, id: string): boolean => !!sim.trips?.[id]?.startsWith('HỎNG: tiếp điểm');
const isCoilBurnt = (sim: SimState | undefined, id: string): boolean => !!sim?.trips?.[id]?.startsWith('HỎNG: cuộn dây');
const isArmatureJam = (d: DeviceInstance) => String(d.params.armature ?? '').startsWith('Kẹt');
/** Thời gian đặt thực của timer, tính cả sai số %. */
const timerDelay = (d: DeviceInstance) => num(d.params.delay, 5) * (1 + num(d.params.tol, 0) / 100);

/** Nút nhấn hết tuổi thọ tiếp điểm: hỏng hở mạch (START không đóng được, STOP luôn hở). */
function wearOut(project: CircuitProject, sim: SimState): SimState {
  let out = sim;
  for (const id of project.order) {
    const d = project.devices[id];
    if (d.type !== 'pb_start' && d.type !== 'pb_stop') continue;
    if (isFailed(out, id)) continue;
    const life = lifeOf(d, 1000000);
    if (opsTotal(d, out.heat?.[`${id}#ops`]) < life) continue;
    out = {
      ...out,
      trips: { ...out.trips, [id]: `HỎNG: tiếp điểm nút nhấn mòn, hở mạch (hết tuổi thọ ${life} lần nhấn)` },
      inputs: { ...out.inputs, [id]: d.type === 'pb_stop' },
    };
  }
  return out;
}

/** Reset lỗi đã chốt (biến tần, khởi động mềm) sau khi người dùng bấm "Reset lỗi". */
export function resetFault(sim: SimState, id: string): SimState {
  if (!sim.trips?.[id]?.startsWith('LỖI')) return sim;
  const trips = { ...sim.trips };
  delete trips[id];
  return { ...sim, trips, i2t: { ...sim.i2t, [id]: 0 } };
}

export function setInput(sim: SimState, id: string, value: boolean): SimState {
  if (sim.inputs[id] === value) return sim;
  if (isFailed(sim, id)) return sim;
  const next = { ...sim, inputs: { ...sim.inputs, [id]: value }, heat: value ? { ...sim.heat, [`${id}#ops`]: (sim.heat?.[`${id}#ops`] ?? 0) + 1 } : sim.heat };
  // Người dùng thao tác lên thiết bị bảo vệ đã nhảy = reset thủ công.
  if (sim.trips?.[id]) {
    const trips = { ...sim.trips };
    delete trips[id];
    return { ...next, trips, i2t: { ...sim.i2t, [id]: 0 } };
  }
  return next;
}

/* ---------------------------- Phân tích điện áp ---------------------------- */

const num = (v: string | number | undefined, fallback: number) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : fallback;
};

/** "220 V AC" -> {v:220, kind:'AC'} */
export function parseCoil(s: string | number | undefined): { v: number; kind: 'AC' | 'DC' } {
  const str = String(s ?? '220 V AC');
  return { v: num(str, 220), kind: /DC/i.test(str) ? 'DC' : 'AC' };
}

/** Điện áp cuộn dây từng cuộn phải khớp nguồn (±15%) và cùng loại AC/DC. */
const near = (a: number, b: number) => Math.abs(a - b) <= 0.15 * b;

interface Src {
  id: string;
  tag: string;
  type: 'source_ac3' | 'source_ac1' | 'source_dc';
  params: Record<string, string | number>;
}
interface Terminal {
  src: Src;
  /** Chân thật của thiết bị mà đầu nguồn này gắn vào. */
  pin: string;
  /** Thiết bị chứa chân đó (nguồn thật hoặc thiết bị biến đổi). */
  devId: string;
  cls: Phase;
}

interface Net {
  /** Thành phần liên thông của từng chân. */
  of: Map<string, number>;
  /** Đầu nguồn nằm trong từng thành phần. */
  terms: Map<number, Terminal[]>;
  /** Đầu ra của biến áp / bộ nguồn / chỉnh lưu đang có điện. */
  derived: Map<string, { volts: number; kind: 'AC' | 'DC'; freq?: number; dir?: 1 | -1; ramp?: number }>;
  /** Trạng thái mô phỏng dùng để dựng mạng này (cho bộ giải DC). */
  sim?: SimState;
}

const dcCache = new WeakMap<Net, DcSolution>();
/** Nghiệm mạch một chiều (điện thế nút) của mạng hiện tại; chỉ giải các mạng có nối nguồn DC. */
function dcOf(project: CircuitProject, net: Net): DcSolution {
  let r = dcCache.get(net);
  if (!r) {
    r = solveDc({ project, links: (d) => (net.sim ? internalLinks(d, net.sim) : []), derived: net.derived });
    dcCache.set(net, r);
  }
  return r;
}

function sourceTerminals(project: CircuitProject): Terminal[] {
  const list: Terminal[] = [];
  for (const id of project.order) {
    const d = project.devices[id];
    const src: Src = { id: d.id, tag: d.tag, type: d.type as Src['type'], params: d.params };
    const add = (pins: string[], cls?: Phase[]) =>
      pins.forEach((pin, i) => list.push({ src, pin, devId: d.id, cls: cls?.[i] ?? (pin as Phase) }));
    if (d.type === 'source_ac3') add(['L1', 'L2', 'L3', 'N', 'PE']);
    else if (d.type === 'source_ac1') add(['L', 'N']);
    else if (d.type === 'source_dc') add(['+', '-'], ['DC+', 'DC-']);
  }
  return list;
}

const isGround = (c: Phase) => c === 'N' || c === 'PE' || c === 'DC-';

/** Cặp chân (1-2, 3-4, 5-6, 7-8) mà thiết bị thực sự có: dùng chung cho áp tô mát, cầu chì, RCD, dao cách ly mọi số cực. */
function polePairs(d: DeviceInstance): [string, string][] {
  const ids = new Set(getDef(d.type).pins.map((p) => p.id));
  const out: [string, string][] = [];
  for (const n of [1, 3, 5, 7]) if (ids.has(String(n)) && ids.has(String(n + 1))) out.push([String(n), String(n + 1)]);
  return out;
}

/** Các cặp chân thông nhau bên trong thiết bị ở trạng thái hiện tại. */
/** Rơ le đế cắm: các bộ tiếp điểm đổi [chung, thường mở, thường đóng] theo số chân ghi trên đế (8 chân: 1-3-4 và 8-6-5; 11 chân: 1-3-4, 6-7-5, 11-9-8). */
const RELAY_SETS: Record<string, [string, string, string][]> = {
  relay_8: [['1', '3', '4'], ['8', '6', '5']],
  relay_11: [['1', '3', '4'], ['6', '7', '5'], ['11', '9', '8']],
};

/** Dòng lớn nhất qua thiết bị (A) trong trạng thái hiện tại, dùng cho thông báo. */
function an0Pin(project: CircuitProject, sim: SimState, net: Net, id: string, pin: string): number {
  an0Current(project, sim, net, id);
  return anMemo.get(net)?.report.pins[pinKey({ deviceId: id, pinId: pin })] ?? 0;
}
const anMemo = new WeakMap<Net, FlowResult>();
function an0Current(project: CircuitProject, sim: SimState, net: Net, id: string): number {
  let f = anMemo.get(net);
  if (!f) {
    f = analyse(project, sim, net).flow;
    anMemo.set(net, f);
  }
  return f.report.device[id] ?? 0;
}

function internalLinks(d: DeviceInstance, sim: SimState): [string, string][] {
  const coilOn = !!sim.coils[d.id];
  const on = coilOn || isWelded(sim, d.id);
  const inp = !!sim.inputs[d.id];
  const links: [string, string][] = [];
  if (d.type === 'pid') {
    if (sim.heat?.[`${d.id}#o`] === 1) links.push(['OUT+', 'OUT-']);
    if (sim.heat?.[`${d.id}#al`] === 1) links.push(['AL1', 'ALC']);
    return links;
  }
  switch (kindOf(d.type)) {
    case 'contactor': {
      // Cực chính: k - k+1 (k lẻ, một chữ số). Phụ NO: x3-x4. Phụ NC: x1-x2 (x >= 2). Chỉ tính cặp chân thật sự có trên thiết bị.
      const ids = new Set(getDef(d.type)?.pins.map((p) => p.id));
      const has = (a: string, b: string) => ids.has(a) && ids.has(b);
      if (ids.has('A2T')) links.push(['A2', 'A2T']); // hai đầu A2 (trên và dưới) thông nhau
      // Tiếp điểm chính có thể bị hàn kẹt đóng; tiếp điểm phụ theo cuộn dây.
      for (let k = 1; k <= 7; k += 2) if (on && has(String(k), String(k + 1))) links.push([String(k), String(k + 1)]);
      for (let x = 1; x <= 8; x++) {
        if (coilOn && has(`${x}3`, `${x}4`)) links.push([`${x}3`, `${x}4`]);
        if (!coilOn && x >= 2 && has(`${x}1`, `${x}2`)) links.push([`${x}1`, `${x}2`]);
      }
      break;
    }
    case 'relay':
      if (RELAY_SETS[d.type]) for (const [c, no, nc] of RELAY_SETS[d.type]) links.push([c, on ? no : nc]);
      else if (getDef(d.type)?.pins.some((p) => p.id === 'COM')) links.push(on ? ['COM', 'NO'] : ['COM', 'NC']);
      else if (on) links.push(['11', '14'], ['21', '24']);
      else links.push(['11', '12'], ['21', '22']);
      break;
    case 'protection':
    case 'relay_level':
      links.push(on ? ['11', '14'] : ['11', '12']);
      break;
    case 'ammeter':
      links.push(['1', '2']); // điện trở trong coi như 0: nối tiếp thì "trong suốt" với mạch
      break;
    case 'wattmeter':
    case 'cosphi':
      links.push(['I*', 'I']); // cuộn dòng
      break;
    case 'thermal':
      if (!inp) links.push(['1', '2'], ['3', '4'], ['5', '6'], ['95', '96']);
      else links.push(['97', '98']);
      break;
    case 'timer':
      if (sim.timers[d.id]?.out) links.push(['15', '18']);
      else links.push(['15', '16']);
      break;
    case 'pb_start':
      if (inp) links.push(['13', '14']);
      break;
    case 'pb_stop':
      if (!inp) links.push(['11', '12']);
      break;
    case 'selector':
      links.push(inp ? ['COM', 'P1'] : ['COM', 'P0']);
      break;
    case 'motor3_kdb': {
      if (!isBelt(d.type)) break;
      // Cảm biến S1, S2, S3: PNP nối +24V ra chân S khi có thùng; NPN nối 0V.
      const b = sim.belt?.[d.id];
      const from = beltCfg(d).pnp ? 'P' : 'N';
      if (b?.s1) links.push([from, 'O1']);
      if (b?.s2) links.push([from, 'O2']);
      if (d.type === 'conveyor_safe') {
        // Tiếp điểm thường đóng: dây kéo A, B và cảm biến lệch băng trái, phải (mở khi tác động).
        const st = b ?? emptyBelt();
        if (!st.zA) links.push(['ZA1', 'ZA2']);
        if (!st.zB) links.push(['ZB1', 'ZB2']);
        if (!st.dA) links.push(['MA1', 'MA2']);
        if (!st.dB) links.push(['MB1', 'MB2']);
      }
      if (isSortBelt(d.type) && b) {
        if (b.s3) links.push([from, 'O3']);
        if ((b.p ?? 0) <= 0.02) links.push([from, 'LS1']);
        if ((b.p ?? 0) >= 0.98) links.push([from, 'LS2']);
        // Encoder: EA có điện khi băng chạy, EB có điện khi chạy thuận (chỉ báo chiều).
        if (Math.abs(b.v) > 0.005) links.push([from, 'EA']);
        if (b.v > 0.005) links.push([from, 'EB']);
      }
      break;
    }
    case 'pulse_gen':
      // Khi bật, ngõ ra OUT ở mức cao (nối với P); tần số xung được dùng riêng cho bộ đếm tốc độ cao.
      if (inp) links.push(['P', 'OUT']);
      break;
    case 'limit':
      links.push(inp ? ['COM', 'NO'] : ['COM', 'NC']);
      break;
    case 'selector3':
      links.push(['COM', ['P1', 'P0', 'P2'][posOf(sim, d.id)] ?? 'P0']);
      break;
    case 'cam':
      links.push(...camLinks(d, posOf(sim, d.id)));
      break;
    case 'socket': {
      if (!inp) break; // công tắc liên động ngắt: không có điện ở lỗ cắm
      const t = String(d.params.type ?? '3P+N+E 16A');
      const ids = ['L1', 'L2', 'L3'].slice(0, t.startsWith('1P') ? 1 : 3);
      for (const x of ids) links.push([x, `${x}o`]);
      if (t.includes('N')) links.push(['N', 'No']);
      links.push(['PE', 'PEo']);
      break;
    }
    case 'sw1':
      if (inp) links.push(['COM', 'L1']);
      break;
    case 'sw3':
      links.push(inp ? ['COM', 'L2'] : ['COM', 'L1']);
      break;
    case 'sw_mid':
      links.push(...((inp ? [['L1', 'COM2'], ['L2', 'COM1']] : [['L1', 'COM1'], ['L2', 'COM2']]) as [string, string][]));
      break;
    case 'keycard':
      links.push(['N', 'N1']);
      if (inp) links.push(['L', 'L1']);
      break;
    case 'socket1':
      links.push(['L', 'L2'], ['N', 'N2']);
      break;
    case 'socket_gfci':
      if (!inp) links.push(['L', 'L2'], ['N', 'N2']); // inp = đã bấm TEST (nhảy)
      break;
    case 'pb_mom_g':
    case 'pb_mom_r':
    case 'pb_lat_g':
    case 'pb_lat_r':
      links.push(inp ? ['23', '24'] : ['11', '12']);
      break;
    case 'lim_latch':
    case 'lim_mom':
      links.push(inp ? ['13', '14'] : ['21', '22']);
      break;
    case 'foot_no':
      if (inp) links.push(['1', '2']);
      break;
    case 'foot_nc':
      if (!inp) links.push(['1', '2']);
      break;
    case 'pb_box2':
    case 'pb_box3': {
      const pairs = d.type === 'pb_box2' ? [['13', '14', 'NO'], ['21', '22', 'NC']] : [['13', '14', 'NO'], ['33', '34', 'NO'], ['21', '22', 'NC']];
      pairs.forEach(([a, b, k], i) => {
        const pressed = !!sim.inputs[`${d.id}:${i + 1}`];
        if ((k === 'NO') === pressed) links.push([a, b]);
      });
      break;
    }
    case 'revsw':
      links.push(['L1', 'T1']);
      links.push(...((inp ? [['L2', 'T3'], ['L3', 'T2']] : [['L2', 'T2'], ['L3', 'T3']]) as [string, string][]));
      break;
    case 'timeswitch': {
      links.push(['N', 'N1']);
      const period = Math.max(1, num(d.params.period, 20));
      if (sim.time % period < num(d.params.on, 10)) links.push(['L', 'L1']);
      break;
    }
    case 'mcb':
    case 'mccb':
    case 'acb':
    case 'mpcb':
    case 'rcd':
    case 'rcbo':
    case 'isolator':
      if (inp) links.push(...polePairs(d));
      break;
    case 'estop':
      links.push(inp ? ['13', '14'] : ['11', '12']);
      break;
    case 'terminal':
    case 'pe_terminal':
      links.push(['1', '2']);
      break;
    case 'busbar':
      links.push(['L1', 'L1b'], ['L2', 'L2b'], ['L3', 'L3b'], ['N', 'Nb']);
      break;
    case 'fuse':
      if (!sim.trips?.[d.id]) links.push(...polePairs(d)); // cầu chì đã đứt thì hở mạch
      break;
    case 'vfd':
      if (on) links.push(['R1A', 'R1C']); // rơ-le báo lỗi
      break;
    case 'softstart':
      if (sim.timers[d.id]?.out) links.push(['R1A', 'R1C']); // tiếp điểm bypass / "hết tăng tốc"
      break;
    case 'cylsensor':
      if (on) links.push(['BN', 'BK']); // ngõ ra đóng khi pít-tông ở vị trí cảm biến
      break;
    case 'proximity':
    case 'photo':
    case 'level':
    case 'laser':
      if (on) links.push([detectorKind(d).pnp ? 'BN' : 'BU', 'BK']); // PNP kéo BK lên +, NPN kéo BK xuống 0 V
      break;
    case 'pressure_sw':
      links.push(inp ? ['COM', 'NO'] : ['COM', 'NC']);
      break;
    case 'airfilter':
    case 'regulator':
    case 'lubricator':
    case 'throttle':
    case 'checkvalve':
      links.push(['IN', 'OUT']);
      break;
    case 'quickexhaust':
      links.push(['1', '2']);
      break;
    case 'valve32':
      links.push(on ? ['1', '2'] : ['2', '3']);
      break;
    case 'valve52':
      links.push(...(on ? ([['1', '4'], ['2', '3']] as [string, string][]) : ([['1', '2'], ['4', '5']] as [string, string][])));
      break;
    case 'valve53': {
      const b = !!sim.coils[`${d.id}#B`];
      if (on) links.push(['1', '4'], ['2', '3']);
      else if (b) links.push(['1', '2'], ['4', '5']);
      else if (d.params.center === 'Xả') links.push(['2', '3'], ['4', '5']);
      else if (d.params.center === 'Cấp áp') links.push(['1', '2'], ['1', '4']);
      break;
    }
    case 'plcx': {
      // Trạng thái ngõ ra do PLC chủ ghi sang (bản sao đã tính cả ép).
      const v = sim.plc[d.id];
      for (let n = 0; n < plcIO(d).nOut; n++) if (v?.RUN && v[`Q${n}`]) links.push([`Q${n}`, '1L']);
      break;
    }
    case 'plc': {
      const v = sim.plc[d.id];
      for (let n = 0; n < plcIO(d).nOut; n++) {
        const f = sim.trips?.[`${d.id}#Q${n}`];
        if (f?.startsWith('HỎNG')) {
          if (f.includes('hàn')) links.push([`Q${n}`, '1L']); // tiếp điểm rơ le đầu ra bị hàn: luôn đóng
        } else if (v?.RUN && (sim.inputs[`${d.id}#fQ${n}`] ? !!sim.inputs[`${d.id}#vQ${n}`] : v[`Q${n}`])) links.push([`Q${n}`, '1L']);
      }
      break;
    }
  }
  return links;
}

function buildNet(project: CircuitProject, sim: SimState): Net {
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    let r = k;
    while ((parent.get(r) ?? r) !== r) r = parent.get(r)!;
    let c = k;
    while ((parent.get(c) ?? c) !== r) {
      const n = parent.get(c) ?? c;
      parent.set(c, r);
      c = n;
    }
    return r;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  const key = (id: string, pin: string) => pinKey({ deviceId: id, pinId: pin });
  for (const c of project.connections) union(pinKey(c.from), pinKey(c.to));
  for (const id of project.order) {
    const d = project.devices[id];
    for (const [a, b] of internalLinks(d, sim)) union(key(id, a), key(id, b));
  }
  const ids = new Map<string, number>();
  const of = new Map<string, number>();
  const idOf = (k: string) => {
    const r = find(k);
    if (!ids.has(r)) ids.set(r, ids.size);
    of.set(k, ids.get(r)!);
    return ids.get(r)!;
  };
  for (const id of project.order) for (const p of getDef(project.devices[id].type).pins) idOf(key(id, p.id));
  const addTerms = (list: Terminal[]) => {
    const terms = new Map<number, Terminal[]>();
    for (const t of list) {
      const n = idOf(key(t.devId, t.pin));
      terms.set(n, [...(terms.get(n) ?? []), t]);
    }
    return terms;
  };
  const real = sourceTerminals(project);
  const net0: Net = { of, terms: addTerms(real), derived: new Map() };
  // Thiết bị biến đổi (biến áp, bộ nguồn, chỉnh lưu) tạo ra nguồn mới ở đầu ra khi đầu vào có điện.
  const { terminals, derived } = derivedSources(project, net0, sim);
  const net1: Net = { of, terms: addTerms([...real, ...terminals]), derived, sim };
  // Bộ chuyển đổi 0-10 V: cấp 24 V có thể đến từ nguồn DC hoặc bộ nguồn (nên tính ở lượt thứ hai).
  for (const id of project.order) {
    const d = project.devices[id];
    if (d.type !== 'converter' || String(d.params.output) !== '0-10 V') continue;
    const c = convEval(project, net1, sim, d);
    if (c.powered && c.volts !== undefined) derived.set(id, { volts: c.volts, kind: 'DC' });
  }
  return net1;
}

function termInfo(_project: CircuitProject, net: Net, comp: number | undefined): Terminal[] {
  return comp === undefined ? [] : net.terms.get(comp) ?? [];
}

/** Điện áp giữa hai thành phần; null nếu không xác định được (một đầu lơ lửng / hai nguồn khác nhau). */
function voltageBetween(
  project: CircuitProject,
  net: Net,
  a: number | undefined,
  b: number | undefined,
): { v: number; kind: 'AC' | 'DC'; pa: Phase; pb: Phase } | null {
  if (a === undefined || b === undefined || a === b) return null;
  const ta = termInfo(project, net, a);
  const tb = termInfo(project, net, b);
  if (ta.length !== 1 || tb.length !== 1) return null; // trống hoặc ngắn mạch (đã báo riêng)
  const x = ta[0];
  const y = tb[0];
  if (x.src.id !== y.src.id) return null;
  const src = x.src;
  if (src.type === 'source_dc') {
    return x.cls === y.cls ? null : { v: num(src.params.voltage, 24), kind: 'DC', pa: x.cls, pb: y.cls };
  }
  const V = num(src.params.voltage, src.type === 'source_ac3' ? 380 : 220);
  if (src.type === 'source_ac1') {
    const ok = (x.cls === 'L' && isGround(y.cls)) || (y.cls === 'L' && isGround(x.cls));
    return ok ? { v: V, kind: 'AC', pa: x.cls, pb: y.cls } : null;
  }
  const ph = (c: Phase) => c === 'L1' || c === 'L2' || c === 'L3';
  if (ph(x.cls) && ph(y.cls)) return x.cls === y.cls ? null : { v: V, kind: 'AC', pa: x.cls, pb: y.cls };
  if ((ph(x.cls) && isGround(y.cls)) || (ph(y.cls) && isGround(x.cls)))
    return { v: V / SQRT3, kind: 'AC', pa: x.cls, pb: y.cls };
  return null;
}

/* ---------------- Nhiệt độ quá trình, bộ PID và bộ chuyển đổi tín hiệu ---------------- */

const PROBE_KIND: Record<string, string> = { PT100: 'PT100', K: 'Cặp nhiệt K' };
/** Nhiệt độ thật của đầu dò: trạng thái đang tính (nếu có) hoặc giá trị đặt (môi trường). */
const probeTemp = (sim: SimState, p: DeviceInstance): number => sim.heat?.[`${p.id}#T`] ?? num(p.params.temperature, 25);
/** Đầu dò nhiệt (`temperature`) đang nối đủ hai dây vào cặp chân (p1, p2) của thiết bị. */
function probeOf(project: CircuitProject, net: Net, d: DeviceInstance, p1: string, p2: string): DeviceInstance | null {
  const f = findDriver(project, net, d, 'temperature', [p1, p2], ['1', '2']);
  return f && f.map[0] >= 0 && f.map[1] >= 0 && f.map[0] !== f.map[1] ? f.d : null;
}
function pidPowered(project: CircuitProject, net: Net, d: DeviceInstance) {
  const v = voltageBetween(project, net, compOf(net, d, 'L'), compOf(net, d, 'N'));
  return { v, ok: !!v && v.kind === 'AC' && v.v >= 85 && v.v <= 265 };
}
const pidWired = (project: CircuitProject, d: DeviceInstance): boolean =>
  project.connections.some((c) => [c.from, c.to].some((e) => e.deviceId === d.id && (e.pinId === 'OUT+' || e.pinId === 'OUT-')));

/**
 * Vòng điều khiển nhiệt: PID song song (u = Kp·(e + ∫e/Ti + Td·de/dt)/100, e = SV − PV, chống tích phân bão hoà),
 * ngõ ra SSR/Relay đóng cắt theo tỉ lệ thời gian trong mỗi chu kỳ; nhiệt độ đầu dò theo mô hình lò một bậc
 * dT/dt = (Tmôi trường + gain·ngõ ra − T) / tau. Giả định ngõ ra OUT điều khiển bộ gia nhiệt (không xét công suất tải thật).
 */
function pidStep(project: CircuitProject, sim: SimState, dt: number): SimState {
  const pids = project.order.filter((id) => project.devices[id].type === 'pid');
  const probes = project.order.filter((id) => project.devices[id].type === 'temperature');
  if (probes.length === 0) return sim;
  const net = pids.length ? buildNet(project, sim) : undefined;
  const heat: Record<string, number> = { ...sim.heat };
  const drive: Record<string, { on: number; gain: number; tau: number }> = {};
  for (const id of pids) {
    const d = project.devices[id];
    const pr = probeOf(project, net!, d, 'PV+', 'PV-');
    const pw = pidPowered(project, net!, d);
    const kindOk = !!pr && String(d.params.input) !== '4-20 mA' && PROBE_KIND[String(d.params.input)] === String(pr.params.kind ?? 'PT100');
    if (!pw.ok || !pr || !kindOk) {
      for (const k of ['o', 'u', 'al', 'I', 'Tp', 'pv', 'dT']) delete heat[`${id}#${k}`];
      continue;
    }
    const T = probeTemp({ ...sim, heat }, pr);
    const sp = num(d.params.sp, 100);
    const kp = Math.max(0, num(d.params.kp, 10));
    const ti = Math.max(1, num(d.params.ki, 100));
    const td = Math.max(0, num(d.params.kd, 20));
    const e = sp - T;
    const Imax = (ti * 100) / Math.max(0.01, kp);
    let I = heat[`${id}#I`] ?? 0;
    const dRaw = dt > 0 && heat[`${id}#Tp`] !== undefined ? (T - heat[`${id}#Tp`]) / dt : 0;
    const dT = (heat[`${id}#dT`] ?? 0) * 0.85 + dRaw * 0.15; // lọc thành phần vi phân
    const raw = (kp * (e + I / ti - td * dT)) / 100;
    if (!((raw >= 1 && e > 0) || (raw <= 0 && e < 0))) I = Math.max(0, Math.min(Imax, I + e * dt));
    const u = Math.max(0, Math.min(1, (kp * (e + I / ti - td * dT)) / 100));
    const out = String(d.params.output);
    const cyc = Math.max(0.5, num(d.params.cycle, 2));
    const pulse = out === '4-20 mA' ? 0 : u >= 0.999 ? 1 : u <= 0.001 ? 0 : (sim.time % cyc) < u * cyc ? 1 : 0;
    const wired = out === '4-20 mA' || pidWired(project, d);
    const on = wired ? pulse : 0;
    const alDev = Math.max(0, num(d.params.alarm, 10));
    const was = heat[`${id}#al`] === 1;
    const al = T > sp + alDev || (was && T > sp + alDev - 1) ? 1 : 0;
    heat[`${id}#o`] = on;
    heat[`${id}#u`] = u;
    heat[`${id}#al`] = al;
    heat[`${id}#I`] = I;
    heat[`${id}#Tp`] = T;
    heat[`${id}#dT`] = dT;
    heat[`${id}#pv`] = T;
    drive[pr.id] = { on: wired ? u : 0, // lò lọc xung đóng cắt: dùng công suất trung bình (tỉ lệ thời gian)
      gain: Math.max(0, num(d.params.gain, 250)), tau: Math.max(1, num(d.params.tau, 40)) };
  }
  for (const pid of probes) {
    const p = project.devices[pid];
    const amb = num(p.params.temperature, 25);
    const T0 = heat[`${pid}#T`] ?? amb;
    const dr = drive[pid];
    const tau = dr?.tau ?? heat[`${pid}#tau`] ?? 40;
    const target = amb + (dr ? dr.gain * dr.on : 0);
    const T = T0 + (target - T0) * (1 - Math.exp(-dt / tau));
    if (dr) heat[`${pid}#tau`] = dr.tau;
    if (!dr && Math.abs(T - amb) < 0.02) { delete heat[`${pid}#T`]; delete heat[`${pid}#tau`]; }
    else heat[`${pid}#T`] = T;
  }
  return { ...sim, heat };
}

interface ConvEval { powered: boolean; reason?: string; x?: number; unit?: string; frac?: number; mA?: number; volts?: number; probe?: DeviceInstance | null }
/** Bộ chuyển đổi tín hiệu: đọc ngõ vào (nhiệt độ đầu dò hoặc 0-10 V) và quy ra ngõ ra theo dải đo. */
function convEval(project: CircuitProject, net: Net, sim: SimState, d: DeviceInstance): ConvEval {
  const sup = voltageBetween(project, net, compOf(net, d, '24V'), compOf(net, d, '0V'));
  if (!sup) return { powered: false };
  if (sup.kind !== 'DC' || sup.v < 18 || sup.v > 30) return { powered: false, reason: `cần 24 V DC (18–30 V), đang cấp ${Math.round(sup.v * 10) / 10} V ${sup.kind}` };
  const inp = String(d.params.input);
  let x: number | undefined, unit = '°C', frac: number | undefined, probe: DeviceInstance | null = null;
  if (inp === 'PT100' || inp === 'K') {
    probe = probeOf(project, net, d, 'IN+', 'IN-');
    if (!probe) return { powered: true, reason: 'chưa nối đủ hai dây đầu dò nhiệt vào IN+ và IN-', probe };
    if (String(probe.params.kind ?? 'PT100') !== PROBE_KIND[inp]) return { powered: true, reason: `ngõ vào ${inp} nhưng đầu dò là ${probe.params.kind}`, probe };
    x = probeTemp(sim, probe);
    const lo = num(d.params.inMin, 0), hi = num(d.params.inMax, 200);
    if (hi <= lo) return { powered: true, reason: 'dải đo "đến" phải lớn hơn "từ"', probe };
    frac = (x - lo) / (hi - lo);
  } else if (inp === '0-10 V') {
    const v = voltageBetween(project, net, compOf(net, d, 'IN+'), compOf(net, d, 'IN-'));
    if (!v || v.kind !== 'DC') return { powered: true, reason: 'chưa có điện áp một chiều 0-10 V giữa IN+ và IN-' };
    x = v.v; unit = 'V'; frac = v.v / 10;
  } else return { powered: true, reason: 'ngõ vào 4-20 mA chưa mô phỏng (chưa có nguồn dòng)' };
  const f = Math.max(0, Math.min(1.05, frac));
  const out = String(d.params.output);
  return { powered: true, x, unit, frac: f, probe, mA: out === '4-20 mA' ? 4 + 16 * f : undefined, volts: out === '0-10 V' ? 10 * Math.min(1, f) : undefined };
}

function derivedSources(project: CircuitProject, net0: Net, sim: SimState) {
  const terminals: Terminal[] = [];
  const derived: Net['derived'] = new Map();
  const comp = (id: string, pin: string) => net0.of.get(pinKey({ deviceId: id, pinId: pin }));
  const emit = (d: DeviceInstance, type: Src['type'], volts: number, pins: [string, string], cls: [Phase, Phase]) => {
    const src: Src = { id: `${d.id}#out`, tag: d.tag, type, params: { voltage: volts } };
    pins.forEach((pin, i) => terminals.push({ src, pin, devId: d.id, cls: cls[i] }));
    derived.set(d.id, { volts, kind: type === 'source_dc' ? 'DC' : 'AC' });
  };
  for (const id of project.order) {
    const d = project.devices[id];
    if (d.type === 'transformer') {
      const v = voltageBetween(project, net0, comp(id, '1U1'), comp(id, '1U2'));
      const pri = num(d.params.primary, 380);
      if (v && v.kind === 'AC' && near(v.v, pri))
        emit(d, 'source_ac1', (v.v * num(d.params.secondary, 220)) / pri, ['2U1', '2U2'], ['L', 'N']);
    } else if (d.type === 'psu') {
      const v = voltageBetween(project, net0, comp(id, 'L'), comp(id, 'N'));
      if (v && v.kind === 'AC' && v.v >= 100 && v.v <= 265) emit(d, 'source_dc', num(d.params.output, 24), ['+', '-'], ['DC+', 'DC-']);
    } else if (d.type === 'rectifier') {
      const v = voltageBetween(project, net0, comp(id, 'AC1'), comp(id, 'AC2'));
      if (v && v.kind === 'AC') emit(d, 'source_dc', v.v * 0.9, ['DC+', 'DC-'], ['DC+', 'DC-']);
    } else if (isSortBelt(d.type)) {
      // Cảm biến khoảng cách tại S1: 0-10 V theo chiều cao thùng dưới cảm biến (cần cấp 24 V DC giữa +24V và 0V).
      const sup = voltageBetween(project, net0, comp(id, 'P'), comp(id, 'N'));
      if (sup && sup.kind === 'DC' && sup.v >= 18) {
        const c = beltCfg(d);
        const hg = sim.belt?.[id]?.hgt ?? 0;
        derived.set(id, { volts: Math.max(0, Math.min(10, (10 * hg) / c.range)), kind: 'DC' });
        // Bàn cân (băng an toàn): 0-10 V theo khối lượng đè lên bàn.
        if (c.safe) derived.set(`${id}#w`, { volts: Math.max(0, Math.min(10, (10 * (sim.belt?.[id]?.wt ?? 0)) / c.wRange)), kind: 'DC' });
      }
    } else if (d.type === 'softstart') {
      const s = softState(project, net0, d, sim);
      if (s.inV !== null && (s.run || s.stopping)) {
        const ramp = s.run ? softRamp(d, sim.timers[d.id]) : softStopRamp(d, sim);
        const src: Src = { id: `${d.id}#out`, tag: d.tag, type: 'source_ac3', params: { voltage: s.inV, ramp, ilim: num(d.params.ilim, 3.5) } };
        ['T1', 'T2', 'T3'].forEach((pin, i) => terminals.push({ src, pin, devId: d.id, cls: s.cls[i] }));
        derived.set(d.id, { volts: s.inV * ramp, kind: 'AC', dir: 1, ramp });
      }
    } else if (d.type === 'vfd') {
      const s = vfdState(project, net0, d, sim);
      let run: { f: number; dir: 1 | -1 } | null = null;
      if (s.inV !== null && !s.fault) {
        if (!vfdRamped(d)) {
          if (s.fwd !== s.rev) run = { f: vfdTarget(project, net0, d, sim), dir: s.fwd ? 1 : -1 };
        } else {
          const st = sim.vfd?.[d.id];
          if (st && st.f > 0.05) run = st;
        }
      }
      if (s.inV !== null && run) {
        const f = run.f;
        const volts = isInvt(d) ? invtVolts(d, f, String(d.params.input).startsWith('220')) : (s.inV * Math.min(f, VFD_BASE_HZ)) / VFD_BASE_HZ;
        const src: Src = { id: `${d.id}#out`, tag: d.tag, type: 'source_ac3', params: { voltage: volts, freq: f, ...(String(d.params.stall ?? '').startsWith('Bật') ? { capA: 1.5 * num(d.params.power, 2.2) * 2.3 } : {}) } };
        const cls: Phase[] = run.dir === 1 ? ['L1', 'L2', 'L3'] : ['L1', 'L3', 'L2'];
        ['U', 'V', 'W'].forEach((pin, i) => terminals.push({ src, pin, devId: d.id, cls: cls[i] }));
        derived.set(d.id, { volts, kind: 'AC', freq: f, dir: run.dir });
      }
    }
  }
  return { terminals, derived };
}

/** Bộ khởi động mềm: điện áp đặt vào động cơ tăng tuyến tính từ `kick` % đến 100 % trong `rampUp` giây. */
/** Giảm tốc mềm: điện áp hạ tuyến tính từ mức lúc nhả RUN về mức khởi đầu trong `rampDown` giây rồi cắt. */
const softStopRamp = (d: DeviceInstance, sim: SimState) => {
  const kick = clamp(num(d.params.kick, 30), 0, 90) / 100;
  const v0 = sim.heat?.[`${d.id}#v`] ?? 1;
  const f = clamp((sim.heat?.[`${d.id}#dn`] ?? 0) / Math.max(0.1, num(d.params.rampDown, 5)), 0, 1);
  return Math.max(Math.min(v0, kick), v0 - (v0 - kick) * f);
};
const softRamp = (d: DeviceInstance, t: TimerState | undefined) => {
  const kick = clamp(num(d.params.kick, 30), 0, 90) / 100;
  const up = Math.max(0.1, num(d.params.rampUp, 10));
  return kick + (1 - kick) * clamp((t?.elapsed ?? 0) / up, 0, 1);
};

/** Ngõ vào bộ khởi động mềm: nguồn 3 pha hợp lệ vào L1-L2-L3 và lệnh chạy (RUN nối với COM). */
function softState(project: CircuitProject, net: Net, d: DeviceInstance, sim?: SimState) {
  const comp = (p: string) => net.of.get(pinKey({ deviceId: d.id, pinId: p }));
  const t = ['L1', 'L2', 'L3'].map((p) => {
    const i = termInfo(project, net, comp(p));
    return i.length === 1 ? i[0] : null;
  });
  const any = ['L1', 'L2', 'L3'].some((p) => termInfo(project, net, comp(p)).length > 0);
  let inV: number | null = null;
  if (t.every((x) => x) && new Set(t.map((x) => x!.cls)).size === 3 && new Set(t.map((x) => x!.src.id)).size === 1 && t[0]!.src.type === 'source_ac3') {
    const v = num(t[0]!.src.params.voltage, 380);
    if (near(v, num(d.params.voltage, 380))) inV = v;
  }
  const com = comp('COM');
  const run = com !== undefined && comp('RUN') === com;
  const tripped = !!sim?.trips?.[d.id]?.startsWith('LỖI');
  const stopping = !!sim && sim.heat?.[`${d.id}#dn`] !== undefined;
  return { inV, any, run: run && !tripped, cmd: run, tripped, stopping: stopping && !run && !tripped, fault: (any && inV === null) || tripped, cls: t.map((x) => (x?.cls ?? 'L1') as Phase) };
}

const VFD_BASE_HZ = 50;
/**
 * Cài đặt chạy của biến tần. Mẫu INVT đọc từ mã chức năng (P00.xx...); các mẫu khác đọc từ thông số chung.
 * Dự án cũ không có thời gian tăng/giảm tốc nên chạy tức thời như trước.
 */
interface VfdCfg {
  invt: boolean;
  accel: number;
  decel: number;
  /** Tần số chuẩn để tính dốc tăng/giảm tốc. */
  ref: number;
  minF: number;
  maxF: number;
  coast: boolean;
  dirMode: 0 | 1 | 2;
  ro1: 'fault' | 'run' | 'fwd' | 'rev' | 'jog' | 'ready' | 'none';
}

function vfdCfg(d: DeviceInstance): VfdCfg {
  if (isInvt(d)) {
    const maxF = Math.min(invtVal(d, 'P00.04'), invtVal(d, 'P00.03'));
    const ro = invtVal(d, 'P06.03');
    return {
      invt: true,
      accel: invtVal(d, 'P00.11'),
      decel: invtVal(d, 'P00.12'),
      ref: Math.max(1, invtVal(d, 'P00.03')),
      maxF,
      minF: Math.min(maxF, Math.max(0, invtVal(d, 'P00.05'))),
      coast: invtVal(d, 'P01.08') === 1,
      dirMode: (invtVal(d, 'P00.13') === 1 ? 1 : invtVal(d, 'P00.13') === 2 ? 2 : 0) as 0 | 1 | 2,
      ro1: ro === 5 ? 'fault' : ro === 1 ? 'run' : ro === 2 ? 'fwd' : ro === 3 ? 'rev' : ro === 4 ? 'jog' : ro === 12 ? 'ready' : 'none',
    };
  }
  const maxF = Math.min(400, Math.max(1, num(d.params.maxFreq, 400)));
  return {
    invt: false,
    accel: num(d.params.accel, 0),
    decel: num(d.params.decel, 0),
    ref: Math.max(1, num(d.params.maxFreq, 50)),
    maxF,
    minF: Math.min(maxF, Math.max(0.1, num(d.params.minFreq, 1))),
    coast: false,
    dirMode: 0,
    ro1: 'fault',
  };
}

const vfdRamped = (d: DeviceInstance) => {
  const c = vfdCfg(d);
  return c.accel > 0 || c.decel > 0;
};

/** Tần số đích theo nguồn tần số (bàn phím / đa cấp) rồi giới hạn trong [dưới, trên]. null = nguồn chưa mô phỏng (0 Hz). */
function vfdTarget(project: CircuitProject, net: Net, d: DeviceInstance, sim?: SimState): number {
  const c = vfdCfg(d);
  let f: number;
  if (c.invt) {
    const vs = vfdState(project, net, d, sim);
    if (vs.pause) return 0;
    if (vs.jog) return Math.min(c.maxF, Math.max(0, invtVal(d, 'P08.06')));
    const src = invtVal(d, 'P00.06');
    if (src === 0) f = invtVal(d, 'P00.10');
    else if (src === 6) {
      const bits = vfdState(project, net, d, sim).ms;
      f = (invtVal(d, `P10.${String(2 + bits * 2).padStart(2, '0')}`) / 100) * invtVal(d, 'P00.03');
    } else f = 0;
  } else {
    const comp = (p: string) => net.of.get(pinKey({ deviceId: d.id, pinId: p }));
    const com = comp('COM');
    const on = (p: string) => com !== undefined && comp(p) === com;
    const f0 = num(d.params.frequency, 50);
    f = on('DI4') ? num(d.params.speed2, f0) : on('DI3') ? num(d.params.speed1, f0) : f0;
  }
  return Math.min(c.maxF, Math.max(c.minF, f));
}

/**
 * Tần số ra của biến tần theo dốc tăng/giảm tốc. Đảo chiều: giảm về 0 rồi mới đổi chiều.
 * Mất nguồn vào hoặc báo lỗi thì cắt ngay (động cơ chạy tự do, chưa mô phỏng quán tính).
 */
function vfdRamp(project: CircuitProject, sim: SimState, dt: number): SimState {
  const list = project.order.filter((id) => project.devices[id].type === 'vfd' && vfdRamped(project.devices[id]));
  if (list.length === 0 && !sim.vfd) return sim;
  const net = list.length ? buildNet(project, sim) : undefined;
  const vfd: Record<string, { f: number; dir: 1 | -1 }> = {};
  let trips = sim.trips;
  for (const id of list) {
    const d = project.devices[id];
    const s = vfdState(project, net!, d, sim);
    const cfg = vfdCfg(d);
    if (s.inV === null || s.fault || s.coast) continue;
    const cur = sim.vfd?.[id] ?? { f: 0, dir: (s.fwd ? 1 : -1) as 1 | -1 };
    const cmd = s.fwd !== s.rev;
    const wantDir: 1 | -1 = s.fwd ? 1 : -1;
    let target = cmd ? vfdTarget(project, net!, d, sim) : 0;
    let dir = cur.dir;
    if (cmd && wantDir !== cur.dir) {
      if (cur.f <= 0.05) dir = wantDir;
      else target = 0;
    }
    if (!cmd && cfg.coast) continue; // dừng tự do: cắt ngay
    const ref = cfg.ref;
    const accel = cfg.invt ? (s.jog ? invtVal(d, 'P08.07') : s.acc2 ? invtVal(d, 'P08.00') : cfg.accel) : cfg.accel;
    const decel = cfg.invt ? (s.jog ? invtVal(d, 'P08.08') : s.acc2 ? invtVal(d, 'P08.01') : cfg.decel) : cfg.decel;
    const up = accel > 0 ? ref / accel : Infinity;
    const down = decel > 0 ? ref / decel : Infinity;
    let f = cur.f < target ? Math.min(target, cur.f + up * dt) : Math.max(target, cur.f - down * dt);
    // Quá áp DC bus khi giảm tốc: động cơ phát điện trả về tụ. Quán tính tải lớn hoặc giảm tốc quá nhanh thì báo OV (điện trở hãm cho phép nhanh hơn 4 lần).
    if (dt > 0 && f < cur.f && cur.f > 5 && decel > 0 && d.params.ocprot !== 'Tắt') {
      const jr = Math.max(0, num(d.params.jratio, 0));
      const minDecel = 1.5 * (1 + jr) * (String(d.params.brake ?? '').startsWith('Có') ? 0.25 : 1);
      if (decel < minDecel) {
        trips = { ...trips, [id]: `LỖI OV: quá áp DC bus khi giảm tốc ${decel} s (tải quán tính ${jr} × động cơ cần tối thiểu ${minDecel.toFixed(1)} s${String(d.params.brake ?? '').startsWith('Có') ? '' : ', hoặc lắp điện trở hãm'})` };
        continue;
      }
    }
    if (target === 0 && f < 0.05) f = 0;
    if (f <= 0 && !cmd) continue;
    vfd[id] = { f, dir };
  }
  const same = JSON.stringify(vfd) === JSON.stringify(sim.vfd ?? {});
  if (trips !== sim.trips) return { ...sim, vfd, trips };
  return same ? sim : { ...sim, vfd };
}

/** Biến tần còn đang tăng/giảm tốc (cần chạy tiếp theo thời gian). */
function vfdNeedsTick(project: CircuitProject, sim: SimState): boolean {
  if (!project.order.some((id) => project.devices[id].type === 'vfd' && vfdRamped(project.devices[id]))) return false;
  return vfdRamp(project, sim, 0.01) !== sim;
}

/** Trạng thái ngõ vào biến tần: nguồn vào hợp lệ (điện áp dây) và lệnh FWD/REV (nối với COM). */
function vfdState(project: CircuitProject, net: Net, d: DeviceInstance, sim?: SimState) {
  const comp = (p: string) => net.of.get(pinKey({ deviceId: d.id, pinId: p }));
  const single = String(d.params.input).startsWith('220');
  let inV: number | null = null;
  let anyInput = false;
  if (single) {
    const v = voltageBetween(project, net, comp('L1'), comp('L2'));
    anyInput = ['L1', 'L2'].some((p) => termInfo(project, net, comp(p)).length > 0);
    if (v && v.kind === 'AC' && near(v.v, 220)) inV = v.v;
  } else {
    const t = ['L1', 'L2', 'L3'].map((p) => {
      const i = termInfo(project, net, comp(p));
      return i.length === 1 ? i[0] : null;
    });
    anyInput = ['L1', 'L2', 'L3'].some((p) => termInfo(project, net, comp(p)).length > 0);
    if (t.every((x) => x) && new Set(t.map((x) => x!.cls)).size === 3 && new Set(t.map((x) => x!.src.id)).size === 1) {
      const v = num(t[0]!.src.params.voltage, 380);
      if (t[0]!.src.type === 'source_ac3' && near(v, 380)) inV = v;
    }
  }
  const com = comp('COM');
  const closed = (p: string) => com !== undefined && comp(p) === com;
  const cfg = vfdCfg(d);
  const tripped = !!sim?.trips?.[d.id]?.startsWith('LỖI');
  let fwd = closed('FWD');
  let rev = closed('REV');
  let ms = 0;
  let coast = false;
  let termCmd = false;
  let keypadIgnored = false;
  let blockedRev = false;
  let jog = false;
  let pause = false;
  let extFault = false;
  let acc2 = false;
  if (cfg.invt) {
    // Chức năng từng đầu cuối S1-S4 (P05.01-P05.04) gắn với chân FWD, REV, DI3, DI4.
    const fn = (['FWD', 'REV', 'DI3', 'DI4'] as const).map((p, i) => (closed(p) ? invtVal(d, `P05.0${i + 1}`) : -1));
    const termFwd = fn.includes(1);
    const termRev = fn.includes(2);
    coast = fn.includes(6);
    ms = (fn.includes(16) ? 1 : 0) + (fn.includes(17) ? 2 : 0);
    termCmd = termFwd || termRev;
    pause = fn.includes(8);
    extFault = fn.includes(9);
    acc2 = fn.includes(21);
    const jogF = fn.includes(4);
    const jogR = fn.includes(5);
    const twoWire2 = invtVal(d, 'P05.13') === 1;
    const channel = invtVal(d, 'P00.01');
    if (channel === 1) {
      fwd = termFwd;
      rev = termRev;
      keypadIgnored = !!sim?.inputs[d.id];
    } else if (channel === 0) {
      fwd = !!sim?.inputs[d.id];
      rev = false;
    } else {
      fwd = false;
      rev = false;
    }
    if (channel === 1 && twoWire2) {
      // 2 dây kiểu 2: S1 = chạy, S2 = đảo chiều.
      fwd = termFwd && !termRev;
      rev = termFwd && termRev;
    }
    if (jogF !== jogR) {
      fwd = jogF;
      rev = jogR;
      jog = true;
    }
    if (cfg.dirMode === 1) [fwd, rev] = [rev, fwd];
    if (cfg.dirMode === 2 && rev) {
      rev = false;
      blockedRev = true;
    }
    if (coast) {
      fwd = false;
      rev = false;
    }
  } else {
    ms = (closed('DI3') ? 1 : 0) + (closed('DI4') ? 2 : 0);
  }
  return { inV, anyInput, fwd, rev, coast, ms, termCmd, keypadIgnored, blockedRev, jog, pause, extFault, acc2, fault: (anyInput && inV === null) || (inV !== null && fwd && rev) || (inV !== null && extFault) || tripped, tripped };
}

/** Rơ-le giám sát pha: đủ ba pha khác nhau, cùng một nguồn, điện áp đúng định mức. */
function phaseOk(project: CircuitProject, net: Net, d: DeviceInstance): boolean {
  const t = ['L1', 'L2', 'L3'].map((p) => {
    const i = termInfo(project, net, net.of.get(pinKey({ deviceId: d.id, pinId: p })));
    return i.length === 1 ? i[0] : null;
  });
  if (t.some((x) => !x)) return false;
  const cls = new Set(t.map((x) => x!.cls));
  if (cls.size < 3 || !['L1', 'L2', 'L3'].every((c) => cls.has(c as Phase))) return false;
  if (new Set(t.map((x) => x!.src.id)).size > 1) return false;
  return near(num(t[0]!.src.params.voltage, 380), num(d.params.voltage, 380));
}

/* ---------------------------- Tải ---------------------------- */

function coilPins(d: DeviceInstance): [string, string] | null {
  if (['contactor', 'relay', 'timer'].includes(kindOf(d.type))) return ['A1', 'A2'];
  return null;
}

/** Cuộn dây có điện áp phù hợp không: 'ok' | 'none' | 'wrong'. */
function coilDrive(project: CircuitProject, net: Net, d: DeviceInstance): { st: 'ok' | 'none' | 'wrong'; detail?: string; ratio?: number } {
  const pins = coilPins(d);
  if (!pins) return { st: 'none' };
  if (isCoilBurnt(net.sim, d.id)) return { st: 'none' };
  const a = net.of.get(pinKey({ deviceId: d.id, pinId: pins[0] }));
  const b = net.of.get(pinKey({ deviceId: d.id, pinId: pins[1] }));
  const rated = parseCoil(d.params.coilVoltage);
  if (rated.kind === 'DC') {
    // Cuộn dây một chiều: dùng điện áp thật từ bộ giải DC (có điện trở nối tiếp, diode, sụt áp...).
    const dv = dcOf(project, net).between(d.id, pins[0], pins[1]);
    if (dv !== null) {
      const v = Math.abs(dv);
      const thr = net.sim?.coils[d.id] ? 0.15 : 0.75; // hút ở 75 % định mức, nhả khi còn dưới 15 %
      if (v >= thr * rated.v && v <= 1.3 * rated.v) return { st: 'ok', ratio: v / rated.v };
      if (v < 1) return { st: 'none' };
      return {
        st: 'wrong',
        ratio: v / rated.v,
        detail: v < thr * rated.v
          ? `Cuộn dây ${d.tag} định mức ${rated.v} V DC nhưng chỉ có ${v.toFixed(1)} V (${Math.round((v / rated.v) * 100)} %): thấp hơn mức hút ${Math.round(thr * 100)} % nên không hút.`
          : `Cuộn dây ${d.tag} định mức ${rated.v} V DC nhưng đang bị cấp ${v.toFixed(1)} V: quá áp.`,
      };
    }
  }
  const volt = voltageBetween(project, net, a, b);
  if (!volt) return { st: 'none' };
  const ratio = volt.v / rated.v;
  if (rated.kind === volt.kind && near(volt.v, rated.v)) return { st: 'ok', ratio };
  // Cuộn xoay chiều đã hút thì giữ được đến khoảng 50 % áp định mức (nhả ở 30-60 %), chịu tới 130 %.
  if (rated.kind === 'AC' && volt.kind === 'AC' && net.sim?.coils[d.id] && ratio >= 0.5 && ratio <= 1.3) return { st: 'ok', ratio };
  return {
    st: 'wrong',
    ratio: volt.kind === rated.kind ? ratio : undefined,
    detail: `Cuộn dây ${d.tag} định mức ${rated.v} V ${rated.kind} nhưng đang được cấp khoảng ${Math.round(volt.v)} V ${volt.kind}: cuộn dây không hút (không đánh giá mức hư hỏng).`,
  };
}

export function windingRated(connection: unknown): number {
  const s = String(connection ?? '380 V Δ');
  if (s.startsWith('220')) return 220;
  return 380;
}

export interface MotorEval {
  run: boolean;
  dir: 1 | -1;
  mode: 'full' | 'reduced' | 'none';
  reason?: string;
  volts: number;
  /** Tần số cấp từ biến tần (Hz); không có nếu cấp trực tiếp từ lưới. */
  freq?: number;
  /** Cuộn dây đang đấu sao (điểm trung tính U2-V2-W2). */
  star?: boolean;
  /** Hệ số điện áp đang tăng của bộ khởi động mềm (0-1); không có nếu không qua khởi động mềm. */
  ramp?: number;
  ilim?: number;
  /** Dòng tối đa (A) do biến tần giới hạn (chống kẹt), nếu bật. */
  capA?: number;
}

function evalMotor3(project: CircuitProject, net: Net, d: DeviceInstance): MotorEval {
  const c = (p: string) => net.of.get(pinKey({ deviceId: d.id, pinId: p }));
  const U1 = c('U1'), V1 = c('V1'), W1 = c('W1'), U2 = c('U2'), V2 = c('V2'), W2 = c('W2');
  const rated = windingRated(d.params.connection);
  const none = (reason: string): MotorEval => ({ run: false, dir: 1, mode: 'none', reason, volts: 0 });
  const cls = (n: number | undefined) => {
    const t = termInfo(project, net, n);
    return t.length === 1 ? t[0] : null;
  };
  const tU = cls(U1), tV = cls(V1), tW = cls(W1);
  const phases = [tU, tV, tW];
  const have = phases.filter((t) => t && (t.cls === 'L1' || t.cls === 'L2' || t.cls === 'L3'));
  if (have.length === 0) return none('Chưa có điện vào đầu U1-V1-W1.');
  if (have.length < 3) return none('Mất pha: không đủ 3 pha vào U1-V1-W1.');
  if (new Set(have.map((t) => t!.cls)).size < 3 || new Set(have.map((t) => t!.src.id)).size > 1)
    return none('Ba đầu U1-V1-W1 phải nối vào ba pha khác nhau của cùng một nguồn.');
  const line = num(tU!.src.params.voltage, 380);

  let volts: number;
  const starPoint = U2 !== undefined && U2 === V2 && V2 === W2 && termInfo(project, net, U2).length === 0 && ![U1, V1, W1].includes(U2);
  if (starPoint) {
    volts = line / SQRT3;
  } else {
    const wu = voltageBetween(project, net, U1, U2);
    const wv = voltageBetween(project, net, V1, V2);
    const ww = voltageBetween(project, net, W1, W2);
    if (!wu || !wv || !ww) return none('Cuộn dây động cơ chưa được đấu thành sao hoặc tam giác hoàn chỉnh (U2, V2, W2).');
    if (![wu, wv, ww].every((w) => w.kind === 'AC' && near(w.v, wu.v))) return none('Điện áp ba cuộn dây không đều.');
    volts = wu.v;
  }
  // Cấp từ biến tần: điện áp tỉ lệ tần số (V/f không đổi), nên so với định mức sau khi quy về 50 Hz.
  const fr = tU!.src.params.freq === undefined ? undefined : num(tU!.src.params.freq, 50);
  if (fr !== undefined) volts = volts / (Math.min(fr, VFD_BASE_HZ) / VFD_BASE_HZ);
  let mode: 'full' | 'reduced' | 'none' = 'none';
  if (near(volts, rated)) mode = 'full';
  else if (near(volts, rated / SQRT3)) mode = 'reduced';
  if (mode === 'none')
    return { ...none(`Điện áp mỗi cuộn dây khoảng ${Math.round(volts)} V, không khớp định mức ${rated} V của động cơ (${d.params.connection}).`), volts };
  const order = have.map((t) => t!.cls).join('');
  const forward = ['L1L2L3', 'L2L3L1', 'L3L1L2'].includes(order);
  const rp = tU!.src.params.ramp === undefined ? undefined : num(tU!.src.params.ramp, 1);
  return { run: true, dir: forward ? 1 : -1, mode, volts, freq: fr, star: starPoint, ramp: rp, ilim: tU!.src.params.ilim === undefined ? undefined : num(tU!.src.params.ilim, 3.5), capA: tU!.src.params.capA === undefined ? undefined : num(tU!.src.params.capA, 0) };
}


/* ---------------------------- Các loại động cơ khác ---------------------------- */

type ThreePhaseIn =
  | { ok: true; dir: 1 | -1; line: number; freq?: number }
  | { ok: false; reason: string; any: boolean };

/** Kiểm tra ba chân đang nhận đủ 3 pha khác nhau của cùng một nguồn; trả về chiều quay và điện áp dây. */
function threePhaseIn(project: CircuitProject, net: Net, d: DeviceInstance, pins: [string, string, string]): ThreePhaseIn {
  const names = pins.join('-');
  const ts = pins.map((p) => termInfo(project, net, net.of.get(pinKey({ deviceId: d.id, pinId: p }))));
  const any = ts.some((t) => t.length > 0);
  const one = ts.map((t) => (t.length === 1 ? t[0] : null));
  const have = one.filter((t) => t && (t.cls === 'L1' || t.cls === 'L2' || t.cls === 'L3'));
  if (have.length === 0) return { ok: false, reason: `Chưa có điện vào đầu ${names}.`, any };
  if (have.length < 3) return { ok: false, reason: `Mất pha: không đủ 3 pha vào ${names}.`, any };
  if (new Set(have.map((t) => t!.cls)).size < 3 || new Set(have.map((t) => t!.src.id)).size > 1)
    return { ok: false, reason: `Ba đầu ${names} phải nối vào ba pha khác nhau của cùng một nguồn.`, any };
  const src = have[0]!.src;
  const forward = ['L1L2L3', 'L2L3L1', 'L3L1L2'].includes(have.map((t) => t!.cls).join(''));
  const freq = src.params.freq === undefined ? undefined : num(src.params.freq, 50);
  return { ok: true, dir: forward ? 1 : -1, line: num(src.params.voltage, 380), freq };
}

const speedOfFreq = (f: number | undefined) => (f === undefined ? 1 : Math.max(0.15, Math.min(1.6, f / VFD_BASE_HZ)));

interface MotorRun {
  run: boolean;
  dir: 1 | -1;
  speed: number;
  label: string;
  reason?: string;
  /** Có điện ở đầu cực (để chỉ báo lý do khi chưa quay). */
  powered: boolean;
}

/** Động cơ KĐB 3 pha 3 đầu cực U-V-W (cuộn dây đã đấu sẵn bên trong). */
function evalMotorKdb(project: CircuitProject, net: Net, d: DeviceInstance): MotorRun {
  const r = threePhaseIn(project, net, d, ['U', 'V', 'W']);
  if (!r.ok) return { run: false, dir: 1, speed: 0, label: 'Dừng', reason: r.reason, powered: r.any };
  const rated = num(d.params.voltage, 380);
  const volts = r.freq === undefined ? r.line : r.line / (Math.min(r.freq, VFD_BASE_HZ) / VFD_BASE_HZ);
  if (!near(volts, rated))
    return { run: false, dir: 1, speed: 0, label: 'Dừng', reason: `Điện áp cấp khoảng ${Math.round(volts)} V, động cơ định mức ${rated} V.`, powered: true };
  return {
    run: true,
    dir: r.dir,
    speed: speedOfFreq(r.freq),
    label: `${r.dir === 1 ? 'Quay thuận' : 'Quay nghịch'}${r.freq !== undefined ? ` ${r.freq.toFixed(1)} Hz` : ''}`,
    powered: true,
  };
}

/** Động cơ 2 tốc độ kiểu Dahlander: Δ (thấp) cấp vào U1-V1-W1; YY (cao) cấp vào U2-V2-W2 và nối ngắn U1-V1-W1. */
function evalMotor2s(project: CircuitProject, net: Net, d: DeviceInstance): MotorRun {
  const stop = (reason: string, powered: boolean): MotorRun => ({ run: false, dir: 1, speed: 0, label: 'Dừng', reason, powered });
  const c = (p: string) => net.of.get(pinKey({ deviceId: d.id, pinId: p }));
  const lo = threePhaseIn(project, net, d, ['U1', 'V1', 'W1']);
  const hi = threePhaseIn(project, net, d, ['U2', 'V2', 'W2']);
  const rated = num(d.params.voltage, 380);
  if (lo.ok && hi.ok) return stop('Cấp điện cùng lúc cho cả hai nhóm đầu cực (tốc độ thấp và cao): không được phép.', true);
  const check = (r: Extract<ThreePhaseIn, { ok: true }>, speed: number, name: string): MotorRun =>
    near(r.line, rated)
      ? { run: true, dir: r.dir, speed: speed * speedOfFreq(r.freq), label: `${name} – ${r.dir === 1 ? 'quay thuận' : 'quay nghịch'}`, powered: true }
      : stop(`Điện áp cấp khoảng ${Math.round(r.line)} V, động cơ định mức ${rated} V.`, true);
  if (lo.ok) {
    const other = ['U2', 'V2', 'W2'].some((p) => termInfo(project, net, c(p)).length > 0);
    if (other) return stop('Tốc độ thấp: phải để hở U2-V2-W2.', true);
    return check(lo, 0.5, 'Tốc độ thấp (Δ)');
  }
  if (hi.ok) {
    const joined = c('U1') !== undefined && c('U1') === c('V1') && c('V1') === c('W1') && termInfo(project, net, c('U1')).length === 0;
    if (!joined) return stop('Tốc độ cao: phải nối ngắn U1-V1-W1 với nhau (đấu YY).', true);
    return check(hi, 1, 'Tốc độ cao (YY)');
  }
  const powered = lo.any || hi.any;
  return stop(lo.any ? lo.reason : hi.reason, powered);
}

/** Động cơ DC: phần ứng A+/A- (cấp DC đúng định mức); chiều quay theo cực tính. */
function evalMotorDc(project: CircuitProject, net: Net, d: DeviceInstance): MotorRun {
  const c = (p: string) => net.of.get(pinKey({ deviceId: d.id, pinId: p }));
  const stop = (reason: string, powered = true): MotorRun => ({ run: false, dir: 1, speed: 0, label: 'Dừng', reason, powered });
  const arm = voltageBetween(project, net, c('A+'), c('A-'));
  if (!arm) return stop('Chưa có điện áp giữa A+ và A-.', false);
  if (arm.kind !== 'DC') return stop('Động cơ DC cần nguồn một chiều giữa A+ và A-.');
  const rated = num(d.params.voltage, 220);
  if (arm.v > rated * 1.1) return stop(`Điện áp phần ứng khoảng ${Math.round(arm.v)} V DC, vượt quá định mức ${rated} V (quá áp, động cơ không được chạy).`);
  if (arm.v < rated * 0.15) return stop(`Điện áp phần ứng khoảng ${Math.round(arm.v)} V DC, quá thấp so với định mức ${rated} V nên động cơ không quay.`);
  const ex = String(d.params.excitation ?? 'Độc lập');
  if (ex === 'Độc lập' || ex === 'Song song') {
    const f = voltageBetween(project, net, c('F+'), c('F-'));
    if (!f || f.kind !== 'DC') return stop('Chưa cấp kích từ DC cho F+ và F-: động cơ không sinh mô-men.');
  }
  const dir: 1 | -1 = arm.pa === 'DC+' ? 1 : -1;
  // Động cơ DC kích từ không đổi: tốc độ tỉ lệ điện áp phần ứng.
  const ratio = Math.min(1.1, arm.v / rated);
  const rpm = Math.round(ratio * num(d.params.rpm, 1500));
  const pct = Math.round(ratio * 100);
  const base = dir === 1 ? 'Quay thuận' : 'Quay nghịch (đảo cực)';
  return { run: true, dir, speed: Math.max(0.1, ratio), label: pct >= 95 ? base : `${base} ${rpm} vg/ph (${pct} % điện áp)`, powered: true };
}


/* ------------------------- Động cơ bước và servo ------------------------- */

const compOf = (net: Net, d: DeviceInstance, p: string) => net.of.get(pinKey({ deviceId: d.id, pinId: p }));

/** Với mỗi chân động cơ: chỉ số chân driver cùng một nút điện (-1 nếu không nối). */
function mapPins(net: Net, m: DeviceInstance, mp: string[], d: DeviceInstance, dp: string[]): number[] {
  return mp.map((p) => {
    const c = compOf(net, m, p);
    return c === undefined ? -1 : dp.findIndex((q) => compOf(net, d, q) === c);
  });
}

function findDriver(project: CircuitProject, net: Net, m: DeviceInstance, type: string, mp: string[], dp: string[]) {
  let best: { d: DeviceInstance; map: number[]; hits: number } | null = null;
  for (const id of project.order) {
    const d = project.devices[id];
    if (d.type !== type) continue;
    const map = mapPins(net, m, mp, d, dp);
    const hits = map.filter((x) => x >= 0).length;
    if (hits > 0 && (!best || hits > best.hits)) best = { d, map, hits };
  }
  return best;
}

interface StepDrv { powered: boolean; reason?: string; enabled: boolean; pul: boolean; dirRev: boolean; hz: number; micro: number }

function stepDrvState(project: CircuitProject, net: Net, d: DeviceInstance): StepDrv {
  const base = { enabled: true, pul: false, dirRev: false, hz: Math.max(0, num(d.params.pulseFreq, 1000)), micro: Math.max(1, num(d.params.microstep, 1)) };
  const v = voltageBetween(project, net, compOf(net, d, 'V+'), compOf(net, d, 'V-'));
  if (!v) return { ...base, powered: false, reason: 'Chưa cấp nguồn DC cho V+ và V-.' };
  if (v.kind !== 'DC') return { ...base, powered: false, reason: 'Driver bước cần nguồn một chiều (12-48 V DC), không dùng AC.' };
  if (v.pa !== 'DC+') return { ...base, powered: false, reason: 'Cấp ngược cực nguồn: V+ phải nối cực dương, V- nối cực âm.' };
  if (v.v < 9) return { ...base, powered: false, reason: `Điện áp nguồn khoảng ${Math.round(v.v)} V quá thấp, driver cần 12-48 V DC.` };
  if (v.v > 52) return { ...base, powered: false, reason: `Điện áp nguồn khoảng ${Math.round(v.v)} V quá cao, vượt 48 V sẽ hỏng driver.` };
  const sig = (a: string, b: string) => {
    const x = voltageBetween(project, net, compOf(net, d, a), compOf(net, d, b));
    return !!x && x.kind === 'DC' && x.v >= 3 && x.v <= 30;
  };
  return { ...base, powered: true, enabled: !sig('ENA+', 'ENA-'), pul: sig('PUL+', 'PUL-'), dirRev: sig('DIR+', 'DIR-') };
}

/** Lệnh chuyển động: chế độ liên tục (chạy theo tín hiệu) hoặc định vị (mỗi lần có sườn lên của lệnh thì quay thêm `burst` độ). */
interface MotionCmd { mode: 'cont' | 'pos'; vmax: number; acc: number; dir: 1 | -1; trig: boolean; burst: number; free: boolean }
interface DriveMotor { mc?: MotionCmd; run: boolean; dir: 1 | -1; speed: number; label: string; reason?: string; alarm?: boolean; hold?: boolean; rpm: number; powered: boolean }

function evalStepper(project: CircuitProject, net: Net, d: DeviceInstance): DriveMotor {
  const stop = (reason: string, powered = true, alarm = false): DriveMotor => ({ run: false, dir: 1, speed: 0, label: 'Dừng', reason, alarm, rpm: 0, powered });
  const f = findDriver(project, net, d, 'stepper_driver', ['A+', 'A-', 'B+', 'B-'], ['A+', 'A-', 'B+', 'B-']);
  if (!f) return stop('Chưa nối A+, A-, B+, B- với bộ điều khiển bước.', false);
  const s = stepDrvState(project, net, f.d);
  if (!s.powered) return stop(s.reason!, false);
  const m = f.map;
  if (m.includes(-1)) return stop('Thiếu dây pha: động cơ bước cần đủ 4 dây A+, A-, B+, B- nối vào driver.', true, true);
  const coil = m.map((x) => Math.floor(x / 2));
  if (coil[0] !== coil[1] || coil[2] !== coil[3] || coil[0] === coil[2]) {
    return stop('Dây sai cặp: A+ và A- phải cùng một cuộn dây (cùng cặp A+/A- hoặc B+/B- trên driver). Động cơ chỉ rung, không quay.', true, true);
  }
  const sign = (m[0] % 2 ? -1 : 1) * (m[2] % 2 ? -1 : 1) * (coil[0] === 1 ? -1 : 1);
  const dp = f.d.params;
  const posMode = String(dp.mode ?? '').startsWith('Định vị');
  const angle = Math.max(0.1, num(d.params.angle, 1.8));
  const maxRpm = Math.max(10, num(d.params.maxRpm, 600));
  const rpm = (s.hz * angle) / (6 * s.micro);
  const dir = ((s.dirRev ? -1 : 1) * sign) as 1 | -1;
  // Gia tốc: đường dốc xung của driver (thời gian tăng tốc tới tốc độ lệnh) bị giới hạn bởi mô-men và quán tính.
  const rampS = Math.max(0.01, num(dp.ramp, 100) / 1000);
  const aRamp = rpm / rampS;
  const J = Math.max(0.01, num(d.params.inertia, 5)) * 1e-4;
  const aMax = ((0.5 * Math.max(0.01, num(d.params.torque, 1.2))) / J) * (60 / (2 * Math.PI));
  const mc: MotionCmd = { mode: posMode ? 'pos' : 'cont', vmax: rpm, acc: Math.min(aRamp, aMax), dir, trig: s.pul, burst: ((Math.max(1, num(dp.pulses, 200)) * angle) / s.micro) * dir, free: false };
  if (!s.enabled) return { ...stop('', true), reason: undefined, label: 'Tự do (ENA đang tác động)', mc: { ...mc, free: true } };
  if (rpm > maxRpm && (s.pul || posMode)) return { ...stop(`Tần số xung ${s.hz} Hz tương ứng khoảng ${Math.round(rpm)} vg/ph, vượt ${maxRpm} vg/ph: động cơ mất bước, đứng yên và rung. Giảm tần số xung hoặc tăng vi bước.`, true, true), rpm, mc: { ...mc, free: true } };
  if (aRamp > 1.5 * aMax && (s.pul || posMode)) return { ...stop(`Dốc tăng tốc quá gắt (${Math.round(aRamp)} vg/ph mỗi giây) so với mô-men và quán tính (tối đa khoảng ${Math.round(aMax)}): động cơ mất bước. Tăng thời gian tăng tốc của driver hoặc giảm quán tính tải.`, true, true), rpm, mc: { ...mc, free: true } };
  if (posMode) return { run: false, dir, speed: 0, label: 'Định vị: chờ lệnh', hold: true, rpm: 0, powered: true, mc };
  if (!s.pul) return { run: false, dir: 1, speed: 0, label: 'Giữ vị trí (có dòng giữ, chưa có xung)', hold: true, rpm: 0, powered: true, mc };
  return { run: true, dir, speed: Math.min(2, Math.max(0.1, rpm / 300)), label: `${dir === 1 ? 'Quay thuận' : 'Quay nghịch'} ${Math.round(rpm)} vg/ph (${s.hz} Hz, vi bước 1/${s.micro})`, rpm, powered: true, mc };
}

interface ServoDrv { powered: boolean; reason?: string; son: boolean; ccw: boolean; cw: boolean }

function servoDrvState(project: CircuitProject, net: Net, d: DeviceInstance): ServoDrv {
  const off = { son: false, ccw: false, cw: false };
  const v = voltageBetween(project, net, compOf(net, d, 'L1'), compOf(net, d, 'L2'));
  if (!v) return { ...off, powered: false, reason: 'Chưa cấp 220 V AC cho L1 và L2.' };
  if (v.kind !== 'AC' || !near(v.v, 220)) return { ...off, powered: false, reason: `Điện áp nguồn khoảng ${Math.round(v.v)} V ${v.kind}, driver servo cần 220 V AC một pha.` };
  const com = compOf(net, d, 'COM');
  const closed = (p: string) => com !== undefined && compOf(net, d, p) === com;
  return { powered: true, son: closed('SON'), ccw: closed('CCW'), cw: closed('CW') };
}

function evalServo(project: CircuitProject, net: Net, d: DeviceInstance): DriveMotor {
  const stop = (reason: string, powered = true, alarm = false): DriveMotor => ({ run: false, dir: 1, speed: 0, label: 'Dừng', reason, alarm, rpm: 0, powered });
  const f = findDriver(project, net, d, 'servo_drive', ['U', 'V', 'W'], ['U', 'V', 'W']);
  if (!f) return stop('Chưa nối U, V, W với bộ điều khiển servo.', false);
  const s = servoDrvState(project, net, f.d);
  if (!s.powered) return stop(s.reason!, false);
  if (f.map.includes(-1)) return stop('Thiếu dây động lực: U, V, W của servo phải nối đủ vào U, V, W của driver.', true, true);
  if (f.map.some((x, i) => x !== i)) return stop('Sai thứ tự pha U-V-W giữa driver và động cơ: driver báo lỗi, động cơ rung hoặc không quay đúng. Nối U-U, V-V, W-W.', true, true);
  const enc = mapPins(net, d, ['EA', 'EB', '5V', '0V'], f.d, ['EA', 'EB', '5V', '0V']);
  if (enc.some((x, i) => x !== i)) return stop('Lỗi encoder: EA, EB, 5V, 0V của động cơ phải nối đúng vào EA, EB, 5V, 0V của driver. Driver báo lỗi phản hồi và không cho chạy.', true, true);
  const rated = Math.max(100, num(d.params.rpm, 3000));
  const cmd = Math.max(0, num(f.d.params.speed, 1000));
  const rpmC = Math.min(cmd, rated);
  const dir: 1 | -1 = s.ccw ? 1 : -1;
  const posMode = String(f.d.params.mode ?? '').startsWith('Vị trí');
  const accS = Math.max(0.005, num(f.d.params.accel, 200) / 1000);
  const aDrv = rpmC / accS;
  // Quán tính: mô-men cực đại (3 lần định mức) chia cho quán tính rotor × (1 + tỉ lệ tải).
  const Jr = Math.max(0.01, num(d.params.inertia, 0.3)) * 1e-4;
  const ratio = Math.max(0, num(d.params.loadRatio, 3));
  const aMax = ((3 * Math.max(0.01, num(d.params.torque, 1.27))) / (Jr * (1 + ratio))) * (60 / (2 * Math.PI));
  const mc: MotionCmd = { mode: posMode ? 'pos' : 'cont', vmax: rpmC, acc: Math.min(aDrv, aMax), dir, trig: s.ccw !== s.cw, burst: Math.abs(num(f.d.params.angle, 90)) * dir, free: false };
  if (!s.son) return { run: false, dir: 1, speed: 0, label: 'Sẵn sàng (SON chưa bật)', rpm: 0, powered: true, mc: { ...mc, free: true } };
  if (s.ccw && s.cw) return { ...stop('CCW và CW cùng nối COM: lệnh thuận và nghịch mâu thuẫn nên driver không chạy.'), mc: { ...mc, trig: false } };
  if (!s.ccw && !s.cw) return { run: false, dir: 1, speed: 0, label: 'SON bật, giữ vị trí (chưa có lệnh chạy)', hold: true, rpm: 0, powered: true, mc };
  if (posMode) return { run: false, dir, speed: 0, label: 'Định vị: đang nhận lệnh', hold: true, rpm: 0, powered: true, mc };
  return { run: rpmC > 0, dir, speed: Math.min(2, Math.max(0.1, rpmC / 1500)), label: `${dir === 1 ? 'Quay thuận (CCW)' : 'Quay nghịch (CW)'} ${Math.round(rpmC)} vg/ph${cmd > rated ? ' (bị giới hạn bởi tốc độ định mức)' : ''}`, rpm: rpmC, powered: true, mc };
}


/* ------------------------- Chuyển động servo / bước (góc, quán tính) ------------------------- */

const MOTION_TYPES = ['stepper', 'servo'];
const SCOPE_MAX = 400;
const motionList = (project: CircuitProject) => project.order.filter((id) => MOTION_TYPES.includes(project.devices[id].type));

/**
 * Tích phân chuyển động theo thời gian dt (s). Chế độ liên tục: tốc độ bám tốc độ lệnh với gia tốc giới hạn.
 * Chế độ định vị: mỗi sườn lên của lệnh cộng thêm một đoạn góc vào góc đích; tốc độ theo hình thang
 * (tăng tốc, chạy đều, giảm tốc kịp dừng đúng đích). Mất điện / báo lỗi / ENA: trục dừng ngay (chưa mô phỏng chạy đà).
 */
/** Băng tải đa năng: tính chuyển động thùng theo chạy/dừng của motor trong từng bước nhỏ. */
function beltStep(project: CircuitProject, sim: SimState, dt: number): SimState {
  const ids = project.order.filter((id) => isBelt(project.devices[id].type));
  if (ids.length === 0) return sim;
  const net = buildNet(project, sim);
  const dc = ids.some((id) => isSortBelt(project.devices[id].type)) ? dcOf(project, net) : null;
  const belt = { ...(sim.belt ?? {}) };
  let inputs = sim.inputs;
  let changed = false;
  for (const id of ids) {
    const d = project.devices[id];
    const c = beltCfg(d);
    const m = evalMotorKdb(project, net, d);
    const feed = !!sim.inputs[`${id}:1`];
    const run = { run: m.run, dir: m.dir, speed: m.speed };
    let cur = belt[id] ?? emptyBelt();
    const n = dt > 0 ? Math.ceil(dt / 0.02) : 1;
    const h = dt > 0 ? dt / n : 0;
    let coil = false;
    if (c.sort && dc) {
      const vv = dc.between(id, 'Y1', 'Y2');
      coil = vv !== null && Math.abs(vv) >= 0.6 * c.coilV;
    }
    const bt = c.safe ? [2, 3, 4, 5].reduce((a, k, i) => a | (sim.inputs[`${id}:${k}`] ? 1 << i : 0), 0) : 0;
    for (let k = 0; k < n; k++) cur = stepBelt(c, cur, run, feed, h, coil, bt);
    if (JSON.stringify(cur) !== JSON.stringify(belt[id])) {
      belt[id] = cur;
      changed = true;
    }
  }
  return changed ? { ...sim, belt, inputs } : sim;
}

function motionStep(project: CircuitProject, sim: SimState, dt: number): SimState {
  if (dt <= 0.025) return motionOnce(project, sim, dt, 0);
  // Chia nhỏ để đồ thị có nhiều mẫu và hình thang không bị thô khi một nhịp mô phỏng dài.
  const n = Math.ceil(dt / 0.02);
  const h = dt / n;
  let cur = sim;
  for (let k = 0; k < n; k++) cur = motionOnce(project, cur, h, k * h);
  return cur;
}

function motionOnce(project: CircuitProject, sim: SimState, dt: number, off: number): SimState {
  const ids = motionList(project);
  if (ids.length === 0) return sim;
  const net = buildNet(project, sim);
  const motion = { ...(sim.motion ?? {}) };
  const scope = { ...(sim.scope ?? {}) };
  let changed = false;
  for (const id of ids) {
    const d = project.devices[id];
    const r = d.type === 'stepper' ? evalStepper(project, net, d) : evalServo(project, net, d);
    const mc = r.mc;
    const cur = motion[id] ?? { pos: 0, vel: 0, goal: null, trig: false };
    let { pos, vel, goal } = cur;
    const trig = !!mc && !mc.free && mc.trig && !r.alarm;
    if (!mc || mc.free || r.alarm || !r.powered) {
      vel = 0;
      goal = null;
    } else if (mc.mode === 'pos') {
      if (trig && !cur.trig) goal = (goal ?? pos) + mc.burst;
      if (goal !== null) {
        let left = dt;
        const a = Math.max(1, mc.acc) * 6; // độ/s²
        const vm = mc.vmax * 6; // độ/s
        while (left > 1e-9) {
          const h = Math.min(left, 0.005);
          left -= h;
          const rem = goal - pos;
          const v = vel * 6;
          if (Math.abs(rem) <= Math.max(0.02, Math.abs(v) * h) && Math.abs(v) <= a * h * 2 + 0.5) {
            pos = goal;
            vel = 0;
            goal = null;
            break;
          }
          const want = Math.sign(rem) * Math.min(vm, Math.sqrt(2 * a * Math.abs(rem)));
          const nv = v + Math.max(-a * h, Math.min(a * h, want - v));
          pos += nv * h;
          vel = nv / 6;
          if ((goal - pos) * rem < 0) {
            pos = goal;
            vel = 0;
            goal = null;
            break;
          }
        }
      }
    } else {
      const target = r.run ? mc.dir * r.rpm : 0;
      const a = Math.max(1, mc.acc);
      if (dt > 0) {
        const nv = vel + Math.max(-a * dt, Math.min(a * dt, target - vel));
        pos += ((vel + nv) / 2) * 6 * dt;
        vel = nv;
      }
      goal = null;
    }
    const next = { pos, vel, goal, trig };
    if (next.pos !== cur.pos || next.vel !== cur.vel || next.goal !== cur.goal || next.trig !== cur.trig) {
      motion[id] = next;
      changed = true;
    }
    if (dt > 0 && (Math.abs(vel) > 1e-6 || Math.abs(cur.vel) > 1e-6 || goal !== null)) {
      const arr = (scope[id] ?? []).concat([[sim.time + off + dt, Math.round(vel * 100) / 100, Math.round(pos * 100) / 100]]);
      scope[id] = arr.length > SCOPE_MAX ? arr.slice(arr.length - SCOPE_MAX) : arr;
      changed = true;
    }
  }
  return changed ? { ...sim, motion, scope } : sim;
}

/** Còn chuyển động cần chạy tiếp theo thời gian (đang quay, đang tới góc đích, hoặc tốc độ chưa bám lệnh). */
function motionNeedsTick(project: CircuitProject, sim: SimState): boolean {
  const ids = motionList(project);
  if (ids.length === 0) return false;
  const net = buildNet(project, sim);
  return ids.some((id) => {
    const m = sim.motion?.[id];
    if (m && (m.goal !== null || Math.abs(m.vel) > 1e-6)) return true;
    const d = project.devices[id];
    const r = d.type === 'stepper' ? evalStepper(project, net, d) : evalServo(project, net, d);
    return !!r.mc && !r.mc.free && !r.alarm && r.mc.mode === 'cont' && r.run;
  });
}

/** Động cơ (bước/servo) đang nối với driver này, nếu có. */
function motorOfDriver(project: CircuitProject, net: Net, drv: DeviceInstance): { m: DeviceInstance; r: DriveMotor } | null {
  const isStep = drv.type === 'stepper_driver';
  for (const id of project.order) {
    const m = project.devices[id];
    if (m.type !== (isStep ? 'stepper' : 'servo')) continue;
    const f = isStep
      ? findDriver(project, net, m, 'stepper_driver', ['A+', 'A-', 'B+', 'B-'], ['A+', 'A-', 'B+', 'B-'])
      : findDriver(project, net, m, 'servo_drive', ['U', 'V', 'W'], ['U', 'V', 'W']);
    if (f && f.d.id === drv.id) return { m, r: isStep ? evalStepper(project, net, m) : evalServo(project, net, m) };
  }
  return null;
}

function evalMotor1(project: CircuitProject, net: Net, d: DeviceInstance): MotorEval {
  const volt = voltageBetween(
    project,
    net,
    net.of.get(pinKey({ deviceId: d.id, pinId: 'L' })),
    net.of.get(pinKey({ deviceId: d.id, pinId: 'N' })),
  );
  const rated = num(d.params.voltage, 220);
  if (!volt) return { run: false, dir: 1, mode: 'none', volts: 0 };
  if (volt.kind !== 'AC' || !near(volt.v, rated))
    return { run: false, dir: 1, mode: 'none', volts: volt.v, reason: `Điện áp cấp khoảng ${Math.round(volt.v)} V ${volt.kind}, động cơ định mức ${rated} V AC.` };
  return { run: true, dir: 1, mode: 'full', volts: volt.v };
}

function lampDrive(project: CircuitProject, net: Net, d: DeviceInstance): { st: 'ok' | 'none' | 'wrong'; v?: number } {
  const dv = dcOf(project, net).between(d.id, 'X1', 'X2');
  if (dv !== null && !/AC/i.test(String(d.params.voltage ?? '24'))) {
    const v = Math.abs(dv);
    if (v < 1) return { st: 'none' };
    return near(v, num(d.params.voltage, 24)) ? { st: 'ok', v } : { st: 'wrong', v };
  }
  const volt = voltageBetween(
    project,
    net,
    net.of.get(pinKey({ deviceId: d.id, pinId: 'X1' })),
    net.of.get(pinKey({ deviceId: d.id, pinId: 'X2' })),
  );
  if (!volt) return { st: 'none' };
  const rated = num(d.params.voltage, 24);
  return near(volt.v, rated) ? { st: 'ok', v: volt.v } : { st: 'wrong', v: volt.v };
}

/* ---------------------------- Bộ định thời ---------------------------- */

function timerTick(t: TimerState | undefined, mode: string, delay: number, powered: boolean, dt: number): TimerState {
  const cur = t ?? { powered: false, elapsed: 0, out: false };
  if (mode === 'PULSE') return pulseTick(t, delay, powered, dt);
  if (mode === 'OFF-delay') {
    if (powered) return { powered: true, elapsed: 0, out: true };
    if (!cur.out) return { powered: false, elapsed: 0, out: false };
    const elapsed = cur.elapsed + dt;
    return { powered: false, elapsed, out: elapsed < delay };
  }
  if (!powered) return { powered: false, elapsed: 0, out: false };
  const elapsed = cur.powered ? cur.elapsed + dt : 0;
  return { powered: true, elapsed, out: elapsed >= delay };
}
/** Bộ định thời xung TP: cạnh lên của ngõ kích tạo xung rộng đúng `delay` giây, không bị cắt khi ngõ kích nhả. */
function pulseTick(t: TimerState | undefined, delay: number, powered: boolean, dt: number): TimerState {
  const cur = t ?? { powered: false, elapsed: 0, out: false };
  if (cur.out) {
    const elapsed = cur.elapsed + dt;
    return { powered, elapsed, out: elapsed < delay };
  }
  if (powered && !cur.powered && delay > 0) return { powered: true, elapsed: 0, out: true };
  return { powered, elapsed: cur.out ? cur.elapsed : 0, out: false };
}

/** Timer đôi (timer_twin): cấu hình T1, T2 và pha hiện tại theo thời gian đã có điện cuộn. */
function twinPhase(d: DeviceInstance, elapsed: number): { out: boolean; done: boolean; left: number; cycle: number } {
  const t1 = Math.max(0.05, num(d.params.t1, 1));
  const t2 = Math.max(0.05, num(d.params.t2, 1));
  const n = Math.max(0, Math.round(num(d.params.cycles, 0)));
  const onFirst = !String(d.params.start ?? '').startsWith('Nghỉ');
  const cyc = t1 + t2;
  if (n > 0 && elapsed >= n * cyc) return { out: false, done: true, left: 0, cycle: n };
  const ph = elapsed % cyc;
  const out = onFirst ? ph < t1 : ph >= t2;
  const left = onFirst ? (out ? t1 - ph : cyc - ph) : out ? cyc - ph : t2 - ph;
  return { out, done: false, left, cycle: Math.floor(elapsed / cyc) + 1 };
}
function twinTick(d: DeviceInstance, t: TimerState | undefined, powered: boolean, dt: number): TimerState {
  if (!powered) return { powered: false, elapsed: 0, out: false };
  const elapsed = t?.powered ? t.elapsed + dt : 0;
  return { powered: true, elapsed, out: twinPhase(d, elapsed).out };
}
/** Một bước của bộ định thời kiểu bất kỳ (timer thường hoặc timer đôi). */
const timerStep = (d: DeviceInstance, t: TimerState | undefined, powered: boolean, dt: number): TimerState =>
  d.type === 'timer_twin' ? twinTick(d, t, powered, dt) : timerTick(t, String(d.params.mode), timerDelay(d), powered, dt);

/** Ngắn mạch: một thành phần chứa hai đầu nguồn khác loại (pha-pha, pha-trung tính/đất, +/-). */
function findShorts(project: CircuitProject, net: Net): { comps: Set<number>; texts: string[] } {
  const comps = new Set<number>();
  const texts: string[] = [];
  for (const [comp, list] of net.terms) {
    const infos = termInfo(project, net, comp);
    const hot = infos.filter((t) => !isGround(t.cls));
    const grd = infos.filter((t) => isGround(t.cls) && t.cls !== 'DC-');
    const dcg = infos.filter((t) => t.cls === 'DC-');
    const bad =
      new Set(hot.map((t) => `${t.src.id}${t.cls}`)).size > 1 ||
      (hot.length > 0 && grd.length > 0 && hot[0].src.id === grd[0].src.id) ||
      (hot.some((t) => t.cls === 'DC+') && dcg.length > 0);
    if (bad && list.length > 1) {
      comps.add(comp);
      const kinds = new Set(infos.map((t) => t.cls));
      const what = hot.some((t) => t.cls === 'DC+') && dcg.length > 0
        ? 'cực + và cực − một chiều'
        : new Set(hot.map((t) => `${t.src.id}${t.cls}`)).size > 1 ? 'hai pha với nhau (pha-pha)'
        : kinds.has('N') ? 'pha với trung tính (pha-N)' : 'pha với dây PE (pha-đất)';
      texts.push(
        `NGẮN MẠCH ${what}: ${infos.map((t) => `${t.src.tag}.${t.pin}`).join(' – ')} đang nối trực tiếp với nhau, không qua tải. ` +
          'Nguyên nhân: có dây (hoặc tiếp điểm đang đóng) nối thẳng hai điểm có điện áp khác nhau; ngoài đời dòng ngắn mạch rất lớn và áp tô mát phải cắt. ' +
          'Cách sửa: xoá dây nối thẳng đó, đặt tải (cuộn dây, đèn, động cơ) vào giữa hai điểm; với mạch sao-tam giác hoặc đảo chiều, kiểm tra hai contactor không được đóng cùng lúc (khoá chéo).',
      );
    }
  }
  return { comps, texts };
}

/* ---------------------------- Khí nén ---------------------------- */

/** Cổng xả ra khí quyển: nếu một đường khí chứa cổng này thì áp suất về 0. */
const AIR_VENTS: Record<string, string[]> = {
  valve32: ['3'], valve52: ['3', '5'], valve53: ['3', '5'], quickexhaust: ['3'], silencer: ['IN'],
};
/** Cuộn điện từ của van: [chân cuộn, tham số điện áp, khoá trạng thái]. */
const VALVE_COILS: Record<string, [string, string, string, string][]> = {
  valve32: [['A1', 'A2', 'coil', '']],
  valve52: [['A1', 'A2', 'coil', '']],
  valve53: [['A1', 'A2', 'coil', ''], ['B1', 'B2', 'coil', '#B']],
  solenoid: [['A1', 'A2', 'voltage', '']],
};
export const isCylinder = (t: string) => t === 'cyl_single' || t === 'cyl_double' || t === 'cyl_rodless';

function solenoidOn(project: CircuitProject, net: Net, d: DeviceInstance, a: string, b: string, key: string): boolean {
  const v = voltageBetween(project, net, net.of.get(pinKey({ deviceId: d.id, pinId: a })), net.of.get(pinKey({ deviceId: d.id, pinId: b })));
  if (!v) return false;
  const rated = parseCoil(d.params[key]);
  return rated.kind === v.kind && near(v.v, rated.v);
}

/** Máy nén có điện: đủ 3 pha 380 V vào U-V-W. */
function compressorOn(project: CircuitProject, net: Net, d: DeviceInstance): boolean {
  const t = ['U', 'V', 'W'].map((p) => {
    const i = termInfo(project, net, net.of.get(pinKey({ deviceId: d.id, pinId: p })));
    return i.length === 1 ? i[0] : null;
  });
  if (!t.every((x) => x)) return false;
  if (new Set(t.map((x) => x!.cls)).size !== 3 || new Set(t.map((x) => x!.src.id)).size !== 1) return false;
  return t[0]!.src.type === 'source_ac3' && near(num(t[0]!.src.params.voltage, 380), 380);
}

/** Đường khí có áp: nối thông với cổng OUT của máy nén đang chạy và không thông ra cổng xả. */
function airPressure(project: CircuitProject, net: Net): (pin: { deviceId: string; pinId: string }) => boolean {
  const supply = new Set<number>();
  const vent = new Set<number>();
  for (const id of project.order) {
    const d = project.devices[id];
    if (d.type === 'compressor' && compressorOn(project, net, d)) {
      const c = net.of.get(pinKey({ deviceId: id, pinId: 'OUT' }));
      if (c !== undefined) supply.add(c);
    }
    for (const p of AIR_VENTS[d.type] ?? []) {
      const c = net.of.get(pinKey({ deviceId: id, pinId: p }));
      if (c !== undefined) vent.add(c);
    }
  }
  return (pin) => {
    const c = net.of.get(pinKey(pin));
    return c !== undefined && supply.has(c) && !vent.has(c);
  };
}
function airVented(net: Net, pin: { deviceId: string; pinId: string }, project: CircuitProject): boolean {
  const c = net.of.get(pinKey(pin));
  if (c === undefined) return false;
  return project.order.some((id) =>
    (AIR_VENTS[project.devices[id].type] ?? []).some((p) => net.of.get(pinKey({ deviceId: id, pinId: p })) === c),
  );
}

/** Vị trí xi lanh mong muốn; undefined = giữ nguyên. */
function cylinderTarget(project: CircuitProject, net: Net, d: DeviceInstance): boolean | undefined {
  const press = airPressure(project, net);
  const A = { deviceId: d.id, pinId: 'A' };
  const B = { deviceId: d.id, pinId: 'B' };
  if (d.type === 'cyl_single') {
    if (press(A)) return true;
    if (airVented(net, A, project)) return false;
    return undefined;
  }
  if (press(A) && airVented(net, B, project)) return true;
  if (press(B) && airVented(net, A, project)) return false;
  return undefined;
}

/** Cảm biến từ xi lanh: đóng khi xi lanh gắn (theo ký hiệu) đang ở đúng vị trí. */
function sensorTarget(project: CircuitProject, sim: SimState, d: DeviceInstance): boolean {
  const tag = String(d.params.cylinder ?? '').trim().toLowerCase();
  if (!tag) return false;
  const cyl = project.order.map((i) => project.devices[i]).find((x) => isCylinder(x.type) && x.tag.toLowerCase() === tag);
  if (!cyl) return false;
  const extended = !!sim.cyl[cyl.id];
  return d.params.position === 'Thu hết hành trình' ? !extended : extended;
}

/* ---------------------------- PLC ---------------------------- */

/** Số ngõ vào / ngõ ra thật của một PLC (đếm theo chân I0.., Q0.. của mã hàng). */
export function plcIO(d: DeviceInstance): { nIn: number; nOut: number } {
  const pins = getDef(d.type).pins;
  return { nIn: pins.filter((p) => /^I\d+$/.test(p.id)).length, nOut: pins.filter((p) => /^Q\d+$/.test(p.id)).length };
}

const ceil8 = (n: number) => Math.ceil(n / 8) * 8;

/** PLC chủ của một mô-đun mở rộng: theo thông số "host" (ký hiệu PLC); để trống thì lấy PLC đầu tiên trong dự án. */
function hostOf(project: CircuitProject, x: DeviceInstance): DeviceInstance | undefined {
  const tag = String(x.params.host ?? '').trim().toLowerCase();
  const plcs = project.order.map((i) => project.devices[i]).filter((d) => kindOf(d.type) === 'plc');
  return tag ? plcs.find((d) => d.tag.toLowerCase() === tag) : plcs[0];
}

export interface PlcExpansion { dev: DeviceInstance; baseIn: number; baseOut: number; nIn: number; nOut: number }

/**
 * Các mô-đun mở rộng gắn vào một PLC. Địa chỉ nối tiếp sau ngõ của CPU, mỗi khối làm tròn lên bội số 8
 * (như cách đánh số của FX/S7: CPU 14 vào thì mô-đun đầu bắt đầu ở ngõ vào thứ 16).
 */
export function plcExpansions(project: CircuitProject, host: DeviceInstance): PlcExpansion[] {
  const { nIn, nOut } = plcIO(host);
  let bi = ceil8(nIn);
  let bo = ceil8(nOut);
  const list: PlcExpansion[] = [];
  for (const id of project.order) {
    const dev = project.devices[id];
    if (kindOf(dev.type) !== 'plcx' || hostOf(project, dev)?.id !== host.id) continue;
    const io = plcIO(dev);
    list.push({ dev, baseIn: bi, baseOut: bo, ...io });
    bi += ceil8(io.nIn);
    bo += ceil8(io.nOut);
  }
  return list;
}

/** Tổng số ngõ vào / ra mà chương trình của PLC nhìn thấy (CPU + mô-đun mở rộng). */
export function plcSpan(project: CircuitProject, host: DeviceInstance): { totalIn: number; totalOut: number } {
  const io = plcIO(host);
  const ex = plcExpansions(project, host);
  return {
    totalIn: ex.filter((e) => e.nIn).length ? Math.max(io.nIn, ...ex.filter((e) => e.nIn).map((e) => e.baseIn + e.nIn)) : io.nIn,
    totalOut: ex.filter((e) => e.nOut).length ? Math.max(io.nOut, ...ex.filter((e) => e.nOut).map((e) => e.baseOut + e.nOut)) : io.nOut,
  };
}

/** PLC có điện cấp không (L-N đúng loại và điện áp theo "Nguồn cấp"). */
function plcPowered(project: CircuitProject, net: Net, d: DeviceInstance): boolean {
  const v = voltageBetween(
    project,
    net,
    net.of.get(pinKey({ deviceId: d.id, pinId: 'L' })),
    net.of.get(pinKey({ deviceId: d.id, pinId: 'N' })),
  );
  if (!v) return false;
  const dc = String(d.params.supply).includes('DC');
  return dc ? v.kind === 'DC' && near(v.v, 24) : v.kind === 'AC' && near(v.v, 220);
}

/** Đọc các ngõ vào của một thiết bị (CPU hoặc mô-đun) vào mảng `on` từ vị trí `base`. */
function readInputs(project: CircuitProject, net: Net, dev: DeviceInstance, nIn: number, base: number, on: boolean[], bad: string[], tag: string, st: { common?: 'sink' | 'source' }): void {
  const ic = net.of.get(pinKey({ deviceId: dev.id, pinId: 'IC' }));
  // Mã hàng có ngõ vào chỉ một chiều (DC) hoặc chỉ xoay chiều (AC); PLC cũ (không có thông số) nhận cả hai.
  const want = String(dev.params.inkind ?? '');
  for (let n = 0; n < nIn; n++) {
    const v = voltageBetween(project, net, net.of.get(pinKey({ deviceId: dev.id, pinId: `I${n}` })), ic);
    const kindOk = !v || !want || v.kind === want;
    const ok = !!v && kindOk && (v.kind === 'AC' ? v.v >= 100 && v.v <= 265 : v.v >= 12 && v.v <= 30);
    on[base + n] = ok;
    if (ok && v!.kind === 'DC') st.common ??= v!.pb === 'DC+' ? 'sink' : 'source';
    if (v && !ok) bad.push(`${tag}.I${n} (${Math.round(v.v)} V ${v.kind}${kindOk ? '' : `, ngõ vào của mã này chỉ nhận ${want}`})`);
  }
}

/** Ngõ vào số: có điện áp giữa Ix và IC (xoay chiều 100-265 V hoặc một chiều 12-30 V), gồm cả mô-đun mở rộng. */
function plcInputs(project: CircuitProject, net: Net, d: DeviceInstance): { on: boolean[]; bad: string[]; common?: 'sink' | 'source' } {
  const { totalIn } = plcSpan(project, d);
  const on: boolean[] = Array.from({ length: totalIn }, () => false);
  const bad: string[] = [];
  const st: { common?: 'sink' | 'source' } = {};
  readInputs(project, net, d, plcIO(d).nIn, 0, on, bad, d.tag, st);
  for (const e of plcExpansions(project, d)) readInputs(project, net, e.dev, e.nIn, e.baseIn, on, bad, e.dev.tag, st);
  return { on, bad, common: st.common };
}

/** Một chu kỳ quét; trả về trạng thái mới nếu có gì đổi, ngược lại null. */
/** Tần số xung (Hz) đang cấp vào ngõ vào In của PLC: thiết bị phát xung đang bật có OUT cùng mạng với chân In. */
function plcHz(project: CircuitProject, net: Net, sim: SimState, d: DeviceInstance, n: number): number {
  const pin = net.of.get(pinKey({ deviceId: d.id, pinId: `I${n}` }));
  if (pin === undefined) return 0;
  let hz = 0;
  for (const id of project.order) {
    const g = project.devices[id];
    if (g.type !== 'pulse_gen' || !sim.inputs[id]) continue;
    if (net.of.get(pinKey({ deviceId: id, pinId: 'OUT' })) === pin) hz = Math.max(hz, num(g.params.freq, 1000));
  }
  // Encoder của băng tải phân loại: tần số = tốc độ băng / chu vi tang × số xung mỗi vòng; âm khi băng chạy nghịch.
  for (const id of project.order) {
    const g = project.devices[id];
    if (!isSortBelt(g.type)) continue;
    if (net.of.get(pinKey({ deviceId: id, pinId: 'EA' })) !== pin) continue;
    const b = sim.belt?.[id];
    if (!b || Math.abs(b.v) < 1e-4) continue;
    const dia = Math.max(0.02, num(g.params.drum, 0.1));
    hz = (b.v / (Math.PI * dia)) * beltCfg(g).ppr;
  }
  return hz;
}

export const ANALOG_FULL = 4095;

/** Ngõ vào analog 0-10 V của các mô-đun AI gắn vào PLC: giá trị số 0-4095 (12 bit) và điện áp thật. */
export function plcAnalogs(project: CircuitProject, net: Net, host: DeviceInstance): { raw: number; volts: number; over: boolean }[] {
  const out: { raw: number; volts: number; over: boolean }[] = [];
  const dc = dcOf(project, net);
  for (const e of plcExpansions(project, host)) {
    if (e.dev.type !== 'plcx_ai4') continue;
    for (let n = 0; n < 4; n++) {
      const v = dc.between(e.dev.id, `AI${n}`, 'AIC');
      const volts = v === null ? 0 : v;
      out.push({ volts, raw: Math.max(0, Math.min(ANALOG_FULL, Math.round((volts / 10) * ANALOG_FULL))), over: volts > 10.5 || volts < -0.5 });
    }
  }
  return out;
}

/** Bộ đếm tốc độ cao: số đếm tăng theo tần số xung × thời gian của bước mô phỏng (không đếm từng xung). */
function hscTick(project: CircuitProject, sim: SimState, dt: number): SimState {
  let plc = sim.plc;
  for (const id of project.order) {
    const d = project.devices[id];
    const v = plc[id];
    if (kindOf(d.type) !== 'plc' || !v?.RUN) continue;
    let nv = v;
    for (const st of compile(plcProgramText(d, String(d.params.program ?? ''))).stmts) {
      if (st.counter?.type !== 'HSC') continue;
      const a = st.counter.args[0];
      if (a.k !== 'var') continue;
      const hz = Number(nv[`${a.name}#hz`]) || 0;
      if (hz === 0 || nv[`${st.target}#r`]) continue;
      const f = Math.max(0, (Number(nv[`${st.target}#f`]) || 0) + hz * dt);
      const cv = Math.min(2147483647, Math.floor(f));
      nv = { ...nv, [`${st.target}#f`]: f, [`${st.target}#cv`]: cv, [st.target]: cv >= st.counter.preset };
    }
    if (nv !== v) plc = { ...plc, [id]: nv };
  }
  return plc === sim.plc ? sim : { ...sim, plc };
}

const rs485 = (e: PlcExpansion) => e.dev.type === 'plcx_485';
export const mbRole = (dev: DeviceInstance): 'Master' | 'Slave' => (String(dev.params.role ?? 'Master') === 'Slave' ? 'Slave' : 'Master');
const mbBaud = (dev: DeviceInstance) => String(dev.params.baud ?? '9600');

/**
 * Modbus RTU giữa các PLC qua mô-đun RS485: PLC chủ (Master) ghi/đọc thanh ghi D0-D31 của PLC tớ (Slave) theo địa chỉ tớ.
 * Điều kiện: A nối A, B nối B (đảo cực thì không thông), cùng tốc độ baud, địa chỉ tớ khớp, PLC tớ có điện và ở RUN.
 * Đơn giản hoá: mỗi lần quét trao đổi xong ngay (không tính thời gian khung theo baud, không CRC, không timeout/thử lại).
 */
function modbusExchange(project: CircuitProject, net: Net, sim: SimState, host: DeviceInstance, prog: ReturnType<typeof compile>, vars: Record<string, boolean | number>): Record<string, Record<string, boolean | number>> {
  const writeKeys = Object.keys(vars).filter((k) => k.startsWith('MB#w:'));
  for (const k of Object.keys(vars)) if (k.startsWith('MB#r:') || k === 'MBOK') delete vars[k];
  if (writeKeys.length === 0 && prog.reads.length === 0) return {};
  const master = plcExpansions(project, host).find((e) => rs485(e) && mbRole(e.dev) === 'Master')?.dev;
  const patches: Record<string, Record<string, boolean | number>> = {};
  let ok = !!master;
  const pinOf = (dev: DeviceInstance, pin: string) => net.of.get(pinKey({ deviceId: dev.id, pinId: pin }));
  const slaveOf = (addr: number): DeviceInstance | undefined => {
    if (!master) return undefined;
    const a = pinOf(master, 'A');
    const b = pinOf(master, 'B');
    if (a === undefined || b === undefined) return undefined;
    for (const id of project.order) {
      const s = project.devices[id];
      if (kindOf(s.type) !== 'plc' || s.id === host.id || !sim.plc[s.id]?.RUN) continue;
      const m = plcExpansions(project, s).find((e) => rs485(e) && mbRole(e.dev) === 'Slave' && num(e.dev.params.addr, 1) === addr && mbBaud(e.dev) === mbBaud(master));
      if (m && pinOf(m.dev, 'A') === a && pinOf(m.dev, 'B') === b) return s;
    }
    return undefined;
  };
  const cur = (id: string) => patches[id] ?? sim.plc[id] ?? {};
  for (const k of writeKeys) {
    const [, sl, rg] = k.split(':');
    const val = Number(vars[k]) - 32769;
    delete vars[k];
    const s = slaveOf(Number(sl));
    if (!s) {
      ok = false;
      continue;
    }
    const nv = { ...cur(s.id) };
    if (val === 0) delete nv[`D${rg}`];
    else nv[`D${rg}`] = val;
    patches[s.id] = nv;
  }
  for (const r of prog.reads) {
    const s = slaveOf(r.slave);
    if (!s) {
      ok = false;
      continue;
    }
    const v = Number(cur(s.id)[`D${r.reg}`]) || 0;
    if (v !== 0) vars[`MB#r:${r.slave}:${r.reg}`] = v;
  }
  if (ok) vars.MBOK = true;
  return patches;
}

/** Thời gian quét ước tính (ms) theo số lệnh. */
function plcScanMs(prog: { stmts: unknown[] }): number {
  return Math.round((0.3 + prog.stmts.length * 0.02) * 100) / 100;
}
/** Watchdog: lỗi khi thời gian quét ước tính vượt giá trị đặt (0 = tắt). */
function plcWdtFault(d: DeviceInstance, prog: { stmts: unknown[] }): boolean {
  const w = num(d.params.wdt, 0);
  return w > 0 && plcScanMs(prog) > w;
}
const RETAIN_KEY = /^(D\d+|C\d+(#.*)?|M(1[6-9]|2\d|3[01]))$/;

function plcStep(project: CircuitProject, net: Net, d: DeviceInstance, sim: SimState): SimState | null {
  const id = d.id;
  const prevVars = sim.plc[id] ?? {};
  const prefix = `${id}:`;
  const prog0 = compile(plcProgramText(d, String(d.params.program ?? '')));
  if (!plcPowered(project, net, d) || sim.inputs[`${id}#stop`] || plcWdtFault(d, prog0)) {
    const retain = String(d.params.retain ?? '').startsWith('Có');
    let heatR = sim.heat;
    if (retain && Object.keys(prevVars).length > 0) {
      heatR = { ...sim.heat };
      for (const k of Object.keys(heatR)) if (k.startsWith(`${id}#r:`)) delete heatR[k];
      for (const [k, x] of Object.entries(prevVars)) if (RETAIN_KEY.test(k) && x) heatR[`${id}#r:${k}`] = Number(x);
    }
    const hasTimers = Object.keys(sim.timers).some((k) => k.startsWith(prefix));
    const hasMirror = plcExpansions(project, d).some((e) => sim.plc[e.dev.id]);
    if (Object.keys(prevVars).length === 0 && !hasTimers && !hasMirror) return null;
    if (heatR !== sim.heat) sim = { ...sim, heat: heatR };
    const timers = Object.fromEntries(Object.entries(sim.timers).filter(([k]) => !k.startsWith(prefix)));
    const plc = { ...sim.plc };
    delete plc[id];
    for (const e of plcExpansions(project, d)) delete plc[e.dev.id];
    return { ...sim, plc, timers };
  }
  const prog = compile(plcProgramText(d, String(d.params.program ?? '')));
  const raw = plcInputs(project, net, d).on;
  const fil = num(d.params.filter, 0) / 1000;
  let on = raw;
  let heat = sim.heat;
  if (fil > 0) {
    // Bộ lọc ngõ vào: trạng thái chỉ đổi khi tín hiệu giữ ổn định đủ thời gian lọc (xung ngắn hơn, tiếp điểm nảy bị bỏ qua).
    heat = { ...sim.heat };
    on = raw.map((v, n) => {
      const kf = `${id}#f${n}`;
      const kt = `${id}#t${n}`;
      if (heat[kf] === undefined) heat[kf] = v ? 1 : 0;
      if ((v ? 1 : 0) === heat[kf]) delete heat[kt];
      else {
        if (heat[kt] === undefined) heat[kt] = sim.time;
        if (sim.time - heat[kt] >= fil - 1e-9) {
          heat[kf] = v ? 1 : 0;
          delete heat[kt];
        }
      }
      return heat[kf] === 1;
    });
  }
  // Ép ngõ vào: giá trị ép thay cho tín hiệu thật (sau bộ lọc), chương trình chỉ thấy giá trị ép.
  on = on.map((x, n) => (sim.inputs[`${id}#fI${n}`] ? !!sim.inputs[`${id}#vI${n}`] : x));
  // Giá trị đưa vào chương trình: tần số xung từng ngõ vào (cho HSC) và ngõ vào analog AI0..
  const vars0: Record<string, boolean | number> = {};
  for (const [k, x] of Object.entries(prevVars)) if (!k.endsWith('#hz') && !/^AI\d$/.test(k)) vars0[k] = x;
  if (Object.keys(prevVars).length === 0 && String(d.params.retain ?? '').startsWith('Có')) {
    // Vừa có điện/chuyển RUN: nạp lại vùng nhớ giữ (D, bộ đếm, M16-M31).
    for (const [k, x] of Object.entries(sim.heat)) if (k.startsWith(`${id}#r:`)) { const nm = k.slice(id.length + 3); vars0[nm] = /^D\d+$/.test(nm) || nm.endsWith('#cv') ? x : x !== 0; }
  }
  on.forEach((x, n) => {
    const hz = n < plcIO(d).nIn && x ? plcHz(project, net, sim, d, n) : 0;
    if (hz !== 0) vars0[`I${n}#hz`] = hz;
  });
  plcAnalogs(project, net, d).slice(0, 8).forEach((a, k) => { if (a.raw > 0) vars0[`AI${k}`] = a.raw; });
  const r = scan(
    prog,
    id,
    on,
    vars0,
    sim.timers,
    (cur, mode, delay, powered) => timerTick(cur, mode, delay, powered, 0),
  );
  // Bộ định thời cũ không còn trong chương trình thì bỏ đi.
  const keep = new Set(prog.stmts.filter((s) => s.timer).map((s) => timerKey(id, s.target)));
  for (const k of Object.keys(r.timers)) if (k.startsWith(prefix) && !keep.has(k)) delete r.timers[k];
  // Trao đổi Modbus với PLC tớ (nếu chương trình có MBR/MBW).
  const patches = modbusExchange(project, net, sim, d, prog, r.vars);
  // Bản sao ngõ ra cho từng mô-đun mở rộng (đã tính ép ngõ ra).
  const mirrors: Record<string, Record<string, boolean | number>> = {};
  for (const e of plcExpansions(project, d)) {
    const m: Record<string, boolean | number> = { RUN: true };
    for (let n = 0; n < e.nOut; n++) {
      const idx = e.baseOut + n;
      if (sim.inputs[`${id}#fQ${idx}`] ? !!sim.inputs[`${id}#vQ${idx}`] : r.vars[`Q${idx}`]) m[`Q${n}`] = true;
    }
    mirrors[e.dev.id] = m;
  }
  const sameMirror = Object.entries(mirrors).every(([k, m]) => JSON.stringify(m) === JSON.stringify(sim.plc[k])) && Object.entries(patches).every(([k, m]) => JSON.stringify(m) === JSON.stringify(sim.plc[k]));
  const sameVars = JSON.stringify(r.vars) === JSON.stringify(prevVars);
  const sameTimers = JSON.stringify(r.timers) === JSON.stringify(sim.timers);
  const sameHeat = heat === sim.heat || JSON.stringify(heat) === JSON.stringify(sim.heat);
  if (sameVars && sameTimers && sameHeat && sameMirror) return null;
  return { ...sim, plc: { ...sim.plc, [id]: r.vars, ...mirrors, ...patches }, timers: r.timers, heat };
}

/** Dữ liệu cho bảng giám sát PLC (đọc từ chương trình đã biên dịch và trạng thái mô phỏng). */
function buildPlcView(
  id: string,
  prog: ReturnType<typeof compile>,
  sim: SimState,
  v: Record<string, boolean | number>,
  mode: PlcView['mode'],
  on: boolean[],
  outOn: (n: number) => boolean,
  fI: (n: number) => boolean,
  fQ: (n: number) => boolean,
  nOut: number,
  common?: 'sink' | 'source',
  analog: { raw: number; volts: number; over: boolean }[] = [],
  usesMb = false,
): PlcView {
  const seen = new Set<string>();
  const mems: PlcView['mems'] = [];
  const timers: PlcView['timers'] = [];
  const counters: PlcView['counters'] = [];
  const regs: PlcView['regs'] = [];
  for (const st of prog.stmts) {
    if (seen.has(st.target)) continue;
    seen.add(st.target);
    if (st.timer) {
      const t = sim.timers[timerKey(id, st.target)];
      timers.push({ name: st.target, mode: st.timer.mode, pt: st.timer.delay, et: mode === 'RUN' ? Math.round((t?.elapsed ?? 0) * 100) / 100 : 0, q: mode === 'RUN' && (!!t?.out || !!v[st.target]) });
    } else if (st.counter) {
      counters.push({ name: st.target, type: st.counter.type, pv: st.counter.preset, cv: mode === 'RUN' ? Number(v[`${st.target}#cv`] ?? 0) : 0, q: mode === 'RUN' && !!v[st.target] });
    } else if (/^D/.test(st.target)) regs.push({ name: st.target, v: mode === 'RUN' ? Number(v[st.target] ?? 0) : 0 });
    else if (/^M/.test(st.target)) mems.push({ name: st.target, on: mode === 'RUN' && !!v[st.target] });
  }
  const instr = prog.stmts.length;
  const bools: Record<string, boolean> = {};
  const nums: Record<string, number> = {};
  if (mode === 'RUN') {
    for (const [k, x] of Object.entries(v)) {
      if (typeof x === 'boolean') bools[k] = x;
      else if (/^(D|AI)/.test(k)) nums[k] = x;
      else if (/^C\d#cv$/.test(k)) nums[`${k.slice(0, 2)}.CV`] = x;
    }
    for (const st of prog.stmts) if (st.timer) {
      const t = sim.timers[timerKey(id, st.target)];
      bools[st.target] = !!t?.out || !!v[st.target];
      nums[`${st.target}.ET`] = Math.round((t?.elapsed ?? 0) * 100) / 100;
    }
    on.forEach((x, n) => { bools[`I${n}`] = x; });
    for (let n = 0; n < nOut; n++) bools[`Q${n}`] = outOn(n);
  }
  return {
    bools, nums, analog,
    modbus: usesMb ? { ok: mode === 'RUN' && !!v.MBOK } : undefined,
    mode,
    inputs: on.map((x, n) => ({ on: mode === 'RUN' && x, forced: fI(n) })),
    outputs: Array.from({ length: nOut }, (_, n) => ({ on: mode === 'RUN' && outOn(n), forced: fQ(n) })),
    common,
    mems, timers, counters, regs,
    scanMs: Math.round((0.3 + instr * 0.02) * 100) / 100,
  };
}

/* ---------------------------- Tính trạng thái ổn định ---------------------------- */

/**
 * Cập nhật các cuộn dây theo từng bước một (mỗi vòng chỉ đổi MỘT phần tử, theo thứ tự thiết bị)
 * nên mạch tự giữ / khoá liên động ổn định thay vì dao động giả. Nếu sau MAX_SETTLE vòng vẫn đổi
 * thì mạch được báo là dao động.
 */
export function settle(project: CircuitProject, sim0: SimState, dt = 0): SimState {
  let sim = sim0;
  sim = motionStep(project, sim, dt);
  sim = beltStep(project, sim, dt);
  sim = vfdRamp(project, sim, dt);
  // Thời gian trôi qua cho bộ định thời đang chạy (dựa trên trạng thái cấp điện trước đó).
  if (dt > 0) {
    const timers = { ...sim.timers };
    for (const id of project.order) {
      const d = project.devices[id];
      if (d.type === 'softstart') {
        const t = timers[id];
        if (t) timers[id] = timerTick(t, 'ON-delay', num(d.params.rampUp, 10), !!t.powered, dt);
        continue;
      }
      if (kindOf(d.type) !== 'timer') continue;
      const t = timers[id];
      timers[id] = timerStep(d, t, !!t?.powered, dt);
    }
    for (const id of project.order) {
      const d = project.devices[id];
      if (kindOf(d.type) !== 'plc') continue;
      for (const st of compile(plcProgramText(d, String(d.params.program ?? ''))).stmts) {
        if (!st.timer) continue;
        const k = timerKey(id, st.target);
        const t = timers[k];
        if (t) timers[k] = timerTick(t, st.timer.mode, st.timer.delay, !!t.powered, dt);
      }
    }
    sim = { ...sim, time: sim.time + dt, timers };
    sim = hscTick(project, sim, dt);
    for (const id of project.order) {
      const d = project.devices[id];
      const k = `${id}#dn`;
      if (d.type !== 'softstart' || sim.heat[k] === undefined) continue;
      const heat = { ...sim.heat, [k]: sim.heat[k] + dt };
      if (heat[k] >= Math.max(0.1, num(d.params.rampDown, 5))) {
        delete heat[k];
        delete heat[`${id}#v`];
      }
      sim = { ...sim, heat };
    }
    sim = heatUp(project, sim, dt);
    sim = pidStep(project, sim, dt);
    sim = autoReset(project, sim, dt);
  }
  sim = wearOut(project, sim);
  sim = { ...sim, oscillating: false, faults: [] };
  sim = settleLoop(project, sim);
  // Bảo vệ tự nhảy theo dòng đã tính; sau mỗi lần nhảy mạch được tính lại (tối đa 8 lần).
  for (let k = 0; k < 8; k++) {
    const an = analyse(project, sim, buildNet(project, sim));
    sim = trackStarts(sim, an);
    const r = protect(project, sim, k === 0 ? dt : 0, an);
    sim = r.sim;
    if (!r.changed) break;
    sim = settleLoop(project, sim);
  }
  return motionStep(project, vfdRamp(project, sim, 0), 0);
}

/** Ổn định các cuộn dây / bộ định thời theo trạng thái tiếp điểm (chưa xét bảo vệ). */
function settleLoop(project: CircuitProject, sim0: SimState): SimState {
  let sim = sim0;
  const faults = new Set<string>(sim.faults);
  for (let i = 0; i < MAX_SETTLE; i++) {
    const net = buildNet(project, sim);
    for (const t of findShorts(project, net).texts) faults.add(t);
    if (faults.size) sim = { ...sim, faults: [...faults] };
    let changed = false;
    for (const id of project.order) {
      const d = project.devices[id];
      if (kindOf(d.type) === 'contactor' || kindOf(d.type) === 'relay') {
        const want = coilDrive(project, net, d).st === 'ok' && !isArmatureJam(d);
        if (want !== !!sim.coils[id]) {
          let heat = sim.heat;
          let trips = sim.trips;
          if (want) heat = { ...heat, [`${id}#ops`]: (heat[`${id}#ops`] ?? 0) + 1 };
          else if (!isFailed(sim, id) && opsTotal(d, heat[`${id}#ops`]) >= lifeOf(d, kindOf(d.type) === 'contactor' ? 1000000 : 100000)) {
            // Hết tuổi thọ điện: lần nhả tiếp theo tiếp điểm bị hàn dính.
            trips = { ...trips, [id]: `HỎNG: tiếp điểm bị hàn dính (hết tuổi thọ điện ${lifeOf(d, 0)} lần đóng cắt)` };
          }
          sim = { ...sim, coils: { ...sim.coils, [id]: want }, heat, trips };
          changed = true;
          break;
        }
      } else if (d.type === 'relay_level') {
        const want = levelWant(project, net, sim, d);
        if (want !== !!sim.coils[id]) {
          sim = { ...sim, coils: { ...sim.coils, [id]: want } };
          changed = true;
          break;
        }
      } else if (d.type === 'protection') {
        const want = phaseOk(project, net, d);
        if (want !== !!sim.coils[id]) {
          sim = { ...sim, coils: { ...sim.coils, [id]: want } };
          changed = true;
          break;
        }
      } else if (VALVE_COILS[d.type]) {
        let moved = false;
        for (const [a, b, key, suffix] of VALVE_COILS[d.type]) {
          const k = id + suffix;
          const want = solenoidOn(project, net, d, a, b, key);
          if (want !== !!sim.coils[k]) {
            sim = { ...sim, coils: { ...sim.coils, [k]: want } };
            moved = true;
            break;
          }
        }
        if (moved) {
          changed = true;
          break;
        }
      } else if (isCylinder(d.type)) {
        const want = cylinderTarget(project, net, d);
        if (want !== undefined && want !== !!sim.cyl[id]) {
          sim = { ...sim, cyl: { ...sim.cyl, [id]: want } };
          changed = true;
          break;
        }
      } else if (DETECTORS.includes(d.type)) {
        const k = detectorKind(d);
        const want = !k.analog && detectorPowered(project, net, d) && !!sim.inputs[id] !== k.nc;
        if (want !== !!sim.coils[id]) {
          sim = { ...sim, coils: { ...sim.coils, [id]: want } };
          changed = true;
          break;
        }
      } else if (d.type === 'cylsensor') {
        const want = sensorTarget(project, sim, d);
        if (want !== !!sim.coils[id]) {
          sim = { ...sim, coils: { ...sim.coils, [id]: want } };
          changed = true;
          break;
        }
      } else if (d.type === 'vfd') {
        const vs = vfdState(project, net, d, sim);
        const r1 = vfdCfg(d).ro1;
        const od = net.derived.get(id);
        const want =
          r1 === 'run' ? !!od
          : r1 === 'fault' ? vs.fault
          : r1 === 'fwd' ? !!od && od.dir === 1
          : r1 === 'rev' ? !!od && od.dir === -1
          : r1 === 'jog' ? !!od && vs.jog
          : r1 === 'ready' ? vs.inV !== null && !vs.fault
          : false;
        if (want !== !!sim.coils[id]) {
          sim = { ...sim, coils: { ...sim.coils, [id]: want } };
          changed = true;
          break;
        }
      } else if (d.type === 'softstart') {
        const st = softState(project, net, d, sim);
        const want = st.inV !== null && st.run;
        const cur = sim.timers[id];
        if (want !== !!cur?.powered) {
          // Nhả RUN khi đang chạy: giảm tốc mềm trong rampDown giây thay vì cắt ngay.
          const heat = { ...sim.heat };
          if (!want && cur?.powered && st.inV !== null && !st.tripped && num(d.params.rampDown, 5) > 0 && !(cur.out)) {
            heat[`${id}#v`] = softRamp(d, cur);
            heat[`${id}#dn`] = 0;
          } else if (!want && cur?.powered && st.inV !== null && !st.tripped && num(d.params.rampDown, 5) > 0) {
            heat[`${id}#v`] = 1;
            heat[`${id}#dn`] = 0;
          } else {
            delete heat[`${id}#v`];
            delete heat[`${id}#dn`];
          }
          sim = { ...sim, heat };
          const t = timerTick(cur, 'ON-delay', num(d.params.rampUp, 10), want, 0);
          sim = { ...sim, timers: { ...sim.timers, [id]: t } };
          changed = true;
          break;
        }
      } else if (kindOf(d.type) === 'plc') {
        const next = plcStep(project, net, d, sim);
        if (next) {
          sim = next;
          changed = true;
          break;
        }
      } else if (kindOf(d.type) === 'timer') {
        const want = coilDrive(project, net, d).st === 'ok';
        const cur = sim.timers[id];
        if (want !== !!cur?.powered) {
          const t = timerStep(d, cur, want, 0);
          sim = { ...sim, timers: { ...sim.timers, [id]: t } };
          changed = true;
          break;
        }
      }
    }
    if (!changed) return sim;
    if (i === MAX_SETTLE - 1) return { ...sim, oscillating: true };
  }
  return sim;
}

/* ---------------------------- Dòng điện, công suất, bảo vệ ---------------------------- */

const BREAKERS = ['mcb', 'mccb', 'acb', 'mpcb', 'rcd', 'rcbo'];
export const isBreaker = (t: string) => BREAKERS.includes(kindOf(t));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const startTimeOf = (d: DeviceInstance) => num(d.params.startTime, 2);
/** Đang trong giai đoạn khởi động: vừa mới chạy chưa quá thời gian khởi động. */
const isStarting = (sim: SimState, d: DeviceInstance) => {
  const t0 = sim.started?.[d.id];
  if (t0 === undefined) return true;
  return speedFrac(sim, d) < 0.999;
};
/** Tỉ lệ tốc độ động cơ 0..1: tăng theo thời gian khởi động (đấu sao chỉ bằng 1/3 mô-men nên chậm 3 lần), giảm khi mất điện (chạy đà). */
const speedFrac = (sim: SimState, d: DeviceInstance) => sim.heat?.[`${d.id}#w`] ?? 0;
/** Hệ số dòng theo mức tải: không tải ~35 % dòng định mức (dòng từ hoá), đầy tải = 100 %. */
const loadFactor = (d: DeviceInstance, sim?: SimState) =>
  0.35 + 0.65 * clamp((isBelt(d.type) && sim ? (sim.belt?.[d.id]?.load ?? 0) : num(d.params.load, 100)) / 100, 0, 1.5);

/** Động cơ bị kẹt rôto (tải cơ khí kẹt cứng): không quay, dòng giữ ở mức khởi động. */
const isJam = (d: DeviceInstance) => d.params.jam === 'Kẹt rôto';
/** Tiến độ khởi động 0..1 theo thời gian khởi động; kẹt rôto thì đứng ở 0. */
const startProgress = (sim: SimState, d: DeviceInstance) => {
  if (isJam(d)) return 0;
  if (sim.started?.[d.id] === undefined) return 0;
  return clamp(speedFrac(sim, d), 0, 1);
};
/** Dạng dòng khởi động theo tiến độ: 1 đến 70 % tốc độ, rồi giảm tuyến tính về 0 (tức dòng chạy). */
const startCurrentShape = (w: number) => (w < 0.7 ? 1 : Math.max(0, 1 - (w - 0.7) / 0.3));
const POLES = (d: DeviceInstance) => Math.max(2, num(d.params.poles, 4));
/** Tốc độ quay (vg/ph) = đồng bộ × (1 - độ trượt theo tải); tăng dần theo tiến độ khởi động. */
const motorRpm = (sim: SimState, d: DeviceInstance, freq = 50, scale = 1) => {
  if (isJam(d)) return 0;
  const sync = (120 * freq) / POLES(d);
  const slip = clamp((num(d.params.slip, 4) / 100) * (num(d.params.load, 100) / 100), 0, 0.9);
  const prog = isStarting(sim, d) ? startProgress(sim, d) : 1;
  return Math.round(sync * (1 - slip) * clamp(scale, 0, 1) * Math.min(1, prog * 1.05));
};
/** Hệ số chịu nhiệt của cách điện cuộn dây (cấp B ngắn nhất). */
const INSUL: Record<string, number> = { B: 1, F: 1.3, H: 1.7 };

interface Gathered {
  loads: LoadSpec[];
  converters: ConverterSpec[];
  /** Thiết bị tải có điện nhưng bộ máy chưa mô phỏng dòng của nó. */
  unknown: string[];
}

function gatherLoads(project: CircuitProject, sim: SimState, net: Net): Gathered {
  const loads: LoadSpec[] = [];
  const converters: ConverterSpec[] = [];
  const unknown: string[] = [];
  const comp = (id: string, pin: string) => net.of.get(pinKey({ deviceId: id, pinId: pin }));

  let isReducedStart = false;
  const motor = (d: DeviceInstance, hot: string[], ret: string[], iRun: number, wRun: number, vaRun: number, volts: number, k: number, forceStart?: boolean, capA?: number) => {
    if (!(iRun > 0)) return;
    const jam = isJam(d);
    const starting = jam || (forceStart ?? (k > 1 && isStarting(sim, d)));
    // Dòng khởi động giữ gần mức rôto bị hãm đến khoảng 80 % tốc độ rồi giảm dần về dòng chạy (kẹt rôto: giữ mãi).
    const prof = jam || forceStart !== undefined ? 1 : startCurrentShape(startProgress(sim, d));
    const kEff = 1 + (k - 1) * prof;
    let amps = starting ? iRun * kEff : iRun;
    if (capA !== undefined && amps > capA) amps = Math.max(iRun, capA); // biến tần tự giới hạn dòng (chống kẹt)
    const va = starting ? vaRun * (amps / iRun) : vaRun;
    const watts = starting ? va * 0.4 : wRun; // khi khởi động cos φ ~ 0,4
    loads.push({
      devId: d.id, hot, ret, amps, volts,
      reading: { amps, ampsRun: iRun, rated: iRun / loadFactor(d, sim), watts, va, pf: va > 0 ? watts / va : 1, starting, reduced: forceStart === undefined && isReducedStart },
    });
  };
  const fixed = (d: DeviceInstance, hot: string[], ret: string[], amps: number, watts: number, va: number, volts: number, estimated = false) => {
    if (!(amps > 0)) return;
    loads.push({ devId: d.id, hot, ret, amps, volts, reading: { amps, ampsRun: amps, watts, va, pf: va > 0 ? watts / va : 1, starting: false, estimated } });
  };

  for (const id of project.order) {
    const d = project.devices[id];
    if (/^motor/.test(kindOf(d.type)) && isFailed(sim, id)) continue; // cuộn dây đã cháy: hở mạch, không có dòng
    switch (kindOf(d.type)) {
      case 'motor3':
      case 'motor_vibration': {
        const m = evalMotor3(project, net, d);
        if (!m.run) break;
        const Uw = windingRated(d.params.connection);
        const P = num(d.params.power, d.type === 'motor3' ? 2.2 : 0.55) * 1000;
        const eta = clamp(num(d.params.eta, 0.85), 0.3, 1);
        const cos = clamp(num(d.params.cosphi, 0.8), 0.2, 1);
        const iph = (P / (3 * Uw * eta * cos)) * loadFactor(d, sim) * (m.volts / Uw);
        const iLine = iph * (m.star ? 1 : SQRT3);
        const va = 3 * m.volts * iph;
        // Qua khởi động mềm: dòng ≈ 6,5 × hệ số điện áp (rôto chưa quay), tối đa 3,5 × In (giới hạn dòng điển hình); hết tăng tốc = dòng định mức.
        const soft = m.ramp !== undefined;
        const k = soft ? clamp(num(d.params.startRatio, 6.5) * (m.ramp ?? 1), 1, m.ilim ?? 3.5) : m.freq !== undefined ? 1.5 : num(d.params.startRatio, d.type === 'motor3' ? 6.5 : 5);
        const kj = isJam(d) && m.freq !== undefined ? Math.max(k, 3) : k; // kẹt rôto sau biến tần: dòng bị giới hạn khoảng 3 × In
        const pins = d.type === 'motor3' || d.type === 'motor_vibration' ? ['U1', 'V1', 'W1'] : ['U', 'V', 'W'];
        isReducedStart = m.mode === 'reduced';
        motor(d, pins, [], iLine, va * cos, va, m.volts, kj, soft ? (m.ramp ?? 1) < 1 : undefined, m.capA);
        isReducedStart = false;
        break;
      }
      case 'motor3_kdb': {
        const m = evalMotorKdb(project, net, d);
        if (!m.run) break;
        const Vr = num(d.params.voltage, 380);
        const eta = clamp(num(d.params.eta, 0.85), 0.3, 1);
        const cos = clamp(num(d.params.cosphi, 0.8), 0.2, 1);
        const iLine = (num(d.params.power, 2.2) * 1000 / (SQRT3 * Vr * eta * cos)) * loadFactor(d, sim);
        const va = SQRT3 * Vr * iLine;
        motor(d, ['U', 'V', 'W'], [], iLine, va * cos, va, Vr, num(d.params.startRatio, 6.5));
        break;
      }
      case 'motor_2speed': {
        const m = evalMotor2s(project, net, d);
        if (!m.run) break;
        const lo = threePhaseIn(project, net, d, ['U1', 'V1', 'W1']).ok;
        const Vr = num(d.params.voltage, 380);
        const eta = clamp(num(d.params.eta, 0.82), 0.3, 1);
        const cos = clamp(num(d.params.cosphi, 0.8), 0.2, 1);
        const P = num(d.params.power, 1.5) * 1000 * (lo ? 0.5 : 1); // tốc độ thấp: công suất khoảng một nửa
        const iLine = (P / (SQRT3 * Vr * eta * cos)) * loadFactor(d, sim);
        const va = SQRT3 * Vr * iLine;
        motor(d, lo ? ['U1', 'V1', 'W1'] : ['U2', 'V2', 'W2'], [], iLine, va * cos, va, Vr, num(d.params.startRatio, 6.5));
        break;
      }
      case 'motor_dc': {
        const m = evalMotorDc(project, net, d);
        if (!m.run) break;
        const Vr = num(d.params.voltage, 220);
        const eta = clamp(num(d.params.eta, 0.8), 0.3, 1);
        const i = (num(d.params.power, 0.75) * 1000 / (Vr * eta)) * loadFactor(d, sim);
        motor(d, ['A+'], ['A-'], i, Vr * i, Vr * i, Vr, num(d.params.startRatio, 2.5));
        break;
      }
      case 'stepper_driver': {
        const sd = stepDrvState(project, net, d);
        if (!sd.powered || !sd.enabled) break;
        const link = motorOfDriver(project, net, d);
        const I = Math.max(0, num(d.params.current, 2));
        const i = (link?.r.run ? 0.7 : link?.r.hold || link ? 0.5 : 0.05) * I * 0.5;
        const V = voltageBetween(project, net, compOf(net, d, 'V+'), compOf(net, d, 'V-'))?.v ?? 24;
        fixed(d, ['V+'], ['V-'], i, V * i, V * i, V, true);
        break;
      }
      case 'servo_drive': {
        const sv = servoDrvState(project, net, d);
        if (!sv.powered) break;
        const link = motorOfDriver(project, net, d);
        const i = link?.r.run ? ((num(d.params.power, 0.4) * 1000) / (220 * 0.8)) * 0.6 : 0.15;
        fixed(d, ['L1'], ['L2'], i, 220 * i * 0.8, 220 * i, 220, true);
        break;
      }
      case 'motor1': {
        const m = evalMotor1(project, net, d);
        if (!m.run) break;
        const eta = clamp(num(d.params.eta, 0.7), 0.3, 1);
        const cos = clamp(num(d.params.cosphi, 0.8), 0.2, 1);
        const i = (num(d.params.power, 0.75) * 1000 / (num(d.params.voltage, 220) * eta * cos)) * loadFactor(d, sim) * (m.volts / num(d.params.voltage, 220));
        const va = m.volts * i;
        motor(d, ['L'], ['N'], i, va * cos, va, m.volts, num(d.params.startRatio, 5));
        break;
      }
      case 'lamp':
      case 'lamp_green':
      case 'lamp_red':
      case 'lamp_yellow':
      case 'bulb':
      case 'fluorescent':
      case 'buzzer': {
        const l = lampDrive(project, net, d);
        if (l.st !== 'ok') break;
        const w = num(d.params.power, d.type === 'bulb' ? 60 : d.type === 'fluorescent' ? 18 : d.type === 'buzzer' ? 3 : 2);
        const v = l.v ?? parseCoil(d.params.voltage).v;
        fixed(d, ['X1'], ['X2'], w / v, w, w, v);
        break;
      }
      case 'contactor':
      case 'relay':
      case 'timer': {
        const jam = kindOf(d.type) !== 'timer' && isArmatureJam(d) && coilDrive(project, net, d).st === 'ok';
        const on = jam || (kindOf(d.type) === 'timer' ? !!sim.timers[id]?.powered : !!sim.coils[id]);
        if (!on) break;
        const c = parseCoil(d.params.coilVoltage);
        // Công suất giữ cuộn dây chưa có trong thông số: dùng giá trị điển hình (đánh dấu là ước tính).
        const va = (kindOf(d.type) === 'contactor' ? 8 : kindOf(d.type) === 'relay' ? 1.5 : 2) * (jam ? 8 : 1); // lõi kẹt: dòng khởi động của cuộn dây không giảm
        fixed(d, ['A1'], ['A2'], va / c.v, c.kind === 'DC' ? va : va * 0.4, va, c.v, true);
        break;
      }
      case 'valve32':
      case 'valve52':
      case 'valve53':
      case 'solenoid': {
        for (const [a, b, key, suffix] of VALVE_COILS[d.type]) {
          if (!sim.coils[id + suffix]) continue;
          const c = parseCoil(d.params[key]);
          fixed(d, [a], [b], 6 / c.v, 6, 6, c.v, true);
        }
        break;
      }
      case 'transformer': {
        const o = net.derived.get(id);
        const v = voltageBetween(project, net, comp(id, '1U1'), comp(id, '1U2'));
        if (o && v) converters.push({ devId: id, kind: 'transformer', inHot: ['1U1'], inRet: ['1U2'], vIn: v.v, phasesIn: 1, vOut: o.volts });
        break;
      }
      case 'psu': {
        const o = net.derived.get(id);
        const v = voltageBetween(project, net, comp(id, 'L'), comp(id, 'N'));
        if (o && v) converters.push({ devId: id, kind: 'psu', inHot: ['L'], inRet: ['N'], vIn: v.v, phasesIn: 1, vOut: o.volts });
        break;
      }
      case 'rectifier': {
        const o = net.derived.get(id);
        const v = voltageBetween(project, net, comp(id, 'AC1'), comp(id, 'AC2'));
        if (o && v) converters.push({ devId: id, kind: 'rectifier', inHot: ['AC1'], inRet: ['AC2'], vIn: v.v, phasesIn: 1, vOut: o.volts });
        break;
      }
      case 'softstart': {
        const o = net.derived.get(id);
        const s = softState(project, net, d, sim);
        if (o && s.inV !== null) converters.push({ devId: id, kind: 'softstart', inHot: ['L1', 'L2', 'L3'], inRet: [], vIn: s.inV, phasesIn: 3, vOut: o.volts });
        break;
      }
      case 'vfd': {
        const o = net.derived.get(id);
        const s = vfdState(project, net, d, sim);
        if (o && s.inV !== null) {
          const single = String(d.params.input).startsWith('220');
          converters.push({
            devId: id, kind: 'vfd', inHot: single ? ['L1'] : ['L1', 'L2', 'L3'], inRet: single ? ['L2'] : [],
            vIn: s.inV, phasesIn: single ? 1 : 3, vOut: o.volts,
          });
        }
        break;
      }
      default: {
        // Tải có điện nhưng chưa có mô hình dòng (ví dụ động cơ có phanh, khởi động mềm, điện trở...).
        if (SIMULATED.has(kindOf(d.type))) break;
        const cat = getDef(d.type).category;
        if (cat !== 'load' && cat !== 'drive') break;
        const live = getDef(d.type).pins.some((p) => termInfo(project, net, comp(id, p.id)).length > 0);
        if (live) unknown.push(id);
      }
    }
  }
  return { loads, converters, unknown };
}

const isHotPhase = (c: Phase) => c === 'L1' || c === 'L2' || c === 'L3';
const endName = (project: CircuitProject, p: { deviceId: string; pinId: string }) => `${project.devices[p.deviceId]?.tag ?? '?'}.${p.pinId}`;

const sourceCls = (t: Terminal): SourceTerm => ({
  devId: t.devId, pin: t.pin, cls: t.cls, converter: t.src.id.endsWith('#out') ? t.devId : undefined,
});

interface Analysis {
  flow: FlowResult;
  gathered: Gathered;
}

/** Tính dòng từng nhánh cho trạng thái hiện tại. */
function analyse(project: CircuitProject, sim: SimState, net: Net): Analysis {
  const gathered = gatherLoads(project, sim, net);
  const sources: SourceTerm[] = [];
  const shorts: FlowInput['shorts'] = [];
  const earth: FlowInput['earth'] = [];
  for (const [, list] of net.terms) for (const t of list) sources.push(sourceCls(t));
  // Ngắn mạch: thành phần nối trực tiếp hai đầu nguồn khác nhau (dòng giả định = dòng ngắn mạch đặt ở nguồn).
  for (const [comp, list] of net.terms) {
    void comp;
    const hot = list.filter((t) => !isGround(t.cls));
    const grd = list.filter((t) => isGround(t.cls) && t.cls !== 'DC-');
    const dcg = list.filter((t) => t.cls === 'DC-');
    const a = list[0];
    const b = list.find((t) => `${t.src.id}${t.cls}` !== `${a.src.id}${a.cls}`);
    const bad =
      new Set(hot.map((t) => `${t.src.id}${t.cls}`)).size > 1 ||
      (hot.length > 0 && grd.length > 0 && hot[0].src.id === grd[0].src.id) ||
      (hot.some((t) => t.cls === 'DC+') && dcg.length > 0);
    if (!bad || !b || list.some((t) => t.src.id.endsWith('#out'))) continue;
    const isc = num(a.src.params.isc, 3) * 1000;
    const pe = a.cls === 'PE' || b.cls === 'PE';
    (pe ? earth : shorts).push({ a: sourceCls(a), b: sourceCls(b), amps: pe ? isc / 2 : isc });
  }
  const flow = computeFlow({
    project, links: (id) => internalLinks(project.devices[id], sim), sources, loads: gathered.loads,
    converters: gathered.converters, shorts, earth,
  });
  flow.report.unknown = gathered.unknown;
  // Mạch một chiều: dòng từng nhánh lấy từ bộ giải điện thế nút, thay cho dòng theo đường đi.
  const dc = dcOf(project, net);
  if (dc.active) {
    const rep = flow.report;
    for (const id of dc.devices) {
      // Băng tải: động cơ 3 pha (xoay chiều) và cảm biến 24 V DC cùng một thiết bị; giữ số liệu dòng động cơ.
      if (isBelt(project.devices[id].type) && rep.loads[id]) continue;
      rep.device[id] = dc.devI[id] ?? 0;
      delete rep.loads[id];
      rep.unknown = rep.unknown.filter((x) => x !== id);
      for (const e of dc.elems.filter((x) => x.dev === id)) {
        rep.pins[pinKey({ deviceId: id, pinId: e.pa })] = dc.pinI[pinKey({ deviceId: id, pinId: e.pa })] ?? 0;
        rep.pins[pinKey({ deviceId: id, pinId: e.pb })] = dc.pinI[pinKey({ deviceId: id, pinId: e.pb })] ?? 0;
        if (e.kind === 'load' || e.kind === 'res' || e.kind === 'led') {
          const I = Math.abs(e.i);
          rep.loads[id] = { amps: I, ampsRun: I, watts: I * Math.abs(e.v), va: I * Math.abs(e.v), pf: 1, starting: false };
        }
      }
    }
    for (const id of dc.devices) {
      delete flow.shortThrough[id];
      for (const k of Object.keys(flow.edgeFault)) if (k.startsWith(`${id}:`)) delete flow.edgeFault[k];
    }
  }
  return { flow, gathered };
}

/**
 * Thiết bị bảo vệ tác động theo dòng đã tính:
 *  - cắt từ (tức thời) khi dòng >= ngưỡng ngắn mạch (Im) hoặc dòng rò >= ngưỡng RCD;
 *  - cắt nhiệt theo đường cong thời gian - dòng (tích luỹ theo thời gian mô phỏng);
 *  - cầu chì đứt khi quá dòng lớn.
 * Khi nhiều thiết bị cùng thấy dòng ngắn mạch, chỉ thiết bị có dòng định mức nhỏ nhất nhảy (xấp xỉ chọn lọc).
 */
function vfdPowered(project: CircuitProject, sim: SimState, d: DeviceInstance): boolean {
  const net = buildNet(project, sim);
  return vfdState(project, net, d, sim).inV !== null;
}

function protect(project: CircuitProject, sim: SimState, dt: number, an: Analysis): { sim: SimState; changed: boolean } {
  const cur = an.flow.report.device;
  const inputs = { ...sim.inputs };
  const trips = { ...sim.trips };
  const i2t = { ...sim.i2t };
  let changed = false;
  const instant: { id: string; rating: number; reason: string; kind: 'breaker' | 'fuse'; amps: number }[] = [];
  const fmt = (x: number) => (x >= 100 ? x.toFixed(0) : x.toFixed(1));

  const accumulate = (id: string, x: number, tTrip: number): boolean => {
    let acc = i2t[id] ?? 0;
    if (Number.isFinite(tTrip)) {
      acc += dt > 0 ? dt / tTrip : 0;
      if (acc <= 0) acc = 1e-6; // đánh dấu đang quá tải để bộ định thời tiếp tục chạy
    } else acc = Math.max(0, acc - (dt > 0 ? dt / 120 : 0)); // nguội dần
    if (acc > 0 || id in i2t) i2t[id] = acc;
    void x;
    return acc >= 1;
  };

  const BASE_RATING: Record<string, number> = { mccb: 100, acb: 1600 };
  /** Mở thiết bị khi tác động; nếu dòng cắt vượt khả năng cắt Icu thì thiết bị hỏng (tiếp điểm bị hàn, không cắt được). */
  const clear = (id: string, I: number, reason: string) => {
    const d = project.devices[id];
    const icu = icuAmps(d, kindOf(d.type));
    if (I > icu) {
      trips[id] = `HỎNG: dòng ngắn mạch ${fmt(I / 1000)} kA vượt khả năng cắt Icu ${fmt(icu / 1000)} kA, tiếp điểm bị hàn và không cắt được`;
    } else {
      inputs[id] = false;
      trips[id] = reason;
    }
    i2t[id] = 0;
    changed = true;
  };

  for (const id of project.order) {
    const d = project.devices[id];
    const kind = kindOf(d.type);
    const I = cur[id] ?? 0;
    if (isFailed(sim, id) || trips[id]?.startsWith('HỎNG')) continue;
    if (isBreaker(kind) && sim.inputs[id] && d.params.autoTrip !== 'Tắt') {
      if (kind === 'rcd' || kind === 'rcbo') {
        const leak = an.flow.earthLeak[id] ?? 0;
        const lim = num(d.params.trip, 30) / 1000;
        if (leak >= lim) {
          const why = `dòng rò ${fmt(leak)} A ≥ ngưỡng ${num(d.params.trip, 30)} mA`;
          if (isSelectiveRcd(d)) {
            if (accumulate(id, leak / lim, rcdSelectiveTime(leak / lim))) {
              inputs[id] = false;
              trips[id] = `${why} (loại S, đã trễ chọn lọc)`;
              i2t[id] = 0;
              changed = true;
            }
          } else instant.push({ id, rating: 0, kind: 'breaker', reason: why, amps: I });
        } else if (kind === 'rcd' && i2t[id]) accumulate(id, 0, Infinity);
      }
      if (kind !== 'rcd') {
        const base = kind === 'mpcb' ? num(d.params.ir, 8) : num(d.params.rating, BASE_RATING[kind] ?? 32);
        const In = kind === 'mpcb' ? base : base * ambientFactor(d, kind);
        const lsi = (kind === 'mccb' || kind === 'acb') && isLsi(d) ? lsiOf(d, base * ambientFactor(d, kind)) : null;
        if (lsi) {
          const ratio = lsi.ir > 0 ? I / lsi.ir : 0;
          if (I >= lsi.ii) instant.push({ id, rating: base, kind: 'breaker', reason: `ngắn mạch: dòng ${fmt(I)} A ≥ ngưỡng tức thời Ii ${fmt(lsi.ii)} A`, amps: I });
          else if (ratio >= lsi.isd && lsi.tsd <= 0) instant.push({ id, rating: base, kind: 'breaker', reason: `ngắn mạch: dòng ${fmt(I)} A ≥ ngưỡng trễ ngắn Isd ${fmt(lsi.isd * lsi.ir)} A`, amps: I });
          else {
            const t = ratio >= lsi.isd ? Math.min(lsi.tsd, lsiLongTime(lsi, I)) : lsiLongTime(lsi, I);
            if (accumulate(id, ratio, t)) clear(id, I, ratio >= lsi.isd ? `ngắn mạch: dòng ${fmt(I)} A ≥ Isd ${fmt(lsi.isd * lsi.ir)} A kéo dài quá trễ ngắn tsd ${lsi.tsd} s (chọn lọc theo thời gian)` : `quá tải: dòng ${fmt(I)} A vượt Ir ${fmt(lsi.ir)} A kéo dài (cắt trễ dài)`);
          }
        } else {
          const band = kind === 'mcb' || kind === 'rcbo' ? MAGNETIC_BAND[String(d.params.curve ?? 'C')] ?? MAGNETIC_BAND.C : null;
          const mult = kind === 'mpcb' ? 13 : kind === 'mccb' || kind === 'acb' ? num(d.params.im, 10) : band ? band[1] : MAGNETIC[String(d.params.curve ?? 'C')] ?? 10;
          const Im = base * mult;
          const x = I / In;
          const tTh = kind === 'mpcb' ? thermalTripTime(x, '10') : breakerTripTime(x);
          if (I >= Im) {
            instant.push({ id, rating: base, kind: 'breaker', reason: `ngắn mạch: dòng ${fmt(I)} A ≥ ngưỡng cắt từ ${fmt(Im)} A`, amps: I });
          } else if (band && I >= base * band[0]) {
            // Vùng từ có dải sai số: càng gần cận trên càng nhanh (không nhanh hơn 0,1 s).
            const f = (Im - I) / (Im - base * band[0]);
            const t = 0.1 + (Math.min(Number.isFinite(tTh) ? tTh : 5, 5) - 0.1) * f;
            if (accumulate(id, x, t)) clear(id, I, `ngắn mạch: dòng ${fmt(I)} A trong vùng cắt từ ${fmt(base * band[0])}-${fmt(Im)} A`);
          } else if (accumulate(id, x, tTh)) {
            inputs[id] = false;
            trips[id] = `quá tải: dòng ${fmt(I)} A vượt dòng định mức ${fmt(In)} A${In !== base ? ` (đã hiệu chỉnh theo nhiệt độ từ ${fmt(base)} A)` : ''} kéo dài (cắt nhiệt)`;
            i2t[id] = 0;
            changed = true;
          }
        }
      }
    } else if (kind === 'fuse' && !sim.trips[id]) {
      const In = num(d.params.rating, 10);
      if (I >= fuseInstantMult(d) * In) instant.push({ id, rating: In, kind: 'fuse', reason: `ngắn mạch: dòng ${fmt(I)} A ≫ định mức ${fmt(In)} A, dây chì đứt`, amps: I });
      else if (accumulate(id, I / In, fuseMeltTime(d, I / In))) {
        trips[id] = `quá tải: dòng ${fmt(I)} A vượt định mức ${fmt(In)} A, dây chì đứt (${String(d.params.class ?? 'gG').split(' ')[0]})`;
        i2t[id] = 0;
        changed = true;
      }
    } else if (currentTrip(d) && !sim.inputs[id]) {
      const setting = num(d.params.setting, 10);
      const cls = String(d.params.class ?? 'Class 10A').replace('Class ', '') as CurveClass;
      const x = I / setting;
      if (accumulate(id, x, thermalTripTime(x, cls))) {
        inputs[id] = true;
        trips[id] = `quá tải: dòng ${fmt(I)} A = ${x.toFixed(2)} × dòng đặt ${fmt(setting)} A kéo dài`;
        i2t[id] = 0;
        changed = true;
      }
    }
  }
  // Nhiệt cuộn dây động cơ: quá tải / kẹt rôto kéo dài mà không có rơ le nhiệt cắt thì cách điện cháy, động cơ hỏng.
  for (const l of an.gathered.loads) {
    const d = project.devices[l.devId];
    if (!d || !/^motor/.test(kindOf(d.type)) || isFailed(sim, l.devId) || trips[l.devId]?.startsWith('HỎNG')) continue;
    const rated = l.reading.rated ?? 0;
    if (!(rated > 0) || d.params.burn === 'Không (chỉ cảnh báo)') continue;
    const x = l.amps / rated;
    const key = `m:${l.devId}`;
    let acc = i2t[key] ?? 0;
    const tBurn = thermalTripTime(x, '20') * (INSUL[String(d.params.insul ?? 'B')] ?? 1);
    if (Number.isFinite(tBurn)) {
      acc += dt > 0 ? dt / tBurn : 0;
      if (acc <= 0) acc = 1e-6;
    } else acc = Math.max(0, acc - (dt > 0 ? dt / 20 : 0)); // nguội nhanh hơn thực tế để mô phỏng không phải chạy mãi
    if (acc > 0 && acc < 0.01 && !Number.isFinite(tBurn)) acc = 0;
    if (acc >= 1) {
      trips[l.devId] = `HỎNG: cuộn dây quá nhiệt (dòng ${fmt(l.amps)} A = ${x.toFixed(1)} × dòng định mức kéo dài), cách điện bị cháy`;
      delete i2t[key];
      changed = true;
    } else if (acc > 0) i2t[key] = acc;
    else delete i2t[key];
  }
  // Biến tần và khởi động mềm: bảo vệ chốt lỗi (reset bằng nút "Reset lỗi", biến tần cũng reset khi mất điện vào).
  const out = an.flow.report.convOut ?? {};
  for (const id of project.order) {
    const d = project.devices[id];
    if (d.type !== 'vfd' && d.type !== 'softstart') continue;
    const latched = trips[id]?.startsWith('LỖI');
    if (latched) {
      if (d.type === 'vfd' && !vfdPowered(project, sim, d)) {
        delete trips[id];
        i2t[id] = 0;
        changed = true;
      }
      continue;
    }
    const amps = out[id] ?? 0;
    if (d.type === 'vfd') {
      if (d.params.ocprot === 'Tắt') continue;
      const rated = Math.max(0.1, num(d.params.power, 2.2) * 2.3);
      const x = amps / rated;
      if (amps > 0 && x >= 2.2) {
        trips[id] = `LỖI OC: dòng ra ${fmt(amps)} A = ${x.toFixed(1)} × dòng định mức biến tần ${fmt(rated)} A (quá dòng tức thời, thường do ngắn mạch đầu ra hoặc kẹt rôto)`;
        i2t[id] = 0;
        changed = true;
      } else if (accumulate(id, x, x > 1.05 ? 60 * Math.pow(0.5 / (x - 1), 2) : Infinity)) {
        trips[id] = `LỖI OL: quá tải ${Math.round(x * 100)} % dòng định mức ${fmt(rated)} A kéo dài (cho phép khoảng 150 % trong 60 s)`;
        i2t[id] = 0;
        changed = true;
      }
    } else {
      const rated = Math.max(0.1, num(d.params.power, 15) * 2);
      const t = sim.timers[id];
      const ramping = !!t?.powered && !t.out;
      const x = amps / rated;
      const noBypass = d.params.bypass === 'Không';
      // Nhiệt thyristor tích khi đang tăng tốc; có bypass thì sau đó không tích nữa, không bypass thì còn bị quá tải khi chạy (chịu 150 % trong 60 s).
      // Chịu được khoảng 4 lần khởi động liên tiếp.
      const tTrip = ramping && x > 0 ? 367 / (x * x) : noBypass && x > 1.05 ? 60 * Math.pow(0.5 / (x - 1), 2) : Infinity;
      if (accumulate(id, x, tTrip)) {
        trips[id] = `LỖI quá nhiệt: ${ramping ? 'khởi động liên tiếp quá nhiều' : 'quá tải khi chạy không bypass'} (dòng ${fmt(amps)} A so với định mức ${fmt(rated)} A), chờ nguội rồi reset`;
        i2t[id] = 0;
        changed = true;
      }
    }
  }
  // Tốc độ động cơ: tăng khi có điện (đấu sao chậm gấp 3), giảm dần khi mất điện (chạy đà).
  if (dt > 0) {
    const heat = { ...sim.heat };
    const runIds = new Set<string>();
    for (const l of an.gathered.loads) {
      const d = project.devices[l.devId];
      if (!d || !/^motor/.test(kindOf(d.type))) continue;
      runIds.add(l.devId);
      const w = heat[`${l.devId}#w`] ?? 0;
      const rate = (1 / startTimeOf(d)) * (l.reading.reduced ? 1 / 3 : 1);
      if (isJam(d)) continue;
      heat[`${l.devId}#w`] = Math.min(1, w + rate * dt);
    }
    for (const k of Object.keys(heat)) {
      if (!k.endsWith('#w') || runIds.has(k.slice(0, -2))) continue;
      const d = project.devices[k.slice(0, -2)];
      const v = heat[k] - dt / (1.5 * (d ? startTimeOf(d) : 2));
      if (v > 0.001) heat[k] = v;
      else delete heat[k];
    }
    sim = { ...sim, heat };
  }
  const loaded = new Set(an.gathered.loads.map((l) => `m:${l.devId}`));
  for (const key of Object.keys(i2t)) {
    if (!key.startsWith('m:') || loaded.has(key)) continue;
    const v = Math.max(0, i2t[key] - (dt > 0 ? dt / 20 : 0)); // động cơ đã dừng: nguội dần
    if (v > 0.01) i2t[key] = v;
    else delete i2t[key];
  }
  if (instant.length) {
    // Cắt từ tức thời: ưu tiên RCD (rating 0), sau đó thiết bị nhỏ nhất ở phía tải.
    const min = Math.min(...instant.map((c) => c.rating));
    for (const c of instant.filter((x) => x.rating === min)) {
      if (c.kind === 'fuse') {
        trips[c.id] = c.reason;
        i2t[c.id] = 0;
        changed = true;
      } else clear(c.id, c.rating === 0 ? 0 : c.amps, c.reason);
    }
  }
  // Cuộn dây contactor / rơ le / timer: quá áp, lõi kẹt hoặc điện áp thấp kéo dài làm cháy cuộn dây.
  const coilDevs = project.order.filter((id) => ['contactor', 'relay', 'timer'].includes(kindOf(project.devices[id].type)) && !isCoilBurnt(sim, id));
  if (coilDevs.length) {
    const netC = buildNet(project, sim);
    for (const id of coilDevs) {
      const d = project.devices[id];
      const isTimer = kindOf(d.type) === 'timer';
      const dr = coilDrive(project, netC, d);
      const r = dr.ratio ?? 0;
      const pulled = isTimer ? !!sim.timers[id]?.powered : !!sim.coils[id];
      let tBurn = Infinity;
      let why = '';
      if (!isTimer && isArmatureJam(d) && dr.st === 'ok') {
        tBurn = 30;
        why = 'lõi từ bị kẹt, dòng cuộn dây không giảm';
      } else if (r > 1.1) {
        tBurn = 300 / (r * r - 1.21);
        why = `bị cấp ${Math.round(r * 100)} % điện áp định mức`;
      } else if (!isTimer && r >= 0.5 && r < 0.85 && !pulled) {
        tBurn = 90;
        why = 'điện áp thấp làm lõi từ không hút hẳn, rung và nóng';
      }
      if (accumulate(`c:${id}`, r, tBurn)) {
        trips[id] = `HỎNG: cuộn dây ${d.tag} cháy (${why})`;
        delete i2t[`c:${id}`];
        changed = true;
      }
    }
  }
  // Tiếp điểm contactor / rơ le: ngắn mạch chạy qua mà không thiết bị bảo vệ nào cắt kịp thì hàn dính.
  if (!changed) {
    for (const id of project.order) {
      const d = project.devices[id];
      const k = kindOf(d.type);
      if ((k !== 'contactor' && k !== 'relay') || isFailed(sim, id) || !sim.coils[id]) continue;
      const ie = num(d.params.rating, k === 'contactor' ? 25 : 10);
      const I = an.flow.report.device[id] ?? 0;
      if (I > 12 * ie) {
        trips[id] = `HỎNG: tiếp điểm ${d.tag} bị hàn dính (dòng ngắn mạch ${fmt(I)} A = ${(I / ie).toFixed(0)} × Ie ${ie} A không được thiết bị bảo vệ cắt kịp)`;
        changed = true;
      }
    }
  }
  // Ngõ ra PLC: quá dòng làm tiếp điểm rơ le bị hàn hoặc transistor bị cháy (hở mạch).
  for (const id of project.order) {
    const d = project.devices[id];
    if (kindOf(d.type) !== 'plc') continue;
    const tr = String(d.params.outtype ?? '').startsWith('Transistor');
    const lim = tr ? 0.5 : 2;
    for (let n = 0; n < plcIO(d).nOut; n++) {
      const key = `${id}#Q${n}`;
      if (trips[key]?.startsWith('HỎNG')) continue;
      const I = an.flow.report.pins[pinKey({ deviceId: id, pinId: `Q${n}` })] ?? 0;
      if (I > 3 * lim) {
        trips[key] = tr
          ? `HỎNG: ngõ ra transistor Q${n} bị cháy (dòng ${fmt(I)} A, giới hạn ${lim} A), hở mạch`
          : `HỎNG: tiếp điểm rơ le ngõ ra Q${n} bị hàn dính (dòng ${fmt(I)} A, giới hạn ${lim} A)`;
        changed = true;
      }
    }
  }
  const same = !changed && JSON.stringify(i2t) === JSON.stringify(sim.i2t);
  if (same) return { sim, changed: false };
  return { sim: { ...sim, inputs, trips, i2t }, changed };
}

/** Cập nhật thời điểm bắt đầu chạy của các tải (để tính dòng khởi động). */
function trackStarts(sim: SimState, an: Analysis): SimState {
  const running = new Set(an.gathered.loads.map((l) => l.devId));
  let started = sim.started;
  for (const id of running) {
    if (started[id] === undefined) started = { ...started, [id]: sim.time };
  }
  for (const id of Object.keys(started)) {
    if (!running.has(id)) {
      if (started === sim.started) started = { ...started };
      delete started[id];
    }
  }
  return started === sim.started ? sim : { ...sim, started };
}

/** Tải còn trong giai đoạn khởi động, hoặc thiết bị bảo vệ đang tích nhiệt: cần cho thời gian trôi tiếp. */
function currentNeedsTick(project: CircuitProject, sim: SimState): boolean {
  if (Object.values(sim.i2t).some((v) => v > 0)) return true;
  if (Object.keys(sim.heat ?? {}).some((k) => k.endsWith('#w') && sim.started[k.slice(0, -2)] === undefined)) return true; // đang chạy đà
  return Object.keys(sim.started).some((id) => {
    const d = project.devices[id];
    return !!d && /^motor/.test(d.type) && !isJam(d) && speedFrac(sim, d) < 0.999;
  });
}

/* ---------------------------- Kết quả để hiển thị ---------------------------- */

/** Tính kết quả hiển thị; nếu thuật toán gặp lỗi bất ngờ thì báo "Lỗi mô phỏng" thay vì làm hỏng ứng dụng. */
export function evaluate(project: CircuitProject, sim: SimState): SimResult {
  try {
    return evaluateInner(project, sim);
  } catch (e) {
    return {
      status: {},
      wires: {},
      shorted: false,
      messages: [
        { cat: 'error', tone: 'error', text: `Không thể tính toán mạch: ${e instanceof Error ? e.message : 'lỗi dữ liệu'}. Hãy kiểm tra các thiết bị và dây nối, hoặc dừng và chạy lại mô phỏng.` },
      ],
    };
  }
}

function evaluateInner(project: CircuitProject, sim: SimState): SimResult {
  const net = buildNet(project, sim);
  const status: Record<string, DeviceStatus> = {};
  const messages: SimMessage[] = [];
  const plcViews: Record<string, PlcView> = {};

  const found = findShorts(project, net);
  const shortComps = found.comps;
  for (const t of found.texts) messages.push({ tone: 'error', text: t });
  for (const t of sim.faults)
    if (!found.texts.includes(t))
      messages.push({ tone: 'error', text: `${t} (xảy ra khi các tiếp điểm đóng đồng thời; ngoài thực tế áp tô mát hoặc cầu chì sẽ cắt)` });
  const shorted = shortComps.size > 0 || sim.faults.length > 0;

  for (const id of project.order) {
    const d = project.devices[id];
    const on = !!sim.coils[id];
    const inp = !!sim.inputs[id];
    let st: DeviceStatus | null = null;
    switch (kindOf(d.type)) {
      case 'contactor':
      case 'relay': {
        const drive = coilDrive(project, net, d);
        if (drive.st === 'wrong') messages.push({ tone: 'warn', text: drive.detail!, deviceId: id });
        const ie = num(d.params.rating, kindOf(d.type) === 'contactor' ? 25 : 10);
        const left = lifeOf(d, kindOf(d.type) === 'contactor' ? 1000000 : 100000) - opsTotal(d, sim.heat?.[`${id}#ops`]);
        if (isArmatureJam(d) && drive.st === 'ok')
          messages.push({ tone: 'error', cat: 'device', deviceId: id, text: `${d.tag}: lõi từ bị kẹt, cuộn dây có điện nhưng không hút, dòng cuộn dây không giảm nên sẽ nóng và cháy.` });
        else if (drive.ratio !== undefined && drive.ratio > 1.1 && drive.st !== 'none')
          messages.push({ tone: 'warn', cat: 'device', deviceId: id, text: `${d.tag}: cuộn dây bị cấp ${Math.round(drive.ratio * 100)} % điện áp định mức: nóng quá mức, để lâu sẽ cháy cuộn dây.` });
        else if (drive.ratio !== undefined && drive.ratio >= 0.5 && drive.ratio < 0.85 && !on && drive.st !== 'none')
          messages.push({ tone: 'warn', cat: 'device', deviceId: id, text: `${d.tag}: điện áp cuộn dây chỉ ${Math.round(drive.ratio * 100)} % định mức, lõi từ chưa hút hẳn (kêu rung) và cuộn dây nóng dần.` });
        if (!isFailed(sim, id) && left <= 0.1 * lifeOf(d, 1000000) && left > 0)
          messages.push({ tone: 'warn', cat: 'device', deviceId: id, text: `${d.tag}: còn ${left} lần đóng cắt là hết tuổi thọ điện của tiếp điểm, nên thay sớm.` });
        const curI = an0Current(project, sim, net, id);
        if (curI > ie * 1.05 && !isFailed(sim, id))
          messages.push({ tone: 'warn', cat: 'overload', deviceId: id, text: `${d.tag}: dòng qua tiếp điểm ${curI.toFixed(1)} A lớn hơn dòng định mức ${ie} A, tiếp điểm nóng và mòn nhanh.` });
        st = {
          active: on,
          label: isCoilBurnt(sim, id) ? 'HỎNG – cháy cuộn dây' : isWelded(sim, id) ? 'HỎNG – tiếp điểm bị hàn' : on ? 'Hút' : isArmatureJam(d) && drive.st === 'ok' ? 'Kẹt – không hút' : 'Nhả',
          tone: isFailed(sim, id) || (isArmatureJam(d) && drive.st === 'ok') ? 'error' : on ? 'ok' : 'info',
          flags: isFailed(sim, id) ? { fail: true } : undefined,
        };
        break;
      }
      case 'relay_level': {
        const pw = levelPowered(project, net, d);
        const pr = levelProbe(sim, d);
        const fill = !String(d.params.mode ?? '').startsWith('Xả');
        if (pw.v !== null && !pw.ok)
          messages.push({ tone: 'warn', text: `Rơ le mức ${d.tag} định mức ${num(d.params.voltage, 220)} V nhưng được cấp ${Math.round(pw.v)} V: không làm việc.`, deviceId: id });
        if (pw.ok && !pr.conduct)
          messages.push({ tone: 'warn', text: `Rơ le mức ${d.tag}: điện trở nước ${pr.water} kΩ lớn hơn ngưỡng nhạy ${pr.sens} kΩ nên điện cực E1, E2 không "thấy" nước (nước quá ít dẫn điện hoặc độ nhạy đặt quá thấp). Tăng độ nhạy hoặc dùng nước dẫn điện tốt hơn.`, deviceId: id });
        const lvName = ['Cạn', 'Giữa', 'Đầy'][pr.lv];
        st = {
          active: on,
          label: !pw.ok ? 'Không có điện' : `Nước ${lvName} · ${on ? (fill ? 'Bơm' : 'Xả') : 'Dừng'}`,
          tone: !pw.ok ? 'info' : on ? 'ok' : 'info',
          flags: { pwr: pw.ok, out: on, lo: pr.lo, hi: pr.hi, lv1: pr.lv >= 1, lv2: pr.lv >= 2, dry: !pr.conduct },
          readout: lvName.toUpperCase(),
        };
        break;
      }
      case 'timer': {
        const t = sim.timers[id];
        const drive = coilDrive(project, net, d);
        if (drive.st === 'wrong') messages.push({ tone: 'warn', text: drive.detail!, deviceId: id });
        if (d.type === 'timer_twin') {
          const t1 = num(d.params.t1, 1);
          const t2 = num(d.params.t2, 1);
          if (!t?.powered) {
            st = { active: false, label: `Chờ (T1 = ${t1} s, T2 = ${t2} s)`, tone: 'info', flags: { pwr: false, cnt: false, on: false } };
          } else {
            const ph = twinPhase(d, t.elapsed);
            st = {
              active: ph.out,
              label: ph.done ? `Xong ${num(d.params.cycles, 0)} chu kỳ (15-16)` : `Chu kỳ ${ph.cycle}: ${ph.out ? `T1 đóng 15-18, còn ${ph.left.toFixed(1)} s` : `T2 nghỉ 15-16, còn ${ph.left.toFixed(1)} s`}`,
              tone: ph.out ? 'ok' : ph.done ? 'info' : 'warn',
              flags: { pwr: true, cnt: !ph.done, on: ph.out },
              readout: ph.done ? undefined : ph.left.toFixed(1),
              angle: -135 + 270 * (ph.done ? 1 : Math.min(1, Math.max(0, 1 - ph.left / Math.max(ph.out ? t1 : t2, 1e-6)))),
            };
          }
          break;
        }
        const delay = timerDelay(d);
        const off = d.params.mode === 'OFF-delay';
        let label = 'Chờ';
        if (t?.out) label = off && !t.powered ? `Giữ ${Math.max(0, delay - t.elapsed).toFixed(1)} s` : 'Đã tác động';
        else if (t?.powered) label = `Đếm ${Math.min(t.elapsed, delay).toFixed(1)}/${delay} s`;
        const counting = off ? !!t?.out && !t.powered : !!t?.powered && !t.out;
        const remain = counting ? Math.max(0, delay - (t?.elapsed ?? 0)) : !off && t?.out ? 0 : undefined;
        st = {
          active: !!t?.out,
          label,
          tone: t?.out ? 'ok' : t?.powered ? 'warn' : 'info',
          flags: { pwr: !!t?.powered, cnt: counting },
          readout: remain === undefined ? undefined : remain.toFixed(1),
          angle: -135 + 270 * (off ? (t?.out ? Math.min(1, Math.max(0, 1 - (t.powered ? 0 : t.elapsed) / Math.max(delay, 1e-6))) : 0) : t && (t.powered || t.out) ? Math.min(1, Math.max(0, t.elapsed / Math.max(delay, 1e-6))) : 0),
        };
        break;
      }
      case 'lamp':
      case 'lamp_green':
      case 'lamp_red':
      case 'lamp_yellow':
      case 'bulb':
      case 'fluorescent':
      case 'buzzer': {
        const l = lampDrive(project, net, d);
        if (l.st === 'wrong')
          messages.push({ tone: 'warn', text: `Đèn ${d.tag} định mức ${num(d.params.voltage, 24)} V nhưng được cấp khoảng ${Math.round(l.v!)} V: đèn không sáng (không đánh giá mức hư hỏng).`, deviceId: id });
        st = { active: l.st === 'ok', label: l.st === 'ok' ? (d.type === 'buzzer' ? 'Kêu' : 'Sáng') : 'Tắt', tone: l.st === 'ok' ? 'ok' : 'info' };
        break;
      }
      case 'motor3': {
        const m = evalMotor3(project, net, d);
        if (!m.run && m.reason && sim.time > 0 && hasAnyPower(project, net, d))
          messages.push({ tone: 'warn', text: `${d.tag}: ${m.reason}`, deviceId: id });
        if (m.run && m.mode === 'reduced' && sim.time > 0)
          messages.push({
            cat: 'wiring', tone: 'info', deviceId: id,
            text: `${d.tag}: cuộn dây đang đấu SAO (Y) nên mỗi cuộn chỉ nhận ${Math.round(m.volts)} V = 1/√3 điện áp định mức ${windingRated(d.params.connection)} V (${d.params.connection}); mô-men và dòng giảm còn khoảng 1/3. Bình thường trong giai đoạn khởi động sao–tam giác; nếu chạy liên tục hãy đấu lại tam giác (Δ) cho đúng định mức.`,
          });
        else if (!m.run && m.reason?.startsWith('Điện áp mỗi cuộn dây') && sim.time > 0 && hasAnyPower(project, net, d)) {
          const rated = windingRated(d.params.connection);
          const star = m.volts > rated;
          messages.push({
            cat: 'wiring', tone: 'warn', deviceId: id,
            text: `${d.tag}: đấu sao/tam giác chưa đúng với định mức. Nguyên nhân: mỗi cuộn dây nhận khoảng ${Math.round(m.volts || 0)} V nhưng động cơ ${d.params.connection} cần ${rated} V. ` +
              (star ? 'Cách sửa: đấu SAO (Y) để mỗi cuộn dây chỉ nhận điện áp dây / √3, hoặc dùng động cơ có định mức điện áp cao hơn.' : 'Cách sửa: đấu TAM GIÁC (Δ): nối U1-W2, V1-U2, W1-V2 để mỗi cuộn dây nhận đủ điện áp dây.'),
          });
        }
        const label = m.run
          ? `${m.dir === 1 ? 'Quay thuận' : 'Quay nghịch'}${m.freq !== undefined ? ` ${m.freq.toFixed(1)} Hz` : ''}${m.mode === 'reduced' ? ' (áp giảm – đấu sao)' : ''}`
          : 'Dừng';
        st = { active: m.run, label: m.run && m.ramp !== undefined && m.ramp < 1 ? `${label} (đang tăng tốc mềm ${Math.round(m.ramp * 100)} %)` : label, tone: m.run ? 'ok' : 'info', dir: m.dir, speed: m.ramp !== undefined ? 0.25 + 0.75 * m.ramp : speedOfFreq(m.freq), rpm: m.run && m.ramp !== undefined && m.ramp < 1 ? motorRpm(sim, d, 50, m.ramp) : undefined };
        break;
      }
      case 'motor3_kdb':
      case 'motor_2speed':
      case 'motor_dc': {
        const m = kindOf(d.type) === 'motor3_kdb' ? evalMotorKdb(project, net, d) : d.type === 'motor_2speed' ? evalMotor2s(project, net, d) : evalMotorDc(project, net, d);
        if (!m.run && m.reason && m.powered && sim.time > 0) messages.push({ tone: 'warn', text: `${d.tag}: ${m.reason}`, deviceId: id });
        if (isBelt(d.type)) {
          const c = beltCfg(d);
          const b = sim.belt?.[id] ?? emptyBelt();
          const mv = Math.abs(b.v);
          const lab = m.run ? `Băng chạy ${m.dir === 1 ? 'thuận →' : 'nghịch ←'} ${mv.toFixed(2)} m/s` : mv > 0.01 ? `Đang dừng (${mv.toFixed(2)} m/s)` : 'Dừng';
          st = {
            active: mv > 0.005, label: lab, tone: b.over ? 'warn' : m.run ? 'ok' : 'info', dir: b.v < 0 || (b.v === 0 && m.dir === -1) ? -1 : 1,
            speed: Math.max(0.05, mv / Math.max(0.01, c.vmax)),
            readout: c.safe ? `Cân ${(b.wt ?? 0).toFixed(1)} kg · ${b.boxes.length} trên băng · ${b.branch?.length ?? 0} nhánh` : c.sort ? `${b.boxes.length} trên băng · ${b.branch?.length ?? 0} nhánh · đếm ${b.cnt}/${b.cntB ?? 0}` : `${b.boxes.length} thùng · đếm ${b.cnt}`,
            flags: { s1: b.s1, s2: b.s2, s3: !!b.s3, pe: (b.p ?? 0) >= 0.5, za: !!b.zA, zb: !!b.zB, da: !!b.dA, db: !!b.dB, torn: !!b.torn },
            bits: [!!sim.inputs[`${id}:1`]],
            belt: { boxes: b.boxes.map((x) => ({ f: x.x / c.length, w: x.len / c.length, h: x.h })), tilt: c.tilt, branch: c.sort ? (b.branch ?? []).map((x) => ({ f: x.x / c.branchLen, w: x.len / c.branchLen, h: x.h })) : undefined },
            usage: `${c.safe ? `Bàn cân ${(b.wt ?? 0).toFixed(2)} kg (${Math.min(10, (10 * (b.wt ?? 0)) / c.wRange).toFixed(1)} V); ` : ''}Tải motor ${Math.round(b.load)} %; ${b.boxes.length} thùng trên băng${c.sort ? `, ${b.branch?.length ?? 0} trên nhánh, đã gạt ${b.pushed ?? 0}, cần gạt ${Math.round((b.p ?? 0) * 100)}%` : ''}, đã đếm ${b.cnt}; S1 ${b.s1 ? 'có' : 'không'}, S2 ${b.s2 ? 'có' : 'không'}`,
          };
          if (!m.run && m.reason && m.powered && sim.time > 0) messages.push({ tone: 'warn', text: `${d.tag}: ${m.reason}`, deviceId: id });
          if (c.safe) {
            const pulled = [b.zA ? 'A' : '', b.zB ? 'B' : ''].filter(Boolean);
            if (pulled.length) messages.push({ tone: 'warn', cat: 'protect', text: `${d.tag}: dây kéo ${pulled.join(', ')} đã giật, tiếp điểm thường đóng ${pulled.map((x) => 'Z' + x + '1-Z' + x + '2').join(', ')} đang mở. Muốn chạy lại phải nhấn dây kéo lần nữa để reset rồi mới khởi động.`, deviceId: id });
            if ((b.zT ?? 0) > 1.5) messages.push({ tone: 'error', cat: 'protect', text: `${d.tag}: dây kéo đã giật ${(b.zT ?? 0).toFixed(0)} giây nhưng băng vẫn chạy. Tiếp điểm dây kéo chưa được mắc nối tiếp vào mạch dừng của contactor (hoặc mắc sai). Mắc ZA1-ZA2, ZB1-ZB2 nối tiếp với nút dừng.`, deviceId: id });
            const dr = [b.dA ? 'trái' : '', b.dB ? 'phải' : ''].filter(Boolean);
            if (dr.length && !b.torn) messages.push({ tone: 'warn', cat: 'protect', text: `${d.tag}: băng đang lệch ${dr.join(' và ')}, tiếp điểm lệch băng đã mở.${c.driftT > 0 ? ` Nếu băng vẫn chạy lệch quá ${c.driftT} giây thì rách mép (đã chạy ${(b.drT ?? 0).toFixed(0)} s).` : ''} Cần dừng băng bằng mạch an toàn.`, deviceId: id });
            if (b.torn) messages.push({ tone: 'error', cat: 'device', text: `${d.tag}: băng chạy lệch quá ${c.driftT} giây nên bị rách mép và kẹt, băng không chạy được nữa. Chạy lại mô phỏng để thay băng mới; lần sau mắc tiếp điểm lệch băng vào mạch dừng.`, deviceId: id });
          }
          if (b.over) messages.push({ tone: 'warn', cat: 'overload', text: `${d.tag}: tải trên băng ${Math.round([...b.boxes, ...(b.branch ?? [])].reduce((a, x) => a + x.kg, 0))} kg vượt tải tối đa ${c.maxKg} kg, băng chạy chậm lại một nửa. Giảm số thùng hoặc dùng băng lớn hơn.`, deviceId: id });
          if (b.load > 100) messages.push({ tone: 'warn', cat: 'overload', text: `${d.tag}: tải trên động cơ khoảng ${Math.round(b.load)} % công suất định mức (khối lượng thùng, dốc ${c.tilt}°, ma sát mặt băng). Dòng motor tăng, rơ-le nhiệt có thể nhảy${b.load > 160 ? '; băng chậm lại vì quá tải' : ''}. Giảm tải hoặc chọn motor công suất lớn hơn.`, deviceId: id });
          if (b.slide) messages.push({ tone: 'warn', cat: 'device', text: `${d.tag}: góc nghiêng ${c.tilt}° lớn hơn mức ma sát của mặt băng (${Math.round((Math.atan(c.mu) * 180) / Math.PI)}°), thùng trượt ngược. Giảm góc nghiêng hoặc đổi sang mặt băng cao su.`, deviceId: id });
          break;
        }
        st = { active: m.run, label: m.run ? (d.type === 'conveyor' ? `Băng tải chạy ${m.dir === 1 ? 'thuận →' : 'nghịch ←'}${m.label.includes('Hz') ? ' ' + m.label.replace(/^.*?(\d+(\.\d+)? Hz)$/, '$1') : ''}` : m.label) : 'Dừng', tone: m.run ? 'ok' : 'info', dir: m.dir, speed: m.speed };
        break;
      }
      case 'stepper':
      case 'servo': {
        const m = d.type === 'stepper' ? evalStepper(project, net, d) : evalServo(project, net, d);
        if (m.reason && m.powered && sim.time > 0) messages.push({ tone: m.alarm ? 'error' : 'warn', cat: m.alarm ? 'wiring' : 'device', text: `${d.tag}: ${m.reason}`, deviceId: id });
        const mo = sim.motion?.[id];
        const ang = mo?.pos ?? 0;
        const vel = mo?.vel ?? 0;
        const posMode = m.mc?.mode === 'pos' && !m.alarm && !m.mc.free;
        if (posMode) {
          const moving = !!mo && (mo.goal !== null || Math.abs(vel) > 0.01);
          const label = moving
            ? `Đang quay ${vel >= 0 ? 'thuận' : 'nghịch'} tới ${(mo!.goal ?? ang).toFixed(1)}° (hiện ${ang.toFixed(1)}°, ${Math.abs(Math.round(vel))} vg/ph)`
            : `Đã dừng tại ${ang.toFixed(1)}° (giữ vị trí)`;
          st = { active: moving, label, tone: moving ? 'ok' : 'info', dir: vel < 0 ? -1 : 1, speed: Math.min(2, Math.max(0.1, Math.abs(vel) / 300)), angle: ang, rpm: vel, flags: { moving, atGoal: !moving, posmode: true } };
        } else {
          st = { active: m.run, label: m.run || m.hold || m.label !== 'Dừng' ? m.label : 'Dừng', tone: m.alarm ? 'error' : m.run ? 'ok' : 'info', dir: m.dir, speed: m.speed, tripped: !!m.alarm, angle: ang, rpm: vel };
        }
        break;
      }
      case 'stepper_driver':
      case 'servo_drive': {
        const isStep = d.type === 'stepper_driver';
        const pw = isStep ? stepDrvState(project, net, d) : servoDrvState(project, net, d);
        if (!pw.powered) {
          st = { active: false, label: 'Chưa có điện', tone: 'info', flags: { pwr: false, alm: false, run: false } };
          if (pw.reason && sim.time > 0 && ((isStep ? ['V+', 'V-'] : ['L1', 'L2']).some((p) => termInfo(project, net, compOf(net, d, p)).length > 0))) messages.push({ tone: 'warn', cat: 'power', text: `${d.tag}: ${pw.reason}`, deviceId: id });
          break;
        }
        const link = motorOfDriver(project, net, d);
        if (!link) st = { active: true, label: 'Có điện, chưa nối động cơ', tone: 'warn', flags: { pwr: true, alm: false, run: false } };
        else {
          const mo = sim.motion?.[link.m.id];
          const mv = Math.abs(mo?.vel ?? 0);
          const posMode = link.r.mc?.mode === 'pos' && !link.r.alarm && !link.r.mc.free;
          const moving = !!mo && (mo.goal !== null || mv > 0.01);
          const label = link.r.alarm ? `Báo lỗi: ${link.r.label === 'Dừng' ? 'kiểm tra dây' : link.r.label}` : posMode ? `Định vị: ${moving ? 'đang quay' : 'đã dừng'} tại ${(mo?.pos ?? 0).toFixed(1)}°` : link.r.label;
          st = { active: true, label, tone: link.r.alarm ? 'error' : link.r.run || moving ? 'ok' : 'info', readout: link.r.run ? `${Math.round(link.r.rpm)}` : mv > 0.5 ? `${Math.round(mv)}` : undefined, tripped: !!link.r.alarm, angle: mo?.pos, flags: { pwr: true, alm: !!link.r.alarm, run: link.r.run || moving } };
        }
        break;
      }
      case 'motor_vibration': {
        const m = evalMotor3(project, net, d);
        if (!m.run && m.reason && sim.time > 0 && hasAnyPower(project, net, d)) messages.push({ tone: 'warn', text: `${d.tag}: ${m.reason}`, deviceId: id });
        st = { active: m.run, label: m.run ? 'Đang rung' : 'Dừng', tone: m.run ? 'ok' : 'info', dir: m.dir, speed: 1 };
        break;
      }
      case 'motor1': {
        const m = evalMotor1(project, net, d);
        if (!m.run && m.reason) messages.push({ tone: 'warn', text: `${d.tag}: ${m.reason}`, deviceId: id });
        st = { active: m.run, label: m.run ? 'Đang chạy' : 'Dừng', tone: m.run ? 'ok' : 'info', dir: 1, speed: 1 };
        break;
      }
      case 'pb_start':
      case 'pb_stop':
        st = { active: inp, label: inp ? 'Đang nhấn' : 'Nhả', tone: inp ? 'warn' : 'info' };
        break;
      case 'selector':
        st = { active: inp, label: inp ? 'Vị trí I' : 'Vị trí 0', tone: 'info' };
        break;
      case 'pulse_gen':
        st = { active: inp, label: inp ? `Phát xung ${num(d.params.freq, 1000)} Hz` : 'Tắt', tone: inp ? 'ok' : 'info' };
        break;
      case 'sw1':
        st = { active: inp, label: inp ? 'Đóng' : 'Cắt', tone: inp ? 'ok' : 'info' };
        break;
      case 'sw3':
        st = { active: inp, label: inp ? 'COM-L2' : 'COM-L1', tone: 'info' };
        break;
      case 'sw_mid':
        st = { active: inp, label: inp ? 'Đảo chéo' : 'Thông thẳng', tone: 'info' };
        break;
      case 'keycard':
        st = { active: inp, label: inp ? 'Có thẻ - cấp điện' : 'Chưa cắm thẻ', tone: inp ? 'ok' : 'info' };
        break;
      case 'socket1': {
        const v = voltageBetween(project, net, net.of.get(pinKey({ deviceId: id, pinId: 'L' })), net.of.get(pinKey({ deviceId: id, pinId: 'N' })));
        st = v ? { active: true, label: `Có điện ${Math.round(v.v)} V`, tone: 'ok' } : { active: false, label: 'Chưa có điện (L, N thông)', tone: 'info' };
        break;
      }
      case 'selector3': {
        const pos = posOf(sim, id);
        const lb = posLabels(d)[pos];
        st = { active: pos !== 1, label: `Vị trí ${lb} (COM-${['P1', 'P0', 'P2'][pos]})`, tone: 'info', flags: { p0: pos === 0, p1: pos === 1, p2: pos === 2 } };
        break;
      }
      case 'cam': {
        const pos = posOf(sim, id);
        const labels = posLabels(d);
        const closed = camLinks(d, pos).length;
        const rev = labels.length === 3 && labels[pos] === 'II';
        const flags: Record<string, boolean> = { closed: closed > 0, rev };
        const slots = labels.length === 2 ? [2, 4] : labels.length === 3 ? [1, 3, 5] : labels.length === 4 ? [0, 2, 4, 6] : [0, 1, 2, 3, 4, 5];
        slots.forEach((sl, k) => (flags[`s${sl}`] = k === pos));
        labels.forEach((n, k) => (flags[`lab${n}`] = k === pos));
        st = { active: closed > 0, label: `Vị trí ${labels[pos]}: ${closed ? `${closed} tầng đóng${rev ? ' (đảo pha)' : ''}` : 'cắt'}`, tone: closed ? 'ok' : 'info', flags };
        break;
      }
      case 'socket': {
        const out = !!sim.inputs[id];
        const t = String(d.params.type ?? '3P+N+E 16A');
        const single = t.startsWith('1P');
        const v = voltageBetween(project, net, net.of.get(pinKey({ deviceId: id, pinId: 'L1' })), net.of.get(pinKey({ deviceId: id, pinId: single || !t.includes('3P') ? 'N' : 'L2' })));
        const live = out && !!v;
        st = {
          active: live,
          label: !out ? 'Liên động ngắt - không có điện' : v ? `Có điện ${Math.round(v.v)} V` : 'Chưa có điện vào',
          tone: live ? 'ok' : out ? 'info' : 'warn',
          flags: { live, off: !out },
        };
        break;
      }
      case 'socket_gfci':
        st = { active: inp, label: inp ? 'Đã TEST - cắt điện' : 'Có điện', tone: inp ? 'error' : 'ok' };
        break;
      case 'pb_mom_g':
      case 'pb_mom_r':
      case 'pb_lat_g':
      case 'pb_lat_r':
        st = { active: inp, label: inp ? (d.type.includes('lat') ? 'Đã nhấn (giữ)' : 'Đang nhấn') : 'Nhả', tone: inp ? 'warn' : 'info' };
        break;
      case 'lim_latch':
      case 'lim_mom':
        st = { active: inp, label: inp ? 'Đã tác động' : 'Chưa tác động', tone: inp ? 'warn' : 'info' };
        break;
      case 'foot_no':
      case 'foot_nc':
        st = { active: inp, label: inp ? 'Đang đạp' : 'Nhả chân', tone: inp ? 'warn' : 'info' };
        break;
      case 'pb_box2':
      case 'pb_box3': {
        const n = BOX_BUTTONS[d.type];
        const bits = Array.from({ length: n }, (_, k) => !!sim.inputs[`${id}:${k + 1}`]);
        st = { active: bits.some(Boolean), label: bits.some(Boolean) ? `Đang nhấn nút ${bits.map((b, k) => (b ? k + 1 : 0)).filter(Boolean).join(', ')}` : 'Nhả', tone: bits.some(Boolean) ? 'warn' : 'info', bits };
        break;
      }
      case 'revsw':
        st = { active: inp, label: inp ? 'Nghịch (đảo L2-L3)' : 'Thuận', tone: 'info' };
        break;
      case 'timeswitch': {
        const closed = sim.time % Math.max(1, num(d.params.period, 20)) < num(d.params.on, 10);
        st = { active: closed, label: closed ? 'Đóng L-L1' : 'Cắt L-L1', tone: closed ? 'ok' : 'info', angle: ((sim.time % Math.max(1, num(d.params.period, 20))) / Math.max(1, num(d.params.period, 20))) * 360 };
        break;
      }
      case 'limit':
        st = { active: inp, label: inp ? 'Đang nhấn' : 'Thả', tone: 'info' };
        break;
      case 'mcb':
      case 'mccb':
      case 'acb':
      case 'rcd':
      case 'rcbo':
      case 'mpcb':
      case 'isolator':
        st = isFailed(sim, id)
          ? { active: inp, flags: { fail: true }, label: 'HỎNG – tiếp điểm bị hàn, cần thay', tone: 'error' }
          : sim.trips?.[id]
          ? { active: false, tripped: true, flags: { trip: true }, label: 'Đã nhảy – cần reset', tone: 'error' }
          : { active: inp, label: inp ? 'Đóng' : 'Cắt', tone: inp ? 'ok' : 'warn' };
        break;
      case 'fuse':
        st = sim.trips?.[id]
          ? { active: false, tripped: true, label: 'Đã đứt – cần thay', tone: 'error' }
          : { active: false, label: 'Nguyên vẹn', tone: 'info' };
        break;
      case 'estop':
        st = { active: inp, label: inp ? 'Đã nhấn (khoá)' : 'Nhả', tone: inp ? 'error' : 'info' };
        break;
      case 'terminal':
      case 'pe_terminal':
      case 'busbar':
        break;
      case 'thermal': {
        const h = sim.heat[id] ?? 0;
        const hot = autoTrip(d) && !inp && h > 0;
        const acc = sim.i2t[id] ?? 0;
        const warm = currentTrip(d) && !inp && acc > 0.01;
        st = {
          active: inp,
          tripped: inp,
          flags: { trip: inp },
          label: inp
            ? autoResetOn(d) ? `Quá tải – đang nguội ${Math.round(sim.heat[id] ?? 0)}/${num(d.params.coolTime, 30)} s, sẽ tự reset` : 'Quá tải – đã nhảy'
            : hot
              ? `Nóng ${h.toFixed(1)}/${num(d.params.tripAfter, 10)} s`
              : warm
                ? `Nóng ${Math.round(acc * 100)} % → nhảy`
                : 'Bình thường',
          tone: inp ? 'error' : hot || warm ? 'warn' : 'info',
        };
        break;
      }
      case 'protection': {
        const ok = phaseOk(project, net, d);
        const any = ['L1', 'L2', 'L3'].some((p) => termInfo(project, net, net.of.get(pinKey({ deviceId: id, pinId: p }))).length > 0);
        if (!ok && any)
          messages.push({ tone: 'warn', text: `${d.tag}: mất pha, thứ tự pha sai hoặc điện áp lệch định mức ${num(d.params.voltage, 380)} V: rơ-le nhả.`, deviceId: id });
        st = { active: ok, label: ok ? 'Đủ pha' : any ? 'Lỗi pha' : 'Không điện', tone: ok ? 'ok' : any ? 'error' : 'info' };
        break;
      }
      case 'temperature': {
        const T = probeTemp(sim, d);
        const heated = sim.heat?.[`${id}#T`] !== undefined;
        st = { active: heated, label: `${T.toFixed(1)} °C (${d.params.kind ?? 'PT100'})`, tone: heated ? 'warn' : 'info', readout: T.toFixed(1), flags: { sim: true } };
        break;
      }
      case 'pid': {
        const pw = pidPowered(project, net, d);
        if (!pw.ok) {
          if (pw.v) messages.push({ tone: 'warn', text: `${d.tag}: cần 85–265 V AC giữa L và N, đang cấp ${Math.round(pw.v.v * 10) / 10} V ${pw.v.kind}.`, deviceId: id });
          st = { active: false, label: pw.v ? 'Sai điện áp nguồn' : 'Chưa có điện', tone: pw.v ? 'warn' : 'info', flags: { pwr: false } };
          break;
        }
        const pr = probeOf(project, net, d, 'PV+', 'PV-');
        const inp = String(d.params.input);
        const bad = !pr ? (inp === '4-20 mA' ? 'ngõ vào PV 4-20 mA chưa mô phỏng; chọn PT100 hoặc K và nối đầu dò nhiệt' : 'chưa nối đủ hai dây đầu dò nhiệt vào PV+ và PV-') : PROBE_KIND[inp] !== String(pr.params.kind ?? 'PT100') ? `ngõ vào PV là ${inp} nhưng đầu dò là ${pr.params.kind}` : '';
        if (bad) {
          messages.push({ tone: 'warn', text: `${d.tag}: ${bad}.`, deviceId: id });
          st = { active: true, label: 'Có điện, không có PV', tone: 'warn', flags: { pwr: true, out: false, al: false } };
          break;
        }
        const u = sim.heat?.[`${id}#u`];
        if (u === undefined) { st = { active: true, label: 'Có điện, đang khởi động', tone: 'info', flags: { pwr: true } }; break; }
        const T = sim.heat[`${id}#pv`] ?? 0;
        const al = sim.heat[`${id}#al`] === 1;
        const out = String(d.params.output);
        if (out !== '4-20 mA' && !pidWired(project, d)) messages.push({ tone: 'info', text: `${d.tag}: ngõ ra OUT+/OUT- chưa nối tải nên không gia nhiệt (mô hình lò giả định OUT điều khiển bộ gia nhiệt).`, deviceId: id });
        if (al) messages.push({ tone: 'error', text: `${d.tag}: báo động quá nhiệt (PV ${T.toFixed(1)} °C > SV ${num(d.params.sp, 100)} + ${num(d.params.alarm, 10)} °C), tiếp điểm AL1-ALC đóng.`, deviceId: id });
        st = { active: true, label: `PV ${T.toFixed(1)} °C · SV ${num(d.params.sp, 100)} °C · ra ${out === '4-20 mA' ? (4 + 16 * u).toFixed(1) + ' mA' : Math.round(u * 100) + ' %'}`, tone: al ? 'error' : 'ok', readout: T.toFixed(1), flags: { pwr: true, out: sim.heat[`${id}#o`] === 1 || (out === '4-20 mA' && u > 0.02), al } };
        break;
      }
      case 'converter': {
        const c = convEval(project, net, sim, d);
        if (!c.powered) {
          if (c.reason) messages.push({ tone: 'warn', text: `${d.tag}: ${c.reason}.`, deviceId: id });
          st = { active: false, label: c.reason ? 'Sai điện áp nguồn' : 'Chưa có điện', tone: c.reason ? 'warn' : 'info', flags: { pwr: false } };
          break;
        }
        if (c.reason || c.frac === undefined) {
          messages.push({ tone: 'warn', text: `${d.tag}: ${c.reason}.`, deviceId: id });
          st = { active: true, label: 'Có điện, không có tín hiệu vào', tone: 'warn', flags: { pwr: true } };
          break;
        }
        const out = String(d.params.output);
        const rd = out === '4-20 mA' ? `${c.mA!.toFixed(2)} mA` : out === '0-10 V' ? `${c.volts!.toFixed(2)} V` : `${(c.x as number).toFixed(1)} ${c.unit}`;
        const over = c.frac > 1 || c.frac < 0;
        if (out === 'RS485') messages.push({ tone: 'info', text: `${d.tag}: ngõ ra RS485 chưa mô phỏng truyền thông, chỉ hiện giá trị đo.`, deviceId: id });
        st = { active: true, label: `Vào ${(c.x as number).toFixed(1)} ${c.unit} → ra ${rd}${over ? ' (ngoài dải)' : ''}`, tone: over ? 'warn' : 'ok', readout: rd, flags: { pwr: true, alm: over } };
        break;
      }
      case 'plc_dio':
      case 'plc_aio':
      case 'hmi':
      case 'gateway': {
        // Chỉ mô phỏng cấp nguồn: đủ điện áp thì đèn PWR sáng; chưa mô phỏng xử lý tín hiệu / truyền thông.
        const ac = false;
        const [pa, pb] = ac ? ['L', 'N'] : ['24V', '0V'];
        const v = voltageBetween(project, net, net.of.get(pinKey({ deviceId: id, pinId: pa })), net.of.get(pinKey({ deviceId: id, pinId: pb })));
        const okV = !!v && (ac ? v.kind === 'AC' && v.v >= 85 && v.v <= 265 : v.kind === 'DC' && v.v >= 18 && v.v <= 30);
        if (v && !okV) messages.push({ tone: 'warn', text: `${d.tag}: cần ${ac ? '85–265 V AC' : '24 V DC (18–30 V)'} giữa ${pa} và ${pb}, đang cấp ${Math.round(v.v * 10) / 10} V ${v.kind}.`, deviceId: id });
        st = { active: okV, label: okV ? `Có điện ${Math.round(v!.v * 10) / 10} V ${v!.kind}` : v ? 'Sai điện áp nguồn' : 'Chưa có điện', tone: okV ? 'ok' : v ? 'warn' : 'info', flags: { pwr: okV, err: !!v && !okV } };
        break;
      }
      case 'transformer':
      case 'psu':
      case 'rectifier': {
        const o = net.derived.get(id);
        if (!o && d.type === 'transformer') {
          const v = voltageBetween(project, net, net.of.get(pinKey({ deviceId: id, pinId: '1U1' })), net.of.get(pinKey({ deviceId: id, pinId: '1U2' })));
          if (v) messages.push({ tone: 'warn', text: `${d.tag}: sơ cấp định mức ${num(d.params.primary, 380)} V nhưng đang được cấp khoảng ${Math.round(v.v)} V: không có điện ra thứ cấp.`, deviceId: id });
        }
        if (o && d.type === 'rectifier')
          messages.push({ tone: 'info', text: `${d.tag}: điện áp một chiều ra tính xấp xỉ 0,9 × điện áp xoay chiều vào (chưa có tụ lọc, không xét tải).`, deviceId: id });
        st = { active: !!o, label: o ? `Ra ${o.volts.toFixed(o.volts < 100 ? 1 : 0)} V ${o.kind}` : 'Không có điện ra', tone: o ? 'ok' : 'info', readout: o ? `${o.volts.toFixed(o.volts < 100 ? 1 : 0)} V` : undefined };
        break;
      }
      case 'vfd': {
        const o = net.derived.get(id);
        const s = vfdState(project, net, d, sim);
        const cfg = vfdCfg(d);
        if (s.fault) {
          const why =
            s.tripped
              ? `${sim.trips[id]} (chọn "Reset lỗi" để chạy lại)`
              : s.inV !== null
              ? s.extFault
                ? 'đầu cuối "lỗi ngoài" (chức năng 9) đang đóng'
                : `hai lệnh ${pinName(d, 'FWD')} và ${pinName(d, 'REV')} cùng đóng`
              : `nguồn vào không đúng (cần ${String(d.params.input).startsWith('220') ? '220 V 1 pha vào L1-L2' : '380 V đủ 3 pha vào L1-L2-L3'})`;
          messages.push({ tone: 'error', text: `${d.tag}: báo lỗi – ${why}. Biến tần không có điện ra${cfg.ro1 === 'fault' ? ', tiếp điểm R1A-R1C đóng' : ''}.`, deviceId: id });
        }
        if (o) {
          messages.push({
            tone: 'info',
            text: `${d.tag}: điện áp ra tỉ lệ tần số (V/f không đổi). Mô phỏng tần số ra theo dốc tăng/giảm tốc (${vfdRamped(d) ? `${cfg.accel} s / ${cfg.decel} s` : 'tức thời, chưa đặt thời gian'}) và chiều quay; chưa mô phỏng mô-men, quán tính, hãm, quá dòng; dòng vào chỉ là ước lượng.`,
            deviceId: id,
          });
        }
        if (cfg.invt) {
          if (s.inV !== null && invtVal(d, 'P00.01') === 0 && s.termCmd)
            messages.push({ tone: 'warn', cat: 'guide', deviceId: id, text: `${d.tag}: đầu cuối ${pinName(d, 'FWD')}/${pinName(d, 'REV')} đã đóng nhưng kênh lệnh chạy P00.01 = 0 (bàn phím) nên lệnh đầu cuối bị bỏ qua. Đặt P00.01 = 1 để chạy bằng đầu cuối, hoặc nhấn RUN trên bàn phím.` });
          if (s.keypadIgnored)
            messages.push({ tone: 'warn', cat: 'guide', deviceId: id, text: `${d.tag}: phím RUN bị bỏ qua vì P00.01 = 1 (đầu cuối). Đặt P00.01 = 0 để chạy bằng bàn phím.` });
          if (s.blockedRev)
            messages.push({ tone: 'warn', cat: 'device', deviceId: id, text: `${d.tag}: lệnh chạy ngược bị chặn vì P00.13 = 2 (cấm đảo chiều).` });
          if (s.coast && s.inV !== null)
            messages.push({ tone: 'info', cat: 'device', deviceId: id, text: `${d.tag}: có đầu cuối chức năng "dừng tự do" (6) đang đóng nên biến tần cắt điện ra ngay.` });
          for (const q of INVT_PARAMS) {
            const v = invtVal(d, q.code);
            if (q.unsupported?.includes(v) && s.inV !== null)
              messages.push({ tone: 'warn', cat: 'device', deviceId: id, text: `${d.tag}: ${q.code} = ${v} (${q.options?.[v] ?? 'chức năng khác'}) chưa được mô phỏng${q.code === 'P00.06' ? ': tần số lệnh coi như 0 Hz' : q.code === 'P00.00' ? ': mô phỏng vẫn chạy V/f' : q.code.startsWith('P05') ? ': đầu cuối này không có tác dụng' : ': bỏ qua'}.` });
          }
          if (s.jog && s.inV !== null)
            messages.push({ tone: 'info', cat: 'device', deviceId: id, text: `${d.tag}: đang chạy nhích ${invtVal(d, 'P08.06')} Hz, tăng/giảm tốc theo P08.07/P08.08.` });
          if (s.pause && s.inV !== null)
            messages.push({ tone: 'info', cat: 'device', deviceId: id, text: `${d.tag}: đầu cuối "tạm dừng chạy" (8) đang đóng nên tần số ra về 0 Hz, mở ra thì chạy lại.` });
          if (s.acc2 && s.inV !== null)
            messages.push({ tone: 'info', cat: 'device', deviceId: id, text: `${d.tag}: đầu cuối chức năng 21 đang đóng nên dùng thời gian tăng/giảm tốc bộ 2 (P08.00/P08.01).` });
          if (o) {
            const vo = invtVolts(d, o.freq ?? 0, String(d.params.input).startsWith('220'));
            messages.push({ tone: 'info', cat: 'device', deviceId: id, text: `${d.tag}: điện áp ra ≈ ${vo.toFixed(0)} V ở ${(o.freq ?? 0).toFixed(1)} Hz (đường cong V/f P04.00 = ${invtVal(d, 'P04.00')}, tăng mô-men P04.01 = ${invtVal(d, 'P04.01')} %).` });
          }
          const kept = invtStoredChanged(d);
          if (kept.length)
            messages.push({ tone: 'info', cat: 'guide', deviceId: id, text: `${d.tag}: đã lưu nhưng mô phỏng chưa dùng để tính: ${kept.slice(0, 12).join(', ')}${kept.length > 12 ? ` và ${kept.length - 12} mã khác` : ''}.` });
          if (s.inV !== null && invtVal(d, 'P00.04') > invtVal(d, 'P00.03'))
            messages.push({ tone: 'warn', cat: 'device', deviceId: id, text: `${d.tag}: giới hạn trên P00.04 lớn hơn tần số ra tối đa P00.03 nên bị giới hạn theo P00.03.` });
        }
        const ramped = vfdRamped(d);
        const cmdOn = s.inV !== null && !s.fault && !s.coast && s.fwd !== s.rev;
        const target = cmdOn ? vfdTarget(project, net, d, sim) : 0;
        const cur = sim.vfd?.[id]?.f ?? 0;
        const moving = ramped && Math.abs(cur - target) > 0.05;
        const dirName = o ? (o.dir === 1 ? 'thuận' : 'nghịch') : '';
        let label: string;
        if (o && moving) label = `${target > cur ? 'Tăng tốc' : 'Giảm tốc'} ${o.freq!.toFixed(1)} → ${target.toFixed(1)} Hz (${dirName})`;
        else if (o && s.pause) label = `Tạm dừng (${o.freq!.toFixed(1)} Hz)`;
        else if (o && s.jog) label = `Chạy nhích ${o.dir === 1 ? 'thuận' : 'nghịch'} ${o.freq!.toFixed(1)} Hz`;
        else if (o) label = `${o.dir === 1 ? 'Chạy thuận' : 'Chạy nghịch'} ${o.freq!.toFixed(1)} Hz`;
        else if (s.fault) label = 'Lỗi';
        else if (ramped && cmdOn) label = `Khởi động 0.0 → ${target.toFixed(1)} Hz`;
        else if (cfg.invt && s.inV !== null) label = invtVal(d, 'P00.01') === 0 ? 'Sẵn sàng (nhấn RUN trên bàn phím)' : `Sẵn sàng (chờ ${pinName(d, 'FWD')}/${pinName(d, 'REV')})`;
        else label = s.inV !== null ? `Sẵn sàng (chờ ${pinName(d, 'FWD')}/${pinName(d, 'REV')})` : 'Không điện';
        if (cmdOn && !cfg.invt && num(d.params.frequency, 50) > cfg.maxF)
          messages.push({ tone: 'warn', cat: 'device', deviceId: id, text: `${d.tag}: tần số đặt ${num(d.params.frequency, 50)} Hz vượt tần số tối đa ${cfg.maxF} Hz nên bị giới hạn. Tăng "Tần số tối đa" hoặc giảm tần số đặt.` });
        if (cmdOn && cfg.invt && invtVal(d, 'P00.06') === 0 && invtVal(d, 'P00.10') > cfg.maxF)
          messages.push({ tone: 'warn', cat: 'device', deviceId: id, text: `${d.tag}: tần số đặt P00.10 = ${invtVal(d, 'P00.10')} Hz vượt giới hạn trên ${cfg.maxF} Hz nên chạy ở ${cfg.maxF} Hz.` });
        st = {
          active: !!o,
          label,
          tone: o ? 'ok' : s.fault ? 'error' : 'info',
          freq: o ? o.freq : 0,
          readout: o ? `${o.freq!.toFixed(1)} Hz` : undefined,
          dir: o ? (o.dir === -1 ? -1 : 1) : undefined,
          speed: o ? Math.max(0.15, Math.min(1.5, (o.freq ?? 0) / Math.max(1, cfg.maxF))) : undefined,
          tripped: s.fault,
        };
        break;
      }
      case 'softstart': {
        const o = net.derived.get(id);
        const s = softState(project, net, d, sim);
        const t = sim.timers[id];
        if (s.tripped)
          messages.push({ tone: 'error', cat: 'protect', deviceId: id, text: `${d.tag}: ${sim.trips[id]}. Bộ khởi động mềm không cấp điện ra; sửa nguyên nhân rồi bấm "Reset lỗi".` });
        else if (s.fault)
          messages.push({ tone: 'error', cat: 'power', deviceId: id, text: `${d.tag}: nguồn vào không đúng (cần ${num(d.params.voltage, 380)} V đủ 3 pha khác nhau vào L1-L2-L3). Bộ khởi động mềm không cấp điện ra.` });
        else if (s.inV !== null && !s.run)
          messages.push({ tone: 'info', cat: 'device', deviceId: id, text: `${d.tag}: có nguồn vào nhưng chưa có lệnh chạy. Nối RUN với COM (qua nút nhấn hoặc tiếp điểm) để bắt đầu tăng tốc.` });
        if (o)
          messages.push({
            tone: 'info', cat: 'device', deviceId: id,
            text: `${d.tag}: mô phỏng tăng điện áp tuyến tính từ ${num(d.params.kick, 30)} % đến 100 % trong ${num(d.params.rampUp, 10)} s; dòng khởi động là ước lượng. Nhả RUN thì giảm tốc mềm trong ${num(d.params.rampDown, 5)} s (điện áp hạ về mức khởi đầu rồi cắt, chưa mô phỏng quán tính chạy đà); khởi động liên tiếp quá nhiều sẽ quá nhiệt và báo lỗi.`,
          });
        const done = !!t?.out;
        st = {
          active: !!o,
          label: o ? (s.stopping ? `Giảm tốc mềm ${Math.round((o.ramp ?? 0) * 100)} %` : done ? (d.params.bypass === 'Không' ? 'Hết tăng tốc – chạy qua thyristor' : 'Hết tăng tốc – bypass') : `Tăng tốc ${Math.round((o.ramp ?? 0) * 100)} %`) : s.tripped ? 'LỖI quá nhiệt (cần reset)' : s.fault ? 'Lỗi nguồn vào' : s.inV !== null ? 'Sẵn sàng (chờ RUN)' : 'Không điện',
          tone: o ? 'ok' : s.fault ? 'error' : 'info',
          tripped: s.tripped,
          flags: { run: !!o, bypass: !!o && done && !s.stopping, fault: s.tripped || s.fault, r1: !!o && (o.ramp ?? 0) > 0.05, r2: !!o && (o.ramp ?? 0) > 0.3, r3: !!o && (o.ramp ?? 0) > 0.5, r4: !!o && (o.ramp ?? 0) > 0.75, r5: !!o && (o.ramp ?? 0) > 0.95 },
        };
        break;
      }
      case 'compressor': {
        const on = compressorOn(project, net, d);
        st = { active: on, label: on ? 'Đang nén khí (có áp)' : 'Không điện', tone: on ? 'ok' : 'info' };
        break;
      }
      case 'valve32':
      case 'valve52':
      case 'valve53':
      case 'solenoid': {
        const a = !!sim.coils[id];
        const b = !!sim.coils[`${id}#B`];
        if (d.type === 'valve53' && a && b) messages.push({ tone: 'warn', text: `${d.tag}: cả hai cuộn cùng có điện, ưu tiên cuộn A.`, deviceId: id });
        st = { active: a || b, label: a ? 'Cuộn A hút' : b ? 'Cuộn B hút' : d.type === 'solenoid' ? 'Cuộn nhả' : 'Vị trí thường', tone: a || b ? 'ok' : 'info' };
        break;
      }
      case 'cyl_single':
      case 'cyl_double':
      case 'cyl_rodless': {
        const ext = !!sim.cyl[id];
        st = { active: ext, label: ext ? 'Duỗi ra' : 'Thu về', tone: ext ? 'ok' : 'info' };
        break;
      }
      case 'proximity':
      case 'photo':
      case 'level':
      case 'laser': {
        const k = detectorKind(d);
        const det = !!sim.inputs[id];
        const words: Record<string, [string, string]> = {
          proximity: ['Có vật', 'Không có vật'], photo: ['Có vật (che sáng)', 'Không có vật'],
          level: ['Có nước', 'Cạn'], laser: ['Có vật', 'Không có vật'],
        };
        const powered = detectorPowered(project, net, d);
        if (k.analog) messages.push({ tone: 'warn', text: `${d.tag}: ngõ ra tương tự (${d.params.kind}) chưa mô phỏng; chỉ ngõ ra PNP/NPN mới hoạt động.`, deviceId: id });
        else if (!powered && termInfo(project, net, net.of.get(pinKey({ deviceId: id, pinId: 'BN' }))).length + termInfo(project, net, net.of.get(pinKey({ deviceId: id, pinId: 'BU' }))).length > 0)
          messages.push({ tone: 'warn', text: `${d.tag}: nguồn cấp không đúng (cần 10-30 V DC giữa BN và BU), ngõ ra không làm việc.`, deviceId: id });
        const out = !!sim.coils[id];
        st = { active: det, label: `${words[d.type][det ? 0 : 1]}${powered ? (out ? ' · ngõ ra ON' : ' · ngõ ra OFF') : ' · chưa có nguồn'}`, tone: det ? 'ok' : 'info', flags: { pwr: powered, out } };
        break;
      }
      case 'pressure_sw': {
        const hi = !!sim.inputs[id];
        st = { active: hi, label: hi ? `Đủ áp (≥ ${num(d.params.setpoint, 6)} bar): COM-NO đóng` : `Thấp áp: COM-NC đóng`, tone: hi ? 'ok' : 'info' };
        break;
      }
      case 'cylsensor': {
        const on = !!sim.coils[id];
        if (!String(d.params.cylinder ?? '').trim())
          messages.push({ tone: 'warn', text: `${d.tag}: chưa nhập "Gắn với xi lanh" (ký hiệu xi lanh, ví dụ MA1) nên cảm biến luôn ở trạng thái không phát hiện.`, deviceId: id });
        st = { active: on, label: on ? 'Phát hiện' : 'Không', tone: on ? 'ok' : 'info' };
        break;
      }
      case 'airgauge': {
        const has = airPressure(project, net)({ deviceId: id, pinId: 'IN' });
        st = { active: has, label: has ? 'Có áp' : 'Không áp', tone: has ? 'ok' : 'info' };
        break;
      }
      case 'voltmeter':
      case 'freqmeter': {
        const dcv = d.type === 'voltmeter' ? dcOf(project, net).between(id, '1', '2') : null;
        const v: ReturnType<typeof voltageBetween> = dcv !== null ? { v: Math.abs(dcv), kind: 'DC', pa: 'DC+', pb: 'DC-' } : voltageBetween(project, net, net.of.get(pinKey({ deviceId: id, pinId: '1' })), net.of.get(pinKey({ deviceId: id, pinId: '2' })));
        if (!v) {
          st = { active: false, label: 'Chưa đo được', tone: 'info' };
          break;
        }
        if (d.type === 'freqmeter') {
          const t = termInfo(project, net, net.of.get(pinKey({ deviceId: id, pinId: '1' })))[0];
          st = v.kind === 'AC' ? { active: true, label: `${num(t.src.params.freq, 50).toFixed(1)} Hz`, tone: 'ok', angle: -50 + 100 * Math.max(0, Math.min(1.08, num(t.src.params.freq, 50) / Math.max(1e-6, num(d.params.range, 100)))) } : { active: false, label: 'DC (0 Hz)', tone: 'info', angle: -50 };
          break;
        }
        const want = String(d.params.kind ?? 'AC');
        const over = v.v > num(d.params.range, 500);
        if (want !== v.kind) messages.push({ tone: 'warn', text: `${d.tag}: volt kế đặt ${want} nhưng điện áp đo là ${v.kind}; số đọc không đúng.`, deviceId: id });
        if (over) messages.push({ tone: 'warn', text: `${d.tag}: ${Math.round(v.v)} V vượt thang đo ${num(d.params.range, 500)} V.`, deviceId: id });
        st = {
          active: true,
          label: want !== v.kind ? `Sai loại (${v.kind})` : over ? 'Quá thang' : `${Math.round(v.v * 10) / 10} V ${v.kind}`,
          tone: want !== v.kind || over ? 'warn' : 'ok',
          angle: -50 + 100 * Math.max(0, Math.min(1.08, v.v / Math.max(1e-6, num(d.params.range, 500)))),
        };
        break;
      }
      case 'plc': {
        const powered = plcPowered(project, net, d);
        const prog = compile(plcProgramText(d, String(d.params.program ?? '')));
        const { on: rawOn, bad, common } = plcInputs(project, net, d);
        const { nIn: ownIn, nOut: ownOut } = plcIO(d);
        const nOut = plcSpan(project, d).totalOut;
        const outIdx = Array.from({ length: nOut }, (_, n) => n);
        const wdtFault = powered && plcWdtFault(d, prog);
        const stopped = powered && (!!sim.inputs[`${id}#stop`] || wdtFault);
        if (wdtFault) messages.push({ tone: 'error', cat: 'device', deviceId: id, text: `${d.tag}: LỖI WATCHDOG, thời gian quét ước tính ${plcScanMs(prog)} ms vượt giá trị đặt ${num(d.params.wdt, 0)} ms. PLC dừng, ngõ ra ngắt. Rút ngắn chương trình hoặc tăng thời gian watchdog.` });
        const fI = (n: number) => !!sim.inputs[`${id}#fI${n}`];
        const fQ = (n: number) => !!sim.inputs[`${id}#fQ${n}`];
        const on0 = num(d.params.filter, 0) > 0 && powered ? rawOn.map((x, n) => sim.heat?.[`${id}#f${n}`] === undefined ? x : sim.heat[`${id}#f${n}`] === 1) : rawOn;
        const on = on0.map((x, n) => (powered && !stopped && fI(n) ? !!sim.inputs[`${id}#vI${n}`] : x));
        const v = sim.plc[id] ?? {};
        const outOn = (n: number) => !!v.RUN && (fQ(n) ? !!sim.inputs[`${id}#vQ${n}`] : !!v[`Q${n}`]);
        plcViews[id] = buildPlcView(id, prog, sim, v, powered ? (stopped ? 'STOP' : 'RUN') : 'OFF', on, outOn, fI, fQ, nOut, powered ? common : undefined, powered ? plcAnalogs(project, net, d) : [], prog.reads.length > 0 || prog.stmts.some((x) => x.kind === 'mbw'));
        const lim = String(d.params.outtype ?? '').startsWith('Transistor') ? 0.5 : 2;
        for (let n = 0; n < ownOut; n++) {
          const f = sim.trips?.[`${id}#Q${n}`];
          const I = an0Pin(project, sim, net, id, `Q${n}`);
          if (f) messages.push({ tone: 'error', cat: 'device', deviceId: id, text: `${d.tag}: ${f}. Thay PLC mới (nút "Thay thiết bị mới") sau khi sửa tải.` });
          else if (I > lim) messages.push({ tone: 'warn', cat: 'overload', deviceId: id, text: `${d.tag}: ngõ ra Q${n} mang ${I.toFixed(2)} A vượt giới hạn ${lim} A của ngõ ra ${lim === 2 ? 'rơ le' : 'transistor'}; nên dùng contactor/rơ le trung gian.` });
        }
        if (powered) {
          for (const e of prog.errors) messages.push({ tone: 'error', text: `${d.tag}: lỗi chương trình, ${e}.`, deviceId: id });
          if (prog.stmts.length === 0 && prog.errors.length === 0)
            messages.push({ tone: 'info', text: `${d.tag}: chưa có chương trình, các ngõ ra Q đều ngắt. Chọn PLC rồi nhập chương trình ở ô "Chương trình".`, deviceId: id });
          if (bad.length)
            messages.push({ tone: 'warn', text: `${d.tag}: ngõ vào ${bad.join(', ')} có điện áp ngoài khoảng/loại đọc được (xoay chiều 100-265 V hoặc một chiều 12-30 V) nên coi là không tác động.`, deviceId: id });
        } else if (['L', 'N'].some((p) => termInfo(project, net, net.of.get(pinKey({ deviceId: id, pinId: p }))).length > 0)) {
          messages.push({ tone: 'warn', text: `${d.tag}: nguồn cấp không khớp "${d.params.supply}": PLC không chạy.`, deviceId: id });
        }
        const bits = (a: boolean[]) => a.map((x) => (x ? '1' : '0')).join('');
        st = {
          active: powered,
          label: !powered ? 'Không điện' : stopped ? 'STOP  (chương trình dừng, mọi ngõ ra Q ngắt)' : `RUN  I:${bits(on)}  Q:${bits(outIdx.map(outOn))}${[...on.keys(), ...outIdx].some((n) => fI(n) || fQ(n)) ? '  (đang ép)' : ''}`,
          tone: powered ? (prog.errors.length ? 'error' : stopped ? 'warn' : 'ok') : 'info',
          bits: powered ? [...on.slice(0, ownIn), ...outIdx.slice(0, ownOut).map(outOn)] : undefined,
          flags: { pwr: powered, run: powered && !stopped && prog.errors.length === 0, stop: powered && stopped, err: powered && (prog.errors.length > 0 || !!wdtFault) },
        };
        break;
      }
      case 'plcx': {
        const host = hostOf(project, d);
        const io = plcIO(d);
        const ex = host ? plcExpansions(project, host).find((e) => e.dev.id === id) : undefined;
        const run = !!(host && sim.plc[host.id]?.RUN);
        if (!host) {
          messages.push({ tone: 'warn', deviceId: id, text: `${d.tag}: chưa có PLC chủ. Đặt thông số "PLC chủ" bằng ký hiệu của một PLC trong dự án.` });
          st = { active: false, label: 'Chưa gắn PLC chủ', tone: 'warn' };
        } else {
          const range = (base: number, n: number, p: string) => (n ? `${p}${base}-${p}${base + n - 1}` : '');
          const where = [range(ex?.baseIn ?? 0, io.nIn, 'I'), range(ex?.baseOut ?? 0, io.nOut, 'Q')].filter(Boolean).join('  ');
          const outs = Array.from({ length: io.nOut }, (_, n) => !!sim.plc[id]?.[`Q${n}`]);
          if (d.type === 'plcx_485') {
            const role = mbRole(d);
            const mb = sim.plc[host.id]?.MBOK;
            st = {
              active: run,
              label: `${run ? 'RUN' : 'Chờ PLC chủ'}  RS485 ${role === 'Master' ? 'chủ' : `tớ #${num(d.params.addr, 1)}`} ${mbBaud(d)} baud${role === 'Master' && run ? (mb ? '  · Modbus OK' : '  · chưa có trao đổi') : ''}`,
              tone: run ? 'ok' : 'info',
            };
            break;
          }
          if (d.type === 'plcx_ai4') {
            const mods = plcExpansions(project, host).filter((e) => e.dev.type === 'plcx_ai4');
            const k = mods.findIndex((e) => e.dev.id === id) * 4;
            const all = plcAnalogs(project, net, host);
            const mine = all.slice(k, k + 4);
            mine.forEach((a, n) => {
              if (a.over) messages.push({ tone: 'warn', deviceId: id, text: `${d.tag}: AI${n} nhận ${a.volts.toFixed(1)} V, ngoài thang 0-10 V; giá trị số bị chặn ở 0 hoặc 4095.` });
            });
            st = { active: run, label: `${run ? 'RUN' : 'Chờ PLC chủ'}  AI${k}-AI${k + 3}: ${mine.map((a) => a.volts.toFixed(1)).join(' / ')} V`, tone: run ? 'ok' : 'info' };
            break;
          }
          st = { active: run, label: `${run ? 'RUN' : 'Chờ PLC chủ'}  ${host.tag}: ${where}`, tone: run ? 'ok' : 'info', bits: run ? outs : undefined };
        }
        break;
      }
      default:
        break;
    }
    if (st) status[id] = st;
  }

  // Dòng điện, công suất, bảo vệ tự nhảy.
  const an = analyse(project, sim, net);
  const rep = an.flow.report;
  for (const [id, l] of Object.entries(rep.loads)) {
    const base: DeviceStatus = status[id] ?? { active: true, label: 'Có điện', tone: 'info' };
    status[id] = { ...base, amps: l.amps, watts: l.watts, va: l.va, pf: l.pf, starting: l.starting };
  }
  for (const id of project.order) {
    const d = project.devices[id];
    if (/^motor/.test(kindOf(d.type)) && status[id]) {
      if (isFailed(sim, id)) status[id] = { active: false, label: 'HỎNG – cuộn dây cháy, cần thay động cơ', tone: 'error', flags: { fail: true }, rpm: 0 };
      else if (status[id].active) {
        const k = kindOf(d.type);
        const m3 = k === 'motor3' || k === 'motor3_kdb' || k === 'motor_2speed';
        if (isJam(d)) status[id] = { ...status[id], label: 'KẸT RÔTO – không quay, dòng rất lớn', tone: 'error', speed: 0, rpm: 0, flags: { jam: true } };
        else if (m3 && k !== 'motor_2speed' && !status[id].label.includes('Hz')) {
          const rpm = status[id].rpm ?? motorRpm(sim, d, 50, 1);
          status[id] = { ...status[id], rpm, label: `${status[id].label} · ${rpm} vg/ph` };
        }
      }
      const hx = sim.i2t?.[`m:${id}`];
      if (hx && hx > 0.35 && !isFailed(sim, id))
        messages.push({ cat: 'protect', tone: hx > 0.5 ? 'error' : 'warn', deviceId: id, text: `${d.tag}: cuộn dây đang nóng lên (${Math.round(Math.min(1, hx) * 100)} % mức chịu nhiệt). Nếu quá tải hoặc kẹt rôto tiếp tục mà rơ le nhiệt không cắt, động cơ sẽ cháy.` });
    }
    const I = rep.device[id];
    if (I !== undefined && status[id] && status[id].amps === undefined) status[id] = { ...status[id], amps: I };
    const tr = sim.trips?.[id];
    if (tr && status[id]) {
      status[id] = { ...status[id], trip: tr };
      if (tr.startsWith('HỎNG')) {
        messages.push({ cat: 'protect', tone: 'error', deviceId: id, text: `${d.tag} ${tr}. ${/^motor/.test(kindOf(d.type)) ? `Động cơ không chạy được nữa: tìm nguyên nhân (quá tải, kẹt rôto, thiếu rơ le nhiệt hoặc đặt sai dòng) rồi thay động cơ.` : isBreaker(d.type)
          ? `Thiết bị không thao tác được nữa: thiết bị phía trước (nguồn) phải cắt thay, rồi thay ${d.tag} bằng thiết bị có Icu lớn hơn dòng ngắn mạch.`
          : `Thay ${d.tag} bằng thiết bị mới (nút "Thay thiết bị mới" ở bảng thuộc tính) sau khi tìm ra nguyên nhân.`}` });
      } else
      messages.push({
        cat: 'protect', tone: 'error', deviceId: id,
        text: `${d.tag} đã nhảy: ${tr}. Sau khi sửa sự cố, reset thiết bị (${d.type === 'vfd' || d.type === 'softstart' ? 'bấm "Reset lỗi"' : d.type === 'thermal' ? 'bấm RESET' : kindOf(d.type) === 'fuse' ? 'thay cầu chì' : 'đóng lại áp tô mát'}) để chạy lại.`,
      });
    }
    // Cảnh báo quá tải khi dòng vượt định mức nhưng thiết bị bảo vệ chưa kịp nhảy.
    if (isBreaker(d.type) && sim.inputs[id] && !tr && kindOf(d.type) !== 'rcd' && I !== undefined) {
      const In = kindOf(d.type) === 'mpcb' ? num(d.params.ir, 8) : num(d.params.rating, 32) * ambientFactor(d, kindOf(d.type));
      if (I > In * 1.13 && !(isLsi(d) && (kindOf(d.type) === 'mccb' || kindOf(d.type) === 'acb'))) {
        const t = d.type === 'mpcb' ? thermalTripTime(I / In, '10') : breakerTripTime(I / In);
        const left = Math.max(0, (1 - (sim.i2t[id] ?? 0)) * t);
        messages.push({
          cat: 'overload', tone: 'warn', deviceId: id,
          text: `${d.tag}: dòng ${I.toFixed(1)} A vượt định mức ${In} A${d.params.autoTrip === 'Tắt' ? ' (tự nhảy đang tắt)' : `; nếu kéo dài sẽ nhảy sau khoảng ${left < 10 ? left.toFixed(1) : Math.round(left)} s`}.`,
        });
      }
    }
  }
  // Dòng rò sát ngưỡng RCD (từ 50 % IΔn thiết bị có thể nhảy ngoài ý muốn) và hiệu chỉnh nhiệt độ môi trường.
  for (const id of project.order) {
    const d = project.devices[id];
    const k = kindOf(d.type);
    if ((k === 'rcd' || k === 'rcbo') && sim.inputs[id] && !sim.trips?.[id]) {
      const leak = an.flow.earthLeak[id] ?? 0;
      const lim = num(d.params.trip, 30) / 1000;
      if (leak >= 0.5 * lim && leak < lim)
        messages.push({ cat: 'protect', tone: 'warn', deviceId: id, text: `${d.tag}: dòng rò ${leak.toFixed(3)} A đã bằng ${Math.round((leak / lim) * 100)} % ngưỡng ${num(d.params.trip, 30)} mA. Theo tiêu chuẩn RCD không được nhảy dưới 50 % IΔn nhưng từ mức này có thể nhảy ngoài ý muốn; kiểm tra cách điện tải.` });
    }
    if ((k === 'mcb' || k === 'mccb' || k === 'acb') && sim.time === 0) {
      const f = ambientFactor(d, k);
      if (Math.abs(f - 1) > 0.02) messages.push({ cat: 'protect', tone: 'info', deviceId: id, text: `${d.tag}: nhiệt độ môi trường ${num(d.params.ambient, k === 'mcb' ? 30 : 40)} °C nên dòng định mức nhiệt hiệu dụng ≈ ${(f * 100).toFixed(0)} % (${(num(d.params.rating, 32) * f).toFixed(1)} A).` });
    }
  }
  // Mạch một chiều: điện áp, dòng và cảnh báo từ bộ giải điện thế nút.
  const dc = dcOf(project, net);
  if (dc.active) {
    for (const id of dc.devices) {
      const d = project.devices[id];
      const V = dc.devV[id];
      const src = dc.elems.find((e) => e.dev === id && e.kind === 'source');
      const base: DeviceStatus = status[id] ?? { active: true, label: src ? `${(src.v).toFixed(1)} V DC` : 'Có điện', tone: 'info' };
      const next: DeviceStatus = { ...base };
      if (src) {
        next.amps = Math.abs(src.i);
        next.volts = src.v;
        next.watts = Math.abs(src.i * src.v);
      } else next.volts = V ?? 0;
      if (!next.amps && dc.devI[id] > 0) next.amps = dc.devI[id];
      if (d && typeof next.amps === 'number' && next.amps < 1e-6) next.amps = 0;
      if (d && (d.type === 'led' || d.type === 'diode' || d.type === 'zener')) {
        const on = (dc.devI[id] ?? 0) > (d.type === 'led' ? 0.0005 : 1e-6);
        next.active = on;
        next.label = d.type === 'led' ? (on ? 'Sáng' : 'Tắt') : on ? 'Dẫn' : 'Khoá';
        next.tone = on ? 'ok' : 'info';
      } else if (d && (d.type === 'resistor' || d.type === 'pot')) {
        next.active = (dc.devI[id] ?? 0) > 1e-6;
        next.label = next.active ? 'Có dòng' : 'Không dòng';
      }
      status[id] = next;
    }
    for (const m of dc.messages) if (!(m.cat === 'short' && found.texts.length > 0)) messages.push(m);
  }
  // Số đọc thiết bị đo: ampe kế (dòng thật), watt kế (công suất), đồng hồ cos φ.
  for (const id of project.order) {
    const d = project.devices[id];
    if (d.type !== 'ammeter' && d.type !== 'wattmeter' && d.type !== 'cosphi') continue;
    const ctl = d.type === 'ammeter' ? ['1', '2'] : ['I*', 'I'];
    const wired = ctl.every((p) => project.connections.some((c) => [c.from, c.to].some((r) => r.deviceId === id && r.pinId === p)));
    const I = rep.device[id] ?? 0;
    const dcAm = d.type === 'ammeter' && dcOf(project, net).devices.has(id);
    const hasLive = dcAm || ctl.some((p) => termInfo(project, net, net.of.get(pinKey({ deviceId: id, pinId: p }))).length > 0);
    if (!wired) {
      status[id] = { active: false, label: 'Chưa đấu dây', tone: 'info', amps: null };
      messages.push({ cat: 'measure', tone: 'warn', deviceId: id, text: `${d.tag}: chưa đấu đủ hai đầu ${ctl.join(' và ')}; mắc ${d.type === 'ammeter' ? 'ampe kế nối tiếp với tải' : 'cuộn dòng nối tiếp với tải'} để có số đọc.` });
      continue;
    }
    if (!hasLive) {
      status[id] = { active: false, label: 'Không có điện', tone: 'info', amps: null };
      continue;
    }
    if (d.type === 'ammeter') {
      const t = termInfo(project, net, net.of.get(pinKey({ deviceId: id, pinId: '1' })))[0];
      const kind = dcAm || (t && (t.cls === 'DC+' || t.cls === 'DC-')) ? 'DC' : 'AC';
      const want = String(d.params.kind ?? 'AC');
      const range = num(d.params.range, 10);
      if (want !== kind) {
        messages.push({ cat: 'measure', tone: 'warn', deviceId: id, text: `${d.tag}: ampe kế đặt ${want} nhưng mạch là ${kind}; số đọc không đúng.` });
        status[id] = { active: true, label: `Sai loại (${kind})`, tone: 'warn', amps: I };
      } else if (I > range) {
        messages.push({ cat: 'measure', tone: 'warn', deviceId: id, text: `${d.tag}: dòng ${I.toFixed(2)} A vượt thang đo ${range} A. Tăng thang đo hoặc dùng biến dòng.` });
        status[id] = { active: true, label: 'Quá thang', tone: 'warn', amps: I, angle: 58 };
      } else {
        status[id] = { active: true, label: dcAm && I < 1 ? `${(I * 1000).toFixed(I * 1000 < 10 ? 2 : 1)} mA` : `${I < 10 ? I.toFixed(2) : I.toFixed(1)} A`, tone: 'ok', amps: I, angle: -50 + 100 * Math.max(0, Math.min(1.08, I / Math.max(1e-6, range))) };
      }
      continue;
    }
    // watt kế / cos φ: cần cuộn áp U*-U nối vào điện áp thật.
    const v = voltageBetween(project, net, net.of.get(pinKey({ deviceId: id, pinId: 'U*' })), net.of.get(pinKey({ deviceId: id, pinId: 'U' })));
    if (!v) {
      status[id] = { active: false, label: 'Thiếu cuộn áp', tone: 'warn', amps: I };
      messages.push({ cat: 'measure', tone: 'warn', deviceId: id, text: `${d.tag}: cuộn áp U*-U chưa nối vào hai điểm có điện áp nên không có số đọc. Nối U* vào cùng pha với I* và U vào dây trung tính (hoặc pha còn lại).` });
      continue;
    }
    const pw = rep.power[id];
    if (!pw || I <= 0) {
      status[id] = { active: true, label: d.type === 'wattmeter' ? '0 W' : '--', tone: 'info', amps: I, watts: 0, pf: undefined };
      continue;
    }
    const k = String(d.params.phases ?? '1 pha') === '3 pha' ? 3 : 1; // 3 pha: giả định tải đối xứng, nhân 3 số đọc một pha
    const P = pw.p * k;
    const pf = pw.s > 0 ? pw.p / pw.s : 1;
    if (d.type === 'wattmeter') {
      status[id] = { active: true, label: P >= 1000 ? `${(P / 1000).toFixed(2)} kW` : `${Math.round(P)} W`, tone: 'ok', amps: I, watts: P, pf, angle: -50 + 100 * Math.max(0, Math.min(1.08, P / Math.max(1e-6, num(d.params.voltage, 380) * num(d.params.current, 5) * (k === 3 ? 1.732 : 1)))) };
      if (k === 1 && termInfo(project, net, net.of.get(pinKey({ deviceId: id, pinId: 'I*' })))[0]?.src.type === 'source_ac3' && pw.s > 0 && (rep.loads && Object.values(rep.loads).some((l) => l.watts > 0)))
        messages.push({ cat: 'measure', tone: 'info', deviceId: id, text: `${d.tag}: đang đặt "1 pha" nên chỉ đo công suất của một dây pha. Đặt "3 pha" để đọc tổng công suất (giả định tải đối xứng).` });
    } else {
      status[id] = { active: true, label: `cos φ = ${pf.toFixed(2)}`, tone: 'ok', amps: I, pf, angle: -50 + 100 * Math.max(0, Math.min(1, pf)) };
    }
  }
  for (const id of rep.unknown)
    messages.push({ cat: 'measure', tone: 'info', deviceId: id, text: `${project.devices[id].tag}: dòng và công suất của thiết bị này chưa mô phỏng (chưa mô phỏng).` });

  if (sim.oscillating && !shorted)
    messages.push({ tone: 'warn', text: 'Mạch không ổn định: cuộn dây liên tục hút/nhả (ví dụ tiếp điểm thường đóng của chính nó nằm trước cuộn dây). Kiểm tra lại cách đấu.' });

  const unsupported = new Set<string>();
  for (const id of project.order) {
    const t = project.devices[id].type;
    if (!SIMULATED.has(kindOf(t))) unsupported.add(getDef(t).name);
  }
  if (project.order.some((id) => ['valve32', 'valve52', 'valve53', 'cyl_single', 'cyl_double', 'cyl_rodless', 'compressor'].includes(project.devices[id].type)))
    messages.push({
      tone: 'info',
      text: 'Khí nén chỉ mô phỏng có áp / không áp và vị trí xi lanh tức thời (duỗi / thu). Không tính áp suất, lưu lượng, tốc độ hay tác dụng của van tiết lưu.',
    });
  if (unsupported.size)
    messages.push({ tone: 'info', text: `Chưa mô phỏng hành vi của: ${[...unsupported].join(', ')}. Các thiết bị này chỉ vẽ, nối dây và lưu thông số, không dẫn điện trong mô phỏng.` });

  // Dòng chảy qua từng nút: lấy dòng lớn nhất của các thiết bị có chân nằm trên nút đó.
  const flowOf = new Map<number, number>();
  for (const id of project.order) {
    const a = status[id]?.amps;
    if (!(typeof a === 'number' && a > 0.001)) continue;
    for (const pin of getDef(project.devices[id].type).pins) {
      const cmp = net.of.get(pinKey({ deviceId: id, pinId: pin.id }));
      if (cmp !== undefined) flowOf.set(cmp, Math.max(flowOf.get(cmp) ?? 0, a));
    }
  }
  // Màu dây theo pha của thành phần chứa nó.
  const wires: SimResult['wires'] = {};
  for (const c of project.connections) {
    const comp = net.of.get(pinKey(c.from));
    const infos = termInfo(project, net, comp);
    const short = comp !== undefined && shortComps.has(comp);
    const phase: Phase = infos.length >= 1 ? infos[0].cls : 'none';
    wires[c.id] = { phase, live: infos.length > 0, short, flow: comp !== undefined ? flowOf.get(comp) ?? 0 : 0 };
    const vf = dc.active ? dc.pinV.get(pinKey(c.from)) : undefined;
    if (vf !== undefined) {
      const iw = Math.max(dc.pinI[pinKey(c.from)] ?? 0, dc.pinI[pinKey(c.to)] ?? 0);
      wires[c.id] = { phase: vf > 0.5 ? 'DC+' : 'DC-', live: true, short, flow: iw, volts: vf, amps: iw };
    }
  }
  // Sụt áp trên dây có khai báo tiết diện và chiều dài: ΔU = I · ρ · L / S (đồng, ρ = 0,0175 Ω·mm²/m, một ruột dẫn).
  for (const c of project.connections) {
    if (!c.section || !c.length) continue;
    const i = Math.max(rep.pins[pinKey(c.from)] ?? 0, rep.pins[pinKey(c.to)] ?? 0);
    if (i <= 0) continue;
    const drop = (i * 0.0175 * c.length) / c.section;
    rep.drops[c.id] = drop;
    const ref = termInfo(project, net, net.of.get(pinKey(c.from)))[0];
    const vref = ref ? (ref.src.type === 'source_ac3' && isHotPhase(ref.cls) ? num(ref.src.params.voltage, 380) / SQRT3 : num(ref.src.params.voltage, 220)) : 0;
    if (vref > 0 && drop / vref > 0.05)
      messages.push({
        cat: 'measure', tone: 'warn',
        text: `Dây ${endName(project, c.from)} → ${endName(project, c.to)}: sụt áp ${drop.toFixed(1)} V (${((drop / vref) * 100).toFixed(1)} %) vượt 5 %. Tăng tiết diện dây hoặc giảm chiều dài.`,
      });
  }
  const hasSource =
    sourceTerminals(project).length > 0 || [...project.order].some((i) => ['transformer', 'psu', 'rectifier'].includes(project.devices[i].type));
  if (!messages.some((m) => m.tone === 'error') && !hasSource)
    messages.push({ tone: 'warn', text: 'Chưa có nguồn cấp: mạch chưa có nguồn. Thêm nguồn 3 pha, 1 pha hoặc một chiều rồi nối dây.' });

  // Chạm đất: thành phần nối có dây PE lẫn dây mang điện (không tính khi đã báo ngắn mạch).
  const earthFaults: string[] = [];
  for (const [comp, terms] of net.terms) {
    if (shortComps.has(comp)) continue;
    const hasPE = terms.some((t) => t.cls === 'PE');
    const live = terms.find((t) => ['L1', 'L2', 'L3', 'L', 'DC+'].includes(t.cls));
    if (hasPE && live) earthFaults.push(`Chạm đất: ${live.src.tag}.${live.pin} (${live.cls}) đang nối với dây PE – vỏ thiết bị có thể mang điện.`);
  }
  const powerAt = (deviceId: string, pinId: string) => termInfo(project, net, net.of.get(pinKey({ deviceId, pinId }))).length > 0;
  const diag = diagnose({ project, sim, status, messages, wires, powerAt, earthFaults, shorted, hasSource });
  // Băng tải vừa có động cơ 3 pha vừa có phần 24 V DC: giữ dòng, công suất của động cơ (phần DC không được ghi đè).
  for (const id of project.order) {
    const l = isBelt(project.devices[id].type) ? rep.loads[id] : undefined;
    if (l && diag.status[id]) diag.status[id] = { ...diag.status[id], amps: l.amps, watts: l.watts, va: l.va, pf: l.pf };
  }
  return { status: diag.status, wires, messages: diag.messages, shorted, currents: rep, plc: Object.keys(plcViews).length ? plcViews : undefined };
}

function hasAnyPower(project: CircuitProject, net: Net, d: DeviceInstance): boolean {
  return ['U1', 'V1', 'W1'].some((p) => termInfo(project, net, net.of.get(pinKey({ deviceId: d.id, pinId: p }))).length > 0);
}

/** Rơ-le nhiệt đặt "Tự động sau khi nguội": nhảy xong nguội đủ thời gian thì tự trả về. */
const autoResetOn = (d: DeviceInstance) => d.type === 'thermal' && d.params.autoTrip === 'Theo dòng thật' && String(d.params.reset ?? '').startsWith('Tự động');
function autoReset(project: CircuitProject, sim: SimState, dt: number): SimState {
  const list = project.order.filter((id) => autoResetOn(project.devices[id]) && sim.inputs[id] && sim.trips?.[id]);
  if (list.length === 0 || dt <= 0) return sim;
  const heat = { ...sim.heat };
  const inputs = { ...sim.inputs };
  const trips = { ...sim.trips };
  for (const id of list) {
    const h = (heat[id] ?? 0) + dt;
    if (h >= num(project.devices[id].params.coolTime, 30)) {
      inputs[id] = false;
      delete trips[id];
      heat[id] = 0;
    } else heat[id] = h;
  }
  return { ...sim, heat, inputs, trips };
}

/** Kiểu cũ: rơ-le nhiệt tích nhiệt theo thời gian có điện, không xét dòng. */
const autoTrip = (d: DeviceInstance) => d.type === 'thermal' && d.params.autoTrip === 'Bật';
/** Kiểu mới: rơ-le nhiệt nhảy theo dòng điện thật tính được. */
const currentTrip = (d: DeviceInstance) => d.type === 'thermal' && d.params.autoTrip === 'Theo dòng thật';

/**
 * Rơ-le nhiệt "tự nhảy" (mô phỏng): tích nhiệt khi đầu vào có điện liên tục, nguội dần khi mất điện,
 * và nhảy khi tích đủ thời gian đặt. Không tính dòng điện thật nên đây chỉ là mô phỏng quá tải theo thời gian.
 */
function heatUp(project: CircuitProject, sim: SimState, dt: number): SimState {
  const list = project.order.filter((id) => autoTrip(project.devices[id]));
  if (list.length === 0) return sim;
  const net = buildNet(project, sim);
  const heat = { ...sim.heat };
  const inputs = { ...sim.inputs };
  for (const id of list) {
    const d = project.devices[id];
    const live = termInfo(project, net, net.of.get(pinKey({ deviceId: id, pinId: '1' }))).length > 0 && !inputs[id];
    const h = Math.max(0, (heat[id] ?? 0) + (live ? dt : -dt));
    if (h >= num(d.params.tripAfter, 10)) {
      inputs[id] = true;
      heat[id] = 0;
    } else heat[id] = h;
  }
  return { ...sim, heat, inputs };
}

/** Còn cần cập nhật theo thời gian không (bộ định thời đang đếm hoặc rơ-le nhiệt đang nóng lên). */
export function needsTick(project: CircuitProject, sim: SimState): boolean {
  if (project.order.some((id) => {
    const d = project.devices[id];
    if (!isBelt(d.type)) return false;
    const b = sim.belt?.[id];
    return beltCfg(d).autofeed > 0 || (!!b && (Math.abs(b.v) > 1e-4 || b.tv !== 0 || b.slide || (b.p ?? 0) > 0 && (b.p ?? 0) < 1 || (b.branch?.length ?? 0) > 0 && Math.abs(b.v) > 0));
  })) return true;
  if (currentNeedsTick(project, sim)) return true;
  if (vfdNeedsTick(project, sim)) return true;
  if (motionNeedsTick(project, sim)) return true;
  if (project.order.some((id) => project.devices[id].type === 'timeswitch')) return true;
  if (project.order.some((id) => project.devices[id].type === 'pid') && project.order.some((id) => project.devices[id].type === 'temperature')) return true;
  if (project.order.some((id) => sim.heat?.[`${id}#T`] !== undefined)) return true;
  const timer = project.order.some((id) => {
    const d = project.devices[id];
    const t = sim.timers[id];
    if (kindOf(d.type) !== 'timer' || !t) return false;
    if (d.type === 'timer_twin') return t.powered && !twinPhase(d, t.elapsed).done;
    return d.params.mode === 'OFF-delay' ? !t.powered && t.out : t.powered && !t.out;
  });
  if (timer) return true;
  if (project.order.some((id) => project.devices[id].type === 'softstart' && ((sim.timers[id]?.powered && !sim.timers[id].out) || sim.heat?.[`${id}#dn`] !== undefined))) return true;
  const plcTimer = project.order.some((id) => {
    const d = project.devices[id];
    if (kindOf(d.type) !== 'plc') return false;
    return compile(plcProgramText(d, String(d.params.program ?? ''))).stmts.some((st) => {
      const t = st.timer && sim.timers[timerKey(id, st.target)];
      if (!t || !st.timer) return false;
      if (st.timer.mode === 'PULSE') return t.out;
      return st.timer.mode === 'OFF-delay' ? !t.powered && t.out : t.powered && !t.out;
    });
  });
  if (plcTimer) return true;
  // Bộ đếm tốc độ cao đang nhận xung: số đếm tăng theo thời gian.
  if (project.order.some((id) => Object.entries(sim.plc[id] ?? {}).some(([k, x]) => k.endsWith('#hz') && !!x))) return true;
  if (Object.keys(sim.heat ?? {}).some((k) => /#t\d$/.test(k))) return true; // ngõ vào PLC đang chờ lọc
  if (project.order.some((id) => autoResetOn(project.devices[id]) && sim.inputs[id] && sim.trips?.[id])) return true;
  const th = project.order.filter((id) => autoTrip(project.devices[id]));
  if (th.length === 0) return false;
  if (th.some((id) => (sim.heat[id] ?? 0) > 0)) return true;
  const net = buildNet(project, sim);
  return th.some(
    (id) => !sim.inputs[id] && termInfo(project, net, net.of.get(pinKey({ deviceId: id, pinId: '1' }))).length > 0,
  );
}

/** Một bước mô phỏng: trôi thời gian dt (giây) rồi ổn định lại. */
export function step(project: CircuitProject, sim: SimState, dt: number): SimState {
  return settle(project, sim, dt);
}
