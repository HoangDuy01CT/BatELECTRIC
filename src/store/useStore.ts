import { create } from 'zustand';
import { getDef } from '../devices';
import {
  addConnection,
  addTapConnection,
  tapHostPin,
  addDevice as addDeviceToProject,
  changeDeviceType,
  type ConnectResult,
  createStarterProject,
  isStarterOnly,
  duplicateDevice,
  movePlacement,
  removeDevice,
  rotateDevice,
  setParam as setParamOnProject,
  setTag as setTagOnProject,
  type TagResult,
} from '../model/circuit';
import { fitBounds, screenToWorld, zoomAt } from '../model/camera';
import { deviceBounds, sizeOf, unionBounds } from '../model/geometry';
import { replaceDevice, resetFault } from '../simulation/engine';
import { seriesIcu } from '../simulation/protection';
import { contactorSeriesOf } from '../devices/contactorSeries';
import { kindOf } from '../devices/variants';
import { createSim, cycleLevel, setPos, springBack, stepPos, evaluate, isMomentary, needsTick, setInput, setLevel, settle, step } from '../simulation/engine';
import { shortIfJoined } from '../wiring/nets';
import { forgetLast, listProjects, saveProject } from '../storage/projects';
import { TEMPLATES } from '../simulation/templates';
import type { SimResult, SimState } from '../simulation/types';
import type { Camera, CircuitProject, PinRef, Point, Size, ViewMode } from '../model/types';

export interface WiringState {
  from: PinRef;
  /** Vị trí con trỏ trên không gian làm việc của trang đang kéo dây. */
  cursor: Point;
  /** Chân đang rê chuột tới (nếu có). */
  hover: PinRef | null;
  /** Chế độ đi dây thủ công: dây không tự tìm đường mà đi qua các điểm người dùng bấm. */
  manual: boolean;
  /** Các điểm gấp khúc đã bấm (toạ độ không gian làm việc, đã bám lưới). */
  points: Point[];
  /** Trang đang đi dây (điểm gấp khúc chỉ lưu cho trang này). */
  view: ViewMode;
  /** Rẽ nhánh bắt đầu từ giữa một dây: dây chủ, vị trí s và toạ độ điểm xuất phát. `from` khi đó là chân đầu của dây chủ. */
  tapFrom?: { wireId: string; s: number; pt: Point };
  /** Đang rê tới thân một dây khác: thả ở đây là rẽ nhánh vào dây đó. */
  tapTo?: { wireId: string; s: number; pt: Point } | null;
}

const HISTORY_LIMIT = 100;
const DEFAULT_CAMERA: Camera = { x: 40, y: 40, zoom: 1 };

