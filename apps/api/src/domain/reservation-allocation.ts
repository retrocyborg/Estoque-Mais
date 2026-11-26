import {
  calculateStockAvailability,
  compareStockQuantities,
  isPositiveStockQuantity,
  sumStockQuantities,
  type StockAvailabilityInput,
  type StockQuantity,
} from './stock-availability.js';

export type ReservablePosition = StockAvailabilityInput & {
  positionId: string;
};

export type ReservationAllocation = {
  positionId: string;
  quantity: StockQuantity;
};

export type ValidateReservationInput = {
  requested: StockQuantity;
  positions: readonly ReservablePosition[];
  allocations: readonly ReservationAllocation[];
};

export type ReservationValidationErrorCode =
  | 'INVALID_RESERVATION'
  | 'RESERVATION_ALLOCATION_MISMATCH'
  | 'POSITION_NOT_ELIGIBLE'
  | 'INSUFFICIENT_AVAILABLE_STOCK';

export class ReservationValidationError extends Error {
  constructor(readonly code: ReservationValidationErrorCode, message: string) {
    super(message);
    this.name = 'ReservationValidationError';
  }
}

export function validateReservationAllocations(
  input: ValidateReservationInput,
): ReservationAllocation[] {
  if (!isPositiveStockQuantity(input.requested)) {
    throw new ReservationValidationError('INVALID_RESERVATION', 'A quantidade solicitada deve ser positiva.');
  }
  if (input.allocations.length === 0) {
    throw new ReservationValidationError('INVALID_RESERVATION', 'Informe ao menos uma alocação.');
  }

  const positionById = new Map<string, ReservablePosition>();
  for (const position of input.positions) {
    if (!position.positionId || positionById.has(position.positionId)) {
      throw new ReservationValidationError('POSITION_NOT_ELIGIBLE', 'A lista de posições elegíveis é inválida.');
    }
    positionById.set(position.positionId, position);
  }

  const allocationsByPosition = new Map<string, StockQuantity[]>();
  for (const allocation of input.allocations) {
    if (!allocation.positionId || !isPositiveStockQuantity(allocation.quantity)) {
      throw new ReservationValidationError('INVALID_RESERVATION', 'Cada alocação deve ter posição e quantidade positiva.');
    }
    if (!positionById.has(allocation.positionId)) {
      throw new ReservationValidationError('POSITION_NOT_ELIGIBLE', 'A alocação referencia uma posição não elegível.');
    }

    const quantities = allocationsByPosition.get(allocation.positionId) ?? [];
    quantities.push(allocation.quantity);
    allocationsByPosition.set(allocation.positionId, quantities);
  }

  const totalAllocated = sumStockQuantities(input.allocations.map((allocation) => allocation.quantity));
  if (compareStockQuantities(totalAllocated, input.requested) !== 0) {
    throw new ReservationValidationError(
      'RESERVATION_ALLOCATION_MISMATCH',
      'A soma das alocações precisa ser igual à quantidade solicitada.',
    );
  }

  for (const [positionId, quantities] of allocationsByPosition) {
    const position = positionById.get(positionId);
    if (!position) {
      throw new ReservationValidationError('POSITION_NOT_ELIGIBLE', 'A posição alocada não está disponível.');
    }

    const availability = calculateStockAvailability(position);

    const allocated = sumStockQuantities(quantities);
    if (compareStockQuantities(allocated, availability.available) > 0) {
      throw new ReservationValidationError(
        'INSUFFICIENT_AVAILABLE_STOCK',
        'A alocação supera o saldo disponível da posição.',
      );
    }
  }

  return input.allocations.map((allocation) => ({
    positionId: allocation.positionId,
    quantity: { ...allocation.quantity },
  }));
}
