import { apiClient } from '../../../services/api/api-client';
import type { ApiMeta, ApiSuccess } from '../../../types/api.types';
import type {
  DocumentStatus,
  InventoryBalanceItem,
  InventoryMovementItem,
  InventoryMovementType,
  InventoryReconciliationSummary,
  LowStockItem,
  SaveStockAdjustmentPayload,
  StockAdjustment,
} from '../types/inventory.types';

export interface ListInventoryParams {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  isActive?: boolean;
  lowStockOnly?: boolean;
}

export interface ListMovementsParams {
  page?: number;
  limit?: number;
  productId?: string;
  movementType?: InventoryMovementType | '';
  from?: string;
  to?: string;
}

export interface ListAdjustmentsParams {
  page?: number;
  limit?: number;
  status?: DocumentStatus | '';
  search?: string;
  from?: string;
  to?: string;
}

export async function fetchInventoryBalances(
  params: ListInventoryParams,
): Promise<{ data: InventoryBalanceItem[]; meta: ApiMeta }> {
  const res = await apiClient.get<ApiSuccess<InventoryBalanceItem[]>>(
    '/inventory',
    { params },
  );
  return res.data;
}

export async function fetchProductStock(
  productId: string,
): Promise<InventoryBalanceItem> {
  const res = await apiClient.get<ApiSuccess<InventoryBalanceItem>>(
    `/inventory/products/${productId}`,
  );
  return res.data.data;
}

export async function fetchInventoryMovements(
  params: ListMovementsParams,
): Promise<{ data: InventoryMovementItem[]; meta: ApiMeta }> {
  const endpoint = params.productId
    ? `/inventory/products/${params.productId}/movements`
    : '/inventory/movements';
  const res = await apiClient.get<ApiSuccess<InventoryMovementItem[]>>(
    endpoint,
    {
      params: {
        page: params.page,
        limit: params.limit,
        movementType: params.movementType || undefined,
        from: params.from || undefined,
        to: params.to || undefined,
      },
    },
  );
  return res.data;
}

export async function fetchLowStock(params: {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
}): Promise<{ data: LowStockItem[]; meta: ApiMeta }> {
  const res = await apiClient.get<ApiSuccess<LowStockItem[]>>(
    '/inventory/low-stock',
    { params },
  );
  return res.data;
}

export async function fetchInventoryReconciliation(): Promise<InventoryReconciliationSummary> {
  const res = await apiClient.get<ApiSuccess<InventoryReconciliationSummary>>(
    '/inventory/reconciliation',
  );
  return res.data.data;
}

export async function fetchStockAdjustments(
  params: ListAdjustmentsParams,
): Promise<{ data: StockAdjustment[]; meta: ApiMeta }> {
  const res = await apiClient.get<ApiSuccess<StockAdjustment[]>>(
    '/stock-adjustments',
    {
      params: {
        page: params.page,
        limit: params.limit,
        status: params.status || undefined,
        search: params.search || undefined,
        from: params.from || undefined,
        to: params.to || undefined,
      },
    },
  );
  return res.data;
}

export async function fetchStockAdjustmentById(
  id: string,
): Promise<StockAdjustment> {
  const res = await apiClient.get<ApiSuccess<StockAdjustment>>(
    `/stock-adjustments/${id}`,
  );
  return res.data.data;
}

export async function createStockAdjustment(
  payload: SaveStockAdjustmentPayload,
): Promise<StockAdjustment> {
  const res = await apiClient.post<ApiSuccess<StockAdjustment>>(
    '/stock-adjustments',
    payload,
  );
  return res.data.data;
}

export async function updateStockAdjustment(
  id: string,
  payload: SaveStockAdjustmentPayload,
): Promise<StockAdjustment> {
  const res = await apiClient.put<ApiSuccess<StockAdjustment>>(
    `/stock-adjustments/${id}`,
    payload,
  );
  return res.data.data;
}

export async function postStockAdjustment(
  id: string,
  idempotencyKey?: string,
): Promise<StockAdjustment> {
  const res = await apiClient.post<ApiSuccess<StockAdjustment>>(
    `/stock-adjustments/${id}/post`,
    {},
    {
      headers: idempotencyKey
        ? { 'Idempotency-Key': idempotencyKey }
        : undefined,
    },
  );
  return res.data.data;
}

export async function cancelStockAdjustment(
  id: string,
  reason: string,
): Promise<StockAdjustment> {
  const res = await apiClient.post<ApiSuccess<StockAdjustment>>(
    `/stock-adjustments/${id}/cancel`,
    { reason },
  );
  return res.data.data;
}
