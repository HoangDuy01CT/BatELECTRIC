/**
 * Bộ tổng hợp âm thanh bằng Web Audio: không dùng tệp âm thanh nên chạy offline và nhẹ.
 * Âm thanh là mô phỏng gần đúng cho dễ nghe, không phải ghi âm thiết bị thật.
 */
import type { Ambient, EventKind, Voice } from './events';

type Ctx = AudioContext;
let ctx: Ctx | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let enabled = true;
let volume = 0.6;

interface VoiceNode { oscs: OscillatorNode[]; gain: GainNode; filter: BiquadFilterNode; voice: Voice; lfo?: OscillatorNode }
const voices = new Map<string, VoiceNode>();

function getCtx(): Ctx | null {
  if (ctx) return ctx;
  const AC: typeof AudioContext | undefined = typeof window !== 'undefined' ? (window.AudioContext ?? (window as any).webkitAudioContext) : undefined;
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = enabled ? volume * volume + 0.0001 : 0;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    const len = ctx.sampleRate;
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } catch { ctx = null; }
  return ctx;
}

/** Gọi trong một thao tác của người dùng (iPhone chỉ cho phát tiếng sau khi chạm). */
export function unlockAudio(): void {
  const c = getCtx();
  if (c && c.state !== 'running') void c.resume().catch(() => {});
}

export function setSound(on: boolean, vol: number): void {
  enabled = on;
  volume = Math.max(0, Math.min(1, vol));
  if (master && ctx) master.gain.setTargetAtTime(enabled ? volume * volume + 0.0001 : 0, ctx.currentTime, 0.03);
  if (!enabled) stopAllAmbient(true);
}

const lvl = (v: number) => v * v; // âm lượng cảm nhận theo đường cong bình phương

function burst(c: Ctx, t: number, opts: { freq: number; q?: number; dur: number; gain: number; type?: BiquadFilterType }) {
  if (!master || !noise) return;
  const src = c.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = c.createBiquadFilter();
  f.type = opts.type ?? 'bandpass';
  f.frequency.value = opts.freq * (0.92 + Math.random() * 0.16);
  f.Q.value = opts.q ?? 1.2;
  const g = c.createGain();
  g.gain.setValueAtTime(opts.gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5, opts.dur + 0.02);
}

function tone(c: Ctx, t: number, opts: { freq: number; to?: number; dur: number; gain: number; type?: OscillatorType }) {
  if (!master) return;
  const o = c.createOscillator();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(opts.freq, t);
  if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + opts.dur);
  const g = c.createGain();
  g.gain.setValueAtTime(opts.gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + opts.dur + 0.02);
}

