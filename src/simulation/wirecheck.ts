import { kindOf } from '../devices/variants';
import { pinKey } from '../model/circuit';
import type { CircuitProject } from '../model/types';
import { getDef } from '../devices';
import type { DeviceStatus, SimMessage } from './types';

/**
 * Dò lỗi đấu dây theo cấu trúc mạch (không cần chạy mô phỏng):
 *  - thiết bị vỏ kim loại đang có điện nhưng chân PE chưa nối;
 *  - hai contactor đảo chiều (cùng cấp một tải, đảo thứ tự pha) mà không có khoá chéo.
 * Mỗi thông báo gồm nguyên nhân và cách sửa. Đây là kiểm tra theo dây nối, không phải bộ giải mạch:
 * mạch khoá chéo bằng cách khác (nút nhấn liên động cơ khí, PLC) có thể bị báo nhầm - thông báo nêu rõ điều đó.
 */

/** Thiết bị có vỏ kim loại cần nối PE khi có điện. */
export const NEEDS_PE = new Set([
  'motor3', 'motor1', 'motor3_kdb', 'conveyor', 'conveyor_pro', 'conveyor_sort', 'conveyor_safe', 'motor_2speed', 'motor_dc', 'motor_vibration', 'motor_brake', 'servo', 'stepper', 'servo_drive',
  'vfd', 'psu', 'compressor', 'socket',
]);

class UF {
  p = new Map<string, string>();
  find(k: string): string {
    let r = k;
    while ((this.p.get(r) ?? r) !== r) r = this.p.get(r)!;
    let c = k;
    while ((this.p.get(c) ?? c) !== r) {
      const n = this.p.get(c) ?? c;
      this.p.set(c, r);
      c = n;
    }
    return r;
  }
  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.p.set(ra, rb);
  }
}

export function wiringChecks(
  project: CircuitProject,
  status: Record<string, DeviceStatus>,
  powerAt: (deviceId: string, pinId: string) => boolean,
  running: boolean,
): SimMessage[] {
  const out: SimMessage[] = [];
  const uf = new UF();
  for (const c of project.connections) uf.union(pinKey(c.from), pinKey(c.to));
  const wired = new Set<string>();
  for (const c of project.connections) {
    wired.add(pinKey(c.from));
    wired.add(pinKey(c.to));
  }
  const node = (dev: string, pin: string) => uf.find(pinKey({ deviceId: dev, pinId: pin }));
  const hasWire = (dev: string, pin: string) => wired.has(pinKey({ deviceId: dev, pinId: pin }));

  // 1. Thiếu PE.
  if (running) {
    for (const id of project.order) {
      const d = project.devices[id];
      if (!NEEDS_PE.has(d.type)) continue;
      const def = getDef(d.type);
      if (!def.pins.some((p) => p.id === 'PE')) continue;
      if (hasWire(id, 'PE')) continue;
      const energised = status[id]?.active || def.pins.some((p) => p.id !== 'PE' && powerAt(id, p.id));
      if (!energised) continue;
      out.push({
        cat: 'wiring', tone: 'warn', deviceId: id,
        text: `${d.tag}: chưa nối dây tiếp địa PE. Nguyên nhân: vỏ kim loại không có đường dẫn dòng rò xuống đất, nếu cách điện hỏng vỏ sẽ mang điện. Cách sửa: nối chân PE của ${d.tag} (dây vàng-xanh) tới chân PE của nguồn hoặc cầu đấu tiếp địa.`,
      });
    }
  }

  // 2. Hai contactor đảo chiều không có khoá chéo.
  const cons = project.order.filter((id) => kindOf(project.devices[id].type) === 'contactor');
  const seen = new Set<string>();
  for (let i = 0; i < cons.length; i++) {
    for (let j = i + 1; j < cons.length; j++) {
      const a = cons[i];
      const b = cons[j];
      // Đảo chiều: hai contactor cùng nhận từ một bộ ba nút nguồn và cùng cấp một bộ ba nút tải,
      // nhưng ghép cực (vào i -> ra i) khác nhau, tức là đổi thứ tự pha. Nếu ghép giống hệt thì chỉ là hai contactor song song.
      const poles = (x: string) => [['1', '2'], ['3', '4'], ['5', '6']].map(([i, o]) => `${node(x, i)}>${node(x, o)}`);
      const ins = (x: string) => ['1', '3', '5'].map((p) => node(x, p));
      const outs = (x: string) => ['2', '4', '6'].map((p) => node(x, p));
      const sameSet = (u: string[], v: string[]) => new Set(u).size === 3 && new Set(v).size === 3 && u.every((k) => v.includes(k));
      if (![...'123456'].every((p) => hasWire(a, p) && hasWire(b, p))) continue;
      if (!sameSet(ins(a), ins(b)) || !sameSet(outs(a), outs(b))) continue;
      const pa = poles(a);
      const pb = poles(b);
      if (pa.every((k) => pb.includes(k))) continue;
      const key = `${a}|${b}`;
      if (seen.has(key)) continue;
      seen.add(key);
      // Khoá chéo: tiếp điểm NC (21-22) của contactor này nối thẳng vào chân cuộn dây của contactor kia.
      const interlocked = (x: string, y: string) =>
        ['21', '22'].some((nc) => ['A1', 'A2'].some((coil) => node(x, nc) === node(y, coil) && hasWire(x, nc)));
      const ia = interlocked(b, a);
      const ib = interlocked(a, b);
      if (ia && ib) continue;
      const ta = project.devices[a].tag;
      const tb = project.devices[b].tag;
      const missing = !ia && !ib ? `${ta} và ${tb}` : !ia ? `${ta} (thiếu tiếp điểm NC của ${tb})` : `${tb} (thiếu tiếp điểm NC của ${ta})`;
      out.push({
        cat: 'wiring', tone: 'warn', deviceId: a,
        text: `${ta} và ${tb} là hai contactor đảo chiều (cùng cấp một tải, đảo thứ tự pha) nhưng chưa có khoá chéo: ${missing}. Nguyên nhân: nếu hai contactor cùng hút, hai pha bị nối tắt qua nhau (ngắn mạch pha-pha). Cách sửa: nối tiếp tiếp điểm thường đóng 21-22 của ${tb} vào cuộn dây A1 của ${ta}, và 21-22 của ${ta} vào cuộn dây A1 của ${tb}. (Nếu bạn đã khoá bằng nút nhấn liên động hoặc PLC thì bỏ qua cảnh báo này.)`,
      });
    }
  }
  return out;
}
