import type { SettingsRepository } from '../../application/ports';

export class BrowserStorage implements SettingsRepository {
  read<T>(key: string, fallback: T): T {
    try {
      return JSON.parse(localStorage.getItem(`bassroom.${key}`) ?? 'null') ?? fallback;
    } catch {
      return fallback;
    }
  }
  write<T>(key: string, value: T) {
    try {
      localStorage.setItem(`bassroom.${key}`, JSON.stringify(value));
    } catch {
      /* Private browsing or denied storage. */
    }
  }
}
