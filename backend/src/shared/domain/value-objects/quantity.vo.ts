import { Decimal } from 'decimal.js';
import { DomainError, ErrorCode } from '../errors/domain.error.js';

const QUANTITY_SCALE = 3;

/**
 * Pure domain value object for product quantities (up to 3 decimal places).
 */
export class Quantity {
  private readonly value: Decimal;

  private constructor(value: Decimal) {
    if (!value.isFinite()) {
      throw new DomainError(
        ErrorCode.INVALID_QUANTITY,
        'الكمية غير صالحة',
        422,
      );
    }
    this.value = value.toDecimalPlaces(QUANTITY_SCALE, Decimal.ROUND_HALF_UP);
  }

  static of(input: string | number | Decimal): Quantity {
    try {
      const decimal = input instanceof Decimal ? input : new Decimal(input);
      return new Quantity(decimal);
    } catch {
      throw new DomainError(
        ErrorCode.INVALID_QUANTITY,
        'صيغة الكمية غير صالحة',
        422,
      );
    }
  }

  static zero(): Quantity {
    return new Quantity(new Decimal(0));
  }

  add(other: Quantity): Quantity {
    return new Quantity(this.value.plus(other.value));
  }

  subtract(other: Quantity): Quantity {
    return new Quantity(this.value.minus(other.value));
  }

  isZero(): boolean {
    return this.value.isZero();
  }

  isPositive(): boolean {
    return this.value.gt(0);
  }

  isNegative(): boolean {
    return this.value.lt(0);
  }

  lt(other: Quantity): boolean {
    return this.value.lt(other.value);
  }

  lte(other: Quantity): boolean {
    return this.value.lte(other.value);
  }

  toDecimal(): Decimal {
    return this.value;
  }

  toString(): string {
    return this.value.toFixed(QUANTITY_SCALE);
  }

  toJSON(): string {
    return this.toString();
  }
}
