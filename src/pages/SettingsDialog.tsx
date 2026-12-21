import { useState } from 'react';
import { PALETTES, tunerActions, useTunerStore, type Palette, type ThemePreference } from '../application/tunerStore';
import type { Settings } from '../domain/tuning';
import { Dialog } from '../components/Dialog';

export function SettingsDialog({
  onClose,
  onLook,
}: {
  onClose: () => void;
  onLook: () => void;
}) {
  const settings = useTunerStore((s) => s.settings),
    theme = useTunerStore((s) => s.theme),
    palette = useTunerStore((s) => s.palette),
    [reference, setReference] = useState(String(settings.reference));
  const commit = () => {
    const value = Number(reference);
    tunerActions.updateSettings({
      reference: reference.trim() && Number.isFinite(value) ? value : settings.reference,
    });
    setReference(String(useTunerStore.getState().settings.reference));
  };
  const toggles: { key: 'vibration' | 'sound' | 'wake'; name: string; hint?: string }[] = [
    { key: 'vibration', name: '튜닝 완료 진동', hint: '지원하는 기기에서만 동작' },
    { key: 'sound', name: '튜닝 완료음' },
    { key: 'wake', name: '화면 켜짐 유지', hint: '지원하는 브라우저에서만 동작' },
  ];
  return (
    <Dialog title="설정" onClose={onClose}>
      <button className="setting setting-link" onClick={onLook}>
        <span>
          <strong>베이스 꾸미기</strong>
          <small>헤드 모양, 도색, 지판, 하드웨어, 방향</small>
        </span>
        <span aria-hidden="true">›</span>
      </button>
      <label className="setting">
        <strong>화면 테마</strong>
        <select value={theme} onChange={(e) => tunerActions.setTheme(e.target.value as ThemePreference)}>
          <option value="system">시스템 설정</option>
          <option value="dark">어둡게</option>
          <option value="light">밝게</option>
        </select>
      </label>
      <label className="setting">
        <strong>강조색</strong>
        <select value={palette} onChange={(e) => tunerActions.setPalette(e.target.value as Palette)}>
          {Object.entries(PALETTES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label className="setting">
        <span>
          <strong>기준음 A4</strong>
          <small>모든 목표 주파수의 기준</small>
        </span>
        <span className="input-unit">
          <input
            type="number"
            min="415"
            max="466"
            step="1"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commit();
                e.currentTarget.blur();
              }
            }}
          />{' '}
          Hz
        </span>
      </label>
      <label className="setting">
        <span>
          <strong>튜닝 허용 오차</strong>
          <small>튜닝 완료 판정 범위</small>
        </span>
        <select
          value={settings.tolerance}
          onChange={(e) =>
            tunerActions.updateSettings({
              tolerance: Number(e.target.value) as Settings['tolerance'],
            })
          }
        >
          <option value={2}>±2 cent</option>
          <option value={3}>±3 cent</option>
          <option value={5}>±5 cent</option>
        </select>
      </label>
      <label className="setting">
        <span>
          <strong>마이크 감도</strong>
          <small>작은 입력 및 주변 소음 필터링</small>
        </span>
        <select
          value={settings.sensitivity}
          onChange={(e) =>
            tunerActions.updateSettings({ sensitivity: e.target.value as Settings['sensitivity'] })
          }
        >
          <option value="normal">자동</option>
          <option value="high">높음</option>
          <option value="low">낮음</option>
        </select>
      </label>
      <label className="setting">
        <span>
          <strong>음계 표기</strong>
        </span>
        <select
          value={settings.notation}
          onChange={(e) =>
            tunerActions.updateSettings({ notation: e.target.value as Settings['notation'] })
          }
        >
          <option value="sharp">♯ 샵</option>
          <option value="flat">♭ 플랫</option>
        </select>
      </label>
      {toggles.map(({ key, name, hint }) => (
        <label className="setting" key={key}>
          <span>
            <strong>{name}</strong>
            {hint && <small>{hint}</small>}
          </span>
          <input
            type="checkbox"
            className="switch"
            checked={settings[key]}
            onChange={(e) => tunerActions.updateSettings({ [key]: e.target.checked })}
          />
        </label>
      ))}
      <button
        className="secondary"
        onClick={() => {
          tunerActions.resetSettings();
          setReference('440');
        }}
      >
        기본값으로 초기화
      </button>
      {location.protocol === 'http:' || location.protocol === 'https:' ? (
        <p className="muted">
          웹 앱 설치: Chrome의 설치 메뉴 또는 iPhone Safari의 공유 메뉴에서 홈 화면에 추가할 수
          있습니다.
        </p>
      ) : null}
      <p className="muted">
        <a className="privacy-link" href="./privacy.html">
          개인정보 처리방침
        </a>
      </p>
    </Dialog>
  );
}
