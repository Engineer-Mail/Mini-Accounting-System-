import type { DashboardRecentInvoiceItem } from '../entities/dashboard.entities.js';

export function mergeAndSortRecentInvoices(
  sales: DashboardRecentInvoiceItem[],
  purchases: DashboardRecentInvoiceItem[],
  limit = 6,
): DashboardRecentInvoiceItem[] {
  return [...sales, ...purchases]
    .sort(
      (a, b) =>
        new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime(),
    )
    .slice(0, limit);
}
