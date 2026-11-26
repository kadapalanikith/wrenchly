// Run: npm test (Node's built-in runner, native TypeScript stripping)
import assert from "node:assert/strict";
import { test } from "node:test";

import { normalizeIndianMobile, validateEarlyAccess } from "./early-access.ts";
import { applyThemePreference, parseThemePreference, THEME_INIT_SCRIPT } from "./theme.ts";

const valid = { name: "Ravi Kumar", garage: "Sri Sai Bike Works", phone: "98765 43210", city: "Vijayawada" };

test("Indian mobile numbers normalise to +91 and reject invalid ones", () => {
  assert.equal(normalizeIndianMobile("98765 43210"), "+919876543210");
  assert.equal(normalizeIndianMobile("+91-98765-43210"), "+919876543210");
  assert.equal(normalizeIndianMobile("09876543210"), "+919876543210");
  for (const bad of ["12345", "5876543210", "98765432101", "", "abcdefghij"]) assert.equal(normalizeIndianMobile(bad), null, bad);
});

test("valid submission produces a clean lead", () => {
  const r = validateEarlyAccess({ ...valid, bays: "3", name: "  Ravi   Kumar " });
  assert.ok(r.ok);
  assert.deepEqual(r.ok && r.lead, { name: "Ravi Kumar", garage: "Sri Sai Bike Works", phone: "+919876543210", city: "Vijayawada", bays: 3 });
  assert.equal(r.ok && r.spam, false);
});

test("required fields and helpful messages", () => {
  const r = validateEarlyAccess({});
  assert.ok(!r.ok);
  if (!r.ok) {
    assert.deepEqual(Object.keys(r.errors).sort(), ["city", "garage", "name", "phone"]);
    assert.match(r.errors.phone!, /10-digit/);
  }
});

test("bays is optional but must be 1-100 when given", () => {
  assert.ok(validateEarlyAccess({ ...valid, bays: "" }).ok);
  for (const b of ["0", "101", "2.5", "two"]) {
    const r = validateEarlyAccess({ ...valid, bays: b });
    assert.ok(!r.ok && r.errors.bays, b);
  }
});

test("honeypot marks bot submissions as spam", () => {
  const r = validateEarlyAccess({ ...valid, website: "http://spam.example" });
  assert.ok(r.ok && r.spam);
});

test("theme preference parsing and application", () => {
  assert.equal(parseThemePreference("dark"), "dark");
  assert.equal(parseThemePreference("light"), "light");
  assert.equal(parseThemePreference("blue"), "system");
  assert.equal(parseThemePreference(null), "system");
  const attrs = new Map<string, string>();
  const root = { setAttribute: (n: string, v: string) => void attrs.set(n, v), removeAttribute: (n: string) => void attrs.delete(n) };
  applyThemePreference("dark", root);
  assert.equal(attrs.get("data-theme"), "dark");
  applyThemePreference("system", root);
  assert.equal(attrs.has("data-theme"), false);
});

test("inline theme script is self-contained and guarded", () => {
  assert.match(THEME_INIT_SCRIPT, /^\(function\(\)\{try\{/);
  assert.ok(THEME_INIT_SCRIPT.includes('"wrenchly-theme"'));
});
