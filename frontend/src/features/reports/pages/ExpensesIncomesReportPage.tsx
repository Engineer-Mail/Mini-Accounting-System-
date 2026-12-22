import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Card,
  DataTable,
  Input,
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
import { useExpensesIncomesReport } from '../hooks/useReports';
import type { ExpensesIncomeReportRow } from '../types/reports.types';

export function ExpensesIncomesReportPage() {
  const [searchParams] = useSearchParams();
  const [from, setFrom] = useState(searchParams.get('from') ?? getMonthStartDate());
  const [to, setTo] = useState(searchParams.get('to') ?? getTodayDate());
  const [type, setType] = useState<'ALL' | 'EXPENSE' | 'OTHER_INCOME'>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error } = useExpensesIncomesReport({
    from,
    to,
    type,
    search: search.trim() || undefined,
    page,
    limit: 50,
  });

  const report = data?.data;
  const summary = report?.summary;
  const currency = report?.header.currencyCode ?? 'YER';

  const columns: DataTableColumn<ExpensesIncomeReportRow>[] = [
    { key: 'date', header: 'التاريخ', render: (r) => formatDateTime(r.date) },
    {
      key: 'type',
      header: 'النوع',
      render: (r) =>
        r.type === 'EXPENSE' ? (
          <StatusBadge label="مصروف" tone="red" />
        ) : (
          <StatusBadge label="إيراد آخر" tone="emerald" />
        ),
    },
    { key: 'description', header: 'الوصف / البيان', render: (r) => r.description },
    {
      key: 'amount',
      header: 'المبلغ',
      render: (r) => (
        <MoneyDisplay
          amount={r.amount}
          currency={currency}
          className={
            r.type === 'EXPENSE'
              ? 'font-semibold text-red-700'
              : 'font-semibold text-emerald-700'
          }
        />
      ),
    },
    { key: 'actor', header: 'المستخدم', render: (r) => r.createdByName ?? '—' },
  ];

  return (
    <PrintableReportLayout
      title="تقرير المصروفات والإيرادات الأخرى"
      subtitle="المصروفات والإيرادات النقدية غير الناتجة عن المبيعات المطابقة للصندوق"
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
            setType('ALL');
            setSearch('');
            setPage(1);
          }}
        >
          <Select
            label="النوع"
            value={type}
            onChange={(e) => {
              setType(e.target.value as 'ALL' | 'EXPENSE' | 'OTHER_INCOME');
              setPage(1);
            }}
          >
            <option value="ALL">الكل (مصروفات وإيرادات)</option>
            <option value="EXPENSE">المصروفات فقط</option>
            <option value="OTHER_INCOME">الإيرادات الأخرى فقط</option>
          </Select>

          <Input
            label="بحث في الوصف"
            placeholder="ابحث بالوصف..."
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
              <div className="text-xs text-slate-500">
                إجمالي المصروفات ({summary.expenseCount})
              </div>
              <div className="mt-1 text-lg font-bold text-red-700">
                <MoneyDisplay amount={summary.totalExpenses} currency={currency} />
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">
                إجمالي الإيرادات الأخرى ({summary.otherIncomeCount})
              </div>
              <div className="mt-1 text-lg font-bold text-emerald-700">
                <MoneyDisplay amount={summary.totalOtherIncome} currency={currency} />
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">الصافي</div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                <MoneyDisplay amount={summary.netFlow} currency={currency} />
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
        errorMessage={parseApiError(error, 'تعذر تحميل التقرير')}
        emptyMessage="لا توجد مصروفات أو إيرادات أخرى في الفترة المحددة"
        page={data?.meta.page ?? 1}
        totalPages={data?.meta.totalPages ?? 1}
        total={data?.meta.total}
        onPageChange={setPage}
      />
    </PrintableReportLayout>
  );
}
