import type { PitchFrame } from '../domain/pitch';
import type { Sensitivity } from '../domain/tuning';

export type PitchListener = (frame: PitchFrame) => void;
export interface AudioEngine {
  start(): Promise<void>;
  stop(): void;
  subscribe(listener: PitchListener): () => void;
  onEnded(listener: () => void): () => void;
  setSensitivity(value: Sensitivity): void;
  playCompletionTone(): void;
}
export interface SettingsRepository {
  read<T>(key: string, fallback: T): T;
  write<T>(key: string, value: T): void;
}
