import { ArrowRight, CheckCircle2, Edit3, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  ConfirmDialog,
  DocumentStatusBadge,
  MoneyDisplay,
  PageHeader,
  StatusBadge,
  useToast,
} from '../../../components/ui';
import {
  formatDate,
  formatDateTime,
  formatQty,
  parseApiError,
} from '../../../utils/format';
import { useAuth } from '../../auth/context/AuthContext';
import { InventorySubNav } from '../components/InventorySubNav';
import {
  useStockAdjustment,
  useStockAdjustmentMutations,
} from '../hooks/useInventory';

export function StockAdjustmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const toast = useToast();

  const { data: adj, isLoading, isError, error } = useStockAdjustment(id);
  const { post, cancel } = useStockAdjustmentMutations();

  const [showPostDialog, setShowPostDialog] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);

  const canAdjust = hasPermission('inventory.adjust');

  const handlePost = async () => {
    if (!id) return;
    try {
      await post.mutateAsync({
        id,
        idempotencyKey: `adj-post-${id}-${Date.now()}`,
      });
      toast.success('تم اعتماد تسوية المخزون وتحديث الأرصدة بنجاح');
      setShowPostDialog(false);
    } catch (err) {
      toast.error(parseApiError(err, 'تعذر اعتماد التسوية'));
    }
  };

  const handleCancel = async (reason: string) => {
    if (!id) return;
    try {
      await cancel.mutateAsync({ id, reason });
      toast.success('تم عكس تسوية المخزون وإعادة الكميات بنجاح');
      setShowCancelDialog(false);
    } catch (err) {
      toast.error(parseApiError(err, 'تعذر عكس التسوية'));
    }
  };

  if (isLoading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        جارٍ تحميل تفاصيل التسوية...
      </div>
    );
  }

  if (isError || !adj) {
    return (
      <Card className="p-6 text-center text-red-600">
        {parseApiError(error, 'لم يتم العثور على تسوية المخزون')}
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={`تسوية مخزون ${adj.adjustmentNumber}`}
        subtitle={`التاريخ: ${formatDate(adj.adjustmentDate)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/inventory/adjustments">
              <Button variant="secondary" icon={<ArrowRight className="h-4 w-4" />}>
                العودة
              </Button>
            </Link>
            {canAdjust && adj.status === 'DRAFT' && (
              <>
                <Button
                  variant="secondary"
                  icon={<Edit3 className="h-4 w-4" />}
                  onClick={() => navigate(`/inventory/adjustments/${adj.id}/edit`)}
                >
                  تعديل المسودة
                </Button>
                <Button
                  variant="success"
                  icon={<CheckCircle2 className="h-4 w-4" />}
                  onClick={() => setShowPostDialog(true)}
                >
                  اعتماد التسوية
                </Button>
              </>
            )}
            {canAdjust && adj.status === 'POSTED' && (
              <Button
                variant="danger"
                icon={<RotateCcw className="h-4 w-4" />}
                onClick={() => setShowCancelDialog(true)}
              >
                إلغاء / عكس التسوية
              </Button>
            )}
          </div>
        }
      />

      <InventorySubNav />

      <Card className="p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-sm">
          <div>
            <div className="text-xs text-slate-500">الحالة</div>
            <div className="mt-1">
              <DocumentStatusBadge status={adj.status} />
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">أنشئت بواسطة</div>
            <div className="mt-1 font-medium text-slate-900">
              {adj.createdByName ?? '—'} · {formatDateTime(adj.createdAt)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">الاعتماد</div>
            <div className="mt-1 font-medium text-slate-900">
              {adj.postedAt
                ? `${adj.postedByName ?? '—'} · ${formatDateTime(adj.postedAt)}`
                : 'لم تُعتمد بعد'}
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
          <span className="font-semibold text-slate-700">سبب التسوية: </span>
          <span className="text-slate-800">{adj.reason}</span>
        </div>

        {adj.status === 'CANCELLED' && adj.cancellationReason && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <strong>سبب الإلغاء / العكس: </strong>
            {adj.cancellationReason} ({formatDateTime(adj.cancelledAt)})
          </div>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                  المنتج
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                  الاتجاه
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                  الكمية
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                  التكلفة
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                  الكمية قبل
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                  الكمية بعد
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {adj.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3">
                    <Link
                      to={`/inventory/products/${item.productId}/movements`}
                      className="font-medium text-slate-900 hover:underline"
                    >
                      {item.productName}{' '}
                      <span className="font-mono text-xs text-slate-500">
                        ({item.productCode})
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {item.direction === 'INCREASE' ? (
                      <StatusBadge label="زيادة (+)" tone="emerald" />
                    ) : (
                      <StatusBadge label="نقصان (-)" tone="amber" />
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold" dir="ltr">
                    {formatQty(item.quantity)} {item.unitName}
                  </td>
                  <td className="px-4 py-3">
                    {item.unitCost ? (
                      <MoneyDisplay amount={item.unitCost} />
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-600" dir="ltr">
                    {item.quantityBefore !== null
                      ? formatQty(item.quantityBefore)
                      : '—'}
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900" dir="ltr">
                    {item.quantityAfter !== null
                      ? formatQty(item.quantityAfter)
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmDialog
        open={showPostDialog}
        title="اعتماد تسوية المخزون"
        description="سيتم تطبيق التعديلات على أرصدة المخزون فوراً ولا يمكن تعديل التسوية بعد الاعتماد. هل أنت متأكد؟"
        confirmLabel="اعتماد الآن"
        variant="success"
        isLoading={post.isPending}
        onClose={() => setShowPostDialog(false)}
        onConfirm={() => void handlePost()}
      />

      <ConfirmDialog
        open={showCancelDialog}
        title="إلغاء وعكس تسوية المخزون"
        description="سيتم إنشاء حركات عكسية لإلغاء أثر هذه التسوية مع الاحتفاظ بالسجل الأصلي."
        confirmLabel="تأكيد العكس"
        variant="danger"
        requireReason
        reasonLabel="سبب الإلغاء (إلزامي)"
        isLoading={cancel.isPending}
        onClose={() => setShowCancelDialog(false)}
        onConfirm={(r) => void handleCancel(r)}
      />
    </div>
  );
}
