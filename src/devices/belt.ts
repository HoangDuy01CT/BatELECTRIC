import type { DeviceInstance } from '../model/types';

/** Hình học băng tải đa năng trong khung 2D (điểm ảnh) dùng chung cho vẽ và mô phỏng. */
export const BELT_GEOM = { w: 480, h: 170, l: 104, r: 468, y: 96, hh: 30, pad: 14 };
/** Vị trí hai cảm biến dọc băng (tỉ lệ 0-1 tính từ đầu trái). */
export const BELT_SENSOR_AT = [0.25, 0.85] as const;
/** Vị trí bộ gạt dọc băng chính (tỉ lệ 0-1 từ đầu trái); băng nhánh nằm bên dưới, từ đây tới cuối. */
export const BELT_PUSH_AT = 0.55;
/** Cảm biến S3 cuối băng nhánh (tỉ lệ theo chiều dài nhánh). */
export const BRANCH_SENSOR_AT = 0.8;
export const isBelt = (type: string) => type === 'conveyor_pro' || type === 'conveyor_sort' || type === 'conveyor_safe';
/** Băng có bộ gạt + băng nhánh + encoder (băng phân loại và băng an toàn có cân). */
export const isSortBelt = (type: string) => type === 'conveyor_sort' || type === 'conveyor_safe';
/** Vị trí bàn cân dọc băng chính (tỉ lệ 0-1 từ đầu trái), nằm trước bộ gạt. */
export const BELT_WEIGH_AT = 0.4;
export const BELT_GRAVITY = 9.81;
/** Hệ số ma sát giữa thùng và bề mặt băng. */
export const BELT_MU: Record<string, number> = { 'Băng cao su': 0.6, 'Băng PVC trơn': 0.35, 'Con lăn': 0.2 };

const n = (v: unknown, d: number) => (Number.isFinite(Number(v)) && String(v) !== '' ? Number(v) : d);

export interface BeltCfg {
  length: number; // m
  boxLen: number; // m
  boxKg: number;
  maxKg: number;
  vmax: number; // m/s ở tần số định mức
  tilt: number; // độ
  mu: number;
  ramp: number; // s
  autofeed: number; // s, 0 = tắt
  feedRight: boolean;
  drop: boolean; // rơi khỏi băng ở đầu ra
  pnp: boolean;
  maxBoxes: number;
  sort: boolean; // có bộ gạt + nhánh + encoder (băng phân loại)
  stroke: number; // s, hành trình xi lanh gạt
  ppr: number; // xung/vòng trục tang của encoder
  coilV: number;
  branchLen: number; // m
  boxH: number; // m, chiều cao thùng cỡ vừa
  mix: string; // kiểu cỡ thùng
  s1H: number; // m, độ cao lắp cảm biến S1 (0 = thấy mọi thùng)
  s2H: number;
  range: number; // m, tầm đo của cảm biến khoảng cách (ngõ AO)
  mur: number; // hệ số cản lăn của mặt băng
  pw: number; // W, công suất cơ có ích của động cơ + hộp số
  safe: boolean; // băng an toàn có cân (dây kéo, lệch băng, bàn cân)
  scaleLen: number; // m, chiều dài bàn cân
  wRange: number; // kg ứng với 10 V ngõ AW
  light: number; // cứ mỗi N thùng có 1 thùng thiếu hàng (nhẹ 60 %), 0 = tắt
  driftT: number; // s, băng chạy lệch quá thời gian này thì rách mép, 0 = không rách
}

