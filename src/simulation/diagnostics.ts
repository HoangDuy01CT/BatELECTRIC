import { getDef } from '../devices';
import { wiringChecks } from './wirecheck';
import type { CircuitProject } from '../model/types';
import { USAGE, USAGE_CATEGORIES } from './usage';
import type { DeviceStatus, MsgCat, SimMessage, SimResult, SimState } from './types';

/** Tên 10 nhóm thông báo (theo bảng yêu cầu). */
export const MSG_CATS: { id: MsgCat; name: string }[] = [
  { id: 'state', name: 'Trạng thái mô phỏng' },
  { id: 'power', name: 'Nguồn điện' },
  { id: 'wiring', name: 'Đấu nối' },
  { id: 'short', name: 'Ngắn mạch' },
  { id: 'overload', name: 'Quá tải' },
  { id: 'device', name: 'Thiết bị' },
  { id: 'protect', name: 'Bảo vệ' },
  { id: 'measure', name: 'Đo lường' },
  { id: 'error', name: 'Lỗi mô phỏng' },
  { id: 'guide', name: 'Hướng dẫn' },
];

import { kindOf } from '../devices/variants';
const BREAKERS = ['mcb', 'mccb', 'acb', 'rcd', 'rcbo', 'mpcb', 'fuse'];

/** Xếp thông báo vào nhóm: theo nội dung trước, rồi theo loại thiết bị phát ra thông báo. */
export function classify(m: SimMessage, project: CircuitProject): MsgCat {
  if (m.cat) return m.cat;
  const t = m.text;
  if (/ngắn mạch|chạm pha|chạm đất/i.test(t)) return 'short';
  if (/chưa có nguồn|mất nguồn|sai điện áp|ngược cực|đảo cực|sai cực|nguồn cấp không|nguồn vào không|điện áp lệch|cấp khoảng|cần \d+(-\d+)? V/i.test(t)) return 'power';
  if (/chưa mô phỏng|chưa hỗ trợ|lỗi chương trình|lỗi dữ liệu|không thể tính|không ổn định/i.test(t)) return 'error';
  if (/quá tải/i.test(t)) return 'overload';
  if (/chưa nối|chưa đấu|chưa kết nối|đấu sai/i.test(t)) return 'wiring';
  const type = m.deviceId ? project.devices[m.deviceId]?.type : undefined;
  if (type) {
    if (type === 'voltmeter' || type === 'freqmeter') return 'measure';
    if (type === 'thermal' || type === 'protection' || BREAKERS.includes(kindOf(type))) return 'protect';
  }
  if (/mất pha|nhảy|rơ-le nhiệt|áp tô mát/i.test(t)) return 'protect';
  return 'device';
}

const GUIDE: Partial<Record<MsgCat, string>> = {
  power:
    'Gợi ý nguồn điện: thêm Nguồn AC 3 pha / 1 pha / DC, nối L1-L2-L3 (và N) tới đầu vào áp tô mát rồi đóng áp tô mát. Kiểm tra điện áp định mức của tải trong bảng thuộc tính có khớp nguồn không, và nối đúng cực + / − với tải một chiều.',
  wiring:
    'Gợi ý đấu nối: kéo từ chân này sang chân kia để đấu dây. Cuộn dây phải đủ A1-A2, đèn đủ X1-X2, động cơ 3 pha đủ U1-V1-W1. Bấm vào dây rồi nhấn Delete để xoá dây sai; dùng "Đi dây thủ công" nếu muốn tự chọn đường đi.',
  short:
    'Khắc phục ngắn mạch: tìm dây nối trực tiếp giữa hai pha, giữa pha với N/PE hoặc giữa + và −; xoá dây đó và đặt tải (cuộn dây, đèn, động cơ) vào giữa hai điểm.',
  overload:
    'Kiểm tra quá tải: xem dòng từng nhánh trên thiết bị khi chạy, chọn áp tô mát / rơ-le nhiệt có dòng định mức phù hợp dòng tải (rơ-le nhiệt đặt gần dòng định mức động cơ), hoặc giảm tải. Mô phỏng chỉ tính dòng theo thông số tải, không giải đầy đủ mạch nên đây là ước lượng.',
  device:
    'Kiểm tra thiết bị: điện áp cuộn dây có khớp định mức; tiếp điểm tự giữ đã đấu song song nút START chưa; timer cần giữ nguồn đủ thời gian trễ; động cơ cần đủ pha và rơ-le nhiệt chưa nhảy.',
  protect:
    'Khắc phục bảo vệ: tìm nguyên nhân (quá tải, ngắn mạch, dòng rò) rồi sửa trước; sau đó reset bằng cách bấm vào thiết bị đã nhảy (áp tô mát đóng lại, rơ-le nhiệt RESET). Kiểm tra đủ ba pha và đúng thứ tự pha trước khi chạy lại.',
  measure: 'Kiểm tra đo lường: chọn đúng loại AC/DC và thang đo của đồng hồ, mắc đúng hai điểm cần đo.',
  error:
    'Lưu ý: thiết bị chưa hỗ trợ chỉ để vẽ, nối dây và lưu thông số. Thay bằng thiết bị đã mô phỏng hoặc bỏ ra khỏi mạch nếu cần chạy thử; lỗi chương trình PLC xem lại cột "Chương trình".',
};

