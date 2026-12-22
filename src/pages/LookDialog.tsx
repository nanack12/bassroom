import type { CSSProperties } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { tunerActions, useTunerStore } from '../application/tunerStore';
import {
  DEFAULT_LOOK,
  FINISHES,
  HARDWARE,
  HEAD_ICONS,
  HEADSTOCKS,
  NECKS,
  type FinishId,
  type HardwareId,
  type HeadstockId,
  type NeckId,
} from '../domain/bassLook';
import { Headstock } from '../components/Instrument';
import { Dialog } from '../components/Dialog';

const gradient = (stops: readonly string[], angle = 135) =>
  `linear-gradient(${angle}deg, ${stops.join(', ')})`;

/** A segmented choice; an optional dot shows the material at a glance. */
function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; name: string; dot?: string }[];
  onChange: (id: T) => void;
}) {
  return (
    <section className="look-group">
      <h3 className="look-label">{label}</h3>
      <div className="segmented full" role="group" aria-label={label}>
        {options.map(({ id, name, dot }) => (
          <button
            key={id}
            className={id === value ? 'selected' : ''}
            aria-pressed={id === value}
            onClick={() => onChange(id)}
          >
            {dot && <i className="dot" style={{ background: dot }} aria-hidden="true" />}
            {name}
          </button>
        ))}
      </div>
    </section>
  );
}

export function LookDialog({ onClose }: { onClose: () => void }) {
  const { look, count } = useTunerStore(
    useShallow((s) => ({ look: s.look, count: s.preset.notes.length })),
  );
  const split = look.headstock === 'split';
  const useReferenceColors = split && look.referenceColors;
  const summary = [
    HEADSTOCKS[look.headstock].name,
    useReferenceColors ? '시안 색상' : FINISHES[look.finish].name,
    NECKS[look.neck].name,
    ...(useReferenceColors ? [] : [HARDWARE[look.hardware].name]),
    look.leftHanded ? '왼손' : '오른손',
  ].join(' · ');
  return (
    <Dialog title="베이스 꾸미기" onClose={onClose}>
      <div className="look-stage">
        <div className={`headstock ${look.leftHanded ? 'mirror' : ''}`}>
          <Headstock count={count} selected={-1} look={look} />
        </div>
        <p className="look-caption" aria-live="polite">
          {summary}
        </p>
      </div>
      <section className="look-group">
        <h3 className="look-label">헤드 모양</h3>
        <div className="shapes" role="group" aria-label="헤드 모양">
          {(Object.keys(HEADSTOCKS) as HeadstockId[]).map((id) => (
            <button
              key={id}
              className={id === look.headstock ? 'selected' : ''}
              aria-pressed={id === look.headstock}
              onClick={() => tunerActions.setLook({ headstock: id })}
            >
              <svg viewBox={HEAD_ICONS[id].box} aria-hidden="true">
                <path d={HEAD_ICONS[id].d} />
              </svg>
              <span>{HEADSTOCKS[id].name}</span>
            </button>
          ))}
        </div>
      </section>
      {split && (
        <Choice<'reference' | 'custom'>
          label="도색 및 하드웨어"
          value={useReferenceColors ? 'reference' : 'custom'}
          options={[
            { id: 'reference', name: '시안 색상' },
            { id: 'custom', name: '직접 선택' },
          ]}
          onChange={(choice) => tunerActions.setLook({ referenceColors: choice === 'reference' })}
        />
      )}
      {!useReferenceColors && (
        <section className="look-group">
          <h3 className="look-label">도색</h3>
          <div className="finishes" role="group" aria-label="도색">
            {(Object.keys(FINISHES) as FinishId[]).map((id) => (
              <button
                key={id}
                className={id === look.finish ? 'selected' : ''}
                aria-label={FINISHES[id].name}
                aria-pressed={id === look.finish}
                onClick={() => tunerActions.setLook({ finish: id })}
              >
                <i style={{ '--c': FINISHES[id].swatch } as CSSProperties} aria-hidden="true" />
                <span>{FINISHES[id].name}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <Choice<NeckId>
        label="지판"
        value={look.neck}
        options={(Object.keys(NECKS) as NeckId[]).map((id) => ({
          id,
          name: NECKS[id].name,
          dot: gradient(NECKS[id].stops.map(([, c]) => c)),
        }))}
        onChange={(neck) => tunerActions.setLook({ neck })}
      />
      {!useReferenceColors && (
        <Choice<HardwareId>
          label="하드웨어"
          value={look.hardware}
          options={(Object.keys(HARDWARE) as HardwareId[]).map((id) => ({
            id,
            name: HARDWARE[id].name,
            dot: gradient(HARDWARE[id].metal),
          }))}
          onChange={(hardware) => tunerActions.setLook({ hardware })}
        />
      )}
      <Choice<'right' | 'left'>
        label="방향"
        value={look.leftHanded ? 'left' : 'right'}
        options={[
          { id: 'right', name: '오른손' },
          { id: 'left', name: '왼손' },
        ]}
        onChange={(side) => tunerActions.setLook({ leftHanded: side === 'left' })}
      />
      <button className="ghost-button" onClick={() => tunerActions.setLook(DEFAULT_LOOK)}>
        기본 모양으로 되돌리기
      </button>
    </Dialog>
  );
}