export function beltCfg(d: DeviceInstance): BeltCfg {
  const p = d.params;
  const rpm = n(p.speed, 1450), ratio = Math.max(1, n(p.ratio, 30)), dia = Math.max(0.02, n(p.drum, 0.1));
  const kind = String(p.surface ?? 'Băng cao su');
  return {
    length: Math.max(0.5, n(p.length, 2)),
    boxLen: Math.max(0.05, n(p.boxLen, 0.3)),
    boxKg: Math.max(0, n(p.boxKg, 5)),
    maxKg: Math.max(1, n(p.maxKg, 60)),
    vmax: ((rpm / ratio) * Math.PI * dia) / 60,
    tilt: Math.max(0, Math.min(30, n(p.tilt, 0))),
    mu: BELT_MU[kind] ?? 0.6,
    ramp: String(p.brake ?? 'Không') === 'Có' ? 0.05 : Math.max(0.02, n(p.ramp, 0.4)),
    autofeed: Math.max(0, n(p.autofeed, 0)),
    feedRight: String(p.feedEnd ?? 'Đầu trái') === 'Đầu phải',
    drop: String(p.endAct ?? 'Rơi khỏi băng') === 'Rơi khỏi băng',
    pnp: String(p.sensor ?? 'PNP') === 'PNP',
    maxBoxes: 12,
    sort: isSortBelt(d.type),
    stroke: Math.max(0.05, n(p.stroke, 0.4)),
    ppr: Math.max(1, n(p.ppr, 600)),
    coilV: Math.max(1, n(p.coilV, 24)),
    branchLen: Math.max(0.5, n(p.length, 2)) * (1 - BELT_PUSH_AT) + 0.15,
    boxH: Math.max(0.02, n(p.boxH, 0.25)),
    mix: String(p.boxMix ?? 'Một cỡ (vừa)'),
    s1H: Math.max(0, n(p.s1H, 0)),
    s2H: Math.max(0, n(p.s2H, 0)),
    range: Math.max(0.1, n(p.range, 0.5)),
    mur: kind === 'Con lăn' ? 0.05 : 0.3,
    pw: Math.max(10, n(p.power, 0.37) * 1000 * 0.85),
    safe: d.type === 'conveyor_safe',
    scaleLen: Math.max(0.1, n(p.scaleLen, 0.4)),
    wRange: Math.max(0.5, n(p.wRange, 10)),
    light: Math.max(0, Math.round(n(p.lightEvery, 0))),
    driftT: Math.max(0, n(p.driftT, 10)),
  };
}

/** Thùng hàng trên băng: x là tâm (m) tính từ đầu băng. */
export interface Box { x: number; len: number; kg: number; h: number }

export interface BeltState {
  boxes: Box[];
  v: number; // vận tốc băng hiện tại (m/s, dương = sang phải)
  tv: number; // vận tốc đích
  cnt: number; // số thùng đã đi qua cảm biến phía ra
  feedT: number;
  s1: boolean;
  s2: boolean;
  over: boolean; // quá tải theo tải tối đa của băng
  slide: boolean; // thùng đang trượt ngược do dốc
  fed: boolean; // trạng thái nút thả thùng lần trước (bắt sườn lên)
  seq: number; // số thùng đã thả (chọn cỡ theo kiểu xen kẽ)
  load: number; // tải trên động cơ, % công suất định mức
  hgt: number; // chiều cao (m) của thùng đang ở dưới cảm biến khoảng cách S1, 0 nếu không có
  // Băng phân loại: băng nhánh bên dưới, xi lanh gạt, cảm biến S3
  branch?: Box[];
  p?: number; // độ duỗi của cần gạt 0 (thụt) .. 1 (duỗi)
  cntB?: number; // thùng đã ra tới cuối nhánh
  s3?: boolean;
  pushed?: number; // tổng thùng đã gạt sang nhánh
  // Băng an toàn có cân
  zA?: boolean; // dây kéo A đã giật (chốt, nhấn lại để reset)
  zB?: boolean;
  dA?: boolean; // băng đang lệch trái / phải (sự cố giả lập)
  dB?: boolean;
  torn?: boolean; // băng bị rách mép do chạy lệch quá lâu
  drT?: number; // s đã chạy khi lệch
  zT?: number; // s băng vẫn chạy sau khi giật dây kéo
  bp?: number; // mặt nạ bit các nút 2-5 ở lần trước (bắt sườn lên)
  wt?: number; // kg đang đè lên bàn cân
}

export const emptyBelt = (): BeltState => ({ boxes: [], v: 0, tv: 0, cnt: 0, feedT: 0, s1: false, s2: false, over: false, slide: false, fed: false, seq: 0, load: 0, hgt: 0, branch: [], p: 0, cntB: 0, s3: false, pushed: 0, zA: false, zB: false, dA: false, dB: false, torn: false, drT: 0, zT: 0, bp: 0, wt: 0 });

/** Cỡ thùng thứ n được thả: nhỏ / vừa / to theo kiểu chọn; kiểu xen kẽ lặp vừa-nhỏ-to-vừa-to-nhỏ. */
export function sizeOf(c: BeltCfg, seq: number): { f: number; kg: number; h: number } {
  const S = { f: 0.67, kg: 0.5, h: 0.6 }, M = { f: 1, kg: 1, h: 1 }, L = { f: 1.4, kg: 1.8, h: 1.5 };
  const pick = c.mix.startsWith('Xen') ? [M, S, L, M, L, S][seq % 6] : c.mix.startsWith('Chỉ') && c.mix.includes('nhỏ') ? S : c.mix.startsWith('Chỉ') && c.mix.includes('to') ? L : M;
  return pick;
}

