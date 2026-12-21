import type { ReactNode } from 'react';
import { formatMoney } from '../../utils/format';

export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{title}</h2>
        {subtitle && (
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export type BadgeTone =
  | 'slate'
  | 'emerald'
  | 'amber'
  | 'red'
  | 'blue'
  | 'indigo';

const BADGE_CLASSES: Record<BadgeTone, string> = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
};

export function StatusBadge({
  label,
  tone = 'slate',
}: {
  label: string;
  tone?: BadgeTone;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${BADGE_CLASSES[tone]}`}
    >
      {label}
    </span>
  );
}

export function DocumentStatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'DRAFT':
      return <StatusBadge label="مسودة" tone="slate" />;
    case 'POSTED':
      return <StatusBadge label="معتمد" tone="emerald" />;
    case 'CANCELLED':
      return <StatusBadge label="ملغى / معكوس" tone="red" />;
    case 'PAID':
      return <StatusBadge label="مدفوع بالكامل" tone="emerald" />;
    case 'PARTIALLY_PAID':
      return <StatusBadge label="مدفوع جزئياً" tone="amber" />;
    case 'UNPAID':
      return <StatusBadge label="غير مدفوع" tone="red" />;
    case 'COMPLETED':
      return <StatusBadge label="مكتمل" tone="emerald" />;
    case 'FAILED':
      return <StatusBadge label="فشل" tone="red" />;
    case 'PENDING':
      return <StatusBadge label="قيد التنفيذ" tone="blue" />;
    default:
      return <StatusBadge label={status} tone="slate" />;
  }
}

export function MoneyDisplay({
  amount,
  currency = 'YER',
  includeCurrency = true,
  className = '',
}: {
  amount: string | number | null | undefined;
  currency?: string;
  includeCurrency?: boolean;
  className?: string;
}) {
  return (
    <span className={`font-mono tabular-nums ${className}`} dir="ltr">
      {formatMoney(amount, currency, includeCurrency)}
    </span>
  );
}
