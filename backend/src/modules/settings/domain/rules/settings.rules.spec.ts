import { describe, expect, it } from 'vitest';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import {
  assertCurrencyChangeAllowed,
  validateNextSequenceNumber,
  validateReorderLevel,
  validateStoreName,
} from './settings.rules.js';

describe('settings.rules', () => {
  it('validates non-empty store name', () => {
    expect(() => validateStoreName('   ')).toThrowError(DomainError);
    expect(validateStoreName('  متجر النور  ')).toBe('متجر النور');
  });

  it('blocks currency change after posted transactions exist', () => {
    expect(assertCurrencyChangeAllowed('YER', 'YER', true)).toBe('YER');
    expect(assertCurrencyChangeAllowed('YER', 'SAR', false)).toBe('SAR');
    expect(() => assertCurrencyChangeAllowed('YER', 'SAR', true)).toThrowError(
      DomainError,
    );
    try {
      assertCurrencyChangeAllowed('YER', 'USD', true);
    } catch (err) {
      expect((err as DomainError).code).toBe(
        ErrorCode.CURRENCY_CHANGE_NOT_ALLOWED,
      );
    }
  });

  it('rejects negative default reorder level', () => {
    expect(validateReorderLevel('5')).toBe('5.000');
    expect(validateReorderLevel('0')).toBe('0.000');
    expect(() => validateReorderLevel('-1')).toThrowError(DomainError);
  });

  it('enforces monotonic non-decreasing invoice sequence numbers', () => {
    expect(validateNextSequenceNumber('فواتير البيع', 10, 11)).toBe(10);
    expect(validateNextSequenceNumber('فواتير البيع', 10, 100)).toBe(99);
    expect(() =>
      validateNextSequenceNumber('فواتير البيع', 10, 10),
    ).toThrowError(DomainError);
    expect(() =>
      validateNextSequenceNumber('فواتير البيع', 10, 5),
    ).toThrowError(DomainError);
  });
});
