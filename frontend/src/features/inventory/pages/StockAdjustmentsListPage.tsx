import { Eye, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Button,
  Card,
  DataTable,
  DocumentStatusBadge,
  Input,
  PageHeader,
  Select,
  type DataTableColumn,
} from '../../../components/ui';
import { formatDate, parseApiError } from '../../../utils/format';
import { useAuth } from '../../auth/context/AuthContext';
import { InventorySubNav } from '../components/InventorySubNav';
import { useStockAdjustments } from '../hooks/useInventory';
import type { DocumentStatus, StockAdjustment } from '../types/inventory.types';

export function StockAdjustmentsListPage() {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<DocumentStatus | ''>('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error } = useStockAdjustments({
    page,
    limit: 20,
    search: search.trim() || undefined,
    status,
  });

  const columns: DataTableColumn<StockAdjustment>[] = [
    {
      key: 'number',
      header: 'رقم التسوية',
      render: (a) => (
        <span className="font-mono text-xs font-semibold text-slate-900">
          {a.adjustmentNumber}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'التاريخ',
      render: (a) => formatDate(a.adjustmentDate),
    },
    {
      key: 'reason',
      header: 'سبب التسوية',
      render: (a) => <span className="max-w-md truncate block">{a.reason}</span>,
    },
    {
      key: 'items',
      header: 'عدد البنود',
      render: (a) => a.items.length,
    },
    {
      key: 'status',
      header: 'الحالة',
      render: (a) => <DocumentStatusBadge status={a.status} />,
    },
    {
      key: 'createdBy',
      header: 'بواسطة',
      render: (a) => a.createdByName ?? '—',
    },
    {
      key: 'actions',
      header: 'إجراءات',
      render: (a) => (
        <Link
          to={`/inventory/adjustments/${a.id}`}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>عرض</span>
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="تسويات المخزون"
        subtitle="زيادة أو إنقاص كميات المخزون بسبب موثق وحفظ الكميات قبل وبعد الاعتماد"
        actions={
          hasPermission('inventory.adjust') && (
            <Button
              icon={<Plus className="h-4 w-4" />}
              onClick={() => navigate('/inventory/adjustments/new')}
            >
              تسوية جديدة
            </Button>
          )
        }
      />

      <InventorySubNav />

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Input
            label="بحث"
            placeholder="رقم التسوية أو السبب..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Select
            label="الحالة"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as DocumentStatus | '');
              setPage(1);
            }}
          >
            <option value="">الكل</option>
            <option value="DRAFT">مسودة</option>
            <option value="POSTED">معتمدة</option>
            <option value="CANCELLED">ملغاة / معكوسة</option>
          </Select>
          <div className="flex items-end">
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => {
                setSearch('');
                setStatus('');
                setPage(1);
              }}
            >
              إعادة تعيين
            </Button>
          </div>
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        rowKey={(a) => a.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={parseApiError(error, 'تعذر تحميل تسويات المخزون')}
        emptyMessage="لا توجد تسويات مخزون مسجلة بعد"
        page={data?.meta.page ?? 1}
        totalPages={data?.meta.totalPages ?? 1}
        total={data?.meta.total}
        onPageChange={setPage}
        onRowClick={(a) => navigate(`/inventory/adjustments/${a.id}`)}
      />
    </div>
  );
}