/** Phát một tiếng ngắn. */
export function playEvent(kind: EventKind): void {
  if (!enabled || volume <= 0) return;
  const c = getCtx();
  if (!c || c.state !== 'running') return;
  const t = c.currentTime + 0.005;
  switch (kind) {
    case 'clack-on': // contactor hút: cộp nặng
      burst(c, t, { freq: 1800, q: 0.9, dur: 0.03, gain: 0.9 });
      tone(c, t, { freq: 160, to: 60, dur: 0.12, gain: 0.8 });
      burst(c, t + 0.035, { freq: 900, dur: 0.05, gain: 0.35 });
      break;
    case 'clack-off': // nhả: tiếng nhẹ hơn
      burst(c, t, { freq: 1300, dur: 0.025, gain: 0.55 });
      tone(c, t, { freq: 120, to: 60, dur: 0.08, gain: 0.4 });
      break;
    case 'click-on':
      burst(c, t, { freq: 3200, q: 2, dur: 0.012, gain: 0.7 });
      tone(c, t, { freq: 900, to: 400, dur: 0.02, gain: 0.25 });
      break;
    case 'click-off':
      burst(c, t, { freq: 2400, q: 2, dur: 0.01, gain: 0.45 });
      break;
    case 'breaker-on': // gạt cần đóng: cách + cộp
      burst(c, t, { freq: 2600, q: 1.5, dur: 0.02, gain: 0.6 });
      tone(c, t + 0.025, { freq: 110, to: 45, dur: 0.14, gain: 0.9 });
      burst(c, t + 0.03, { freq: 700, dur: 0.06, gain: 0.4 });
      break;
    case 'breaker-off':
      burst(c, t, { freq: 2000, q: 1.5, dur: 0.02, gain: 0.5 });
      tone(c, t + 0.02, { freq: 140, to: 55, dur: 0.1, gain: 0.6 });
      break;
    case 'trip': // áp tô mát / rơ le nhiệt nhảy: tiếng "tách" lớn
      burst(c, t, { freq: 2200, q: 0.8, dur: 0.05, gain: 1 });
      tone(c, t, { freq: 90, to: 35, dur: 0.22, gain: 1 });
      burst(c, t + 0.05, { freq: 600, dur: 0.12, gain: 0.5 });
      break;
    case 'fuse': // cầu chì đứt: nổ nhỏ + xì
      burst(c, t, { freq: 3500, q: 0.6, dur: 0.06, gain: 1 });
      burst(c, t + 0.02, { freq: 1200, dur: 0.25, gain: 0.5, type: 'highpass' });
      break;
    case 'fail': // thiết bị cháy / hỏng: nổ + lép bép
      burst(c, t, { freq: 800, q: 0.5, dur: 0.12, gain: 1, type: 'lowpass' });
      tone(c, t, { freq: 70, to: 30, dur: 0.3, gain: 1 });
      for (let i = 0; i < 9; i++) burst(c, t + 0.1 + i * 0.05 + Math.random() * 0.04, { freq: 3000 + Math.random() * 3000, q: 0.7, dur: 0.012, gain: 0.5 });
      break;
    case 'tick':
      tone(c, t, { freq: 1700, dur: 0.012, gain: 0.18 });
      break;
    case 'beep':
      tone(c, t, { freq: 1500, dur: 0.07, gain: 0.25 });
      break;
    case 'valve': // van điện từ: tách + xì ngắn
      burst(c, t, { freq: 2200, q: 1.4, dur: 0.015, gain: 0.6 });
      burst(c, t + 0.02, { freq: 4000, dur: 0.12, gain: 0.25, type: 'highpass' });
      break;
    case 'hiss': // xi lanh chạy: xì khí
      burst(c, t, { freq: 3500, dur: 0.35, gain: 0.35, type: 'highpass' });
      tone(c, t + 0.3, { freq: 100, to: 60, dur: 0.06, gain: 0.5 });
      break;
    case 'thump': // động cơ bật/tắt: tiếng "ùm" nhỏ
      tone(c, t, { freq: 80, to: 55, dur: 0.18, gain: 0.35 });
      break;
  }
}

function makeVoice(c: Ctx, voice: Voice): VoiceNode | null {
  if (!master) return null;
  const gain = c.createGain();
  gain.gain.value = 0;
  const filter = c.createBiquadFilter();
  const oscs: OscillatorNode[] = [];
  let lfo: OscillatorNode | undefined;
  const mk = (type: OscillatorType) => { const o = c.createOscillator(); o.type = type; oscs.push(o); return o; };
  if (voice === 'motor') {
    filter.type = 'lowpass'; filter.frequency.value = 600;
    mk('sawtooth'); mk('triangle');
  } else if (voice === 'drive') {
    filter.type = 'bandpass'; filter.frequency.value = 3000; filter.Q.value = 3;
    mk('square');
  } else if (voice === 'xfmr' || voice === 'fluor') {
    filter.type = 'lowpass'; filter.frequency.value = 500;
    mk('sine'); mk('square');
  } else { // buzzer: tín hiệu vuông 2,6 kHz ngắt 5 Hz
    filter.type = 'bandpass'; filter.frequency.value = 2600; filter.Q.value = 2;
    mk('square');
    lfo = c.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 5;
    const gate = c.createGain(); gate.gain.value = 0;
    const lg = c.createGain(); lg.gain.value = 0.5;
    const bias = c.createConstantSource(); bias.offset.value = 0.5;
    bias.connect(gate.gain); bias.start();
    lfo.connect(lg).connect(gate.gain); lfo.start();
    oscs.forEach((o) => { o.connect(filter); o.start(); });
    filter.connect(gate).connect(gain).connect(master);
    return { oscs, gain, filter, voice, lfo };
  }
  oscs.forEach((o) => { o.connect(filter); o.start(); });
  filter.connect(gain).connect(master);
  return { oscs, gain, filter, voice, lfo };
}

