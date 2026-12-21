import { useQuery } from '@tanstack/react-query';
import { Eye, Plus, Printer, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Button,
  Card,
  DataTable,
  DocumentStatusBadge,
  Input,
  MoneyDisplay,
  PageHeader,
  Select,
  type DataTableColumn,
} from '../../../components/ui';
import { usePermission } from '../../../hooks/usePermission';
import { formatDate, parseApiError } from '../../../utils/format';
import { listPurchaseInvoices } from '../services/purchases-api';
import type { PurchaseInvoiceDto } from '../types/purchases.types';

export function PurchasesListPage() {
  const navigate = useNavigate();
  const canCreate = usePermission('purchases.invoice.create');
  const canPrint = usePermission('purchases.invoice.print');

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [paymentState, setPaymentState] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const { data, isLoading, isError, error } = useQuery({
    queryKey: [
      'purchase-invoices',
      { page, search, status, paymentState, from, to },
    ],
    queryFn: () =>
      listPurchaseInvoices({
        page,
        limit: 20,
        search: search.trim() || undefined,
        status: status || undefined,
        paymentState: paymentState || undefined,
        from: from || undefined,
        to: to || undefined,
      }),
  });

  const columns: DataTableColumn<PurchaseInvoiceDto>[] = [
    {
      key: 'invoiceNumber',
      header: 'رقم الفاتورة',
      render: (row) => (
        <span className="font-mono font-semibold text-slate-900">
          {row.invoiceNumber}
        </span>
      ),
    },
    {
      key: 'supplierInvoiceNumber',
      header: 'مرجع المورد',
      render: (row) => (
        <span className="font-mono text-xs text-slate-600">
          {row.supplierInvoiceNumber ?? '—'}
        </span>
      ),
    },
    {
      key: 'invoiceDate',
      header: 'التاريخ',
      render: (row) => formatDate(row.invoiceDate),
    },
    {
      key: 'supplierName',
      header: 'المورد',
      render: (row) => row.supplierName,
    },
    {
      key: 'status',
      header: 'الحالة',
      render: (row) => <DocumentStatusBadge status={row.status} />,
    },
    {
      key: 'paymentState',
      header: 'السداد',
      render: (row) =>
        row.status === 'POSTED' ? (
          <DocumentStatusBadge status={row.paymentState} />
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'totalAmount',
      header: 'الإجمالي',
      render: (row) => <MoneyDisplay amount={row.totalAmount} />,
    },
    {
      key: 'remainingAmount',
      header: 'المتبقي',
      render: (row) =>
        row.status === 'POSTED' ? (
          <MoneyDisplay
            amount={row.remainingAmount}
            className={
              Number(row.remainingAmount) > 0
                ? 'font-semibold text-red-600'
                : 'text-emerald-600'
            }
          />
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'actions',
      header: 'إجراءات',
      render: (row) => (
        <div
          className="flex items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Link
            to={`/purchases/${row.id}`}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            title="عرض التفاصيل"
          >
            <Eye className="h-4 w-4" />
          </Link>
          {canPrint && (
            <Link
              to={`/purchases/${row.id}/print`}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              title="طباعة"
            >
              <Printer className="h-4 w-4" />
            </Link>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="فواتير المشتريات"
        subtitle="إدارة مسودات المشتريات وتوريد المخزون ومدفوعات الموردين"
        actions={
          canCreate && (
            <Button
              icon={<Plus className="h-4 w-4" />}
              onClick={() => navigate('/purchases/new')}
            >
              فاتورة شراء جديدة
            </Button>
          )
        }
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Input
              placeholder="بحث برقم الفاتورة أو المورد..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          </div>
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">كل الحالات</option>
            <option value="DRAFT">مسودة</option>
            <option value="POSTED">معتمد</option>
            <option value="CANCELLED">ملغى / معكوس</option>
          </Select>
          <Select
            value={paymentState}
            onChange={(e) => {
              setPaymentState(e.target.value);
              setPage(1);
            }}
          >
            <option value="">كل حالات السداد</option>
            <option value="PAID">مدفوع بالكامل</option>
            <option value="PARTIALLY_PAID">مدفوع جزئياً</option>
            <option value="UNPAID">غير مدفوع</option>
          </Select>
          <Input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
          <Input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        rowKey={(r) => r.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={parseApiError(error)}
        emptyMessage="لا توجد فواتير شراء مطابقة"
        page={data?.meta.page ?? page}
        totalPages={data?.meta.totalPages ?? 1}
        total={data?.meta.total}
        onPageChange={setPage}
        onRowClick={(row) => navigate(`/purchases/${row.id}`)}
      />
    </div>
  );
}
