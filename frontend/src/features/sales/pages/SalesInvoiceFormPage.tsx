import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  Input,
  Modal,
  MoneyDisplay,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '../../../components/ui';
import { usePermission } from '../../../hooks/usePermission';
import {
  formatQty,
  parseApiError,
  toDateInputValue,
} from '../../../utils/format';
import {
  fetchActiveParties,
  fetchActiveProducts,
} from '../../shared/lookups-api';
import {
  createSalesInvoice,
  getSalesInvoice,
  postSalesInvoice,
  updateSalesInvoice,
} from '../services/sales-api';
import type { DiscountType } from '../types/sales.types';

interface LineDraft {
  productId: string;
  quantity: string;
  unitPrice: string;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function SalesInvoiceFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const canPost = usePermission('sales.invoice.post');

  const [invoiceDate, setInvoiceDate] = useState(toDateInputValue());
  const [isWalkIn, setIsWalkIn] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('NONE');
  const [discountValue, setDiscountValue] = useState('0');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([
    { productId: '', quantity: '1', unitPrice: '0.00' },
  ]);

  const [postModalOpen, setPostModalOpen] = useState(false);
  const [paidAmount, setPaidAmount] = useState('0.00');

  const { data: products = [] } = useQuery({
    queryKey: ['lookup-products-active'],
    queryFn: () => fetchActiveProducts(),
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['lookup-customers-active'],
    queryFn: () => fetchActiveParties('CUSTOMER'),
  });

  const { data: existingInvoice } = useQuery({
    queryKey: ['sales-invoice', id],
    queryFn: () => getSalesInvoice(id!),
    enabled: isEdit,
  });

