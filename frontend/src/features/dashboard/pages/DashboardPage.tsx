import {
  AlertTriangle,
  Boxes,
  Building2,
  Receipt,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  Users,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
  DocumentStatusBadge,
  MoneyDisplay,
  PageHeader,
  StatusBadge,
} from '../../../components/ui';
import { formatDate, formatQty, parseApiError } from '../../../utils/format';
import { useAuth } from '../../auth/context/AuthContext';
import {
  getMonthStartDate,
  getTodayDate,
  ReportFilterBar,
} from '../../reports/components/ReportFilterBar';
import { DailyTrendChart } from '../components/DailyTrendChart';
import { useDashboardSummary } from '../hooks/useDashboard';

export function DashboardPage() {
  const { hasPermission } = useAuth();
  const [from, setFrom] = useState(getMonthStartDate());
  const [to, setTo] = useState(getTodayDate());

  const { data, isLoading, isError, error, refetch, isFetching } =
    useDashboardSummary({ from, to });

  const canViewReports = hasPermission('reports.view');
  const querySuffix = `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
  const currency = data?.currencyCode ?? 'YER';

  const kpiCards = data
    ? [
        {
          label: `صافي المبيعات (${data.kpis.salesCount})`,
          value: <MoneyDisplay amount={data.kpis.salesTotal} currency={currency} />,
          icon: ShoppingCart,
          accent: 'bg-blue-50 text-blue-700',
          to: canViewReports ? `/reports/sales${querySuffix}` : undefined,
        },
        {
          label: `صافي المشتريات (${data.kpis.purchasesCount})`,
          value: (
            <MoneyDisplay amount={data.kpis.purchasesTotal} currency={currency} />
          ),
          icon: ShoppingBag,
          accent: 'bg-indigo-50 text-indigo-700',
          to: canViewReports ? `/reports/purchases${querySuffix}` : undefined,
        },
        {
          label: 'إجمالي المصروفات',
          value: (
            <MoneyDisplay amount={data.kpis.expensesTotal} currency={currency} />
          ),
          icon: Receipt,
          accent: 'bg-rose-50 text-rose-700',
          to: canViewReports
            ? `/reports/expenses-incomes${querySuffix}`
            : undefined,
        },
        {
          label: 'رصيد الصندوق',
          value: (
            <MoneyDisplay amount={data.kpis.cashboxBalance} currency={currency} />
          ),
          icon: Wallet,
          accent: 'bg-teal-50 text-teal-700',
          to: canViewReports ? `/reports/cashbox${querySuffix}` : undefined,
        },
        {
          label: 'ديون العملاء (لصالح المتجر)',
          value: (
            <MoneyDisplay
              amount={data.kpis.customerReceivables}
              currency={currency}
            />
          ),
          icon: Users,
          accent: 'bg-emerald-50 text-emerald-700',
          to: canViewReports
            ? `/reports/customer-balances?to=${encodeURIComponent(to)}`
            : undefined,
        },
        {
          label: 'ديون الموردين (على المتجر)',
          value: (
            <MoneyDisplay amount={data.kpis.supplierPayables} currency={currency} />
          ),
          icon: Building2,
          accent: 'bg-purple-50 text-purple-700',
          to: canViewReports
            ? `/reports/supplier-balances?to=${encodeURIComponent(to)}`
            : undefined,
        },
        {
          label: 'قيمة المخزون الإدارية',
          value: (
            <MoneyDisplay
              amount={data.kpis.inventoryValuation}
              currency={currency}
            />
          ),
          icon: Boxes,
          accent: 'bg-slate-100 text-slate-700',
          to: canViewReports ? `/reports/inventory${querySuffix}` : undefined,
        },
        {
          label: 'تنبيهات نواقص المخزون',
          value: (
            <span className="text-2xl font-bold text-amber-700">
              {data.kpis.lowStockProductsCount}
            </span>
          ),
          icon: AlertTriangle,
          accent: 'bg-amber-50 text-amber-700',
          to: hasPermission('inventory.low_stock')
            ? '/inventory/low-stock'
            : canViewReports
              ? '/reports/low-stock'
              : undefined,
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="لوحة المعلومات"
        subtitle={
          data
            ? `${data.storeName} · جميع الأرقام مطابقة تماماً للتقارير التفصيلية لنفس الفترة`
            : 'ملخص الأداء المالي والتشغيلي للمتجر'
        }
        actions={
          <Button
            variant="secondary"
            icon={<RefreshCw className="h-4 w-4" />}
            isLoading={isFetching}
            onClick={() => void refetch()}
          >
            تحديث المؤشرات
          </Button>
        }
      />

      <ReportFilterBar
        from={from}
        to={to}
        onFromChange={setFrom}
        onToChange={setTo}
        onReset={() => {
          setFrom(getMonthStartDate());
          setTo(getTodayDate());
        }}
      />

      {isLoading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <Card key={idx} className="h-24 animate-pulse bg-slate-100/70 p-4">
              <div className="h-3 w-24 rounded bg-slate-200" />
              <div className="mt-4 h-6 w-32 rounded bg-slate-200" />
            </Card>
          ))}
        </div>
      )}

      {isError && (
        <Card className="p-6 text-center text-red-600 space-y-3">
          <p>{parseApiError(error, 'تعذر تحميل مؤشرات لوحة المعلومات')}</p>
          <Button variant="secondary" onClick={() => void refetch()}>
            إعادة المحاولة
          </Button>
        </Card>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              const inner = (
                <Card className="h-full p-4 transition-all hover:border-slate-300 hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-500">
                        {card.label}
                      </div>
                      <div className="mt-2 text-lg font-bold text-slate-900">
                        {card.value}
                      </div>
                    </div>
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                </Card>
              );
              return card.to ? (
                <Link key={card.label} to={card.to} className="block">
                  {inner}
                </Link>
              ) : (
                <div key={card.label}>{inner}</div>
              );
            })}
          </div>

          <DailyTrendChart series={data.dailySeries} currencyCode={currency} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Low Stock Alerts Preview */}
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  أبرز نواقص المخزون
                </h3>
                {hasPermission('inventory.low_stock') && (
                  <Link
                    to="/inventory/low-stock"
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    عرض الكل
                  </Link>
                )}
              </div>
              {data.lowStockPreview.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  جميع المنتجات فوق حد إعادة الطلب حالياً.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.lowStockPreview.map((item) => (
                    <div
                      key={item.productId}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div>
                        <div className="font-medium text-slate-900">
                          {item.productName}
                        </div>
                        <div className="text-xs text-slate-500">
                          الحد: {formatQty(item.reorderLevel)} {item.unitName}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-red-700" dir="ltr">
                          {formatQty(item.currentQuantity)}
                        </span>
                        <StatusBadge
                          label={item.status === 'OUT_OF_STOCK' ? 'نفد' : 'منخفض'}
                          tone={item.status === 'OUT_OF_STOCK' ? 'red' : 'amber'}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Recent Posted Invoices */}
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  أحدث الفواتير المعتمدة في الفترة
                </h3>
              </div>
              {data.recentInvoices.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  لا توجد فواتير معتمدة في الفترة المحددة.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.recentInvoices.map((inv) => (
                    <Link
                      key={`${inv.kind}-${inv.id}`}
                      to={
                        inv.kind === 'SALE'
                          ? `/sales/${inv.id}`
                          : `/purchases/${inv.id}`
                      }
                      className="flex items-center justify-between py-2.5 text-sm hover:bg-slate-50 rounded px-1"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <StatusBadge
                            label={inv.kind === 'SALE' ? 'بيع' : 'شراء'}
                            tone={inv.kind === 'SALE' ? 'blue' : 'indigo'}
                          />
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {inv.invoiceNumber}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {inv.partyName} · {formatDate(inv.invoiceDate)}
                        </div>
                      </div>
                      <div className="text-left">
                        <div className="font-semibold text-slate-900">
                          <MoneyDisplay
                            amount={inv.totalAmount}
                            currency={currency}
                          />
                        </div>
                        <div className="mt-0.5">
                          <DocumentStatusBadge status={inv.paymentState} />
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
