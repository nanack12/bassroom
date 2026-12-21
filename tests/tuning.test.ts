import { describe, expect, it } from 'vitest';
import { DEFAULTS, validateSettings, maxRoot, noteLabel, PRESETS, transposedName, transposeTo, validCustomPreset } from '../src/domain/tuning';

const std4 = PRESETS.find((p) => p.id === 'std4')!;
describe('transposeTo', () => {
  it('raises Standard 4-string by a whole step: F# B E A', () => {
    const notes = transposeTo(std4.notes, 30);
    expect(notes.map((n) => noteLabel(n, 'sharp', false))).toEqual(['F♯', 'B', 'E', 'A']);
    expect(notes).toEqual([30, 35, 40, 45]);
  });
  it('keeps the base unchanged at its own root and preserves Drop intervals', () => {
    expect(transposeTo(std4.notes, 28)).toEqual(std4.notes);
    const drop = PRESETS.find((p) => p.id === 'drop-d')!;
    expect(transposeTo(drop.notes, 24)).toEqual([24, 31, 36, 41]);
  });
  it('does not mutate the preset', () => {
    transposeTo(std4.notes, 40);
    expect(std4.notes).toEqual([28, 33, 38, 43]);
  });
});
describe('maxRoot / name / validity', () => {
  it('maxRoot keeps the top string at or below the supported limit', () => {
    for (const p of PRESETS) {
      const top = transposeTo(p.notes, maxRoot(p.notes)).at(-1)!;
      expect(top).toBe(60);
    }
  });
  it('every transposition up to maxRoot is a valid custom preset', () => {
    const notes = transposeTo(std4.notes, maxRoot(std4.notes));
    expect(validCustomPreset({ id: 'custom-x', name: 'x', notes })).toBe(true);
    expect(validCustomPreset({ id: 'custom-x', name: 'x', notes: notes.map((n) => n + 1) })).toBe(false);
  });
  it('names the shift', () => {
    expect(transposedName(std4, 30)).toBe('Standard +2 (F♯)');
    expect(transposedName(std4, 26, 'flat')).toBe('Standard -2 (D)');
    expect(transposedName(std4, 28)).toBe('Standard (E)');
  });
});
describe('completion sound setting', () => {
  it('is on by default and when missing, but an explicit off is kept', () => {
    expect(DEFAULTS.sound).toBe(true);
    expect(validateSettings({}).sound).toBe(true);
    expect(validateSettings({ sound: false }).sound).toBe(false);
  });
});
