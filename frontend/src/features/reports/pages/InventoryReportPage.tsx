import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Card,
  DataTable,
  Input,
  MoneyDisplay,
  StatusBadge,
  type DataTableColumn,
} from '../../../components/ui';
import { formatQty, parseApiError } from '../../../utils/format';
import { PrintableReportLayout } from '../components/PrintableReportLayout';
import {
  getMonthStartDate,
  getTodayDate,
  ReportFilterBar,
} from '../components/ReportFilterBar';
import { useInventoryReport } from '../hooks/useReports';
import type { InventoryReportRow } from '../types/reports.types';

export function InventoryReportPage() {
  const [searchParams] = useSearchParams();
  const [from, setFrom] = useState(searchParams.get('from') ?? getMonthStartDate());
  const [to, setTo] = useState(searchParams.get('to') ?? getTodayDate());
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error } = useInventoryReport({
    from,
    to,
    search: search.trim() || undefined,
    page,
    limit: 50,
  });

  const report = data?.data;
  const summary = report?.summary;
  const currency = report?.header.currencyCode ?? 'YER';

  const columns: DataTableColumn<InventoryReportRow>[] = [
    {
      key: 'code',
      header: 'الرمز',
      render: (r) => <span className="font-mono text-xs">{r.productCode}</span>,
    },
    { key: 'name', header: 'المنتج', render: (r) => r.productName },
    {
      key: 'opening',
      header: 'رصيد أول المدة',
      render: (r) => (
        <span className="font-mono" dir="ltr">
          {formatQty(r.openingQuantity)}
        </span>
      ),
    },
    {
      key: 'in',
      header: 'وارد الفترة',
      render: (r) => (
        <span className="font-mono text-emerald-700" dir="ltr">
          +{formatQty(r.quantityIn)}
        </span>
      ),
    },
    {
      key: 'out',
      header: 'صادر الفترة',
      render: (r) => (
        <span className="font-mono text-red-700" dir="ltr">
          -{formatQty(r.quantityOut)}
        </span>
      ),
    },
    {
      key: 'closing',
      header: 'رصيد آخر المدة',
      render: (r) => (
        <span className="font-mono font-bold" dir="ltr">
          {formatQty(r.closingQuantity)} {r.unitName}
        </span>
      ),
    },
    {
      key: 'avgCost',
      header: 'متوسط التكلفة',
      render: (r) => (
        <div className="flex items-center gap-1">
          <MoneyDisplay amount={r.avgUnitCost} currency={currency} />
          {r.hasIncompleteCost && <StatusBadge label="ناقص" tone="amber" />}
        </div>
      ),
    },
    {
      key: 'value',
      header: 'القيمة الإدارية',
      render: (r) => (
        <MoneyDisplay amount={r.stockValue} currency={currency} className="font-semibold" />
      ),
    },
  ];

  return (
    <PrintableReportLayout
      title="تقرير المخزون والحركة"
      subtitle="ملخص حركة المخزون وتقييم الأرصدة بمتوسط التكلفة المرجح المتحرك"
      header={report?.header}
      disclaimer={report?.disclaimer}
      filters={
        <ReportFilterBar
          from={from}
          to={to}
          onFromChange={(v) => {
            setFrom(v);
            setPage(1);
          }}
          onToChange={(v) => {
            setTo(v);
            setPage(1);
          }}
          onReset={() => {
            setFrom(getMonthStartDate());
            setTo(getTodayDate());
            setSearch('');
            setPage(1);
          }}
        >
          <Input
            label="بحث عن منتج"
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
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card className="p-4">
              <div className="text-xs text-slate-500">عدد المنتجات</div>
              <div className="mt-1 text-xl font-bold">{summary.productCount}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">إجمالي وارد / صادر</div>
              <div className="mt-1 text-sm font-mono font-bold" dir="ltr">
                +{formatQty(summary.totalQuantityIn)} / -
                {formatQty(summary.totalQuantityOut)}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">إجمالي قيمة المخزون الإدارية</div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                <MoneyDisplay amount={summary.totalStockValue} currency={currency} />
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">منتجات منخفضة المخزون</div>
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
        errorMessage={parseApiError(error, 'تعذر تحميل تقرير المخزون')}
        emptyMessage="لا توجد منتجات لعرضها"
        page={data?.meta.page ?? 1}
        totalPages={data?.meta.totalPages ?? 1}
        total={data?.meta.total}
        onPageChange={setPage}
      />
    </PrintableReportLayout>
  );
}
