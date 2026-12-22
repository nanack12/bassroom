import { useId } from 'react';
import { FINISHES, HARDWARE, NECKS, type HardwareId, type Look } from '../domain/bassLook';
import type { StringCount } from '../domain/tuning';
import { FinishOverlay } from './FinishOverlay';

interface Geometry {
  size: readonly [width: number, height: number];
  outline: string;
  neck: readonly [left: number, right: number, nutY: number];
  posts: readonly (readonly [x: number, y: number, side: -1 | 1, keyX: number, nutX: number])[];
  cover?: string;
  wood: (typeof FINISHES)[keyof typeof FINISHES];
  hardware: HardwareId;
}

const layouts = {
  4: {
    size: [145, 218],
    outline: 'M57 137C56 120 51 119 41 111L51 66Q55 47 49 11Q47 5 56 7C70 6 87 15 93 25Q96 29 92 41Q91 55 96 76L104 111Q103 117 96 118Q90 121 89 137Z',
    neck: [57, 89, 137],
    posts: [[55, 88, -1, 25, 61], [63, 49, -1, 34, 68], [80, 61, 1, 109, 76], [89, 94, 1, 117, 84]],
    wood: FINISHES.black,
    hardware: 'chrome',
  },
  5: {
    size: [325, 450],
    outline: 'M130 393C131 361 123 327 101 302Q92 293 93 286L113 214Q126 159 127 103L126 51Q123 28 132 22Q172 14 210 41Q227 50 225 60L226 167Q229 222 255 298Q261 308 250 320Q225 344 225 393Z',
    neck: [130, 225, 393],
    posts: [[128, 276, -1, 43, 140], [148, 186, -1, 65, 158], [157, 99, -1, 75, 177], [199, 155, 1, 282, 194], [212, 248, 1, 294, 216]],
    cover: 'M151 391Q155 314 176 290Q198 318 207 391Z',
    wood: { ...FINISHES.black, name: '마호가니 브라운', stops: [[0, '#371c12'], [0.5, '#8b492b'], [1, '#431f14']], edge: '#9b694b' },
    hardware: 'black',
  },
  6: {
    size: [368, 500],
    outline: 'M120 369C119 342 105 322 87 300C78 290 76 283 80 270C94 232 103 198 106 157C110 110 109 62 104 13Q102 4 107 3C131 3 152 12 171 20Q178 23 185 20Q191 18 198 20C213 24 233 5 253 4Q257 3 255 12C250 61 247 109 250 155C252 193 261 234 275 274Q282 289 273 299C250 325 244 345 238 369Z',
    neck: [120, 238, 369],
    posts: [[122, 262, -1, 69, 130], [138, 177, -1, 86, 149], [154, 93, -1, 101, 169], [213, 95, 1, 266, 190], [225, 179, 1, 278, 212], [237, 264, 1, 290, 231]],
    cover: 'M130 365Q142 303 167 276Q182 264 198 278Q223 313 231 365Z',
    wood: { ...FINISHES.black, name: '허니 새틴', stops: [[0, '#471f15'], [0.3, '#6b3421'], [0.56, '#54251a'], [1, '#763721']], edge: '#a15c3b' },
    hardware: 'gold',
  },
} satisfies Record<StringCount, Geometry>;

const KEY = 'M0-3C-7-3-14-8-18-14C-23-20-30-22-31-16C-33-12-30-6-31 0C-32 7-34 13-31 16C-28 20-23 19-18 14C-12 8-7 3 0 4Z';
const METAL_OFFSETS = [0, 0.22, 0.47, 0.72, 1];

