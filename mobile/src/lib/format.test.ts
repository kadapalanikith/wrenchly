// Run: npm test  (Node's built-in test runner with native TypeScript type-stripping)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatReg, nextAction, normalizeReg, parseRupees, phoneError, regLooksValid, rupees, whatsappUrl } from './format.ts';

test('rupees uses Indian grouping and hides zero paise', () => {
  assert.equal(rupees(12345600), '₹1,23,456');
  assert.equal(rupees(100000000), '₹10,00,000');
  assert.equal(rupees(49950), '₹499.50');
  assert.equal(rupees(0), '₹0');
  assert.equal(rupees(null), '—');
});

test('parseRupees converts typed rupees to paise and rejects junk', () => {
  assert.equal(parseRupees('450'), 45000);
  assert.equal(parseRupees('1,200.5'), 120050);
  assert.equal(parseRupees('₹ 99'), 9900);
  assert.equal(parseRupees(''), null);
  assert.equal(parseRupees('abc'), null);
  assert.equal(parseRupees('-5'), null);
  assert.equal(parseRupees('1.234'), null);
});

test('registration numbers normalise, validate and format', () => {
  assert.equal(normalizeReg('ap 39-ab 1234'), 'AP39AB1234');
  assert.ok(regLooksValid('AP39AB1234'));
  assert.ok(regLooksValid('22BH1234AB'));
  assert.ok(!regLooksValid('1234'));
  assert.equal(formatReg('AP39AB1234'), 'AP 39 AB 1234');
  assert.equal(formatReg('ap39a'), 'AP 39 A');
  assert.equal(formatReg('22BH6517A'), '22 BH 6517 A');
});

test('phone validation', () => {
  assert.equal(phoneError('98765 43210'), null);
  assert.equal(phoneError('+91 98765 43210'), null);
  assert.ok(phoneError('12345'));
  assert.ok(phoneError('5876543210'));
});

test('status actions follow the allowed transitions', () => {
  assert.deepEqual(nextAction('open'), { to: 'in_progress', label: 'Start work' });
  assert.deepEqual(nextAction('in_progress'), { to: 'ready', label: 'Mark ready' });
  assert.equal(nextAction('delivered'), null);
});

test('whatsapp link encodes text and number', () => {
  assert.equal(whatsappUrl('+919876543210', 'Bill ₹1,200 & more'), 'https://wa.me/919876543210?text=Bill%20%E2%82%B91%2C200%20%26%20more');
});
