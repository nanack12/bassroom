import { create } from 'zustand';
import {
  DEFAULTS,
  PRESETS,
  frequency,
  noteLabel,
  validateSettings,
  validCustomPreset,
  type Preset,
  type Settings,
} from '../domain/tuning';
import type { PitchListener } from './ports';
import { DEFAULT_LOOK, validateLook, type Look } from '../domain/bassLook';
import { TunerSession, type TuningReading } from './tunerSession';
import { createAudioEngine } from '../infrastructure/audio/factory';
import { BrowserStorage } from '../infrastructure/storage/browserStorage';

export type TunerMode = 'idle' | 'starting' | 'live' | 'demo';
export type ThemePreference = 'system' | 'dark' | 'light';
const DEFAULT_THEME: ThemePreference = 'dark';
const validateTheme = (value: unknown): ThemePreference =>
  value === 'system' || value === 'light' ? value : DEFAULT_THEME;
export const PALETTES = { mint: '민트', blue: '블루', violet: '바이올렛', copper: '코퍼' } as const;
export type Palette = keyof typeof PALETTES;
const DEFAULT_PALETTE: Palette = 'mint';
const validatePalette = (value: unknown): Palette =>
  typeof value === 'string' && Object.hasOwn(PALETTES, value) ? (value as Palette) : DEFAULT_PALETTE;

interface TunerState {
  mode: TunerMode;
  settings: Settings;
  look: Look;
  theme: ThemePreference;
  palette: Palette;
  presets: Preset[];
  preset: Preset;
  selected: number;
  auto: boolean;
  reading: TuningReading | null;
  demoCents: number;
  completed: number[];
  message: string | null;
}
const repository = new BrowserStorage();
const storedCustom = repository.read<unknown>('custom', []);
const custom = Array.isArray(storedCustom)
  ? storedCustom.filter(validCustomPreset).map((p) => ({ ...p, custom: true }))
  : [];
const presets = [...PRESETS, ...custom];
const initialPreset = presets.find((p) => p.id === repository.read('preset', 'std4')) ?? presets[0];
export const useTunerStore = create<TunerState>(() => ({
  mode: 'idle',
  settings: validateSettings(repository.read('settings', DEFAULTS)),
  look: validateLook(repository.read('look', DEFAULT_LOOK)),
  theme: validateTheme(repository.read<unknown>('theme', DEFAULT_THEME)),
  palette: validatePalette(repository.read<unknown>('palette', DEFAULT_PALETTE)),
  presets,
  preset: initialPreset,
  selected: 0,
  auto: repository.read<unknown>('auto', true) !== false,
  reading: null,
  demoCents: -12,
  completed: [],
  message: null,
}));

// Commands coordinate the domain session, platform ports, and reactive UI state.
const engine = createAudioEngine(),
  session = new TunerSession();
let wakeLock: WakeLockSentinel | null = null;
let startGeneration = 0;
// The completion chime is audible to the mic; ignore frames while it plays.
const CHIME_MS = 450;
let chimeUntil = 0;
let captures = 0; // while > 0 the tuner session ignores frames (a dialog is listening)
const get = useTunerStore.getState,
  set = useTunerStore.setState;
async function requestWake() {
  if (!get().settings.wake || get().mode !== 'live' || !navigator.wakeLock || wakeLock) return;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (get().mode !== 'live') {
      await lock.release();
      return;
    }
    wakeLock = lock;
    lock.addEventListener('release', () => {
      if (wakeLock === lock) wakeLock = null;
    });
  } catch {}
}
function releaseWake() {
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}
function demoReading() {
  const s = get(),
    hz = frequency(s.preset.notes[s.selected], s.settings.reference) * 2 ** (s.demoCents / 1200),
    tuned = Math.abs(s.demoCents) <= s.settings.tolerance;
  set({
    reading: {
      hz,
      cents: s.demoCents,
      rms: 0.08,
      tuned,
      holding: false,
      selected: s.selected,
      completedNow: false,
      uncertain: false,
    },
    completed: tuned ? [...new Set([...s.completed, s.selected])] : s.completed,
  });
}
engine.subscribe((frame) => {
  const s = get();
  if (s.mode !== 'live' || captures > 0) return;
  const now = performance.now();
  if (now < chimeUntil) {
    session.keepAlive(now);
    return;
  }
  const reading = session.update(
    frame,
    s.preset,
    s.settings,
    s.selected,
    s.auto,
    now,
  );
  const completed = reading.completedNow
    ? [...new Set([...s.completed, reading.selected])]
    : s.completed;
  set({ reading, selected: reading.selected, completed });
  if (reading.completedNow) {
    if (s.settings.vibration && typeof navigator.vibrate === 'function') navigator.vibrate(45);
    if (s.settings.sound) {
      chimeUntil = now + CHIME_MS;
      engine.playCompletionTone();
    }
  }
});
engine.onEnded(() => {
  session.reset();
  releaseWake();
  set({ mode: 'idle', reading: null, message: '마이크 연결이 종료되었습니다.' });
});

