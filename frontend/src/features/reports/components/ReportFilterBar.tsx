import type { ReactNode } from 'react';
import { Button, Card, Input } from '../../../components/ui';
import { toDateInputValue } from '../../../utils/format';

export function getMonthStartDate(): string {
  const now = new Date();
  return toDateInputValue(new Date(now.getFullYear(), now.getMonth(), 1));
}

export function getTodayDate(): string {
  return toDateInputValue(new Date());
}

interface ReportFilterBarProps {
  from?: string;
  to?: string;
  onFromChange?: (value: string) => void;
  onToChange?: (value: string) => void;
  onReset?: () => void;
  children?: ReactNode;
}

export function ReportFilterBar({
  from,
  to,
  onFromChange,
  onToChange,
  onReset,
  children,
}: ReportFilterBarProps) {
  const applyPreset = (preset: 'today' | 'week' | 'month' | 'prevMonth') => {
    if (!onFromChange || !onToChange) return;
    const now = new Date();
    if (preset === 'today') {
      const today = toDateInputValue(now);
      onFromChange(today);
      onToChange(today);
    } else if (preset === 'week') {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      onFromChange(toDateInputValue(start));
      onToChange(toDateInputValue(now));
    } else if (preset === 'month') {
      onFromChange(
        toDateInputValue(new Date(now.getFullYear(), now.getMonth(), 1)),
      );
      onToChange(toDateInputValue(now));
    } else {
      const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevEnd = new Date(now.getFullYear(), now.getMonth(), 0);
      onFromChange(toDateInputValue(prevStart));
      onToChange(toDateInputValue(prevEnd));
    }
  };

  return (
    <Card className="p-4 space-y-3 print:hidden">
      {onFromChange && onToChange && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-500 ml-2">
            فترات سريعة:
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => applyPreset('today')}
          >
            اليوم
          </Button>
          <Button size="sm" variant="ghost" onClick={() => applyPreset('week')}>
            آخر 7 أيام
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => applyPreset('month')}
          >
            هذا الشهر
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => applyPreset('prevMonth')}
          >
            الشهر الماضي
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {onFromChange && (
          <Input
            label="من تاريخ"
            type="date"
            value={from ?? ''}
            onChange={(e) => onFromChange(e.target.value)}
          />
        )}
        {onToChange && (
          <Input
            label="إلى تاريخ"
            type="date"
            value={to ?? ''}
            onChange={(e) => onToChange(e.target.value)}
          />
        )}
        {children}
        {onReset && (
          <div className="flex items-end">
            <Button variant="secondary" className="w-full" onClick={onReset}>
              إعادة تعيين الفلاتر
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
