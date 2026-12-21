import { harmonicFit } from './harmonics';
import { spectrum } from './spectrum';

export interface PitchFrame {
  frequency: number | null;
  confidence: number;
  rms: number;
}
export interface PitchOptions {
  minHz?: number;
  maxHz?: number;
  threshold?: number;
  minRms?: number;
  /** Lower level allowed only when multiple partials support one pitch. */
  harmonicFloor?: number;
}
export function detectPitch(
  samples: Float32Array,
  sampleRate: number,
  {
    minHz = 23,
    maxHz = 1500,
    threshold = 0.15,
    minRms = 0.0015,
    harmonicFloor = minRms / 12,
  }: PitchOptions = {},
): PitchFrame | null {
  if (samples.length < 1024 || !Number.isFinite(sampleRate) || sampleRate <= 0) return null;
  let sum = 0,
    energy = 0;
  for (const sample of samples) {
    sum += sample;
    energy += sample * sample;
  }
  const mean = sum / samples.length,
    rms = Math.sqrt(Math.max(0, energy / samples.length - mean * mean));
  const none = { frequency: null, confidence: 0, rms };
  if (!Number.isFinite(rms) || rms < Math.min(minRms, harmonicFloor) || !rms) return none;
  if (samples.length / sampleRate >= 0.12) {
    const evidence = spectrum(samples, sampleRate, mean);
    const fit = harmonicFit(evidence, minHz, maxHz);
    if (fit && (rms >= minRms || (fit.strength >= 0.74 && evidence.concentration >= 0.55))) {
      // A quality measure, not a calibrated probability.
      return {
        frequency: fit.hz,
        confidence: Math.min(
          0.99,
          0.55 + 0.22 * fit.strength + 0.21 * evidence.concentration + 0.01 * fit.count,
        ),
        rms,
      };
    }
    if (evidence.concentration < 0.2) return none;
    const peak = evidence.peaks[0];
    if (
      peak &&
      evidence.peaks.length === 1 &&
      Math.min(Math.abs(peak.hz - 50), Math.abs(peak.hz - 60)) < 0.2
    )
      return none;
  }
  if (rms < minRms) return none;
  const factor = Math.max(1, Math.floor(sampleRate / 12000));
  const rate = sampleRate / factor,
    n = Math.floor(samples.length / factor),
    data = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let acc = 0;
    for (let j = 0; j < factor; j++) acc += samples[i * factor + j];
    data[i] = acc / factor - mean;
  }
  const maxLag = Math.min(Math.floor(rate / minHz), Math.floor(n / 2) - 1),
    minLag = Math.max(2, Math.floor(rate / maxHz));
  if (maxLag <= minLag) return { frequency: null, confidence: 0, rms };
  const span = n - maxLag,
    diff = new Float32Array(maxLag + 1);
  diff[0] = 1;
  let total = 0;
  for (let lag = 1; lag <= maxLag; lag++) {
    let d = 0;
    for (let i = 0; i < span; i++) {
      const delta = data[i] - data[i + lag];
      d += delta * delta;
    }
    total += d;
    diff[lag] = total > 0 ? (d * lag) / total : 1;
  }
  let lag = -1;
  for (let t = minLag; t < maxLag; t++) {
    if (diff[t] < threshold) {
      while (t + 1 <= maxLag && diff[t + 1] < diff[t]) t++;
      lag = t;
      break;
    }
  }
  if (lag < 0) {
    let best = minLag;
    for (let t = minLag + 1; t <= maxLag; t++) if (diff[t] < diff[best]) best = t;
    if (diff[best] > 0.25) return { frequency: null, confidence: Math.max(0, 1 - diff[best]), rms };
    lag = best;
  }
  // Reject a false half-period if a substantially stronger period multiple is present.
  for (const multiple of [2, 3]) {
    const center = lag * multiple;
    if (center > maxLag) continue;
    let candidate = center;
    for (let t = Math.max(minLag, center - 3); t <= Math.min(maxLag, center + 3); t++)
      if (diff[t] < diff[candidate]) candidate = t;
    if (diff[candidate] + 0.055 < diff[lag] && diff[candidate] < 0.12) {
      lag = candidate;
      break;
    }
  }
  let refined = lag;
  if (lag > 0 && lag < maxLag) {
    const a = diff[lag - 1],
      b = diff[lag],
      c = diff[lag + 1],
      denom = a - 2 * b + c;
    if (Math.abs(denom) > 1e-10) refined += Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / denom));
  }
  const hz = rate / refined;
  return {
    frequency: hz >= minHz && hz <= maxHz ? hz : null,
    confidence: Math.max(0, Math.min(1, 1 - diff[lag])),
    rms,
  };
}
/** Window used for normal playing: ~171 ms, just over five periods of B0. */
export const SHORT_WINDOW_SECONDS = 8192 / 48000;
/** Notes below this are re-measured on a longer window, which holds more periods. */
export const LOW_NOTE_HZ = 60;
/**
 * Detect on the newest short window; for low notes also try the whole (longer) buffer, whose
 * pitch estimate wobbles about half as much. The long result is only used when it agrees with
 * the short one, so a note change inside the long window can never drag the reading away.
 */
export function detectPitchStable(
  samples: Float32Array,
  sampleRate: number,
  options?: PitchOptions,
): PitchFrame | null {
  const shortLength = Math.round(sampleRate * SHORT_WINDOW_SECONDS);
  const recent = samples.length > shortLength ? samples.subarray(samples.length - shortLength) : samples;
  const frame = detectPitch(recent, sampleRate, options);
  if (!frame?.frequency || frame.frequency >= LOW_NOTE_HZ || recent === samples) return frame;
  const long = detectPitch(samples, sampleRate, options);
  if (
    long?.frequency &&
    long.confidence >= 0.75 &&
    Math.abs(1200 * Math.log2(long.frequency / frame.frequency)) < 40
  )
    return { frequency: long.frequency, confidence: long.confidence, rms: frame.rms };
  return frame;
}
/**
 * Median of the last frames (drops outliers), then an exponential average that follows quickly
 * when the pitch really moves (turning a peg) but averages hard while it only wobbles.
 * Works in cents so the same constants suit every string.
 */
export class PitchSmoother {
  private frames: number[] = [];
  private level: number | null = null;
  reset() {
    this.frames = [];
    this.level = null;
  }
  add(hz: number): number {
    const cents = 1200 * Math.log2(hz);
    const prev = this.frames.at(-1);
    if (prev !== undefined && Math.abs(cents - prev) > 80) this.reset();
    this.frames.push(cents);
    if (this.frames.length > 5) this.frames.shift();
    const median = [...this.frames].sort((a, b) => a - b)[Math.floor(this.frames.length / 2)];
    if (this.level === null) this.level = median;
    else {
      const gap = median - this.level;
      this.level += Math.max(0.1, Math.min(1, Math.abs(gap) / 12)) * gap;
    }
    return 2 ** (this.level / 1200);
  }
}