export const tunerActions = {
  async toggleMic() {
    const before = get().mode;
    if (before === 'starting') return;
    if (before === 'live') {
      this.stop();
      return;
    }
    this.stop();
    const generation = ++startGeneration;
    set({ mode: 'starting', message: null });
    engine.setSensitivity(get().settings.sensitivity);
    try {
      await engine.start();
      if (generation !== startGeneration) return;
      session.reset();
      set({ mode: 'live', reading: null });
      void requestWake();
    } catch (error) {
      if (generation !== startGeneration) return;
      const err = error as Error;
      set({
        mode: 'idle',
        reading: null,
        message:
          err.name === 'NotAllowedError'
            ? '마이크 권한을 허용한 후 다시 시도하세요.'
            : err.name === 'NotFoundError'
            ? '연결된 마이크가 없습니다.'
            : err.message || '마이크 연결에 실패했습니다.',
      });
    }
  },
  stop() {
    startGeneration++;
    engine.stop();
    session.reset();
    releaseWake();
    set({ mode: 'idle', reading: null, message: null });
  },
  /**
   * Let a dialog listen to raw pitch frames (e.g. to pick a root note by playing it).
   * Starts the mic if needed and stops it again on release. Resolves null if it cannot start.
   */
  async listen(listener: PitchListener) {
    let started = false;
    if (get().mode !== 'live' && get().mode !== 'starting') {
      await this.toggleMic();
      if (get().mode !== 'live') return null;
      started = true;
    }
    captures++;
    const off = engine.subscribe(listener);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      off();
      captures--;
      if (started && get().mode === 'live') this.stop();
    };
  },
  toggleDemo() {
    if (get().mode === 'starting') return;
    if (get().mode === 'demo') {
      this.stop();
      return;
    }
    this.stop();
    set({ mode: 'demo' });
    demoReading();
  },
  setDemoCents(cents: number) {
    set({ demoCents: Math.max(-50, Math.min(50, cents)) });
    if (get().mode === 'demo') demoReading();
  },
  setAuto(auto: boolean) {
    session.reset();
    repository.write('auto', auto);
    set({ auto, reading: null });
    if (get().mode === 'demo') demoReading();
  },
  selectString(index: number) {
    if (index < 0 || index >= get().preset.notes.length) return;
    session.reset();
    repository.write('auto', false);
    set({ selected: index, auto: false, reading: null, message: null });
    if (get().mode === 'demo') demoReading();
  },
  selectPreset(preset: Preset) {
    session.reset();
    repository.write('preset', preset.id);
    set({ preset, selected: 0, reading: null, completed: [], message: null });
    if (get().mode === 'demo') demoReading();
  },
  createPreset(name: string, notes: number[]) {
    const p: Preset = {
      id: `custom-${crypto.randomUUID?.() ?? Date.now()}`,
      name: name.trim(),
      notes: [...notes],
      custom: true,
    };
    if (!validCustomPreset(p)) throw new Error('이름과 음을 확인하세요.');
    const next = [...get().presets, p];
    repository.write(
      'custom',
      next.filter((x) => x.custom),
    );
    set({ presets: next });
    this.selectPreset(p);
  },
  removePreset(id: string) {
    const s = get(),
      preset = s.presets.find((p) => p.id === id);
    if (!preset?.custom) return;
    const next = s.presets.filter((p) => p.id !== id);
    repository.write(
      'custom',
      next.filter((p) => p.custom),
    );
    set({ presets: next });
    if (s.preset.id === id)
      this.selectPreset(PRESETS.find((p) => p.id === `std${preset.notes.length}`) ?? PRESETS[0]);
  },
  // Cosmetic only: must not reset the tuning session or the microphone.
  setLook(patch: Partial<Look>) {
    const look = validateLook({ ...get().look, ...patch });
    repository.write('look', look);
    set({ look });
  },
  setTheme(preference: ThemePreference) {
    const theme = validateTheme(preference);
    repository.write('theme', theme);
    set({ theme });
  },
  setPalette(preference: Palette) {
    const palette = validatePalette(preference);
    repository.write('palette', palette);
    set({ palette });
  },
  updateSettings(patch: Partial<Settings>) {
    const settings = validateSettings({ ...get().settings, ...patch });
    repository.write('settings', settings);
    engine.setSensitivity(settings.sensitivity);
    session.reset();
    set({ settings, reading: null, completed: [] });
    if (!settings.wake) releaseWake();
    else void requestWake();
    if (get().mode === 'demo') demoReading();
  },
  resetSettings() {
    this.updateSettings({ ...DEFAULTS });
    this.setTheme(DEFAULT_THEME);
    this.setPalette(DEFAULT_PALETTE);
  },
};
export function currentLabel() {
  const s = get();
  return noteLabel(s.preset.notes[s.selected], s.settings.notation);
}
export function installLifecycleHandlers() {
  const stop = () => tunerActions.stop();
  const visibility = () => {
    const { mode } = get();
    if (document.hidden && (mode === 'live' || mode === 'starting')) stop();
  };
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', visibility);
  return () => {
    window.removeEventListener('pagehide', stop);
    document.removeEventListener('visibilitychange', visibility);
    stop();
  };
}
