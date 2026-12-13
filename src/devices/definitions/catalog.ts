import { centerAlong, defineDevice, type PinSpec } from '../build';
import type { CategoryId, DeviceDef, ParamDef, Shape } from '../../model/types';
import { body, groove, label, screwsBottom, screwsLeft, screwsRight, screwsTop } from '../parts2d';
import { ART, artBox } from '../art2d';
import { GOLD, INK, STEEL, STEEL_DK, box, line, path, rect, text } from '../shapes';

/**
 * Danh mục thiết bị khai báo dạng bảng: mỗi dòng là một thiết bị đầy đủ chân đấu nối, thông số riêng
 * và hình 2D + ký hiệu nguyên lý. Thiết bị nào chưa có mô phỏng thì chỉ vẽ và nối dây; bộ mô phỏng
 * sẽ báo rõ điều đó (xem `SIMULATED` trong simulation/engine.ts).
 */

interface Pins {
  t?: string[];
  b?: string[];
  l?: string[];
  r?: string[];
}

type SymFn = (w: number, h: number) => Shape[];

interface Entry {
  type: string;
  name: string;
  en: string;
  cat: CategoryId;
  prefix: string;
  pins: Pins;
  /** Chữ ký hiệu trong khung nguyên lý. */
  sym: string;
  params?: ParamDef[];
  specs?: [string, string][];
  desc: string;
  /** Ký hiệu nguyên lý riêng cho linh kiện hai chân. */
  draw?: SymFn;
  /** Ô (slot) riêng cho các chân cạnh trên, khi không đặt liên tiếp từ ô 0. */
  tSlots?: number[];
  /** Kích thước ký hiệu nguyên lý riêng (mặc định tính theo số chân). */
  sch?: { w: number; h: number };
}

const num = (key: string, label: string, def: number, unit?: string, min = 0): ParamDef => ({
  key,
  label,
  kind: 'number',
  default: def,
  unit,
  min,
});
const sel = (key: string, label: string, options: string[]): ParamDef => ({
  key,
  label,
  kind: 'select',
  default: options[0],
  options: [...new Set(options)],
});
const V = (v = 220) => num('voltage', 'Điện áp định mức', v, 'V');
const I = (a = 10) => num('current', 'Dòng điện định mức', a, 'A');
const P = (kw = 1.5) => num('power', 'Công suất', kw, 'kW');
const PH = (def = '3 pha') => sel('phases', 'Số pha', def === '3 pha' ? ['3 pha', '1 pha'] : ['1 pha', '3 pha']);
const POLES = (n = '3P') => sel('poles', 'Số cực', n === '3P' ? ['3P', '4P', '2P', '1P'] : [n, '1P', '2P', '3P', '4P']);
const COIL = () => sel('coilVoltage', 'Điện áp cuộn dây', ['220 V AC', '24 V DC', '24 V AC', '110 V AC', '380 V AC']);

const CAT_COLOR: Partial<Record<CategoryId, string>> = {
  protect: '#4a4f58',
  operator: '#3b3f47',
  drive: '#36445a',
  sensor: '#34504a',
  power: '#4a4338',
  electronic: '#2f4a3a',
  meter: '#4a3d55',
  pneumatic: '#2f4a5a',
  wiring: '#4a4a3a',
  automation: '#3a3f55',
  hydraulic: '#553a3a',
};

const E: Entry[] = [];
const add = (e: Entry) => E.push(e);

/* ------------------------- Ký hiệu hai chân (điện tử) ------------------------- */
const wire2 = (a: number, b: number, w: number): Shape[] => [line(0, 20, a, 20), line(b, 20, w, 20)];
const rSym: SymFn = (w) => [...wire2(40, 80, w), rect(40, 10, 40, 20, { stroke: INK, sw: 2, fill: 'transparent' })];
const potSym: SymFn = (w) => [
  ...rSym(w, 40),
  line(60, 0, 60, 10, { stroke: INK, sw: 2 }),
  path('M55 6 L60 12 L65 6', { stroke: INK, sw: 2, fill: 'none' }),
];
const cSym: SymFn = (w) => [...wire2(55, 65, w), line(55, 6, 55, 34, { stroke: INK, sw: 2 }), line(65, 6, 65, 34, { stroke: INK, sw: 2 })];
const lSym: SymFn = (w) => [
  ...wire2(30, 90, w),
  path('M30 20 a10 10 0 0 1 20 0 a10 10 0 0 1 20 0 a10 10 0 0 1 20 0', { stroke: INK, sw: 2, fill: 'none' }),
];
const dSym: SymFn = (w) => [
  ...wire2(45, 75, w),
  path('M45 6 L45 34 L75 20 Z', { stroke: INK, sw: 2, fill: 'transparent' }),
  line(75, 6, 75, 34, { stroke: INK, sw: 2 }),
];
const zSym: SymFn = (w) => [
  ...wire2(45, 75, w),
  path('M45 6 L45 34 L75 20 Z', { stroke: INK, sw: 2, fill: 'transparent' }),
  path('M70 8 L75 6 L75 34 L80 32', { stroke: INK, sw: 2, fill: 'none' }),
];
const ledSym: SymFn = (w) => [
  ...dSym(w, 40),
  line(50, 12, 58, 3, { stroke: GOLD, sw: 1.5 }),
  line(60, 12, 68, 3, { stroke: GOLD, sw: 1.5 }),
];
const twoPin = { l: ['A'], r: ['B'] };
const SCH2 = { w: 120, h: 40 };

/* ------------------------------ A. Đóng cắt, bảo vệ, điều khiển ------------------------------ */
add({ type: 'relay_volt', name: 'Relay giám sát điện áp', en: 'voltage monitoring relay', cat: 'protect', prefix: 'KV', sym: 'U<>', pins: { t: ['L1', 'L2', 'L3'], r: ['11', '12', '14'] }, params: [V(380), num('low', 'Ngưỡng thấp', 80, '%'), num('high', 'Ngưỡng cao', 110, '%'), num('delay', 'Thời gian trễ', 2, 's')], desc: 'Đo điện áp nguồn và đổi trạng thái tiếp điểm 11-12/11-14 khi điện áp ra ngoài ngưỡng cao, thấp đã đặt.' });
add({ type: 'relay_curr', name: 'Relay giám sát dòng điện', en: 'current monitoring relay', cat: 'protect', prefix: 'KI', sym: 'I<>', pins: { t: ['A1', 'A2', 'P1', 'P2'], r: ['11', '12', '14'] }, params: [I(10), num('low', 'Ngưỡng thấp', 20, '%'), num('high', 'Ngưỡng cao', 110, '%'), num('delay', 'Thời gian trễ', 2, 's')], desc: 'Đo dòng điện qua P1-P2 và đổi trạng thái tiếp điểm khi dòng thấp hơn hoặc cao hơn ngưỡng.' });
add({ type: 'timer_multi', name: 'Timer đa chức năng', en: 'multifunction timer relay', cat: 'protect', prefix: 'KT', sym: 'KT', pins: { t: ['A1', 'A2'], b: ['15', '16', '18'] }, params: [COIL(), sel('mode', 'Chức năng', ['ON-delay', 'OFF-delay', 'Chu kỳ', 'Sao–tam giác', 'Xung một lần']), num('delay', 'Thời gian đặt', 5, 's'), num('range', 'Dải thời gian', 60, 's')], desc: 'Relay thời gian nhiều chế độ: trễ đóng, trễ nhả, chu kỳ, sao–tam giác, xung.' });
add({ type: 'ssr', name: 'SSR (relay bán dẫn)', en: 'solid state relay', cat: 'protect', prefix: 'KS', sym: 'SSR', pins: { t: ['3', '4'], b: ['1', '2'] }, params: [sel('control', 'Điện áp điều khiển', ['4-32 V DC', '90-280 V AC']), V(240), I(25)], desc: 'Đóng cắt tải bằng linh kiện bán dẫn, không có tiếp điểm cơ khí; điều khiển qua chân 3-4.' });
add({ type: 'safety_relay', name: 'Safety Relay', en: 'safety relay emergency stop module', cat: 'protect', prefix: 'KS', sym: 'SAFE', pins: { t: ['A1', 'A2'], l: ['S11', 'S12', 'S21', 'S22'], r: ['13', '14', '23', '24'] }, params: [COIL(), sel('reset', 'Kiểu reset', ['Thủ công', 'Tự động']), sel('channels', 'Số kênh', ['2 kênh', '1 kênh'])], desc: 'Giám sát mạch dừng khẩn cấp hai kênh; chỉ đóng các tiếp điểm an toàn khi cả hai kênh kín và đã reset.' });
add({ type: 'pulse_relay', name: 'Relay xung', en: 'impulse relay latching', cat: 'protect', prefix: 'KA', sym: 'KA↕', pins: { t: ['A1', 'A2'], b: ['11', '12', '14'] }, params: [COIL(), I(16)], desc: 'Mỗi xung vào cuộn dây làm tiếp điểm đổi trạng thái và giữ nguyên cho đến xung kế tiếp.' });
add({ type: 'rcd', name: 'RCCB / RCD', en: 'residual current device rccb rcd chống dòng rò', cat: 'protect', prefix: 'QR', sym: 'RCD', pins: { t: ['1', '3', '5', '7'], b: ['2', '4', '6', '8'] }, params: [POLES('4P'), I(40), num('trip', 'Dòng rò tác động', 30, 'mA'), sel('type', 'Loại', ['A', 'AC', 'B']), sel('delay', 'Thời gian cắt', ['Tức thời (loại G)', 'Loại S (chọn lọc, trễ)']), sel('autoTrip', 'Tự nhảy khi dòng rò (mô phỏng)', ['Bật', 'Tắt'])], desc: 'Cắt mạch khi dòng rò xuống đất vượt ngưỡng (không bảo vệ quá dòng).' });
add({ type: 'rcbo', name: 'RCBO', en: 'residual current breaker overcurrent rcbo', cat: 'protect', prefix: 'QR', sym: 'RCBO', pins: { t: ['1', '3', '5', '7'], b: ['2', '4', '6', '8'] }, params: [POLES('4P'), I(32), num('trip', 'Dòng rò tác động', 30, 'mA'), sel('curve', 'Đặc tính cắt', ['C', 'B', 'D']), num('icu', 'Khả năng cắt', 6, 'kA'), sel('delay', 'Thời gian cắt dòng rò', ['Tức thời (loại G)', 'Loại S (chọn lọc, trễ)']), sel('autoTrip', 'Tự nhảy (mô phỏng)', ['Bật', 'Tắt'])], desc: 'Kết hợp bảo vệ dòng rò và quá dòng, ngắn mạch trong một thiết bị.' });
add({ type: 'mpcb', name: 'MPCB (bảo vệ động cơ)', en: 'motor protection circuit breaker mpcb', cat: 'protect', prefix: 'QM', sym: 'MPCB', pins: { t: ['1', '3', '5'], b: ['2', '4', '6'] }, params: [num('irLow', 'Dải đặt thấp', 6.3, 'A'), num('irHigh', 'Dải đặt cao', 10, 'A'), num('ir', 'Dòng đặt', 8, 'A'), num('icu', 'Khả năng cắt', 50, 'kA'), sel('autoTrip', 'Tự nhảy khi quá dòng (mô phỏng)', ['Bật', 'Tắt'])], desc: 'Áp tô mát bảo vệ động cơ: quá tải điều chỉnh được và cắt ngắn mạch từ.' });
add({ type: 'spd', name: 'SPD (chống sét lan truyền)', en: 'surge protective device spd', cat: 'protect', prefix: 'FV', sym: 'SPD', pins: { t: ['L1', 'L2', 'L3', 'N'], b: ['PE'] }, params: [num('uc', 'Điện áp làm việc Uc', 275, 'V'), num('imax', 'Dòng xung Imax', 40, 'kA'), num('up', 'Mức bảo vệ Up', 1.5, 'kV'), sel('class', 'Cấp thử', ['Type 2', 'Type 1', 'Type 1+2'])], desc: 'Dẫn xung quá áp xuống đất để bảo vệ thiết bị phía sau.' });

