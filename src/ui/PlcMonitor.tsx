import { useStore } from '../store/useStore';

/**
 * Giám sát PLC khi đang chạy: công tắc RUN/STOP, trạng thái ngõ vào/ra (có ép), M, T, C, D.
 * Mọi trạng thái điều khiển lưu trong `sim.inputs` với khoá "<id>#stop", "<id>#fI0", "<id>#vI0", "<id>#fQ0", "<id>#vQ0".
 */
export function PlcMonitor({ id }: { id: string }) {
  const view = useStore((s) => s.simResult?.plc?.[id]);
  const inputs = useStore((s) => s.sim?.inputs);
  const simInput = useStore((s) => s.simInput);
  if (!view || !inputs) return null;
  const stop = !!inputs[`${id}#stop`];
  const force = (kind: 'I' | 'Q', n: number, mode: 'off' | 'on' | 'free') => {
    if (mode === 'free') {
      simInput(`${id}#f${kind}${n}`, false);
      simInput(`${id}#v${kind}${n}`, false);
    } else {
      simInput(`${id}#v${kind}${n}`, mode === 'on');
      simInput(`${id}#f${kind}${n}`, true);
    }
  };
  const row = (kind: 'I' | 'Q', n: number, c: { on: boolean; forced: boolean }) => (
    <div className={`plc-row${c.forced ? ' forced' : ''}`} key={kind + n}>
      <span className={`plc-led${c.on ? ' on' : ''}`} aria-hidden="true" />
      <b>{kind}{n}</b>
      <span className="muted">{c.on ? '1' : '0'}{c.forced ? ' · đang ép' : ''}</span>
      <span className="plc-force">
        <button type="button" className="btn" disabled={view.mode !== 'RUN'} aria-label={`Ép ${kind}${n} về 0`} onClick={() => force(kind, n, 'off')}>0</button>
        <button type="button" className="btn" disabled={view.mode !== 'RUN'} aria-label={`Ép ${kind}${n} lên 1`} onClick={() => force(kind, n, 'on')}>1</button>
        <button type="button" className="btn" disabled={!c.forced} aria-label={`Nhả ép ${kind}${n}`} onClick={() => force(kind, n, 'free')}>Nhả</button>
      </span>
    </div>
  );
  const anyForce = view.inputs.some((c) => c.forced) || view.outputs.some((c) => c.forced);
  return (
    <div className="plc-monitor">
      <h3>Giám sát PLC</h3>
      <div className="row">
        <button type="button" className={`btn${view.mode === 'RUN' ? ' primary' : ''}`} disabled={view.mode === 'OFF'} onClick={() => simInput(`${id}#stop`, false)}>RUN</button>
        <button type="button" className={`btn${stop ? ' danger' : ''}`} disabled={view.mode === 'OFF'} onClick={() => simInput(`${id}#stop`, true)}>STOP</button>
        <span className="muted">{view.mode === 'OFF' ? 'Không điện' : view.mode}</span>
      </div>
      {view.common && <p className="muted note">Ngõ vào DC: chung IC nối {view.common === 'sink' ? '+24 V (kiểu sink: ngõ vào nối 0 V mới tác động)' : '0 V (kiểu source: ngõ vào nối +24 V mới tác động)'}.</p>}
      {view.modbus && <p className="muted note">Modbus: {view.modbus.ok ? 'các lệnh MBR/MBW đều thông (OK)' : 'MBOK = 0, có lệnh không liên lạc được (kiểm tra địa chỉ tớ, baud, dây A/B, PLC tớ phải đang RUN)'}.</p>}
      {view.analog.some((a) => a) && (
        <>
          <h4>Ngõ vào tương tự</h4>
          {view.analog.map((a, k) => a && (
            <div key={k} className="plc-row"><span>AI{k}</span><span>{a.raw} / 4095 · {a.volts.toFixed(2)} V{a.over ? ' (quá thang đo)' : ''}</span></div>
          ))}
        </>
      )}
      {view.mode === 'STOP' && <p className="muted note">STOP: chương trình dừng, mọi ngõ ra Q ngắt, M/T/C/D về 0 (không có nhớ khi mất điện/dừng). Chuyển RUN để chạy lại từ đầu.</p>}
      <h4>Ngõ vào</h4>
      {view.inputs.map((c, n) => row('I', n, c))}
      <h4>Ngõ ra</h4>
      {view.outputs.map((c, n) => row('Q', n, c))}
      {anyForce && <p className="plc-warn">Có ngõ đang bị ÉP: giá trị ép thay cho tín hiệu thật. Nhớ nhả ép trước khi kết luận chương trình đúng.</p>}
      {view.mems.length > 0 && (
        <>
          <h4>Bộ nhớ M</h4>
          <div className="plc-chips">{view.mems.map((m) => <span key={m.name} className={`chip${m.on ? ' on' : ''}`}>{m.name}={m.on ? 1 : 0}</span>)}</div>
        </>
      )}
      {view.timers.length > 0 && (
        <>
          <h4>Bộ định thời</h4>
          {view.timers.map((t) => <div className="plc-line" key={t.name}><b>{t.name}</b> {t.mode} · {t.et} / {t.pt} s · Q={t.q ? 1 : 0}</div>)}
        </>
      )}
      {view.counters.length > 0 && (
        <>
          <h4>Bộ đếm</h4>
          {view.counters.map((c) => <div className="plc-line" key={c.name}><b>{c.name}</b> {c.type} · {c.cv} / {c.pv} · Q={c.q ? 1 : 0}</div>)}
        </>
      )}
      {view.regs.length > 0 && (
        <>
          <h4>Thanh ghi D</h4>
          <div className="plc-chips">{view.regs.map((r) => <span key={r.name} className="chip">{r.name}={r.v}</span>)}</div>
        </>
      )}
      <p className="muted note">Thời gian quét ước tính {view.scanMs} ms (tính theo số lệnh, không phải đo thật). Đổi chương trình: dừng mô phỏng, sửa ô "Chương trình", chạy lại.</p>
    </div>
  );
}
