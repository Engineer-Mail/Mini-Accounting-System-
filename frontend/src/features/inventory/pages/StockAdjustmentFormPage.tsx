import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  Input,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '../../../components/ui';
import {
  formatQty,
  parseApiError,
  toDateInputValue,
} from '../../../utils/format';
import { fetchActiveProducts } from '../../shared/lookups-api';
import { InventorySubNav } from '../components/InventorySubNav';
import {
  useStockAdjustment,
  useStockAdjustmentMutations,
} from '../hooks/useInventory';
import type { StockAdjustmentDirection } from '../types/inventory.types';

interface DraftLine {
  productId: string;
  direction: StockAdjustmentDirection;
  quantity: string;
  unitCost: string;
}

export function StockAdjustmentFormPage() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const { data: existing, isLoading: loadingExisting } = useStockAdjustment(id);
  const { data: products = [], isLoading: loadingProducts } = useQuery({
    queryKey: ['lookups', 'active-products'],
    queryFn: () => fetchActiveProducts(),
  });
  const { create, update } = useStockAdjustmentMutations();

  const [adjustmentDate, setAdjustmentDate] = useState(toDateInputValue());
  const [reason, setReason] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([
    { productId: '', direction: 'DECREASE', quantity: '1', unitCost: '' },
  ]);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!existing) return;
    setAdjustmentDate(toDateInputValue(new Date(existing.adjustmentDate)));
    setReason(existing.reason);
    setLines(
      existing.items.map((item) => ({
        productId: item.productId,
        direction: item.direction,
        quantity: item.quantity,
        unitCost: item.unitCost ?? '',
      })),
    );
  }, [existing]);

  const productMap = new Map(products.map((p) => [p.id, p]));

  const updateLine = (index: number, patch: Partial<DraftLine>) => {
    setLines((prev) =>
      prev.map((line, i) => (i === index ? { ...line, ...patch } : line)),
    );
  };

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      { productId: '', direction: 'DECREASE', quantity: '1', unitCost: '' },
    ]);
  };

  const removeLine = (index: number) => {
    setLines((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!reason.trim()) {
      setFormError('سبب التسوية إلزامي');
      return;
    }
    if (lines.length === 0 || lines.some((l) => !l.productId)) {
      setFormError('يجب اختيار المنتج في جميع البنود');
      return;
    }

    const payload = {
      adjustmentDate: new Date(`${adjustmentDate}T12:00:00`).toISOString(),
      reason: reason.trim(),
      items: lines.map((l) => ({
        productId: l.productId,
        direction: l.direction,
        quantity: l.quantity.trim(),
        unitCost:
          l.direction === 'INCREASE' && l.unitCost.trim()
            ? l.unitCost.trim()
            : null,
      })),
    };

    try {
      const saved =
        isEdit && id
          ? await update.mutateAsync({ id, payload })
          : await create.mutateAsync(payload);
      toast.success('تم حفظ مسودة تسوية المخزون بنجاح');
      navigate(`/inventory/adjustments/${saved.id}`);
    } catch (err) {
      setFormError(parseApiError(err, 'تعذر حفظ تسوية المخزون'));
    }
  };

  if (isEdit && loadingExisting) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        جارٍ تحميل بيانات التسوية...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={isEdit ? 'تعديل مسودة تسوية مخزون' : 'إنشاء تسوية مخزون جديدة'}
        subtitle="المسودة لا تؤثر على المخزون حتى يتم اعتمادها بشكل صريح"
        actions={
          <Link to="/inventory/adjustments">
            <Button variant="secondary" icon={<ArrowRight className="h-4 w-4" />}>
              العودة للقائمة
            </Button>
          </Link>
        }
      />

      <InventorySubNav />

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card className="p-5 space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="تاريخ التسوية"
              type="date"
              required
              value={adjustmentDate}
              onChange={(e) => setAdjustmentDate(e.target.value)}
            />
          </div>

          <Textarea
            label="سبب التسوية"
            required
            placeholder="مثال: فرق الجرد الشهري / تلف بضاعة / تصحيح رصيد..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">بنود التسوية</h3>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={<Plus className="h-4 w-4" />}
              onClick={addLine}
            >
              إضافة منتج
            </Button>
          </div>

          <div className="space-y-3">
            {lines.map((line, index) => {
              const product = productMap.get(line.productId);
              const currentQty = Number(product?.currentQuantity ?? 0);
              const qtyVal = Number(line.quantity || 0);
              const projected =
                line.direction === 'INCREASE'
                  ? currentQty + qtyVal
                  : currentQty - qtyVal;
              const isProjectedNegative =
                Boolean(product) && Number.isFinite(projected) && projected < 0;

              return (
                <div
                  key={index}
                  className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 lg:grid-cols-12"
                >
                  <div className="lg:col-span-4">
                    <Select
                      label="المنتج"
                      required
                      disabled={loadingProducts}
                      value={line.productId}
                      onChange={(e) => {
                        const selected = productMap.get(e.target.value);
                        updateLine(index, {
                          productId: e.target.value,
                          unitCost: selected?.referenceCost ?? '',
                        });
                      }}
                    >
                      <option value="">اختر منتجاً...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.code}) — المتاح: {formatQty(p.currentQuantity)}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="lg:col-span-2">
                    <Select
                      label="الاتجاه"
                      value={line.direction}
                      onChange={(e) =>
                        updateLine(index, {
                          direction: e.target.value as StockAdjustmentDirection,
                        })
                      }
                    >
                      <option value="INCREASE">زيادة (+)</option>
                      <option value="DECREASE">نقصان (-)</option>
                    </Select>
                  </div>

                  <div className="lg:col-span-2">
                    <Input
                      label="الكمية"
                      type="number"
                      step={product?.allowDecimals ? '0.001' : '1'}
                      min="0.001"
                      required
                      value={line.quantity}
                      onChange={(e) =>
                        updateLine(index, { quantity: e.target.value })
                      }
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <Input
                      label="تكلفة الوحدة (للزيادة)"
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={line.direction !== 'INCREASE'}
                      placeholder={product?.referenceCost ?? '0.00'}
                      value={line.unitCost}
                      onChange={(e) =>
                        updateLine(index, { unitCost: e.target.value })
                      }
                    />
                  </div>

                  <div className="flex flex-col justify-between lg:col-span-2">
                    <div className="text-xs text-slate-600">
                      <div>
                        الحالي:{' '}
                        <strong className="font-mono">
                          {product ? formatQty(currentQty) : '—'}
                        </strong>
                      </div>
                      <div
                        className={
                          isProjectedNegative
                            ? 'font-bold text-red-600'
                            : 'text-emerald-700'
                        }
                      >
                        المتوقع:{' '}
                        <strong className="font-mono">
                          {product ? formatQty(projected) : '—'}
                        </strong>
                      </div>
                    </div>
                    {lines.length > 1 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        icon={<Trash2 className="h-3.5 w-3.5 text-red-600" />}
                        onClick={() => removeLine(index)}
                      >
                        حذف
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <div className="flex justify-end gap-2">
          <Link to="/inventory/adjustments">
            <Button type="button" variant="secondary">
              إلغاء
            </Button>
          </Link>
          <Button
            type="submit"
            icon={<Save className="h-4 w-4" />}
            isLoading={create.isPending || update.isPending}
          >
            حفظ كمسودة
          </Button>
        </div>
      </form>
    </div>
  );
}