/* ------------------------------ B. Nút nhấn, công tắc ------------------------------ */
add({ type: 'estop', name: 'Nút dừng khẩn cấp', en: 'emergency stop button e-stop', cat: 'operator', prefix: 'SB', sym: 'E-STOP', pins: { t: ['11', '12'], b: ['13', '14'] }, params: [sel('diameter', 'Đường kính nấm', ['40 mm', '30 mm', '22 mm']), sel('release', 'Nhả', ['Xoay', 'Kéo'])], desc: 'Nút nấm đỏ có khoá giữ: khi nhấn, tiếp điểm thường đóng 11-12 mở và tiếp điểm 13-14 đóng cho đến khi xoay nhả.' });
add({ type: 'selector3', name: 'Công tắc xoay 3 vị trí', en: 'three position selector switch', cat: 'operator', prefix: 'SA', sym: 'SA3', pins: { t: ['COM'], b: ['P1', 'P0', 'P2'] }, params: [sel('initial', 'Vị trí ban đầu', ['0', 'I', 'II']), sel('return', 'Kiểu', ['Giữ vị trí', 'Tự về giữa'])], desc: 'Công tắc xoay ba vị trí nối chân chung COM lần lượt với P1, P0 hoặc P2.' });
add({ type: 'cam', name: 'Cam Switch', en: 'cam switch rotary changeover', cat: 'operator', prefix: 'SA', sym: 'CAM', pins: { t: ['L1', 'L2', 'L3'], b: ['T1', 'T2', 'T3'] }, params: [sel('positions', 'Số vị trí', ['4', '2', '3', '6']), sel('poles', 'Số tầng', ['3 tầng', '1 tầng', '2 tầng']), I(20)], desc: 'Công tắc cam nhiều tầng, đổi chiều quay hoặc chọn chế độ bằng các vị trí xoay.' });

