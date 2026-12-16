import { randomSource } from './signals';
import { frequency, centsBetween } from '../src/domain/tuning';
import { detectPitch } from '../src/domain/pitch';

// Separate from fixed profiles. Random pluck position, string stiffness, signal
// level and low-frequency attenuation. This is not a calibrated microphone.
export function* stressCases(seed = 7302001) {
  const r = randomSource(seed);
  const unit = () => (r() + 1) / 2;
  for (const midi of [23, 28, 33, 38, 43, 48])
    for (let i = 0; i < 100; i++) {
      const rate = [44100, 48000, 96000][i % 3];
      const hz = frequency(midi) * 2 ** ((r() * 48) / 1200);
      const position = 0.08 + 0.35 * unit(),
        corner = 60 + 120 * unit(),
        stiffness = 0.00032 * unit();
      const level = 10 ** (-3.45 + 1.8 * unit()),
        hiss = 0.025 + 0.33 * unit();
      const hum = (i % 2 ? 50 : 60) + 0.12 * r(),
        humLevel = unit() ** 2 * 0.45;
      const partials = Array.from({ length: 12 }, (_, index) => {
        const h = index + 1,
          f = hz * h * Math.sqrt(1 + stiffness * (h * h - 1));
        return {
          omega: 2 * Math.PI * f,
          phase: Math.PI * r(),
          amp:
            (Math.sin(Math.PI * h * position) * (0.55 + unit())) /
            (h ** 0.8 * Math.sqrt(1 + (corner / f) ** 4)),
          decay: 1 + unit() * h * 0.7,
        };
      });
      const samples = new Float32Array(Math.round((rate * 8192) / 48000));
      for (let j = 0; j < samples.length; j++) {
        const t = j / rate;
        let s = 0;
        for (const p of partials)
          s += p.amp * Math.exp(-t * p.decay) * Math.sin(p.omega * t + p.phase);
        samples[j] =
          level *
          (s +
            humLevel * Math.sin(2 * Math.PI * hum * t) +
            hiss * r() +
            0.6 * Math.exp(-130 * t) * r());
      }
      yield { midi, hz, samples, rate };
    }
}
export function stress(detector: typeof detectPitch = detectPitch) {
  const rows: Record<
    number,
    { total: number; within3: number; miss: number; octave: number; other: number }
  > = {};
  for (const { midi, hz, samples, rate } of stressCases()) {
    const row = (rows[midi] ??= { total: 0, within3: 0, miss: 0, octave: 0, other: 0 });
    const result = detector(samples, rate);
    row.total++;
    if (!result?.frequency || result.confidence < 0.75) {
      row.miss++;
      continue;
    }
    const err = Math.abs(centsBetween(result.frequency, hz));
    if (err <= 3) row.within3++;
    else if (Math.abs(err - 1200) < 50) row.octave++;
    else row.other++;
  }
  return rows;
}
