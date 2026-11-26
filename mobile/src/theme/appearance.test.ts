// Appearance preference: selection, persistence, restore-after-restart, immediate switching.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  APPEARANCE_KEY,
  APPEARANCE_OPTIONS,
  createAppearanceStore,
  nativeOverride,
  parsePreference,
  resolveScheme,
  systemBarStyle,
  type KeyValueStorage,
} from './appearance.ts';

/** In-memory stand-in for the device keystore. Survives "restarts" (new store instances). */
function fakeDisk(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: KeyValueStorage = {
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => void data.set(k, v),
  };
  return { storage, data };
}

test('Light is always light, Dark is always dark', () => {
  for (const system of ['light', 'dark', null, undefined]) {
    assert.equal(resolveScheme('light', system), 'light');
    assert.equal(resolveScheme('dark', system), 'dark');
  }
});

test('System default follows the device setting (unknown -> light)', () => {
  assert.equal(resolveScheme('system', 'dark'), 'dark');
  assert.equal(resolveScheme('system', 'light'), 'light');
  assert.equal(resolveScheme('system', null), 'light');
});

test('native override and Android bar icon style', () => {
  assert.equal(nativeOverride('system'), 'auto');
  assert.equal(nativeOverride('dark'), 'dark');
  assert.equal(nativeOverride('light'), 'light');
  assert.equal(systemBarStyle('dark'), 'light'); // light icons on dark bars
  assert.equal(systemBarStyle('light'), 'dark');
});

test('first launch defaults to System default', async () => {
  const { storage } = fakeDisk();
  const store = createAppearanceStore(storage);
  assert.equal(await store.load(), 'system');
});

test('invalid or corrupted stored value falls back to System default', async () => {
  for (const junk of ['', 'DARK', 'blue', '{"x":1}']) {
    const { storage } = fakeDisk({ [APPEARANCE_KEY]: junk });
    assert.equal(await createAppearanceStore(storage).load(), 'system');
  }
  assert.equal(parsePreference(undefined), 'system');
});

test('selection persists and is restored after an app restart', async () => {
  const disk = fakeDisk();
  const first = createAppearanceStore(disk.storage);
  await first.load();
  await first.set('dark');
  assert.equal(disk.data.get(APPEARANCE_KEY), 'dark');
  const afterRestart = createAppearanceStore(disk.storage); // new process, same disk
  assert.equal(afterRestart.get(), 'system'); // before load
  assert.equal(await afterRestart.load(), 'dark');
  await afterRestart.set('light');
  assert.equal(await createAppearanceStore(disk.storage).load(), 'light');
  await afterRestart.set('system');
  assert.equal(await createAppearanceStore(disk.storage).load(), 'system');
});

test('theme switches immediately: listeners fire before the write completes', async () => {
  let release!: () => void;
  const slowDisk: KeyValueStorage = {
    getItem: async () => null,
    setItem: () => new Promise<void>((r) => (release = r)),
  };
  const store = createAppearanceStore(slowDisk);
  const seen: string[] = [];
  store.subscribe((p) => seen.push(p));
  const pending = store.set('dark');
  assert.deepEqual(seen, ['dark']); // already applied
  assert.equal(store.get(), 'dark');
  release();
  await pending;
});

test('storage failures never crash and keep the in-session choice', async () => {
  const broken: KeyValueStorage = {
    getItem: async () => {
      throw new Error('keystore unavailable');
    },
    setItem: async () => {
      throw new Error('keystore unavailable');
    },
  };
  const store = createAppearanceStore(broken);
  assert.equal(await store.load(), 'system');
  await store.set('dark');
  assert.equal(store.get(), 'dark');
});

test('unsubscribe stops updates', async () => {
  const store = createAppearanceStore(fakeDisk().storage);
  const seen: string[] = [];
  const off = store.subscribe((p) => seen.push(p));
  await store.set('dark');
  off();
  await store.set('light');
  assert.deepEqual(seen, ['dark']);
});

test('settings offers exactly Light, Dark and System default with explanations', () => {
  assert.deepEqual(APPEARANCE_OPTIONS.map((o) => o.value), ['light', 'dark', 'system']);
  assert.ok(APPEARANCE_OPTIONS.every((o) => o.description.length > 10));
});
