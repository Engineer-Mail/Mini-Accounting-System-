import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import { Money } from '../../../../shared/domain/value-objects/money.vo.js';
import { Quantity } from '../../../../shared/domain/value-objects/quantity.vo.js';

export interface DateRange {
  from: Date;
  to: Date;
}

export function parseDateBoundary(value: string, endOfDay: boolean): Date {
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
  const parsed = isDateOnly
    ? new Date(`${value.trim()}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}`)
    : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new DomainError(
      ErrorCode.VALIDATION_ERROR,
      'تنسيق التاريخ غير صالح في مرشح التقرير',
      400,
    );
  }
  return parsed;
}

/**
 * ACCOUNTING_LOGIC.md §11.11: Strict period boundaries; never silently include out-of-range records.
 */
export function resolveReportDateRange(
  fromInput?: string,
  toInput?: string,
  now: Date = new Date(),
): DateRange {
  const defaultFrom = new Date(
    now.getFullYear(),
    now.getMonth(),
    1,
    0,
    0,
    0,
    0,
  );
  const defaultTo = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999,
  );

  const from = fromInput ? parseDateBoundary(fromInput, false) : defaultFrom;
  const to = toInput ? parseDateBoundary(toInput, true) : defaultTo;

  if (from > to) {
    throw new DomainError(
      ErrorCode.VALIDATION_ERROR,
      'تاريخ البداية يجب أن يكون قبل أو مساوياً لتاريخ النهاية',
      400,
      { from: from.toISOString(), to: to.toISOString() },
    );
  }

  return { from, to };
}

export function resolveAsOfDate(
  asOfInput?: string,
  now: Date = new Date(),
): Date {
  if (!asOfInput) {
    return new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
      999,
    );
  }
  return parseDateBoundary(asOfInput, true);
}

/**
 * ACCOUNTING_LOGIC.md §6.1 & AL-017:
 * Closing Balance = Opening Balance + Posted Receipts - Posted Payments
 */
export function computeCashboxClosingBalance(
  openingBalance: string | Money,
  totalReceipts: string | Money,
  totalPayments: string | Money,
): Money {
  const opening =
    openingBalance instanceof Money
      ? openingBalance
      : Money.of(openingBalance);
  const receipts =
    totalReceipts instanceof Money ? totalReceipts : Money.of(totalReceipts);
  const payments =
    totalPayments instanceof Money ? totalPayments : Money.of(totalPayments);
  return opening.add(receipts).subtract(payments);
}

export function sumMoneyValues(values: Array<string | Money>): Money {
  return values.reduce<Money>(
    (acc, val) => acc.add(val instanceof Money ? val : Money.of(val)),
    Money.zero(),
  );
}

export function sumQuantityValues(values: Array<string | Quantity>): Quantity {
  return values.reduce<Quantity>(
    (acc, val) => acc.add(val instanceof Quantity ? val : Quantity.of(val)),
    Quantity.zero(),
  );
}

export function deriveInvoicePaymentState(
  totalAmount: Money,
  paidAmount: Money,
): 'PAID' | 'PARTIALLY_PAID' | 'UNPAID' {
  const remaining = totalAmount.subtract(paidAmount);
  if (remaining.isZero() || remaining.isNegative()) return 'PAID';
  if (paidAmount.isPositive()) return 'PARTIALLY_PAID';
  return 'UNPAID';
}

export const INVENTORY_VALUATION_DISCLAIMER =
  'تقييم المخزون محسوب بطريقة المتوسط المرجح المتحرك لأغراض الإدارة فقط، ولا يمثل قوائم مالية نظامية أو تكلفة بضاعة مباعة محاسبية (COGS).';
