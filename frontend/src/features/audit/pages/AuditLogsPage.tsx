import { useQuery } from '@tanstack/react-query';
import { Eye, Search } from 'lucide-react';
import { useState } from 'react';
import {
  Card,
  DataTable,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  type DataTableColumn,
} from '../../../components/ui';
import { formatDateTime, parseApiError } from '../../../utils/format';
import { auditApi, type AuditLogItem } from '../services/audit-api';

const ENTITY_TYPES = [
  'User',
  'Role',
  'StoreSettings',
  'Category',
  'Unit',
  'Product',
  'Party',
  'SalesInvoice',
  'PurchaseInvoice',
  'PaymentTransaction',
  'Cashbox',
  'Expense',
  'OtherIncome',
  'StockAdjustment',
  'BackupOperation',
];

export function AuditLogsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selected, setSelected] = useState<AuditLogItem | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['audit-logs', { page, search, entityType, from, to }],
    queryFn: () =>
      auditApi.list({
        page,
        limit: 25,
        search: search.trim() || undefined,
        entityType: entityType || undefined,
        from: from || undefined,
        to: to || undefined,
      }),
  });

  const columns: DataTableColumn<AuditLogItem>[] = [
    {
      key: 'createdAt',
      header: 'الوقت',
      render: (r) => (
        <span className="text-xs text-slate-600">
          {formatDateTime(r.createdAt)}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'المستخدم',
      render: (r) =>
        r.actor ? (
          <div>
            <div className="font-medium text-slate-900">
              {r.actor.displayName}
            </div>
            <div className="font-mono text-[11px] text-slate-400">
              {r.actor.username}
            </div>
          </div>
        ) : (
          <span className="text-xs text-slate-400">النظام</span>
        ),
    },
    {
      key: 'action',
      header: 'العملية',
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-slate-800">
          {r.action}
        </span>
      ),
    },
    {
      key: 'entityType',
      header: 'الكيان',
      render: (r) => <StatusBadge label={r.entityType} tone="slate" />,
    },
    {
      key: 'reason',
      header: 'السبب / ملاحظة',
      render: (r) => (
        <span className="max-w-xs truncate text-xs text-slate-600 block">
          {r.reason ?? '—'}
        </span>
      ),
    },
    {
      key: 'details',
      header: 'التفاصيل',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelected(r);
          }}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
          title="عرض البيانات"
        >
          <Eye className="h-4 w-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="سجل التدقيق"
        subtitle="سجل غير قابل للتعديل أو الحذف لجميع العمليات الحساسة في النظام"
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Input
              placeholder="بحث في العملية أو السبب..."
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
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setPage(1);
            }}
          >
            <option value="">كل الكيانات</option>
            {ENTITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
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
        emptyMessage="لا توجد سجلات تدقيق مطابقة"
        page={data?.meta.page ?? page}
        totalPages={data?.meta.totalPages ?? 1}
        total={data?.meta.total}
        onPageChange={setPage}
        onRowClick={(r) => setSelected(r)}
      />

      <Modal
        open={Boolean(selected)}
        title={`تفاصيل التدقيق — ${selected?.action ?? ''}`}
        onClose={() => setSelected(null)}
        size="lg"
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs">
              <div>
                <span className="text-slate-500">المستخدم: </span>
                <strong>{selected.actor?.displayName ?? 'النظام'}</strong>
              </div>
              <div>
                <span className="text-slate-500">الوقت: </span>
                <strong>{formatDateTime(selected.createdAt)}</strong>
              </div>
              <div>
                <span className="text-slate-500">الكيان: </span>
                <strong>{selected.entityType}</strong>
              </div>
              <div>
                <span className="text-slate-500">معرف الطلب: </span>
                <code className="font-mono">{selected.requestId ?? '—'}</code>
              </div>
            </div>
            {selected.reason && (
              <div>
                <div className="text-xs font-semibold text-slate-600 mb-1">
                  السبب:
                </div>
                <p className="rounded-lg border border-slate-200 p-2.5 text-slate-700">
                  {selected.reason}
                </p>
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <div className="text-xs font-semibold text-slate-600 mb-1">
                  البيانات قبل التعديل (beforeData)
                </div>
                <pre
                  dir="ltr"
                  className="max-h-60 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100"
                >
                  {selected.beforeData
                    ? JSON.stringify(selected.beforeData, null, 2)
                    : '—'}
                </pre>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-600 mb-1">
                  البيانات بعد التعديل (afterData)
                </div>
                <pre
                  dir="ltr"
                  className="max-h-60 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-emerald-200"
                >
                  {selected.afterData
                    ? JSON.stringify(selected.afterData, null, 2)
                    : '—'}
                </pre>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
