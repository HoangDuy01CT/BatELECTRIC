import { posLabels, posOf } from '../simulation/engine';
import { MotionScope } from './MotionScope';
import { useState } from 'react';
import { CATEGORIES, DEVICES, getDef } from '../devices';
import { connectionsOfPin } from '../model/circuit';
import { DeviceThumb } from '../library/DeviceThumb';
import type { ParamDef, Side } from '../model/types';
import { useStore } from '../store/useStore';
import { CommitInput } from './CommitInput';
import { VfdKeypad } from './VfdKeypad';
import { PlcMonitor } from './PlcMonitor';
import { LadderButton } from './Ladder';
import { isInvt } from '../devices/invt';
import { kindOf } from '../devices/variants';
import { MODEL_PARAM, paramHidden, paramLabelOf, pinLabelOf, presetOf } from '../devices/models';
import { WIRE_COLORS } from '../wiring/paths';
import { buildNets } from '../wiring/nets';
import { WirePicker, WireSample } from './WirePicker';
import { Icon } from './icons';
import { CONVEYOR_GUIDE } from '../devices/conveyorGuide';

const SIDE_NAME: Record<Side, string> = { top: 'Trên', bottom: 'Dưới', left: 'Trái', right: 'Phải' };

const SHORTCUTS: [string, string][] = [
  ['R', 'Xoay thiết bị'],
  ['Delete', 'Xoá thiết bị'],
  ['Ctrl+D', 'Nhân bản'],
  ['Ctrl+Z / Ctrl+Y', 'Hoàn tác / làm lại'],
  ['Cuộn chuột', 'Phóng to / thu nhỏ'],
  ['Kéo vùng trống', 'Di chuyển không gian làm việc'],
];

