import { AlertTriangle, History, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Button,
  Card,
  DataTable,
  Input,
  MoneyDisplay,
  PageHeader,
  StatusBadge,
  type DataTableColumn,
} from '../../../components/ui';
import { formatQty, parseApiError } from '../../../utils/format';
import { useAuth } from '../../auth/context/AuthContext';
import { InventorySubNav } from '../components/InventorySubNav';
import { useInventoryBalances } from '../hooks/useInventory';
import type { InventoryBalanceItem } from '../types/inventory.types';

export function InventoryOverviewPage() {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error } = useInventoryBalances({
    page,
    limit: 20,
    search: search.trim() || undefined,
    lowStockOnly: lowStockOnly || undefined,
    isActive: true,
  });

  const rows = data?.data ?? [];
  const hasIncompleteCost = rows.some((r) => r.hasIncompleteCost);
  const pageStockValue = rows.reduce((sum, r) => sum + Number(r.stockValue), 0);
  const pageLowCount = rows.filter((r) => r.isLowStock).length;

  const columns: DataTableColumn<InventoryBalanceItem>[] = [
    {
      key: 'code',
      header: 'رمز المنتج',
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-slate-700">
          {r.productCode}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'اسم المنتج',
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900">{r.productName}</div>
          {r.categoryName && (
            <div className="text-xs text-slate-500">{r.categoryName}</div>
          )}
        </div>
      ),
    },
    {
      key: 'qty',
      header: 'الكمية الحالية',
      render: (r) => (
        <span className="font-mono font-semibold" dir="ltr">
          {formatQty(r.currentQuantity)} {r.unitName}
        </span>
      ),
    },
    {
      key: 'reorder',
      header: 'حد إعادة الطلب',
      render: (r) => (
        <span className="font-mono text-slate-600" dir="ltr">
          {formatQty(r.reorderLevel)}
        </span>
      ),
    },
    {
      key: 'avgCost',
      header: 'متوسط التكلفة',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <MoneyDisplay amount={r.avgUnitCost} />
          {r.hasIncompleteCost && (
            <StatusBadge label="تكلفة غير مكتملة" tone="amber" />
          )}
        </div>
      ),
    },
    {
      key: 'value',
      header: 'قيمة المخزون',
      render: (r) => <MoneyDisplay amount={r.stockValue} className="font-semibold" />,
    },
    {
      key: 'status',
      header: 'الحالة',
      render: (r) =>
        r.isOutOfStock ? (
          <StatusBadge label="نفد المخزون" tone="red" />
        ) : r.isLowStock ? (
          <StatusBadge label="مخزون منخفض" tone="amber" />
        ) : (
          <StatusBadge label="متوفر" tone="emerald" />
        ),
    },
    {
      key: 'actions',
      header: 'إجراءات',
      render: (r) => (
        <div className="flex items-center gap-2">
          <Link
            to={`/inventory/products/${r.productId}/movements`}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <History className="h-3.5 w-3.5" />
            <span>الحركات</span>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="المخزون والأرصدة"
        subtitle="الكميات الحالية المستخرجة من حركات المخزون المعتمدة وتقييم متوسط التكلفة المرجح"
        actions={
          hasPermission('inventory.adjust') && (
            <Button
              icon={<Plus className="h-4 w-4" />}
              onClick={() => navigate('/inventory/adjustments/new')}
            >
              تسوية مخزون جديدة
            </Button>
          )
        }
      />

      <InventorySubNav />

      {hasIncompleteCost && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            توجد منتجات بتكلفة افتتاحية غير مكتملة؛ تقييم المخزون الإداري قد يكون
            غير مكتمل حتى تزويد التكلفة المرجعية.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-500">إجمالي المنتجات المعروضة</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {data?.meta.total ?? 0}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-500">منخفضة / نافدة في الصفحة</div>
          <div className="mt-1 text-2xl font-bold text-amber-600">
            {pageLowCount}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-500">
            قيمة المخزون الإدارية (الصفحة)
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            <MoneyDisplay amount={pageStockValue} />
          </div>
        </Card>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[240px] flex-1">
            <Input
              label="بحث عن منتج"
              placeholder="ابحث بالاسم أو الرمز..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => {
                setLowStockOnly(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>عرض النواقص فقط</span>
          </label>
          <Button
            variant="secondary"
            icon={<Search className="h-4 w-4" />}
            onClick={() => {
              setSearch('');
              setLowStockOnly(false);
              setPage(1);
            }}
          >
            إعادة تعيين
          </Button>
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={rows}
        rowKey={(r) => r.productId}
        isLoading={isLoading}
        isError={isError}
        errorMessage={parseApiError(error, 'تعذر تحميل أرصدة المخزون')}
        emptyMessage="لا توجد منتجات مطابقة لمعايير البحث"
        page={data?.meta.page ?? 1}
        totalPages={data?.meta.totalPages ?? 1}
        total={data?.meta.total}
        onPageChange={setPage}
      />
    </div>
  );
}
