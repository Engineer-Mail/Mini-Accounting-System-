import { Decimal } from 'decimal.js';
import { DomainError, ErrorCode } from '../errors/domain.error.js';

const MONEY_SCALE = 2;
const ROUND_HALF_UP = Decimal.ROUND_HALF_UP;

/**
 * Pure domain value object for YER monetary amounts.
 * Enforces 2 decimal places with half-up rounding and never uses JS binary floats.
 */
export class Money {
  private readonly value: Decimal;

  private constructor(value: Decimal) {
    if (!value.isFinite()) {
      throw new DomainError(
        ErrorCode.INVALID_AMOUNT,
        'المبلغ المالي غير صالح',
        422,
      );
    }
    this.value = value.toDecimalPlaces(MONEY_SCALE, ROUND_HALF_UP);
  }

  static of(input: string | number | Decimal): Money {
    try {
      const decimal = input instanceof Decimal ? input : new Decimal(input);
      return new Money(decimal);
    } catch {
      throw new DomainError(
        ErrorCode.INVALID_AMOUNT,
        'صيغة المبلغ المالي غير صالحة',
        422,
      );
    }
  }

  static zero(): Money {
    return new Money(new Decimal(0));
  }

  add(other: Money): Money {
    return new Money(this.value.plus(other.value));
  }

  subtract(other: Money): Money {
    return new Money(this.value.minus(other.value));
  }

  multiplyBy(factor: string | number | Decimal): Money {
    try {
      const multiplier = factor instanceof Decimal ? factor : new Decimal(factor);
      return new Money(this.value.times(multiplier));
    } catch {
      throw new DomainError(
        ErrorCode.INVALID_AMOUNT,
        'قيمة الضرب غير صالحة',
        422,
      );
    }
  }

  percentageOf(percent: string | number | Decimal): Money {
    try {
      const pct = percent instanceof Decimal ? percent : new Decimal(percent);
      return new Money(this.value.times(pct).dividedBy(100));
    } catch {
      throw new DomainError(
        ErrorCode.INVALID_AMOUNT,
        'نسبة مئوية غير صالحة',
        422,
      );
    }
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

  gt(other: Money): boolean {
    return this.value.gt(other.value);
  }

  gte(other: Money): boolean {
    return this.value.gte(other.value);
  }

  lt(other: Money): boolean {
    return this.value.lt(other.value);
  }

  equals(other: Money): boolean {
    return this.value.eq(other.value);
  }

  toDecimal(): Decimal {
    return this.value;
  }

  /** Serializes to fixed 2-decimal string per ADR-002 (e.g. "150.00"). */
  toString(): string {
    return this.value.toFixed(MONEY_SCALE);
  }

  toJSON(): string {
    return this.toString();
  }
}
