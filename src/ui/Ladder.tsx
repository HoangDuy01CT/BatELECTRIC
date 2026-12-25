import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../store/useStore';
import { GENERIC_PLC, MODEL_PARAM, plcProgramText } from '../devices/models';
import {
  type Atom, type Branches, type OutKind, type RungModel,
  branchesText, flow, insertLine, outText, parseRungs, readerOf, replaceLine, swapLines,
} from '../simulation/ladder';

const range = (p: string, n: number, from = 0) => Array.from({ length: n }, (_, i) => `${p}${i + from}`);
const VARS = [...range('I', 32), ...range('Q', 32), ...range('M', 32), ...range('T', 8, 1), ...range('C', 8, 1)];
const COILS = [...range('Q', 32), ...range('M', 32)];
const TIMERS = range('T', 8, 1);
const KINDS: { k: OutKind; label: string }[] = [
  { k: 'coil', label: 'Cuộn ( )' }, { k: 'set', label: 'Đặt (S)' }, { k: 'reset', label: 'Xoá (R)' },
  { k: 'TON', label: 'Trễ đóng TON' }, { k: 'TOF', label: 'Trễ nhả TOF' }, { k: 'TP', label: 'Xung TP' },
  { k: 'R_TRIG', label: 'Cạnh lên' }, { k: 'F_TRIG', label: 'Cạnh xuống' },
];
const isTimer = (k: OutKind) => k === 'TON' || k === 'TOF' || k === 'TP';

type Sel = { line: number; kind: 'c'; b: number; c: number } | { line: number; kind: 'o' } | null;

function Contact({ a, lit, powered, selected, onClick }: { a: Atom; lit: boolean; powered: boolean; selected: boolean; onClick: () => void }) {
  if (a.t === 'cmp')
    return (
      <button type="button" className={`lad-cmp${powered ? ' on' : ''}${selected ? ' sel' : ''}`} onClick={onClick} aria-label={`So sánh ${a.text}`}>
        {a.text}
      </button>
    );
  return (
    <button type="button" className={`lad-contact${powered ? ' on' : ''}${lit ? ' pass' : ''}${selected ? ' sel' : ''}`} onClick={onClick} aria-label={`Tiếp điểm ${a.neg ? 'thường đóng' : 'thường mở'} ${a.name}`}>
      <span className="lad-name">{a.name}</span>
      <svg viewBox="0 0 40 24" width="40" height="24" aria-hidden="true">
        <line x1="0" y1="12" x2="12" y2="12" /><line x1="28" y1="12" x2="40" y2="12" />
        <line x1="12" y1="3" x2="12" y2="21" /><line x1="28" y1="3" x2="28" y2="21" />
        {a.neg && <line x1="9" y1="21" x2="31" y2="3" />}
      </svg>
    </button>
  );
}

