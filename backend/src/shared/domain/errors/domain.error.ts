/**
 * Standard machine-readable error codes matching docs/API_CONTRACTS.md.
 */
export const ErrorCode = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  RESOURCE_NOT_FOUND: 'RESOURCE_NOT_FOUND',
  DUPLICATE_USERNAME: 'DUPLICATE_USERNAME',
  DUPLICATE_PRODUCT_CODE: 'DUPLICATE_PRODUCT_CODE',
  DUPLICATE_INVOICE_NUMBER: 'DUPLICATE_INVOICE_NUMBER',
  INVALID_INVOICE_STATUS: 'INVALID_INVOICE_STATUS',
  INVOICE_EMPTY: 'INVOICE_EMPTY',
  INVALID_AMOUNT: 'INVALID_AMOUNT',
  INVALID_QUANTITY: 'INVALID_QUANTITY',
  INSUFFICIENT_STOCK: 'INSUFFICIENT_STOCK',
  INSUFFICIENT_CASHBOX_BALANCE: 'INSUFFICIENT_CASHBOX_BALANCE',
  OVERPAYMENT_NOT_ALLOWED: 'OVERPAYMENT_NOT_ALLOWED',
  ALLOCATION_EXCEEDS_AMOUNT: 'ALLOCATION_EXCEEDS_AMOUNT',
  UNAUTHORIZED: 'UNAUTHORIZED',
  PERMISSION_DENIED: 'PERMISSION_DENIED',
  ALREADY_POSTED: 'ALREADY_POSTED',
  ALREADY_CANCELLED: 'ALREADY_CANCELLED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCodeType = (typeof ErrorCode)[keyof typeof ErrorCode];

/**
 * Pure domain error free of NestJS/HTTP dependencies.
 * Mapped to HTTP responses by GlobalExceptionFilter in the presentation layer.
 */
export class DomainError extends Error {
  constructor(
    public readonly code: ErrorCodeType,
    message: string,
    public readonly statusCode: number = 422,
    public readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'DomainError';
  }
}
