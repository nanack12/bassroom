// Streaming jitter benchmark: simulates the live pipeline (a sliding window every 50 ms,
// then PitchSmoother) on sustained low notes and reports how much the displayed cents move.
// Synthetic signals, not a calibrated microphone. Run: npx vite-node tests/jitter.ts
import { detectPitch, detectPitchStable, PitchSmoother } from '../src/domain/pitch';
import { centsBetween, frequency } from '../src/domain/tuning';
import { profiles, synth, type Profile } from './signals';

const RATE = 48000,
  HOP = 2400, // 50 ms, like the AudioWorklet
  SHORT = 8192,
  LONG = 16384,
  SECONDS = 1.5; // the note rings out quickly in the synthetic model; noise then dominates
const sd = (a: number[]) => {
  const m = a.reduce((x, y) => x + y, 0) / a.length;
  return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length);
};
// Compares the old pipeline (short window) with the new one (long window for low notes).
for (const long of [false, true]) {
  const rows: Record<string, unknown>[] = [];
  // Profiles that stay pitched while the note sustains. The others are weak-signal stress cases
  // whose fundamental decays below the noise within a second, so they say nothing about jitter.
  const sustained = ['clean', 'absent', 'stiff'];
  for (const [name, profile] of Object.entries(profiles) as [string, Profile][]) {
    if (!sustained.includes(name)) continue;
    for (const midi of [23, 28, 33, 38]) {
      const sds: number[] = [],
        rawSds: number[] = [],
        steps: number[] = [],
        biases: number[] = [];
      for (const detune of [-20, 0, 15]) {
        for (let seed = 1; seed <= 6; seed++) {
          const hz = frequency(midi) * 2 ** (detune / 1200);
          // Sustained note: a single long synthesis, then slide a window over it.
          const signal = synth(hz, RATE, profile, seed * 17 + midi, Math.round(RATE * SECONDS) + LONG);
          const smoother = new PitchSmoother();
          const raw: number[] = [],
            smooth: number[] = [];
          for (let end = LONG; end <= signal.length; end += HOP) {
            const t = (end - LONG) / RATE;
            const win = (n: number) => signal.subarray(end - n, end);
            const r = long ? detectPitchStable(win(LONG), RATE) : detectPitch(win(SHORT), RATE);
            if (!r?.frequency || r.confidence < 0.75) continue;
            const cents = centsBetween(r.frequency, hz);
            const out = smoother.add(r.frequency);
            if (t >= 0.5) {
              raw.push(cents);
              smooth.push(centsBetween(out, hz));
            }
          }
          if (smooth.length < 10) continue;
          sds.push(sd(smooth));
          rawSds.push(sd(raw));
          biases.push(Math.abs(smooth.reduce((x, y) => x + y, 0) / smooth.length));
          for (let i = 1; i < smooth.length; i++) steps.push(Math.abs(smooth[i] - smooth[i - 1]));
        }
      }
      if (!sds.length) {
        rows.push({ profile: name, midi, note: 'no data' });
        continue;
      }
      const mean = (a: number[]) => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
      steps.sort((a, b) => a - b);
      rows.push({
        profile: name,
        midi,
        runs: sds.length,
        rawSd: mean(rawSds),
        sd: mean(sds),
        step95: +steps[Math.floor(steps.length * 0.95)].toFixed(2),
        bias: mean(biases),
      });
    }
  }
  console.log(long ? 'NEW: detectPitchStable (long window for <60 Hz)' : 'OLD: short window only');
  console.table(rows);

}
