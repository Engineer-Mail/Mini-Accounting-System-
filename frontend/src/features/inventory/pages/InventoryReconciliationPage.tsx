import { CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import {
  Button,
  Card,
  DataTable,
  PageHeader,
  StatusBadge,
  type DataTableColumn,
} from '../../../components/ui';
import { formatDateTime, formatQty, parseApiError } from '../../../utils/format';
import { InventorySubNav } from '../components/InventorySubNav';
import { useInventoryReconciliation } from '../hooks/useInventory';
import type { InventoryReconciliationRow } from '../types/inventory.types';

export function InventoryReconciliationPage() {
  const { data, isLoading, isError, error, refetch, isFetching } =
    useInventoryReconciliation();

  const columns: DataTableColumn<InventoryReconciliationRow>[] = [
    {
      key: 'code',
      header: 'رمز المنتج',
      render: (r) => <span className="font-mono text-xs">{r.productCode}</span>,
    },
    {
      key: 'name',
      header: 'اسم المنتج',
      render: (r) => <span className="font-medium">{r.productName}</span>,
    },
    {
      key: 'recorded',
      header: 'الرصيد المسجل',
      render: (r) => (
        <span className="font-mono" dir="ltr">
          {formatQty(r.recordedQuantity)} {r.unitName}
        </span>
      ),
    },
    {
      key: 'ledger',
      header: 'مجموع سجل الحركات',
      render: (r) => (
        <span className="font-mono" dir="ltr">
          {formatQty(r.ledgerQuantity)} {r.unitName}
        </span>
      ),
    },
    {
      key: 'diff',
      header: 'الفرق',
      render: (r) => (
        <span
          className={`font-mono font-semibold ${
            r.isReconciled ? 'text-emerald-700' : 'text-red-700'
          }`}
          dir="ltr"
        >
          {formatQty(r.difference)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'المطابقة',
      render: (r) =>
        r.isReconciled ? (
          <StatusBadge label="متطابق" tone="emerald" />
        ) : (
          <StatusBadge label="يوجد فرق" tone="red" />
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="مطابقة أرصدة المخزون"
        subtitle="التحقق من تطابق الأرصدة الحالية مع مجموع حركات المخزون المعتمدة"
        actions={
          <Button
            variant="secondary"
            icon={<RefreshCw className="h-4 w-4" />}
            isLoading={isFetching}
            onClick={() => void refetch()}
          >
            إعادة الفحص
          </Button>
        }
      />

      <InventorySubNav />

      {data && (
        <Card
          className={`p-4 ${
            data.isFullyReconciled
              ? 'border-emerald-200 bg-emerald-50/70'
              : 'border-red-200 bg-red-50/70'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {data.isFullyReconciled ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-700" />
              ) : (
                <XCircle className="h-5 w-5 text-red-700" />
              )}
              <div>
                <div className="text-sm font-bold text-slate-900">
                  {data.isFullyReconciled
                    ? 'جميع أرصدة المنتجات متطابقة تماماً مع سجل الحركات'
                    : `تم اكتشاف فروقات في ${data.discrepancyCount} منتج(ات)`}
                </div>
                <div className="text-xs text-slate-600">
                  آخر فحص: {formatDateTime(data.checkedAt)} · إجمالي المنتجات:{' '}
                  {data.totalProducts} · متطابقة: {data.reconciledCount}
                </div>
              </div>
            </div>
          </div>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={data?.rows ?? []}
        rowKey={(r) => r.productId}
        isLoading={isLoading}
        isError={isError}
        errorMessage={parseApiError(error, 'تعذر إجراء مطابقة المخزون')}
        emptyMessage="لا توجد منتجات للفحص"
      />
    </div>
  );
}
