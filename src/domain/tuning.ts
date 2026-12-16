export type StringCount = 4 | 5 | 6;
export type Notation = 'sharp' | 'flat';
export type Sensitivity = 'high' | 'normal' | 'low';
export interface Preset {
  id: string;
  name: string;
  notes: number[];
  custom?: boolean;
}
export interface Settings {
  reference: number;
  tolerance: 2 | 3 | 5;
  sensitivity: Sensitivity;
  notation: Notation;
  vibration: boolean;
  sound: boolean;
  wake: boolean;
}
export const DEFAULTS: Settings = {
  reference: 440,
  tolerance: 3,
  sensitivity: 'normal',
  notation: 'sharp',
  vibration: true,
  sound: false,
  wake: true,
};
export const PRESETS: Preset[] = [
  { id: 'std4', name: 'Standard', notes: [28, 33, 38, 43] },
  { id: 'drop-d', name: 'Drop D', notes: [26, 33, 38, 43] },
  { id: 'eb', name: 'E♭ Standard', notes: [27, 32, 37, 42] },
  { id: 'drop-c', name: 'Drop C', notes: [24, 31, 36, 41] },
  { id: 'low-c', name: 'Low C', notes: [24, 33, 38, 43] },
  { id: 'low-b', name: 'Low B', notes: [23, 28, 33, 38] },
  { id: 'std5', name: 'Standard', notes: [23, 28, 33, 38, 43] },
  { id: 'drop-a5', name: 'Drop A', notes: [21, 28, 33, 38, 43] },
  { id: 'eb5', name: 'B♭ Standard', notes: [22, 27, 32, 37, 42] },
  { id: 'std6', name: 'Standard', notes: [23, 28, 33, 38, 43, 48] },
  { id: 'eb6', name: 'B♭ Standard', notes: [22, 27, 32, 37, 42, 47] },
  { id: 'drop-a6', name: 'Drop A', notes: [21, 28, 33, 38, 43, 48] },
];
const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
export const frequency = (midi: number, reference = 440) => reference * 2 ** ((midi - 69) / 12);
export const centsBetween = (actual: number, target: number) => 1200 * Math.log2(actual / target);
export const midiFromFrequency = (hz: number, reference = 440) =>
  Math.round(69 + 12 * Math.log2(hz / reference));
export function noteParts(midi: number, notation: Notation = 'sharp') {
  return {
    name: (notation === 'flat' ? FLAT : SHARP)[((midi % 12) + 12) % 12],
    octave: Math.floor(midi / 12) - 1,
  };
}
export function noteLabel(midi: number, notation: Notation = 'sharp', octave = true) {
  const n = noteParts(midi, notation);
  return n.name + (octave ? n.octave : '');
}
export function nearestString(hz: number, notes: readonly number[], reference = 440) {
  let best = 0,
    min = Infinity;
  notes.forEach((m, i) => {
    const error = Math.abs(centsBetween(hz, frequency(m, reference)));
    if (error < min) {
      min = error;
      best = i;
    }
  });
  return best;
}
export const MIN_NOTE = 20;
export const MAX_NOTE = 60;
/** Move a preset so its lowest string becomes `root`, keeping every interval. */
export const transposeTo = (notes: readonly number[], root: number) =>
  notes.map((n) => n - notes[0] + root);
/** Highest lowest-string note that keeps every string within the supported range. */
export const maxRoot = (notes: readonly number[]) => MAX_NOTE - (notes[notes.length - 1] - notes[0]);
export function transposedName(base: Preset, root: number, notation: Notation = 'sharp') {
  const shift = root - base.notes[0];
  const suffix = shift === 0 ? '' : ` ${shift > 0 ? '+' : ''}${shift}`;
  return `${base.name}${suffix} (${noteLabel(root, notation, false)})`;
}
export function validateSettings(input: unknown): Settings {
  const v = (input && typeof input === 'object' ? input : {}) as Partial<Settings>;
  const ref = Number(v.reference);
  return {
    reference: Number.isFinite(ref) ? Math.max(415, Math.min(466, ref)) : 440,
    tolerance: v.tolerance === 2 || v.tolerance === 5 ? v.tolerance : 3,
    sensitivity: v.sensitivity === 'high' || v.sensitivity === 'low' ? v.sensitivity : 'normal',
    notation: v.notation === 'flat' ? 'flat' : 'sharp',
    vibration: v.vibration !== false,
    sound: v.sound === true,
    wake: v.wake !== false,
  };
}
export function validCustomPreset(input: unknown): input is Preset {
  if (!input || typeof input !== 'object') return false;
  const p = input as Partial<Preset>;
  return (
    typeof p.id === 'string' &&
    p.id.startsWith('custom-') &&
    typeof p.name === 'string' &&
    p.name.trim().length > 0 &&
    p.name.length <= 30 &&
    Array.isArray(p.notes) &&
    [4, 5, 6].includes(p.notes.length) &&
    p.notes.every((n) => Number.isInteger(n) && n >= MIN_NOTE && n <= MAX_NOTE)
  );
}
