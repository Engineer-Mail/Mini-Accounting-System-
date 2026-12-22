import { useState } from 'react';
import {
  Card,
  DataTable,
  Input,
  StatusBadge,
  type DataTableColumn,
} from '../../../components/ui';
import { formatQty, parseApiError } from '../../../utils/format';
import { PrintableReportLayout } from '../components/PrintableReportLayout';
import { ReportFilterBar } from '../components/ReportFilterBar';
import { useLowStockReport } from '../hooks/useReports';
import type { LowStockReportRow } from '../types/reports.types';

export function LowStockReportPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error } = useLowStockReport({
    search: search.trim() || undefined,
    page,
    limit: 50,
  });

  const report = data?.data;
  const summary = report?.summary;

  const columns: DataTableColumn<LowStockReportRow>[] = [
    {
      key: 'code',
      header: 'رمز المنتج',
      render: (r) => <span className="font-mono text-xs">{r.productCode}</span>,
    },
    { key: 'name', header: 'اسم المنتج', render: (r) => r.productName },
    { key: 'category', header: 'التصنيف', render: (r) => r.categoryName ?? '—' },
    {
      key: 'current',
      header: 'الكمية الحالية',
      render: (r) => (
        <span className="font-mono font-bold text-red-700" dir="ltr">
          {formatQty(r.currentQuantity)} {r.unitName}
        </span>
      ),
    },
    {
      key: 'reorder',
      header: 'حد إعادة الطلب',
      render: (r) => (
        <span className="font-mono" dir="ltr">
          {formatQty(r.reorderLevel)}
        </span>
      ),
    },
    {
      key: 'shortfall',
      header: 'النقص',
      render: (r) => (
        <span className="font-mono font-semibold text-amber-700" dir="ltr">
          {formatQty(r.shortfall)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'الحالة',
      render: (r) =>
        r.status === 'OUT_OF_STOCK' ? (
          <StatusBadge label="نفد المخزون" tone="red" />
        ) : (
          <StatusBadge label="تحت حد الطلب" tone="amber" />
        ),
    },
  ];

  return (
    <PrintableReportLayout
      title="تقرير المنتجات منخفضة المخزون"
      subtitle="المنتجات النشطة التي تساوي كميتها حد إعادة الطلب أو تقل عنه"
      header={report?.header}
      filters={
        <ReportFilterBar
          onReset={() => {
            setSearch('');
            setPage(1);
          }}
        >
          <Input
            label="بحث"
            placeholder="اسم المنتج أو الرمز..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </ReportFilterBar>
      }
      summary={
        summary && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card className="p-4">
              <div className="text-xs text-slate-500">إجمالي التنبيهات</div>
              <div className="mt-1 text-xl font-bold">{summary.totalAlerts}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">منتجات نافدة تماماً</div>
              <div className="mt-1 text-xl font-bold text-red-700">
                {summary.outOfStockCount}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">منتجات تحت حد الطلب</div>
              <div className="mt-1 text-xl font-bold text-amber-700">
                {summary.lowStockCount}
              </div>
            </Card>
          </div>
        )
      }
    >
      <DataTable
        columns={columns}
        data={report?.rows ?? []}
        rowKey={(r) => r.productId}
        isLoading={isLoading}
        isError={isError}
        errorMessage={parseApiError(error, 'تعذر تحميل التقرير')}
        emptyMessage="لا توجد نواقص مخزون حالياً"
        page={data?.meta.page ?? 1}
        totalPages={data?.meta.totalPages ?? 1}
        total={data?.meta.total}
        onPageChange={setPage}
      />
    </PrintableReportLayout>
  );
}
