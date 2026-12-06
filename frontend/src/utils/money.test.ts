import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatMoney,
  isValidPositiveMoney,
  toDecimalString,
} from './money.ts';

test('formatMoney formats decimal strings without floating-point drift', () => {
  assert.equal(formatMoney('5000.00'), 'KES 5,000.00');
  assert.equal(formatMoney('150000.5', 'KES'), 'KES 150,000.50');
  assert.equal(formatMoney('0', 'USD'), 'USD 0.00');
  assert.equal(formatMoney(null), 'KES 0.00');
  assert.equal(formatMoney('-2500.75'), '-KES 2,500.75');
});

test('toDecimalString normalizes valid inputs to two decimals', () => {
  assert.equal(toDecimalString('2000'), '2000.00');
  assert.equal(toDecimalString('2,500.5'), '2500.50');
  assert.equal(toDecimalString('10000.00'), '10000.00');
});

test('isValidPositiveMoney rejects zero, negative, or malformed money', () => {
  assert.equal(isValidPositiveMoney('2000.00'), true);
  assert.equal(isValidPositiveMoney('0.01'), true);
  assert.equal(isValidPositiveMoney('0'), false);
  assert.equal(isValidPositiveMoney('0.00'), false);
  assert.equal(isValidPositiveMoney('-100'), false);
  assert.equal(isValidPositiveMoney('abc'), false);
});
