import { useTunerStore } from '../application/tunerStore';
import { frequency, midiFromFrequency, noteLabel, noteParts } from '../domain/tuning';

export function TunerGauge() {
  const { preset, settings, selected, auto, reading, mode, message } = useTunerStore();
  const midi = preset.notes[selected],
    parts = noteParts(midi, settings.notation),
    target = frequency(midi, settings.reference);
  const cent = reading?.cents ?? null,
    hz = reading?.hz ?? null,
    tuned = reading?.tuned ?? false,
    rounded = cent === null ? null : Math.round(cent);
  const status =
    message ??
    (mode === 'starting'
      ? '마이크 권한을 확인하고 있어요'
      : hz === null
      ? mode === 'live'
        ? reading?.uncertain
          ? '한 현씩 또렷하게 연주하세요'
          : '한 현을 연주하세요'
        : '마이크를 켜고 한 현을 연주하세요'
      : tuned
      ? '✓ 튜닝 완료'
      : '');
  const volume = Math.max(
    0,
    Math.min(100, (20 * Math.log10(Math.max(reading?.rms ?? 0, 1e-6)) + 92) * (100 / 74)),
  );
  const detected = hz === null ? null : midiFromFrequency(hz, settings.reference);
  return (
    <section
      className={`tuner ${
        tuned ? 'tuned' : cent !== null && Math.abs(cent) > settings.tolerance ? 'adjust' : ''
      }`}
      aria-label="피치 게이지"
    >
      <div className="reading">
        <span className="eyebrow">
          {auto ? '목표음' : '선택한 현'}
          {auto && hz !== null ? ' · 자동 감지' : ''}
        </span>
        <div className="note">
          {parts.name}
          <sub>{parts.octave}</sub>
        </div>
        <div className="frequency">
          <span>{hz === null ? '—' : hz.toFixed(2)}</span>
          <span className="unit">Hz</span>
          <span className="frequency-divider" />
          <span className="target-frequency">{target.toFixed(2)} Hz</span>
        </div>
        <div className="cents">
          {rounded === null ? '—' : `${rounded > 0 ? '+' : ''}${rounded}`} <span>cent</span>
        </div>
      </div>
      <div className="meter" aria-label={rounded === null ? '음정 대기' : `오차 ${rounded} cent`}>
        <div className="meter-grid" />
        <div className="center-zone" />
        <div className="ticks">
          {Array.from({ length: 21 }, (_, i) => (
            <i key={i} className={i === 10 ? 'major center' : i % 5 === 0 ? 'major' : ''} />
          ))}
        </div>
        <div
          className={`needle ${cent === null ? 'inactive' : ''}`}
          style={{ left: `${50 + Math.max(-50, Math.min(50, cent ?? 0)) * 0.88}%` }}
        >
          <i />
        </div>
        <div className="axis">
          <span>−50</span>
          <span>−25</span>
          <span>0</span>
          <span>+25</span>
          <span>+50</span>
        </div>
        <div className="direction">
          <span>
            <b>♭</b> 낮음
          </span>
          <span>
            <b>♯</b> 높음
          </span>
        </div>
      </div>
      <div className="status" role="status" aria-live="polite">
        {status}
      </div>
      <div className="detail">
        {detected !== null && detected !== midi
          ? `감지된 음: ${noteLabel(detected, settings.notation)}`
          : ' '}
      </div>
      <div className="input-meter">
        <div className="input-line">
          <span style={{ width: `${volume}%` }} />
        </div>
        <small>
          {mode === 'demo' ? '데모 신호' : hz !== null ? '입력 신호 감지' : '입력 신호 대기'}
        </small>
      </div>
    </section>
  );
}