export interface DiagCtx {
  project: CircuitProject;
  sim: SimState;
  status: Record<string, DeviceStatus>;
  messages: SimMessage[];
  wires: SimResult['wires'];
  /** Chân của thiết bị có điện (nối được tới một nguồn) hay không. */
  powerAt: (deviceId: string, pinId: string) => boolean;
  /** Các chạm đất tìm được (PE nối với dây mang điện). */
  earthFaults: string[];
  shorted: boolean;
  hasSource: boolean;
}

const REQUIRED: Record<string, string[][]> = {
  contactor: [['A1', 'A2']], relay: [['A1', 'A2']], timer: [['A1', 'A2']], solenoid: [['A1', 'A2']],
  lamp: [['X1', 'X2']], lamp_green: [['X1', 'X2']], lamp_red: [['X1', 'X2']], lamp_yellow: [['X1', 'X2']],
  bulb: [['X1', 'X2']], fluorescent: [['X1', 'X2']], buzzer: [['X1', 'X2']],
  motor3: [['U1', 'V1', 'W1']], motor3_kdb: [['U', 'V', 'W']], conveyor: [['U', 'V', 'W']], conveyor_pro: [['U', 'V', 'W']], conveyor_sort: [['U', 'V', 'W']], conveyor_safe: [['U', 'V', 'W']], motor_2speed: [['U1', 'V1', 'W1']], motor_vibration: [['U1', 'V1', 'W1']],
  stepper_driver: [['V+', 'V-']], servo_drive: [['L1', 'L2']],
  motor1: [['L', 'N']], motor_dc: [['A+', 'A-']], plc: [['L', 'N']], psu: [['L', 'N']], voltmeter: [['1', '2']],
  proximity: [['BN', 'BU']], photo: [['BN', 'BU']], level: [['BN', 'BU']], laser: [['BN', 'BU']],
};

/** Động cơ 3 pha có cầu nối sao/tam giác ngay trên hộp đấu dây nên nối chân cùng thiết bị là hợp lệ. */
const d3 = (type: string) => type.startsWith('motor');

const label = (project: CircuitProject, id: string) => project.devices[id]?.tag ?? id;

