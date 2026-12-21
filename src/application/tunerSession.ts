import { PitchSmoother, type PitchFrame } from '../domain/pitch';
import {
  centsBetween,
  frequency,
  nearestString,
  type Preset,
  type Settings,
} from '../domain/tuning';

export interface TuningReading {
  hz: number | null;
  cents: number | null;
  rms: number;
  tuned: boolean;
  holding: boolean;
  selected: number;
  completedNow: boolean;
  uncertain: boolean;
}
export class TunerSession {
  private smoother = new PitchSmoother();
  private candidate = -1;
  private candidateFrames = 0;
  private stableSince: number | null = null;
  private stableString = -1;
  private completed = false;
  private lastSignal = -Infinity;
  private lastReading: TuningReading | null = null;
  reset() {
    this.smoother.reset();
    this.candidate = -1;
    this.candidateFrames = 0;
    this.resetStable();
    this.lastSignal = -Infinity;
    this.lastReading = null;
  }
  /** Frames were deliberately skipped (completion chime playing): keep the hold state alive. */
  keepAlive(now: number) {
    if (this.lastReading) this.lastSignal = now;
  }
  private resetStable() {
    this.stableSince = null;
    this.stableString = -1;
    this.completed = false;
  }
  update(
    frame: PitchFrame,
    preset: Preset,
    settings: Settings,
    selected: number,
    auto: boolean,
    now: number,
  ): TuningReading {
    // A stalled stream or a short dropout must not count toward the 500 ms hold.
    if (now - this.lastSignal > 150) {
      this.resetStable();
      this.smoother.reset();
      this.candidateFrames = 0;
    }
    if (
      !frame.frequency ||
      frame.frequency < 0 ||
      !(frame.confidence >= 0.75) ||
      !Number.isFinite(frame.frequency)
    ) {
      this.candidateFrames = 0;
      this.resetStable();
      if (now - this.lastSignal < 350 && this.lastReading)
        return {
          ...this.lastReading,
          rms: frame.rms,
          tuned: false,
          holding: false,
          completedNow: false,
        };
      this.reset();
      return {
        hz: null,
        cents: null,
        rms: frame.rms,
        tuned: false,
        holding: false,
        selected,
        completedNow: false,
        uncertain: frame.rms > 0.0015,
      };
    }
    if (auto) {
      const candidate = nearestString(frame.frequency, preset.notes, settings.reference);
      if (this.candidate !== candidate) {
        this.candidate = candidate;
        this.candidateFrames = 1;
      } else this.candidateFrames++;
      if (candidate !== selected && this.candidateFrames === 1) {
        this.resetStable();
        const recent = now - this.lastSignal < 150 ? this.lastReading : null;
        this.lastSignal = now;
        return {
          hz: recent?.hz ?? null,
          cents: recent?.cents ?? null,
          selected,
          rms: frame.rms,
          tuned: false,
          holding: false,
          completedNow: false,
          uncertain: false,
        };
      }
      if (candidate !== selected && this.candidateFrames >= 2) {
        selected = candidate;
        this.smoother.reset();
        this.resetStable();
      }
    }
    this.lastSignal = now;
    const hz = this.smoother.add(frame.frequency),
      cents = centsBetween(hz, frequency(preset.notes[selected], settings.reference));
    const close =
      Math.abs(cents) <= settings.tolerance &&
      Math.abs(
        centsBetween(frame.frequency, frequency(preset.notes[selected], settings.reference)),
      ) <= settings.tolerance;
    let completedNow = false;
    if (close) {
      if (this.stableString !== selected || this.stableSince === null) {
        this.stableString = selected;
        this.stableSince = now;
        this.completed = false;
      }
      if (!this.completed && now - this.stableSince >= 500) {
        this.completed = true;
        completedNow = true;
      }
    } else this.resetStable();
    const reading = {
      hz,
      cents,
      rms: frame.rms,
      tuned: close && this.completed,
      holding: close && !this.completed,
      selected,
      completedNow,
      uncertain: false,
    };
    this.lastReading = reading;
    return reading;
  }
}
