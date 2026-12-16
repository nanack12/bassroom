import { detectPitch } from '../src/domain/pitch';
import { centsBetween } from '../src/domain/tuning';
import { trials, randomSource } from './signals';
import { stress } from './stress';
const report: Record<
  string,
  { total: number; within3: number; miss: number; octave: number; errors: number[] }
> = {};
const times: number[] = [];
for (const { name, hz, rate, samples } of trials()) {
  const row = (report[name] ??= { total: 0, within3: 0, miss: 0, octave: 0, errors: [] });
  const start = performance.now();
  const result = detectPitch(samples, rate);
  times.push(performance.now() - start);
  row.total++;
  if (!result?.frequency || result.confidence < 0.75) {
    row.miss++;
    continue;
  }
  const err = Math.abs(centsBetween(result.frequency, hz));
  row.errors.push(err);
  if (err <= 3) row.within3++;
  if (Math.abs(err - 1200) < 50) row.octave++;
}
function percentile(a: number[], p: number) {
  return a.sort((a, b) => a - b)[Math.floor(a.length * p)]?.toFixed(3) ?? '-';
}
console.table(
  Object.entries(report).map(([profile, { errors, ...r }]) => ({
    profile,
    ...r,
    median: percentile(errors, 0.5),
    p95: percentile(errors, 0.95),
  })),
);
console.log('processing time in ms (median, p95)', percentile(times, 0.5), percentile(times, 0.95));
const noise: Record<string, number> = { white: 0, brown: 0, hum: 0, click: 0 };
for (const key of Object.keys(noise))
  for (let seed = 0; seed < 80; seed++) {
    const random = randomSource(seed + 3001);
    let brown = 0;
    const samples = Float32Array.from({ length: 8192 }, (_, i) => {
      const r = random();
      brown = 0.985 * brown + 0.12 * r;
      return (
        0.006 *
        (key === 'brown'
          ? brown
          : key === 'hum'
          ? Math.sin((2 * Math.PI * (seed % 2 ? 60 : 50) * i) / 48000) + 0.07 * r
          : key === 'click'
          ? r * Math.exp(-i / 240)
          : r)
      );
    });
    const r = detectPitch(samples, 48000);
    if (r?.frequency && r.confidence >= 0.75) noise[key]++;
  }
console.log('false detections per 80 negative windows', noise);

console.table(stress());
