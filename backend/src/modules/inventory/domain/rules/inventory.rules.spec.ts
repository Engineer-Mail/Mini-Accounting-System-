import { describe, expect, it } from 'vitest';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import {
  assertAdjustmentCancellable,
  assertAdjustmentEditable,
  assertAdjustmentPostable,
  computeShortfall,
  computeStockValue,
  isLowStock,
  validateAdjustmentLines,
  validateAdjustmentReason,
  type ProductUnitConstraint,
} from './inventory.rules.js';

describe('inventory.rules', () => {
  it('flags low stock when quantity equals or is below reorder level (AL-020)', () => {
    expect(isLowStock('5.000', '5.000')).toBe(true);
    expect(isLowStock('4.999', '5.000')).toBe(true);
    expect(isLowStock('0.000', '5.000')).toBe(true);
    expect(isLowStock('5.001', '5.000')).toBe(false);
  });

  it('computes non-negative shortfall', () => {
    expect(computeShortfall('2.500', '5.000')).toBe('2.500');
    expect(computeShortfall('10.000', '5.000')).toBe('0.000');
  });

  it('computes management stock valuation using decimal half-up rounding', () => {
    expect(computeStockValue('2.500', '150.25')).toBe('375.63');
    expect(computeStockValue('0.000', '150.00')).toBe('0.00');
  });

  it('rejects blank adjustment reason (AL-014)', () => {
    expect(() => validateAdjustmentReason('   ')).toThrowError(DomainError);
    try {
      validateAdjustmentReason('');
    } catch (err) {
      expect((err as DomainError).code).toBe(
        ErrorCode.ADJUSTMENT_REASON_REQUIRED,
      );
    }
    expect(validateAdjustmentReason('  فرق الجرد الشهري  ')).toBe(
      'فرق الجرد الشهري',
    );
  });

  it('rejects zero/negative quantity and decimal quantity for integer-only units', () => {
    const products = new Map<string, ProductUnitConstraint>([
      [
        'p1',
        {
          productId: 'p1',
          productName: 'كرتون ماء',
          allowDecimals: false,
          isActive: true,
        },
      ],
      [
        'p2',
        {
          productId: 'p2',
          productName: 'سكر',
          allowDecimals: true,
          isActive: true,
        },
      ],
    ]);

    expect(() =>
      validateAdjustmentLines(
        [{ productId: 'p1', direction: 'DECREASE', quantity: '0' }],
        products,
      ),
    ).toThrowError(DomainError);

    expect(() =>
      validateAdjustmentLines(
        [{ productId: 'p1', direction: 'INCREASE', quantity: '1.5' }],
        products,
      ),
    ).toThrowError(DomainError);

    expect(() =>
      validateAdjustmentLines(
        [{ productId: 'p2', direction: 'INCREASE', quantity: '1.250', unitCost: '500.00' }],
        products,
      ),
    ).not.toThrow();
  });

  it('enforces adjustment lifecycle state transitions', () => {
    expect(() => assertAdjustmentEditable('DRAFT')).not.toThrow();
    expect(() => assertAdjustmentEditable('POSTED')).toThrowError(DomainError);

    expect(() => assertAdjustmentPostable('DRAFT')).not.toThrow();
    expect(() => assertAdjustmentPostable('POSTED')).toThrowError(DomainError);

    expect(() => assertAdjustmentCancellable('POSTED')).not.toThrow();
    expect(() => assertAdjustmentCancellable('CANCELLED')).toThrowError(DomainError);
    expect(() => assertAdjustmentCancellable('DRAFT')).toThrowError(DomainError);
  });
});