export interface AppState {
  /** MỘT bộ dữ liệu mạch điện duy nhất; hai trang chỉ là hai cách thể hiện. */
  project: CircuitProject;
  view: ViewMode;
  /** Thiết bị đang chọn: dùng chung cho cả hai trang nên trang nào cũng làm nổi bật đúng thiết bị. */
  selectedId: string | null;
  /** Dây đang chọn (loại trừ với thiết bị đang chọn). */
  selectedWireId: string | null;
  /** Các dây chọn thêm (chọn nhiều); cùng với selectedWireId tạo thành tập dây đang chọn. */
  extraWires: string[];
  /** Thêm dây vào tập đang chọn, hoặc bỏ dây đó khỏi tập. */
  toggleWire: (id: string) => void;
  /** Chế độ "chọn nhiều dây": mỗi lần bấm dây là thêm/bỏ khỏi tập chọn (cho điện thoại, không có phím Shift). */
  multiWire: boolean;
  setMultiWire: (v: boolean) => void;
  /** Nhãn hiện trên dây: không, tên mạng (L1, N, PE...), hoặc tiết diện và chiều dài. */
  wireLabels: 'off' | 'net' | 'cable';
  setWireLabels: (m: 'off' | 'net' | 'cable') => void;
  /** Nối liên tiếp: sau khi nối xong, chân xuất phát vẫn được giữ để bấm tiếp các chân khác. */
  chain: boolean;
  setChain: (v: boolean) => void;
  chainFrom: PinRef | null;
  setChainFrom: (r: PinRef | null) => void;
  /** Dây đang được kéo từ một chân. */
  wiring: WiringState | null;
  /** Kiểu đi dây: tự động (tránh thiết bị) hoặc thủ công (bấm từng điểm gấp khúc). */
  wireMode: 'auto' | 'manual';
  /** Màu cho dây mới; null = tự động theo tên chân. */
  wireColor: string | null;
  setWireMode: (m: 'auto' | 'manual') => void;
  setWireColor: (c: string | null) => void;
  addWaypoint: (p: Point) => void;
  /** Đổi màu một dây đã nối (null = trở về màu tự động). */
  setConnectionColor: (id: string, color: string | null, end?: 'both' | 'A' | 'B') => void;
  /** Đặt tiết diện (mm²) và chiều dài (m) của dây; null = xoá khai báo. */
  setConnectionCable: (id: string, cable: { section?: number | null; length?: number | null }) => void;
  /** Dời một điểm gấp khúc của dây thủ công. */
  moveWaypoint: (id: string, index: number, p: Point) => void;
  /** Xoá đường thủ công của dây trên trang hiện tại: dây tự động đi lại. */
  clearWireRoute: (id: string) => void;
  /** Vị trí nhìn riêng của từng trang, giữ nguyên khi chuyển trang. */
  cameras: Record<ViewMode, Camera>;
  canvasSize: Size;
  past: CircuitProject[];
  future: CircuitProject[];
  /** Trạng thái mô phỏng; null = đang ở chế độ chỉnh sửa. */
  sim: SimState | null;
  simResult: SimResult | null;
  /** Đang tạm dừng: thời gian, bộ định thời và thao tác đều đứng yên. */
  simPaused: boolean;
  /** Nhật ký trạng thái mô phỏng (bắt đầu, tạm dừng, tiếp tục, hoàn tất). */
  simLog: { t: number; text: string }[];
  /** Kết quả lần chạy vừa xong, hiện ở bảng mô phỏng cho tới khi đóng. */
  lastRun: { t: number; errors: number; warns: number } | null;
  pauseSim: () => void;
  resumeSim: () => void;
  dismissLastRun: () => void;
  templateId: string | null;
  /** Trạng thái lưu: saved = đã lưu, error = không lưu được (bộ nhớ trình duyệt đầy/bị chặn). */
  saveState: 'idle' | 'saved' | 'error';
  savedAt: number | null;
  /** Lưu dự án hiện tại vào trình duyệt. Dự án trống chưa từng lưu thì bỏ qua. */
  persist: () => boolean;
  toast: { id: number; text: string; tone: 'ok' | 'error' | 'info' } | null;
  notify: (text: string, tone?: 'ok' | 'error' | 'info') => void;
  dialog: 'projects' | 'wiring' | null;
  setDialog: (d: 'projects' | 'wiring' | null) => void;
  busy: string | null;
  setBusy: (b: string | null) => void;
  /** Mở một dự án có sẵn (từ kho lưu hoặc tệp), thay thế dự án hiện tại. */
  openProject: (p: CircuitProject) => void;

  startSim: () => void;
  stopSim: () => void;
  simInput: (id: string, value: boolean) => void;
  /** Rơ le mức nước: bấm để đổi mức (Cạn → Giữa → Đầy → Giữa → Cạn) hoặc đặt thẳng mức 0 / 1 / 2. */
  simCycleLevel: (id: string) => void;
  simSetLevel: (id: string, level: 0 | 1 | 2) => void;
  simReplace: (id: string) => void;
  simResetFault: (id: string) => void;
  simStepPos: (id: string, dir: 1 | -1) => void;
  simSetPos: (id: string, pos: number) => void;
  simSpringBack: (id: string) => void;
  simTick: (dt: number) => void;
  releaseMomentary: () => void;
  loadTemplate: (id: string) => void;

  setView: (v: ViewMode) => void;
  select: (id: string | null) => void;
  selectWire: (id: string | null) => void;
  startWire: (from: PinRef, cursor: Point) => void;
  moveWire: (cursor: Point, hover: PinRef | null, tapTo?: { wireId: string; s: number; pt: Point } | null) => void;
  /** Bắt đầu rẽ nhánh từ điểm (wireId, s) giữa một dây. */
  startBranch: (wireId: string, s: number, pt: Point, cursor: Point) => void;
  /** Đặt cả đường đi thủ công của một dây (trang hiện tại), không lưu mốc hoàn tác. */
  setWireRoute: (id: string, pts: Point[]) => void;
  /** Bỏ một điểm gấp khúc của đường đi thủ công. */
  removeWaypoint: (id: string, index: number) => void;
  /** Kết thúc kéo dây: tạo kết nối nếu thả đúng chân hợp lệ. */
  finishWire: () => ConnectResult | 'cancelled';
  cancelWire: () => void;
  changeType: (id: string, newType: string) => number;
  setCamera: (view: ViewMode, cam: Camera) => void;
  setCanvasSize: (s: Size) => void;
  zoomBy: (factor: number) => void;
  fitView: () => void;

