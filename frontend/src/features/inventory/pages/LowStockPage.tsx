import { Printer } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
  DataTable,
  Input,
  PageHeader,
  StatusBadge,
  type DataTableColumn,
} from '../../../components/ui';
import { formatQty, parseApiError } from '../../../utils/format';
import { InventorySubNav } from '../components/InventorySubNav';
import { useLowStock } from '../hooks/useInventory';
import type { LowStockItem } from '../types/inventory.types';

export function LowStockPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error } = useLowStock({
    page,
    limit: 50,
    search: search.trim() || undefined,
  });

  const rows = data?.data ?? [];

  const columns: DataTableColumn<LowStockItem>[] = [
    {
      key: 'code',
      header: 'رمز المنتج',
      render: (r) => <span className="font-mono text-xs">{r.productCode}</span>,
    },
    {
      key: 'name',
      header: 'اسم المنتج',
      render: (r) => (
        <Link
          to={`/inventory/products/${r.productId}/movements`}
          className="font-medium text-slate-900 hover:underline"
        >
          {r.productName}
        </Link>
      ),
    },
    {
      key: 'category',
      header: 'التصنيف',
      render: (r) => r.categoryName ?? '—',
    },
    {
      key: 'currentQuantity',
      header: 'الكمية الحالية',
      render: (r) => (
        <span className="font-mono font-bold text-red-700" dir="ltr">
          {formatQty(r.currentQuantity)} {r.unitName}
        </span>
      ),
    },
    {
      key: 'reorderLevel',
      header: 'حد إعادة الطلب',
      render: (r) => (
        <span className="font-mono text-slate-700" dir="ltr">
          {formatQty(r.reorderLevel)}
        </span>
      ),
    },
    {
      key: 'shortfall',
      header: 'مقدار النقص',
      render: (r) => (
        <span className="font-mono font-semibold text-amber-700" dir="ltr">
          {formatQty(r.shortfall)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'التنبيه',
      render: (r) =>
        r.status === 'OUT_OF_STOCK' ? (
          <StatusBadge label="نفد المخزون" tone="red" />
        ) : (
          <StatusBadge label="تحت حد الطلب" tone="amber" />
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="تقرير نواقص المخزون"
        subtitle="المنتجات النشطة التي وصلت كميتها إلى حد إعادة الطلب أو دونه"
        actions={
          <Button
            variant="secondary"
            icon={<Printer className="h-4 w-4" />}
            onClick={() => window.print()}
            className="print:hidden"
          >
            طباعة القائمة
          </Button>
        }
      />

      <InventorySubNav />

      <Card className="p-4 print:hidden">
        <div className="max-w-md">
          <Input
            label="بحث"
            placeholder="ابحث باسم المنتج أو رمزه..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={rows}
        rowKey={(r) => r.productId}
        isLoading={isLoading}
        isError={isError}
        errorMessage={parseApiError(error, 'تعذر تحميل نواقص المخزون')}
        emptyMessage="ممتاز! جميع المنتجات النشطة فوق حد إعادة الطلب حالياً."
        page={data?.meta.page ?? 1}
        totalPages={data?.meta.totalPages ?? 1}
        total={data?.meta.total}
        onPageChange={setPage}
      />
    </div>
  );
}
