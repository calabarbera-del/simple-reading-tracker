// Display preferences. Kept in this browser only and applied before the
// first paint, so the page never flashes the wrong size or colours.

export type Theme = 'paper' | 'night' | 'contrast';
export type TextSize = 1 | 1.15 | 1.3;

export interface Prefs {
  theme: Theme;
  textSize: TextSize;
  sound: boolean;
}

const KEY = 'srt-prefs';
const DEFAULTS: Prefs = { theme: 'paper', textSize: 1, sound: true };

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch { /* storage unavailable */ }
  return DEFAULTS;
}

export function savePrefs(p: Prefs): void {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ }
  applyPrefs(p);
}

export function applyPrefs(p: Prefs): void {
  const root = document.documentElement;
  root.dataset.theme = p.theme;
  root.style.setProperty('--scale', String(p.textSize));
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', p.theme === 'night' ? '#121212' : p.theme === 'contrast' ? '#FFFFFF' : '#FAF6F0');
}

/** A soft two-note chime, made on the device (no sound file to download). */
export function chime(): void {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [660, 880].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.type = 'sine';
      const t = ctx.currentTime + i * 0.12;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.15, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.4);
    });
    setTimeout(() => ctx.close(), 800);
  } catch { /* no audio */ }
}

export function buzz(): void {
  try { navigator.vibrate?.(40); } catch { /* not supported (iPhone) */ }
}