  /** Lưu mốc hoàn tác trước khi thay đổi. */
  checkpoint: () => void;
  addDevice: (type: string, at?: Point) => string;
  moveDevice: (id: string, x: number, y: number) => void;
  rotateSelected: () => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  setTag: (id: string, tag: string) => TagResult;
  setParam: (id: string, key: string, value: string | number) => void;
  /** Chỉnh thông số cho phép khi đang chạy mô phỏng (tần số đặt trên bàn phím biến tần). */
  simSetParam: (id: string, key: string, value: number) => void;
  setName: (name: string) => void;
  newProject: () => void;
  undo: () => void;
  redo: () => void;
}

const initialProject = createStarterProject();

const fitFor = (project: CircuitProject, view: ViewMode, canvas: Size): Camera => {
  const list = project.order.map((id) =>
    deviceBounds(sizeOf(getDef(project.devices[id].type), view), project.layouts[view][id]),
  );
  const b = unionBounds(list);
  return b ? fitBounds({ x: b.x - 30, y: b.y - 40, w: b.w + 60, h: b.h + 90 }, canvas) : DEFAULT_CAMERA;
};

const keepWire = (id: string | null, p: CircuitProject): string | null =>
  id && p.connections.some((c) => c.id === id) ? id : null;

function loadLabels(): 'off' | 'net' | 'cable' {
  try {
    const v = localStorage.getItem('batelectric.wireLabels');
    if (v === 'net' || v === 'cable') return v;
  } catch { /* bỏ qua */ }
  return 'off';
}

