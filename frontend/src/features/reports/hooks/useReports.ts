import { useQuery } from '@tanstack/react-query';
import {
  fetchCashboxReport,
  fetchCustomerBalancesReport,
  fetchExpensesIncomesReport,
  fetchInventoryReport,
  fetchLowStockReport,
  fetchPurchasesReport,
  fetchSalesReport,
  fetchSupplierBalancesReport,
} from '../services/reports-api';

export function useSalesReport(params: Parameters<typeof fetchSalesReport>[0]) {
  return useQuery({
    queryKey: ['reports', 'sales', params],
    queryFn: () => fetchSalesReport(params),
  });
}

export function usePurchasesReport(
  params: Parameters<typeof fetchPurchasesReport>[0],
) {
  return useQuery({
    queryKey: ['reports', 'purchases', params],
    queryFn: () => fetchPurchasesReport(params),
  });
}

export function useExpensesIncomesReport(
  params: Parameters<typeof fetchExpensesIncomesReport>[0],
) {
  return useQuery({
    queryKey: ['reports', 'expenses-incomes', params],
    queryFn: () => fetchExpensesIncomesReport(params),
  });
}

export function usePartyBalancesReport(
  kind: 'CUSTOMER' | 'SUPPLIER',
  params: Parameters<typeof fetchCustomerBalancesReport>[0],
) {
  return useQuery({
    queryKey: ['reports', kind === 'CUSTOMER' ? 'customer-balances' : 'supplier-balances', params],
    queryFn: () =>
      kind === 'CUSTOMER'
        ? fetchCustomerBalancesReport(params)
        : fetchSupplierBalancesReport(params),
  });
}

export function useCashboxReport(
  params: Parameters<typeof fetchCashboxReport>[0],
) {
  return useQuery({
    queryKey: ['reports', 'cashbox', params],
    queryFn: () => fetchCashboxReport(params),
  });
}

export function useInventoryReport(
  params: Parameters<typeof fetchInventoryReport>[0],
) {
  return useQuery({
    queryKey: ['reports', 'inventory', params],
    queryFn: () => fetchInventoryReport(params),
  });
}

export function useLowStockReport(
  params: Parameters<typeof fetchLowStockReport>[0],
) {
  return useQuery({
    queryKey: ['reports', 'low-stock', params],
    queryFn: () => fetchLowStockReport(params),
  });
}
