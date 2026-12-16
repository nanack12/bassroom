import type { Peak, Spectrum } from './spectrum';

interface Match extends Peak {
  order: number;
}
interface Fit {
  hz: number;
  score: number;
  count: number;
  strength: number;
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const nearMains = (hz: number, radius: number) =>
  Math.min(Math.abs(hz - 50), Math.abs(hz - 60)) < radius;

// Fit partialFrequency / order against order² - 1. The intercept estimates
// the first partial. Constrain stretch so ambiguous peaks cannot pull a note flat.
function refine(matches: Match[], resolution: number, peaks: Peak[]) {
  let reliable = matches;
  if (matches.length >= 4) {
    const isolated = matches.filter(
      (p) =>
        !nearMains(p.hz, resolution * 1.2) &&
        !peaks.some((q) => q.hz !== p.hz && Math.abs(q.hz - p.hz) < resolution * 2.3),
    );
    if (isolated.length >= 3) reliable = isolated;
  }
  let sw = 0,
    sx = 0,
    sy = 0,
    sxx = 0,
    sxy = 0;
  for (const p of reliable) {
    const w = p.amplitude ** 1.5 * p.order,
      x = p.order * p.order - 1,
      y = p.hz / p.order;
    sw += w;
    sx += w * x;
    sy += w * y;
    sxx += w * x * x;
    sxy += w * x * y;
  }
  const den = sw * sxx - sx * sx;
  const slope =
    reliable.length >= 3 && den > 1e-9
      ? Math.min((0.00029 * sy) / sw, Math.max(0, (sw * sxy - sx * sy) / den))
      : 0;
  return (sy - slope * sx) / sw;
}

export function harmonicFit(
  { peaks, resolution, concentration }: Spectrum,
  minHz: number,
  maxHz: number,
): Fit | null {
  if (peaks.length < 2 || concentration < 0.55) return null;
  let best: Fit | null = null;
  const total = peaks.reduce((sum, p) => sum + p.amplitude ** 2, 0);
  const awayFromHum = peaks.filter((p) => !nearMains(p.hz, 1.25 * resolution));
  const independentPower = awayFromHum.reduce((sum, p) => sum + p.amplitude ** 2, 0);
  // Infer candidates from several strong partials, without snapping to equal temperament.
  for (const seed of peaks.slice(0, 6)) {
    for (let divisor = 1; divisor <= 10; divisor++) {
      const f = seed.hz / divisor;
      if (f < minHz * 0.98 || f > maxHz * 1.02) continue;
      const matches: Match[] = [];
      let common = 0,
        score = 0,
        power = 0;
      for (const peak of peaks) {
        const order = Math.round(peak.hz / f);
        if (order < 1 || order > 12 || matches.some((p) => p.order === order)) continue;
        const distance = Math.abs(peak.hz - order * f);
        const limit = Math.min(
          f * 0.16,
          resolution * 0.32 + peak.hz * 0.0002 * (order ** 2 + divisor ** 2),
        );
        if (distance > limit) continue;
        matches.push({ ...peak, order });
        common = gcd(order, common);
        power += peak.amplitude ** 2;
        score +=
          Math.sqrt(peak.amplitude) *
          (1 - 0.09 * Math.log2(order)) *
          (1 - 0.2 * (distance / limit) ** 2);
      }
      // A set of exclusively even partials cannot establish a lower octave.
      if (matches.length < 2 || common !== 1) continue;
      const independent = matches.filter((p) => !nearMains(p.hz, 1.25 * resolution));
      const independentSupport = independent.reduce((sum, p) => sum + p.amplitude ** 2, 0);
      const strongPattern =
        independent.length >= 3 &&
        independentSupport >= 0.84 * independentPower &&
        independentSupport > 0.24 * total &&
        concentration > 0.75;
      if (!strongPattern && power * concentration < 0.6 * total) continue;
      // An unrelated mains peak must not be the sole reason to halve a pitch.
      const otherOrders = matches.filter((p) => !nearMains(p.hz, 0.35));
      if (otherOrders.length >= 2 && otherOrders.reduce((g, p) => gcd(g, p.order), 0) > 1) continue;
      if (matches.length === 2) {
        const orders = matches.map((p) => p.order).sort((a, b) => a - b);
        if (orders[0] > 2 || orders[1] > 5 || matches[1].amplitude < 0.07) continue;
        if (matches.some((p) => nearMains(p.hz, 0.35)) && orders[0] !== 1) continue;
      }
      const hz = refine(strongPattern ? independent : matches, resolution, peaks);
      if (!Number.isFinite(hz) || hz < minHz || hz > maxHz) continue;
      if (!best || score > best.score)
        best = {
          hz,
          score,
          count: matches.length,
          strength: strongPattern ? independentSupport / independentPower : power / total,
        };
    }
  }
  return best;
}
