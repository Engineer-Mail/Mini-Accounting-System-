import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Ban,
  Banknote,
  CheckCircle2,
  Edit,
  Printer,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  ConfirmDialog,
  DocumentStatusBadge,
  Input,
  Modal,
  MoneyDisplay,
  PageHeader,
  Textarea,
  useToast,
} from '../../../components/ui';
import { usePermission } from '../../../hooks/usePermission';
import {
  formatDate,
  formatDateTime,
  formatQty,
  parseApiError,
} from '../../../utils/format';
import { fetchCashboxBalance } from '../../shared/lookups-api';
import {
  cancelPurchaseInvoice,
  cancelSupplierPayment,
  createSupplierPayment,
  getPurchaseInvoice,
  postPurchaseInvoice,
} from '../services/purchases-api';

export function PurchaseInvoiceDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();

  const canEdit = usePermission('purchases.invoice.edit_draft');
  const canPost = usePermission('purchases.invoice.post');
  const canCancel = usePermission('purchases.invoice.cancel');
  const canPrint = usePermission('purchases.invoice.print');
  const canPay = usePermission('cashbox.payment');
  const canReversePayment = usePermission('cashbox.reverse');

  const [postOpen, setPostOpen] = useState(false);
  const [postPaidAmount, setPostPaidAmount] = useState('0.00');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payDesc, setPayDesc] = useState('');
  const [reversePaymentId, setReversePaymentId] = useState<string | null>(null);

  const { data: invoice, isLoading, isError, error } = useQuery({
    queryKey: ['purchase-invoice', id],
    queryFn: () => getPurchaseInvoice(id!),
    enabled: Boolean(id),
  });

  const { data: cashbox } = useQuery({
    queryKey: ['lookup-cashbox-balance'],
    queryFn: fetchCashboxBalance,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['purchase-invoice', id] });
    void queryClient.invalidateQueries({ queryKey: ['purchase-invoices'] });
    void queryClient.invalidateQueries({
      queryKey: ['lookup-products-active'],
    });
    void queryClient.invalidateQueries({
      queryKey: ['lookup-cashbox-balance'],
    });
  };

  const postMutation = useMutation({
    mutationFn: () =>
      postPurchaseInvoice(id!, {
        paidAmount: postPaidAmount,
        idempotencyKey: `detail-post-${id}-${Date.now()}`,
      }),
    onSuccess: () => {
      invalidate();
      setPostOpen(false);
      toast.success('تم اعتماد فاتورة الشراء بنجاح');
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const cancelMutation = useMutation({
    mutationFn: (reason: string) => cancelPurchaseInvoice(id!, reason),
    onSuccess: () => {
      invalidate();
      setCancelOpen(false);
      toast.success('تم إلغاء وعكس فاتورة الشراء بنجاح');
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const payMutation = useMutation({
    mutationFn: () =>
      createSupplierPayment({
        supplierId: invoice!.supplierId,
        purchaseInvoiceId: invoice!.id,
        amount: payAmount,
        description: payDesc.trim() || undefined,
      }),
    onSuccess: (res) => {
      invalidate();
      setPayOpen(false);
      setPayAmount('');
      setPayDesc('');
      toast.success(`تم تسجيل سند صرف رقم ${res.transactionNumber}`);
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const reversePaymentMutation = useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: string; reason: string }) =>
      cancelSupplierPayment(paymentId, reason),
    onSuccess: () => {
      invalidate();
      setReversePaymentId(null);
      toast.success('تم عكس سند الصرف بنجاح');
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  if (isLoading) {
    return (
      <Card className="p-8 text-center text-slate-500">
        جارٍ تحميل تفاصيل الفاتورة...
      </Card>
    );
  }

  if (isError || !invoice) {
    return (
      <Card className="p-8 text-center text-red-600">
        {parseApiError(error, 'لم يتم العثور على الفاتورة')}
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={`فاتورة شراء ${invoice.invoiceNumber}`}
        subtitle={`${invoice.supplierName} · ${formatDate(invoice.invoiceDate)}${invoice.supplierInvoiceNumber ? ` · مرجع المورد: ${invoice.supplierInvoiceNumber}` : ''}`}
        actions={
          <>
            <Link to="/purchases">
              <Button
                variant="secondary"
                icon={<ArrowRight className="h-4 w-4" />}
              >
                رجوع
              </Button>
            </Link>
            {invoice.status === 'DRAFT' && canEdit && (
              <Link to={`/purchases/${invoice.id}/edit`}>
                <Button variant="secondary" icon={<Edit className="h-4 w-4" />}>
                  تعديل المسودة
                </Button>
              </Link>
            )}
            {invoice.status === 'DRAFT' && canPost && (
              <Button
                variant="success"
                icon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() => {
                  setPostPaidAmount('0.00');
                  setPostOpen(true);
                }}
              >
                اعتماد الفاتورة
              </Button>
            )}
            {invoice.status === 'POSTED' &&
              Number(invoice.remainingAmount) > 0 &&
              canPay && (
                <Button
                  icon={<Banknote className="h-4 w-4" />}
                  onClick={() => {
                    setPayAmount(invoice.remainingAmount);
                    setPayOpen(true);
                  }}
                >
                  سداد للمورد
                </Button>
              )}
            {canPrint && (
              <Link to={`/purchases/${invoice.id}/print`}>
                <Button
                  variant="secondary"
                  icon={<Printer className="h-4 w-4" />}
                >
                  طباعة
                </Button>
              </Link>
            )}
            {invoice.status !== 'CANCELLED' && canCancel && (
              <Button
                variant="danger"
                icon={<Ban className="h-4 w-4" />}
                onClick={() => setCancelOpen(true)}
              >
                {invoice.status === 'POSTED' ? 'إلغاء وعكس' : 'إلغاء المسودة'}
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <Card className="p-4">
          <div className="text-xs text-slate-500">حالة الفاتورة</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <DocumentStatusBadge status={invoice.status} />
            {invoice.status === 'POSTED' && (
              <DocumentStatusBadge status={invoice.paymentState} />
            )}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">إجمالي الفاتورة</div>
          <div className="mt-1 text-lg font-bold">
            <MoneyDisplay amount={invoice.totalAmount} />
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">المدفوع</div>
          <div className="mt-1 text-lg font-bold text-emerald-700">
            <MoneyDisplay amount={invoice.paidAmount} />
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">المتبقي للمورد</div>
          <div className="mt-1 text-lg font-bold text-red-600">
            <MoneyDisplay amount={invoice.remainingAmount} />
          </div>
        </Card>
      </div>

      {invoice.status === 'CANCELLED' && invoice.cancellationReason && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <strong>سبب الإلغاء:</strong> {invoice.cancellationReason}
          {invoice.cancelledAt && (
            <span className="mr-3 text-xs text-red-700">
              ({formatDateTime(invoice.cancelledAt)})
            </span>
          )}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-800">
          بنود الفاتورة
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50/50">
              <tr>
                <th className="px-4 py-2.5 text-right text-xs font-semibold text-slate-600">
                  الرمز
                </th>
                <th className="px-4 py-2.5 text-right text-xs font-semibold text-slate-600">
                  المنتج
                </th>
                <th className="px-4 py-2.5 text-right text-xs font-semibold text-slate-600">
                  الوحدة
                </th>
                <th className="px-4 py-2.5 text-right text-xs font-semibold text-slate-600">
                  الكمية
                </th>
                <th className="px-4 py-2.5 text-right text-xs font-semibold text-slate-600">
                  تكلفة الوحدة
                </th>
                <th className="px-4 py-2.5 text-right text-xs font-semibold text-slate-600">
                  الإجمالي
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-500">
                    {item.productCode}
                  </td>
                  <td className="px-4 py-2.5 font-medium">{item.productName}</td>
                  <td className="px-4 py-2.5 text-slate-600">{item.unitName}</td>
                  <td className="px-4 py-2.5 font-mono">
                    {formatQty(item.quantity)}
                  </td>
                  <td className="px-4 py-2.5">
                    <MoneyDisplay amount={item.unitCost} />
                  </td>
                  <td className="px-4 py-2.5 font-semibold">
                    <MoneyDisplay amount={item.lineTotal} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-200 bg-slate-50 px-5 py-4 text-sm">
          <div className="mr-auto max-w-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-600">مجموع البنود:</span>
              <MoneyDisplay amount={invoice.subtotal} />
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">الخصم:</span>
              <MoneyDisplay amount={invoice.discountAmount} />
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold">
              <span>الإجمالي:</span>
              <MoneyDisplay amount={invoice.totalAmount} />
            </div>
          </div>
          {invoice.notes && (
            <p className="mt-3 border-t border-slate-200 pt-2 text-xs text-slate-600">
              <strong>ملاحظات:</strong> {invoice.notes}
            </p>
          )}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-800">
          سجل المدفوعات المرتبطة
        </div>
        {invoice.payments.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            لا توجد مدفوعات مسجلة لهذه الفاتورة
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50/50">
                <tr>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold text-slate-600">
                    رقم السند
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold text-slate-600">
                    التاريخ
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold text-slate-600">
                    المبلغ
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold text-slate-600">
                    الحالة
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold text-slate-600">
                    الوصف
                  </th>
                  <th className="px-4 py-2.5 w-24" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.payments.map((p) => (
                  <tr key={p.allocationId}>
                    <td className="px-4 py-2.5 font-mono text-xs">
                      {p.transactionNumber}
                    </td>
                    <td className="px-4 py-2.5">
                      {formatDateTime(p.transactionDate)}
                    </td>
                    <td className="px-4 py-2.5 font-semibold">
                      <MoneyDisplay amount={p.amount} />
                    </td>
                    <td className="px-4 py-2.5">
                      <DocumentStatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {p.description ?? '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      {p.status === 'POSTED' &&
                        invoice.status === 'POSTED' &&
                        canReversePayment && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-600"
                            onClick={() =>
                              setReversePaymentId(p.paymentTransactionId)
                            }
                          >
                            عكس
                          </Button>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={postOpen}
        title="اعتماد فاتورة الشراء"
        onClose={() => setPostOpen(false)}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPostOpen(false)}>
              إلغاء
            </Button>
            <Button
              variant="success"
              isLoading={postMutation.isPending}
              onClick={() => postMutation.mutate()}
            >
              تأكيد الاعتماد
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm">
            <div className="flex justify-between font-semibold">
              <span>إجمالي الفاتورة:</span>
              <MoneyDisplay amount={invoice.totalAmount} />
            </div>
            {cashbox && (
              <div className="flex justify-between text-xs text-slate-600">
                <span>رصيد الصندوق الحالي:</span>
                <MoneyDisplay amount={cashbox.currentBalance} />
              </div>
            )}
          </div>
          <Input
            label="المبلغ المدفوع نقداً للمورد (YER)"
            type="number"
            step="0.01"
            min="0"
            value={postPaidAmount}
            onChange={(e) => setPostPaidAmount(e.target.value)}
            hint="يمكن إدخال 0 للشراء الآجل"
          />
        </div>
      </Modal>

      <Modal
        open={payOpen}
        title="سداد دفعة للمورد"
        onClose={() => setPayOpen(false)}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayOpen(false)}>
              إلغاء
            </Button>
            <Button
              variant="success"
              isLoading={payMutation.isPending}
              onClick={() => payMutation.mutate()}
            >
              تسجيل الدفع
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm">
            <div className="flex justify-between font-semibold">
              <span>المتبقي للمورد:</span>
              <MoneyDisplay amount={invoice.remainingAmount} />
            </div>
            {cashbox && (
              <div className="flex justify-between text-xs text-slate-600">
                <span>رصيد الصندوق الحالي:</span>
                <MoneyDisplay amount={cashbox.currentBalance} />
              </div>
            )}
          </div>
          <Input
            label="المبلغ المدفوع (YER)"
            type="number"
            step="0.01"
            min="0.01"
            max={invoice.remainingAmount}
            required
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
          />
          <Textarea
            label="وصف / ملاحظة"
            value={payDesc}
            onChange={(e) => setPayDesc(e.target.value)}
            placeholder="دفعة نقدية للمورد..."
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={cancelOpen}
        title="إلغاء وعكس فاتورة الشراء"
        description={
          invoice.status === 'POSTED'
            ? 'سيتم الاحتفاظ بسجل الفاتورة الأصلي، وإنشاء حركات عكس لخصم الكميات من المخزون واسترداد المبالغ المدفوعة إلى الصندوق.'
            : 'سيتم إلغاء هذه المسودة والاحتفاظ بها في السجل.'
        }
        confirmLabel="تأكيد الإلغاء"
        requireReason
        isLoading={cancelMutation.isPending}
        onClose={() => setCancelOpen(false)}
        onConfirm={(reason) => cancelMutation.mutate(reason)}
      />

      <ConfirmDialog
        open={Boolean(reversePaymentId)}
        title="عكس سند الصرف"
        description="سيتم عكس حركة الصرف وإرجاع المبلغ إلى الصندوق وإعادته كرصيد مستحق للمورد."
        confirmLabel="تأكيد العكس"
        requireReason
        isLoading={reversePaymentMutation.isPending}
        onClose={() => setReversePaymentId(null)}
        onConfirm={(reason) =>
          reversePaymentId &&
          reversePaymentMutation.mutate({ paymentId: reversePaymentId, reason })
        }
      />
    </div>
  );
}
