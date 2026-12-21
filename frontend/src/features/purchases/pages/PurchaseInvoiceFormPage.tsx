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
import { parseApiError, toDateInputValue } from '../../../utils/format';
import type { DiscountType } from '../../sales/types/sales.types';
import {
  fetchActiveParties,
  fetchActiveProducts,
  fetchCashboxBalance,
} from '../../shared/lookups-api';
import {
  createPurchaseInvoice,
  getPurchaseInvoice,
  postPurchaseInvoice,
  updatePurchaseInvoice,
} from '../services/purchases-api';

interface LineDraft {
  productId: string;
  quantity: string;
  unitCost: string;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function PurchaseInvoiceFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const canPost = usePermission('purchases.invoice.post');

  const [invoiceDate, setInvoiceDate] = useState(toDateInputValue());
  const [supplierId, setSupplierId] = useState('');
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('NONE');
  const [discountValue, setDiscountValue] = useState('0');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([
    { productId: '', quantity: '1', unitCost: '0.00' },
  ]);

  const [postModalOpen, setPostModalOpen] = useState(false);
  const [paidAmount, setPaidAmount] = useState('0.00');

  const { data: products = [] } = useQuery({
    queryKey: ['lookup-products-active'],
    queryFn: () => fetchActiveProducts(),
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['lookup-suppliers-active'],
    queryFn: () => fetchActiveParties('SUPPLIER'),
  });

  const { data: cashbox } = useQuery({
    queryKey: ['lookup-cashbox-balance'],
    queryFn: fetchCashboxBalance,
  });

  const { data: existingInvoice } = useQuery({
    queryKey: ['purchase-invoice', id],
    queryFn: () => getPurchaseInvoice(id!),
    enabled: isEdit,
  });

  useEffect(() => {
    if (!existingInvoice) return;
    if (existingInvoice.status !== 'DRAFT') {
      toast.error('لا يمكن تعديل فاتورة معتمدة أو ملغاة');
      navigate(`/purchases/${existingInvoice.id}`, { replace: true });
      return;
    }
    setInvoiceDate(existingInvoice.invoiceDate.slice(0, 10));
    setSupplierId(existingInvoice.supplierId);
    setSupplierInvoiceNumber(existingInvoice.supplierInvoiceNumber ?? '');
    setDiscountType(existingInvoice.discountType);
    setDiscountValue(existingInvoice.discountValue);
    setNotes(existingInvoice.notes ?? '');
    setLines(
      existingInvoice.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        unitCost: item.unitCost,
      })),
    );
  }, [existingInvoice, navigate, toast]);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );

  const preview = useMemo(() => {
    const subtotal = round2(
      lines.reduce((sum, line) => {
        const q = Number(line.quantity || 0);
        const c = Number(line.unitCost || 0);
        return sum + round2(q * c);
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
      if (!supplierId) throw new Error('يرجى اختيار المورد');
      if (validLines.length === 0) {
        throw new Error('يجب اختيار منتج واحد على الأقل');
      }
      const payload = {
        invoiceDate: new Date(`${invoiceDate}T12:00:00Z`).toISOString(),
        supplierId,
        supplierInvoiceNumber: supplierInvoiceNumber.trim() || undefined,
        items: validLines,
        discountType,
        discountValue: discountType === 'NONE' ? '0' : discountValue,
        notes: notes.trim() || undefined,
      };
      const saved = isEdit
        ? await updatePurchaseInvoice(id!, payload)
        : await createPurchaseInvoice(payload);

      if (alsoPost) {
        return postPurchaseInvoice(saved.id, {
          paidAmount,
          idempotencyKey: `ui-post-${saved.id}-${Date.now()}`,
        });
      }
      return saved;
    },
    onSuccess: (result, alsoPost) => {
      void queryClient.invalidateQueries({ queryKey: ['purchase-invoices'] });
      void queryClient.invalidateQueries({
        queryKey: ['purchase-invoice', result.id],
      });
      void queryClient.invalidateQueries({
        queryKey: ['lookup-products-active'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['lookup-cashbox-balance'],
      });
      toast.success(
        alsoPost
          ? `تم اعتماد فاتورة الشراء رقم ${result.invoiceNumber}`
          : `تم حفظ مسودة الفاتورة رقم ${result.invoiceNumber}`,
      );
      navigate(`/purchases/${result.id}`);
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const handleProductChange = (index: number, productId: string) => {
    const product = productMap.get(productId);
    setLines((prev) =>
      prev.map((row, idx) =>
        idx === index
          ? {
              ...row,
              productId,
              unitCost: product ? product.referenceCost : row.unitCost,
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
            ? `تعديل مسودة فاتورة الشراء ${existingInvoice?.invoiceNumber ?? ''}`
            : 'فاتورة شراء جديدة'
        }
        subtitle="عند الاعتماد تزيد الكميات في المخزون ويُحدّث متوسط التكلفة المرجح"
        actions={
          <Link to="/purchases">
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
          <Select
            label="المورد"
            required
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
          >
            <option value="">-- اختر المورد --</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.phone ? ` (${s.phone})` : ''}
              </option>
            ))}
          </Select>
          <Input
            label="رقم فاتورة المورد (اختياري)"
            value={supplierInvoiceNumber}
            onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
            placeholder="مثال: SUP-2026-15"
          />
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
                  { productId: '', quantity: '1', unitCost: '0.00' },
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
                  <th className="px-3 py-2 text-right text-xs font-semibold text-slate-600 w-32">
                    الكمية
                  </th>
                  <th className="px-3 py-2 text-right text-xs font-semibold text-slate-600 w-36">
                    تكلفة الوحدة (YER)
                  </th>
                  <th className="px-3 py-2 text-right text-xs font-semibold text-slate-600 w-36">
                    الإجمالي
                  </th>
                  <th className="px-3 py-2 w-12" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {lines.map((line, index) => {
                  const lineTotal = round2(
                    Number(line.quantity || 0) * Number(line.unitCost || 0),
                  );
                  return (
                    <tr key={index}>
                      <td className="px-3 py-2 min-w-[240px]">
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
                          value={line.unitCost}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((r, i) =>
                                i === index
                                  ? { ...r, unitCost: e.target.value }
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
              placeholder="ملاحظات اختيارية..."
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
                setPaidAmount('0.00');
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
        title="اعتماد فاتورة الشراء"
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
          <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm">
            <div className="flex justify-between font-semibold">
              <span>إجمالي الفاتورة (تقديري):</span>
              <MoneyDisplay amount={preview.total} />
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
            value={paidAmount}
            onChange={(e) => setPaidAmount(e.target.value)}
            hint="اتركه صفراً للشراء الآجل بالكامل"
          />
        </div>
      </Modal>
    </div>
  );
}
