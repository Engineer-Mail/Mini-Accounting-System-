import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import { Quantity } from '../../../../shared/domain/value-objects/quantity.vo.js';

export function validateStoreName(storeName: string | null | undefined): string {
  const trimmed = (storeName ?? '').trim();
  if (!trimmed) {
    throw new DomainError(
      ErrorCode.VALIDATION_ERROR,
      'اسم المتجر إلزامي ولا يمكن تركه فارغاً',
      422,
    );
  }
  if (trimmed.length > 200) {
    throw new DomainError(
      ErrorCode.VALIDATION_ERROR,
      'اسم المتجر يجب ألا يتجاوز 200 حرف',
      422,
    );
  }
  return trimmed;
}

/**
 * ACCOUNTING_LOGIC.md §12: Currency cannot be changed after posting transactions.
 */
export function assertCurrencyChangeAllowed(
  currentCurrencyCode: string,
  requestedCurrencyCode: string | undefined,
  hasPostedTransactions: boolean,
): string {
  const nextCode = (requestedCurrencyCode ?? currentCurrencyCode)
    .trim()
    .toUpperCase();
  if (!nextCode) {
    throw new DomainError(
      ErrorCode.VALIDATION_ERROR,
      'رمز العملة غير صالح',
      422,
    );
  }
  if (hasPostedTransactions && nextCode !== currentCurrencyCode) {
    throw new DomainError(
      ErrorCode.CURRENCY_CHANGE_NOT_ALLOWED,
      'لا يمكن تغيير عملة المتجر بعد وجود حركات أو فواتير مسجلة في النظام',
      422,
      { currentCurrencyCode, requestedCurrencyCode: nextCode },
    );
  }
  return nextCode;
}

export function validateReorderLevel(value: string | number): string {
  const qty = Quantity.of(value);
  if (qty.isNegative()) {
    throw new DomainError(
      ErrorCode.INVALID_QUANTITY,
      'حد إعادة الطلب الافتراضي لا يمكن أن يكون سالباً',
      422,
    );
  }
  return qty.toString();
}

/**
 * ACCOUNTING_LOGIC.md §12 & FR-073:
 * Sequence numbers are monotonic and can never be reset to a lower value or reused.
 */
export function validateNextSequenceNumber(
  label: string,
  currentLastNumber: number,
  requestedStartNumber: number,
): number {
  if (!Number.isInteger(requestedStartNumber) || requestedStartNumber < 1) {
    throw new DomainError(
      ErrorCode.VALIDATION_ERROR,
      `رقم البداية لـ ${label} يجب أن يكون عدداً صحيحاً أكبر من صفر`,
      422,
    );
  }
  const minAllowed = currentLastNumber + 1;
  if (requestedStartNumber < minAllowed) {
    throw new DomainError(
      ErrorCode.SEQUENCE_ROLLBACK_NOT_ALLOWED,
      `لا يمكن تقليل تسلسل ${label} إلى أقل من الرقم التالي (${minAllowed}) لمنع تكرار أرقام الفواتير`,
      422,
      { currentLastNumber, minAllowed, requestedStartNumber },
    );
  }
  return requestedStartNumber - 1;
}
