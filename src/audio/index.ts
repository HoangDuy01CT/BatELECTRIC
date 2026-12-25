import { create } from 'zustand';
import { useStore } from '../store/useStore';
import { ambientSounds, diffSounds } from './events';
import { playEvent, resumeAudio, setAmbient, setSound, silenceAmbient, suspendAudio, unlockAudio } from './engine';

const KEY = 'batelectric.sound';
function load(): { on: boolean; vol: number } {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const j = JSON.parse(raw); return { on: j.on !== false, vol: typeof j.vol === 'number' ? Math.max(0, Math.min(1, j.vol)) : 0.6 }; }
  } catch { /* trình duyệt chặn bộ nhớ */ }
  return { on: true, vol: 0.6 };
}

interface SoundState { on: boolean; vol: number; setOn: (v: boolean) => void; setVol: (v: number) => void }
const init = load();
export const useSound = create<SoundState>((set) => ({
  on: init.on,
  vol: init.vol,
  setOn: (on) => { unlockAudio(); set({ on }); },
  setVol: (vol) => { unlockAudio(); set({ vol }); },
}));

let started = false;
/** Nối âm thanh vào mô phỏng. Gọi một lần khi khởi động ứng dụng. */
export function initSound(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  const apply = () => {
    const { on, vol } = useSound.getState();
    setSound(on, vol);
    try { localStorage.setItem(KEY, JSON.stringify({ on, vol })); } catch { /* bỏ qua */ }
  };
  apply();
  useSound.subscribe(apply);
  // iPhone / Chrome chỉ cho phát tiếng sau lần chạm đầu tiên
  const unlock = () => unlockAudio();
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);
  document.addEventListener('visibilitychange', () => (document.hidden ? suspendAudio() : resumeAudio()));

  const typeOf = (id: string) => useStore.getState().project.devices[id]?.type;
  useStore.subscribe((s, p) => {
    if (s.simResult === p.simResult && s.simPaused === p.simPaused) return;
    if (!s.simResult || s.simPaused) { silenceAmbient(); return; }
    if (p.simResult && !p.simPaused) for (const e of diffSounds(p.simResult, s.simResult, typeOf)) playEvent(e.kind);
    setAmbient(ambientSounds(s.simResult, typeOf));
  });
}
