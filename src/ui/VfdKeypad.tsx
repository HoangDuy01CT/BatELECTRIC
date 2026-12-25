import { useState } from 'react';
import { INVT_BY_CODE, INVT_GROUPS, INVT_PARAMS, clampInvt, invtDefaults, invtFmt, invtLive, invtVal, invtVolts } from '../devices/invt';
import { currentCode, initialKeypad, press, view, type KeyName, type KeypadCtx } from '../devices/keypad';
import type { DeviceInstance } from '../model/types';
import { useStore } from '../store/useStore';

/** Bàn phím vận hành kiểu INVT Goodrive cho biến tần mẫu INVT: sửa mã chức năng và ra lệnh RUN/STOP. */
export function VfdKeypad({ device }: { device: DeviceInstance }) {
  const setParam = useStore((s) => s.setParam);
  const simInput = useStore((s) => s.simInput);
  const simSetParam = useStore((s) => s.simSetParam);
  const sim = useStore((s) => s.sim);
  const simResult = useStore((s) => s.simResult);
  const notify = useStore((s) => s.notify);
  const [ks, setKs] = useState(initialKeypad);

  const st = simResult?.status[device.id];
  const f = st?.freq ?? 0;
  const single = String(device.params.input).startsWith('220');
  const volts = Math.round(invtVolts(device, f, single));
  const amps = simResult?.currents?.pins[`${device.id}:U`];
  const outAmps = typeof amps === 'number' && f > 0 ? amps : null;
  const powered = !!sim && !!st && st.label !== 'Không điện';
  const ctx: KeypadCtx = {
    value: (c) => invtVal(device, c),
    live: (c) => invtLive(device, c, { setFreq: invtVal(device, 'P00.10'), outFreq: f, outAmps, powered, single }),
  };
  const rated = invtVal(device, 'P02.02');
  const monitor = {
    setFreq: invtVal(device, 'P00.10'),
    outFreq: f,
    outVolts: volts,
    outAmps,
    rpm: f > 0 ? (invtVal(device, 'P02.03') * f) / Math.max(1, rated) : 0,
  };
  const running = f > 0;
  const v = view(ks, ctx, monitor, running);
  const running_ = !!sim?.inputs[device.id];

  const onKey = (k: KeyName) => {
    const r = press(ks, k, ctx);
    setKs(r.state);
    for (const e of r.effects) {
      if (e.kind === 'set') {
        const val = clampInvt(e.code, e.value);
        if (!sim) setParam(device.id, e.code, val);
        else if (e.code === 'P00.10') simSetParam(device.id, e.code, val);
        else notify('Đang chạy mô phỏng: dừng mô phỏng để sửa mã chức năng (nhiều mã của biến tần thật cũng chỉ sửa khi dừng).', 'info');
      }
      else if (e.kind === 'restore') {
        if (sim) {
          notify('Dừng mô phỏng để khôi phục mã chức năng.', 'info');
          continue;
        }
        for (const [c, val] of Object.entries(invtDefaults())) setParam(device.id, c, val);
        notify('Đã khôi phục mã chức năng về mặc định (P00.18).', 'info');
      } else if (!sim) notify('Bấm "Chạy" trên thanh trên để bắt đầu mô phỏng, rồi dùng phím RUN / STOP.', 'info');
      else simInput(device.id, e.on);
    }
  };

  const btn = (k: KeyName, label: string, cls = '') => (
    <button type="button" className={`kp-key ${cls}`} onClick={() => onKey(k)} aria-label={label}>
      {label}
    </button>
  );
  const unit = (u: string) => <span className={`kp-unit${v.unit === u ? ' on' : ''}`}>{u}</span>;
  const inMenu = ks.mode !== 'monitor';
  const q = inMenu && ks.mode !== 'group' ? INVT_BY_CODE[currentCode(ks)] : undefined;

  return (
    <div className="kp" role="group" aria-label="Bàn phím biến tần INVT">
      <div className="kp-screen">
        <div className={`kp-digits${v.flashing ? ' flash' : ''}`} aria-live="polite">
          {v.text}
        </div>
        <div className="kp-units">
          {unit('Hz')}
          {unit('A')}
          {unit('V')}
          {unit('rpm')}
          <span className={`kp-unit run${running_ || running ? ' on' : ''}`}>RUN</span>
        </div>
      </div>
      <p className="kp-hint">{v.hint}</p>
      {q?.options && ks.mode === 'code' && (
        <p className="kp-hint small">{Object.entries(q.options).map(([a, b]) => `${a}: ${b}`).join(' · ')}</p>
      )}
      <div className="kp-keys">
        {btn('PRG', 'PRG/ESC')}
        {btn('ENT', 'DATA/ENT')}
        {btn('UP', '▲')}
        {btn('DOWN', '▼')}
        {btn('SHIFT', 'SHIFT')}
        {btn('RUN', 'RUN', 'run')}
        {btn('STOP', 'STOP/RST', 'stop')}
      </div>
      <ParamTable device={device} ctx={ctx} locked={!!sim} />
      <p className="kp-hint small">
        {ks.mode === 'monitor'
          ? 'PRG: vào menu mã chức năng · SHIFT: đổi đại lượng hiển thị · ▲▼: chỉnh tần số đặt (P00.06 = 0)'
          : ks.mode === 'value'
            ? 'Đang sửa: ▲▼ đổi, SHIFT dời chữ số, DATA/ENT lưu, PRG/ESC huỷ'
            : 'PRG/ESC: lùi lại · ▲▼: chọn · DATA/ENT: vào'}
      </p>
    </div>
  );
}