const hits = (len: number, boxes: Box[], frac: number, minH: number) => boxes.some((b) => Math.abs(b.x - frac * len) < b.len / 2 && b.h > minH);
export const sensorHit = hits;

/** Tải trên động cơ (% công suất có ích): ma sát mặt băng + trọng lực khi dốc + cản băng không tải theo tốc độ. */
export function beltLoadPct(c: BeltCfg, s: BeltState): number {
  const kg = [...s.boxes, ...(s.branch ?? [])].reduce((a, b) => a + b.kg, 0);
  const th = (c.tilt * Math.PI) / 180;
  const v = Math.abs(s.v);
  const pFric = kg * BELT_GRAVITY * c.mur * Math.cos(th) * v;
  const pGrav = kg * BELT_GRAVITY * Math.sin(th) * s.v;
  return (100 * (pFric + Math.max(0, pGrav))) / c.pw + 12 * (v / Math.max(0.01, c.vmax));
}

/** Di chuyển một hàng thùng: chặn nhau, chặn đầu cuối, thùng rơi khi vượt mép (nếu cho phép). */
function moveRow(boxes: Box[], len: number, vb: number, dt: number, dropR: boolean, dropL: boolean): Box[] {
  const gap = 0.02;
  const b = boxes.map((x) => ({ ...x })).sort((p, q) => p.x - q.x);
  const right = vb >= 0;
  const order = right ? [...b.keys()].reverse() : [...b.keys()];
  for (const k of order) {
    const me = b[k];
    let x = me.x + vb * dt;
    const ahead = right ? b[k + 1] : b[k - 1];
    if (ahead) x = right ? Math.min(x, ahead.x - (ahead.len + me.len) / 2 - gap) : Math.max(x, ahead.x + (ahead.len + me.len) / 2 + gap);
    if (!(dropR && right)) x = Math.min(x, len - me.len / 2);
    if (!(dropL && !right)) x = Math.max(x, me.len / 2);
    me.x = x;
  }
  return b.filter((q) => !((dropR && q.x >= len) || (dropL && q.x <= 0)));
}

/** Một bước vật lý của băng tải: tốc độ băng bám theo đích, thùng chạy theo băng, trượt khi dốc quá ma sát, chặn nhau và chặn cuối băng.
 *  Băng phân loại thêm: cần gạt (cuộn dây Y1-Y2 cấp điện thì duỗi), thùng ở vị trí gạt bị đẩy xuống băng nhánh chạy chung động cơ. */
