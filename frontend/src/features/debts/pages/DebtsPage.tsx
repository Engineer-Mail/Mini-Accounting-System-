import { useQuery } from '@tanstack/react-query';
import { FileText, Printer, Scale, X } from 'lucide-react';
import { useState } from 'react';
import {
  formatDateTime,
  formatMoney,
  toDateInputValue,
} from '../../../utils/format';
import { useAuth } from '../../auth/context/AuthContext';
import { debtsApi, type PartyDebtRow } from '../services/debts-api';

type TabKey = 'customers' | 'suppliers' | 'payments';

export function DebtsPage() {
  const { hasPermission } = useAuth();
  const canViewDebts = hasPermission('debts.view');
  const canViewStatement = hasPermission('parties.statement');
  const canViewPayments = hasPermission('cashbox.view');

  const [tab, setTab] = useState<TabKey>('customers');
  const [search, setSearch] = useState('');
  const [paymentType, setPaymentType] = useState('');
  const [selectedParty, setSelectedParty] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [stmtFrom, setStmtFrom] = useState('');
  const [stmtTo, setStmtTo] = useState(toDateInputValue());

  const summaryQuery = useQuery({
    queryKey: ['debts-summary'],
    queryFn: debtsApi.getSummary,
    enabled: canViewDebts,
  });

  const customerDebtsQuery = useQuery({
    queryKey: ['debts-customers', search],
    queryFn: () =>
      debtsApi.listCustomerDebts({ search: search || undefined, limit: 50 }),
    enabled: canViewDebts && tab === 'customers',
  });

  const supplierDebtsQuery = useQuery({
    queryKey: ['debts-suppliers', search],
    queryFn: () =>
      debtsApi.listSupplierDebts({ search: search || undefined, limit: 50 }),
    enabled: canViewDebts && tab === 'suppliers',
  });

  const paymentsQuery = useQuery({
    queryKey: ['payment-transactions', paymentType, search],
    queryFn: () =>
      debtsApi.listPaymentTransactions({
        transactionType: paymentType || undefined,
        search: search || undefined,
        limit: 50,
      }),
    enabled: canViewPayments && tab === 'payments',
  });

  const statementQuery = useQuery({
    queryKey: ['party-statement', selectedParty?.id, stmtFrom, stmtTo],
    queryFn: () =>
      debtsApi.getPartyStatement(selectedParty!.id, {
        from: stmtFrom || undefined,
        to: stmtTo || undefined,
      }),
    enabled: Boolean(selectedParty) && canViewStatement,
  });

  const currency = summaryQuery.data?.currencyCode ?? 'YER';

  const renderDebtsTable = (
    rows: PartyDebtRow[] | undefined,
    loading: boolean,
    label: string,
  ) => (
    <div className="overflow-x-auto">
      <table className="w-full text-right text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
          <tr>
            <th className="px-3 py-2">الاسم</th>
            <th className="px-3 py-2">الهاتف</th>
            <th className="px-3 py-2">{label}</th>
            <th className="px-3 py-2">كشف الحساب</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {loading && (
            <tr>
              <td colSpan={4} className="py-6 text-center text-slate-500">
                جارٍ التحميل...
              </td>
            </tr>
          )}
          {!loading && rows?.length === 0 && (
            <tr>
              <td colSpan={4} className="py-6 text-center text-slate-500">
                لا توجد أرصدة مستحقة حالياً.
              </td>
            </tr>
          )}
          {rows?.map((r) => (
            <tr key={r.partyId} className="hover:bg-slate-50">
              <td className="px-3 py-2 font-medium text-slate-900">{r.name}</td>
              <td className="px-3 py-2 text-slate-600">{r.phone ?? '—'}</td>
              <td className="px-3 py-2 font-semibold">
                {formatMoney(r.balance, currency)}
              </td>
              <td className="px-3 py-2">
                {canViewStatement && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedParty({ id: r.partyId, name: r.name })
                    }
                    className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-100"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>عرض الكشف</span>
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <Scale className="h-5 w-5 text-slate-700" />
          <span>الديون وكشوف الحساب</span>
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          ملخص ديون العملاء ومستحقات الموردين وسجل المقبوضات والمدفوعات.
        </p>
      </div>

      {summaryQuery.data && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
            <div className="text-xs text-amber-800">
              إجمالي ديون العملاء ({summaryQuery.data.customerDebtorsCount})
            </div>
            <div className="mt-1 text-lg font-bold text-amber-800">
              {formatMoney(summaryQuery.data.totalReceivables, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
            <div className="text-xs text-rose-800">
              إجمالي مستحقات الموردين ({summaryQuery.data.supplierCreditorsCount}
              )
            </div>
            <div className="mt-1 text-lg font-bold text-rose-800">
              {formatMoney(summaryQuery.data.totalPayables, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-900 bg-slate-900 p-4 text-white shadow-sm">
            <div className="text-xs text-slate-300">الصافي (لنا - علينا)</div>
            <div className="mt-1 text-lg font-bold">
              {formatMoney(summaryQuery.data.netPosition, currency)}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('customers')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            tab === 'customers'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          ديون العملاء
        </button>
        <button
          type="button"
          onClick={() => setTab('suppliers')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            tab === 'suppliers'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          مستحقات الموردين
        </button>
        {canViewPayments && (
          <button
            type="button"
            onClick={() => setTab('payments')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'payments'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            المقبوضات والمدفوعات
          </button>
        )}
      </div>

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            placeholder="بحث..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
          {tab === 'payments' && (
            <select
              value={paymentType}
              onChange={(e) => setPaymentType(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="">الكل</option>
              <option value="RECEIPT">سند قبض</option>
              <option value="PAYMENT">سند صرف</option>
            </select>
          )}
        </div>

        {tab === 'customers' &&
          renderDebtsTable(
            customerDebtsQuery.data?.items,
            customerDebtsQuery.isLoading,
            'المبلغ المستحق على العميل',
          )}

        {tab === 'suppliers' &&
          renderDebtsTable(
            supplierDebtsQuery.data?.items,
            supplierDebtsQuery.isLoading,
            'المبلغ المستحق للمورد',
          )}

        {tab === 'payments' && canViewPayments && (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">رقم السند</th>
                  <th className="px-3 py-2">النوع</th>
                  <th className="px-3 py-2">التاريخ</th>
                  <th className="px-3 py-2">الطرف</th>
                  <th className="px-3 py-2">المبلغ</th>
                  <th className="px-3 py-2">التخصيص</th>
                  <th className="px-3 py-2">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paymentsQuery.data?.items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500">
                      لا توجد سندات قبض أو صرف.
                    </td>
                  </tr>
                )}
                {paymentsQuery.data?.items.map((p) => (
                  <tr key={p.id}>
                    <td className="px-3 py-2 font-mono text-xs">
                      {p.transactionNumber}
                    </td>
                    <td className="px-3 py-2">
                      {p.transactionType === 'RECEIPT' ? 'قبض' : 'صرف'}
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-600">
                      {formatDateTime(p.transactionDate)}
                    </td>
                    <td className="px-3 py-2">{p.partyName}</td>
                    <td className="px-3 py-2 font-semibold">
                      {formatMoney(p.amount, currency)}
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-600">
                      {p.allocations
                        .map(
                          (a) =>
                            `${a.invoiceNumber ?? ''} (${formatMoney(a.allocatedAmount, currency, false)})`,
                        )
                        .join('، ') || '—'}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          p.status === 'POSTED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {p.status === 'POSTED' ? 'معتمد' : 'ملغى'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Party Statement Modal */}
      {selectedParty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  كشف حساب: {selectedParty.name}
                </h3>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>طباعة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedParty(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-3 print:hidden">
              <div>
                <label className="block text-xs text-slate-500">من تاريخ</label>
                <input
                  type="date"
                  value={stmtFrom}
                  onChange={(e) => setStmtFrom(e.target.value)}
                  className="mt-1 rounded-lg border border-slate-300 px-2 py-1 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500">إلى تاريخ</label>
                <input
                  type="date"
                  value={stmtTo}
                  onChange={(e) => setStmtTo(e.target.value)}
                  className="mt-1 rounded-lg border border-slate-300 px-2 py-1 text-sm"
                />
              </div>
            </div>

            {statementQuery.data && (
              <div className="mt-4 space-y-3">
                <div className="grid gap-3 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-3">
                  <div>
                    مدين (على العميل) ختامي:{' '}
                    <strong>
                      {formatMoney(
                        statementQuery.data.closingReceivable,
                        currency,
                      )}
                    </strong>
                  </div>
                  <div>
                    دائن (للمورد) ختامي:{' '}
                    <strong>
                      {formatMoney(statementQuery.data.closingPayable, currency)}
                    </strong>
                  </div>
                  <div>
                    الصافي:{' '}
                    <strong>
                      {formatMoney(statementQuery.data.netBalance, currency)}
                    </strong>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-right text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2">التاريخ</th>
                        <th className="px-3 py-2">الوصف</th>
                        <th className="px-3 py-2">تغير الذمة المدينة</th>
                        <th className="px-3 py-2">تغير الذمة الدائنة</th>
                        <th className="px-3 py-2">الرصيد التراكمي</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {statementQuery.data.lines.length === 0 && (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-6 text-center text-slate-500"
                          >
                            لا توجد حركات خلال الفترة المحددة.
                          </td>
                        </tr>
                      )}
                      {statementQuery.data.lines.map((line) => (
                        <tr key={line.id}>
                          <td className="px-3 py-2 text-xs text-slate-600">
                            {formatDateTime(line.entryDate)}
                          </td>
                          <td className="px-3 py-2 text-slate-700">
                            {line.description}
                          </td>
                          <td className="px-3 py-2">
                            {formatMoney(line.receivableDelta, currency, false)}
                          </td>
                          <td className="px-3 py-2">
                            {formatMoney(line.payableDelta, currency, false)}
                          </td>
                          <td className="px-3 py-2 font-semibold">
                            {formatMoney(line.runningReceivable, currency, false)}{' '}
                            / {formatMoney(line.runningPayable, currency, false)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
