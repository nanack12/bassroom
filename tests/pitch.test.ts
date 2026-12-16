import { describe, expect, it } from 'vitest';
import { detectPitch } from '../src/domain/pitch';
import {
  centsBetween,
  frequency,
  nearestString,
  noteLabel,
  PRESETS,
  validCustomPreset,
} from '../src/domain/tuning';

describe('bass pitch detection', () => {
  for (const sampleRate of [44100, 48000])
    for (const midi of [21, 23, 24, 26, 28, 33, 38, 43, 48])
      for (const offset of [-20, 0, 19]) {
        it(`detects ${noteLabel(midi)} ${offset} cents at ${sampleRate} Hz`, () => {
          const target = frequency(midi) * 2 ** (offset / 1200);
          const samples = Float32Array.from(
            { length: 8192 },
            (_, i) =>
              0.25 * Math.sin((2 * Math.PI * target * i) / sampleRate) +
              0.12 * Math.sin((4 * Math.PI * target * i) / sampleRate) +
              0.04 * Math.sin((6 * Math.PI * target * i) / sampleRate),
          );
          const result = detectPitch(samples, sampleRate);
          expect(result?.frequency).not.toBeNull();
          expect(Math.abs(centsBetween(result!.frequency!, target))).toBeLessThan(2);
        });
      }
  it('rejects silent input', () =>
    expect(detectPitch(new Float32Array(8192), 48000)?.frequency).toBeNull());
  it('handles MIDI and temperament', () => {
    expect(noteLabel(23)).toBe('B0');
    expect(noteLabel(27, 'flat')).toBe('E♭1');
    expect(frequency(69, 442)).toBe(442);
    expect(nearestString(55, PRESETS[0].notes)).toBe(1);
  });
  it('validates saved presets', () => {
    expect(validCustomPreset({ id: 'custom-test', name: 'Test', notes: [28, 33, 38, 43] })).toBe(
      true,
    );
    expect(validCustomPreset({ id: 'custom-test', name: 'Test', notes: [0, 33, 38, 43] })).toBe(
      false,
    );
  });
});