export function stepBelt(c: BeltCfg, s: BeltState, run: { run: boolean; dir: 1 | -1; speed: number }, feed: boolean, dt: number, coil = false, bt = 0): BeltState {
  const total = [...s.boxes, ...(s.branch ?? [])].reduce((a, b) => a + b.kg, 0);
  const over = total > c.maxKg;
  // Quá tải động cơ (tải > 160 %) làm băng chậm lại tỉ lệ nghịch.
  const lf = beltLoadPct(c, s);
  const heavy = lf > 160 ? Math.max(0.2, 160 / lf) : 1;
  // Nút 2-5 (bit 0-3): giật dây kéo A, B, giả lập lệch trái, lệch phải; mỗi lần nhấn đổi trạng thái (chốt).
  const bp = s.bp ?? 0;
  const edge = bt & ~bp;
  const flip = (cur: boolean | undefined, bit: number) => (edge & bit ? !cur : !!cur);
  const nzA = c.safe ? flip(s.zA, 1) : false, nzB = c.safe ? flip(s.zB, 2) : false, ndA = c.safe ? flip(s.dA, 4) : false, ndB = c.safe ? flip(s.dB, 8) : false;
  const tv = run.run && !s.torn ? run.dir * c.vmax * run.speed * (over ? 0.5 : 1) * heavy : 0;
  let v = s.v;
  const dv = (c.vmax / c.ramp) * dt;
  v = Math.abs(tv - v) <= dv ? tv : v + Math.sign(tv - v) * dv;
  const steep = Math.tan((c.tilt * Math.PI) / 180) > c.mu;
  // Dốc lớn hơn ma sát: thùng trượt ngược về đầu thấp (đầu trái) 0,3 m/s so với băng khi băng đứng, 0,15 m/s khi băng chạy.
  const slip = steep ? -(Math.abs(v) < 1e-3 ? 0.3 : 0.15) : 0;
  const vb = v + slip;
  let boxes = s.boxes.map((b) => ({ ...b }));
  let feedT = s.feedT;
  let seq = s.seq;
  const gap = 0.02;
  const wantFeed = (feed && !s.fed) || (c.autofeed > 0 && feedT + dt >= c.autofeed);
  feedT = c.autofeed > 0 ? (feedT + dt >= c.autofeed ? 0 : feedT + dt) : 0;
  if (wantFeed && boxes.length < c.maxBoxes) {
    const z = sizeOf(c, seq);
    const lightBox = c.light > 0 && (seq + 1) % c.light === 0;
    const nb: Box = { x: 0, len: c.boxLen * z.f, kg: c.boxKg * z.kg * (lightBox ? 0.6 : 1), h: c.boxH * z.h };
    nb.x = c.feedRight ? c.length - nb.len / 2 : nb.len / 2;
    if (!boxes.some((b) => Math.abs(b.x - nb.x) < (b.len + nb.len) / 2 + gap)) {
      boxes.push(nb);
      seq++;
    }
  }
  const before = boxes.map((b) => b.x).sort((a, b) => a - b);
  boxes = moveRow(boxes, c.length, vb, dt, c.drop && v > 1e-3, c.drop && v < -1e-3);
  const moved = steep && boxes.some((b, i) => b.x < (before[i] ?? b.x) - 1e-7);

  let p = s.p ?? 0;
  let branch = (s.branch ?? []).map((b) => ({ ...b }));
  let pushed = s.pushed ?? 0;
  if (c.sort) {
    p = Math.max(0, Math.min(1, p + (coil ? 1 : -1) * (dt / c.stroke)));
    if (p >= 0.6) {
      const xp = BELT_PUSH_AT * c.length;
      const hit = boxes.filter((b) => Math.abs(b.x - xp) < (b.len / 2) * 0.9);
      for (const b of hit) {
        // Chỉ đẩy xuống nhánh khi đầu nhánh còn chỗ.
        if (branch.some((q) => q.x < (q.len + b.len) / 2 + gap + b.len / 2)) continue;
        boxes = boxes.filter((y) => y !== b);
        branch.push({ ...b, x: b.len / 2 });
        pushed++;
      }
    }
    branch = moveRow(branch, c.branchLen, Math.max(0, v), dt, c.drop, false);
  }
  const s1 = hits(c.length, boxes, BELT_SENSOR_AT[0], c.s1H);
  const s2 = hits(c.length, boxes, BELT_SENSOR_AT[1], c.s2H);
  const s3 = c.sort && hits(c.branchLen, branch, BRANCH_SENSOR_AT, 0);
  const hgt = boxes.reduce((m, b) => (Math.abs(b.x - BELT_SENSOR_AT[0] * c.length) < b.len / 2 ? Math.max(m, b.h) : m), 0);
  let cnt = s.cnt;
  let cntB = s.cntB ?? 0;
  // Đếm thùng đi qua cảm biến phía ra (theo chiều chạy hiện tại) ở sườn lên.
  if (v >= 0 ? s2 && !s.s2 : s1 && !s.s1) cnt++;
  if (s3 && !s.s3) cntB++;
  // Bàn cân: khối lượng thùng đè lên bàn tính theo tỉ lệ phần thân thùng nằm trên bàn.
  const xw = BELT_WEIGH_AT * c.length;
  const wt = c.safe ? boxes.reduce((a, b) => {
    const ov = Math.max(0, Math.min(b.x + b.len / 2, xw + c.scaleLen / 2) - Math.max(b.x - b.len / 2, xw - c.scaleLen / 2));
    return a + (b.kg * ov) / b.len;
  }, 0) : 0;
  const moving = Math.abs(v) > 0.02;
  const drifting = ndA || ndB;
  const drT = drifting && moving ? (s.drT ?? 0) + dt : drifting ? (s.drT ?? 0) : 0;
  const torn = !!s.torn || (c.driftT > 0 && drT >= c.driftT);
  const zT = (nzA || nzB) && moving ? (s.zT ?? 0) + dt : 0;
  const next: BeltState = { boxes, v, tv, cnt, feedT, fed: feed, over, slide: moved, s1, s2, seq, load: 0, hgt, branch, p, cntB, s3, pushed, zA: nzA, zB: nzB, dA: ndA, dB: ndB, torn, drT, zT, bp: bt, wt };
  next.load = Math.round(beltLoadPct(c, next) * 10) / 10;
  return next;
}
