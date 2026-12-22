import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelStockAdjustment,
  createStockAdjustment,
  fetchInventoryBalances,
  fetchInventoryMovements,
  fetchInventoryReconciliation,
  fetchLowStock,
  fetchProductStock,
  fetchStockAdjustmentById,
  fetchStockAdjustments,
  postStockAdjustment,
  updateStockAdjustment,
  type ListAdjustmentsParams,
  type ListInventoryParams,
  type ListMovementsParams,
} from '../services/inventory-api';
import type { SaveStockAdjustmentPayload } from '../types/inventory.types';

export function useInventoryBalances(params: ListInventoryParams) {
  return useQuery({
    queryKey: ['inventory', 'balances', params],
    queryFn: () => fetchInventoryBalances(params),
  });
}

export function useProductStock(productId?: string) {
  return useQuery({
    queryKey: ['inventory', 'product', productId],
    queryFn: () => fetchProductStock(productId!),
    enabled: Boolean(productId),
  });
}

export function useInventoryMovements(params: ListMovementsParams) {
  return useQuery({
    queryKey: ['inventory', 'movements', params],
    queryFn: () => fetchInventoryMovements(params),
  });
}

export function useLowStock(params: {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
}) {
  return useQuery({
    queryKey: ['inventory', 'low-stock', params],
    queryFn: () => fetchLowStock(params),
  });
}

export function useInventoryReconciliation() {
  return useQuery({
    queryKey: ['inventory', 'reconciliation'],
    queryFn: fetchInventoryReconciliation,
  });
}

export function useStockAdjustments(params: ListAdjustmentsParams) {
  return useQuery({
    queryKey: ['inventory', 'adjustments', params],
    queryFn: () => fetchStockAdjustments(params),
  });
}

export function useStockAdjustment(id?: string) {
  return useQuery({
    queryKey: ['inventory', 'adjustments', id],
    queryFn: () => fetchStockAdjustmentById(id!),
    enabled: Boolean(id),
  });
}

export function useStockAdjustmentMutations() {
  const qc = useQueryClient();
  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ['inventory'] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
    void qc.invalidateQueries({ queryKey: ['reports'] });
  };

  const create = useMutation({
    mutationFn: (payload: SaveStockAdjustmentPayload) =>
      createStockAdjustment(payload),
    onSuccess: invalidateAll,
  });

  const update = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: SaveStockAdjustmentPayload;
    }) => updateStockAdjustment(id, payload),
    onSuccess: invalidateAll,
  });

  const post = useMutation({
    mutationFn: ({
      id,
      idempotencyKey,
    }: {
      id: string;
      idempotencyKey?: string;
    }) => postStockAdjustment(id, idempotencyKey),
    onSuccess: invalidateAll,
  });

  const cancel = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      cancelStockAdjustment(id, reason),
    onSuccess: invalidateAll,
  });

  return { create, update, post, cancel };
}
