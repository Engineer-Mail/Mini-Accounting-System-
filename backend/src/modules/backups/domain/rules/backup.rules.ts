import * as path from 'node:path';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';

export const REQUIRED_SCHEMA_TABLES = [
  '_prisma_migrations',
  'users',
  'store_settings',
  'products',
  'inventory_movements',
  'cashboxes',
] as const;

export const RESTORE_REPLACEMENT_WARNING =
  'تحذير هام: ستؤدي عملية الاستعادة إلى استبدال جميع البيانات الحالية في النظام بالكامل ببيانات النسخة المختارة. سيتم إنشاء نسخة أمان تلقائية قبل البدء.';

export function sanitizeLocalPath(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.includes('\0')) {
    throw new DomainError(
      ErrorCode.VALIDATION_ERROR,
      'مسار الملف أو المجلد غير صالح',
      422,
    );
  }
  return path.resolve(trimmed);
}

export function buildBackupFileName(
  prefix: 'MiniAccounting' | 'safety_pre_restore' = 'MiniAccounting',
  date: Date = new Date(),
): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(
    date.getDate(),
  )}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `${prefix}_${stamp}.dump`;
}

/**
 * FR-070 & ACCOUNTING_LOGIC.md §12: Restore requires explicit user confirmation.
 */
export function assertRestoreConfirmed(confirmation: boolean | undefined): void {
  if (confirmation !== true) {
    throw new DomainError(
      ErrorCode.RESTORE_CONFIRMATION_REQUIRED,
      'يجب تأكيد الموافقة الصريحة على استبدال البيانات الحالية قبل تنفيذ الاستعادة',
      422,
    );
  }
}

/**
 * AL-024: Validate backup archive structure contains required accounting schema tables.
 */
export function assertArchiveContainsRequiredTables(
  tocOutput: string,
): string[] {
  const tableMatches = new Set<string>();
  const lines = tocOutput.split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/\bTABLE\s+(?:DATA\s+)?(?:\S+\s+)?([a-zA-Z0-9_]+)/i);
    if (match?.[1]) {
      tableMatches.add(match[1].toLowerCase());
    }
  }

  const missing = REQUIRED_SCHEMA_TABLES.filter((t) => !tableMatches.has(t));
  if (missing.length > 0) {
    throw new DomainError(
      ErrorCode.BACKUP_FILE_INVALID,
      'ملف النسخة الاحتياطية غير صالح أو غير متوافق مع هيكل قاعدة بيانات النظام',
      422,
      { missingTables: missing },
    );
  }

  return [...tableMatches];
}
