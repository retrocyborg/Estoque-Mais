export type StockQuantity = {
  amount: string;
  unit: string;
};

export type StockAvailabilityInput = {
  physical: StockQuantity;
  activeReserved: StockQuantity;
  blocked: StockQuantity;
};

export type StockAvailability = {
  physical: StockQuantity;
  activeReserved: StockQuantity;
  blocked: StockQuantity;
  available: StockQuantity;
};

export type StockAvailabilityErrorCode =
  | 'INVALID_QUANTITY'
  | 'INVALID_UNIT'
  | 'UNIT_MISMATCH'
  | 'STOCK_INTEGRITY_VIOLATION';

export class StockAvailabilityError extends Error {
  constructor(readonly code: StockAvailabilityErrorCode, message: string) {
    super(message);
    this.name = 'StockAvailabilityError';
  }
}

type Decimal = { coefficient: bigint; scale: number };

function parseQuantity(quantity: StockQuantity, field: string): Decimal {
  if (!quantity.unit.trim() || quantity.unit !== quantity.unit.trim()) {
    throw new StockAvailabilityError('INVALID_UNIT', `Unidade inválida em ${field}.`);
  }

  const match = /^(\d+)(?:\.(\d+))?$/.exec(quantity.amount);
  if (!match) {
    throw new StockAvailabilityError(
      'INVALID_QUANTITY',
      `Quantidade inválida em ${field}; use decimal não negativo sem expoente.`,
    );
  }

  const integer = match[1];
  const fraction = match[2] ?? '';
  return {
    coefficient: BigInt(`${integer}${fraction}`),
    scale: fraction.length,
  };
}

function atScale(value: Decimal, scale: number): bigint {
  return value.coefficient * (10n ** BigInt(scale - value.scale));
}

function formatDecimal(coefficient: bigint, scale: number): string {
  if (scale === 0) return coefficient.toString();

  const digits = coefficient.toString().padStart(scale + 1, '0');
  const integer = digits.slice(0, -scale);
  const fraction = digits.slice(-scale).replace(/0+$/, '');
  return fraction ? `${integer}.${fraction}` : integer;
}

export function sumStockQuantities(quantities: readonly StockQuantity[]): StockQuantity {
  if (quantities.length === 0) {
    throw new StockAvailabilityError('INVALID_QUANTITY', 'Informe ao menos uma quantidade.');
  }

  const parsed = quantities.map((quantity, index) => parseQuantity(quantity, `quantities[${index}]`));
  const first = quantities[0];
  if (!first) {
    throw new StockAvailabilityError('INVALID_QUANTITY', 'Informe ao menos uma quantidade.');
  }
  const unit = first.unit;
  if (quantities.some((quantity) => quantity.unit !== unit)) {
    throw new StockAvailabilityError('UNIT_MISMATCH', 'As quantidades precisam usar a mesma unidade.');
  }

  const scale = parsed.reduce((maximum, value) => Math.max(maximum, value.scale), 0);
  const total = parsed.reduce((sum, value) => sum + atScale(value, scale), 0n);
  return { amount: formatDecimal(total, scale), unit };
}

export function compareStockQuantities(left: StockQuantity, right: StockQuantity): number {
  const leftValue = parseQuantity(left, 'left');
  const rightValue = parseQuantity(right, 'right');
  if (left.unit !== right.unit) {
    throw new StockAvailabilityError('UNIT_MISMATCH', 'As quantidades precisam usar a mesma unidade.');
  }

  const scale = Math.max(leftValue.scale, rightValue.scale);
  const leftScaled = atScale(leftValue, scale);
  const rightScaled = atScale(rightValue, scale);
  return leftScaled < rightScaled ? -1 : leftScaled > rightScaled ? 1 : 0;
}

export function isPositiveStockQuantity(quantity: StockQuantity): boolean {
  return parseQuantity(quantity, 'quantity').coefficient > 0n;
}

export function calculateStockAvailability(
  input: StockAvailabilityInput,
): StockAvailability {
  const unit = input.physical.unit;
  const physical = parseQuantity(input.physical, 'physical');
  const activeReserved = parseQuantity(input.activeReserved, 'activeReserved');
  const blocked = parseQuantity(input.blocked, 'blocked');

  for (const [field, quantity] of [
    ['activeReserved', input.activeReserved],
    ['blocked', input.blocked],
  ] as const) {
    if (quantity.unit !== unit) {
      throw new StockAvailabilityError(
        'UNIT_MISMATCH',
        `A unidade de ${field} precisa corresponder à unidade do estoque físico.`,
      );
    }
  }

  const scale = Math.max(physical.scale, activeReserved.scale, blocked.scale);
  const physicalValue = atScale(physical, scale);
  const reservedValue = atScale(activeReserved, scale);
  const blockedValue = atScale(blocked, scale);
  const availableValue = physicalValue - reservedValue - blockedValue;

  if (availableValue < 0n) {
    throw new StockAvailabilityError(
      'STOCK_INTEGRITY_VIOLATION',
      'Reservas ativas e bloqueios não podem superar o estoque físico.',
    );
  }

  return {
    physical: { amount: formatDecimal(physicalValue, scale), unit },
    activeReserved: { amount: formatDecimal(reservedValue, scale), unit },
    blocked: { amount: formatDecimal(blockedValue, scale), unit },
    available: { amount: formatDecimal(availableValue, scale), unit },
  };
}
