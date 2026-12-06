import { BadRequestException } from '@nestjs/common';

export interface DecimalLike {
  toString(): string;
}

/**
 * Formats a Decimal, number, or numeric string into a fixed 2-decimal string (e.g. "5000.00").
 */
export function toMoneyString(
  value: DecimalLike | number | string | null | undefined,
): string {
  if (value === null || value === undefined) {
    return '0.00';
  }
  const num = typeof value === 'number' ? value : Number(value.toString());
  if (!Number.isFinite(num)) {
    return '0.00';
  }
  return (Math.round(num * 100) / 100).toFixed(2);
}

/**
 * Parses a monetary input (decimal string or number) and ensures it is strictly > 0.
 */
export function parsePositiveMoney(
  value: string | number,
  fieldName = 'amount',
): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new BadRequestException(`${fieldName} must be greater than zero`);
  }
  return Math.round(num * 100) / 100;
}

/**
 * Parses a non-negative monetary input (decimal string or number) >= 0.
 */
export function parseNonNegativeMoney(
  value: string | number,
  fieldName = 'amount',
): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new BadRequestException(`${fieldName} must be zero or greater`);
  }
  return Math.round(num * 100) / 100;
}

/** Rounds a floating-point number to 2 decimal places. */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
