import { describe, expect, it } from 'vitest';
import { buildPdf } from '../src/export/pdf';
import { addConnection, addDevice, createProject } from '../src/model/circuit';
import {
  cloneProject, deleteProject, fileNameOf, lastProjectId, listProjects, loadProject, parseFileText,
  ProjectFormatError, saveProject, toFileText, type KV,
} from '../src/storage/projects';
import { TEMPLATES } from '../src/simulation/templates';

const mem = (limit = Infinity): KV & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      if ([...data.values()].join('').length + v.length > limit) throw new Error('QuotaExceeded');
      data.set(k, v);
    },
    removeItem: (k) => void data.delete(k),
  };
};

describe('lưu dự án', () => {
  it('lưu rồi mở lại giống hệt, mọi mạch mẫu', () => {
    for (const t of TEMPLATES) {
      const kv = mem();
      const p = t.build();
      expect(saveProject(p, kv).ok).toBe(true);
      expect(loadProject(p.id, kv)).toEqual(p);
    }
  });

  it('danh sách sắp theo mới nhất, ghi đè cùng ID, nhớ dự án gần nhất', () => {
    const kv = mem();
    const a = createProject('A');
    const b = createProject('B');
    saveProject(a, kv, 1000);
    saveProject(b, kv, 2000);
    expect(listProjects(kv).map((m) => m.name)).toEqual(['B', 'A']);
    saveProject({ ...a, name: 'A2' }, kv, 3000);
    expect(listProjects(kv).map((m) => m.name)).toEqual(['A2', 'B']);
    expect(lastProjectId(kv)).toBe(a.id);
  });

  it('nhân bản có ID mới và độc lập; xoá chỉ xoá đúng dự án', () => {
    const kv = mem();
    const p = TEMPLATES[1].build();
    const c = cloneProject(p);
    expect(c.id).not.toBe(p.id);
    expect(c.name).toContain('bản sao');
    c.devices[c.order[0]].tag = 'ZZ9';
    expect(p.devices[p.order[0]].tag).not.toBe('ZZ9');
    saveProject(p, kv);
    saveProject(c, kv);
    deleteProject(p.id, kv);
    expect(listProjects(kv).map((m) => m.id)).toEqual([c.id]);
    expect(loadProject(p.id, kv)).toBeNull();
  });

  it('báo lỗi khi bộ nhớ đầy hoặc bị chặn thay vì im lặng', () => {
    expect(saveProject(TEMPLATES[0].build(), mem(50))).toEqual({ ok: false, reason: 'quota' });
    expect(saveProject(TEMPLATES[0].build(), null)).toEqual({ ok: false, reason: 'unavailable' });
    expect(listProjects(null)).toEqual([]);
  });

  it('dữ liệu hỏng không làm hỏng ứng dụng', () => {
    const kv = mem();
    kv.setItem('batelectric.project.v1.x', '{không phải json');
    kv.setItem('batelectric.index.v1', 'rác');
    expect(loadProject('x', kv)).toBeNull();
    expect(listProjects(kv)).toEqual([]);
  });
});

describe('tệp JSON', () => {
  it('xuất rồi nhập lại: cùng nội dung, ID dự án mới', () => {
    const p = TEMPLATES[3].build();
    const q = parseFileText(toFileText(p));
    expect({ ...q, id: p.id }).toEqual(p);
    expect(q.id).not.toBe(p.id);
  });

  it('từ chối tệp sai định dạng, phiên bản mới hơn', () => {
    expect(() => parseFileText('không phải json')).toThrow(ProjectFormatError);
    expect(() => parseFileText('{"format":"khac"}')).toThrow(ProjectFormatError);
    expect(() => parseFileText(JSON.stringify({ format: 'batelectric-project', version: 99, project: {} }))).toThrow(/mới hơn/);
  });

  it('làm sạch: bỏ thiết bị lạ và kết nối hỏng, bổ sung bố cục thiếu', () => {
    let p = createProject('x');
    const a = addDevice(p, 'pb_start', 'view2d', { at: { x: 100, y: 100 } });
    const b = addDevice(a.project, 'contactor', 'view2d', { at: { x: 400, y: 100 } });
    p = addConnection(b.project, { deviceId: a.id, pinId: '14' }, { deviceId: b.id, pinId: 'A1' }).project;
    const dirty = JSON.parse(JSON.stringify(p));
    dirty.devices.ghost = { id: 'ghost', type: 'khong_co', tag: 'X', params: {} };
    dirty.order.push('ghost');
    dirty.connections.push({ id: 'bad1', from: { deviceId: a.id, pinId: 'KHONG' }, to: { deviceId: b.id, pinId: 'A2' } });
    dirty.connections.push({ id: 'bad2', from: { deviceId: 'ghost', pinId: '1' }, to: { deviceId: b.id, pinId: 'A2' } });
    delete dirty.layouts.schematic[b.id];
    const text = JSON.stringify({ format: 'batelectric-project', version: 1, project: dirty });
    const q = parseFileText(text);
    expect(Object.keys(q.devices)).toHaveLength(2);
    expect(q.connections).toHaveLength(1);
    expect(q.layouts.schematic[b.id]).toBeDefined();
  });

  it('tên tệp an toàn', () => {
    expect(fileNameOf('Mạch: sao/tam giác?', 'pdf')).toBe('Mach__sao_tam_giac_.pdf');
    expect(fileNameOf('   ', 'png')).toBe('du-an.png');
  });
});

describe('PDF', () => {
  it('cấu trúc hợp lệ: bảng xref trỏ đúng đối tượng, đủ số trang', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
    const bytes = buildPdf([{ jpeg, w: 1600, h: 900 }, { jpeg, w: 800, h: 1200 }], 'Mạch thử');
    const text = new TextDecoder('latin1').decode(bytes);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('/Count 2');
    const start = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(start, start + 4)).toBe('xref');
    const rows = [...text.slice(start).matchAll(/(\d{10}) 00000 n /g)].map((m) => Number(m[1]));
    rows.forEach((off, i) => expect(text.slice(off, off + 7)).toBe(`${i + 1} 0 obj`));
    expect(rows).toHaveLength(9);
    // ảnh ngang -> trang ngang, ảnh dọc -> trang dọc
    expect(text).toContain('[0 0 841.89 595.28]');
    expect(text).toContain('[0 0 595.28 841.89]');
  });
});
