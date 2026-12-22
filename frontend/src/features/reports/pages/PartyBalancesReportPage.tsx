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
import { parseApiError } from '../../../utils/format';
import { PrintableReportLayout } from '../components/PrintableReportLayout';
import { getTodayDate, ReportFilterBar } from '../components/ReportFilterBar';
import { usePartyBalancesReport } from '../hooks/useReports';
import type { PartyBalanceReportRow } from '../types/reports.types';

export function PartyBalancesReportPage({
  kind,
}: {
  kind: 'CUSTOMER' | 'SUPPLIER';
}) {
  const isCustomer = kind === 'CUSTOMER';
  const [searchParams] = useSearchParams();
  const [asOf, setAsOf] = useState(
    searchParams.get('to') ?? searchParams.get('asOf') ?? getTodayDate(),
  );
  const [search, setSearch] = useState('');
  const [onlyWithBalance, setOnlyWithBalance] = useState(true);
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error } = usePartyBalancesReport(kind, {
    asOf,
    search: search.trim() || undefined,
    onlyWithBalance,
    page,
    limit: 50,
  });

  const report = data?.data;
  const summary = report?.summary;
  const currency = report?.header.currencyCode ?? 'YER';

  const columns: DataTableColumn<PartyBalanceReportRow>[] = [
    {
      key: 'name',
      header: isCustomer ? 'اسم العميل' : 'اسم المورد',
      render: (r) => <span className="font-medium text-slate-900">{r.partyName}</span>,
    },
    { key: 'phone', header: 'الهاتف', render: (r) => r.phone ?? '—' },
    {
      key: 'status',
      header: 'حالة الحساب',
      render: (r) =>
        r.isActive ? (
          <StatusBadge label="نشط" tone="emerald" />
        ) : (
          <StatusBadge label="معطل" tone="slate" />
        ),
    },
    {
      key: 'balance',
      header: isCustomer ? 'المستحق على العميل' : 'المستحق للمورد',
      render: (r) => (
        <MoneyDisplay
          amount={r.balance}
          currency={currency}
          className="font-semibold text-slate-900"
        />
      ),
    },
  ];

  return (
    <PrintableReportLayout
      title={isCustomer ? 'تقرير أرصدة العملاء' : 'تقرير أرصدة الموردين'}
      subtitle={
        isCustomer
          ? 'ملخص مستحقات العملاء المعتمدة المطابقة لكشوف الحساب الفردية'
          : 'ملخص مستحقات الموردين المعتمدة المطابقة لكشوف الحساب الفردية'
      }
      header={report?.header}
      filters={
        <ReportFilterBar
          onReset={() => {
            setAsOf(getTodayDate());
            setSearch('');
            setOnlyWithBalance(true);
            setPage(1);
          }}
        >
          <Input
            label="حتى تاريخ"
            type="date"
            value={asOf}
            onChange={(e) => {
              setAsOf(e.target.value);
              setPage(1);
            }}
          />
          <Input
            label="بحث بالاسم أو الهاتف"
            placeholder="ابحث..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <label className="flex items-center gap-2 self-end rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={onlyWithBalance}
              onChange={(e) => {
                setOnlyWithBalance(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>إظهار أصحاب الأرصدة غير الصفرية فقط</span>
          </label>
        </ReportFilterBar>
      }
      summary={
        summary && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Card className="p-4">
              <div className="text-xs text-slate-500">
                {isCustomer ? 'عدد العملاء' : 'عدد الموردين'}
              </div>
              <div className="mt-1 text-xl font-bold">{summary.partiesCount}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">
                {isCustomer ? 'إجمالي مستحقات العملاء' : 'إجمالي مستحقات الموردين'}
              </div>
              <div className="mt-1 text-xl font-bold text-slate-900">
                <MoneyDisplay amount={summary.totalBalance} currency={currency} />
              </div>
            </Card>
          </div>
        )
      }
    >
      <DataTable
        columns={columns}
        data={report?.rows ?? []}
        rowKey={(r) => r.partyId}
        isLoading={isLoading}
        isError={isError}
        errorMessage={parseApiError(error, 'تعذر تحميل تقرير الأرصدة')}
        emptyMessage="لا توجد أرصدة مطابقة للمعايير المحددة"
        page={data?.meta.page ?? 1}
        totalPages={data?.meta.totalPages ?? 1}
        total={data?.meta.total}
        onPageChange={setPage}
      />
    </PrintableReportLayout>
  );
}
