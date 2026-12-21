import { describe, expect, it } from 'vitest';
import { Money } from '../../../shared/domain/value-objects/money.vo.js';
import {
  derivePaymentState,
  sumActiveAllocatedPayments,
} from './sales.types.js';

describe('Sales & Purchases payment helpers', () => {
  it('derives UNPAID, PARTIALLY_PAID, and PAID accurately', () => {
    expect(derivePaymentState(Money.of('1000.00'), Money.of('0.00'))).toBe(
      'UNPAID',
    );
    expect(derivePaymentState(Money.of('1000.00'), Money.of('250.50'))).toBe(
      'PARTIALLY_PAID',
    );
    expect(derivePaymentState(Money.of('1000.00'), Money.of('1000.00'))).toBe(
      'PAID',
    );
  });

  it('sums only active non-reversal posted allocated payments', () => {
    const total = sumActiveAllocatedPayments([
      {
        allocatedAmount: '300.00',
        paymentTransaction: { status: 'POSTED', reversalOfId: null },
      },
      {
        allocatedAmount: '500.00',
        paymentTransaction: { status: 'CANCELLED', reversalOfId: null },
      },
      {
        allocatedAmount: '200.00',
        paymentTransaction: { status: 'POSTED', reversalOfId: 'orig-1' },
      },
      {
        allocatedAmount: '150.25',
        paymentTransaction: { status: 'POSTED', reversalOfId: null },
      },
    ]);

    expect(total.toString()).toBe('450.25');
  });
});