function ParamField({ id, def, value }: { id: string; def: ParamDef; value: string | number }) {
  const setParam = useStore((s) => s.setParam);
  if (def.kind === 'select') {
    return (
      <select
        className="field"
        value={String(value)}
        aria-label={def.label}
        onChange={(e) => setParam(id, def.key, e.target.value)}
      >
        {def.options?.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  }
  if (def.kind === 'number') {
    return (
      <CommitInput
        type="number"
        min={def.min}
        value={value}
        ariaLabel={def.label}
        onCommit={(v) => {
          const n = Number(v);
          if (v.trim() === '' || Number.isNaN(n)) return;
          setParam(id, def.key, def.min !== undefined ? Math.max(def.min, n) : n);
        }}
      />
    );
  }
  return <CommitInput value={value} ariaLabel={def.label} multiline={def.kind === 'multiline'} onCommit={(v) => setParam(id, def.key, v)} />;
}

function PlcFileButtons({ id, tag, program, locked }: { id: string; tag: string; program: string; locked: boolean }) {
  const setParam = useStore((st) => st.setParam);
  const [msg, setMsg] = useState('');
  const exportIt = () => {
    try {
      const blob = new Blob([`// BATELECTRIC chương trình PLC ${tag}\n${program}\n`], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `Chuong trinh ${tag}.txt`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      setMsg('Đã xuất chương trình ra tệp .txt.');
    } catch { setMsg('Không xuất được tệp trên trình duyệt này.'); }
  };
  const importIt = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 200000) { setMsg('Tệp quá lớn (tối đa 200 KB).'); return; }
    f.text().then((t) => { setParam(id, 'program', t.replace(/\r\n/g, '\n').replace(/^\uFEFF/, '').trim()); setMsg(`Đã nhập ${t.split('\n').length} dòng từ "${f.name}". Lỗi cú pháp (nếu có) hiện ở ô chương trình.`); }).catch(() => setMsg('Không đọc được tệp.'));
  };
  return (
    <div className="row" style={{ flexWrap: 'wrap', gap: 6, margin: '6px 0' }}>
      <button type="button" className="btn" onClick={exportIt}>Xuất chương trình</button>
      <label className={`btn${locked ? ' disabled' : ''}`} style={{ cursor: locked ? 'not-allowed' : 'pointer' }}>
        Nhập chương trình
        <input type="file" accept=".txt,text/plain" hidden disabled={locked} onChange={(e) => { importIt(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {msg && <p className="muted note" style={{ width: '100%' }}>{msg}</p>}
    </div>
  );
}

export function PropertiesPanel() {
  const project = useStore((s) => s.project);
  const selectedId = useStore((s) => s.selectedId);
  const setTag = useStore((s) => s.setTag);
  const selectedWireId = useStore((s) => s.selectedWireId);
  const changeType = useStore((s) => s.changeType);
  const deleteSelected = useStore((s) => s.deleteSelected);
  const view = useStore((s) => s.view);
  const setConnectionColor = useStore((s) => s.setConnectionColor);
  const setConnectionCable = useStore((s) => s.setConnectionCable);
  const simResult = useStore((s) => s.simResult);
  const clearWireRoute = useStore((s) => s.clearWireRoute);
  const running = useStore((s) => s.sim !== null);
  const simSetParam = useStore((s) => s.simSetParam);
  const simSetLevel = useStore((s) => s.simSetLevel);
  const simSetPos = useStore((s) => s.simSetPos);
  const simReplace = useStore((s) => s.simReplace);
  const simResetFault = useStore((s) => s.simResetFault);
  const latchedNow = useStore((s) => !!(s.sim && s.selectedId && s.sim.trips?.[s.selectedId]?.startsWith('LỖI')));
  const failedNow = useStore((s) => !!(s.sim && s.selectedId && Object.entries(s.sim.trips ?? {}).some(([k, v]) => (k === s.selectedId || k.startsWith(`${s.selectedId}#`)) && v.startsWith('HỎNG'))));
  const simSpringBack = useStore((s) => s.simSpringBack);
  const posNow = useStore((s) => (s.sim && s.selectedId ? posOf(s.sim, s.selectedId) : 0));
  const [typeNote, setTypeNote] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [picker, setPicker] = useState<'A' | 'B' | null>(null);
  const [tagError, setTagError] = useState('');

  const device = selectedId ? project.devices[selectedId] : undefined;
  const def = device ? getDef(device.type) : undefined;
  const extraCount = useStore((s) => s.extraWires.length);
  const wire = selectedWireId ? project.connections.find((c) => c.id === selectedWireId) : undefined;
  const endText = (r: { deviceId: string; pinId: string }) => {
    const d = project.devices[r.deviceId];
    if (!d) return '?';
    const pin = getDef(d.type).pins.find((p) => p.id === r.pinId);
    return `${d.tag} · chân ${pin?.label ?? r.pinId}`;
  };

  return (
    <aside className={`props${device || wire ? ' has-sel' : ''}${expanded ? ' expanded' : ''}`} aria-label="Thuộc tính thiết bị">
      <div className="panel-head">
        <h2>{wire ? 'Dây nối' : device ? 'Thuộc tính' : 'Dự án'}</h2>
        {(device || wire) && (
          <button
            className="icon-btn small sheet-toggle"
            onClick={() => setExpanded((e) => !e)}
            aria-label={expanded ? 'Thu gọn' : 'Mở rộng'}
          >
            <span className={`chev${expanded ? ' open' : ''}`}>
              <Icon name="chevron" size={18} />
            </span>
          </button>
        )}
      </div>

      {wire ? (
        <fieldset className="props-body lock" disabled={running}>
          <h3>Kết nối</h3>
          {extraCount > 0 && <p className="muted">Đang chọn {extraCount + 1} dây: đổi màu hoặc xoá sẽ áp dụng cho tất cả.</p>}
          <div className="row">
            <label>Mạng</label>
            <div className="conn-end">{buildNets(project).byConnection.get(wire.id)?.name ?? ''}</div>
          </div>
          <div className="row">
            <label>Từ</label>
            <div className="conn-end">{endText(wire.from)}</div>
          </div>
          <div className="row">
            <label>Đến</label>
            <div className="conn-end">{endText(wire.to)}</div>
          </div>
          <h3>Màu dây</h3>
          <div className="color-end">Đầu A · {endText(wire.from)}</div>
          <button className="wire-pick-btn" onClick={() => setPicker('A')} aria-label="Chọn màu dây đầu A">
            <WireSample color={wire.color ?? null} size={0.8} /> <span>{wire.color ? (WIRE_COLORS.find((c) => c.value === wire.color)?.name ?? 'Màu tuỳ chỉnh') : 'Tự động theo tên chân'}</span>
          </button>
          <div className="color-end">Đầu B · {endText(wire.to)}</div>
          <button className="wire-pick-btn" onClick={() => setPicker('B')} aria-label="Chọn màu dây đầu B">
            <WireSample color={wire.colorB ?? wire.color ?? null} size={0.8} /> <span>{wire.colorB ? (WIRE_COLORS.find((c) => c.value === wire.colorB)?.name ?? 'Màu tuỳ chỉnh') : 'Cùng màu đầu A'}</span>
          </button>
          {picker && (
            <WirePicker
              value={picker === 'A' ? wire.color ?? null : wire.colorB ?? null}
              autoLabel={picker === 'A' ? 'Tự động theo tên chân' : 'Cùng màu đầu A'}
              onPick={(c) => setConnectionColor(wire.id, c, picker)}
              onClose={() => setPicker(null)}
            />
          )}
          <h3>Dây dẫn (tính sụt áp)</h3>
          <div className="row">
            <label>Tiết diện (mm²)</label>
            <input
              type="number" min={0.5} step={0.5} inputMode="decimal" placeholder="bỏ qua"
              list="cable-sections" value={wire.section ?? ''}
              onChange={(e) => setConnectionCable(wire.id, { section: e.target.value === '' ? null : Number(e.target.value) })}
            />
          </div>
          <div className="row">
            <label>Chiều dài (m)</label>
            <input
              type="number" min={1} step={1} inputMode="decimal" placeholder="bỏ qua"
              value={wire.length ?? ''}
              onChange={(e) => setConnectionCable(wire.id, { length: e.target.value === '' ? null : Number(e.target.value) })}
            />
          </div>
          <datalist id="cable-sections">{[1, 1.5, 2.5, 4, 6, 10, 16, 25, 35, 50].map((v) => <option key={v} value={v} />)}</datalist>
          <p className="desc">
            {wire.section && wire.length
              ? simResult?.currents?.drops[wire.id] !== undefined
                ? `Sụt áp trên dây này: ${simResult.currents.drops[wire.id].toFixed(2)} V (dòng ${(simResult.currents.pins[`${wire.from.deviceId}:${wire.from.pinId}`] ?? 0).toFixed(1)} A). Chỉ để hiển thị, chưa trừ vào điện áp tải.`
                : 'Chạy mô phỏng để xem sụt áp (đồng, 20 °C).'
              : 'Để trống = bỏ qua sụt áp (mặc định). Nhập cả tiết diện và chiều dài để tính.'}
          </p>
          <h3>Kiểu đi dây ({view === 'view2d' ? 'Sơ đồ 2D' : 'Nguyên lý'})</h3>
          <p className="desc">
            {wire.route?.[view]?.length
              ? `Đang đi thủ công qua ${wire.route[view]!.length} điểm gấp khúc. Kéo các chấm tròn trên dây để chỉnh.`
              : 'Dây đang tự tìm đường (tránh thiết bị). Chọn "Vẽ đường" ở nút bánh răng trên thanh công cụ rồi nối dây mới để tự chọn đường đi.'}
          </p>
          {wire.route?.[view]?.length ? (
            <button className="btn" onClick={() => clearWireRoute(wire.id)}>Về kiểu tự tìm đường</button>
          ) : null}
          <p className="desc">Kéo từ thân dây ra tới một chân để rẽ nhánh (có chấm nối); kéo ô vàng giữa mỗi đoạn để dời đoạn đó (dây chuyển sang đi thủ công); bấm đúp chấm gấp khúc để bỏ.{wire.tap ? ' Dây này là nhánh rẽ từ một dây khác.' : ''}</p>
          <p className="desc">Dây này là một kết nối trong dữ liệu mạch, hiện ở cả Sơ đồ 2D và Sơ đồ nguyên lý.</p>
          <button className="btn danger" onClick={deleteSelected}>Xoá dây</button>
        </fieldset>
      ) : !device || !def ? (
        <fieldset className="props-body lock" disabled={running}>
          <div className="stat-row">
            <div className="stat">
              <b>{project.order.length}</b>
              <span>Thiết bị</span>
            </div>
            <div className="stat">
              <b>{project.connections.length}</b>
              <span>Kết nối</span>
            </div>
          </div>
          <h3>Phím tắt</h3>
          <dl className="shortcuts">
            {SHORTCUTS.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </fieldset>
      ) : (
        <div className="props-body">
          {(device.type === 'selector3' || device.type === 'cam') && running && (
            <>
              <h3>Vị trí công tắc (đổi khi đang chạy)</h3>
              <div className="row">
                {posLabels(device).map((n, i) => (
                  <button key={n + i} type="button" className={`btn${i === posNow ? ' primary' : ''}`} onClick={() => { simSetPos(device.id, i); if (device.params.return === 'Tự về giữa') setTimeout(() => simSpringBack(device.id), 400); }}>
                    {n}
                  </button>
                ))}
              </div>
              <p className="muted note">Hoặc bấm vào nửa trái / nửa phải của công tắc để lùi / tiến một vị trí.</p>
            </>
          )}
          {(device.type === 'stepper' || device.type === 'servo') && running && (
            <>
              <h3>Đồ thị tốc độ và góc theo thời gian</h3>
              <MotionScope id={device.id} />
            </>
          )}
          {latchedNow && running && (
            <>
              <h3>Thiết bị đang báo lỗi</h3>
              <p className="muted note">Sửa nguyên nhân (giảm tải, kiểm tra ngắn mạch, chờ nguội) rồi reset để chạy lại.</p>
              <button type="button" className="btn primary" onClick={() => simResetFault(device.id)}>Reset lỗi</button>
            </>
          )}
          {failedNow && running && (
            <>
              <h3>Thiết bị đã hỏng</h3>
              <p className="muted note">{/^motor/.test(device.type) ? 'Cuộn dây đã cháy vì quá nhiệt. Tìm nguyên nhân (quá tải, kẹt rôto, thiếu rơ le nhiệt) rồi thay động cơ.' : (/^(mcb|mccb|acb|rcd|rcbo|mpcb|isolator|fuse|breaker)/.test(device.type) ? 'Tiếp điểm bị hàn vì ngắn mạch vượt khả năng cắt. Cắt nguồn phía trước rồi thay thiết bị.' : 'Thiết bị đã hỏng, không thao tác được. Xem thông báo để tìm nguyên nhân rồi thay thiết bị mới.')}</p>
              <button type="button" className="btn primary" onClick={() => simReplace(device.id)}>{/^motor/.test(device.type) ? 'Thay động cơ mới' : 'Thay thiết bị mới (ở vị trí cắt)'}</button>
            </>
          )}
          {device.type === 'socket' && running && <p className="muted note">Bấm vào ổ cắm để gạt công tắc liên động (ngắt / đóng điện ra).</p>}
          {device.type === 'relay_level' && running && (
            <>
              <h3>Mức nước trong bể (đổi khi đang chạy)</h3>
              <div className="row">
                {(['Cạn', 'Giữa', 'Đầy'] as const).map((n, i) => (
                  <button key={n} type="button" className="btn" onClick={() => simSetLevel(device.id, i as 0 | 1 | 2)}>
                    {n}
                  </button>
                ))}
              </div>
              <p className="muted note">Hoặc bấm thẳng vào rơ le: Cạn → Giữa → Đầy → Giữa → Cạn.</p>
            </>
          )}
          {device.type === 'pot' && running && (
            <>
              <h3>Vị trí con trượt (chỉnh khi đang chạy)</h3>
              <div className="row">
                <input
                  type="range" min={0} max={100} step={1} aria-label="Vị trí con trượt biến trở"
                  value={Number(device.params.pos ?? 50)}
                  onChange={(e) => simSetParam(device.id, 'pos', Number(e.target.value))}
                />
                <span className="muted">{Number(device.params.pos ?? 50)} %</span>
              </div>
            </>
          )}
          {kindOf(device.type) === 'plc' && <LadderButton id={device.id} />}
          {kindOf(device.type) === 'plc' && <PlcFileButtons id={device.id} tag={device.tag} program={String(device.params.program ?? '')} locked={running} />}
          {kindOf(device.type) === 'plc' && running && <PlcMonitor id={device.id} />}
          {device.type === 'vfd' && isInvt(device) && (
            <>
              <h3>Bàn phím vận hành</h3>
              <VfdKeypad key={device.id} device={device} />
            </>
          )}
        <fieldset className="lock-in lock" disabled={running}>
          <div className="dev-head">
            <span className="thumb big">
              <DeviceThumb def={def} />
            </span>
            <div>
              <div className="dev-name">{def.name}</div>
              <div className="muted">{CATEGORIES.find((c) => c.id === def.category)?.name}</div>
            </div>
          </div>

          <h3>Loại thiết bị</h3>
          <div className="row">
            <select
              className="field"
              aria-label="Loại thiết bị"
              value={device.type}
              onChange={(e) => {
                const dropped = changeType(device.id, e.target.value);
                setTagError('');
                setTypeNote(
                  dropped > 0
                    ? `Đã xoá ${dropped} dây vì loại mới không có chân tương ứng.`
                    : 'Đã đổi loại. Các dây vào chân cùng mã được giữ nguyên.',
                );
              }}
            >
              {DEVICES.filter((d) => d.category === def.category).map((d) => (
                <option key={d.type} value={d.type}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          {typeNote && <p className="muted note">{typeNote}</p>}

          <h3>Ký hiệu</h3>
          <div className="row">
            <label>Ký hiệu thiết bị</label>
            <CommitInput
              value={device.tag}
              invalid={!!tagError}
              ariaLabel="Ký hiệu thiết bị"
              onCommit={(v) => {
                const r = setTag(device.id, v);
                setTagError(r === 'duplicate' ? 'Ký hiệu này đã được dùng.' : r === 'empty' ? 'Ký hiệu không được để trống.' : '');
              }}
            />
          </div>
          {tagError && <p className="error-note">{tagError}</p>}

          {def.params.length > 0 && <h3>Thông số</h3>}
          {def.params.filter((p) => !p.hidden && !paramHidden(device, p.key)).map((p) => (
            <div className="row" key={p.key}>
              <label>
                {paramLabelOf(device, p)}
                {p.unit ? <span className="unit"> ({p.unit})</span> : null}
              </label>
              <ParamField id={device.id} def={p} value={device.params[p.key] ?? p.default} />
              {p.key === MODEL_PARAM && presetOf(device) && <p className="muted note">{presetOf(device)!.note}</p>}
            </div>
          ))}

          <h3>Chân đấu dây ({def.pins.length})</h3>
          <ul className="pin-list">
            {def.pins.map((p) => {
              const conns = connectionsOfPin(project, { deviceId: device.id, pinId: p.id });
              const n = conns.length;
              const peers = conns
                .map((c) => {
                  const o = c.from.deviceId === device.id && c.from.pinId === p.id ? c.to : c.from;
                  const od = project.devices[o.deviceId];
                  return `${od?.tag ?? '?'}:${o.pinId}`;
                })
                .join(', ');
              return (
                <li key={p.id}>
                  <b>{pinLabelOf(device, p.id, p.label)}</b>
                  <span className="muted">{SIDE_NAME[p.side]}</span>
                  <span className={n ? 'linked' : 'muted'} title={peers}>{n ? peers : 'Chưa nối'}</span>
                </li>
              );
            })}
          </ul>

          <h3>Thông số kỹ thuật cơ bản</h3>
          <dl className="specs">
            {def.specs.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>

          <h3>Nguyên lý hoạt động</h3>
          <p className="desc">{def.description}</p>

          {CONVEYOR_GUIDE[device.type] && (
            <details className="guide" open>
              <summary>Hướng dẫn sử dụng</summary>
              {CONVEYOR_GUIDE[device.type].map((sec) => (
                <div key={sec.h}>
                  <h4>{sec.h}</h4>
                  <ul>
                    {sec.items.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </details>
          )}
        </fieldset>
        </div>
      )}
    </aside>
  );
}
