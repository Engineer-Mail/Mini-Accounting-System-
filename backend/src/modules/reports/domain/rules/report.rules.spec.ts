import { describe, expect, it } from 'vitest';
import { DomainError } from '../../../../shared/domain/errors/domain.error.js';
import { Money } from '../../../../shared/domain/value-objects/money.vo.js';
import {
  computeCashboxClosingBalance,
  deriveInvoicePaymentState,
  resolveReportDateRange,
  sumMoneyValues,
} from './report.rules.js';

describe('report.rules', () => {
  it('computes cashbox closing balance accurately (AL-017)', () => {
    const closing = computeCashboxClosingBalance('10000.00', '5500.50', '2300.25');
    expect(closing.toString()).toBe('13200.25');
  });

  it('rejects invalid date range where from > to', () => {
    expect(() =>
      resolveReportDateRange('2026-12-25', '2026-12-01'),
    ).toThrowError(DomainError);
  });

  it('normalizes date-only boundaries to start and end of day', () => {
    const range = resolveReportDateRange('2026-12-01', '2026-12-22');
    expect(range.from.getHours()).toBe(0);
    expect(range.from.getMinutes()).toBe(0);
    expect(range.to.getHours()).toBe(23);
    expect(range.to.getMinutes()).toBe(59);
  });

  it('sums decimal money values without floating-point drift', () => {
    const total = sumMoneyValues(['0.10', '0.20', '100.05']);
    expect(total.toString()).toBe('100.35');
  });

  it('derives invoice payment state accurately', () => {
    expect(deriveInvoicePaymentState(Money.of('100.00'), Money.of('100.00'))).toBe('PAID');
    expect(deriveInvoicePaymentState(Money.of('100.00'), Money.of('40.00'))).toBe('PARTIALLY_PAID');
    expect(deriveInvoicePaymentState(Money.of('100.00'), Money.of('0.00'))).toBe('UNPAID');
  });
});