/** Bảng toàn bộ mã chức năng: xem, tìm, sửa trực tiếp (khi dừng mô phỏng). */
function ParamTable({ device, ctx, locked }: { device: DeviceInstance; ctx: KeypadCtx; locked: boolean }) {
  const setParam = useStore((s) => s.setParam);
  const [grp, setGrp] = useState(INVT_GROUPS[0]);
  const [q, setQ] = useState('');
  const list = INVT_PARAMS.filter((p) => (q ? (p.code + ' ' + p.name).toLowerCase().includes(q.toLowerCase()) : p.code.startsWith(grp)));
  return (
    <details className="kp-table">
      <summary>Bảng mã chức năng ({INVT_PARAMS.length} mã)</summary>
      <div className="kp-tools">
        <select value={grp} onChange={(e) => setGrp(e.target.value)} aria-label="Nhóm mã">
          {INVT_GROUPS.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã hoặc tên..." aria-label="Tìm mã chức năng" />
      </div>
      <ul className="kp-rows">
        {list.map((p) => {
          const lv = p.ro ? (ctx.live?.(p.code) ?? null) : null;
          const v = p.ro ? (lv ?? 0) : ctx.value(p.code);
          const bad = !p.ro && p.unsupported?.includes(v);
          const tag = p.ro ? 'đo trực tiếp' : p.store ? 'chỉ lưu' : 'có mô phỏng';
          const set = (n: number) => setParam(device.id, p.code, clampInvt(p.code, n));
          return (
            <li key={p.code} className={bad ? 'bad' : ''}>
              <div className="kp-rn">
                <b>{p.code}</b> {p.name} <span className={`kp-tag ${p.ro ? 'live' : p.store ? 'store' : 'real'}`}>{tag}</span>
              </div>
              <div className="kp-rv">
                {p.ro ? (
                  <span>{lv === null ? '----' : invtFmt(p.code, v)} {p.unit}</span>
                ) : p.options && Object.keys(p.options).length <= 24 ? (
                  <select disabled={locked} value={v} onChange={(e) => set(Number(e.target.value))} aria-label={p.code}>
                    {Object.entries(p.options).map(([k, t]) => (
                      <option key={k} value={k}>{k}: {t}</option>
                    ))}
                    {!(v in p.options) && <option value={v}>{v}</option>}
                  </select>
                ) : (
                  <input type="number" disabled={locked} value={v} min={p.min} max={p.max} step={10 ** -p.dec} onChange={(e) => set(Number(e.target.value))} aria-label={p.code} />
                )}
                <small>
                  {p.unit ? p.unit + ' · ' : ''}{p.min}–{p.max} · mặc định {invtFmt(p.code, p.def)}
                  {bad ? ' · giá trị này chưa mô phỏng' : ''}
                </small>
                {p.fdef && <small>Xuất xưởng (tài liệu): {p.fdef}{p.simDefault ? ` · ${p.simDefault}` : ''}</small>}
                {p.note && <small className="n">{p.note}</small>}
                {p.desc && (
                  <details className="kp-desc">
                    <summary>Mô tả trong tài liệu</summary>
                    <pre>{p.desc}</pre>
                  </details>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
