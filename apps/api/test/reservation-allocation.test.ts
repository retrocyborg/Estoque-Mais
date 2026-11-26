import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ReservationValidationError,
  validateReservationAllocations,
  type ReservablePosition,
} from '../src/domain/reservation-allocation.js';
import type { StockQuantity } from '../src/domain/stock-availability.js';

const quantity = (amount: string): StockQuantity => ({ amount, unit: 'UN' });

const position = (
  positionId: string,
  physical: string,
  reserved = '0',
  blocked = '0',
): ReservablePosition => ({
  positionId,
  physical: quantity(physical),
  activeReserved: quantity(reserved),
  blocked: quantity(blocked),
});

test('validates a complete reservation split across eligible positions', () => {
  const allocations = validateReservationAllocations({
    requested: quantity('4'),
    positions: [position('p1', '5', '2'), position('p2', '3')],
    allocations: [
      { positionId: 'p1', quantity: quantity('2') },
      { positionId: 'p2', quantity: quantity('2') },
    ],
  });

  assert.deepEqual(allocations.map(({ positionId, quantity: amount }) => [positionId, amount.amount]), [
    ['p1', '2'],
    ['p2', '2'],
  ]);
});

test('validates decimal allocations using exact arithmetic', () => {
  const allocations = validateReservationAllocations({
    requested: quantity('0.3'),
    positions: [position('p1', '0.2'), position('p2', '0.2')],
    allocations: [
      { positionId: 'p1', quantity: quantity('0.1') },
      { positionId: 'p2', quantity: quantity('0.2') },
    ],
  });

  assert.equal(allocations.length, 2);
});

test('rejects partial or excess allocation totals', () => {
  for (const amount of ['3', '5']) {
    assert.throws(
      () => validateReservationAllocations({
        requested: quantity('4'),
        positions: [position('p1', '10')],
        allocations: [{ positionId: 'p1', quantity: quantity(amount) }],
      }),
      (error: unknown) => error instanceof ReservationValidationError
        && error.code === 'RESERVATION_ALLOCATION_MISMATCH',
    );
  }
});

test('rejects allocation above the position availability after reservations and blocks', () => {
  assert.throws(
    () => validateReservationAllocations({
      requested: quantity('4'),
      positions: [position('p1', '10', '4', '3')],
      allocations: [{ positionId: 'p1', quantity: quantity('4') }],
    }),
    (error: unknown) => error instanceof ReservationValidationError
      && error.code === 'INSUFFICIENT_AVAILABLE_STOCK',
  );
});

test('rejects empty or non-positive allocation lists', () => {
  assert.throws(
    () => validateReservationAllocations({
      requested: quantity('1'),
      positions: [position('p1', '10')],
      allocations: [],
    }),
    (error: unknown) => error instanceof ReservationValidationError
      && error.code === 'INVALID_RESERVATION',
  );
  assert.throws(
    () => validateReservationAllocations({
      requested: quantity('1'),
      positions: [position('p1', '10')],
      allocations: [{ positionId: 'p1', quantity: quantity('0') }],
    }),
    (error: unknown) => error instanceof ReservationValidationError
      && error.code === 'INVALID_RESERVATION',
  );
});

test('rejects allocations that reference a position outside the eligible set', () => {
  assert.throws(
    () => validateReservationAllocations({
      requested: quantity('1'),
      positions: [position('p1', '10')],
      allocations: [{ positionId: 'p2', quantity: quantity('1') }],
    }),
    (error: unknown) => error instanceof ReservationValidationError
      && error.code === 'POSITION_NOT_ELIGIBLE',
  );
});
