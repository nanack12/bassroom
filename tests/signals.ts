import { frequency } from '../src/domain/tuning';
export const profiles = {
  clean: { amp: 0.08, harmonics: [1, 0.5, 0.3, 0.17], noise: 0.003 },
  quiet: { amp: 0.00043, harmonics: [0.05, 0.9, 0.54, 0.33, 0.22, 0.19], noise: 0.18 },
  absent: { amp: 0.02, harmonics: [0, 1, 0.6, 0.32, 0.21], noise: 0.1 },
  octave: { amp: 0.014, harmonics: [0.014, 1, 0.088, 0.34, 0.052, 0.22], noise: 0.06 },
  room: { amp: 0.003, harmonics: [0.04, 0.7, 0.64, 0.42, 0.34, 0.22], noise: 0.65, hum: 0.52 },
  stiff: {
    amp: 0.012,
    harmonics: [0.1, 0.7, 0.38, 0.62, 0.28, 0.44, 0.35, 0.32],
    noise: 0.14,
    stiffness: 0.00024,
  },
  attack: { amp: 0.004, harmonics: [0.08, 1, 0.22, 0.64, 0.25, 0.35], noise: 0.26, attack: true },
};
export type Profile = {
  amp: number;
  harmonics: number[];
  noise: number;
  hum?: number;
  stiffness?: number;
  attack?: boolean;
};
export function randomSource(seed: number) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(1664525, x) + 1013904223) >>> 0;
    return x / 2147483648 - 1;
  };
}
export function synth(hz: number, rate: number, profile: Profile, seed: number, length = 8192) {
  const random = randomSource(seed),
    phases = profile.harmonics.map(() => Math.PI * random());
  const partials = profile.harmonics.map((amp, i) => ({
    amp,
    omega:
      2 * Math.PI * hz * (i + 1) * Math.sqrt(1 + (profile.stiffness ?? 0) * ((i + 1) ** 2 - 1)),
    decay: 0.9 + 0.35 * i,
  }));
  const humHz = seed % 2 ? 60 : 50;
  const y = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    let v = 0;
    for (let j = 0; j < partials.length; j++) {
      const p = partials[j];
      v += p.amp * Math.exp(-t * p.decay) * Math.sin(p.omega * t + phases[j]);
    }
    if (profile.attack) v = v * (1 - Math.exp(-220 * t)) + 3 * Math.exp(-85 * t) * random();
    y[i] =
      profile.amp *
      (v + profile.noise * random() + (profile.hum ?? 0) * Math.sin(2 * Math.PI * humHz * t));
  }
  return y;
}
export function* trials(seed = 913) {
  for (const [name, profile] of Object.entries(profiles))
    for (const rate of [44100, 48000])
      for (const midi of [21, 23, 26, 28, 33, 38, 43, 48])
        for (const cents of [-33, -7, 0, 14, 38]) {
          const hz = frequency(midi) * 2 ** (cents / 1200);
          yield { name, rate, hz, midi, cents, samples: synth(hz, rate, profile, seed++) };
        }
}