export function LadderButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>Mở sơ đồ Ladder</button>
      {open && createPortal(<LadderModal id={id} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function LadderModal({ id, onClose }: { id: string; onClose: () => void }) {
  const device = useStore((s) => s.project.devices[id]);
  const running = useStore((s) => s.sim !== null);
  const view = useStore((s) => s.simResult?.plc?.[id]);
  const setParam = useStore((s) => s.setParam);
  const [sel, setSel] = useState<Sel>(null);
  const raw = String(device?.params.program ?? '');
  const src = device ? plcProgramText(device, raw) : '';
  const generic = !device || !device.params[MODEL_PARAM] || String(device.params[MODEL_PARAM]) === GENERIC_PLC;
  const canEdit = !running && generic;
  const { rungs, errors } = useMemo(() => parseRungs(src), [src]);
  if (!device) return null;
  const reader = readerOf({ bools: view?.bools ?? {}, nums: view?.nums ?? {} });
  const write = (text: string) => setParam(id, 'program', text);
  const apply = (r: RungModel, br: Branches, out = r.out!) => write(replaceLine(raw, r.line, outText(out, branchesText(br))));
  const clone = (br: Branches) => br.map((b) => [...b]);
  const mode = !running ? 'Chưa chạy (xem và soạn)' : view?.mode === 'RUN' ? 'RUN – dòng điện hiện theo thời gian thực' : view?.mode === 'STOP' ? 'STOP' : 'Không điện';

  const editor = (r: RungModel) => {
    if (!sel || sel.line !== r.line || !canEdit || !r.editable || !r.branches || !r.out) return null;
    if (sel.kind === 'c') {
      const at = r.branches[sel.b]?.[sel.c];
      if (!at) return null;
      const set = (a: Atom) => { const br = clone(r.branches!); br[sel.b][sel.c] = a; apply(r, br); };
      const del = () => {
        let br = clone(r.branches!);
        br[sel.b].splice(sel.c, 1);
        if (br[sel.b].length === 0 && br.length > 1) br = br.filter((_, i) => i !== sel.b);
        setSel(null);
        apply(r, br);
      };
      return (
        <div className="lad-edit">
          {at.t === 'var' ? (
            <>
              <select aria-label="Biến của tiếp điểm" value={at.name} onChange={(e) => set({ ...at, name: e.target.value })}>
                {VARS.map((v) => <option key={v}>{v}</option>)}
              </select>
              <label className="lad-chk"><input type="checkbox" checked={at.neg} onChange={(e) => set({ ...at, neg: e.target.checked })} /> Thường đóng (NC)</label>
            </>
          ) : <span className="muted">Phép so sánh: sửa bằng văn bản.</span>}
          <button type="button" className="btn danger" onClick={del}>Xoá tiếp điểm</button>
        </div>
      );
    }
    const o = r.out;
    const targets = isTimer(o.kind) ? TIMERS : COILS;
    const setOut = (n: Partial<typeof o>) => {
      const out = { ...o, ...n };
      const list = isTimer(out.kind) ? TIMERS : COILS;
      if (!list.includes(out.target)) out.target = list[0];
      if (isTimer(out.kind) && !(out.delay > 0)) out.delay = 5;
      apply(r, r.branches!, out);
    };
    return (
      <div className="lad-edit">
        <select aria-label="Kiểu ngõ ra của nấc" value={o.kind} onChange={(e) => setOut({ kind: e.target.value as OutKind })}>
          {KINDS.map((k) => <option key={k.k} value={k.k}>{k.label}</option>)}
        </select>
        <select aria-label="Biến ngõ ra của nấc" value={o.target} onChange={(e) => setOut({ target: e.target.value })}>
          {targets.map((v) => <option key={v}>{v}</option>)}
        </select>
        {isTimer(o.kind) && (
          <label className="lad-chk">Thời gian (s)
            <input type="number" min={0} step={0.1} defaultValue={o.delay} key={`${r.line}-${o.delay}`} style={{ width: 70 }}
              onBlur={(e) => { const v = parseFloat(e.target.value); if (v >= 0 && v !== o.delay) setOut({ delay: v }); }} />
          </label>
        )}
      </div>
    );
  };

  const rung = (r: RungModel) => {
    const fl = r.branches ? flow(r.branches, reader) : null;
    const out = fl ? fl.out : false;
    const outBool = r.out && view?.bools[r.stmt.target];
    const energised = fl ? out : false;
    const multi = (r.branches?.length ?? 0) > 1;
    const live = running && view?.mode === 'RUN';
    return (
      <div className="lad-rung-wrap" key={r.line}>
        <div className="lad-rung-head">
          <span className="muted">Nấc {r.line}</span>
          {canEdit && (
            <span className="lad-tools">
              <button type="button" className="btn" aria-label="Nấc lên" onClick={() => { const i = rungs.indexOf(r); if (i > 0) { setSel(null); write(swapLines(raw, r.line, rungs[i - 1].line)); } }}>↑</button>
              <button type="button" className="btn" aria-label="Nấc xuống" onClick={() => { const i = rungs.indexOf(r); if (i < rungs.length - 1) { setSel(null); write(swapLines(raw, r.line, rungs[i + 1].line)); } }}>↓</button>
              <button type="button" className="btn danger" aria-label="Xoá nấc" onClick={() => { setSel(null); write(replaceLine(raw, r.line, null)); }}>✕</button>
            </span>
          )}
        </div>
        <div className="lad-scroll">
          <div className="lad-rung">
            <div className={`lad-rail on`} />
            {r.branches ? (
              <div className={`lad-branches${multi ? ' multi' : ''}${live && energised && multi ? ' outon' : ''}`}>
                {r.branches.map((b, bi) => (
                  <div className="lad-branch" key={bi}>
                    <span className={`lad-wire on`} />
                    {b.map((a, ci) => {
                      const pass = fl!.atoms[bi][ci];
                      const prev = ci === 0 ? true : fl!.atoms[bi][ci - 1];
                      return (
                        <span className="lad-seg" key={ci}>
                          <Contact a={a} lit={live && pass && prev} powered={live && prev && pass} selected={!!sel && sel.line === r.line && sel.kind === 'c' && sel.b === bi && sel.c === ci} onClick={() => setSel({ line: r.line, kind: 'c', b: bi, c: ci })} />
                          <span className={`lad-wire${live && pass ? ' on' : ''}`} />
                        </span>
                      );
                    })}
                    {canEdit && r.editable && (
                      <button type="button" className="lad-add" aria-label="Thêm tiếp điểm nối tiếp" onClick={() => { const br = clone(r.branches!); br[bi].push({ t: 'var', name: 'I0', neg: false }); apply(r, br); setSel({ line: r.line, kind: 'c', b: bi, c: br[bi].length - 1 }); }}>+</button>
                    )}
                    <span className={`lad-wire grow${live && fl!.branch[bi] ? ' on' : ''}`} />
                  </div>
                ))}
                {canEdit && r.editable && (
                  <button type="button" className="lad-add par" onClick={() => { const br = clone(r.branches!); br.push([{ t: 'var', name: 'I0', neg: false }]); apply(r, br); setSel({ line: r.line, kind: 'c', b: br.length - 1, c: 0 }); }}>+ nhánh song song</button>
                )}
              </div>
            ) : (
              <div className="lad-branches"><div className="lad-branch"><span className="muted">Biểu thức quá phức tạp để vẽ thành tiếp điểm, xem dòng văn bản bên dưới.</span></div></div>
            )}
            <button type="button" className={`lad-out${live && (r.stmt.kind === 'reg' ? true : energised) ? ' on' : ''}${outBool ? ' val' : ''}${sel && sel.line === r.line && sel.kind === 'o' ? ' sel' : ''}`} onClick={() => setSel({ line: r.line, kind: 'o' })} aria-label={`Ngõ ra ${r.stmt.target}`}>
              {r.out ? outLabel(r) : <code>{(src.split(/\r?\n/)[r.line - 1] ?? '').replace(/(\/\/|#).*$/, '').trim()}</code>}
              {live && r.stmt.timer && <small>{(view?.nums[`${r.stmt.target}.ET`] ?? 0)} / {r.stmt.timer.delay} s</small>}
              {live && r.stmt.counter && <small>{view?.nums[`${r.stmt.target}.CV`] ?? 0} / {r.stmt.counter.preset}</small>}
              {live && r.stmt.kind === 'reg' && <small>{r.stmt.target} = {view?.nums[r.stmt.target] ?? 0}</small>}
            </button>
            <div className={`lad-rail${live && energised && multi ? ' on' : ' on'}`} />
          </div>
        </div>
        {!r.editable && <p className="muted lad-note">Dòng: <code>{(src.split(/\r?\n/)[r.line - 1] ?? '').trim()}</code>{canEdit ? ' (nấc này sửa bằng văn bản)' : ''}</p>}
        {editor(r)}
      </div>
    );
  };

  return (
    <div className="lad-modal" role="dialog" aria-label={`Ladder ${device.tag}`}>
      <div className="lad-panel">
        <div className="lad-title">
          <b>Ladder · {device.tag}</b>
          <span className="muted">{mode}</span>
          <button type="button" className="btn" onClick={onClose}>Đóng</button>
        </div>
        {!generic && <p className="muted lad-note">Đang chọn model theo hãng: Ladder hiển thị theo địa chỉ chung I/Q/M và chỉ để xem. Muốn soạn bằng ladder, chọn "{GENERIC_PLC}".</p>}
        {running && generic && <p className="muted lad-note">Đang chạy: dừng mô phỏng để sửa chương trình.</p>}
        {errors.length > 0 && <div className="plc-warn">{errors.map((e) => <div key={e}>Lỗi {e}</div>)}</div>}
        <div className="lad-body">
          {rungs.map(rung)}
          {rungs.length === 0 && <p className="muted">Chưa có nấc nào.</p>}
        </div>
        {canEdit && (
          <div className="lad-foot">
            <button type="button" className="btn primary" onClick={() => { const last = rungs.length ? rungs[rungs.length - 1].line : 0; const lines = raw.split(/\r?\n/).length; write(insertLine(raw, raw.trim() ? Math.max(lines, last) : 0, 'Q0 = I0')); }}>+ Thêm nấc</button>
          </div>
        )}
        <p className="muted lad-note">Ladder là cách nhìn thứ hai của chương trình văn bản ở ô "Chương trình": sửa bên nào, bên kia đổi theo; chú thích // được giữ. Màu xanh = có dòng điện (giá trị cuối chu kỳ quét).</p>
      </div>
    </div>
  );
}

function outLabel(r: RungModel) {
  const o = r.out!;
  if (o.kind === 'coil') return <span>( {o.target} )</span>;
  if (o.kind === 'set') return <span>( S ) {o.target}</span>;
  if (o.kind === 'reset') return <span>( R ) {o.target}</span>;
  if (o.kind === 'R_TRIG' || o.kind === 'F_TRIG') return <span>{o.kind === 'R_TRIG' ? '↑' : '↓'} {o.target}</span>;
  return <span>{o.kind} {o.target} · {o.delay} s</span>;
}
