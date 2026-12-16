import { describe, expect, it } from 'vitest';
import { NoteLock } from '../src/domain/noteLock';
import { frequency } from '../src/domain/tuning';

const run = (lock: NoteLock, hz: number | null, from: number, to: number, conf = 0.9) => {
  let r = { note: null as number | null, locked: false };
  for (let t = from; t <= to; t += 16) r = lock.update(hz, conf, t);
  return r;
};
describe('NoteLock', () => {
  const fSharp1 = frequency(30);
  it('locks after the same note is held for 500 ms', () => {
    const lock = new NoteLock();
    expect(run(lock, fSharp1, 0, 400)).toEqual({ note: 30, locked: false });
    expect(run(lock, fSharp1, 416, 560)).toEqual({ note: 30, locked: true });
  });
  it('snaps a slightly detuned string to the nearest note', () => {
    const lock = new NoteLock();
    expect(run(lock, fSharp1 * 2 ** (-30 / 1200), 0, 600)).toEqual({ note: 30, locked: true });
  });
  it('restarts the hold when the note changes', () => {
    const lock = new NoteLock();
    run(lock, frequency(28), 0, 400);
    expect(run(lock, fSharp1, 416, 700).locked).toBe(false);
    expect(run(lock, fSharp1, 716, 1000).locked).toBe(true);
  });
  it('ignores low-confidence frames and drops the note after a gap', () => {
    const lock = new NoteLock();
    run(lock, fSharp1, 0, 400);
    expect(lock.update(fSharp1, 0.3, 420)).toEqual({ note: 30, locked: false });
    expect(lock.update(null, 0, 700)).toEqual({ note: null, locked: false });
    // After the gap the hold starts over instead of locking immediately.
    expect(lock.update(fSharp1, 0.9, 716).locked).toBe(false);
  });
  it('rejects invalid frequencies', () => {
    const lock = new NoteLock();
    for (const hz of [null, NaN, Infinity, 0, -5])
      expect(lock.update(hz as number | null, 0.9, 0)).toEqual({ note: null, locked: false });
  });
});
