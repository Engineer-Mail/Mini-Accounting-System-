import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Printer } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import {
  Button,
  DocumentStatusBadge,
  MoneyDisplay,
} from '../../../components/ui';
import {
  formatDate,
  formatDateTime,
  formatQty,
  parseApiError,
} from '../../../utils/format';
import { getPurchaseInvoicePrint } from '../services/purchases-api';

export function PurchaseInvoicePrintPage() {
  const { id } = useParams();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['purchase-invoice-print', id],
    queryFn: () => getPurchaseInvoicePrint(id!),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <div className="p-8 text-center text-slate-500">
        جارٍ تجهيز نسخة الطباعة...
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="p-8 text-center text-red-600">
        {parseApiError(error, 'تعذر تحميل بيانات الطباعة')}
      </div>
    );
  }

  const { store, invoice, printedAt } = data;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between no-print">
        <Link to={`/purchases/${invoice.id}`}>
          <Button variant="secondary" icon={<ArrowRight className="h-4 w-4" />}>
            رجوع للفاتورة
          </Button>
        </Link>
        <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
          طباعة الفاتورة
        </Button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm print:border-0 print:shadow-none print:p-0">
        <div className="flex items-start justify-between border-b border-slate-300 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {store.storeName}
            </h1>
            {store.storeAddress && (
              <p className="text-xs text-slate-600 mt-1">{store.storeAddress}</p>
            )}
            {store.storePhone && (
              <p className="text-xs text-slate-600">هاتف: {store.storePhone}</p>
            )}
          </div>
          <div className="text-left">
            <div className="text-lg font-bold text-slate-900">فاتورة شراء</div>
            <div className="font-mono text-sm font-semibold">
              {invoice.invoiceNumber}
            </div>
            {invoice.supplierInvoiceNumber && (
              <div className="text-xs text-slate-600">
                مرجع المورد: {invoice.supplierInvoiceNumber}
              </div>
            )}
            <div className="mt-1">
              <DocumentStatusBadge status={invoice.status} />
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-slate-500">المورد: </span>
            <strong>{invoice.supplierName}</strong>
          </div>
          <div className="text-left">
            <span className="text-slate-500">تاريخ الفاتورة: </span>
            <strong>{formatDate(invoice.invoiceDate)}</strong>
          </div>
        </div>

        <table className="mt-6 w-full border-collapse border border-slate-300 text-sm">
          <thead className="bg-slate-100">
            <tr>
              <th className="border border-slate-300 px-3 py-2 text-right">#</th>
              <th className="border border-slate-300 px-3 py-2 text-right">
                المنتج
              </th>
              <th className="border border-slate-300 px-3 py-2 text-right">
                الوحدة
              </th>
              <th className="border border-slate-300 px-3 py-2 text-right">
                الكمية
              </th>
              <th className="border border-slate-300 px-3 py-2 text-right">
                تكلفة الوحدة
              </th>
              <th className="border border-slate-300 px-3 py-2 text-right">
                الإجمالي
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item, idx) => (
              <tr key={item.id}>
                <td className="border border-slate-300 px-3 py-2">{idx + 1}</td>
                <td className="border border-slate-300 px-3 py-2">
                  {item.productName}
                </td>
                <td className="border border-slate-300 px-3 py-2">
                  {item.unitName}
                </td>
                <td className="border border-slate-300 px-3 py-2 font-mono">
                  {formatQty(item.quantity)}
                </td>
                <td className="border border-slate-300 px-3 py-2">
                  <MoneyDisplay
                    amount={item.unitCost}
                    currency={store.currencyCode}
                  />
                </td>
                <td className="border border-slate-300 px-3 py-2 font-semibold">
                  <MoneyDisplay
                    amount={item.lineTotal}
                    currency={store.currencyCode}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-5 mr-auto max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between">
            <span>مجموع البنود:</span>
            <MoneyDisplay
              amount={invoice.subtotal}
              currency={store.currencyCode}
            />
          </div>
          <div className="flex justify-between">
            <span>الخصم:</span>
            <MoneyDisplay
              amount={invoice.discountAmount}
              currency={store.currencyCode}
            />
          </div>
          <div className="flex justify-between border-t border-slate-300 pt-1.5 text-base font-bold">
            <span>الإجمالي النهائي:</span>
            <MoneyDisplay
              amount={invoice.totalAmount}
              currency={store.currencyCode}
            />
          </div>
          <div className="flex justify-between text-emerald-700">
            <span>المدفوع:</span>
            <MoneyDisplay
              amount={invoice.paidAmount}
              currency={store.currencyCode}
            />
          </div>
          <div className="flex justify-between text-red-700 font-semibold">
            <span>المتبقي للمورد:</span>
            <MoneyDisplay
              amount={invoice.remainingAmount}
              currency={store.currencyCode}
            />
          </div>
        </div>

        <p className="mt-6 text-center text-[11px] text-slate-400">
          تاريخ الطباعة: {formatDateTime(printedAt)}
        </p>
      </div>
    </div>
  );
}
