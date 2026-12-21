import { describe, expect, it } from 'vitest';
import { ErrorCode } from '../errors/domain.error.js';
import { calculateInvoiceTotals } from './invoice-calc.js';

describe('calculateInvoiceTotals', () => {
  it('calculates line totals with half-up rounding and sums them', () => {
    const result = calculateInvoiceTotals({
      lines: [
        { quantity: '1.500', unitAmount: '10.00' },
        { quantity: '0.333', unitAmount: '10.01' }, // 3.33333 -> 3.33
      ],
    });

    expect(result.lines[0].lineTotal.toString()).toBe('15.00');
    expect(result.lines[1].lineTotal.toString()).toBe('3.33');
    expect(result.subtotal.toString()).toBe('18.33');
    expect(result.discountAmount.toString()).toBe('0.00');
    expect(result.totalAmount.toString()).toBe('18.33');
  });

  it('applies fixed invoice-level discount', () => {
    const result = calculateInvoiceTotals({
      lines: [{ quantity: '2', unitAmount: '1500.00' }],
      discountType: 'FIXED',
      discountValue: '250.50',
    });

    expect(result.subtotal.toString()).toBe('3000.00');
    expect(result.discountAmount.toString()).toBe('250.50');
    expect(result.totalAmount.toString()).toBe('2749.50');
  });

  it('applies percentage invoice-level discount rounded half-up', () => {
    const result = calculateInvoiceTotals({
      lines: [{ quantity: '1', unitAmount: '100.05' }],
      discountType: 'PERCENT',
      discountValue: '10',
    });

    expect(result.discountAmount.toString()).toBe('10.01');
    expect(result.totalAmount.toString()).toBe('90.04');
  });

  it('rejects empty invoices', () => {
    expect(() => calculateInvoiceTotals({ lines: [] })).toThrowError(
      expect.objectContaining({ code: ErrorCode.INVOICE_EMPTY }),
    );
  });

  it('rejects fixed discount exceeding subtotal', () => {
    expect(() =>
      calculateInvoiceTotals({
        lines: [{ quantity: '1', unitAmount: '100.00' }],
        discountType: 'FIXED',
        discountValue: '100.01',
      }),
    ).toThrowError(
      expect.objectContaining({ code: ErrorCode.DISCOUNT_EXCEEDS_SUBTOTAL }),
    );
  });

  it('rejects percent discount exceeding 100', () => {
    expect(() =>
      calculateInvoiceTotals({
        lines: [{ quantity: '1', unitAmount: '100.00' }],
        discountType: 'PERCENT',
        discountValue: '105',
      }),
    ).toThrowError(
      expect.objectContaining({ code: ErrorCode.DISCOUNT_EXCEEDS_SUBTOTAL }),
    );
  });

  it('rejects zero or negative quantity and negative unit price', () => {
    expect(() =>
      calculateInvoiceTotals({
        lines: [{ quantity: '0', unitAmount: '10.00' }],
      }),
    ).toThrowError(
      expect.objectContaining({ code: ErrorCode.INVALID_QUANTITY }),
    );

    expect(() =>
      calculateInvoiceTotals({
        lines: [{ quantity: '1', unitAmount: '-5.00' }],
      }),
    ).toThrowError(
      expect.objectContaining({ code: ErrorCode.INVALID_AMOUNT }),
    );
  });
});
