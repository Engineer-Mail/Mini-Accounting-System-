import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Card,
  DataTable,
  MoneyDisplay,
  Select,
  StatusBadge,
  type DataTableColumn,
} from '../../../components/ui';
import { formatDateTime, parseApiError } from '../../../utils/format';
import { PrintableReportLayout } from '../components/PrintableReportLayout';
import {
  getMonthStartDate,
  getTodayDate,
  ReportFilterBar,
} from '../components/ReportFilterBar';
import { useCashboxReport } from '../hooks/useReports';
import type { CashboxReportRow } from '../types/reports.types';

const SOURCE_LABELS: Record<string, string> = {
  OPENING_BALANCE: 'رصيد افتتاحي',
  SALES_RECEIPT: 'قبض فاتورة بيع',
  CUSTOMER_COLLECTION: 'تحصيل من عميل',
  PURCHASE_PAYMENT: 'دفع فاتورة شراء',
  SUPPLIER_PAYMENT: 'سداد لمورد',
  EXPENSE: 'مصروف',
  OTHER_INCOME: 'إيراد آخر',
  ADJUSTMENT: 'تسوية صندوق',
  REVERSAL: 'حركة عكس',
};

export function CashboxReportPage() {
  const [searchParams] = useSearchParams();
  const [from, setFrom] = useState(searchParams.get('from') ?? getMonthStartDate());
  const [to, setTo] = useState(searchParams.get('to') ?? getTodayDate());
  const [direction, setDirection] = useState<'IN' | 'OUT' | ''>('');
  const [sourceType, setSourceType] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error } = useCashboxReport({
    from,
    to,
    direction,
    sourceType,
    page,
    limit: 50,
  });

  const report = data?.data;
  const summary = report?.summary;
  const currency = report?.header.currencyCode ?? 'YER';

  const columns: DataTableColumn<CashboxReportRow>[] = [
    {
      key: 'date',
      header: 'التاريخ والوقت',
      render: (r) => formatDateTime(r.transactionDate),
    },
    {
      key: 'direction',
      header: 'الاتجاه',
      render: (r) =>
        r.direction === 'IN' ? (
          <StatusBadge label="قبض (وارد)" tone="emerald" />
        ) : (
          <StatusBadge label="صرف (صادر)" tone="red" />
        ),
    },
    {
      key: 'sourceType',
      header: 'نوع المصدر',
      render: (r) => SOURCE_LABELS[r.sourceType] ?? r.sourceType,
    },
    { key: 'description', header: 'الوصف', render: (r) => r.description },
    {
      key: 'amount',
      header: 'المبلغ',
      render: (r) => (
        <MoneyDisplay
          amount={r.amount}
          currency={currency}
          className={
            r.direction === 'IN'
              ? 'font-semibold text-emerald-700'
              : 'font-semibold text-red-700'
          }
        />
      ),
    },
    {
      key: 'balanceAfter',
      header: 'الرصيد بعد الحركة',
      render: (r) => (
        <MoneyDisplay amount={r.balanceAfter} currency={currency} className="font-semibold" />
      ),
    },
    { key: 'actor', header: 'المستخدم', render: (r) => r.createdByName ?? '—' },
  ];

  return (
    <PrintableReportLayout
      title="تقرير حركة الصندوق"
      subtitle="الرصيد الافتتاحي + المقبوضات المعتمدة − المدفوعات المعتمدة = الرصيد الختامي"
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
            setDirection('');
            setSourceType('');
            setPage(1);
          }}
        >
          <Select
            label="اتجاه الحركة"
            value={direction}
            onChange={(e) => {
              setDirection(e.target.value as 'IN' | 'OUT' | '');
              setPage(1);
            }}
          >
            <option value="">الكل</option>
            <option value="IN">مقبوضات فقط (IN)</option>
            <option value="OUT">مدفوعات فقط (OUT)</option>
          </Select>

          <Select
            label="نوع المصدر"
            value={sourceType}
            onChange={(e) => {
              setSourceType(e.target.value);
              setPage(1);
            }}
          >
            <option value="">جميع المصادر</option>
            {Object.entries(SOURCE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
        </ReportFilterBar>
      }
      summary={
        summary && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card className="p-4">
              <div className="text-xs text-slate-500">الرصيد الافتتاحي للفترة</div>
              <div className="mt-1 text-lg font-bold text-slate-800">
                <MoneyDisplay amount={summary.openingBalance} currency={currency} />
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">إجمالي المقبوضات</div>
              <div className="mt-1 text-lg font-bold text-emerald-700">
                <MoneyDisplay amount={summary.totalReceipts} currency={currency} />
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">إجمالي المدفوعات</div>
              <div className="mt-1 text-lg font-bold text-red-700">
                <MoneyDisplay amount={summary.totalPayments} currency={currency} />
              </div>
            </Card>
            <Card className="p-4 border-slate-300 bg-slate-50">
              <div className="text-xs text-slate-600">الرصيد الختامي للفترة</div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                <MoneyDisplay amount={summary.closingBalance} currency={currency} />
              </div>
            </Card>
          </div>
        )
      }
    >
      <DataTable
        columns={columns}
        data={report?.rows ?? []}
        rowKey={(r) => r.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={parseApiError(error, 'تعذر تحميل تقرير الصندوق')}
        emptyMessage="لا توجد حركات نقدية في الفترة المحددة"
        page={data?.meta.page ?? 1}
        totalPages={data?.meta.totalPages ?? 1}
        total={data?.meta.total}
        onPageChange={setPage}
      />
    </PrintableReportLayout>
  );
}
