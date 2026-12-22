import { AlertCircle, ArrowRight, Printer } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, PageHeader } from '../../../components/ui';
import { formatDate, formatDateTime } from '../../../utils/format';
import type { ReportHeader } from '../types/reports.types';

interface PrintableReportLayoutProps {
  title: string;
  subtitle?: string;
  header?: ReportHeader;
  disclaimer?: string | null;
  filters?: ReactNode;
  summary?: ReactNode;
  children: ReactNode;
}

export function PrintableReportLayout({
  title,
  subtitle,
  header,
  disclaimer,
  filters,
  summary,
  children,
}: PrintableReportLayoutProps) {
  return (
    <div className="space-y-4">
      <div className="print:hidden">
        <PageHeader
          title={title}
          subtitle={subtitle}
          actions={
            <div className="flex items-center gap-2">
              <Link to="/reports">
                <Button
                  variant="secondary"
                  icon={<ArrowRight className="h-4 w-4" />}
                >
                  جميع التقارير
                </Button>
              </Link>
              <Button
                variant="primary"
                icon={<Printer className="h-4 w-4" />}
                onClick={() => window.print()}
              >
                طباعة التقرير
              </Button>
            </div>
          }
        />
      </div>

      {/* Print-ready Report Header (visible on print and as metadata bar on screen) */}
      {header && (
        <Card className="p-4 print:border-0 print:shadow-none print:p-0 print:mb-4">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-3">
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {header.storeName}
              </h1>
              <div className="mt-0.5 text-xs text-slate-500 space-x-2 space-x-reverse">
                {header.storeAddress && <span>{header.storeAddress}</span>}
                {header.storePhone && <span>هاتف: {header.storePhone}</span>}
              </div>
            </div>
            <div className="text-left">
              <div className="text-base font-bold text-slate-900">
                {header.reportTitle}
              </div>
              <div className="mt-0.5 text-xs text-slate-600">
                العملة: <strong>{header.currencyName} ({header.currencyCode})</strong>
              </div>
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div>
              {header.from && header.to ? (
                <span>
                  الفترة: <strong>{formatDate(header.from)}</strong> إلى{' '}
                  <strong>{formatDate(header.to)}</strong>
                </span>
              ) : header.to ? (
                <span>
                  حتى تاريخ: <strong>{formatDate(header.to)}</strong>
                </span>
              ) : (
                <span>الحالة الحالية</span>
              )}
            </div>
            <div>تاريخ إصدار التقرير: {formatDateTime(header.generatedAt)}</div>
          </div>
        </Card>
      )}

      {filters}

      {disclaimer && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{disclaimer}</span>
        </div>
      )}

      {summary}

      {children}
    </div>
  );
}
