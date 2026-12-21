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
import {
  cancelCustomerReceipt,
  cancelSalesInvoice,
  createCustomerReceipt,
  getSalesInvoice,
  postSalesInvoice,
} from '../services/sales-api';

export function SalesInvoiceDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();

  const canEdit = usePermission('sales.invoice.edit_draft');
  const canPost = usePermission('sales.invoice.post');
  const canCancel = usePermission('sales.invoice.cancel');
  const canPrint = usePermission('sales.invoice.print');
  const canCollect = usePermission('cashbox.receipt');
  const canReverseReceipt = usePermission('cashbox.reverse');

  const [postOpen, setPostOpen] = useState(false);
  const [postPaidAmount, setPostPaidAmount] = useState('0.00');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [collectOpen, setCollectOpen] = useState(false);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectDesc, setCollectDesc] = useState('');
  const [reverseReceiptId, setReverseReceiptId] = useState<string | null>(null);

  const { data: invoice, isLoading, isError, error } = useQuery({
    queryKey: ['sales-invoice', id],
    queryFn: () => getSalesInvoice(id!),
    enabled: Boolean(id),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['sales-invoice', id] });
    void queryClient.invalidateQueries({ queryKey: ['sales-invoices'] });
    void queryClient.invalidateQueries({ queryKey: ['lookup-products-active'] });
  };

  const postMutation = useMutation({
    mutationFn: () =>
      postSalesInvoice(id!, {
        paidAmount: invoice?.isWalkIn ? invoice.totalAmount : postPaidAmount,
        idempotencyKey: `detail-post-${id}-${Date.now()}`,
      }),
    onSuccess: () => {
      invalidate();
      setPostOpen(false);
      toast.success('تم اعتماد فاتورة البيع بنجاح');
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const cancelMutation = useMutation({
    mutationFn: (reason: string) => cancelSalesInvoice(id!, reason),
    onSuccess: () => {
      invalidate();
      setCancelOpen(false);
      toast.success('تم إلغاء وعكس الفاتورة بنجاح');
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const collectMutation = useMutation({
    mutationFn: () =>
      createCustomerReceipt({
        customerId: invoice!.customerId!,
        salesInvoiceId: invoice!.id,
        amount: collectAmount,
        description: collectDesc.trim() || undefined,
      }),
    onSuccess: (res) => {
      invalidate();
      setCollectOpen(false);
      setCollectAmount('');
      setCollectDesc('');
      toast.success(`تم تسجيل سند قبض رقم ${res.transactionNumber}`);
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const reverseReceiptMutation = useMutation({
    mutationFn: ({ receiptId, reason }: { receiptId: string; reason: string }) =>
      cancelCustomerReceipt(receiptId, reason),
    onSuccess: () => {
      invalidate();
      setReverseReceiptId(null);
      toast.success('تم عكس سند القبض بنجاح');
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
        title={`فاتورة بيع ${invoice.invoiceNumber}`}
        subtitle={`${invoice.customerName} · ${formatDate(invoice.invoiceDate)}`}
        actions={
          <>
            <Link to="/sales">
              <Button
                variant="secondary"
                icon={<ArrowRight className="h-4 w-4" />}
              >
                رجوع
              </Button>
            </Link>
            {invoice.status === 'DRAFT' && canEdit && (
              <Link to={`/sales/${invoice.id}/edit`}>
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
                  setPostPaidAmount(
                    invoice.isWalkIn ? invoice.totalAmount : '0.00',
                  );
                  setPostOpen(true);
                }}
              >
                اعتماد الفاتورة
              </Button>
            )}
            {invoice.status === 'POSTED' &&
              invoice.customerId &&
              Number(invoice.remainingAmount) > 0 &&
              canCollect && (
                <Button
                  icon={<Banknote className="h-4 w-4" />}
                  onClick={() => {
                    setCollectAmount(invoice.remainingAmount);
                    setCollectOpen(true);
                  }}
                >
                  تحصيل دفعة
                </Button>
              )}
            {canPrint && (
              <Link to={`/sales/${invoice.id}/print`}>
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
          <div className="text-xs text-slate-500">المتبقي</div>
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
                  سعر الوحدة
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
                    <MoneyDisplay amount={item.unitPrice} />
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
          سجل المقبوضات المرتبطة
        </div>
        {invoice.payments.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            لا توجد مقبوضات مسجلة لهذه الفاتورة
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
                        canReverseReceipt && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-600"
                            onClick={() =>
                              setReverseReceiptId(p.paymentTransactionId)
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
        title="اعتماد فاتورة البيع"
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
          <div className="flex justify-between rounded-lg bg-slate-50 p-3 text-sm font-semibold">
            <span>إجمالي الفاتورة:</span>
            <MoneyDisplay amount={invoice.totalAmount} />
          </div>
          <Input
            label="المبلغ المقبوض نقداً (YER)"
            type="number"
            step="0.01"
            min="0"
            disabled={invoice.isWalkIn}
            value={invoice.isWalkIn ? invoice.totalAmount : postPaidAmount}
            onChange={(e) => setPostPaidAmount(e.target.value)}
            hint={
              invoice.isWalkIn
                ? 'البيع العام يجب أن يُدفع بالكامل'
                : 'يمكن إدخال 0 للبيع الآجل'
            }
          />
        </div>
      </Modal>

      <Modal
        open={collectOpen}
        title="تحصيل دفعة من العميل"
        onClose={() => setCollectOpen(false)}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCollectOpen(false)}>
              إلغاء
            </Button>
            <Button
              variant="success"
              isLoading={collectMutation.isPending}
              onClick={() => collectMutation.mutate()}
            >
              تسجيل التحصيل
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex justify-between rounded-lg bg-slate-50 p-3 text-sm font-semibold">
            <span>المتبقي على الفاتورة:</span>
            <MoneyDisplay amount={invoice.remainingAmount} />
          </div>
          <Input
            label="المبلغ المحصل (YER)"
            type="number"
            step="0.01"
            min="0.01"
            max={invoice.remainingAmount}
            required
            value={collectAmount}
            onChange={(e) => setCollectAmount(e.target.value)}
          />
          <Textarea
            label="وصف / ملاحظة"
            value={collectDesc}
            onChange={(e) => setCollectDesc(e.target.value)}
            placeholder="دفعة نقدية من العميل..."
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={cancelOpen}
        title="إلغاء وعكس فاتورة البيع"
        description={
          invoice.status === 'POSTED'
            ? 'سيتم الاحتفاظ بسجل الفاتورة الأصلي، وإنشاء حركات عكس لإرجاع الكميات للمخزون واسترداد المبالغ المقبوضة من الصندوق.'
            : 'سيتم إلغاء هذه المسودة والاحتفاظ بها في السجل.'
        }
        confirmLabel="تأكيد الإلغاء"
        requireReason
        isLoading={cancelMutation.isPending}
        onClose={() => setCancelOpen(false)}
        onConfirm={(reason) => cancelMutation.mutate(reason)}
      />

      <ConfirmDialog
        open={Boolean(reverseReceiptId)}
        title="عكس سند القبض"
        description="سيتم عكس حركة القبض وخصم المبلغ من الصندوق وإعادته كرصيد مستحق على العميل."
        confirmLabel="تأكيد العكس"
        requireReason
        isLoading={reverseReceiptMutation.isPending}
        onClose={() => setReverseReceiptId(null)}
        onConfirm={(reason) =>
          reverseReceiptId &&
          reverseReceiptMutation.mutate({ receiptId: reverseReceiptId, reason })
        }
      />
    </div>
  );
}
