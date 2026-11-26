import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateStockAvailability,
  StockAvailabilityError,
  type StockAvailabilityInput,
} from '../src/domain/stock-availability.js';

const input = (
  physical: string,
  activeReserved: string,
  blocked: string,
): StockAvailabilityInput => ({
  physical: { amount: physical, unit: 'UN' },
  activeReserved: { amount: activeReserved, unit: 'UN' },
  blocked: { amount: blocked, unit: 'UN' },
});

test('availability subtracts active reservations and blocks from physical stock', () => {
  const result = calculateStockAvailability(input('12', '3', '1'));

  assert.deepEqual(result.available, { amount: '8', unit: 'UN' });
});

test('availability uses exact decimal arithmetic without binary rounding', () => {
  const result = calculateStockAvailability(input('0.3', '0.1', '0.1'));

  assert.deepEqual(result.available, { amount: '0.1', unit: 'UN' });
});

test('availability normalizes redundant decimal zeroes', () => {
  const result = calculateStockAvailability(input('010.500', '2.250', '1.250'));

  assert.deepEqual(result.available, { amount: '7', unit: 'UN' });
  assert.deepEqual(result.physical, { amount: '10.5', unit: 'UN' });
});

test('availability rejects quantities expressed in different units', () => {
  const values = input('10', '1', '1');
  values.blocked.unit = 'KG';

  assert.throws(
    () => calculateStockAvailability(values),
    (error: unknown) => error instanceof StockAvailabilityError
      && error.code === 'UNIT_MISMATCH',
  );
});

test('availability rejects negative, exponent, and malformed quantity values', () => {
  for (const amount of ['-1', '1e3', '.5', '2.', ' 2']) {
    assert.throws(
      () => calculateStockAvailability(input(amount, '0', '0')),
      (error: unknown) => error instanceof StockAvailabilityError
        && error.code === 'INVALID_QUANTITY',
    );
  }
});

test('availability rejects blank or padded unit codes', () => {
  const values = input('10', '1', '1');
  values.physical.unit = ' UN ';

  assert.throws(
    () => calculateStockAvailability(values),
    (error: unknown) => error instanceof StockAvailabilityError
      && error.code === 'INVALID_UNIT',
  );
});

test('availability fails closed when reservations and blocks exceed physical stock', () => {
  assert.throws(
    () => calculateStockAvailability(input('5', '3', '2.01')),
    (error: unknown) => error instanceof StockAvailabilityError
      && error.code === 'STOCK_INTEGRITY_VIOLATION',
  );
});
