import { describe, expect, it } from 'vitest';
import { detectPitch } from '../src/domain/pitch';
import { TunerSession } from '../src/application/tunerSession';
import { frequency, PRESETS, DEFAULTS, centsBetween } from '../src/domain/tuning';
import { synth, profiles, randomSource } from './signals';

describe('unamplified bass', () => {
  for (const rate of [44100, 48000, 96000])
    for (const midi of [23, 28, 33, 38, 43]) {
      it('tracks quiet ' + midi + ' at ' + rate + ' Hz through a whole hold', () => {
        const windowLength = Math.round((rate * 8192) / 48000);
        const audio = synth(frequency(midi), rate, profiles.quiet, 8042 + midi, rate);
        const s = new TunerSession(),
          preset = PRESETS.find((p) => p.id === 'std5')!;
        let selected = 0,
          events = 0;
        for (let i = 0; i <= 13; i++) {
          const pos = Math.round((i * rate) / 20);
          const frame = detectPitch(audio.subarray(pos, pos + windowLength), rate)!;
          const reading = s.update(frame, preset, DEFAULTS, selected, true, i * 50);
          selected = reading.selected;
          if (reading.completedNow) events++;
          if (i >= 1) {
            expect(preset.notes[selected]).toBe(midi);
            expect(reading.cents).not.toBeNull();
            expect(Math.abs(reading.cents!)).toBeLessThan(3);
          }
        }
        expect(events).toBe(1);
      });
    }
  for (const [profileName, p] of Object.entries(profiles)) {
    it('recovers detuned E1 without quantizing: ' + profileName, () => {
      const target = frequency(28) * 2 ** (-17 / 1200);
      const result = detectPitch(synth(target, 48000, p, 1985), 48000);
      expect(result?.confidence).toBeGreaterThanOrEqual(0.75);
      expect(Math.abs(centsBetween(result!.frequency!, target))).toBeLessThan(3);
    });
  }
  it('honors the conservative input setting', () => {
    const signal = synth(frequency(28), 48000, profiles.quiet, 42);
    expect(
      detectPitch(signal, 48000, { minRms: 0.005, harmonicFloor: 0.005 })?.frequency,
    ).toBeNull();
  });
  it('does not invent a lower octave for an isolated partial', () => {
    const target = frequency(28) * 2;
    const result = detectPitch(
      synth(target, 48000, { amp: 0.08, harmonics: [1], noise: 0 }, 22),
      48000,
    );
    expect(Math.abs(centsBetween(result!.frequency!, target))).toBeLessThan(3);
  });
  it('rejects low-frequency noise, mains tones and transients', () => {
    for (const mains of [0, 50, 60])
      for (let seed = 1; seed <= 10; seed++) {
        const random = randomSource(seed);
        let brown = 0;
        const noise = Float32Array.from({ length: 8192 }, (_, i) => {
          brown = 0.985 * brown + 0.12 * random();
          return mains
            ? 0.005 * Math.sin((2 * Math.PI * mains * i) / 48000) + 0.0001 * random()
            : 0.006 * brown;
        });
        const result = detectPitch(noise, 48000);
        expect(result?.frequency).toBeNull();
      }
    const impulse = new Float32Array(8192);
    impulse[4096] = 0.7;
    expect(detectPitch(impulse, 48000)?.frequency).toBeNull();
  });
});
