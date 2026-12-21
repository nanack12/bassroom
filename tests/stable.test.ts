import { describe, expect, it } from 'vitest';
import { detectPitch, detectPitchStable, PitchSmoother } from '../src/domain/pitch';
import { centsBetween, frequency } from '../src/domain/tuning';
import { profiles, randomSource, synth } from './signals';

const RATE = 48000;
describe('detectPitchStable', () => {
  it('measures a sustained low note on the long window within 1 cent', () => {
    for (const midi of [23, 28]) {
      const hz = frequency(midi) * 2 ** (9 / 1200);
      const signal = synth(hz, RATE, profiles.stiff, 21, 16384 + 24000).subarray(24000);
      const r = detectPitchStable(signal, RATE)!;
      expect(Math.abs(centsBetween(r.frequency!, hz))).toBeLessThan(1);
    }
  });
  it('is identical to detectPitch above the low-note limit or on a short buffer', () => {
    const high = synth(frequency(43), RATE, profiles.clean, 3, 16384);
    expect(detectPitchStable(high, RATE)).toEqual(detectPitch(high.subarray(16384 - 8192), RATE));
    const short = synth(frequency(28), RATE, profiles.clean, 4, 8192);
    expect(detectPitchStable(short, RATE)).toEqual(detectPitch(short, RATE));
  });
  it('ignores the long window when it disagrees with the newest samples', () => {
    // A1 rings, then E1 is plucked: the long window mixes both; the answer must be near E1.
    const a1 = synth(frequency(33), RATE, profiles.clean, 5, 16384);
    const e1 = synth(frequency(28), RATE, profiles.clean, 6, 16384);
    const mixed = new Float32Array(16384);
    for (let i = 0; i < 16384; i++) mixed[i] = i < 8192 ? a1[i] : e1[i];
    const r = detectPitchStable(mixed, RATE);
    if (r?.frequency) expect(Math.abs(centsBetween(r.frequency, frequency(28)))).toBeLessThan(5);
  });
});
describe('PitchSmoother', () => {
  const hz = (cents: number) => frequency(28) * 2 ** (cents / 1200);
  it('averages out wobble (much steadier than the raw readings)', () => {
    const noise = randomSource(11),
      smoother = new PitchSmoother(),
      raw: number[] = [],
      out: number[] = [];
    for (let i = 0; i < 80; i++) {
      const cents = 3 * noise();
      raw.push(cents);
      out.push(centsBetween(smoother.add(hz(cents)), frequency(28)));
    }
    const sd = (a: number[]) => {
      const m = a.reduce((x, y) => x + y) / a.length;
      return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length);
    };
    expect(sd(out.slice(20))).toBeLessThan(sd(raw.slice(20)) / 2);
  });
  it('follows a real pitch change quickly (turning a peg)', () => {
    const smoother = new PitchSmoother();
    for (let i = 0; i < 20; i++) smoother.add(hz(30));
    let frames = 0;
    while (Math.abs(centsBetween(smoother.add(hz(0)), frequency(28))) > 3 && frames < 40) frames++;
    expect(frames).toBeLessThanOrEqual(5); // 250 ms at 20 frames per second
  });
  it('rejects a single outlier frame and resets on a jump over 80 cents', () => {
    const smoother = new PitchSmoother();
    for (let i = 0; i < 10; i++) smoother.add(hz(0));
    expect(Math.abs(centsBetween(smoother.add(hz(40)), frequency(28)))).toBeLessThan(10);
    const jumped = smoother.add(frequency(33));
    expect(jumped).toBeCloseTo(frequency(33), 6);
  });
});