/* ------------------------------ C. Động cơ, truyền động ------------------------------ */
add({ type: 'servo', name: 'Servo Motor', en: 'servo motor', cat: 'drive', prefix: 'M', sym: 'SERVO', pins: { t: ['U', 'V', 'W', 'PE'], l: ['EA', 'EB', 'EZ', '5V', '0V'] }, params: [V(220), P(0.4), num('rpm', 'Tốc độ định mức', 3000, 'rpm'), num('torque', 'Mô-men định mức', 1.27, 'N·m'), num('ppr', 'Encoder', 2500, 'xung/vòng'), num('inertia', 'Quán tính rotor', 0.3, 'kg·cm²'), num('loadRatio', 'Tỉ lệ quán tính tải / rotor', 3)], desc: 'Động cơ servo có encoder phản hồi, cấp điện từ bộ điều khiển servo.' });
add({ type: 'stepper', name: 'Stepper Motor', en: 'stepper motor step', cat: 'drive', prefix: 'M', sym: 'STEP', pins: { t: ['A+', 'A-', 'B+', 'B-'] }, params: [V(24), I(2), num('angle', 'Góc bước', 1.8, '°'), num('torque', 'Mô-men giữ', 1.2, 'N·m'), num('maxRpm', 'Tốc độ tối đa không mất bước', 600, 'rpm'), num('inertia', 'Quán tính rotor + tải', 5, 'kg·cm²')], desc: 'Động cơ bước hai pha, quay từng bước theo xung từ bộ điều khiển.' });
const KMP = [COIL(), num('rating', 'Dòng định mức (AC-3)', 25, 'A', 1)];
const MAIN = ['A1', '1|1/L1', '3|3/L2', '5|5/L3', 'A2T|A2'];
const MAIN_B = ['2|2/T1', '4|4/T2', '6|6/T3', 'A2'];
add({ type: 'contactor_a', name: 'Contactor 3P + 1NO', en: 'contactor 3 cực tiếp điểm phụ NO khởi động từ', cat: 'protect', prefix: 'KM', sym: 'KM 3P', pins: { t: MAIN, b: MAIN_B, r: ['13|13NO', '14|14NO'] }, params: KMP, desc: 'Contactor 3 cực chính có 1 tiếp điểm phụ thường mở (13NO-14NO). Hút cuộn A1-A2 thì 1-2, 3-4, 5-6 và 13-14 cùng đóng. A2 có hai đầu nối (trên và dưới) thông nhau.' });
add({ type: 'contactor_b', name: 'Contactor 3P + 1NC', en: 'contactor 3 cực tiếp điểm phụ NC khởi động từ', cat: 'protect', prefix: 'KM', sym: 'KM 3P', pins: { t: MAIN, b: MAIN_B, r: ['21|21NC', '22|22NC'] }, params: KMP, desc: 'Contactor 3 cực chính có 1 tiếp điểm phụ thường đóng (21NC-22NC). Hút cuộn thì tiếp điểm chính đóng, 21-22 mở. A2 có hai đầu nối thông nhau.' });
add({ type: 'contactor_aux4', name: 'Contactor 3P + khối phụ 2NO 2NC', en: 'contactor 3 cực khối tiếp điểm phụ 4 tiếp điểm khởi động từ aux', cat: 'protect', prefix: 'KM', sym: 'KM 3P+AUX', pins: { t: MAIN, b: MAIN_B, l: ['13|13NO', '14|14NO', '23|23NO', '24|24NO'], r: ['31|31NC', '32|32NC', '41|41NC', '42|42NC'] }, params: KMP, desc: 'Contactor 3 cực lắp khối phụ 4 tiếp điểm: 2 NO (13-14, 23-24) và 2 NC (31-32, 41-42).' });
add({ type: 'contactor_4aux', name: 'Contactor 3P + 4 tiếp điểm phụ NO NC NC NO', en: 'contactor 3 cực 13 21 31 43 khối phụ 4 tiếp điểm vỏ đen khởi động từ', cat: 'protect', prefix: 'KM', sym: 'KM 3P+AUX', pins: { t: MAIN, b: MAIN_B, l: ['13|13NO', '21|21NC', '31|31NC', '43|43NO'], r: ['14|14NO', '22|22NC', '32|32NC', '44|44NO'] }, params: KMP, desc: 'Contactor 3 cực có 4 tiếp điểm phụ: NO 13-14, NC 21-22, NC 31-32, NO 43-44 (hàng trên 13NO 21NC 31NC 43NO, hàng dưới 14NO 22NC 32NC 44NO).' });
add({ type: 'contactor_blk', name: 'Contactor 3P vỏ đen + 4 tiếp điểm phụ', en: 'contactor ac black no nc 13 21 33 41 khởi động từ vỏ đen', cat: 'protect', prefix: 'KM', sym: 'KM 3P', pins: { t: ['A1', '1|1/L1', '3|3/L2', '5|5/L3', 'A2'], b: ['2|2/T1', '4|4/T2', '6|6/T3'], l: ['13|NO', '21|NC', '33|NO', '41|NC'], r: ['14|NO', '22|NC', '34|NO', '42|NC'] }, params: KMP, desc: 'Contactor 3 cực vỏ đen có 4 tiếp điểm phụ ở hai bên: NO 13-14 và 33-34, NC 21-22 và 41-42 (cột trái là đầu vào, cột phải là đầu ra).' });
add({ type: 'contactor_aux2', name: 'Contactor 3P + khối phụ 53NO 61NC', en: 'contactor ac aux 53 61 khối phụ khởi động từ', cat: 'protect', prefix: 'KM', sym: 'KM 3P+AUX', pins: { t: MAIN, b: MAIN_B, l: ['53|53NO', '54|54NO', '61|61NC', '62|62NC'], r: ['13|13NO', '14|14NO'] }, params: KMP, desc: 'Contactor 3 cực có tiếp điểm phụ 13NO-14NO và khối phụ 53NO-54NO, 61NC-62NC.' });
add({ type: 'contactor_aux_a', name: 'Contactor 3P + khối phụ 4 tiếp điểm (2NO 2NC)', en: 'contactor ac aux 53 61 71 83 khối phụ khởi động từ', cat: 'protect', prefix: 'KM', sym: 'KM 3P+AUX', pins: { t: MAIN, b: MAIN_B, l: ['53|53NO', '54|54NO', '61|61NC', '62|62NC'], r: ['13|13NO', '14|14NO', '71|71NC', '72|72NC', '83|83NO', '84|84NO'] }, params: KMP, desc: 'Contactor 3 cực có tiếp điểm phụ 13NO-14NO và khối phụ: NO 53-54 và 83-84, NC 61-62 và 71-72. Hút cuộn thì NO đóng, NC mở.' });
add({ type: 'contactor_4p', name: 'Contactor 4P', en: 'contactor 4 cực khởi động từ', cat: 'protect', prefix: 'KM', sym: 'KM 4P', pins: { t: ['A1', '1|1/L1', '3|3/L2', '5|5/L3', '7|7/L4', 'A2T|A2'], b: ['2|2/T1', '4|4/T2', '6|6/T3', '8|8/T4', 'A2'], r: ['13|13NO', '14|14NO'] }, params: KMP, desc: 'Contactor 4 cực chính (1-2, 3-4, 5-6, 7-8) và 1 tiếp điểm phụ NO (13-14), dùng cho tải 3 pha có dây trung tính.' });
add({ type: 'contactor_mod', name: 'Contactor module (2P)', en: 'modular contactor ac module contactor 2 cực', cat: 'protect', prefix: 'KM', sym: 'KM MOD', pins: { t: ['A1', '1', '3'], b: ['2', '4', 'A2'] }, params: [COIL(), num('rating', 'Dòng định mức', 25, 'A', 1)], desc: 'Contactor module gắn thanh ray cho tải một pha: 2 cực chính (1-2, 3-4), cuộn A1-A2. Hút cuộn thì hai cực đóng.' });
add({ type: 'relay_spdt', name: 'Rơ le trung gian 1 tiếp điểm đổi', en: 'auxiliary relay spdt com no nc rơ le trung gian', cat: 'protect', prefix: 'KA', sym: 'KA SPDT', pins: { t: ['A1', 'COM', 'NO', 'NC'], b: ['A2'] }, params: [COIL()], desc: 'Rơ le trung gian nhỏ có một tiếp điểm đổi: chưa hút thì COM-NC thông, hút cuộn A1-A2 thì COM-NO thông. Chọn điện áp cuộn AC hoặc DC trong thông số.' });
add({ type: 'relay_8', name: 'Rơ le trung gian đế 8 chân (2 tiếp điểm đổi)', en: 'relay 8 pin octal dpdt 2co my2 rơ le trung gian 8 chân đế cắm', cat: 'protect', prefix: 'KA', sym: 'KA 2CO', pins: { t: ['1|1 COM', 'A1|2', '3|3 NO', '4|4 NC'], b: ['8|8 COM', 'A2|7', '6|6 NO', '5|5 NC'] }, params: [COIL()], desc: 'Rơ le cắm đế 8 chân, 2 tiếp điểm đổi (DPDT). Cuộn dây ở chân 2 và 7; bộ 1: chung 1, thường mở 3, thường đóng 4; bộ 2: chung 8, thường mở 6, thường đóng 5. Chưa hút thì chung nối thường đóng, hút thì chung nối thường mở. Số chân theo cách đánh số thông dụng của rơ le cắm 8 chân, hãy đối chiếu sơ đồ in trên thân rơ le trước khi đấu thật.' });
add({ type: 'relay_11', name: 'Rơ le trung gian đế 11 chân (3 tiếp điểm đổi)', en: 'relay 11 pin octal 3pdt 3co mk3p rơ le trung gian 11 chân đế cắm', cat: 'protect', prefix: 'KA', sym: 'KA 3CO', pins: { t: ['1|1 COM', 'A1|2', '3|3 NO', '4|4 NC', '5|5 NC'], b: ['11|11 COM', 'A2|10', '9|9 NO', '8|8 NC', '7|7 NO', '6|6 COM'] }, params: [COIL()], desc: 'Rơ le cắm đế 11 chân, 3 tiếp điểm đổi (3PDT). Cuộn dây ở chân 2 và 10; bộ 1: chung 1, thường mở 3, thường đóng 4; bộ 2: chung 6, thường mở 7, thường đóng 5; bộ 3: chung 11, thường mở 9, thường đóng 8. Chưa hút thì chung nối thường đóng, hút thì chung nối thường mở. Hãy đối chiếu sơ đồ in trên thân rơ le trước khi đấu thật.' });
add({ type: 'relay_led', name: 'Rơ le trung gian mỏng có đèn LED và nút test', en: 'slim interface relay din led test lever rơ le trung gian mỏng đèn báo nút test', cat: 'protect', prefix: 'KA', sym: 'KA LED', pins: { t: ['A1', 'COM|11'], b: ['A2', 'NC|12', 'NO|14'] }, params: [COIL()], desc: 'Rơ le trung gian mỏng gắn thanh DIN, 1 tiếp điểm đổi, có đèn LED báo cuộn hút và cần test cơ khí. Chưa hút thì 11-12 thông, hút cuộn A1-A2 thì 11-14 thông; LED sáng khi cuộn hút. Cần test trên hình chỉ để nhìn, chưa bấm ép hút được.' });
const TM = (modes: string[]) => [sel('mode', 'Chế độ', modes), num('delay', 'Thời gian đặt', 5, 's', 0.1), COIL()];
add({ type: 'timer_twin', name: 'Timer đôi (nháy luân phiên)', en: 'twin timer flasher flip flop blink two time relay rơ le thời gian đôi nháy', cat: 'protect', prefix: 'KT', sym: 'TWIN', pins: { t: ['A1', 'A2'], b: ['15', '16', '18'] }, params: [COIL(), num('t1', 'Thời gian T1 (đóng 15-18)', 1, 's', 0.05), num('t2', 'Thời gian T2 (nghỉ 15-16)', 1, 's', 0.05), sel('start', 'Bắt đầu bằng', ['Đóng T1 trước', 'Nghỉ T2 trước']), num('cycles', 'Số chu kỳ (0 = mãi mãi)', 0, '', 0)], desc: 'Rơ le thời gian đôi có hai thời gian đặt riêng T1 và T2: khi cuộn A1-A2 có điện, tiếp điểm đổi qua lại 15-18 (T1) và 15-16 (T2) liên tục, dùng làm đèn nháy hoặc đảo chiều luân phiên. Mất điện cuộn thì reset về 15-16.' });
add({ type: 'timer_dial_on', name: 'Rơ le thời gian núm xoay ON-delay', en: 'on-delay timer relay analog dial rơ le thời gian', cat: 'protect', prefix: 'KT', sym: 'TIMER ON', pins: { t: ['A1', '15'], b: ['A2', '16', '18'] }, params: TM(['ON-delay', 'OFF-delay']), desc: 'Rơ le thời gian chỉnh bằng núm xoay, kiểu ON-delay: sau khi cuộn A1-A2 có điện đủ thời gian đặt, tiếp điểm đổi từ 15-16 sang 15-18.' });
add({ type: 'timer_dial_off', name: 'Rơ le thời gian núm xoay OFF-delay', en: 'off-delay timer relay analog dial rơ le thời gian', cat: 'protect', prefix: 'KT', sym: 'TIMER OFF', pins: { t: ['A1', '15'], b: ['A2', '16', '18'] }, params: TM(['OFF-delay', 'ON-delay']), desc: 'Rơ le thời gian núm xoay kiểu OFF-delay: có điện cuộn thì tiếp điểm đổi ngay, mất điện cuộn thì giữ thêm đúng thời gian đặt rồi mới trả về.' });
add({ type: 'timer_dig_on', name: 'Rơ le thời gian màn hình số ON-delay', en: 'on-delay digital timer relay led display rơ le thời gian', cat: 'protect', prefix: 'KT', sym: 'TIMER ON', pins: { t: ['A1', '15'], b: ['A2', '16', '18'] }, params: TM(['ON-delay', 'OFF-delay']), desc: 'Rơ le thời gian màn hình số, kiểu ON-delay: đếm thời gian đặt sau khi có điện cuộn rồi mới đổi tiếp điểm.' });
add({ type: 'timer_dig_off', name: 'Rơ le thời gian màn hình số OFF-delay', en: 'off-delay digital timer relay led display rơ le thời gian', cat: 'protect', prefix: 'KT', sym: 'TIMER OFF', pins: { t: ['A1', '15'], b: ['A2', '16', '18'] }, params: TM(['OFF-delay', 'ON-delay']), desc: 'Rơ le thời gian màn hình số, kiểu OFF-delay: giữ tiếp điểm thêm đúng thời gian đặt sau khi mất điện cuộn.' });
add({ type: 'relay_level', name: 'Rơ le điều khiển mức nước', en: 'water level controller relay rơ le mức nước phao điện cực', cat: 'protect', prefix: 'KL', sym: 'LEVEL', pins: { t: ['L', 'N', 'E1', 'E2', 'E3'], b: ['11', '12', '14'] }, params: [V(220), sel('mode', 'Chế độ', ['Bơm cấp (điền đầy)', 'Xả (hút cạn)']), num('sens', 'Độ nhạy (ngưỡng điện trở nước)', 50, 'kΩ'), num('water', 'Điện trở nước giữa hai điện cực', 10, 'kΩ')], desc: 'Rơ le điều khiển mức nước 3 điện cực: E3 chung (đáy bể), E2 mức thấp, E1 mức cao. Điện cực "thấy nước" khi điện trở nước nhỏ hơn ngưỡng nhạy. Chế độ bơm cấp: nước xuống dưới E2 thì tiếp điểm 11-14 đóng (bơm chạy), nước chạm E1 thì nhả; ở giữa giữ nguyên trạng thái. Chế độ xả: ngược lại. Khi chạy mô phỏng, bấm vào rơ le để đổi mức nước (Cạn → Giữa → Đầy → Giữa → Cạn).' });
add({ type: 'stepper_driver', name: 'Bộ điều khiển bước (driver)', en: 'stepper driver step pulse direction pul dir ena', cat: 'drive', prefix: 'DR', sym: 'STEP DRV', pins: { t: ['V+', 'V-'], b: ['A+', 'A-', 'B+', 'B-'], l: ['PUL+', 'PUL-', 'DIR+', 'DIR-', 'ENA+', 'ENA-'] }, params: [num('current', 'Dòng ra mỗi pha', 2, 'A'), sel('microstep', 'Vi bước (microstep)', ['1', '2', '4', '8', '16', '32']), num('pulseFreq', 'Tần số xung khi PUL có tín hiệu', 1000, 'Hz'), sel('mode', 'Chế độ', ['Liên tục', 'Định vị (số xung)']), num('pulses', 'Số xung mỗi lệnh (định vị)', 200, 'xung'), num('ramp', 'Thời gian tăng tốc xung', 100, 'ms')], desc: 'Driver động cơ bước 12-48 V DC. PUL: cấp tín hiệu 5-24 V thì coi như có chuỗi xung ở tần số cài; DIR có tín hiệu thì đảo chiều; ENA có tín hiệu thì ngắt dòng, trục quay tự do.' });
add({ type: 'servo_drive', name: 'Bộ điều khiển servo (driver)', en: 'servo drive amplifier son ccw cw encoder', cat: 'drive', prefix: 'DR', sym: 'SERVO DRV', pins: { t: ['L1', 'L2', 'PE'], b: ['U', 'V', 'W'], l: ['SON', 'CCW', 'CW', 'COM'], r: ['EA', 'EB', 'EZ', '5V', '0V'] }, params: [P(0.4), num('speed', 'Tốc độ lệnh nội', 1000, 'rpm'), num('accel', 'Thời gian tăng tốc', 200, 'ms'), sel('mode', 'Chế độ', ['Tốc độ nội', 'Vị trí']), num('angle', 'Góc mỗi lệnh (chế độ vị trí)', 90, '°')], desc: 'Driver servo 1 pha 220 V AC, chế độ tốc độ nội. SON nối COM để bật servo; CCW nối COM chạy thuận, CW nối COM chạy nghịch. U-V-W và encoder phải nối đúng với động cơ.' });
add({ type: 'motor_brake', name: 'Động cơ có phanh', en: 'brake motor with electromagnetic brake', cat: 'load', prefix: 'M', sym: 'M BR', pins: { t: ['U1', 'V1', 'W1'], b: ['U2', 'V2', 'W2'], l: ['BR1', 'BR2'], r: ['PE'] }, params: [V(380), P(1.5), sel('connection', 'Kiểu đấu', ['380 V Δ', '380 V Y', '220 V Δ']), sel('brakeVoltage', 'Điện áp phanh', ['220 V AC', '24 V DC', '190 V DC'])], desc: 'Động cơ 3 pha có phanh điện từ: cấp điện cho cuộn phanh BR1-BR2 thì nhả phanh, mất điện thì phanh hãm.' });
add({ type: 'brake', name: 'Phanh điện từ', en: 'electromagnetic brake', cat: 'drive', prefix: 'YB', sym: 'YB', pins: { t: ['A1', 'A2'] }, params: [sel('voltage', 'Điện áp cuộn', ['24 V DC', '220 V AC', '190 V DC']), num('torque', 'Mô-men phanh', 10, 'N·m'), sel('mode', 'Kiểu', ['Mất điện thì hãm', 'Có điện thì hãm'])], desc: 'Phanh điện từ riêng cho trục động cơ hoặc cơ cấu truyền động.' });
add({ type: 'dol', name: 'Bộ khởi động trực tiếp DOL', en: 'direct on line starter dol', cat: 'drive', prefix: 'QS', sym: 'DOL', pins: { t: ['L1', 'L2', 'L3'], b: ['T1', 'T2', 'T3'], l: ['A1', 'A2'] }, params: [P(5.5), V(380), num('ir', 'Dòng bảo vệ quá tải', 11, 'A'), COIL()], desc: 'Khởi động trực tiếp: contactor và bảo vệ quá tải trong một bộ.' });
add({ type: 'softstart', name: 'Bộ khởi động mềm', en: 'soft starter', cat: 'drive', prefix: 'QS', sym: 'SOFT', pins: { t: ['L1', 'L2', 'L3'], b: ['T1', 'T2', 'T3'], l: ['RUN', 'COM'], r: ['R1A', 'R1C'] }, params: [P(15), V(380), num('rampUp', 'Thời gian tăng tốc', 10, 's'), num('rampDown', 'Thời gian giảm tốc', 5, 's'), num('kick', 'Điện áp khởi đầu', 30, '%'), num('ilim', 'Giới hạn dòng khởi động (× In)', 3.5, '× In'), { key: 'bypass', label: 'Tiếp điểm bypass', kind: 'select', options: ['Có', 'Không'], default: 'Có' }], desc: 'Tăng điện áp đặt vào động cơ từ từ để giảm dòng và va đập khi khởi động.' });
add({ type: 'stardelta_starter', name: 'Bộ khởi động sao–tam giác', en: 'star delta starter', cat: 'drive', prefix: 'QS', sym: 'Y-Δ', pins: { t: ['L1', 'L2', 'L3'], b: ['U1', 'V1', 'W1', 'U2', 'V2', 'W2'], l: ['A1', 'A2'] }, params: [P(15), V(380), num('delay', 'Thời gian chuyển', 6, 's'), COIL()], desc: 'Bộ khởi động trọn bộ: contactor chính, sao, tam giác và rơ-le thời gian.' });

