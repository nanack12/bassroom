import { describe, expect, it } from 'vitest';
import { TunerSession } from '../src/application/tunerSession';
import { DEFAULTS, PRESETS, frequency } from '../src/domain/tuning';
const e1 = frequency(28),
  a1 = frequency(33);
const frame = (hz: number | null) => ({
  frequency: hz,
  confidence: hz === null ? 0 : 0.98,
  rms: hz === null ? 0 : 0.2,
});
describe('tuning session', () => {
  it('requires two frames to switch automatic target', () => {
    const s = new TunerSession();
    expect(s.update(frame(a1), PRESETS[0], DEFAULTS, 0, true, 0).selected).toBe(0);
    expect(s.update(frame(a1), PRESETS[0], DEFAULTS, 0, true, 50).selected).toBe(1);
  });
  it('preserves manually selected string', () => {
    const s = new TunerSession();
    expect(s.update(frame(a1), PRESETS[0], DEFAULTS, 0, false, 0).selected).toBe(0);
    expect(s.update(frame(a1), PRESETS[0], DEFAULTS, 0, false, 100).selected).toBe(0);
  });
  it('requires stable tuning for 500ms and emits completion only once', () => {
    const s = new TunerSession();
    expect(s.update(frame(e1), PRESETS[0], DEFAULTS, 0, true, 0).holding).toBe(true);
    for (let t = 50; t < 490; t += 50) s.update(frame(e1), PRESETS[0], DEFAULTS, 0, true, t);
    expect(s.update(frame(e1), PRESETS[0], DEFAULTS, 0, true, 499).tuned).toBe(false);
    const r = s.update(frame(e1), PRESETS[0], DEFAULTS, 0, true, 500);
    expect(r.tuned).toBe(true);
    expect(r.completedNow).toBe(true);
    expect(s.update(frame(e1), PRESETS[0], DEFAULTS, 0, true, 550).completedNow).toBe(false);
  });
  it('clears stale reading after silence', () => {
    const s = new TunerSession();
    s.update(frame(e1), PRESETS[0], DEFAULTS, 0, true, 0);
    expect(s.update(frame(null), PRESETS[0], DEFAULTS, 0, true, 150).hz).toBeCloseTo(e1, 9);
    expect(s.update(frame(null), PRESETS[0], DEFAULTS, 0, true, 400).hz).toBeNull();
  });
  it('does not reward a dropout, a stalled timer or an out-of-tune last sample', () => {
    for (const interruption of ['silence', 'stall', 'sharp']) {
      const s = new TunerSession();
      const read = (hz: number | null, t: number) =>
        s.update(frame(hz), PRESETS[0], DEFAULTS, 0, true, t);
      for (let t = 0; t <= 400; t += 50) read(e1, t);
      if (interruption === 'silence') read(null, 450);
      if (interruption === 'sharp') read(e1 * 2 ** (10 / 1200), 450);
      expect(read(e1, interruption === 'stall' ? 800 : 500).completedNow).toBe(false);
    }
  });
  it('does not jump an octave on a single bad frame and recovers after a gap', () => {
    const s = new TunerSession();
    const read = (hz: number, t: number) => s.update(frame(hz), PRESETS[0], DEFAULTS, 0, true, t);
    read(e1, 0);
    expect(read(e1 * 2, 50).hz).toBeCloseTo(e1, 9);
    expect(read(e1, 100).selected).toBe(0);
    expect(read(a1, 600).hz).toBeNull();
    expect(read(a1, 650).selected).toBe(1);
  });
  it('keeps the completed state through frames skipped while the chime plays', () => {
    const s = new TunerSession();
    const read = (t: number) => s.update(frame(e1), PRESETS[0], DEFAULTS, 0, true, t);
    for (let t = 0; t <= 500; t += 50) read(t);
    for (let t = 550; t <= 950; t += 50) s.keepAlive(t); // ~400 ms of skipped frames
    const after = read(1000);
    expect(after.tuned).toBe(true);
    expect(after.completedNow).toBe(false); // no second chime
  });
  it('without keepAlive a long gap restarts the 500 ms hold', () => {
    const s = new TunerSession();
    const read = (t: number) => s.update(frame(e1), PRESETS[0], DEFAULTS, 0, true, t);
    for (let t = 0; t <= 500; t += 50) read(t);
    expect(read(1000).tuned).toBe(false);
  });
});
