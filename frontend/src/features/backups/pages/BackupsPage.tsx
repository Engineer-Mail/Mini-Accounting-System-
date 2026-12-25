import {
  CheckCircle2,
  DatabaseBackup,
  Download,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  DataTable,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  useToast,
  type DataTableColumn,
} from '../../../components/ui';
import { formatDateTime, parseApiError } from '../../../utils/format';
import { useAuth } from '../../auth/context/AuthContext';
import { RestoreConfirmModal } from '../components/RestoreConfirmModal';
import {
  useBackupMutations,
  useBackupOperations,
  useDefaultBackupPath,
} from '../hooks/useBackups';
import { downloadBackupFile } from '../services/backups-api';
import type {
  BackupOperation,
  RestoreExecutionResult,
  RestoreValidationResult,
} from '../types/backups.types';

function formatBytes(bytes: number | null): string {
  if (bytes === null || bytes === undefined) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function BackupsPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canCreate = hasPermission('backup.create');
  const canRestore = hasPermission('backup.restore');

  const [page, setPage] = useState(1);
  const { data: defaultPath } = useDefaultBackupPath(canCreate);
  const { data: opsData, isLoading, isError, error } = useBackupOperations(page, 15);
  const { create, validateRestore, executeRestore } = useBackupMutations();

  const [destinationPath, setDestinationPath] = useState('');
  const [lastCreated, setLastCreated] = useState<BackupOperation | null>(null);

  // Restore state
  const [selectedBackupId, setSelectedBackupId] = useState('');
  const [customRestorePath, setCustomRestorePath] = useState('');
  const [validationResult, setValidationResult] =
    useState<RestoreValidationResult | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [restoreResult, setRestoreResult] =
    useState<RestoreExecutionResult | null>(null);

  useEffect(() => {
    if (defaultPath && !destinationPath) {
      setDestinationPath(defaultPath);
    }
  }, [defaultPath, destinationPath]);

  const completedBackups = (opsData?.data ?? []).filter(
    (op) => op.operationType === 'CREATE' && op.status === 'SUCCEEDED',
  );

  const handleCreateBackup = async () => {
    setLastCreated(null);
    try {
      const created = await create.mutateAsync(destinationPath);
      setLastCreated(created);
      toast.success('تم إنشاء النسخة الاحتياطية والتحقق من سلامتها بنجاح');
    } catch (err) {
      toast.error(parseApiError(err, 'فشل إنشاء النسخة الاحتياطية'));
    }
  };

  const handleValidateRestore = async () => {
    setValidationResult(null);
    setRestoreResult(null);
    try {
      const payload = selectedBackupId
        ? { backupId: selectedBackupId }
        : { backupFilePath: customRestorePath.trim() };
      const res = await validateRestore.mutateAsync(payload);
      setValidationResult(res);
      toast.success('الملف صالح ومتوافق — يرجى مراجعة التحذير للتأكيد');
    } catch (err) {
      toast.error(parseApiError(err, 'فشل التحقق من ملف النسخة الاحتياطية'));
    }
  };

  const handleExecuteRestore = async () => {
    try {
      const payload = selectedBackupId
        ? { backupId: selectedBackupId, confirmation: true }
        : { backupFilePath: customRestorePath.trim(), confirmation: true };
      const res = await executeRestore.mutateAsync(payload);
      setRestoreResult(res);
      setConfirmOpen(false);
      setValidationResult(null);
      toast.success(res.message);
    } catch (err) {
      toast.error(parseApiError(err, 'فشلت عملية الاستعادة'));
      setConfirmOpen(false);
    }
  };

  const handleDownload = async (op: BackupOperation) => {
    try {
      await downloadBackupFile(op.id, op.fileName);
    } catch (err) {
      toast.error(parseApiError(err, 'تعذر تحميل ملف النسخة الاحتياطية'));
    }
  };

  const columns: DataTableColumn<BackupOperation>[] = [
    {
      key: 'type',
      header: 'نوع العملية',
      render: (op) =>
        op.operationType === 'CREATE' ? (
          <StatusBadge label="نسخ احتياطي" tone="blue" />
        ) : (
          <StatusBadge label="استعادة" tone="indigo" />
        ),
    },
    {
      key: 'status',
      header: 'الحالة',
      render: (op) => {
        if (op.status === 'SUCCEEDED') {
          return <StatusBadge label="مكتمل" tone="emerald" />;
        }
        if (op.status === 'FAILED') {
          return <StatusBadge label="فشل" tone="red" />;
        }
        return <StatusBadge label="قيد التنفيذ" tone="amber" />;
      },
    },
    {
      key: 'fileName',
      header: 'اسم الملف',
      render: (op) => (
        <div>
          <div className="font-mono text-xs font-medium text-slate-900">
            {op.fileName}
          </div>
          {op.errorMessage && (
            <div className="mt-0.5 text-xs text-red-600">{op.errorMessage}</div>
          )}
        </div>
      ),
    },
    {
      key: 'size',
      header: 'الحجم',
      render: (op) => (
        <span className="font-mono text-xs" dir="ltr">
          {formatBytes(op.fileSizeBytes)}
        </span>
      ),
    },
    {
      key: 'started',
      header: 'وقت التنفيذ',
      render: (op) => (
        <span className="text-xs text-slate-600">
          {formatDateTime(op.startedAt)}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'بواسطة',
      render: (op) => op.initiatedByName ?? '—',
    },
    {
      key: 'actions',
      header: 'تحميل',
      render: (op) =>
        op.operationType === 'CREATE' && op.status === 'SUCCEEDED' && canCreate ? (
          <Button
            size="sm"
            variant="secondary"
            icon={<Download className="h-3.5 w-3.5" />}
            onClick={() => void handleDownload(op)}
          >
            تحميل
          </Button>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="النسخ الاحتياطي والاستعادة"
        subtitle="إنشاء نسخ احتياطية كاملة لقاعدة البيانات مع التحقق التلقائي والاستعادة الآمنة"
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Create Backup Card */}
        {canCreate && (
          <Card className="p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <DatabaseBackup className="h-5 w-5 text-slate-700" />
              <h3 className="text-base font-bold text-slate-900">
                إنشاء نسخة احتياطية جديدة
              </h3>
            </div>

            <Input
              label="مسار حفظ النسخة الاحتياطية على الخادم"
              placeholder={defaultPath || './var/backups'}
              value={destinationPath}
              onChange={(e) => setDestinationPath(e.target.value)}
              hint="يتحقق النظام من صلاحية الكتابة وسلامة الملف قبل إعلان النجاح"
            />

            <Button
              variant="primary"
              icon={<DatabaseBackup className="h-4 w-4" />}
              isLoading={create.isPending}
              onClick={() => void handleCreateBackup()}
            >
              إنشاء نسخة احتياطية الآن
            </Button>

            {lastCreated && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-sm">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  <span>تم إنشاء النسخة الاحتياطية بنجاح</span>
                </div>
                <div>
                  <strong>الملف:</strong>{' '}
                  <span className="font-mono">{lastCreated.fileName}</span>
                </div>
                <div>
                  <strong>المسار:</strong>{' '}
                  <span className="font-mono break-all">{lastCreated.filePath}</span>
                </div>
                <div>
                  <strong>الحجم:</strong> {formatBytes(lastCreated.fileSizeBytes)}
                </div>
                {lastCreated.checksumSha256 && (
                  <div className="truncate">
                    <strong>SHA-256:</strong>{' '}
                    <span className="font-mono">{lastCreated.checksumSha256}</span>
                  </div>
                )}
              </div>
            )}
          </Card>
        )}

        {/* Restore Backup Card */}
        {canRestore && (
          <Card className="p-6 space-y-4 border-red-200/80">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <RotateCcw className="h-5 w-5 text-red-600" />
              <h3 className="text-base font-bold text-slate-900">
                استعادة نسخة احتياطية (إجراء حساس)
              </h3>
            </div>

            <Select
              label="اختر نسخة احتياطية من السجل"
              value={selectedBackupId}
              onChange={(e) => {
                setSelectedBackupId(e.target.value);
                setValidationResult(null);
              }}
            >
              <option value="">— أو أدخل مسار ملف يدوياً أدناه —</option>
              {completedBackups.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.fileName} ({formatDateTime(b.startedAt)})
                </option>
              ))}
            </Select>

            {!selectedBackupId && (
              <Input
                label="أو مسار ملف النسخة الاحتياطية المحلي"
                placeholder="D:\Backups\MiniAccounting_20261222_120000.dump"
                value={customRestorePath}
                onChange={(e) => {
                  setCustomRestorePath(e.target.value);
                  setValidationResult(null);
                }}
              />
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                icon={<ShieldCheck className="h-4 w-4" />}
                disabled={!selectedBackupId && !customRestorePath.trim()}
                isLoading={validateRestore.isPending}
                onClick={() => void handleValidateRestore()}
              >
                1. فحص صلاحية الملف
              </Button>

              {validationResult && (
                <Button
                  variant="danger"
                  icon={<RotateCcw className="h-4 w-4" />}
                  onClick={() => setConfirmOpen(true)}
                >
                  2. المتابعة لتأكيد الاستعادة
                </Button>
              )}
            </div>

            {validationResult && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-1">
                <div className="font-bold">نتيجة الفحص: الملف صالح ومتوافق ✓</div>
                <div>{validationResult.warning}</div>
              </div>
            )}

            {restoreResult && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 space-y-1">
                <div className="font-bold text-sm">{restoreResult.message}</div>
                <div>
                  التحقق بعد الاستعادة: المتجر ({restoreResult.verification.storeName ?? '—'})
                  · المستخدمون: {restoreResult.verification.usersCount} · المنتجات:{' '}
                  {restoreResult.verification.productsCount} · الصناديق:{' '}
                  {restoreResult.verification.cashboxesCount}
                </div>
              </div>
            )}
          </Card>
        )}
      </div>

      {/* Operations History */}
      <div className="space-y-2">
        <h3 className="text-base font-bold text-slate-900">
          سجل عمليات النسخ الاحتياطي والاستعادة
        </h3>
        <DataTable
          columns={columns}
          data={opsData?.data ?? []}
          rowKey={(op) => op.id}
          isLoading={isLoading}
          isError={isError}
          errorMessage={parseApiError(error, 'تعذر تحميل سجل النسخ الاحتياطي')}
          emptyMessage="لا توجد عمليات نسخ احتياطي مسجلة حتى الآن"
          page={opsData?.meta.page ?? 1}
          totalPages={opsData?.meta.totalPages ?? 1}
          total={opsData?.meta.total}
          onPageChange={setPage}
        />
      </div>

      <RestoreConfirmModal
        open={confirmOpen}
        validation={validationResult}
        isLoading={executeRestore.isPending}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void handleExecuteRestore()}
      />
    </div>
  );
}