/* ------------------------------ D. Cảm biến ------------------------------ */
const S3 = ['BN', 'BK', 'BU'];
add({ type: 'level', name: 'Cảm biến mức nước', en: 'water level sensor float', cat: 'sensor', prefix: 'BL', sym: 'LEVEL', pins: { b: S3 }, params: [sel('kind', 'Kiểu ngõ ra', ['PNP NO', 'PNP NC', 'NPN NO', 'NPN NC']), V(24), num('threshold', 'Mức tác động', 50, '%')], desc: 'Phát hiện mức nước (phao hoặc điện cực) và cho tín hiệu ra BK.' });
add({ type: 'pressure_sw', name: 'Công tắc áp suất', en: 'pressure switch', cat: 'sensor', prefix: 'BP', sym: 'P', pins: { t: ['COM', 'NO', 'NC'] }, params: [num('setpoint', 'Áp suất tác động', 6, 'bar'), num('hyst', 'Độ trễ', 0.5, 'bar'), num('max', 'Áp tối đa', 10, 'bar')], desc: 'Đổi trạng thái tiếp điểm COM-NO/NC khi áp suất đạt giá trị đặt.' });
add({ type: 'encoder', name: 'Encoder', en: 'rotary encoder', cat: 'sensor', prefix: 'BE', sym: 'ENC', pins: { b: ['5V', '0V', 'A', 'B', 'Z'] }, params: [num('ppr', 'Số xung/vòng', 1024, 'xung'), sel('output', 'Ngõ ra', ['NPN', 'PNP', 'Push-pull', 'Line driver']), V(24)], desc: 'Bộ mã hoá vòng quay cho tín hiệu A, B, Z để đo vị trí và tốc độ.' });
add({ type: 'laser', name: 'Cảm biến laser', en: 'laser sensor distance', cat: 'sensor', prefix: 'BL', sym: 'LASER', pins: { b: S3 }, params: [num('range', 'Khoảng đo', 500, 'mm'), sel('kind', 'Kiểu ngõ ra', ['PNP NO', 'NPN NO', '4-20 mA', '0-10 V']), V(24)], desc: 'Đo hoặc phát hiện vật bằng tia laser.' });
add({ type: 'loadcell', name: 'Load Cell', en: 'load cell weighing strain gauge', cat: 'sensor', prefix: 'BF', sym: 'LC', pins: { b: ['E+', 'E-', 'S+', 'S-'] }, params: [num('capacity', 'Tải định mức', 100, 'kg'), num('sens', 'Độ nhạy', 2, 'mV/V'), num('exc', 'Điện áp kích', 10, 'V')], desc: 'Cảm biến lực dạng cầu điện trở: kích E+/E-, tín hiệu ra S+/S-.' });
add({ type: 'cylsensor', name: 'Cảm biến từ xi lanh', en: 'cylinder reed magnetic sensor', cat: 'sensor', prefix: 'BM', sym: 'REED', pins: { b: ['BN', 'BK', 'BU'] }, params: [{ key: 'cylinder', label: 'Gắn với xi lanh (ký hiệu)', kind: 'text', default: '' }, sel('position', 'Phát hiện khi', ['Duỗi hết hành trình', 'Thu hết hành trình']), sel('kind', 'Kiểu', ['Reed 2 dây', 'PNP 3 dây', 'NPN 3 dây']), V(24)], desc: 'Gắn thân xi lanh, đổi trạng thái khi pít-tông có nam châm đi qua.' });

