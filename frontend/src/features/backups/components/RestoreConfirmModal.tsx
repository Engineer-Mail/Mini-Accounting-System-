import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Input, Modal } from '../../../components/ui';
import type { RestoreValidationResult } from '../types/backups.types';

interface RestoreConfirmModalProps {
  open: boolean;
  validation: RestoreValidationResult | null;
  isLoading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function RestoreConfirmModal({
  open,
  validation,
  isLoading,
  onClose,
  onConfirm,
}: RestoreConfirmModalProps) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [confirmPhrase, setConfirmPhrase] = useState('');

  useEffect(() => {
    if (open) {
      setAcknowledged(false);
      setConfirmPhrase('');
    }
  }, [open]);

  const canProceed = acknowledged && confirmPhrase.trim() === 'استعادة';

  return (
    <Modal
      open={open}
      title="تأكيد استعادة النسخة الاحتياطية"
      onClose={onClose}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isLoading}>
            إلغاء
          </Button>
          <Button
            variant="danger"
            disabled={!canProceed}
            isLoading={isLoading}
            onClick={onConfirm}
          >
            تنفيذ الاستعادة واستبدال البيانات
          </Button>
        </>
      }
    >
      {validation && (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <div className="font-bold">تحذير: إجراء حساس لا يمكن التراجع عنه</div>
              <p className="mt-1 text-xs leading-relaxed">{validation.warning}</p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1 text-slate-700">
            <div>
              <strong>اسم الملف:</strong>{' '}
              <span className="font-mono">{validation.fileName}</span>
            </div>
            <div>
              <strong>الحجم:</strong>{' '}
              {(validation.fileSizeBytes / 1024).toFixed(1)} KB
            </div>
            <div>
              <strong>عدد الجداول المتحققة:</strong> {validation.tablesDetected}
            </div>
            <div>
              <strong>التحقق من البصمة (SHA-256):</strong>{' '}
              {validation.checksumVerified ? 'متطابقة ✓' : 'ملف خارجي (بدون ملف metadata)'}
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-800">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300"
            />
            <span>
              أقرّ بأن استعادة هذه النسخة ستستبدل كافة البيانات الحالية في قاعدة
              البيانات بالكامل.
            </span>
          </label>

          <Input
            label='اكتب كلمة "استعادة" للتأكيد النهائي'
            placeholder="استعادة"
            value={confirmPhrase}
            onChange={(e) => setConfirmPhrase(e.target.value)}
          />
        </div>
      )}
    </Modal>
  );
}
