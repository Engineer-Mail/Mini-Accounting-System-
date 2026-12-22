export type StockAdjustmentDirection = 'INCREASE' | 'DECREASE';

export type InventoryMovementType =
  | 'OPENING_STOCK'
  | 'PURCHASE'
  | 'SALE'
  | 'ADJUSTMENT_IN'
  | 'ADJUSTMENT_OUT'
  | 'REVERSAL';

export type DocumentStatus = 'DRAFT' | 'POSTED' | 'CANCELLED';

export interface InventoryBalanceItem {
  productId: string;
  productCode: string;
  productName: string;
  categoryId: string | null;
  categoryName: string | null;
  unitId: string;
  unitName: string;
  allowDecimals: boolean;
  sellingPrice: string;
  referenceCost: string;
  avgUnitCost: string;
  currentQuantity: string;
  reorderLevel: string;
  stockValue: string;
  hasIncompleteCost: boolean;
  isLowStock: boolean;
  isOutOfStock: boolean;
  isActive: boolean;
  updatedAt: string | null;
}

export interface LowStockItem {
  productId: string;
  productCode: string;
  productName: string;
  categoryId: string | null;
  categoryName: string | null;
  unitName: string;
  currentQuantity: string;
  reorderLevel: string;
  shortfall: string;
  status: 'OUT_OF_STOCK' | 'LOW_STOCK';
}

export interface InventoryMovementItem {
  id: string;
  productId: string;
  productCode: string;
  productName: string;
  unitName: string;
  movementDate: string;
  movementType: InventoryMovementType;
  quantityIn: string;
  quantityOut: string;
  unitCost: string | null;
  balanceAfter: string;
  sourceType: string;
  sourceId: string;
  sourceItemId: string | null;
  reversalOfId: string | null;
  description: string | null;
  createdAt: string;
  createdBy: string;
  createdByName: string | null;
}

export interface InventoryReconciliationRow {
  productId: string;
  productCode: string;
  productName: string;
  unitName: string;
  recordedQuantity: string;
  ledgerQuantity: string;
  difference: string;
  isReconciled: boolean;
}

export interface InventoryReconciliationSummary {
  checkedAt: string;
  totalProducts: number;
  reconciledCount: number;
  discrepancyCount: number;
  isFullyReconciled: boolean;
  rows: InventoryReconciliationRow[];
}

export interface StockAdjustmentLine {
  id: string;
  productId: string;
  productCode: string;
  productName: string;
  unitName: string;
  direction: StockAdjustmentDirection;
  quantity: string;
  unitCost: string | null;
  quantityBefore: string | null;
  quantityAfter: string | null;
  inventoryMovementId: string | null;
}

export interface StockAdjustment {
  id: string;
  adjustmentNumber: string;
  adjustmentDate: string;
  reason: string;
  status: DocumentStatus;
  createdAt: string;
  createdBy: string;
  createdByName: string | null;
  postedAt: string | null;
  postedBy: string | null;
  postedByName: string | null;
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancellationReason: string | null;
  items: StockAdjustmentLine[];
}

export interface SaveStockAdjustmentPayload {
  adjustmentDate: string;
  reason: string;
  items: Array<{
    productId: string;
    direction: StockAdjustmentDirection;
    quantity: string;
    unitCost?: string | null;
  }>;
}
