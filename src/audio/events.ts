/**
 * Logic thuần (không phát âm) quyết định thiết bị nào phát tiếng gì khi trạng thái mô phỏng đổi.
 * Tách riêng khỏi bộ tổng hợp để kiểm thử được.
 */
import type { SimResult } from '../simulation/types';
import { kindOf } from '../devices/variants';

export type SoundCat =
  | 'clack'    // contactor, rơ le, timer, phanh điện từ
  | 'click'    // nút nhấn, công tắc, công tắc hành trình
  | 'breaker'  // áp tô mát, cầu dao, RCD
  | 'fuse'     // cầu chì
  | 'motor'    // động cơ, máy nén, bơm
  | 'drive'    // biến tần, khởi động mềm, bộ nguồn
  | 'xfmr'     // biến áp
  | 'buzzer'   // còi
  | 'lamp'     // đèn
  | 'fluor'    // đèn huỳnh quang (có tiếng ù)
  | 'valve'    // van khí nén / thuỷ lực, solenoid
  | 'cylinder' // xi lanh
  | 'sensor'   // cảm biến
  | 'other';

const CAT: Record<string, SoundCat> = {};
const put = (cat: SoundCat, ...types: string[]) => types.forEach((t) => (CAT[t] = cat));
put('clack', 'contactor', 'relay', 'relay_volt', 'relay_curr', 'relay_level', 'safety_relay', 'pulse_relay', 'timer', 'timer_multi', 'motor_brake', 'brake', 'protection', 'thermal');
put('click', 'pb_start', 'pb_stop', 'selector', 'selector3', 'cam', 'limit', 'estop', 'sw1', 'sw3', 'sw_mid', 'revsw', 'keycard', 'timeswitch', 'socket', 'socket1', 'socket_gfci', 'pressure_sw');
put('breaker', 'mcb', 'mccb', 'acb', 'isolator', 'rcd', 'rcbo', 'mpcb', 'dol', 'stardelta_starter', 'spd');
put('fuse', 'fuse');
put('motor', 'motor3', 'motor1', 'motor3_kdb', 'motor_2speed', 'motor_dc', 'motor_vibration', 'compressor', 'hyd_pump', 'stepper', 'servo');
put('drive', 'vfd', 'softstart', 'servo_drive', 'stepper_driver', 'converter', 'rectifier', 'psu', 'ssr');
put('xfmr', 'transformer');
put('buzzer', 'buzzer');
put('lamp', 'lamp', 'led', 'bulb');
put('fluor', 'fluorescent');
put('valve', 'solenoid', 'valve32', 'valve52', 'valve53', 'hyd_valve');
put('cylinder', 'cyl_single', 'cyl_double', 'cyl_rodless', 'hyd_cyl');
put('sensor', 'proximity', 'photo', 'temperature', 'encoder', 'laser', 'loadcell', 'cylsensor', 'level');

export const soundCat = (type: string): SoundCat => CAT[kindOf(type)] ?? CAT[type] ?? 'other';

export type EventKind =
  | 'clack-on' | 'clack-off' | 'click-on' | 'click-off' | 'breaker-on' | 'breaker-off'
  | 'trip' | 'fuse' | 'fail' | 'tick' | 'beep' | 'valve' | 'hiss' | 'thump';

export interface SoundEvent { kind: EventKind; id: string }

/** Các loại không phát tiếng khi đổi trạng thái (linh kiện thụ động, đồng hồ, dây). */
const SILENT = new Set(['resistor', 'capacitor', 'inductor', 'diode', 'zener', 'terminal', 'pe_terminal', 'busbar', 'voltmeter', 'ammeter', 'wattmeter', 'kwh', 'dmm', 'freqmeter', 'cosphi', 'scope', 'ohmmeter', 'megger', 'ct', 'pt', 'pressuregauge', 'thermometer', 'airgauge', 'airfilter', 'regulator', 'lubricator', 'silencer', 'source_ac3', 'source_ac1', 'source_dc', 'panel_main']);

const failed = (label: string | undefined) => !!label && label.startsWith('HỎNG');