/* ------------------------------ E. Nguồn, biến đổi ------------------------------ */
add({ type: 'solenoid', name: 'Van điện từ', en: 'solenoid valve', cat: 'power', prefix: 'YV', sym: 'YV', pins: { t: ['A1', 'A2'] }, params: [sel('voltage', 'Điện áp cuộn', ['24 V DC', '220 V AC', '24 V AC']), sel('ways', 'Kiểu van', ['2/2', '3/2', '5/2']), sel('normal', 'Trạng thái thường', ['Thường đóng', 'Thường mở']), num('power', 'Công suất cuộn', 8, 'W')], desc: 'Van đóng mở lưu chất bằng cuộn điện từ.' });

/* ------------------------------ F. Điện tử, bán dẫn ------------------------------ */
add({ type: 'resistor', name: 'Điện trở', en: 'resistor', cat: 'electronic', prefix: 'R', sym: 'R', pins: twoPin, params: [num('r', 'Điện trở', 1000, 'Ω'), num('power', 'Công suất', 0.25, 'W'), num('tol', 'Sai số', 5, '%')], draw: rSym, sch: SCH2, desc: 'Hạn chế dòng điện, phân áp.' });
add({ type: 'pot', name: 'Biến trở', en: 'potentiometer rheostat variable resistor', cat: 'electronic', prefix: 'RP', sym: 'RP', tSlots: [1], pins: { l: ['A'], r: ['B'], t: ['W'] }, params: [num('r', 'Điện trở tổng', 10000, 'Ω'), num('pos', 'Vị trí con trượt', 50, '%'), num('power', 'Công suất', 0.5, 'W')], draw: potSym, sch: { w: 120, h: 40 }, desc: 'Điện trở có con trượt W, dùng chia áp hoặc chỉnh dòng.' });
add({ type: 'capacitor', name: 'Tụ điện', en: 'capacitor', cat: 'electronic', prefix: 'C', sym: 'C', pins: twoPin, params: [num('c', 'Điện dung', 100, 'µF'), V(50), sel('kind', 'Loại', ['Điện phân', 'Gốm', 'Màng', 'Tụ vận hành'])], draw: cSym, sch: SCH2, desc: 'Tích điện, lọc nguồn, ghép tầng, tạo lệch pha.' });
add({ type: 'inductor', name: 'Cuộn cảm', en: 'inductor coil choke', cat: 'electronic', prefix: 'L', sym: 'L', pins: twoPin, params: [num('l', 'Điện cảm', 10, 'mH'), I(1), num('dcr', 'Điện trở DC', 0.5, 'Ω')], draw: lSym, sch: SCH2, desc: 'Tích năng lượng từ trường, lọc dòng.' });
add({ type: 'diode', name: 'Diode', en: 'diode rectifier', cat: 'electronic', prefix: 'VD', sym: 'D', pins: { l: ['A'], r: ['K'] }, params: [V(400), I(1), num('vf', 'Sụt áp thuận', 0.7, 'V')], draw: dSym, sch: SCH2, desc: 'Chỉ cho dòng đi từ Anode (A) sang Cathode (K).' });
add({ type: 'zener', name: 'Diode Zener', en: 'zener diode', cat: 'electronic', prefix: 'VZ', sym: 'DZ', pins: { l: ['A'], r: ['K'] }, params: [num('vz', 'Điện áp Zener', 5.1, 'V'), num('power', 'Công suất', 0.5, 'W')], draw: zSym, sch: SCH2, desc: 'Giữ điện áp ổn định khi phân cực ngược vượt Vz.' });
add({ type: 'led', name: 'LED', en: 'light emitting diode led', cat: 'electronic', prefix: 'VD', sym: 'LED', pins: { l: ['A'], r: ['K'] }, params: [sel('color', 'Màu', ['Đỏ', 'Xanh lá', 'Vàng', 'Xanh dương', 'Trắng']), num('vf', 'Sụt áp thuận', 2, 'V'), num('if', 'Dòng định mức', 20, 'mA')], draw: ledSym, sch: SCH2, desc: 'Diode phát sáng, cần điện trở hạn dòng nối tiếp.' });
add({ type: 'igbt', name: 'IGBT', en: 'igbt insulated gate bipolar transistor', cat: 'electronic', prefix: 'Q', sym: 'IGBT', pins: { l: ['G'], t: ['C'], b: ['E'] }, params: [V(1200), I(50), num('vge', 'Điện áp cổng', 15, 'V')], desc: 'Linh kiện đóng cắt công suất cao, điều khiển bằng điện áp cổng G.' });
add({ type: 'opto', name: 'Optocoupler', en: 'optocoupler optoisolator photocoupler', cat: 'electronic', prefix: 'U', sym: 'OPTO', pins: { l: ['A', 'K'], r: ['C', 'E'] }, params: [num('ctr', 'CTR', 100, '%'), num('if', 'Dòng LED', 10, 'mA'), V(30)], desc: 'Truyền tín hiệu bằng ánh sáng, cách ly giữa mạch điều khiển và mạch ra.' });
add({ type: 'reg_ic', name: 'IC ổn áp', en: 'voltage regulator 7805 lm317 ic', cat: 'electronic', prefix: 'U', sym: '78xx', pins: { l: ['IN'], r: ['OUT'], b: ['GND'] }, params: [sel('model', 'Loại', ['7805', '7812', '7905', 'LM317', 'AMS1117-3.3']), num('vout', 'Điện áp ra', 5, 'V'), I(1)], desc: 'IC ổn định điện áp ra; điện áp vào phải lớn hơn điện áp ra.' });
add({ type: 'ic555', name: 'IC 555', en: 'ne555 timer ic', cat: 'electronic', prefix: 'U', sym: '555', pins: { l: ['TRG', 'THR', 'CTL', 'RST'], r: ['DIS', 'OUT', 'VCC', 'GND'] }, params: [sel('mode', 'Chế độ', ['Astable', 'Monostable', 'Bistable']), num('vcc', 'Điện áp nguồn', 5, 'V')], desc: 'IC tạo xung và định thời; chế độ dao động hoặc một xung.' });
add({ type: 'opamp', name: 'Op-Amp', en: 'operational amplifier opamp', cat: 'electronic', prefix: 'U', sym: 'OP', pins: { l: ['IN+', 'IN-'], r: ['OUT'], t: ['V+'], b: ['V-'] }, params: [num('vcc', 'Nguồn ±', 12, 'V'), num('gbw', 'Băng thông', 1, 'MHz'), sel('model', 'Loại', ['LM358', 'LM324', 'TL072', 'LM741'])], desc: 'Khuếch đại thuật toán: so sánh, khuếch đại, lọc.' });
add({ type: 'gate', name: 'Cổng logic', en: 'logic gate and or not nand nor xor', cat: 'electronic', prefix: 'U', sym: 'LOGIC', pins: { l: ['A', 'B'], r: ['Y'] }, params: [sel('gate', 'Loại cổng', ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR']), num('vcc', 'Điện áp nguồn', 5, 'V')], desc: 'Thực hiện phép logic cơ bản trên các ngõ vào A, B.' });
add({ type: 'flipflop', name: 'Flip-Flop', en: 'flip flop d jk sr t latch', cat: 'electronic', prefix: 'U', sym: 'FF', pins: { l: ['D', 'CLK'], r: ['Q', 'QN'], t: ['S'], b: ['R'] }, params: [sel('kind', 'Loại', ['D', 'JK', 'SR', 'T']), sel('edge', 'Cạnh xung', ['Cạnh lên', 'Cạnh xuống'])], desc: 'Phần tử nhớ một bit, đổi trạng thái theo xung đồng hồ CLK.' });
add({ type: 'bjt', name: 'Transistor (NPN/PNP)', en: 'bjt transistor npn pnp', cat: 'electronic', prefix: 'Q', sym: 'BJT', pins: { l: ['B'], t: ['C'], b: ['E'] }, params: [sel('polarity', 'Loại', ['NPN', 'PNP']), num('hfe', 'Hệ số khuếch đại', 100), num('ic', 'Dòng Ic tối đa', 0.5, 'A'), V(45)], desc: 'Transistor lưỡng cực dùng làm khoá hoặc khuếch đại, điều khiển qua dòng chân B.' });
add({ type: 'mosfet', name: 'MOSFET (kênh N/P)', en: 'mosfet n channel p channel', cat: 'electronic', prefix: 'Q', sym: 'MOS', pins: { l: ['G'], t: ['D'], b: ['S'] }, params: [sel('channel', 'Kênh', ['Kênh N', 'Kênh P']), V(60), I(30), num('rds', 'Rds(on)', 20, 'mΩ')], desc: 'Linh kiện đóng cắt điều khiển bằng điện áp cổng G.' });

/* ------------------------------ G. Đo lường ------------------------------ */
const m2 = { l: ['1'], r: ['2'] };
add({ type: 'voltmeter', name: 'Volt kế (AC/DC)', en: 'voltmeter ac dc', cat: 'meter', prefix: 'PV', sym: 'V', pins: m2, params: [sel('kind', 'Loại', ['AC', 'DC']), num('range', 'Thang đo', 500, 'V'), sel('class', 'Cấp chính xác', ['1.5', '1.0', '0.5'])], desc: 'Mắc song song với tải để đo điện áp.' });
add({ type: 'ammeter', name: 'Ampe kế (AC/DC)', en: 'ammeter ac dc', cat: 'meter', prefix: 'PA', sym: 'A', pins: m2, params: [sel('kind', 'Loại', ['AC', 'DC']), num('range', 'Thang đo', 10, 'A'), sel('class', 'Cấp chính xác', ['1.5', '1.0', '0.5'])], desc: 'Mắc nối tiếp với tải để đo dòng điện.' });
add({ type: 'wattmeter', name: 'Watt kế', en: 'wattmeter power meter', cat: 'meter', prefix: 'PW', sym: 'W', pins: { l: ['I*', 'I'], r: ['U*', 'U'] }, params: [V(380), I(5), PH('1 pha')], desc: 'Đo công suất tác dụng: cuộn dòng I*-I nối tiếp, cuộn áp U*-U song song.' });
add({ type: 'kwh', name: 'Công tơ điện kWh', en: 'energy meter kwh electricity', cat: 'meter', prefix: 'PJ', sym: 'kWh', pins: { t: ['1', '3', '5', '7'], b: ['2', '4', '6', '8'] }, params: [PH('3 pha'), V(380), I(10), num('constant', 'Hằng số công tơ', 1000, 'xung/kWh')], desc: 'Đo điện năng tiêu thụ.' });
add({ type: 'dmm', name: 'Đồng hồ vạn năng', en: 'multimeter dmm vom', cat: 'meter', prefix: 'PM', sym: 'DMM', pins: { b: ['VΩ', 'COM', 'A'] }, params: [sel('mode', 'Chức năng', ['V AC', 'V DC', 'A', 'Ω', 'Thông mạch']), sel('range', 'Thang đo', ['Tự động', '200 mV', '2 V', '20 V', '200 V', '600 V'])], desc: 'Đo điện áp, dòng điện, điện trở, thông mạch.' });
add({ type: 'freqmeter', name: 'Đồng hồ tần số', en: 'frequency meter hz', cat: 'meter', prefix: 'PF', sym: 'Hz', pins: m2, params: [num('range', 'Dải đo', 100, 'Hz'), V(380)], desc: 'Hiển thị tần số lưới hoặc ngõ ra biến tần.' });
add({ type: 'cosphi', name: 'Đồng hồ Cos φ', en: 'power factor meter cos phi', cat: 'meter', prefix: 'PC', sym: 'cos φ', pins: { l: ['I*', 'I'], r: ['U*', 'U'] }, params: [V(380), I(5), PH('3 pha')], desc: 'Hiển thị hệ số công suất của tải.' });
add({ type: 'scope', name: 'Oscilloscope', en: 'oscilloscope scope waveform', cat: 'meter', prefix: 'PO', sym: 'SCOPE', pins: { l: ['CH1', 'CH2'], b: ['GND'], r: ['TRIG'] }, params: [num('bw', 'Băng thông', 100, 'MHz'), num('timebase', 'Thời gian/vạch', 1, 'ms'), num('vdiv', 'Điện áp/vạch', 1, 'V')], desc: 'Hiển thị dạng sóng tín hiệu theo thời gian.' });
add({ type: 'ohmmeter', name: 'Đồng hồ đo điện trở', en: 'ohmmeter resistance meter', cat: 'meter', prefix: 'PR', sym: 'Ω', pins: m2, params: [num('range', 'Thang đo', 2000, 'Ω'), sel('mode', 'Phương pháp', ['2 dây', '4 dây'])], desc: 'Đo điện trở khi mạch đã cắt điện.' });
add({ type: 'megger', name: 'Đồng hồ đo cách điện', en: 'insulation tester megger megohmmeter', cat: 'meter', prefix: 'PR', sym: 'MΩ', pins: { l: ['L', 'E'], b: ['G'] }, params: [sel('testV', 'Điện áp thử', ['500 V', '250 V', '1000 V', '2500 V']), num('range', 'Thang đo', 2000, 'MΩ')], desc: 'Đo điện trở cách điện bằng điện áp thử cao.' });
add({ type: 'ct', name: 'Biến dòng CT', en: 'current transformer ct', cat: 'meter', prefix: 'TA', sym: 'CT', pins: { t: ['P1'], b: ['P2'], r: ['S1', 'S2'] }, params: [sel('ratio', 'Tỉ số', ['100/5', '50/5', '200/5', '400/5', '600/5']), sel('class', 'Cấp chính xác', ['0.5', '1', '0.2', '5P10']), num('burden', 'Công suất tải', 5, 'VA')], desc: 'Biến đổi dòng lớn thành dòng nhỏ chuẩn. Không để hở mạch thứ cấp S1-S2 khi sơ cấp có dòng.' });
add({ type: 'pt', name: 'Biến áp đo lường PT/VT', en: 'potential voltage transformer pt vt', cat: 'meter', prefix: 'TV', sym: 'PT', pins: { l: ['A', 'X'], r: ['a', 'x'] }, params: [sel('ratio', 'Tỉ số', ['380/100', '6600/110', '22000/110', '35000/110']), sel('class', 'Cấp chính xác', ['0.5', '1', '0.2', '3P']), num('burden', 'Công suất tải', 30, 'VA')], desc: 'Hạ điện áp cao xuống mức đo chuẩn (100-110 V).' });
add({ type: 'thermometer', name: 'Đồng hồ đo nhiệt độ', en: 'temperature indicator thermometer', cat: 'meter', prefix: 'PT', sym: '°C', pins: { l: ['T+', 'T-'] }, params: [sel('input', 'Ngõ vào', ['PT100', 'K', 'J', '4-20 mA']), num('min', 'Từ', 0, '°C'), num('max', 'Đến', 400, '°C')], desc: 'Hiển thị nhiệt độ từ cảm biến nhiệt điện trở hoặc cặp nhiệt.' });
add({ type: 'pressuregauge', name: 'Đồng hồ áp suất', en: 'pressure gauge indicator', cat: 'meter', prefix: 'PP', sym: 'bar', pins: { l: ['P+', 'P-'] }, params: [num('max', 'Áp tối đa', 10, 'bar'), sel('input', 'Ngõ vào', ['4-20 mA', '0-10 V']), sel('class', 'Cấp chính xác', ['1.6', '1.0', '0.5'])], desc: 'Hiển thị áp suất từ tín hiệu của đầu đo.' });

/* ------------------------------ H. Khí nén ------------------------------ */
const io = { l: ['IN'], r: ['OUT'] };
const air = (n: number) => num('pressure', 'Áp suất làm việc', n, 'bar');
add({ type: 'compressor', name: 'Máy nén khí', en: 'air compressor', cat: 'pneumatic', prefix: 'MC', sym: 'COMP', pins: { t: ['U', 'V', 'W'], r: ['OUT'] }, params: [P(2.2), air(8), num('flow', 'Lưu lượng', 300, 'l/phút'), num('tank', 'Bình chứa', 50, 'lít')], desc: 'Nén khí cấp cho hệ thống; cổng OUT nối đường khí, U-V-W cấp điện cho động cơ.' });
add({ type: 'airfilter', name: 'Bộ lọc khí', en: 'air filter', cat: 'pneumatic', prefix: 'AF', sym: 'FILTER', pins: io, params: [num('micron', 'Độ lọc', 5, 'µm'), air(10)], desc: 'Lọc bụi và tách nước khỏi khí nén.' });
add({ type: 'regulator', name: 'Bộ điều áp', en: 'pressure regulator', cat: 'pneumatic', prefix: 'AR', sym: 'REG', pins: io, params: [num('setpoint', 'Áp đặt', 6, 'bar'), air(10)], desc: 'Giữ áp suất ra ổn định ở mức đã đặt.' });
add({ type: 'lubricator', name: 'Bộ tra dầu', en: 'air lubricator', cat: 'pneumatic', prefix: 'AL', sym: 'LUBE', pins: io, params: [num('drops', 'Giọt dầu', 10, 'giọt/phút'), air(10)], desc: 'Phun sương dầu bôi trơn vào dòng khí.' });
add({ type: 'valve32', name: 'Van khí nén 3/2', en: 'pneumatic valve 3/2 way', cat: 'pneumatic', prefix: 'YV', sym: '3/2', pins: { l: ['1', '3'], r: ['2'], t: ['A1', 'A2'] }, params: [sel('actuation', 'Điều khiển', ['Điện từ + lò xo', 'Cơ khí', 'Khí nén']), sel('coil', 'Điện áp cuộn', ['24 V DC', '220 V AC', '24 V AC']), sel('normal', 'Trạng thái thường', ['Thường đóng', 'Thường mở'])], desc: 'Van 3 cổng 2 vị trí: 1 cấp khí, 2 ra, 3 xả.' });
add({ type: 'valve52', name: 'Van khí nén 5/2', en: 'pneumatic valve 5/2 way', cat: 'pneumatic', prefix: 'YV', sym: '5/2', pins: { l: ['1', '3', '5'], r: ['2', '4'], t: ['A1', 'A2'] }, params: [sel('actuation', 'Điều khiển', ['Điện từ + lò xo', 'Điện từ hai cuộn', 'Khí nén']), sel('coil', 'Điện áp cuộn', ['24 V DC', '220 V AC', '24 V AC'])], desc: 'Van 5 cổng 2 vị trí, điều khiển xi lanh tác động kép.' });
add({ type: 'valve53', name: 'Van khí nén 5/3', en: 'pneumatic valve 5/3 way', cat: 'pneumatic', prefix: 'YV', sym: '5/3', pins: { l: ['1', '3', '5'], r: ['2', '4'], t: ['A1', 'A2', 'B1', 'B2'] }, params: [sel('center', 'Vị trí giữa', ['Đóng kín', 'Xả', 'Cấp áp']), sel('coil', 'Điện áp cuộn', ['24 V DC', '220 V AC', '24 V AC'])], desc: 'Van 5 cổng 3 vị trí, hai cuộn (A1-A2 và B1-B2), vị trí giữa tuỳ chọn.' });
add({ type: 'throttle', name: 'Van tiết lưu', en: 'throttle valve flow control', cat: 'pneumatic', prefix: 'AV', sym: 'FLOW', pins: io, params: [sel('kind', 'Kiểu', ['Hai chiều', 'Một chiều (có van một chiều)']), num('flow', 'Lưu lượng', 50, '%')], desc: 'Điều chỉnh lưu lượng khí để đổi tốc độ xi lanh.' });
add({ type: 'checkvalve', name: 'Van một chiều khí nén', en: 'pneumatic check valve non return', cat: 'pneumatic', prefix: 'AV', sym: 'CHK', pins: io, params: [num('cracking', 'Áp mở', 0.2, 'bar')], desc: 'Chỉ cho khí đi từ IN sang OUT.' });
add({ type: 'quickexhaust', name: 'Van xả nhanh', en: 'quick exhaust valve', cat: 'pneumatic', prefix: 'AV', sym: 'QE', pins: { l: ['1'], r: ['2'], b: ['3'] }, params: [air(10)], desc: 'Xả nhanh khí từ xi lanh ra ngoài để tăng tốc hành trình về.' });
add({ type: 'cyl_single', name: 'Xi lanh tác động đơn', en: 'single acting cylinder', cat: 'pneumatic', prefix: 'MA', sym: 'CYL1', pins: { l: ['A'] }, params: [num('bore', 'Đường kính', 32, 'mm'), num('stroke', 'Hành trình', 100, 'mm'), sel('return', 'Hồi về', ['Lò xo', 'Ngoại lực'])], desc: 'Khí chỉ đẩy một chiều, lò xo đưa pít-tông về.' });
add({ type: 'cyl_double', name: 'Xi lanh tác động kép', en: 'double acting cylinder', cat: 'pneumatic', prefix: 'MA', sym: 'CYL2', pins: { l: ['A'], r: ['B'] }, params: [num('bore', 'Đường kính', 32, 'mm'), num('stroke', 'Hành trình', 100, 'mm'), sel('cushion', 'Giảm chấn', ['Có', 'Không'])], desc: 'Khí đẩy cả hai chiều qua cổng A và B.' });
add({ type: 'cyl_rodless', name: 'Xi lanh không trục', en: 'rodless cylinder', cat: 'pneumatic', prefix: 'MA', sym: 'RODLESS', pins: { l: ['A'], r: ['B'] }, params: [num('bore', 'Đường kính', 25, 'mm'), num('stroke', 'Hành trình', 500, 'mm')], desc: 'Xi lanh không cần cần đẩy, tiết kiệm không gian lắp.' });
add({ type: 'silencer', name: 'Giảm thanh khí nén', en: 'pneumatic silencer muffler', cat: 'pneumatic', prefix: 'AS', sym: 'SIL', pins: { l: ['IN'] }, params: [sel('thread', 'Ren', ['G1/8', 'G1/4', 'G3/8', 'G1/2'])], desc: 'Giảm tiếng ồn khi xả khí ra khí quyển.' });
add({ type: 'airgauge', name: 'Đồng hồ áp suất khí nén', en: 'pneumatic pressure gauge manometer', cat: 'pneumatic', prefix: 'PP', sym: 'PG', pins: { l: ['IN'] }, params: [num('max', 'Thang đo', 10, 'bar'), sel('class', 'Cấp chính xác', ['1.6', '1.0'])], desc: 'Hiển thị áp suất trong đường khí.' });

/* ------------------------------ I. Đấu nối, phân phối ------------------------------ */
add({ type: 'terminal', name: 'Cầu đấu Terminal Block', en: 'terminal block din rail', cat: 'wiring', prefix: 'XT', sym: 'XT', pins: { t: ['1'], b: ['2'] }, params: [I(32), V(800), num('section', 'Tiết diện dây', 4, 'mm²')], desc: 'Nối hai dây qua cầu đấu; chân 1 và 2 thông nhau.' });
add({ type: 'pe_terminal', name: 'Cầu đấu tiếp địa PE', en: 'pe earth ground terminal', cat: 'wiring', prefix: 'XE', sym: 'PE', pins: { t: ['1'], b: ['2'] }, params: [num('section', 'Tiết diện dây', 6, 'mm²')], desc: 'Cầu đấu màu vàng-xanh cho dây bảo vệ; chân 1 và 2 thông nhau.' });
add({ type: 'busbar', name: 'Thanh cái phân phối 3P', en: 'busbar distribution 3p', cat: 'wiring', prefix: 'XB', sym: 'BUS', pins: { t: ['L1', 'L2', 'L3', 'N'], b: ['L1b', 'L2b', 'L3b', 'Nb'] }, params: [I(100), V(690), sel('poles', 'Số cực', ['3P+N', '3P'])], desc: 'Phân phối ba pha và trung tính; mỗi chân trên thông với chân tương ứng phía dưới.' });
add({ type: 'socket', name: 'Ổ cắm công nghiệp', en: 'industrial socket plug', cat: 'wiring', prefix: 'XS', sym: 'XS', pins: { t: ['L1', 'L2', 'L3', 'N', 'PE'], b: ['L1o', 'L2o', 'L3o', 'No', 'PEo'] }, params: [sel('type', 'Loại', ['3P+N+E 16A', '3P+E 16A', '1P+N+E 16A', '3P+N+E 32A']), V(400), sel('ip', 'Cấp bảo vệ', ['IP44', 'IP67'])], specs: [['Chân vào (trên)', 'L1, L2, L3, N, PE'], ['Chân ra (dưới, phía lỗ cắm)', 'L1o, L2o, L3o, No, PEo - nối tải vào đây'], ['Công tắc liên động', 'Bấm vào ổ khi chạy: ngắt / đóng điện ra']], desc: 'Ổ cắm công nghiệp: điện vào ở hàng chân trên, ra ở hàng chân dưới (phía lỗ cắm) để cấp cho tải cắm vào. Khi chạy, bấm vào ổ để gạt công tắc liên động. Loại 1P chỉ cấp L1, loại 3P+E không cấp N; chưa tính dòng tải.' });

/* ------------------------------ J. Tự động hóa, truyền thông ------------------------------ */
add({ type: 'plc_dio', name: 'Module PLC Digital I/O', en: 'plc digital io module', cat: 'automation', prefix: 'AM', sym: 'DI/DO', pins: { l: ['I0', 'I1', 'I2', 'I3', 'IC'], r: ['Q0', 'Q1', 'Q2', 'Q3', 'QC'], t: ['24V', '0V'] }, params: [sel('supply', 'Nguồn', ['24 V DC', '220 V AC']), sel('output', 'Kiểu ngõ ra', ['Relay', 'Transistor NPN', 'Transistor PNP']), sel('bus', 'Bus', ['Modbus RTU', 'Profibus', 'EtherCAT'])], desc: 'Mở rộng 4 ngõ vào và 4 ngõ ra số cho PLC.' });
add({ type: 'plc_aio', name: 'Module PLC Analog I/O', en: 'plc analog io module', cat: 'automation', prefix: 'AM', sym: 'AI/AO', pins: { l: ['AI0+', 'AI0-', 'AI1+', 'AI1-'], r: ['AO0+', 'AO0-', 'AO1+', 'AO1-'], t: ['24V', '0V'] }, params: [sel('aiType', 'Ngõ vào', ['4-20 mA', '0-10 V', 'PT100']), sel('aoType', 'Ngõ ra', ['4-20 mA', '0-10 V']), num('res', 'Độ phân giải', 12, 'bit')], desc: 'Mở rộng 2 ngõ vào và 2 ngõ ra tương tự cho PLC.' });
add({ type: 'hmi', name: 'Màn hình HMI', en: 'hmi touch screen panel', cat: 'automation', prefix: 'HMI', sym: 'HMI', pins: { t: ['24V', '0V'], b: ['A+', 'B-', 'GND', 'LAN'] }, params: [num('size', 'Kích thước', 7, 'inch'), sel('protocol', 'Giao thức', ['Modbus RTU', 'Modbus TCP', 'Profinet', 'EtherNet/IP']), sel('supply', 'Nguồn', ['24 V DC'])], desc: 'Màn hình cảm ứng giám sát và điều khiển qua RS485 hoặc Ethernet.' });
add({ type: 'pid', name: 'Bộ điều khiển PID', en: 'pid controller', cat: 'automation', prefix: 'TC', sym: 'PID', pins: { t: ['L', 'N'], l: ['PV+', 'PV-'], r: ['OUT+', 'OUT-', 'AL1', 'ALC'] }, params: [num('sp', 'Giá trị đặt', 100, '°C'), num('kp', 'Kp', 10), num('ki', 'Ki', 100, 's'), num('kd', 'Kd', 20, 's'), sel('input', 'Ngõ vào PV', ['PT100', 'K', '4-20 mA']), sel('output', 'Ngõ ra', ['SSR', 'Relay', '4-20 mA'])], desc: 'Điều khiển PID một vòng, nhận PV từ cảm biến và cho tín hiệu ra điều khiển tải.' });
add({ type: 'converter', name: 'Bộ chuyển đổi tín hiệu', en: 'signal converter isolator transmitter 4-20ma', cat: 'automation', prefix: 'AC', sym: 'SIG', pins: { t: ['24V', '0V'], l: ['IN+', 'IN-'], r: ['OUT+', 'OUT-'] }, params: [sel('input', 'Ngõ vào', ['PT100', '0-10 V', '4-20 mA', 'K']), sel('output', 'Ngõ ra', ['4-20 mA', '0-10 V', 'RS485']), sel('isolation', 'Cách ly', ['Có', 'Không'])], desc: 'Đổi loại tín hiệu (ví dụ 0-10 V sang 4-20 mA) và cách ly.' });
add({ type: 'gateway', name: 'Gateway Modbus RS485', en: 'modbus rs485 gateway tcp', cat: 'automation', prefix: 'GW', sym: 'GW', pins: { t: ['24V', '0V'], l: ['A+', 'B-', 'GND'], r: ['LAN'] }, params: [num('baud', 'Tốc độ', 9600, 'baud'), sel('parity', 'Parity', ['None', 'Even', 'Odd']), sel('mode', 'Chuyển đổi', ['RTU ↔ TCP', 'RTU ↔ Profinet'])], desc: 'Chuyển giao thức Modbus RS485 sang Ethernet.' });

/* ------------------------------ K. Thủy lực ------------------------------ */
add({ type: 'hyd_pump', name: 'Bơm thủy lực', en: 'hydraulic pump', cat: 'hydraulic', prefix: 'HP', sym: 'PUMP', pins: { t: ['U', 'V', 'W'], l: ['T'], r: ['P'] }, params: [P(5.5), num('flow', 'Lưu lượng', 20, 'l/phút'), num('pressure', 'Áp suất', 160, 'bar'), sel('kind', 'Kiểu bơm', ['Bánh răng', 'Piston', 'Cánh gạt'])], desc: 'Hút dầu từ bể qua cổng T và cấp dầu áp lực qua cổng P; U-V-W cấp điện cho động cơ.' });
add({ type: 'hyd_valve', name: 'Van phân phối thủy lực', en: 'hydraulic directional valve 4/3', cat: 'hydraulic', prefix: 'HV', sym: '4/3', pins: { l: ['P', 'T'], r: ['A', 'B'], t: ['A1', 'A2', 'B1', 'B2'] }, params: [sel('center', 'Vị trí giữa', ['Đóng kín', 'Hồi dầu về bể', 'Mở A-B-T']), sel('coil', 'Điện áp cuộn', ['24 V DC', '220 V AC']), num('flow', 'Lưu lượng', 40, 'l/phút')], desc: 'Van 4 cổng 3 vị trí: cấp dầu P cho cổng A hoặc B; hai cuộn (A1-A2 và B1-B2).' });
add({ type: 'hyd_cyl', name: 'Xi lanh thủy lực', en: 'hydraulic cylinder', cat: 'hydraulic', prefix: 'HC', sym: 'HCYL', pins: { l: ['A'], r: ['B'] }, params: [num('bore', 'Đường kính', 63, 'mm'), num('rod', 'Đường kính cần', 36, 'mm'), num('stroke', 'Hành trình', 300, 'mm'), num('pressure', 'Áp suất tối đa', 210, 'bar')], desc: 'Dầu áp lực đẩy pít-tông hai chiều qua cổng A và B.' });

/* ------------------------------ Dựng định nghĩa ------------------------------ */

const splitName = (s: string): string[] => {
  if (s.length <= 17) return [s];
  const mid = s.length / 2;
  let best = -1;
  for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return best < 0 ? [s] : [s.slice(0, best), s.slice(best + 1)];
};

function build(e: Entry): DeviceDef {
  const p = e.pins;
  const t = p.t ?? [], b = p.b ?? [], l = p.l ?? [], r = p.r ?? [];
  // "id|nhãn" cho phép hiện nhãn khác mã chân (ví dụ 13|13NO, 1|1/L1).
  const pk = (x: string) => {
    const [id, label] = x.split('|');
    return label ? { id, label } : { id };
  };
  const pins: PinSpec[] = [
    ...t.map((x, i) => ({ ...pk(x), side: 'top' as const, slot: e.tSlots?.[i] ?? i })),
    ...b.map((x, slot) => ({ ...pk(x), side: 'bottom' as const, slot })),
    ...l.map((x, slot) => ({ ...pk(x), side: 'left' as const, slot })),
    ...r.map((x, slot) => ({ ...pk(x), side: 'right' as const, slot })),
  ];
  const hor = Math.max(t.length ? Math.max(...(e.tSlots ?? t.map((_, i) => i))) + 1 : 0, b.length);
  const ver = Math.max(l.length, r.length);
  const w2 = Math.max(150, hor * 30 + 40);
  const h2 = Math.max(120, ver * 30 + 40);
  const sch = e.sch ?? { w: Math.max(120, hor * 40), h: Math.max(100, ver * 40) };
  const fill = CAT_COLOR[e.cat] ?? '#3a3d44';
  const lines = splitName(e.name);
  const cy = h2 / 2 - (lines.length - 1) * 7;
  const art = ART[e.type];
  const nameLines = splitName(e.name);
  const tS = t.map((_, i) => e.tSlots?.[i] ?? i);
  const sT = centerAlong(tS, w2, 30);
  const sB = centerAlong(b.map((_, i) => i), w2, 30);
  const sL = centerAlong(l.map((_, i) => i), h2, 30);
  const sR = centerAlong(r.map((_, i) => i), h2, 30);
  const shapes2d: Shape[] = art
    ? [
        ...body(w2, h2, '#d9dde4'),
        ...(t.length ? screwsTop(sT) : []),
        ...(b.length ? screwsBottom(sB, h2) : []),
        ...(l.length ? screwsLeft(sL) : []),
        ...(r.length ? screwsRight(sR, w2) : []),
        ...art(artBox(w2, h2)),
        ...nameLines.map((ln, i) => text(w2 / 2, h2 - (nameLines.length > 1 ? 34 : 26) + i * 11, ln, { size: 9.5, weight: 700, fill: '#2b3039' })),
      ]
    : [
    ...body(w2, h2, fill),
    rect(4, 4, w2 - 8, 6, { fill: STEEL_DK, stroke: 'none', r: 2 }),
    ...(t.length ? screwsTop(sT) : []),
    ...(b.length ? screwsBottom(sB, h2) : []),
    ...(l.length ? screwsLeft(sL) : []),
    ...(r.length ? screwsRight(sR, w2) : []),
    ...label(w2 / 2, cy, [...lines, e.prefix]),
    groove(26, w2 - 26, h2 - 16),
  ];
  const shapesSch: Shape[] = e.draw
    ? e.draw(sch.w, sch.h)
    : [...box(sch.w, sch.h, e.sym), text(sch.w / 2, sch.h - 8, e.name.length > 22 ? e.prefix : e.name, { size: 9, fill: STEEL })];
  const params: ParamDef[] = e.params ?? [];
  const specs: [string, string][] = e.specs ?? [
    ['Số chân đấu nối', String(pins.length)],
    ['Chân', pins.map((x) => x.id).join(', ')],
    ...params.slice(0, 3).map((q): [string, string] => [q.label, `${q.default}${q.unit ? ' ' + q.unit : ''}`]),
  ];
  return defineDevice({
    type: e.type,
    name: e.name,
    en: e.en,
    category: e.cat,
    prefix: e.prefix,
    size2d: { w: w2, h: h2 },
    sizeSch: sch,
    pins,
    centered: { d2: true, sch: !e.draw },
    shapes2d,
    shapesSch,
    params,
    specs,
    description: e.desc,
  });
}

export const catalogDevices: DeviceDef[] = E.map(build);