  useEffect(() => {
    if (!existingInvoice) return;
    if (existingInvoice.status !== 'DRAFT') {
      toast.error('لا يمكن تعديل فاتورة معتمدة أو ملغاة');
      navigate(`/sales/${existingInvoice.id}`, { replace: true });
      return;
    }
    setInvoiceDate(existingInvoice.invoiceDate.slice(0, 10));
    setIsWalkIn(existingInvoice.isWalkIn);
    setCustomerId(existingInvoice.customerId ?? '');
    setDiscountType(existingInvoice.discountType);
    setDiscountValue(existingInvoice.discountValue);
    setNotes(existingInvoice.notes ?? '');
    setLines(
      existingInvoice.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
    );
  }, [existingInvoice, navigate, toast]);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );

  // Preview only — backend recalculates authoritatively with decimal.js
  const preview = useMemo(() => {
    const subtotal = round2(
      lines.reduce((sum, line) => {
        const q = Number(line.quantity || 0);
        const p = Number(line.unitPrice || 0);
        return sum + round2(q * p);
      }, 0),
    );
    const dv = Number(discountValue || 0);
    let discountAmount = 0;
    if (discountType === 'FIXED') discountAmount = round2(dv);
    else if (discountType === 'PERCENT')
      discountAmount = round2((subtotal * dv) / 100);
    const total = Math.max(0, round2(subtotal - discountAmount));
    return { subtotal, discountAmount, total };
  }, [lines, discountType, discountValue]);

  const saveMutation = useMutation({
    mutationFn: async (alsoPost: boolean) => {
      const validLines = lines.filter((l) => l.productId);
      if (validLines.length === 0) {
        throw new Error('يجب اختيار منتج واحد على الأقل');
      }
      if (!isWalkIn && !customerId) {
        throw new Error('يرجى اختيار العميل أو تفعيل خيار البيع العام');
      }
      const payload = {
        invoiceDate: new Date(`${invoiceDate}T12:00:00Z`).toISOString(),
        isWalkIn,
        customerId: isWalkIn ? null : customerId,
        items: validLines,
        discountType,
        discountValue: discountType === 'NONE' ? '0' : discountValue,
        notes: notes.trim() || undefined,
      };
      const saved = isEdit
        ? await updateSalesInvoice(id!, payload)
        : await createSalesInvoice(payload);

      if (alsoPost) {
        return postSalesInvoice(saved.id, {
          paidAmount: isWalkIn ? saved.totalAmount : paidAmount,
          idempotencyKey: `ui-post-${saved.id}-${Date.now()}`,
        });
      }
      return saved;
    },
    onSuccess: (result, alsoPost) => {
      void queryClient.invalidateQueries({ queryKey: ['sales-invoices'] });
      void queryClient.invalidateQueries({
        queryKey: ['sales-invoice', result.id],
      });
      void queryClient.invalidateQueries({
        queryKey: ['lookup-products-active'],
      });
      toast.success(
        alsoPost
          ? `تم اعتماد فاتورة البيع رقم ${result.invoiceNumber}`
          : `تم حفظ مسودة الفاتورة رقم ${result.invoiceNumber}`,
      );
      navigate(`/sales/${result.id}`);
    },
    onError: (err) => {
      toast.error(parseApiError(err));
    },
  });

  const handleProductChange = (index: number, productId: string) => {
    const product = productMap.get(productId);
    setLines((prev) =>
      prev.map((row, idx) =>
        idx === index
          ? {
              ...row,
              productId,
              unitPrice: product ? product.sellingPrice : row.unitPrice,
            }
          : row,
      ),
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={
          isEdit
            ? `تعديل مسودة فاتورة البيع ${existingInvoice?.invoiceNumber ?? ''}`
            : 'فاتورة بيع جديدة'
        }
        subtitle="تُحفظ الفاتورة كمسودة ولا تؤثر في المخزون أو الصندوق إلا عند الاعتماد"
        actions={
          <Link to="/sales">
            <Button
              variant="secondary"
              icon={<ArrowRight className="h-4 w-4" />}
            >
              رجوع للقائمة
            </Button>
          </Link>
        }
      />

      <Card className="p-5 space-y-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Input
            label="تاريخ الفاتورة"
            type="date"
            required
            value={invoiceDate}
            onChange={(e) => setInvoiceDate(e.target.value)}
          />

          <div className="space-y-1">
            <label className="block text-sm font-medium text-slate-700">
              نوع البيع / العميل
            </label>
            <div className="flex items-center gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isWalkIn}
                  onChange={(e) => {
                    setIsWalkIn(e.target.checked);
                    if (e.target.checked) setCustomerId('');
                  }}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>بيع عام (نقدي بالكامل)</span>
              </label>
            </div>
          </div>

          {!isWalkIn && (
            <Select
              label="العميل"
              required
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
            >
              <option value="">-- اختر العميل --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.phone ? ` (${c.phone})` : ''}
                </option>
              ))}
            </Select>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">بنود الفاتورة</h3>
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() =>
                setLines((prev) => [
                  ...prev,
                  { productId: '', quantity: '1', unitPrice: '0.00' },
                ])
              }
            >
              إضافة بند
            </Button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-right text-xs font-semibold text-slate-600">
                    المنتج
                  </th>
                  <th className="px-3 py-2 text-right text-xs font-semibold text-slate-600">
                    المتوفر
                  </th>
                  <th className="px-3 py-2 text-right text-xs font-semibold text-slate-600 w-32">
                    الكمية
                  </th>
                  <th className="px-3 py-2 text-right text-xs font-semibold text-slate-600 w-36">
                    سعر الوحدة (YER)
                  </th>
                  <th className="px-3 py-2 text-right text-xs font-semibold text-slate-600 w-36">
                    الإجمالي
                  </th>
                  <th className="px-3 py-2 w-12" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {lines.map((line, index) => {
                  const product = productMap.get(line.productId);
                  const lineTotal = round2(
                    Number(line.quantity || 0) * Number(line.unitPrice || 0),
                  );
                  return (
                    <tr key={index}>
                      <td className="px-3 py-2 min-w-[220px]">
                        <Select
                          value={line.productId}
                          onChange={(e) =>
                            handleProductChange(index, e.target.value)
                          }
                        >
                          <option value="">-- اختر المنتج --</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.code} — {p.name} ({p.unitName})
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-600 font-mono">
                        {product ? formatQty(product.currentQuantity) : '—'}
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          type="number"
                          step="0.001"
                          min="0.001"
                          value={line.quantity}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((r, i) =>
                                i === index
                                  ? { ...r, quantity: e.target.value }
                                  : r,
                              ),
                            )
                          }
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={line.unitPrice}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((r, i) =>
                                i === index
                                  ? { ...r, unitPrice: e.target.value }
                                  : r,
                              ),
                            )
                          }
                        />
                      </td>
                      <td className="px-3 py-2">
                        <MoneyDisplay amount={lineTotal} includeCurrency={false} />
                      </td>
                      <td className="px-3 py-2">
                        {lines.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setLines((prev) =>
                                prev.filter((_, i) => i !== index),
                              )
                            }
                            className="rounded p-1 text-red-500 hover:bg-red-50"
                            aria-label="حذف البند"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="خصم على مستوى الفاتورة"
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as DiscountType)
                }
              >
                <option value="NONE">بدون خصم</option>
                <option value="FIXED">مبلغ ثابت (YER)</option>
                <option value="PERCENT">نسبة مئوية (%)</option>
              </Select>
              <Input
                label="قيمة الخصم"
                type="number"
                step="0.01"
                min="0"
                disabled={discountType === 'NONE'}
                value={discountType === 'NONE' ? '0' : discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
              />
            </div>
            <Textarea
              label="ملاحظات"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ملاحظات اختيارية على الفاتورة..."
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">مجموع البنود (معاينة):</span>
              <MoneyDisplay amount={preview.subtotal} />
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">الخصم:</span>
              <MoneyDisplay amount={preview.discountAmount} />
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
              <span>الإجمالي النهائي:</span>
              <MoneyDisplay amount={preview.total} />
            </div>
            <p className="text-xs text-slate-500 pt-1">
              * يعيد الخادم احتساب الإجماليات النهائية بدقة عشرية معتمدة (نصف لأعلى).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4">
          <Button
            variant="secondary"
            icon={<Save className="h-4 w-4" />}
            isLoading={saveMutation.isPending}
            onClick={() => saveMutation.mutate(false)}
          >
            حفظ كمسودة
          </Button>
          {canPost && (
            <Button
              variant="success"
              icon={<CheckCircle2 className="h-4 w-4" />}
              isLoading={saveMutation.isPending}
              onClick={() => {
                setPaidAmount(preview.total.toFixed(2));
                setPostModalOpen(true);
              }}
            >
              حفظ واعتماد
            </Button>
          )}
        </div>
      </Card>

      <Modal
        open={postModalOpen}
        title="اعتماد فاتورة البيع"
        onClose={() => setPostModalOpen(false)}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setPostModalOpen(false)}
            >
              إلغاء
            </Button>
            <Button
              variant="success"
              isLoading={saveMutation.isPending}
              onClick={() => {
                setPostModalOpen(false);
                saveMutation.mutate(true);
              }}
            >
              تأكيد الاعتماد
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            عند الاعتماد سيتم خصم الكميات من المخزون وقيد المبلغ المقبوض فعلياً
            في الصندوق.
          </p>
          <div className="flex justify-between rounded-lg bg-slate-50 p-3 text-sm font-semibold">
            <span>إجمالي الفاتورة (تقديري):</span>
            <MoneyDisplay amount={preview.total} />
          </div>
          <Input
            label="المبلغ المقبوض نقداً (YER)"
            type="number"
            step="0.01"
            min="0"
            disabled={isWalkIn}
            value={isWalkIn ? preview.total.toFixed(2) : paidAmount}
            onChange={(e) => setPaidAmount(e.target.value)}
            hint={
              isWalkIn
                ? 'البيع العام يجب أن يُدفع بالكامل'
                : 'اتركه صفراً للبيع الآجل بالكامل'
            }
          />
        </div>
      </Modal>
    </div>
  );
}