export const useStore = create<AppState>()((set, get) => {
  /** Áp dụng một thay đổi có lưu lịch sử. */
  const commit = (next: CircuitProject) => {
    const s = get();
    if (next === s.project) return;
    set({
      project: next,
      past: [...s.past, s.project].slice(-HISTORY_LIMIT),
      future: [],
    });
  };

  return {
    project: initialProject,
    view: 'view2d',
    selectedId: null,
    selectedWireId: null,
    extraWires: [],
    multiWire: false,
    setMultiWire: (multiWire) => set({ multiWire }),
    wireLabels: loadLabels(),
    setWireLabels: (wireLabels) => {
      try { localStorage.setItem('batelectric.wireLabels', wireLabels); } catch { /* bỏ qua */ }
      set({ wireLabels });
    },
    chain: false,
    setChain: (chain) => set({ chain, chainFrom: null }),
    chainFrom: null,
    setChainFrom: (chainFrom) => set({ chainFrom }),
    wiring: null,
    simPaused: false,
    simLog: [],
    lastRun: null,
    wireMode: 'auto',
    wireColor: null,
    cameras: { view2d: DEFAULT_CAMERA, schematic: DEFAULT_CAMERA },
    canvasSize: { w: 1000, h: 700 },
    past: [],
    future: [],
    sim: null,
    simResult: null,
    templateId: null,
    saveState: 'idle',
    savedAt: null,
    toast: null,
    notify: (text, tone = 'ok') => set({ toast: { id: Date.now() + Math.random(), text, tone } }),
    dialog: null,
    setDialog: (dialog) => set({ dialog }),
    busy: null,
    setBusy: (busy) => set({ busy }),

    persist: () => {
      const { project } = get();
      if (isStarterOnly(project) && !listProjects().some((m) => m.id === project.id)) return true;
      const res = saveProject(project);
      set(res.ok ? { saveState: 'saved', savedAt: Date.now() } : { saveState: 'error' });
      return res.ok;
    },
    openProject: (project) => {
      const canvas = get().canvasSize;
      set({
        project,
        sim: null,
        simResult: null,
        templateId: null,
        selectedId: null,
        selectedWireId: null,
        wiring: null,
        past: [],
        future: [],
        saveState: 'idle',
        cameras: { view2d: fitFor(project, 'view2d', canvas), schematic: fitFor(project, 'schematic', canvas) },
      });
    },

    startSim: () => {
      const { project } = get();
      const sim = settle(project, createSim(project));
      set({
        sim,
        simResult: evaluate(project, sim),
        selectedId: null,
        selectedWireId: null,
        wiring: null,
        simPaused: false,
        simLog: [{ t: 0, text: 'Đã bắt đầu mô phỏng.' }],
        lastRun: null,
      });
    },
    stopSim: () => {
      const { sim, simResult } = get();
      const msgs = simResult?.messages ?? [];
      set({
        sim: null,
        simResult: null,
        simPaused: false,
        simLog: [],
        lastRun: sim
          ? {
              t: sim.time,
              errors: msgs.filter((m) => m.tone === 'error').length,
              warns: msgs.filter((m) => m.tone === 'warn').length,
            }
          : null,
      });
    },
    pauseSim: () => {
      const { sim, simPaused, simLog } = get();
      if (!sim || simPaused) return;
      set({ simPaused: true, simLog: [...simLog, { t: sim.time, text: 'Mô phỏng đã tạm dừng.' }] });
    },
    resumeSim: () => {
      const { sim, simPaused, simLog } = get();
      if (!sim || !simPaused) return;
      set({ simPaused: false, simLog: [...simLog, { t: sim.time, text: 'Mô phỏng tiếp tục chạy.' }] });
    },
    dismissLastRun: () => set({ lastRun: null }),
    simInput: (id, value) => {
      const { sim, project, simPaused } = get();
      if (!sim || simPaused) return;
      const next = settle(project, setInput(sim, id, value));
      if (next !== sim) set({ sim: next, simResult: evaluate(project, next) });
    },
    simCycleLevel: (id) => {
      const { sim, project, simPaused } = get();
      if (!sim || simPaused) return;
      const next = settle(project, cycleLevel(sim, id));
      set({ sim: next, simResult: evaluate(project, next) });
    },
    simSetLevel: (id, level) => {
      const { sim, project, simPaused } = get();
      if (!sim || simPaused) return;
      const next = settle(project, setLevel(sim, id, level));
      set({ sim: next, simResult: evaluate(project, next) });
    },
    simStepPos: (id, dir) => {
      const { sim, project, simPaused } = get();
      if (!sim || simPaused) return;
      const next = settle(project, stepPos(project, sim, id, dir));
      if (next !== sim) set({ sim: next, simResult: evaluate(project, next) });
    },
    simSetPos: (id, pos) => {
      const { sim, project, simPaused } = get();
      if (!sim || simPaused) return;
      const next = settle(project, setPos(project, sim, id, pos));
      if (next !== sim) set({ sim: next, simResult: evaluate(project, next) });
    },
    simSpringBack: (id) => {
      const { sim, project, simPaused } = get();
      if (!sim || simPaused) return;
      const next = settle(project, springBack(project, sim, id));
      if (next !== sim) set({ sim: next, simResult: evaluate(project, next) });
    },
    simTick: (dt) => {
      const { sim, project, simPaused } = get();
      if (!sim || simPaused || !needsTick(project, sim)) return;
      const next = step(project, sim, dt);
      set({ sim: next, simResult: evaluate(project, next) });
    },
    releaseMomentary: () => {
      const { sim, project } = get();
      if (!sim) return;
      let cur = sim;
      for (const key of Object.keys(cur.inputs)) {
        const t = project.devices[key.split(':')[0]]?.type;
        if (t && isMomentary(t) && cur.inputs[key]) cur = settle(project, setInput(cur, key, false));
      }
      if (cur !== sim) set({ sim: cur, simResult: evaluate(project, cur) });
    },
    loadTemplate: (id) => {
      const tpl = TEMPLATES.find((t) => t.id === id);
      if (!tpl) return;
      const project = tpl.build();
      const canvas = get().canvasSize;
      set({
        project,
        sim: null,
        simResult: null,
        templateId: id,
        saveState: 'idle',
        selectedId: null,
        selectedWireId: null,
        wiring: null,
        past: [],
        future: [],
        cameras: { view2d: fitFor(project, 'view2d', canvas), schematic: fitFor(project, 'schematic', canvas) },
      });
    },

    setView: (view) => set({ view }),
    select: (id) => set({ selectedId: id, selectedWireId: null, extraWires: [], chainFrom: null }),
    selectWire: (id) => set({ selectedWireId: id, selectedId: null, extraWires: [] }),
    toggleWire: (id) =>
      set((s) => {
        if (!s.selectedWireId) return { selectedWireId: id, selectedId: null, extraWires: [] };
        if (id === s.selectedWireId) {
          const [first, ...rest] = s.extraWires;
          return { selectedWireId: first ?? null, extraWires: rest };
        }
        return { selectedId: null, extraWires: s.extraWires.includes(id) ? s.extraWires.filter((x) => x !== id) : [...s.extraWires, id] };
      }),

    startWire: (from, cursor) =>
      get().sim
        ? undefined
        : set((s) => ({
            wiring: { from, cursor, hover: null, manual: s.wireMode === 'manual', points: [], view: s.view },
            selectedId: null,
            selectedWireId: null,
          })),
    setWireMode: (m) => set({ wireMode: m, wiring: null }),
    setWireColor: (c) => set({ wireColor: c }),
    addWaypoint: (p) =>
      set((s) => {
        if (!s.wiring) return {};
        const last = s.wiring.points[s.wiring.points.length - 1];
        if (last && last.x === p.x && last.y === p.y) return {};
        return { wiring: { ...s.wiring, points: [...s.wiring.points, p] } };
      }),
    setConnectionColor: (id, color, end = 'both') => {
      if (get().sim) return;
      const { project, selectedWireId, extraWires } = get();
      const group = selectedWireId && (id === selectedWireId || extraWires.includes(id)) ? new Set([selectedWireId, ...extraWires]) : new Set([id]);
      commit({
        ...project,
        connections: project.connections.map((c) => {
          if (!group.has(c.id)) return c;
          if (end === 'B') {
            const { colorB: _b, ...restB } = c;
            void _b;
            return color ? { ...restB, colorB: color } : restB;
          }
          const { color: _old, colorB: _oldB, ...rest } = c;
          void _old;
          void _oldB;
          // 'both': cả dây một màu. 'A': chỉ đổi đầu A, giữ nguyên màu đầu B đã chọn.
          const keepB = end === 'A' && c.colorB ? { colorB: c.colorB } : {};
          return color ? { ...rest, color, ...keepB } : { ...rest, ...keepB };
        }),
      });
    },
    setConnectionCable: (id, cable) => {
      if (get().sim) return;
      const { project } = get();
      commit({
        ...project,
        connections: project.connections.map((c) => {
          if (c.id !== id) return c;
          const next = { ...c };
          for (const k of ['section', 'length'] as const) {
            if (!(k in cable)) continue;
            const v = cable[k];
            if (v === null || v === undefined || !Number.isFinite(v) || v <= 0) delete next[k];
            else next[k] = v;
          }
          return next;
        }),
      });
    },
    moveWaypoint: (id, index, p) => {
      const { project, view } = get();
      set({
        project: {
          ...project,
          connections: project.connections.map((c) => {
            const via = c.route?.[view];
            if (c.id !== id || !via || !via[index]) return c;
            const next = via.map((q, i) => (i === index ? p : q));
            return { ...c, route: { ...c.route, [view]: next } };
          }),
        },
      });
    },
    clearWireRoute: (id) => {
      if (get().sim) return;
      const { project, view } = get();
      commit({
        ...project,
        connections: project.connections.map((c) => {
          if (c.id !== id || !c.route) return c;
          const route = { ...c.route };
          delete route[view];
          const { route: _r, ...rest } = c;
          void _r;
          return route.view2d || route.schematic ? { ...rest, route } : rest;
        }),
      });
    },
    moveWire: (cursor, hover, tapTo = null) =>
      set((s) => (s.wiring ? { wiring: { ...s.wiring, cursor, hover, tapTo: hover ? null : tapTo } } : {})),
    startBranch: (wireId, s0, pt, cursor) => {
      const { project, sim, view } = get();
      const host = tapHostPin(project, { wireId, s: s0 });
      if (sim || !host) return;
      set({
        wiring: { from: host, cursor, hover: null, manual: false, points: [], view, tapFrom: { wireId, s: s0, pt }, tapTo: null },
        selectedId: null,
        selectedWireId: null,
        extraWires: [],
      });
    },
    setWireRoute: (id, pts) => {
      const { project, view } = get();
      set({
        project: {
          ...project,
          connections: project.connections.map((c) => (c.id === id ? { ...c, route: { ...c.route, [view]: pts } } : c)),
        },
      });
    },
    removeWaypoint: (id, index) => {
      if (get().sim) return;
      const { project, view } = get();
      commit({
        ...project,
        connections: project.connections.map((c) => {
          const via = c.route?.[view];
          if (c.id !== id || !via) return c;
          const next = via.filter((_, i) => i !== index);
          const route = { ...c.route };
          if (next.length) route[view] = next;
          else delete route[view];
          const { route: _r, ...rest } = c;
          void _r;
          return route.view2d || route.schematic ? { ...rest, route } : rest;
        }),
      });
    },
    cancelWire: () => set({ wiring: null }),
    finishWire: () => {
      if (get().sim) return 'cancelled';
      const { wiring, project } = get();
      set({ wiring: null });
      const tap = wiring?.tapFrom ?? wiring?.tapTo ?? null;
      if (!wiring || (!wiring.hover && !(tap && !wiring.tapFrom))) return 'cancelled';
      const a = wiring.tapFrom ? wiring.hover : wiring.from;
      if (!a) return 'cancelled';
      const res = tap && !(wiring.hover && !wiring.tapFrom)
        ? addTapConnection(project, a, { wireId: tap.wireId, s: tap.s })
        : addConnection(project, wiring.from, wiring.hover!);
      if (res.result === 'ok') {
        const other = tap ? tapHostPin(project, { wireId: tap.wireId, s: tap.s }) : wiring.hover;
        const bad = other ? shortIfJoined(project, a, other) : null;
        if (bad) get().notify(bad + ' Dây vẫn được nối; xoá dây nếu đấu nhầm.', 'error');
        if (get().chain) set({ chainFrom: wiring.from });
        const { wireColor } = get();
        const extra: { color?: string; route?: { view2d?: Point[]; schematic?: Point[] } } = {};
        if (wireColor) extra.color = wireColor;
        if (wiring.points.length > 0 && !tap) extra.route = { [wiring.view]: wiring.points };
        commit(
          Object.keys(extra).length
            ? { ...res.project, connections: res.project.connections.map((c) => (c.id === res.id ? { ...c, ...extra } : c)) }
            : res.project,
        );
        set({ selectedWireId: res.id ?? null });
      }
      return res.result;
    },
    changeType: (id, newType) => {
      if (get().sim) return 0;
      const { project } = get();
      const res = changeDeviceType(project, id, newType);
      commit(res.project);
      return res.dropped;
    },
    setCamera: (view, cam) => set((s) => ({ cameras: { ...s.cameras, [view]: cam } })),
    setCanvasSize: (canvasSize) => set({ canvasSize }),

    zoomBy: (factor) => {
      const { view, cameras, canvasSize } = get();
      const cam = zoomAt(cameras[view], factor, { x: canvasSize.w / 2, y: canvasSize.h / 2 });
      set({ cameras: { ...cameras, [view]: cam } });
    },

    fitView: () => {
      const { project, view, cameras, canvasSize } = get();
      const list = project.order.map((id) =>
        deviceBounds(sizeOf(getDef(project.devices[id].type), view), project.layouts[view][id]),
      );
      const b = unionBounds(list);
      const cam = b
        ? fitBounds({ x: b.x - 30, y: b.y - 40, w: b.w + 60, h: b.h + 90 }, canvasSize)
        : DEFAULT_CAMERA;
      set({ cameras: { ...cameras, [view]: cam } });
    },

    checkpoint: () => {
      if (get().sim) return;
      const s = get();
      set({ past: [...s.past, s.project].slice(-HISTORY_LIMIT), future: [] });
    },

    addDevice: (type, at) => {
      if (get().sim) return '';
      const { project, view, cameras, canvasSize } = get();
      const centre = at ?? screenToWorld({ x: canvasSize.w / 2, y: canvasSize.h / 2 }, cameras[view]);
      const res = addDeviceToProject(project, type, view, { at: centre, avoidOverlap: !at });
      commit(res.project);
      set({ selectedId: res.id });
      return res.id;
    },

    // Kéo thả không tạo mốc hoàn tác ở mỗi bước: người gọi gọi checkpoint() một lần khi bắt đầu kéo.
    moveDevice: (id, x, y) => {
      if (get().sim) return;
      const { project, view } = get();
      const next = movePlacement(project, view, id, x, y);
      if (next !== project) set({ project: next });
    },

    rotateSelected: () => {
      if (get().sim) return;
      const { project, view, selectedId } = get();
      if (selectedId) commit(rotateDevice(project, view, selectedId));
    },

    deleteSelected: () => {
      if (get().sim) return;
      const { project, selectedId, selectedWireId, extraWires } = get();
      if (selectedWireId) {
        const ids = new Set([selectedWireId, ...extraWires]);
        commit({ ...project, connections: project.connections.filter((c) => !ids.has(c.id)) });
        set({ selectedWireId: null, extraWires: [] });
        return;
      }
      if (!selectedId) return;
      commit(removeDevice(project, selectedId));
      set({ selectedId: null });
    },

    duplicateSelected: () => {
      if (get().sim) return;
      const { project, selectedId } = get();
      if (!selectedId) return;
      const res = duplicateDevice(project, selectedId);
      if (!res) return;
      commit(res.project);
      set({ selectedId: res.id });
    },

    setTag: (id, tag) => {
      if (get().sim) return 'ok';
      const { project } = get();
      const { project: next, result } = setTagOnProject(project, id, tag);
      if (result === 'ok') commit(next);
      return result;
    },

    setParam: (id, key, value) => {
      if (get().sim) return;
      let np = setParamOnProject(get().project, id, key, value);
      if (key === 'series') {
        // Chọn dòng sản phẩm thì điền sẵn khả năng cắt Icu theo danh mục.
        const dev = np.devices[id];
        const icu = dev ? seriesIcu(kindOf(dev.type), String(value)) : undefined;
        if (icu !== undefined) np = setParamOnProject(np, id, 'icu', icu);
        const cs = contactorSeriesOf(String(value));
        if (cs) {
          np = setParamOnProject(np, id, 'rating', cs.ie);
          np = setParamOnProject(np, id, 'life', cs.life);
        }
      }
      commit(np);
    },

    simResetFault: (id) => {
      const { sim, project } = get();
      if (!sim) return;
      const next = settle(project, resetFault(sim, id));
      set({ sim: next, simResult: evaluate(project, next) });
    },

    simReplace: (id) => {
      const { sim, project } = get();
      if (!sim) return;
      const next = settle(project, replaceDevice(sim, id));
      set({ sim: next, simResult: evaluate(project, next) });
    },

    simSetParam: (id, key, value) => {
      const { sim, project } = get();
      if (!sim || !(key === 'P00.10' || (key === 'pos' && project.devices[id]?.type === 'pot'))) return;
      const np = setParamOnProject(project, id, key, value);
      if (np === project) return;
      const next = settle(np, sim);
      set({ project: np, sim: next, simResult: evaluate(np, next) });
    },

    // Đổi tên dự án không đi vào lịch sử hoàn tác.
    setName: (name) => set((s) => ({ project: { ...s.project, name } })),

    newProject: () => {
      forgetLast();
      const starter = createStarterProject();
      set({
        saveState: 'idle',
        sim: null,
        simResult: null,
        templateId: null,
        project: starter,
        selectedId: null,
        selectedWireId: null,
        wiring: null,
        past: [],
        future: [],
        cameras: { view2d: DEFAULT_CAMERA, schematic: DEFAULT_CAMERA },
      });
    },

    undo: () => {
      if (get().sim) return;
      const { past, future, project } = get();
      if (past.length === 0) return;
      const prev = past[past.length - 1];
      const restored = { ...prev, name: project.name };
      set((s) => ({
        project: restored,
        past: past.slice(0, -1),
        future: [project, ...future],
        selectedId: s.selectedId && restored.devices[s.selectedId] ? s.selectedId : null,
        selectedWireId: keepWire(s.selectedWireId, restored),
      }));
    },

    redo: () => {
      if (get().sim) return;
      const { past, future, project } = get();
      if (future.length === 0) return;
      const next = { ...future[0], name: project.name };
      set((s) => ({
        project: next,
        past: [...past, project],
        future: future.slice(1),
        selectedId: s.selectedId && next.devices[s.selectedId] ? s.selectedId : null,
        selectedWireId: keepWire(s.selectedWireId, next),
      }));
    },
  };
});

if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as { __bx: typeof useStore }).__bx = useStore;
