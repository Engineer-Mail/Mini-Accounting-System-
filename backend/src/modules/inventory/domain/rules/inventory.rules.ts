import { Decimal } from 'decimal.js';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import { Money } from '../../../../shared/domain/value-objects/money.vo.js';
import { Quantity } from '../../../../shared/domain/value-objects/quantity.vo.js';
import type {
  DocumentStatusValue,
  StockAdjustmentDirectionType,
} from '../entities/inventory.entities.js';

export interface AdjustmentLineInput {
  productId: string;
  direction: StockAdjustmentDirectionType;
  quantity: string | number;
  unitCost?: string | number | null;
}

export interface ProductUnitConstraint {
  productId: string;
  productName: string;
  allowDecimals: boolean;
  isActive: boolean;
}

/**
 * ACCOUNTING_LOGIC.md §9.3: Low stock when Current Quantity <= Reorder Level.
 */
export function isLowStock(
  currentQuantity: string | number | Decimal,
  reorderLevel: string | number | Decimal,
): boolean {
  const qty = Quantity.of(currentQuantity);
  const reorder = Quantity.of(reorderLevel);
  return qty.toDecimal().lte(reorder.toDecimal());
}

export function computeShortfall(
  currentQuantity: string | number | Decimal,
  reorderLevel: string | number | Decimal,
): string {
  const diff = Quantity.of(reorderLevel).subtract(Quantity.of(currentQuantity));
  return diff.isNegative() ? Quantity.zero().toString() : diff.toString();
}

/**
 * Management stock valuation using moving weighted-average cost (ACCOUNTING_LOGIC.md §9.4).
 */
export function computeStockValue(
  currentQuantity: string | number | Decimal,
  avgUnitCost: string | number | Decimal,
): string {
  const qty = Quantity.of(currentQuantity).toDecimal();
  const cost = Money.of(avgUnitCost).toDecimal();
  return Money.of(qty.times(cost)).toString();
}

/**
 * ACCOUNTING_LOGIC.md §9.2 & AL-014: Adjustment reason is mandatory.
 */
export function validateAdjustmentReason(reason: string | null | undefined): string {
  const trimmed = (reason ?? '').trim();
  if (!trimmed) {
    throw new DomainError(
      ErrorCode.ADJUSTMENT_REASON_REQUIRED,
      'سبب تسوية المخزون إلزامي ولا يمكن تركه فارغاً',
      422,
    );
  }
  if (trimmed.length > 500) {
    throw new DomainError(
      ErrorCode.VALIDATION_ERROR,
      'سبب التسوية يجب ألا يتجاوز 500 حرف',
      422,
    );
  }
  return trimmed;
}

export function validateCancellationReason(
  reason: string | null | undefined,
): string {
  const trimmed = (reason ?? '').trim();
  if (!trimmed) {
    throw new DomainError(
      ErrorCode.CANCELLATION_REASON_REQUIRED,
      'سبب إلغاء التسوية إلزامي',
      422,
    );
  }
  return trimmed;
}

export function validateAdjustmentLines(
  lines: AdjustmentLineInput[],
  productsMap: Map<string, ProductUnitConstraint>,
): void {
  if (!lines || lines.length === 0) {
    throw new DomainError(
      ErrorCode.VALIDATION_ERROR,
      'يجب إضافة بند منتج واحد على الأقل في تسوية المخزون',
      422,
    );
  }

  for (const line of lines) {
    const product = productsMap.get(line.productId);
    if (!product) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'أحد المنتجات المحددة غير موجود',
        404,
        { productId: line.productId },
      );
    }
    if (!product.isActive) {
      throw new DomainError(
        ErrorCode.VALIDATION_ERROR,
        `المنتج "${product.productName}" غير نشط ولا يمكن تسوية مخزونه`,
        422,
        { productId: line.productId },
      );
    }

    const qty = Quantity.of(line.quantity);
    if (!qty.isPositive()) {
      throw new DomainError(
        ErrorCode.INVALID_QUANTITY,
        'كمية التسوية يجب أن تكون أكبر من صفر',
        422,
        { productId: line.productId },
      );
    }

    if (!product.allowDecimals && !qty.toDecimal().isInteger()) {
      throw new DomainError(
        ErrorCode.INVALID_QUANTITY,
        `وحدة المنتج "${product.productName}" لا تسمح بالكسور العشرية`,
        422,
        { productId: line.productId, quantity: qty.toString() },
      );
    }

    if (line.unitCost !== undefined && line.unitCost !== null && line.unitCost !== '') {
      const cost = Money.of(line.unitCost);
      if (cost.isNegative()) {
        throw new DomainError(
          ErrorCode.INVALID_AMOUNT,
          'تكلفة الوحدة لا يمكن أن تكون سالبة',
          422,
          { productId: line.productId },
        );
      }
    }
  }
}

export function assertAdjustmentEditable(status: DocumentStatusValue): void {
  if (status !== 'DRAFT') {
    throw new DomainError(
      ErrorCode.INVALID_INVOICE_STATUS,
      'لا يمكن تعديل تسوية مخزون بعد اعتمادها أو إلغائها',
      409,
      { status },
    );
  }
}

export function assertAdjustmentPostable(status: DocumentStatusValue): void {
  if (status === 'POSTED') {
    throw new DomainError(
      ErrorCode.ALREADY_POSTED,
      'تسوية المخزون معتمدة مسبقاً',
      409,
    );
  }
  if (status === 'CANCELLED') {
    throw new DomainError(
      ErrorCode.ALREADY_CANCELLED,
      'لا يمكن اعتماد تسوية مخزون ملغاة',
      409,
    );
  }
}

export function assertAdjustmentCancellable(status: DocumentStatusValue): void {
  if (status === 'CANCELLED') {
    throw new DomainError(
      ErrorCode.ALREADY_CANCELLED,
      'تم إلغاء وعكس هذه التسوية مسبقاً',
      409,
    );
  }
  if (status !== 'POSTED') {
    throw new DomainError(
      ErrorCode.INVALID_INVOICE_STATUS,
      'يمكن إلغاء/عكس تسويات المخزون المعتمدة فقط',
      409,
      { status },
    );
  }
}