function tune(v: VoiceNode, a: Ambient, t: number, c: Ctx) {
  const p = a.pitch;
  const lv = lvl(a.level);
  if (v.voice === 'motor') {
    v.oscs[0].frequency.setTargetAtTime(35 + 95 * p, t, 0.08);
    v.oscs[1].frequency.setTargetAtTime(70 + 190 * p, t, 0.08);
    v.filter.frequency.setTargetAtTime(300 + 500 * p, t, 0.1);
    v.gain.gain.setTargetAtTime(0.10 * lv * Math.min(1, 0.3 + p), t, 0.1);
  } else if (v.voice === 'drive') {
    v.oscs[0].frequency.setTargetAtTime(1800 + 2200 * Math.min(1, p), t, 0.1);
    v.gain.gain.setTargetAtTime(0.025 * lv, t, 0.1);
  } else if (v.voice === 'xfmr') {
    v.oscs[0].frequency.value = 100; v.oscs[1].frequency.value = 200;
    v.gain.gain.setTargetAtTime(0.05 * lv, t, 0.1);
  } else if (v.voice === 'fluor') {
    v.oscs[0].frequency.value = 100; v.oscs[1].frequency.value = 300;
    v.gain.gain.setTargetAtTime(0.025 * lv, t, 0.1);
  } else {
    v.oscs[0].frequency.value = 2600;
    // tín hiệu ngắt do LFO điều khiển độ lợi; ở đây chỉ đặt nền
    v.gain.gain.setTargetAtTime(0.06 * lv, t, 0.02);
  }
  void c;
}

function dropVoice(id: string, quick: boolean) {
  const v = voices.get(id);
  if (!v || !ctx) return;
  voices.delete(id);
  const t = ctx.currentTime;
  const dur = quick ? 0.05 : v.voice === 'motor' ? 1.2 : 0.15;
  v.gain.gain.cancelScheduledValues(t);
  v.gain.gain.setTargetAtTime(0.0001, t, dur / 3);
  if (v.voice === 'motor') { // chạy đà: tiếng hạ thấp dần
    v.oscs[0].frequency.setTargetAtTime(20, t, dur / 2);
    v.oscs[1].frequency.setTargetAtTime(40, t, dur / 2);
  }
  setTimeout(() => { v.oscs.forEach((o) => { try { o.stop(); } catch { /* đã dừng */ } }); try { v.lfo?.stop(); } catch { /* đã dừng */ } v.gain.disconnect(); }, dur * 1000 + 100);
}

function stopAllAmbient(quick: boolean) { for (const id of [...voices.keys()]) dropVoice(id, quick); }

/** Đặt danh sách tiếng liên tục hiện tại (thiết bị không còn trong danh sách thì tắt dần). */
export function setAmbient(list: Ambient[]): void {
  if (!ctx || !master) { if (list.length === 0) return; }
  if (!enabled || volume <= 0) { stopAllAmbient(true); return; }
  const c = getCtx();
  if (!c || c.state !== 'running') return;
  const ids = new Set(list.map((a) => a.id));
  for (const id of [...voices.keys()]) if (!ids.has(id) || voices.get(id)!.voice !== list.find((a) => a.id === id)!.voice) dropVoice(id, false);
  // nhiều thiết bị cùng loại: giảm riêng từng tiếng để không át nhau
  const perVoice: Record<string, number> = {};
  list.forEach((a) => { perVoice[a.voice] = (perVoice[a.voice] ?? 0) + 1; });
  for (const a of list) {
    let v = voices.get(a.id);
    if (!v) { v = makeVoice(c, a.voice) ?? undefined; if (!v) continue; voices.set(a.id, v); }
    tune(v, { ...a, level: a.level / Math.sqrt(perVoice[a.voice]) }, c.currentTime, c);
  }
}

/** Tạm dừng / dừng mô phỏng: tắt hết tiếng liên tục. */
export function silenceAmbient(): void { stopAllAmbient(false); }

export function suspendAudio(): void { if (ctx && ctx.state === 'running') void ctx.suspend().catch(() => {}); }
export function resumeAudio(): void { if (ctx && ctx.state === 'suspended' && enabled) void ctx.resume().catch(() => {}); }
