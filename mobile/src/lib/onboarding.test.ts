// Regression tests for the onboarding step-3 bug ("You already belong to a garage").
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryClient, QueryObserver } from '@tanstack/query-core';

import { sessionRoute } from './onboarding.ts';

const user = (role: 'owner' | 'manager' | 'mechanic' | null) => ({ id: 'u', phone: '+919000000001', name: 'R', role, garage_id: role ? 'g' : null });
const garage = (completed: boolean, applied = false) => ({
  id: 'g', name: 'Sri Sai', phone: '', city: 'X', gstin: null, gst_registered: false, invoice_prefix: 'INV',
  ui_language: 'en', voice_language: 'en', settings: {}, onboarding: { completed, parts_template_applied: applied },
});

test('new user without a garage goes to garage creation', () => {
  assert.equal(sessionRoute(true, { user: user(null), garage: null, permissions: [] }), 'create-garage');
});

test('owner of an existing garage with pending onboarding only sees the parts step', () => {
  assert.equal(sessionRoute(true, { user: user('owner'), garage: garage(false), permissions: [] }), 'parts-setup');
});

test('completed onboarding goes straight to the dashboard', () => {
  assert.equal(sessionRoute(true, { user: user('owner'), garage: garage(true, true), permissions: [] }), 'app');
  assert.equal(sessionRoute(true, { user: user('owner'), garage: garage(true, false), permissions: [] }), 'app'); // skipped parts
});

test('mechanics and managers never see onboarding, even if the owner has not finished it', () => {
  assert.equal(sessionRoute(true, { user: user('mechanic'), garage: garage(false), permissions: [] }), 'app');
  assert.equal(sessionRoute(true, { user: user('manager'), garage: garage(false), permissions: [] }), 'app');
});

test('signed-out and loading states', () => {
  assert.equal(sessionRoute(false, undefined), 'login');
  assert.equal(sessionRoute(true, undefined), 'loading');
});

const tick = () => new Promise((r) => setTimeout(r, 10));

test('root cause: clear() + fetchQuery on the same key leaves the mounted observer stale', async () => {
  const qc = new QueryClient();
  let server: { garage: string | null } = { garage: null };
  const fn = async () => ({ ...server });
  const obs = new QueryObserver(qc, { queryKey: ['me'], queryFn: fn });
  const unsub = obs.subscribe(() => {});
  await tick();
  server = { garage: 'Sri Sai' };
  qc.clear();
  await qc.fetchQuery({ queryKey: ['me'], queryFn: fn });
  await tick();
  assert.equal(obs.getCurrentResult().data?.garage ?? null, null); // the old bug
  unsub();
});

test('fix: fetching a new generation key and re-pointing the observer shows the new garage', async () => {
  const qc = new QueryClient();
  let server: { garage: string | null } = { garage: null };
  const fn = async () => ({ ...server });
  const obs = new QueryObserver(qc, { queryKey: ['me', 0], queryFn: fn });
  const unsub = obs.subscribe(() => {});
  await tick();
  server = { garage: 'Sri Sai' };
  qc.clear();
  await qc.fetchQuery({ queryKey: ['me', 1], queryFn: fn });
  obs.setOptions({ queryKey: ['me', 1], queryFn: fn }); // what useQuery does when the generation state changes
  assert.equal(obs.getCurrentResult().data?.garage, 'Sri Sai');
  unsub();
});
