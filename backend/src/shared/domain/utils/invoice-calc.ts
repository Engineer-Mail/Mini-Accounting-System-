import { DomainError, ErrorCode } from '../errors/domain.error.js';
import { Money } from '../value-objects/money.vo.js';
import { Quantity } from '../value-objects/quantity.vo.js';

export type DiscountType = 'NONE' | 'FIXED' | 'PERCENT';

export interface InvoiceLineInput {
  quantity: string | number;
  unitAmount: string | number;
}

export interface CalculatedInvoiceLine {
  quantity: Quantity;
  unitAmount: Money;
  lineTotal: Money;
}

export interface InvoiceCalcInput {
  lines: InvoiceLineInput[];
  discountType?: DiscountType;
  discountValue?: string | number;
}

export interface InvoiceCalcResult {
  lines: CalculatedInvoiceLine[];
  subtotal: Money;
  discountType: DiscountType;
  discountValue: Money;
  discountAmount: Money;
  totalAmount: Money;
}

/**
 * Authoritative invoice calculation per ADR-002 & docs/ACCOUNTING_LOGIC.md:
 * 1. Round each line total = round2(quantity * unitAmount) (half-up).
 * 2. subtotal = sum(roundedLineTotals).
 * 3. Apply single invoice-level discount (NONE | FIXED | PERCENT), rounded to 2dp.
 * 4. totalAmount = round2(subtotal - discountAmount).
 * Line-level discounts are excluded from Release 1.
 */
export function calculateInvoiceTotals(
  input: InvoiceCalcInput,
): InvoiceCalcResult {
  if (!input.lines || input.lines.length === 0) {
    throw new DomainError(
      ErrorCode.INVOICE_EMPTY,
      'يجب أن تحتوي الفاتورة على بند واحد على الأقل',
      422,
    );
  }

  const calculatedLines: CalculatedInvoiceLine[] = input.lines.map((line) => {
    const quantity = Quantity.of(line.quantity);
    if (!quantity.isPositive()) {
      throw new DomainError(
        ErrorCode.INVALID_QUANTITY,
        'الكمية يجب أن تكون أكبر من صفر',
        422,
      );
    }

    const unitAmount = Money.of(line.unitAmount);
    if (unitAmount.isNegative()) {
      throw new DomainError(
        ErrorCode.INVALID_AMOUNT,
        'السعر أو التكلفة لا يمكن أن تكون سالبة',
        422,
      );
    }

    const lineTotal = Money.of(unitAmount.toDecimal().times(quantity.toDecimal()));
    return { quantity, unitAmount, lineTotal };
  });

  const subtotal = calculatedLines.reduce(
    (sum, line) => sum.add(line.lineTotal),
    Money.zero(),
  );

  const discountType: DiscountType = input.discountType ?? 'NONE';
  const rawDiscount =
    discountType === 'NONE' ? Money.zero() : Money.of(input.discountValue ?? 0);

  if (rawDiscount.isNegative()) {
    throw new DomainError(
      ErrorCode.INVALID_AMOUNT,
      'قيمة الخصم لا يمكن أن تكون سالبة',
      422,
    );
  }

  let discountAmount = Money.zero();
  if (discountType === 'FIXED') {
    discountAmount = rawDiscount;
  } else if (discountType === 'PERCENT') {
    if (rawDiscount.gt(Money.of(100))) {
      throw new DomainError(
        ErrorCode.DISCOUNT_EXCEEDS_SUBTOTAL,
        'نسبة الخصم لا يمكن أن تتجاوز 100%',
        422,
      );
    }
    discountAmount = subtotal.percentageOf(rawDiscount.toDecimal());
  }

  if (discountAmount.gt(subtotal)) {
    throw new DomainError(
      ErrorCode.DISCOUNT_EXCEEDS_SUBTOTAL,
      'قيمة الخصم لا يمكن أن تتجاوز مجموع البنود',
      422,
    );
  }

  const totalAmount = subtotal.subtract(discountAmount);
  if (totalAmount.isNegative()) {
    throw new DomainError(
      ErrorCode.INVALID_AMOUNT,
      'إجمالي الفاتورة لا يمكن أن يكون سالباً',
      422,
    );
  }

  return {
    lines: calculatedLines,
    subtotal,
    discountType,
    discountValue: discountType === 'NONE' ? Money.zero() : rawDiscount,
    discountAmount,
    totalAmount,
  };
}
