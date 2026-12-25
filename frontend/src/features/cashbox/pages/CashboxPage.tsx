import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Ban,
  Plus,
  Printer,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import {
  formatDateTime,
  formatMoney,
  parseApiError,
  toDateInputValue,
} from '../../../utils/format';
import { useAuth } from '../../auth/context/AuthContext';
import {
  SOURCE_TYPE_LABELS,
  cashboxApi,
  type ExpenseItem,
  type OtherIncomeItem,
} from '../services/cashbox-api';

type TabKey = 'overview' | 'statement' | 'expenses' | 'incomes';

export function CashboxPage() {
  const { hasPermission } = useAuth();
  const qc = useQueryClient();

  const canViewCashbox = hasPermission('cashbox.view');
  const canAdjustCashbox = hasPermission('cashbox.adjust');
  const canViewStatement = hasPermission('cashbox.statement');
  const canViewExpenses = hasPermission('expenses.view');
  const canCreateExpense = hasPermission('expenses.create');
  const canReverseExpense = hasPermission('expenses.reverse');
  const canViewIncomes = hasPermission('other_income.view');
  const canCreateIncome = hasPermission('other_income.create');
  const canReverseIncome = hasPermission('other_income.reverse');

  const [tab, setTab] = useState<TabKey>(
    canViewCashbox
      ? 'overview'
      : canViewStatement
        ? 'statement'
        : canViewExpenses
          ? 'expenses'
          : 'incomes',
  );
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Filters
  const [txDirection, setTxDirection] = useState('');
  const [txSource, setTxSource] = useState('');
  const [txSearch, setTxSearch] = useState('');
  const [stmtFrom, setStmtFrom] = useState('');
  const [stmtTo, setStmtTo] = useState(toDateInputValue());
  const [expSearch, setExpSearch] = useState('');
  const [incSearch, setIncSearch] = useState('');

  // Forms / modals
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expCatId, setExpCatId] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(toDateInputValue());
  const [expDesc, setExpDesc] = useState('');

  const [showIncomeForm, setShowIncomeForm] = useState(false);
  const [incCatId, setIncCatId] = useState('');
  const [incAmount, setIncAmount] = useState('');
  const [incDate, setIncDate] = useState(toDateInputValue());
  const [incSource, setIncSource] = useState('');
  const [incDesc, setIncDesc] = useState('');

  const [cancelTarget, setCancelTarget] = useState<{
    kind: 'expense' | 'income';
    id: string;
    label: string;
  } | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Opening balance & adjustment modals
  const [showOpeningModal, setShowOpeningModal] = useState(false);
  const [openingAmount, setOpeningAmount] = useState('');
  const [openingDate, setOpeningDate] = useState(toDateInputValue());
  const [openingDesc, setOpeningDesc] = useState('');

  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [adjustDir, setAdjustDir] = useState<'IN' | 'OUT'>('IN');
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustReason, setAdjustReason] = useState('');

  // Queries
  const cashboxesQuery = useQuery({
    queryKey: ['cashboxes'],
    queryFn: cashboxApi.listCashboxes,
    enabled: canViewCashbox || canViewStatement,
  });

  const activeCashboxId = cashboxesQuery.data?.[0]?.id ?? '';

  const balanceQuery = useQuery({
    queryKey: ['cashbox-balance', activeCashboxId],
    queryFn: () => cashboxApi.getBalance(activeCashboxId),
    enabled: Boolean(activeCashboxId) && canViewCashbox,
  });

  const txQuery = useQuery({
    queryKey: [
      'cashbox-transactions',
      activeCashboxId,
      txDirection,
      txSource,
      txSearch,
    ],
    queryFn: () =>
      cashboxApi.listTransactions(activeCashboxId, {
        direction: txDirection || undefined,
        sourceType: txSource || undefined,
        search: txSearch || undefined,
        limit: 50,
      }),
    enabled: Boolean(activeCashboxId) && canViewCashbox && tab === 'overview',
  });

  const statementQuery = useQuery({
    queryKey: ['cashbox-statement', activeCashboxId, stmtFrom, stmtTo],
    queryFn: () =>
      cashboxApi.getStatement(activeCashboxId, {
        from: stmtFrom || undefined,
        to: stmtTo || undefined,
      }),
    enabled:
      Boolean(activeCashboxId) && canViewStatement && tab === 'statement',
  });

  const expenseCategoriesQuery = useQuery({
    queryKey: ['expense-categories'],
    queryFn: () => cashboxApi.listExpenseCategories(true),
    enabled: canViewExpenses || canCreateExpense,
  });

  const expensesQuery = useQuery({
    queryKey: ['expenses', expSearch],
    queryFn: () =>
      cashboxApi.listExpenses({
        search: expSearch || undefined,
        limit: 50,
      }),
    enabled: canViewExpenses && tab === 'expenses',
  });

  const incomeCategoriesQuery = useQuery({
    queryKey: ['income-categories'],
    queryFn: () => cashboxApi.listIncomeCategories(true),
    enabled: canViewIncomes || canCreateIncome,
  });

  const incomesQuery = useQuery({
    queryKey: ['other-incomes', incSearch],
    queryFn: () =>
      cashboxApi.listOtherIncomes({
        search: incSearch || undefined,
        limit: 50,
      }),
    enabled: canViewIncomes && tab === 'incomes',
  });

  const invalidateFinancials = () => {
    void qc.invalidateQueries({ queryKey: ['cashboxes'] });
    void qc.invalidateQueries({ queryKey: ['cashbox-balance'] });
    void qc.invalidateQueries({ queryKey: ['cashbox-transactions'] });
    void qc.invalidateQueries({ queryKey: ['cashbox-statement'] });
    void qc.invalidateQueries({ queryKey: ['expenses'] });
    void qc.invalidateQueries({ queryKey: ['other-incomes'] });
  };

  const createExpenseMutation = useMutation({
    mutationFn: () =>
      cashboxApi.createExpense({
        expenseCategoryId: expCatId,
        cashboxId: activeCashboxId || undefined,
        expenseDate: `${expDate}T12:00:00Z`,
        amount: expAmount,
        description: expDesc,
        paymentMethod: 'CASH',
      }),
    onSuccess: (res) => {
      setMessage({
        type: 'success',
        text: `تم تسجيل المصروف ${res.expenseNumber} بنجاح`,
      });
      setShowExpenseForm(false);
      setExpAmount('');
      setExpDesc('');
      invalidateFinancials();
    },
    onError: (err) => {
      setMessage({ type: 'error', text: parseApiError(err) });
    },
  });

  const createIncomeMutation = useMutation({
    mutationFn: () =>
      cashboxApi.createOtherIncome({
        incomeCategoryId: incCatId,
        cashboxId: activeCashboxId || undefined,
        incomeDate: `${incDate}T12:00:00Z`,
        amount: incAmount,
        source: incSource,
        description: incDesc,
        paymentMethod: 'CASH',
      }),
    onSuccess: (res) => {
      setMessage({
        type: 'success',
        text: `تم تسجيل الإيراد ${res.incomeNumber} بنجاح`,
      });
      setShowIncomeForm(false);
      setIncAmount('');
      setIncSource('');
      setIncDesc('');
      invalidateFinancials();
    },
    onError: (err) => {
      setMessage({ type: 'error', text: parseApiError(err) });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      if (!cancelTarget) return;
      if (cancelTarget.kind === 'expense') {
        return cashboxApi.cancelExpense(cancelTarget.id, cancelReason);
      }
      return cashboxApi.cancelOtherIncome(cancelTarget.id, cancelReason);
    },
    onSuccess: () => {
      setMessage({
        type: 'success',
        text: 'تم إلغاء السجل وعكس أثره النقدي في الصندوق بنجاح',
      });
      setCancelTarget(null);
      setCancelReason('');
      invalidateFinancials();
    },
    onError: (err) => {
      setMessage({ type: 'error', text: parseApiError(err) });
    },
  });

  const openingMutation = useMutation({
    mutationFn: () =>
      cashboxApi.postOpeningBalance(activeCashboxId, {
        amount: openingAmount,
        openingDate: `${openingDate}T12:00:00Z`,
        description: openingDesc.trim() || undefined,
      }),
    onSuccess: () => {
      setMessage({
        type: 'success',
        text: 'تم تسجيل الرصيد الافتتاحي للصندوق بنجاح',
      });
      setShowOpeningModal(false);
      setOpeningAmount('');
      setOpeningDesc('');
      invalidateFinancials();
    },
    onError: (err) => {
      setMessage({ type: 'error', text: parseApiError(err) });
    },
  });

  const adjustMutation = useMutation({
    mutationFn: () =>
      cashboxApi.postAdjustment(activeCashboxId, {
        direction: adjustDir,
        amount: adjustAmount,
        reason: adjustReason.trim(),
      }),
    onSuccess: () => {
      setMessage({
        type: 'success',
        text: 'تم تسجيل تسوية الصندوق بنجاح',
      });
      setShowAdjustModal(false);
      setAdjustAmount('');
      setAdjustReason('');
      invalidateFinancials();
    },
    onError: (err) => {
      setMessage({ type: 'error', text: parseApiError(err) });
    },
  });

  const currency = balanceQuery.data?.currencyCode ?? 'YER';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <Wallet className="h-5 w-5 text-slate-700" />
            <span>الصندوق والمصروفات والإيرادات</span>
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            متابعة الرصيد النقدي الفعلي، حركات الصندوق، كشف الحساب، المصروفات
            والإيرادات الأخرى.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canAdjustCashbox && activeCashboxId && (
            <>
              <button
                type="button"
                onClick={() => setShowOpeningModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Wallet className="h-4 w-4" />
                <span>رصيد افتتاحي</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAdjustModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                <span>تسوية صندوق</span>
              </button>
            </>
          )}
          {canCreateExpense && (
            <button
              type="button"
              onClick={() => {
                setTab('expenses');
                setShowExpenseForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-700"
            >
              <Plus className="h-4 w-4" />
              <span>تسجيل مصروف</span>
            </button>
          )}
          {canCreateIncome && (
            <button
              type="button"
              onClick={() => {
                setTab('incomes');
                setShowIncomeForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              <span>تسجيل إيراد آخر</span>
            </button>
          )}
        </div>
      </div>

      {message && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm print:hidden ${
            message.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <span>{message.text}</span>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="text-xs underline"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Summary cards */}
      {balanceQuery.data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">الرصيد الافتتاحي</div>
            <div className="mt-1 text-lg font-bold text-slate-800">
              {formatMoney(balanceQuery.data.openingBalance, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
            <div className="flex items-center gap-1 text-xs text-emerald-700">
              <ArrowDownCircle className="h-3.5 w-3.5" />
              <span>إجمالي الوارد</span>
            </div>
            <div className="mt-1 text-lg font-bold text-emerald-700">
              {formatMoney(balanceQuery.data.totalIn, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
            <div className="flex items-center gap-1 text-xs text-rose-700">
              <ArrowUpCircle className="h-3.5 w-3.5" />
              <span>إجمالي الصادر</span>
            </div>
            <div className="mt-1 text-lg font-bold text-rose-700">
              {formatMoney(balanceQuery.data.totalOut, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-900 bg-slate-900 p-4 text-white shadow-sm">
            <div className="text-xs text-slate-300">الرصيد النقدي الحالي</div>
            <div className="mt-1 text-xl font-bold">
              {formatMoney(balanceQuery.data.currentBalance, currency)}
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 print:hidden">
        {canViewCashbox && (
          <TabButton
            active={tab === 'overview'}
            onClick={() => setTab('overview')}
          >
            حركات الصندوق
          </TabButton>
        )}
        {canViewStatement && (
          <TabButton
            active={tab === 'statement'}
            onClick={() => setTab('statement')}
          >
            كشف الصندوق
          </TabButton>
        )}
        {canViewExpenses && (
          <TabButton
            active={tab === 'expenses'}
            onClick={() => setTab('expenses')}
          >
            المصروفات
          </TabButton>
        )}
        {canViewIncomes && (
          <TabButton
            active={tab === 'incomes'}
            onClick={() => setTab('incomes')}
          >
            الإيرادات الأخرى
          </TabButton>
        )}
      </div>

      {/* Tab: Transactions */}
      {tab === 'overview' && canViewCashbox && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              placeholder="بحث في الوصف..."
              value={txSearch}
              onChange={(e) => setTxSearch(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
            <select
              value={txDirection}
              onChange={(e) => setTxDirection(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="">كل الاتجاهات</option>
              <option value="IN">وارد (IN)</option>
              <option value="OUT">صادر (OUT)</option>
            </select>
            <select
              value={txSource}
              onChange={(e) => setTxSource(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="">كل المصادر</option>
              {Object.entries(SOURCE_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">التاريخ</th>
                  <th className="px-3 py-2">المصدر</th>
                  <th className="px-3 py-2">الاتجاه</th>
                  <th className="px-3 py-2">المبلغ</th>
                  <th className="px-3 py-2">الرصيد بعد الحركة</th>
                  <th className="px-3 py-2">الوصف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {txQuery.isLoading && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      جارٍ التحميل...
                    </td>
                  </tr>
                )}
                {txQuery.data?.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      لا توجد حركات نقدية مطابقة.
                    </td>
                  </tr>
                )}
                {txQuery.data?.items.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 text-xs text-slate-600">
                      {formatDateTime(tx.transactionDate)}
                    </td>
                    <td className="px-3 py-2">
                      {SOURCE_TYPE_LABELS[tx.sourceType] ?? tx.sourceType}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          tx.direction === 'IN'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {tx.direction === 'IN' ? 'وارد' : 'صادر'}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-semibold">
                      {formatMoney(tx.amount, currency)}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {formatMoney(tx.balanceAfter, currency)}
                    </td>
                    <td className="px-3 py-2 text-slate-600">
                      {tx.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Statement */}
      {tab === 'statement' && canViewStatement && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs text-slate-500">من تاريخ</label>
                <input
                  type="date"
                  value={stmtFrom}
                  onChange={(e) => setStmtFrom(e.target.value)}
                  className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500">إلى تاريخ</label>
                <input
                  type="date"
                  value={stmtTo}
                  onChange={(e) => setStmtTo(e.target.value)}
                  className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
              <span>طباعة الكشف</span>
            </button>
          </div>

          {statementQuery.data && (
            <>
              <div className="grid gap-3 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-4">
                <div>
                  <span className="text-slate-500">الرصيد الافتتاحي: </span>
                  <strong>
                    {formatMoney(statementQuery.data.openingBalance, currency)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">إجمالي الوارد: </span>
                  <strong className="text-emerald-700">
                    {formatMoney(statementQuery.data.totalIn, currency)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">إجمالي الصادر: </span>
                  <strong className="text-rose-700">
                    {formatMoney(statementQuery.data.totalOut, currency)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">الرصيد الختامي: </span>
                  <strong>
                    {formatMoney(statementQuery.data.closingBalance, currency)}
                  </strong>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">التاريخ</th>
                      <th className="px-3 py-2">المصدر</th>
                      <th className="px-3 py-2">وارد</th>
                      <th className="px-3 py-2">صادر</th>
                      <th className="px-3 py-2">الرصيد التراكمي</th>
                      <th className="px-3 py-2">الوصف</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {statementQuery.data.lines.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-6 text-center text-slate-500"
                        >
                          لا توجد حركات خلال الفترة المحددة.
                        </td>
                      </tr>
                    )}
                    {statementQuery.data.lines.map((line) => (
                      <tr key={line.id}>
                        <td className="px-3 py-2 text-xs text-slate-600">
                          {formatDateTime(line.transactionDate)}
                        </td>
                        <td className="px-3 py-2">
                          {SOURCE_TYPE_LABELS[line.sourceType] ??
                            line.sourceType}
                        </td>
                        <td className="px-3 py-2 text-emerald-700">
                          {line.direction === 'IN'
                            ? formatMoney(line.amount, currency, false)
                            : '—'}
                        </td>
                        <td className="px-3 py-2 text-rose-700">
                          {line.direction === 'OUT'
                            ? formatMoney(line.amount, currency, false)
                            : '—'}
                        </td>
                        <td className="px-3 py-2 font-semibold">
                          {formatMoney(line.runningBalance, currency)}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {line.description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab: Expenses */}
      {tab === 'expenses' && canViewExpenses && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          {showExpenseForm && canCreateExpense && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createExpenseMutation.mutate();
              }}
              className="grid gap-3 rounded-lg border border-rose-200 bg-rose-50/40 p-4 sm:grid-cols-2 lg:grid-cols-5"
            >
              <div>
                <label className="block text-xs text-slate-600">التصنيف</label>
                <select
                  required
                  value={expCatId}
                  onChange={(e) => setExpCatId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                >
                  <option value="">اختر تصنيفاً</option>
                  {expenseCategoriesQuery.data
                    ?.filter((c) => c.isActive)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600">المبلغ</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600">التاريخ</label>
                <input
                  required
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="block text-xs text-slate-600">الوصف</label>
                <input
                  required
                  type="text"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="مثال: فاتورة كهرباء"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                />
              </div>
              <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
                <button
                  type="submit"
                  disabled={createExpenseMutation.isPending}
                  className="rounded-lg bg-rose-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {createExpenseMutation.isPending
                    ? 'جارٍ الحفظ...'
                    : 'حفظ المصروف'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowExpenseForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-1.5 text-sm hover:bg-white"
                >
                  إلغاء
                </button>
              </div>
            </form>
          )}

          <div className="flex items-center justify-between gap-3">
            <input
              type="text"
              placeholder="بحث برقم المصروف أو الوصف..."
              value={expSearch}
              onChange={(e) => setExpSearch(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">الرقم</th>
                  <th className="px-3 py-2">التاريخ</th>
                  <th className="px-3 py-2">التصنيف</th>
                  <th className="px-3 py-2">المبلغ</th>
                  <th className="px-3 py-2">الوصف</th>
                  <th className="px-3 py-2">الحالة</th>
                  <th className="px-3 py-2">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expensesQuery.data?.items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500">
                      لا توجد مصروفات مسجلة.
                    </td>
                  </tr>
                )}
                {expensesQuery.data?.items.map((exp: ExpenseItem) => (
                  <tr key={exp.id}>
                    <td className="px-3 py-2 font-mono text-xs">
                      {exp.expenseNumber}
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-600">
                      {formatDateTime(exp.expenseDate)}
                    </td>
                    <td className="px-3 py-2">{exp.categoryName}</td>
                    <td className="px-3 py-2 font-semibold text-rose-700">
                      {formatMoney(exp.amount, currency)}
                    </td>
                    <td className="px-3 py-2 text-slate-600">
                      {exp.description}
                      {exp.cancellationReason && (
                        <div className="text-xs text-slate-400">
                          سبب الإلغاء: {exp.cancellationReason}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          exp.status === 'POSTED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {exp.status === 'POSTED' ? 'معتمد' : 'ملغى'}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {exp.status === 'POSTED' && canReverseExpense && (
                        <button
                          type="button"
                          onClick={() =>
                            setCancelTarget({
                              kind: 'expense',
                              id: exp.id,
                              label: exp.expenseNumber,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded border border-rose-200 px-2 py-1 text-xs text-rose-700 hover:bg-rose-50"
                        >
                          <Ban className="h-3 w-3" />
                          <span>عكس</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Other Incomes */}
      {tab === 'incomes' && canViewIncomes && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          {showIncomeForm && canCreateIncome && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createIncomeMutation.mutate();
              }}
              className="grid gap-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 sm:grid-cols-2 lg:grid-cols-5"
            >
              <div>
                <label className="block text-xs text-slate-600">التصنيف</label>
                <select
                  required
                  value={incCatId}
                  onChange={(e) => setIncCatId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                >
                  <option value="">اختر تصنيفاً</option>
                  {incomeCategoriesQuery.data
                    ?.filter((c) => c.isActive)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600">المبلغ</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={incAmount}
                  onChange={(e) => setIncAmount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600">التاريخ</label>
                <input
                  required
                  type="date"
                  value={incDate}
                  onChange={(e) => setIncDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600">المصدر</label>
                <input
                  required
                  type="text"
                  value={incSource}
                  onChange={(e) => setIncSource(e.target.value)}
                  placeholder="مثال: عمولة"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600">الوصف</label>
                <input
                  required
                  type="text"
                  value={incDesc}
                  onChange={(e) => setIncDesc(e.target.value)}
                  placeholder="تفاصيل الإيراد"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                />
              </div>
              <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
                <button
                  type="submit"
                  disabled={createIncomeMutation.isPending}
                  className="rounded-lg bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {createIncomeMutation.isPending
                    ? 'جارٍ الحفظ...'
                    : 'حفظ الإيراد'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowIncomeForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-1.5 text-sm hover:bg-white"
                >
                  إلغاء
                </button>
              </div>
            </form>
          )}

          <div className="flex items-center justify-between gap-3">
            <input
              type="text"
              placeholder="بحث برقم الإيراد أو المصدر..."
              value={incSearch}
              onChange={(e) => setIncSearch(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">الرقم</th>
                  <th className="px-3 py-2">التاريخ</th>
                  <th className="px-3 py-2">التصنيف</th>
                  <th className="px-3 py-2">المصدر</th>
                  <th className="px-3 py-2">المبلغ</th>
                  <th className="px-3 py-2">الوصف</th>
                  <th className="px-3 py-2">الحالة</th>
                  <th className="px-3 py-2">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {incomesQuery.data?.items.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-500">
                      لا توجد إيرادات أخرى مسجلة.
                    </td>
                  </tr>
                )}
                {incomesQuery.data?.items.map((inc: OtherIncomeItem) => (
                  <tr key={inc.id}>
                    <td className="px-3 py-2 font-mono text-xs">
                      {inc.incomeNumber}
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-600">
                      {formatDateTime(inc.incomeDate)}
                    </td>
                    <td className="px-3 py-2">{inc.categoryName}</td>
                    <td className="px-3 py-2">{inc.source}</td>
                    <td className="px-3 py-2 font-semibold text-emerald-700">
                      {formatMoney(inc.amount, currency)}
                    </td>
                    <td className="px-3 py-2 text-slate-600">
                      {inc.description}
                      {inc.cancellationReason && (
                        <div className="text-xs text-slate-400">
                          سبب الإلغاء: {inc.cancellationReason}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          inc.status === 'POSTED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {inc.status === 'POSTED' ? 'معتمد' : 'ملغى'}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {inc.status === 'POSTED' && canReverseIncome && (
                        <button
                          type="button"
                          onClick={() =>
                            setCancelTarget({
                              kind: 'income',
                              id: inc.id,
                              label: inc.incomeNumber,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded border border-rose-200 px-2 py-1 text-xs text-rose-700 hover:bg-rose-50"
                        >
                          <Ban className="h-3 w-3" />
                          <span>عكس</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Opening Balance Modal */}
      {showOpeningModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl space-y-3">
            <h3 className="text-base font-bold text-slate-900">
              تسجيل الرصيد الافتتاحي للصندوق
            </h3>
            <p className="text-xs text-slate-500">
              يُسجل مرة واحدة فقط عند بدء تشغيل النظام.
            </p>
            <div>
              <label className="block text-xs text-slate-600">المبلغ ({currency})</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={openingAmount}
                onChange={(e) => setOpeningAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600">التاريخ</label>
              <input
                type="date"
                value={openingDate}
                onChange={(e) => setOpeningDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600">ملاحظة</label>
              <input
                type="text"
                value={openingDesc}
                onChange={(e) => setOpeningDesc(e.target.value)}
                placeholder="الرصيد النقدي الافتتاحي"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowOpeningModal(false)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={!openingAmount || openingMutation.isPending}
                onClick={() => openingMutation.mutate()}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                اعتماد الرصيد
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cashbox Adjustment Modal */}
      {showAdjustModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl space-y-3">
            <h3 className="text-base font-bold text-slate-900">
              تسوية الصندوق النقدي
            </h3>
            <div>
              <label className="block text-xs text-slate-600">الاتجاه</label>
              <select
                value={adjustDir}
                onChange={(e) => setAdjustDir(e.target.value as 'IN' | 'OUT')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              >
                <option value="IN">إيداع / زيادة (IN)</option>
                <option value="OUT">سحب / نقص (OUT)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-600">المبلغ ({currency})</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600">السبب (إلزامي)</label>
              <textarea
                rows={3}
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="مثال: تصحيح فرق الجرد النقدي"
                className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAdjustModal(false)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={
                  !adjustAmount || !adjustReason.trim() || adjustMutation.isPending
                }
                onClick={() => adjustMutation.mutate()}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                تنفيذ التسوية
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel/Reversal Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              تأكيد عكس {cancelTarget.label}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              سيتم الاحتفاظ بالسجل الأصلي بحالة «ملغى» وإنشاء حركة عكسية في
              الصندوق. سبب الإلغاء إلزامي.
            </p>
            <textarea
              required
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="اكتب سبب الإلغاء..."
              className="mt-3 w-full rounded-lg border border-slate-300 p-2 text-sm"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setCancelTarget(null);
                  setCancelReason('');
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              >
                تراجع
              </button>
              <button
                type="button"
                disabled={!cancelReason.trim() || cancelMutation.isPending}
                onClick={() => cancelMutation.mutate()}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-50"
              >
                تأكيد العكس
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
        active
          ? 'bg-slate-900 text-white'
          : 'text-slate-600 hover:bg-slate-100'
      }`}
    >
      {children}
    </button>
  );
}
