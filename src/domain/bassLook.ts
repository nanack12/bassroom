/** Appearance of the bass drawn in the tuner. */
type Stops = readonly (readonly [number, string])[];
export const FINISHES = {
  black: {
    name: '블랙',
    gloss: 0.2,
    depth: 0.3,
    swatch: '#2a2c30',
    stops: [[0, '#242629'], [0.42, '#3e4146'], [1, '#1b1d20']] as Stops,
    edge: '#5c6166',
    string: '#c8cdd0',
  },
  sunburst: {
    name: '선버스트',
    gloss: 0.3,
    depth: 0.28,
    swatch: '#e8a23a',
    stops: [[0, '#1d0a05'], [0.12, '#7a2410'], [0.3, '#c5501c'], [0.5, '#f2b24c'], [0.7, '#c5501c'], [0.88, '#7a2410'], [1, '#1d0a05']] as Stops,
    edge: '#3a1b0e',
    string: '#d6d2c8',
  },
  maple: {
    name: '내추럴 메이플',
    gloss: 0.3,
    depth: 0.14,
    swatch: '#e6c98c',
    stops: [[0, '#d1b072'], [0.45, '#f1dca8'], [1, '#d6b97c']] as Stops,
    edge: '#a8854a',
    string: '#7a7468',
  },
  white: {
    name: '빈티지 화이트',
    gloss: 0.34,
    depth: 0.12,
    swatch: '#efe9d8',
    stops: [[0, '#d9d2bd'], [0.5, '#fbf8ee'], [1, '#e4ddc8']] as Stops,
    edge: '#b8b09a',
    string: '#7a7468',
  },
  red: {
    name: '체리 레드',
    gloss: 0.26,
    depth: 0.34,
    swatch: '#a3232b',
    stops: [[0, '#3e0a0e'], [0.45, '#a3232b'], [1, '#450b10']] as Stops,
    edge: '#2b0709',
    string: '#d9cfcf',
  },
  blue: {
    name: '오션 블루',
    gloss: 0.26,
    depth: 0.34,
    swatch: '#2377a8',
    stops: [[0, '#0a2236'], [0.45, '#2377a8'], [1, '#0b2a42']] as Stops,
    edge: '#07192a',
    string: '#d2dbe2',
  },
};
export const NECKS = {
  rosewood: {
    name: '로즈우드',
    stops: [[0, '#393131'], [0.5, '#57504b'], [1, '#2c2625']] as Stops,
    fret: '#b4b5b4',
    grain: '#b8bcc0',
    shadow: '#585c61',
  },
  maple: {
    name: '메이플',
    stops: [[0, '#d8bd82'], [0.5, '#efdba6'], [1, '#cfb274']] as Stops,
    fret: '#8d7a52',
    grain: '#8a6d3a',
    shadow: '#9a8458',
  },
  ebony: {
    name: '에보니',
    stops: [[0, '#141414'], [0.5, '#262626'], [1, '#0d0d0d']] as Stops,
    fret: '#c9c9c4',
    grain: '#b8bcc0',
    shadow: '#585c61',
  },
};
export const HARDWARE = {
  chrome: {
    name: '크롬',
    metal: ['#e4e8e9', '#9ca4aa', '#e1e3e4', '#646c73', '#b8bfc4'],
    post: ['#999fa4', '#3b4248', '#a8afb4'],
    edge: '#b6bfc4',
  },
  gold: {
    name: '골드',
    metal: ['#f3dd9a', '#b8913a', '#f0d58a', '#7e5f1f', '#d8b45c'],
    post: ['#c9a85a', '#5a431a', '#d9bb6c'],
    edge: '#d4b15a',
  },
  black: {
    name: '블랙',
    metal: ['#6c7076', '#34373c', '#63676d', '#26282b', '#4d5056'],
    post: ['#5e6268', '#25272a', '#6a6e74'],
    edge: '#868b92',
  },
};
/** Outline silhouettes for the head shape picker. */
export const HEAD_ICONS = {
  inline: {
    box: '40 0 145 344',
    d: 'M90 343 L90 260 Q90 246 73 235 L54 222 Q48 217 53 202 L66 143 L80 82 Q84 60 80 49 Q76 37 83 27 Q92 14 116 8 L146 4 Q174 0 177 24 Q177 40 164 54 Q155 64 157 84 L166 192 Q170 211 153 232 Q144 244 144 260 L144 343 Z',
  },
  split: {
    box: '30 0 80 146',
    d: 'M57 137C56 120 51 119 41 111L51 66Q55 47 49 11Q47 5 56 7C70 6 87 15 93 25Q96 29 92 41Q91 55 96 76L104 111Q103 117 96 118Q90 121 89 137Z',
  },
};
export type FinishId = keyof typeof FINISHES;
export type NeckId = keyof typeof NECKS;
export type HardwareId = keyof typeof HARDWARE;
export const HEADSTOCKS = {
  inline: { name: '일렬형' },
  split: { name: '양쪽형' },
};
export type HeadstockId = keyof typeof HEADSTOCKS;
export interface Look {
  headstock: HeadstockId;
  referenceColors: boolean;
  finish: FinishId;
  neck: NeckId;
  hardware: HardwareId;
  leftHanded: boolean;
}
export const DEFAULT_LOOK: Look = {
  headstock: 'inline',
  referenceColors: true,
  finish: 'black',
  neck: 'rosewood',
  hardware: 'chrome',
  leftHanded: false,
};
const pick = <T extends string>(table: Record<T, unknown>, value: unknown, fallback: T): T =>
  typeof value === 'string' && Object.hasOwn(table, value) ? (value as T) : fallback;
/** Stored data may be old, hand-edited or from another version: never trust it. */
export function validateLook(input: unknown): Look {
  const v = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  return {
    headstock: pick(HEADSTOCKS, v.headstock, DEFAULT_LOOK.headstock),
    referenceColors: typeof v.referenceColors === 'boolean' ? v.referenceColors : DEFAULT_LOOK.referenceColors,
    finish: pick(FINISHES, v.finish, DEFAULT_LOOK.finish),
    neck: pick(NECKS, v.neck, DEFAULT_LOOK.neck),
    hardware: pick(HARDWARE, v.hardware, DEFAULT_LOOK.hardware),
    leftHanded: v.leftHanded === true,
  };
}