export function SplitHeadstock({ count, selected, look }: { count: StringCount; selected: number; look: Look }) {
  const layout: Geometry = layouts[count];
  const { size: [width, height], neck: [left, right, nutY], posts, outline, cover } = layout;
  const finish = look.referenceColors ? layout.wood : FINISHES[look.finish];
  const hardware = HARDWARE[look.referenceColors ? layout.hardware : look.hardware];
  const neck = NECKS[look.neck];
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const fill = (name: string) => `url(#${id(name)})`;
  const unit = (right - left) / 65;
  const scale = Math.min(205 / width, 344 / height);
  const position = `translate(${(205 - width * scale) / 2} ${(344 - height * scale) / 2}) scale(${scale})`;

  return (
    <svg viewBox="0 0 205 344" role="img" aria-label={`${finish.name} 양쪽형 베이스 헤드스톡 ${count}현`}>
      <defs>
        <linearGradient id={id('face')} x2="100%" y2="12%">
          {finish.stops.map(([offset, color]) => <stop key={offset} offset={offset} stopColor={color} />)}
        </linearGradient>
        <linearGradient id={id('neck')}>
          {neck.stops.map(([offset, color]) => <stop key={offset} offset={offset} stopColor={color} />)}
        </linearGradient>
        <linearGradient id={id('metal')} x2="15%" y2="100%">
          {hardware.metal.map((color, index) => <stop key={color} offset={METAL_OFFSETS[index]} stopColor={color} />)}
        </linearGradient>
        <radialGradient id={id('post')}>
          <stop stopColor={hardware.post[0]} />
          <stop offset=".67" stopColor={hardware.post[1]} />
          <stop offset="1" stopColor={hardware.post[2]} />
        </radialGradient>
        <pattern id={id('grain')} width="19" height="90" patternUnits="userSpaceOnUse">
          <path d="M2 0Q10 21 4 48T2 90M13 0Q8 25 15 53T13 90M18 0Q16 32 19 53T18 90"
            fill="none" stroke={finish.edge} strokeWidth=".65" opacity=".24" />
        </pattern>
      </defs>
      <g transform={position}>
        {posts.map(([x, y, side, keyX], index) => {
          const keyY = y + side * 2 * unit;
          const keyScale = count === 4 ? 0.65 : count === 5 ? 0.9 : unit;
          return (
            <g key={index}>
              <path d={`M${x} ${y}L${keyX} ${keyY}`} stroke={fill('metal')} strokeWidth={6 * unit} />
              <path d={KEY} transform={`translate(${keyX} ${keyY}) scale(${-side * keyScale} ${keyScale})`}
                fill={fill('metal')} stroke={hardware.edge} strokeWidth=".6" />
            </g>
          );
        })}
        <path d={outline} fill={fill('face')} stroke={finish.edge} strokeWidth={unit} />
        <path d={outline} fill={fill('grain')} />
        <FinishOverlay uid={uid} d={outline} finish={finish} />
        <path d={`M${left} ${nutY}H${right}L${right + unit} ${height}H${left - unit}Z`} fill={fill('neck')} />
        {[0.44, 0.84].map((fraction) => (
          <path key={fraction} d={`M${left} ${nutY + (height - nutY) * fraction}H${right}`}
            stroke={neck.fret} strokeWidth={unit} opacity=".8" />
        ))}
        {cover && <path d={cover} fill="#222123" stroke="#111" strokeWidth={unit} />}
        <path d={`M${left} ${nutY}H${right}`} stroke="#181819" strokeWidth={4 * unit} />
        {posts.map(([x, y, side, , nutX], index) => {
          const contact = x - side * 4.5 * unit;
          const active = index === selected;
          return (
            <g key={index}>
              <circle className={active ? 'post-active' : undefined} cx={x} cy={y} r={9.4 * unit}
                fill={fill('metal')} stroke={hardware.edge} strokeWidth={0.65 * unit} vectorEffect="non-scaling-stroke" />
              <circle cx={x} cy={y - unit} r={5.6 * unit} fill={fill('post')} stroke={hardware.edge} strokeWidth={0.6 * unit} />
              <path d={`M${x - 2.5 * unit} ${y - 3 * unit}l${5 * unit} ${3 * unit}`} stroke={hardware.post[1]} strokeWidth={unit} />
              <path className={`wire${active ? ' active' : ''}`} fill="none" stroke={finish.string}
                strokeWidth={(1.85 - index * 0.18) * unit}
                d={`M${x} ${y - 5 * unit}Q${contact} ${y - 6 * unit} ${contact} ${y}L${nutX} ${nutY}V${height}`} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
