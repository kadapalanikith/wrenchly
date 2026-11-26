// Appearance preference: pure logic + a tiny store with injectable storage.
// No React or native imports, so it's unit-tested directly with node:test.

export type AppearancePreference = 'light' | 'dark' | 'system';
export type ResolvedScheme = 'light' | 'dark';

export const APPEARANCE_KEY = 'wrenchly.appearance';
export const DEFAULT_PREFERENCE: AppearancePreference = 'system';
export const APPEARANCE_OPTIONS: readonly { value: AppearancePreference; label: string; description: string }[] = [
  { value: 'light', label: 'Light', description: 'Bright screens. Best in daylight at the counter.' },
  { value: 'dark', label: 'Dark', description: 'Dark screens. Easier on the eyes at night and saves battery on many phones.' },
  { value: 'system', label: 'System default', description: "Follows your phone's light or dark setting." },
];

export function parsePreference(raw: string | null | undefined): AppearancePreference {
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : DEFAULT_PREFERENCE;
}

/** The scheme to render. `system` is the OS scheme; unknown or null falls back to light. */
export function resolveScheme(pref: AppearancePreference, system: string | null | undefined): ResolvedScheme {
  if (pref === 'light' || pref === 'dark') return pref;
  return system === 'dark' ? 'dark' : 'light';
}

/** What to pass to React Native's Appearance.setColorScheme (affects native dialogs and pickers). */
export function nativeOverride(pref: AppearancePreference): 'light' | 'dark' | 'auto' {
  return pref === 'system' ? 'auto' : pref;
}

/** Android system bar icon style for a scheme: light icons on dark backgrounds, and vice versa. */
export function systemBarStyle(scheme: ResolvedScheme): 'light' | 'dark' {
  return scheme === 'dark' ? 'light' : 'dark';
}

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export type AppearanceStore = {
  get(): AppearancePreference;
  /** Reads the saved preference (or the default). Never throws. */
  load(): Promise<AppearancePreference>;
  /** Applies immediately (listeners fire synchronously), then persists. Never throws. */
  set(pref: AppearancePreference): Promise<void>;
  subscribe(listener: (pref: AppearancePreference) => void): () => void;
};

export function createAppearanceStore(storage: KeyValueStorage): AppearanceStore {
  let current: AppearancePreference = DEFAULT_PREFERENCE;
  const listeners = new Set<(p: AppearancePreference) => void>();
  const emit = () => listeners.forEach((l) => l(current));
  return {
    get: () => current,
    async load() {
      try {
        current = parsePreference(await storage.getItem(APPEARANCE_KEY));
      } catch {
        current = DEFAULT_PREFERENCE;
      }
      emit();
      return current;
    },
    async set(pref) {
      current = parsePreference(pref);
      emit(); // theme switches now, before the write finishes
      try {
        await storage.setItem(APPEARANCE_KEY, current);
      } catch {
        // Persisting failed (e.g. storage unavailable): keep the in-memory choice for this session.
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