/** Chạy toàn bộ kiểm tra bổ sung, trả về danh sách thông báo đã gán nhóm và trạng thái có công dụng. */
export function diagnose(ctx: DiagCtx): { messages: SimMessage[]; status: Record<string, DeviceStatus> } {
  const { project, sim, wires } = ctx;
  const status = { ...ctx.status };
  const out: SimMessage[] = [...ctx.messages];
  const push = (cat: MsgCat, tone: SimMessage['tone'], text: string, deviceId?: string) => out.push({ cat, tone, text, deviceId });

  /* ---- Công dụng + trạng thái có điện cho thiết bị chưa mô phỏng chức năng ---- */
  for (const id of project.order) {
    const d = project.devices[id];
    const def = getDef(d.type);
    const u = USAGE[d.type];
    const st = status[id];
    if (st) {
      if ((['voltmeter', 'freqmeter', 'ammeter', 'wattmeter', 'cosphi'].includes(d.type)) && st.active && !/^(Sai|Quá)/.test(st.label) && !st.readout) {
        const m = /[\d.,]+( ?[kK]?[WVAΩ]| ?Hz)?/.exec(st.label.replace('cos φ = ', ''));
        if (m) status[id] = { ...st, readout: m[0].trim() };
      }
      if (u && !st.usage && (USAGE_CATEGORIES.includes(def.category) || ['proximity', 'photo', 'level', 'laser', 'pressure_sw', 'cylsensor'].includes(d.type)))
        status[id] = { ...status[id], usage: st.active ? u[1] : u[0] };
      continue;
    }
    if (!u) continue;
    const powered = def.pins.some((p) => ctx.powerAt(id, p.id));
    status[id] = powered
      ? { active: true, label: 'Có điện', tone: 'ok', usage: `${u[1]} (chưa mô phỏng chức năng chi tiết)` }
      : { active: false, label: 'Tắt – chưa có điện', tone: 'info', usage: u[0] };
  }

  /* ---- Đấu nối ---- */
  const wiredPins = new Map<string, Set<string>>();
  for (const c of project.connections) {
    for (const r of [c.from, c.to]) {
      if (!wiredPins.has(r.deviceId)) wiredPins.set(r.deviceId, new Set());
      wiredPins.get(r.deviceId)!.add(r.pinId);
    }
    const a = project.devices[c.from.deviceId];
    const b = project.devices[c.to.deviceId];
    if (!a || !b || !getDef(a.type).pins.some((p) => p.id === c.from.pinId) || !getDef(b.type).pins.some((p) => p.id === c.to.pinId))
      push('wiring', 'error', 'Kết nối không hợp lệ: có dây nối tới thiết bị hoặc chân không còn tồn tại. Hãy xoá dây đó.');
    else if (
      c.from.deviceId === c.to.deviceId &&
      !d3(a.type) &&
      (REQUIRED[a.type] ?? []).some((g) => g.includes(c.from.pinId) && g.includes(c.to.pinId))
    )
      push('wiring', 'warn', `Đấu sai chân: dây nối hai chân ${c.from.pinId} – ${c.to.pinId} của cùng thiết bị ${a.tag} (làm nối tắt chính nó).`, a.id);
  }
  if (project.order.length > 1 && project.connections.length > 0) {
    const loose = project.order.filter((id) => !wiredPins.has(id)).map((id) => label(project, id));
    if (loose.length) push('wiring', 'info', `Chưa đấu dây: ${loose.slice(0, 8).join(', ')}${loose.length > 8 ? ` và ${loose.length - 8} thiết bị khác` : ''}.`);
  } else if (project.order.length > 1 && project.connections.length === 0) {
    push('wiring', 'info', 'Chưa đấu dây: các thiết bị chưa được nối với nhau.');
  }
  for (const id of project.order) {
    const d = project.devices[id];
    const groups = REQUIRED[d.type];
    const have = wiredPins.get(id);
    if (!groups || !have) continue;
    for (const g of groups) {
      const got = g.filter((p) => have.has(p));
      if (got.length > 0 && got.length < g.length)
        push('wiring', 'warn', `Đầu dây chưa kết nối: ${d.tag} mới nối chân ${got.join(', ')}, còn thiếu chân ${g.filter((p) => !have.has(p)).join(', ')}.`, id);
    }
  }

  /* ---- Nguồn điện ---- */
  if (ctx.hasSource && project.connections.length > 0 && !Object.values(wires).some((w) => w.live) && !ctx.shorted)
    push('power', 'warn', 'Mất nguồn: có nguồn trong mạch nhưng không dây nào có điện. Kiểm tra dây từ nguồn tới áp tô mát và áp tô mát đã đóng chưa.');

  /* ---- Chạm đất ---- */
  for (const t of ctx.earthFaults) push('short', 'error', t);

  /* ---- Bảo vệ / quá tải ---- */
  for (const id of project.order) {
    const d = project.devices[id];
    if (d.type === 'thermal') {
      const after = Number(d.params.tripAfter) || 10;
      const h = sim.heat[id] ?? 0;
      if (sim.inputs[id]) push('protect', 'error', `Relay nhiệt ${d.tag} đã nhảy do quá tải: tiếp điểm 95-96 hở, 97-98 đóng. Bấm vào relay để reset.`, id);
      else if (h > 0) push('overload', 'warn', `Quá tải: ${d.tag} đang tích nhiệt ${h.toFixed(1)}/${after} s, sắp nhảy nếu tải không giảm.`, id);
    }
    if (BREAKERS.includes(kindOf(d.type)) && kindOf(d.type) !== 'fuse' && sim.inputs[id] === false)
      push('protect', 'info', `Thiết bị bảo vệ ${d.tag} đang CẮT (OFF): mạch phía sau không có điện. Bấm vào để đóng lại.`, id);
    if (kindOf(d.type) === 'timer') {
      const t = sim.timers[id];
      if (t?.powered && !t.out) {
        const delay = Number(d.params.delay) || 5;
        push('device', 'info', `Timer ${d.tag} chưa đủ thời gian: đã ${t.elapsed.toFixed(1)}/${delay} s.`, id);
      }
    }
  }

  /* ---- Dò lỗi đấu dây theo cấu trúc (PE, khoá chéo) ---- */
  out.push(...wiringChecks(project, status, ctx.powerAt, Object.values(wires).some((w) => w.live)));

  /* ---- Gán nhóm cho mọi thông báo, thêm hướng dẫn ---- */
  const classified = out.map((m) => ({ ...m, cat: classify(m, project) }));
  const present = new Set(classified.filter((m) => m.tone !== 'ok').map((m) => m.cat));
  for (const cat of ['power', 'wiring', 'short', 'overload', 'device', 'protect', 'measure', 'error'] as MsgCat[]) {
    // Thông báo chỉ mang tính thông tin (ví dụ nhắc giới hạn khí nén) không cần kèm hướng dẫn.
    const real = classified.some((m) => m.cat === cat && (m.tone === 'warn' || m.tone === 'error'));
    const infoOnlyWiring = cat === 'wiring' && classified.some((m) => m.cat === 'wiring');
    if ((real || infoOnlyWiring) && GUIDE[cat]) classified.push({ cat: 'guide', tone: 'info', text: GUIDE[cat]! });
  }
  void present;
  return { messages: classified, status };
}
