import type { CSSProperties } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { tunerActions, useTunerStore } from '../application/tunerStore';
import {
  DEFAULT_LOOK,
  FINISHES,
  HARDWARE,
  HEADSTOCKS,
  NECKS,
  type FinishId,
  type HardwareId,
  type HeadstockId,
  type NeckId,
} from '../domain/bassLook';
import { Headstock } from '../components/Instrument';
import { Dialog } from '../components/Dialog';

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; name: string }[];
  onChange: (id: T) => void;
}) {
  return (
    <>
      <h3 className="look-label">{label}</h3>
      <div className="segmented full" role="group" aria-label={label}>
        {options.map(({ id, name }) => (
          <button
            key={id}
            className={id === value ? 'selected' : ''}
            aria-pressed={id === value}
            onClick={() => onChange(id)}
          >
            {name}
          </button>
        ))}
      </div>
    </>
  );
}
const list = <T extends string>(table: Record<T, { name: string }>) =>
  (Object.keys(table) as T[]).map((id) => ({ id, name: table[id].name }));

export function LookDialog({ onClose }: { onClose: () => void }) {
  const { look, count } = useTunerStore(
    useShallow((s) => ({ look: s.look, count: s.preset.notes.length })),
  );
  const useReferenceColors = look.headstock === 'split' && look.referenceColors;
  return (
    <Dialog title="베이스 꾸미기" onClose={onClose}>
      <div className="look-preview">
        <div className={`headstock ${look.leftHanded ? 'mirror' : ''}`}>
          <Headstock count={count} selected={-1} look={look} />
        </div>
      </div>
      <Choice<HeadstockId>
        label="헤드 모양"
        value={look.headstock}
        options={list(HEADSTOCKS)}
        onChange={(headstock) => tunerActions.setLook({ headstock })}
      />
      {look.headstock === 'split' && (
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
        <>
          <h3 className="look-label">도색 · {FINISHES[look.finish].name}</h3>
          <div className="swatches" role="group" aria-label="도색">
            {(Object.keys(FINISHES) as FinishId[]).map((id) => (
              <button
                key={id}
                className={id === look.finish ? 'selected' : ''}
                aria-label={FINISHES[id].name}
                aria-pressed={id === look.finish}
                title={FINISHES[id].name}
                style={{ '--c': FINISHES[id].swatch } as CSSProperties}
                onClick={() => tunerActions.setLook({ finish: id })}
              />
            ))}
          </div>
        </>
      )}
      <Choice<NeckId>
        label="지판"
        value={look.neck}
        options={list(NECKS)}
        onChange={(neck) => tunerActions.setLook({ neck })}
      />
      {!useReferenceColors && (
        <Choice<HardwareId>
          label="하드웨어"
          value={look.hardware}
          options={list(HARDWARE)}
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
      <button className="secondary" onClick={() => tunerActions.setLook(DEFAULT_LOOK)}>
        기본 모양으로 되돌리기
      </button>
    </Dialog>
  );
}
