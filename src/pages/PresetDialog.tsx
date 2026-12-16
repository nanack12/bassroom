import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { tunerActions, useTunerStore } from '../application/tunerStore';
import { noteLabel, PRESETS, type StringCount } from '../domain/tuning';
import { Dialog } from '../components/Dialog';

export function PresetDialog({
  onClose,
  onCustom,
}: {
  onClose: () => void;
  onCustom: (count: StringCount) => void;
}) {
  const { preset, presets, settings } = useTunerStore(
    useShallow((s) => ({ preset: s.preset, presets: s.presets, settings: s.settings })),
  );
  const [count, setCount] = useState<StringCount>(preset.notes.length as StringCount);
  return (
    <Dialog
      title="튜닝 프리셋"
      onClose={onClose}
      action={
        <button
          className="icon-button plus"
          aria-label="커스텀 튜닝 추가"
          onClick={() => onCustom(count)}
        >
          +
        </button>
      }
    >
      <div className="segmented full" role="group" aria-label="현 개수">
        {([4, 5, 6] as const).map((n) => (
          <button
            key={n}
            className={n === count ? 'selected' : ''}
            aria-pressed={n === count}
            onClick={() => setCount(n)}
          >
            {n}현
          </button>
        ))}
      </div>
      <div className="preset-list">
        {presets
          .filter((p) => p.notes.length === count)
          .map((p) => (
            <div key={p.id} className="preset-item">
              <button
                className={`preset-row ${p.id === preset.id ? 'active' : ''}`}
                onClick={() => {
                  tunerActions.selectPreset(p);
                  onClose();
                }}
              >
                <strong>{p.name}</strong>
                <span className="note-chips">
                  {p.notes.map((n, i) => (
                    <span className="chip" key={i}>
                      {noteLabel(n, settings.notation)}
                    </span>
                  ))}
                </span>
                <span className="check">{p.id === preset.id ? '✓' : '›'}</span>
              </button>
              {p.custom && (
                <button
                  className="delete-preset"
                  aria-label={`${p.name} 삭제`}
                  onClick={() => tunerActions.removePreset(p.id)}
                >
                  삭제
                </button>
              )}
            </div>
          ))}
      </div>
      <button className="secondary" onClick={() => onCustom(count)}>
        + 커스텀 튜닝 추가
      </button>
    </Dialog>
  );
}

export function CustomDialog({
  initialCount,
  onClose,
  onDone,
}: {
  initialCount: StringCount;
  onClose: () => void;
  onDone: () => void;
}) {
  const notation = useTunerStore((s) => s.settings.notation),
    defaults = (count: StringCount) => [
      ...(PRESETS.find((p) => p.id === `std${count}`) ?? PRESETS[0]).notes,
    ];
  const [name, setName] = useState(''),
    [count, setCount] = useState(initialCount),
    [notes, setNotes] = useState(() => defaults(initialCount)),
    [error, setError] = useState('');
  return (
    <Dialog title="커스텀 튜닝" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          try {
            tunerActions.createPreset(name, notes);
            onDone();
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        <label className="field">
          이름
          <input
            type="text"
            maxLength={30}
            required
            placeholder="나의 튜닝"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          현 수
          <select
            value={count}
            onChange={(e) => {
              const next = Number(e.target.value) as StringCount;
              setCount(next);
              setNotes(defaults(next));
            }}
          >
            {[4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}현
              </option>
            ))}
          </select>
        </label>
        {notes.map((note, i) => (
          <label className="custom-note" key={i}>
            {count - i}번 현
            <select
              className="note-select"
              value={note}
              onChange={(e) =>
                setNotes((prev) => prev.map((n, j) => (j === i ? Number(e.target.value) : n)))
              }
            >
              {Array.from({ length: 41 }, (_, x) => x + 20).map((n) => (
                <option key={n} value={n}>
                  {noteLabel(n, notation)}
                </option>
              ))}
            </select>
          </label>
        ))}
        <p className="muted">낮은 현부터 높은 현 순서로 지정하세요.</p>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <button className="primary" type="submit">
          저장 및 선택
        </button>
      </form>
    </Dialog>
  );
}
