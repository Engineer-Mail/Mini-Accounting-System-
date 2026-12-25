import type { PaginatedResult } from '../../../../shared/application/dto/pagination.dto.js';
import type {
  DocumentStatusValue,
  InventoryBalanceView,
  InventoryMovementTypeValue,
  InventoryMovementView,
  InventoryReconciliationSummary,
  LowStockItemView,
  StockAdjustmentView,
} from '../entities/inventory.entities.js';
import type { AdjustmentLineInput } from '../rules/inventory.rules.js';

export const INVENTORY_QUERY_REPOSITORY = Symbol('INVENTORY_QUERY_REPOSITORY');
export const STOCK_ADJUSTMENT_REPOSITORY = Symbol(
  'STOCK_ADJUSTMENT_REPOSITORY',
);

export interface ListInventoryBalancesFilter {
  page: number;
  limit: number;
  search?: string;
  categoryId?: string;
  isActive?: boolean;
  lowStockOnly?: boolean;
}

export interface ListInventoryMovementsFilter {
  page: number;
  limit: number;
  productId?: string;
  movementType?: InventoryMovementTypeValue;
  sourceType?: string;
  from?: Date;
  to?: Date;
}

export interface ListLowStockFilter {
  page: number;
  limit: number;
  categoryId?: string;
  search?: string;
}

export interface ListStockAdjustmentsFilter {
  page: number;
  limit: number;
  status?: DocumentStatusValue;
  from?: Date;
  to?: Date;
  search?: string;
}

export interface SaveStockAdjustmentInput {
  adjustmentDate: Date;
  reason: string;
  items: AdjustmentLineInput[];
}

export interface InventoryQueryRepository {
  listBalances(
    filter: ListInventoryBalancesFilter,
  ): Promise<PaginatedResult<InventoryBalanceView>>;
  getProductStock(productId: string): Promise<InventoryBalanceView | null>;
  listMovements(
    filter: ListInventoryMovementsFilter,
  ): Promise<PaginatedResult<InventoryMovementView>>;
  listLowStock(
    filter: ListLowStockFilter,
  ): Promise<PaginatedResult<LowStockItemView>>;
  reconcileAll(): Promise<InventoryReconciliationSummary>;
}

export interface StockAdjustmentRepository {
  list(
    filter: ListStockAdjustmentsFilter,
  ): Promise<PaginatedResult<StockAdjustmentView>>;
  getById(id: string): Promise<StockAdjustmentView | null>;
  createDraft(
    input: SaveStockAdjustmentInput,
    actorUserId: string,
    requestId: string | null,
  ): Promise<StockAdjustmentView>;
  updateDraft(
    id: string,
    input: SaveStockAdjustmentInput,
    actorUserId: string,
    requestId: string | null,
  ): Promise<StockAdjustmentView>;
  post(
    id: string,
    actorUserId: string,
    requestId: string | null,
    idempotencyKey?: string,
  ): Promise<StockAdjustmentView>;
  cancel(
    id: string,
    reason: string,
    actorUserId: string,
    requestId: string | null,
  ): Promise<StockAdjustmentView>;
}
