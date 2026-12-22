import { useId } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { tunerActions, useTunerStore } from '../application/tunerStore';
import { FINISHES, HARDWARE, NECKS, type Look } from '../domain/bassLook';
import { frequency, noteLabel } from '../domain/tuning';
import { FinishOverlay } from './FinishOverlay';
import { SplitHeadstock } from './SplitHeadstock';

interface HeadstockProps {
  count: number;
  selected: number;
  look: Look;
}

export function Headstock(props: HeadstockProps) {
  const { count, look } = props;
  if (look.headstock === 'split' && (count === 4 || count === 5 || count === 6)) {
    return <SplitHeadstock count={count} selected={props.selected} look={look} />;
  }
  return <InlineHeadstock {...props} />;
}

function InlineHeadstock({
  count,
  selected,
  look,
}: HeadstockProps) {
  const finish = FINISHES[look.finish],
    neck = NECKS[look.neck],
    hw = HARDWARE[look.hardware];
  const uid = useId().replaceAll(':', '');
  const id = (n: string) => `${uid}-${n}`;
  const fill = (n: string) => `url(#${id(n)})`;
  const positions = Array.from({ length: count }, (_, i) => ({
    x: 137 - i * (46 / Math.max(1, count - 1)),
    y: 45 + i * (160 / Math.max(1, count - 1)),
    nut: 137 - i * (42 / Math.max(1, count - 1)),
  }));
  return (
    <svg viewBox="0 0 205 344" role="img" aria-label={`${finish.name} 베이스 헤드스톡 ${count}현`}>
      <defs>
        <linearGradient id={id('wood')} x1="0" y1="0" x2="1" y2=".1">
          {finish.stops.map(([o, c]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={id('chrome')} x1="0" y1="0" x2=".85" y2="1">
          {hw.metal.map((c, i) => (
            <stop key={i} offset={[0, 0.22, 0.47, 0.72, 1][i]} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={id('neck')} x1="0" x2="1">
          {neck.stops.map(([o, c]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
        <radialGradient id={id('post')}>
          <stop stopColor={hw.post[0]} />
          <stop offset=".6" stopColor={hw.post[1]} />
          <stop offset="1" stopColor={hw.post[2]} />
        </radialGradient>
        <pattern id={id('grain')} width="9" height="25" patternUnits="userSpaceOnUse">
          <path
            d="M1 0 Q6 9 2 25 M7 0 Q4 14 8 25"
            fill="none"
            stroke={neck.grain}
            strokeWidth=".25"
            opacity=".18"
          />
        </pattern>
      </defs>
      {positions.map(({ x, y }, i) => {
        // Follow the tapered edge of the headstock instead of placing the
        // tuning keys on a fixed vertical axis. Keep the original metal finish.
        const pegOffset = 6 + (x - 91) * 0.65;
        return (
          <g key={i}>
            <rect
              x={25 + pegOffset}
              y={y - 3}
              width={x - 21 - pegOffset}
              height="7"
              rx="3.5"
              fill={fill('chrome')}
            />
            <g transform={`translate(${pegOffset} 0)`}>
              <path
                d={`M29 ${y - 3} C22 ${y - 6} 24 ${y - 14} 15 ${y - 14} C3 ${y - 14} 2 ${
                  y - 7
                } 7 ${y} C1 ${y + 8} 5 ${y + 15} 15 ${y + 15} C24 ${y + 15} 23 ${y + 7} 29 ${y + 5} Z`}
                fill={fill('chrome')}
                stroke={hw.edge}
                strokeWidth=".8"
              />
              <path
                d={`M12 ${y - 9} Q5 ${y - 7} 11 ${y}`}
                fill="none"
                stroke="#f2f3f4"
                strokeWidth=".7"
                opacity=".65"
              />
            </g>
          </g>
        );
      })}
      <path
        d="M90 343 L90 260 Q90 246 73 235 L54 222 Q48 217 53 202 L66 143 L80 82 Q84 60 80 49 Q76 37 83 27 Q92 14 116 8 L146 4 Q174 0 177 24 Q177 40 164 54 Q155 64 157 84 L166 192 Q170 211 153 232 Q144 244 144 260 L144 343 Z"
        fill={fill('wood')}
        stroke={finish.edge}
        strokeWidth="1.2"
      />
      <path
        d="M91 257 Q92 241 73 230 L58 219 Q54 215 58 204 L86 84"
        fill="none"
        stroke="#9ea2a6"
        opacity=".24"
        strokeWidth="1.7"
      />
      <path
        d="M160 55 Q151 68 154 85 L161 193 Q164 209 149 230"
        fill="none"
        stroke="#0b0c0d"
        opacity=".7"
        strokeWidth="2.5"
      />
      <FinishOverlay
        uid={uid}
        d="M90 343 L90 260 Q90 246 73 235 L54 222 Q48 217 53 202 L66 143 L80 82 Q84 60 80 49 Q76 37 83 27 Q92 14 116 8 L146 4 Q174 0 177 24 Q177 40 164 54 Q155 64 157 84 L166 192 Q170 211 153 232 Q144 244 144 260 L144 343 Z"
        finish={finish}
      />
      <path d="M90 259H144V344H90Z" fill={fill('neck')} />
      <rect x="90" y="259" width="54" height="85" fill={fill('grain')} />
      <rect x="89" y="257" width="56" height="6" rx="1" fill={fill('chrome')} />
      <path d="M90 296H144 M90 326H144" stroke={neck.fret} strokeWidth="1.8" />
      <circle cx="117" cy="310" r="2.6" fill="#b6b8b4" opacity=".6" />
      {positions.map(({ x, y, nut }, i) => {
        const active = count - 1 - i === selected;
        return (
          <g key={i}>
            <circle cx={x} cy={y} r="11" fill="#17181b" stroke="#b1bac0" strokeWidth=".7" />
            <circle
              className={active ? 'post-active' : ''}
              cx={x}
              cy={y}
              r="9.2"
              fill={fill('post')}
              stroke="#c1c7cd"
              strokeWidth="1.2"
            />
            <circle cx={x} cy={y} r="5.2" fill={fill('chrome')} />
            <path d={`M${x - 3} ${y - 3} L${x + 3} ${y + 3}`} stroke="#444d53" strokeWidth="1.6" />
            <path
              className={`wire ${active ? 'active' : ''}`}
              d={`M${x + 5} ${y} Q${x + 6} ${y + 6} ${x + 5} ${y + 12} L${nut} 258 V344`}
              fill="none"
              stroke={finish.string}
              strokeWidth={0.7 + i * 0.25}
            />
            <path d={`M${nut + 0.7} 263V344`} stroke={neck.shadow} opacity=".8" strokeWidth=".45" />
          </g>
        );
      })}
      <rect x="99" y="225" width="42" height="6" rx="2" fill={fill('chrome')} opacity=".86" />
      <circle cx="104" cy="228" r="1.3" fill="#34383b" />
      <circle cx="136" cy="228" r="1.3" fill="#34383b" />
    </svg>
  );
}
export function Instrument() {
  const { preset, settings, selected, completed, look } = useTunerStore(
    useShallow((s) => ({
      look: s.look,
      preset: s.preset,
      settings: s.settings,
      selected: s.selected,
      completed: s.completed,
    })),
  );
  return (
    <section className="instrument" data-count={preset.notes.length} aria-label="베이스 현 선택">
      <div className={`headstock ${look.leftHanded ? 'mirror' : ''}`}>
        <Headstock count={preset.notes.length} selected={selected} look={look} />
      </div>
      <div className="strings">
        {[...preset.notes].reverse().map((m, i) => {
          const index = preset.notes.length - 1 - i;
          return (
            <button
              key={`${preset.id}-${index}`}
              aria-label={`${noteLabel(m, settings.notation)} 현 선택`}
              aria-pressed={index === selected}
              className={`string ${index === selected ? 'active' : ''} ${
                completed.includes(index) ? 'done' : ''
              }`}
              onClick={() => tunerActions.selectString(index)}
            >
              <span className="string-note">{noteLabel(m, settings.notation, false)}</span>
              <small>{frequency(m, settings.reference).toFixed(2)}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}
