import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { tunerActions, useTunerStore } from '../application/tunerStore';
import {
  maxRoot,
  MIN_NOTE,
  noteLabel,
  PRESETS,
  transposedName,
  transposeTo,
  type StringCount,
} from '../domain/tuning';
import { Dialog } from '../components/Dialog';
import { NoteLock } from '../domain/noteLock';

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
  const notation = useTunerStore((s) => s.settings.notation);
  const basesFor = (n: StringCount) => PRESETS.filter((p) => p.notes.length === n);
  const [count, setCount] = useState(initialCount),
    [baseId, setBaseId] = useState(`std${initialCount}`),
    [root, setRoot] = useState(() => basesFor(initialCount)[0].notes[0]),
    [name, setName] = useState(() => transposedName(basesFor(initialCount)[0], basesFor(initialCount)[0].notes[0], notation)),
    [nameEdited, setNameEdited] = useState(false),
    [notes, setNotes] = useState(() => basesFor(initialCount)[0].notes),
    [error, setError] = useState('');
  const bases = basesFor(count),
    base = bases.find((p) => p.id === baseId) ?? bases[0];
  // One place recomputes strings (and the suggested name) from base preset + root note.
  const apply = (next: typeof base, nextRoot: number) => {
    setBaseId(next.id);
    setRoot(nextRoot);
    setNotes(transposeTo(next.notes, nextRoot));
    if (!nameEdited) setName(transposedName(next, nextRoot, notation));
  };
  const [listening, setListening] = useState(false),
    [heard, setHeard] = useState<number | null>(null),
    [rootMessage, setRootMessage] = useState('');
  // Frames arrive ~60x/s; keep the latest closure in a ref so the listener never re-subscribes.
  const latest = useRef({ base, apply });
  latest.current = { base, apply };
  useEffect(() => {
    if (!listening) return;
    const lock = new NoteLock();
    let release: (() => void) | null = null,
      cancelled = false;
    void tunerActions
      .listen((frame) => {
        const { note, locked } = lock.update(
          frame.frequency,
          frame.confidence,
          performance.now(),
          useTunerStore.getState().settings.reference,
        );
        setHeard(note);
        if (!locked || note === null) return;
        const { base, apply } = latest.current;
        if (note < MIN_NOTE || note > maxRoot(base.notes)) {
          setRootMessage(`${noteLabel(note, notation)}은(는) 지원 범위를 벗어납니다. 다시 쳐 주세요.`);
          lock.reset();
          return;
        }
        apply(base, note);
        setRootMessage('');
        setListening(false);
      })
      .then((stop) => {
        if (cancelled) stop?.();
        else if (stop) release = stop;
        else {
          setRootMessage(useTunerStore.getState().message ?? '마이크를 켤 수 없습니다.');
          setListening(false);
        }
      });
    return () => {
      cancelled = true;
      release?.();
      setHeard(null);
    };
  }, [listening, notation]);
  const rootOptions = Array.from({ length: maxRoot(base.notes) - MIN_NOTE + 1 }, (_, i) => i + MIN_NOTE);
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
            onChange={(e) => {
              setName(e.target.value);
              setNameEdited(true);
            }}
          />
        </label>
        <label className="field">
          현 수
          <select
            value={count}
            onChange={(e) => {
              const n = Number(e.target.value) as StringCount;
              setCount(n);
              apply(basesFor(n)[0], basesFor(n)[0].notes[0]);
            }}
          >
            {[4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}현
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          기본 형태
          <select
            value={base.id}
            onChange={(e) => {
              const next = bases.find((p) => p.id === e.target.value) ?? base;
              apply(next, Math.min(root, maxRoot(next.notes)));
            }}
          >
            {bases.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.notes.map((n) => noteLabel(n, notation, false)).join(' ')})
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <label htmlFor="root-note">기준음 (가장 낮은 현)</label>
          <select
            id="root-note"
            aria-label="기준음"
            value={root}
            onChange={(e) => apply(base, Number(e.target.value))}
          >
            {rootOptions.map((n) => (
              <option key={n} value={n}>
                {noteLabel(n, notation)}
              </option>
            ))}
          </select>
          <div className="root-tools">
            <button
              type="button"
              className="secondary"
              aria-pressed={listening}
              onClick={() => {
                setRootMessage('');
                setListening((v) => !v);
              }}
            >
              {listening ? '듣는 중… (취소)' : '🎤 마이크로 잡기'}
            </button>
            <button
              type="button"
              className="secondary"
              aria-label="반음 내리기"
              disabled={root <= MIN_NOTE}
              onClick={() => apply(base, root - 1)}
            >
              −½
            </button>
            <button
              type="button"
              className="secondary"
              aria-label="반음 올리기"
              disabled={root >= maxRoot(base.notes)}
              onClick={() => apply(base, root + 1)}
            >
              +½
            </button>
          </div>
          <p className="muted root-status" role="status" aria-live="polite">
            {listening
              ? `${rootMessage ? rootMessage + ' ' : ''}가장 낮은 개방현을 쳐 주세요 · 인식: ${
                  heard === null ? '—' : noteLabel(heard, notation)
                }`
              : rootMessage}
          </p>
        </div>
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
              {Array.from({ length: 41 }, (_, x) => x + MIN_NOTE).map((n) => (
                <option key={n} value={n}>
                  {noteLabel(n, notation)}
                </option>
              ))}
            </select>
          </label>
        ))}
        <p className="muted">기준음을 고르면 나머지 현이 자동 계산됩니다. 현마다 직접 고칠 수도 있습니다.</p>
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
