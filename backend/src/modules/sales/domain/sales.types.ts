import { Money } from '../../../shared/domain/value-objects/money.vo.js';

export type DerivedPaymentState = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID';

export function derivePaymentState(
  totalAmount: Money,
  paidAmount: Money,
): DerivedPaymentState {
  if (paidAmount.isZero() || paidAmount.isNegative()) {
    return 'UNPAID';
  }
  if (paidAmount.gte(totalAmount)) {
    return 'PAID';
  }
  return 'PARTIALLY_PAID';
}

export function sumActiveAllocatedPayments(
  allocations: Array<{
    allocatedAmount: { toString(): string };
    paymentTransaction: { status: string; reversalOfId: string | null };
  }>,
): Money {
  return allocations.reduce((sum, alloc) => {
    if (
      alloc.paymentTransaction.status === 'POSTED' &&
      !alloc.paymentTransaction.reversalOfId
    ) {
      return sum.add(Money.of(alloc.allocatedAmount.toString()));
    }
    return sum;
  }, Money.zero());
}
