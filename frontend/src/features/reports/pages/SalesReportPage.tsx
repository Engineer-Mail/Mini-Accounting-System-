import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Card,
  DataTable,
  DocumentStatusBadge,
  MoneyDisplay,
  Select,
  type DataTableColumn,
} from '../../../components/ui';
import { formatDate, parseApiError } from '../../../utils/format';
import { fetchActiveParties, fetchActiveProducts } from '../../shared/lookups-api';
import { PrintableReportLayout } from '../components/PrintableReportLayout';
import {
  getMonthStartDate,
  getTodayDate,
  ReportFilterBar,
} from '../components/ReportFilterBar';
import { useSalesReport } from '../hooks/useReports';
import type { SalesReportRow } from '../types/reports.types';

export function SalesReportPage() {
  const [searchParams] = useSearchParams();
  const [from, setFrom] = useState(searchParams.get('from') ?? getMonthStartDate());
  const [to, setTo] = useState(searchParams.get('to') ?? getTodayDate());
  const [customerId, setCustomerId] = useState('');
  const [productId, setProductId] = useState('');
  const [includeCancelled, setIncludeCancelled] = useState(false);
  const [page, setPage] = useState(1);

  const { data: customers = [] } = useQuery({
    queryKey: ['lookups', 'customers'],
    queryFn: () => fetchActiveParties('CUSTOMER'),
  });
  const { data: products = [] } = useQuery({
    queryKey: ['lookups', 'products'],
    queryFn: () => fetchActiveProducts(),
  });

  const { data, isLoading, isError, error } = useSalesReport({
    from,
    to,
    customerId: customerId || undefined,
    productId: productId || undefined,
    includeCancelled,
    page,
    limit: 50,
  });

  const report = data?.data;
  const summary = report?.summary;
  const currency = report?.header.currencyCode ?? 'YER';

  const columns: DataTableColumn<SalesReportRow>[] = [
    {
      key: 'number',
      header: 'رقم الفاتورة',
      render: (r) => (
        <Link
          to={`/sales/${r.invoiceId}`}
          className="font-mono text-xs font-semibold text-blue-700 hover:underline"
        >
          {r.invoiceNumber}
        </Link>
      ),
    },
    { key: 'date', header: 'التاريخ', render: (r) => formatDate(r.invoiceDate) },
    { key: 'customer', header: 'العميل', render: (r) => r.customerName },
    {
      key: 'subtotal',
      header: 'المجموع الفرعي',
      render: (r) => <MoneyDisplay amount={r.subtotal} currency={currency} />,
    },
    {
      key: 'discount',
      header: 'الخصم',
      render: (r) => <MoneyDisplay amount={r.discountAmount} currency={currency} />,
    },
    {
      key: 'total',
      header: 'الصافي',
      render: (r) => (
        <MoneyDisplay amount={r.totalAmount} currency={currency} className="font-semibold" />
      ),
    },
    {
      key: 'paid',
      header: 'المحصّل',
      render: (r) => (
        <MoneyDisplay amount={r.paidAmount} currency={currency} className="text-emerald-700" />
      ),
    },
    {
      key: 'remaining',
      header: 'المتبقي',
      render: (r) => (
        <MoneyDisplay
          amount={r.remainingAmount}
          currency={currency}
          className={Number(r.remainingAmount) > 0 ? 'text-amber-700 font-semibold' : ''}
        />
      ),
    },
    {
      key: 'paymentState',
      header: 'حالة السداد',
      render: (r) => <DocumentStatusBadge status={r.paymentState} />,
    },
  ];

  return (
    <PrintableReportLayout
      title="تقرير المبيعات"
      subtitle="صافي فواتير المبيعات المعتمدة فقط مع استبعاد المسودات والملغاة من الإجمالي"
      header={report?.header}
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
            setCustomerId('');
            setProductId('');
            setIncludeCancelled(false);
            setPage(1);
          }}
        >
          <Select
            label="العميل"
            value={customerId}
            onChange={(e) => {
              setCustomerId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">جميع العملاء</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>

          <Select
            label="المنتج"
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">جميع المنتجات</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.code})
              </option>
            ))}
          </Select>

          <label className="flex items-center gap-2 self-end rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={includeCancelled}
              onChange={(e) => setIncludeCancelled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>إظهار الفواتير الملغاة (قسم منفصل للمراجعة)</span>
          </label>
        </ReportFilterBar>
      }
      summary={
        summary && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Card className="p-4">
              <div className="text-xs text-slate-500">عدد الفواتير المعتمدة</div>
              <div className="mt-1 text-xl font-bold">{summary.invoiceCount}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">صافي المبيعات</div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                <MoneyDisplay amount={summary.netSalesTotal} currency={currency} />
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">إجمالي الخصومات</div>
              <div className="mt-1 text-lg font-bold text-slate-700">
                <MoneyDisplay amount={summary.totalDiscount} currency={currency} />
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">المبالغ المحصّلة</div>
              <div className="mt-1 text-lg font-bold text-emerald-700">
                <MoneyDisplay amount={summary.totalCollected} currency={currency} />
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">المتبقي (آجل)</div>
              <div className="mt-1 text-lg font-bold text-amber-700">
                <MoneyDisplay amount={summary.totalOutstanding} currency={currency} />
              </div>
            </Card>
          </div>
        )
      }
    >
      <DataTable
        columns={columns}
        data={report?.rows ?? []}
        rowKey={(r) => r.invoiceId}
        isLoading={isLoading}
        isError={isError}
        errorMessage={parseApiError(error, 'تعذر تحميل تقرير المبيعات')}
        emptyMessage="لا توجد فواتير مبيعات معتمدة في الفترة المحددة"
        page={data?.meta.page ?? 1}
        totalPages={data?.meta.totalPages ?? 1}
        total={data?.meta.total}
        onPageChange={setPage}
      />

      {includeCancelled && report?.cancelledRows && report.cancelledRows.length > 0 && (
        <div className="space-y-2 pt-2">
          <h3 className="text-sm font-bold text-red-700">
            الفواتير الملغاة / المعكوسة ({summary?.cancelledCount ?? 0} — مستبعدة من صافي المبيعات)
          </h3>
          <DataTable
            columns={[
              ...columns.slice(0, 3),
              {
                key: 'total',
                header: 'المبلغ الملغى',
                render: (r) => <MoneyDisplay amount={r.totalAmount} currency={currency} />,
              },
              {
                key: 'reason',
                header: 'سبب الإلغاء',
                render: (r) => r.cancellationReason ?? '—',
              },
            ]}
            data={report.cancelledRows}
            rowKey={(r) => r.invoiceId}
          />
        </div>
      )}
    </PrintableReportLayout>
  );
}
