/** Spectral evidence for bass fundamentals. Magnitudes are relative within a frame. */
export interface Peak {
  hz: number;
  amplitude: number;
}
export interface Spectrum {
  peaks: Peak[];
  resolution: number;
  concentration: number;
}

// Three cascaded moving averages attenuate aliases before decimation.
// At 48 kHz, 8192 samples become 1024, with the same observation time.
function decimate(samples: Float32Array, mean: number, step: number) {
  const out = new Float64Array(Math.floor(samples.length / step));
  const history = new Float64Array(3 * step);
  const sums = new Float64Array(3);
  for (let i = 0; i < out.length * step; i++) {
    let v = samples[i] - mean;
    for (let level = 0; level < 3; level++) {
      const slot = level * step + (i % step);
      sums[level] += v - history[slot];
      history[slot] = v;
      v = sums[level] / step;
    }
    if (i % step === step - 1) out[Math.floor(i / step)] = v;
  }
  return out;
}

function transform(re: Float64Array) {
  const n = re.length;
  const im = new Float64Array(n);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const v = re[i];
      re[i] = re[j];
      re[j] = v;
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    const angle = (-2 * Math.PI) / size,
      c = Math.cos(angle),
      s = Math.sin(angle);
    for (let base = 0; base < n; base += size) {
      let x = 1,
        y = 0;
      for (let i = base; i < base + size / 2; i++) {
        const j = i + size / 2;
        const a = x * re[j] - y * im[j],
          b = y * re[j] + x * im[j];
        re[j] = re[i] - a;
        im[j] = im[i] - b;
        re[i] += a;
        im[i] += b;
        const next = x * c - y * s;
        y = x * s + y * c;
        x = next;
      }
    }
  }
  for (let i = 0; i <= n / 2; i++) re[i] = Math.hypot(re[i], im[i]);
}

export function spectrum(samples: Float32Array, rate: number, mean: number): Spectrum {
  const step = Math.max(1, Math.floor(rate / 6000));
  const data = decimate(samples, mean, step);
  const resolution = rate / (step * data.length);
  const bins = new Float64Array(2 ** Math.ceil(Math.log2(data.length * 3.25)));
  for (let i = 0; i < data.length; i++) {
    bins[i] = data[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (data.length - 1)));
  }
  transform(bins);
  const binHz = rate / (step * bins.length);
  const start = Math.max(1, Math.floor(21 / binHz));
  const end = Math.min(bins.length / 2 - 1, Math.ceil(1800 / binHz));
  const floorSamples: number[] = [];
  let peak = 0,
    energy = 0;
  for (let i = start; i <= end; i++) {
    peak = Math.max(peak, bins[i]);
    energy += bins[i] * bins[i];
    if (i % 4 === 0) floorSamples.push(bins[i]);
  }
  floorSamples.sort((a, b) => a - b);
  // Reject the Hann sidelobes of a strong isolated tone and broad-band noise.
  const cutoff = Math.max(
    0.036 * peak,
    5.5 * (floorSamples[Math.floor(floorSamples.length / 2)] ?? 0),
  );
  const peaks: Peak[] = [];
  for (let i = start; i <= end; i++) {
    if (bins[i] < cutoff || bins[i] <= bins[i - 1] || bins[i] < bins[i + 1]) continue;
    const l = Math.log(bins[i - 1] + 1e-30),
      m = Math.log(bins[i] + 1e-30),
      r = Math.log(bins[i + 1] + 1e-30);
    const delta = Math.max(-0.5, Math.min(0.5, (0.5 * (l - r)) / (l - 2 * m + r)));
    peaks.push({ hz: (i + delta) * binHz, amplitude: bins[i] / peak });
  }
  peaks.sort((a, b) => b.amplitude - a.amplitude);
  const mainEnergy = peaks.slice(0, 12).reduce((v, p) => v + (p.amplitude * peak) ** 2, 0);
  return {
    peaks: peaks.slice(0, 20),
    resolution,
    concentration: Math.min(
      1,
      (((1.5 * resolution) / binHz) * mainEnergy) / Math.max(energy, 1e-30),
    ),
  };
}
