import { midiFromFrequency } from './tuning';

export interface NoteLockResult {
  /** Nearest note currently heard, or null when nothing reliable is playing. */
  note: number | null;
  /** True once the same note has been heard without a break for the hold time. */
  locked: boolean;
}
/** Turns a stream of pitch frames into one confirmed note (used to pick a root by playing it). */
export class NoteLock {
  private note = -1;
  private since = 0;
  private last = -Infinity;
  constructor(
    private readonly holdMs = 500,
    private readonly gapMs = 200,
    private readonly minConfidence = 0.75,
  ) {}
  reset() {
    this.note = -1;
    this.last = -Infinity;
  }
  update(
    hz: number | null,
    confidence: number,
    now: number,
    reference = 440,
  ): NoteLockResult {
    const valid = hz !== null && Number.isFinite(hz) && hz > 0 && confidence >= this.minConfidence;
    if (!valid) {
      const fresh = now - this.last <= this.gapMs && this.note >= 0;
      if (!fresh) this.note = -1;
      return { note: fresh ? this.note : null, locked: false };
    }
    if (now - this.last > this.gapMs) this.note = -1;
    const midi = midiFromFrequency(hz, reference);
    if (midi !== this.note) {
      this.note = midi;
      this.since = now;
    }
    this.last = now;
    return { note: midi, locked: now - this.since >= this.holdMs };
  }
}