/** So hai kết quả mô phỏng liên tiếp, trả về các sự kiện âm thanh (đã gộp, tối đa 8). */
export function diffSounds(
  prev: SimResult | null,
  next: SimResult | null,
  typeOf: (id: string) => string | undefined,
): SoundEvent[] {
  if (!prev || !next) return [];
  const out: SoundEvent[] = [];
  for (const [id, st] of Object.entries(next.status)) {
    const was = prev.status[id];
    if (!was) continue;
    const type = typeOf(id);
    if (!type) continue;
    const cat = soundCat(type);
    // Hỏng: tiếng nổ lép bép một lần
    if (failed(st.label) && !failed(was.label)) { out.push({ kind: 'fail', id }); continue; }
    // Bảo vệ nhảy
    if (st.tripped && !was.tripped) { out.push({ kind: cat === 'fuse' ? 'fuse' : 'trip', id }); continue; }
    if (SILENT.has(kindOf(type))) continue;
    if (st.active === was.active) continue;
    const on = st.active;
    switch (cat) {
      case 'clack': out.push({ kind: on ? 'clack-on' : 'clack-off', id }); break;
      case 'click': out.push({ kind: on ? 'click-on' : 'click-off', id }); break;
      case 'breaker': out.push({ kind: on ? 'breaker-on' : 'breaker-off', id }); break;
      case 'fuse': break;
      case 'valve': out.push({ kind: 'valve', id }); break;
      case 'cylinder': out.push({ kind: 'hiss', id }); break;
      case 'sensor': if (on) out.push({ kind: 'beep', id }); break;
      case 'motor': out.push({ kind: 'thump', id }); break;
      case 'lamp': case 'fluor': case 'other': case 'drive': case 'xfmr': out.push({ kind: 'tick', id }); break;
      case 'buzzer': break; // tiếng liên tục, không cần sự kiện
    }
  }
  // Gộp: mỗi loại tối đa 2 lần trong một lần cập nhật (contactor 3 cực không kêu 3 lần)
  const seen: Record<string, number> = {};
  const merged = out.filter((e) => ((seen[e.kind] = (seen[e.kind] ?? 0) + 1) <= 2));
  return merged.slice(0, 8);
}

export type Voice = 'motor' | 'drive' | 'xfmr' | 'buzzer' | 'fluor';
export interface Ambient { id: string; voice: Voice; /** 0..1 */ level: number; /** 0..1.5, tốc độ / tần số tương đối */ pitch: number }

/** Các tiếng chạy liên tục tại thời điểm hiện tại. */
export function ambientSounds(res: SimResult | null, typeOf: (id: string) => string | undefined): Ambient[] {
  if (!res) return [];
  const out: Ambient[] = [];
  for (const [id, st] of Object.entries(res.status)) {
    const type = typeOf(id);
    if (!type || failed(st.label)) continue;
    const cat = soundCat(type);
    if (cat === 'motor') {
      const sp = Math.abs(st.speed ?? (st.active ? 1 : 0));
      // Động cơ dừng (không active) thì không có tiếng, dù trạng thái còn ghi tốc độ danh định (motor3 dừng vẫn báo speed = 1).
      if (!st.active || sp < 0.03) continue;
      out.push({ id, voice: 'motor', level: st.starting ? 1 : 0.7, pitch: Math.min(1.5, sp) });
    } else if (cat === 'drive') {
      const f = st.freq ?? 0;
      if (kindOf(type) === 'vfd') { if (f > 0.5) out.push({ id, voice: 'drive', level: 0.6, pitch: Math.min(1.5, f / 50) }); }
      else if (st.active) out.push({ id, voice: 'drive', level: 0.4, pitch: 1 });
    } else if (cat === 'xfmr' && st.active) out.push({ id, voice: 'xfmr', level: 0.5, pitch: 1 });
    else if (cat === 'buzzer' && st.active) out.push({ id, voice: 'buzzer', level: 0.8, pitch: 1 });
    else if (cat === 'fluor' && st.active) out.push({ id, voice: 'fluor', level: 0.3, pitch: 1 });
  }
  return out.sort((a, b) => b.level - a.level).slice(0, 8);
}
