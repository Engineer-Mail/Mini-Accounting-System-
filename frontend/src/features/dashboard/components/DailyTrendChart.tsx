import { Card, MoneyDisplay } from '../../../components/ui';
import type { DailySeriesPoint } from '../types/dashboard.types';

export function DailyTrendChart({
  series,
  currencyCode,
}: {
  series: DailySeriesPoint[];
  currencyCode: string;
}) {
  if (series.length === 0) {
    return (
      <Card className="p-5">
        <h3 className="text-sm font-bold text-slate-900">
          حركة المبيعات والمشتريات اليومية
        </h3>
        <p className="mt-6 py-8 text-center text-xs text-slate-500">
          لا توجد فواتير معتمدة لعرض الرسم البياني في الفترة المحددة.
        </p>
      </Card>
    );
  }

  const maxVal = Math.max(
    1,
    ...series.flatMap((p) => [Number(p.salesTotal), Number(p.purchasesTotal)]),
  );

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900">
          حركة المبيعات والمشتريات اليومية
        </h3>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-900" />
            المبيعات
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
            المشتريات
          </span>
        </div>
      </div>

      <div className="space-y-3 max-h-72 overflow-y-auto pl-1">
        {series.map((point) => {
          const salesPct = Math.round((Number(point.salesTotal) / maxVal) * 100);
          const purchasesPct = Math.round(
            (Number(point.purchasesTotal) / maxVal) * 100,
          );
          return (
            <div key={point.date} className="space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-mono">{point.date}</span>
                <div className="flex items-center gap-3">
                  <span>
                    مبيعات:{' '}
                    <MoneyDisplay
                      amount={point.salesTotal}
                      currency={currencyCode}
                      className="font-semibold text-slate-900"
                    />
                  </span>
                  <span>
                    مشتريات:{' '}
                    <MoneyDisplay
                      amount={point.purchasesTotal}
                      currency={currencyCode}
                      className="font-semibold text-blue-700"
                    />
                  </span>
                </div>
              </div>
              <div className="space-y-1">
                <div className="h-2 w-full rounded-full bg-slate-100">
                  <div
                    className="h-2 rounded-full bg-slate-900 transition-all"
                    style={{ width: `${salesPct}%` }}
                  />
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100">
                  <div
                    className="h-2 rounded-full bg-blue-500 transition-all"
                    style={{ width: `${purchasesPct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
