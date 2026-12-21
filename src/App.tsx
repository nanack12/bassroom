import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { installLifecycleHandlers, tunerActions, useTunerStore } from './application/tunerStore';
import { noteLabel, type StringCount } from './domain/tuning';
import { ChevronIcon, MicIcon, SettingsIcon } from './components/Icons';
import { Instrument } from './components/Instrument';
import { TunerGauge } from './components/TunerGauge';
import { LookDialog } from './pages/LookDialog';
import { CustomDialog, PresetDialog } from './pages/PresetDialog';
import { SettingsDialog } from './pages/SettingsDialog';

type Screen = 'preset' | 'settings' | 'custom' | 'look' | null;
export default function App() {
  const { preset, settings, auto, mode, demoCents } = useTunerStore(
    useShallow((s) => ({
      preset: s.preset,
      settings: s.settings,
      auto: s.auto,
      mode: s.mode,
      demoCents: s.demoCents,
    })),
  );
  const [screen, setScreen] = useState<Screen>(null),
    [customCount, setCustomCount] = useState<StringCount>(4);
  useEffect(() => installLifecycleHandlers(), []);
  return (
    <>
      <main className="shell">
        <header className="topbar">
          <div className="brand">
            <span className="mark" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <h1>
              bassroom<span>.</span>
            </h1>
          </div>
          <button
            className="icon-button"
            aria-label="설정"
            title="설정"
            onClick={() => setScreen('settings')}
          >
            <SettingsIcon />
          </button>
        </header>
        <section className="controlbar">
          <button
            className="preset-trigger"
            onClick={() => setScreen('preset')}
            aria-label="튜닝 프리셋 선택"
          >
            <span>
              <strong>{preset.notes.length}현 베이스</strong>
              <small>
                {preset.name} ·{' '}
                {preset.notes.map((n) => noteLabel(n, settings.notation, false)).join(' ')}
              </small>
            </span>
            <ChevronIcon />
          </button>
          <div className="segmented" role="group" aria-label="튜닝 모드">
            <button
              className={auto ? 'selected' : ''}
              aria-pressed={auto}
              onClick={() => tunerActions.setAuto(true)}
            >
              자동
            </button>
            <button
              className={!auto ? 'selected' : ''}
              aria-pressed={!auto}
              onClick={() => tunerActions.setAuto(false)}
            >
              수동
            </button>
          </div>
        </section>
        <section className="workspace">
          <TunerGauge />
          <Instrument />
        </section>
        <footer className="bottom">
          <button
            className={`mic-button ${mode === 'live' ? 'listening' : ''}`}
            disabled={mode === 'starting'}
            onClick={() => void tunerActions.toggleMic()}
          >
            <MicIcon />
            <span>
              {mode === 'starting'
                ? '마이크 연결 중…'
                : mode === 'live'
                ? '마이크 끄기'
                : '마이크 켜기'}
            </span>
          </button>
          <button
            className={`demo-button ${mode === 'demo' ? 'active' : ''}`}
            disabled={mode === 'starting'}
            onClick={() => tunerActions.toggleDemo()}
          >
            {mode === 'demo' ? '데모 종료' : '데모'}
          </button>
        </footer>
        <p className="privacy">
          {mode === 'demo'
            ? '데모 모드 · 마이크를 사용하지 않습니다.'
            : '음성은 기기 내부에서만 처리됩니다.'}
        </p>
        {mode === 'demo' && (
          <section className="demo-panel">
            <label htmlFor="demoCents">
              데모 센트 오차{' '}
              <span>
                {demoCents > 0 ? '+' : ''}
                {demoCents}
              </span>
            </label>
            <input
              id="demoCents"
              type="range"
              min="-50"
              max="50"
              step="1"
              value={demoCents}
              onChange={(e) => tunerActions.setDemoCents(Number(e.target.value))}
            />
          </section>
        )}
      </main>
      {screen === 'preset' && (
        <PresetDialog
          onClose={() => setScreen(null)}
          onCustom={(count) => {
            setCustomCount(count);
            setScreen('custom');
          }}
        />
      )}
      {screen === 'custom' && (
        <CustomDialog
          initialCount={customCount}
          onClose={() => setScreen('preset')}
          onDone={() => setScreen(null)}
        />
      )}
      {screen === 'settings' && (
        <SettingsDialog onClose={() => setScreen(null)} onLook={() => setScreen('look')} />
      )}
      {screen === 'look' && <LookDialog onClose={() => setScreen('settings')} />}
    </>
  );
}
