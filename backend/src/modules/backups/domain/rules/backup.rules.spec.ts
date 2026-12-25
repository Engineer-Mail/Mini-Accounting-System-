import { describe, expect, it } from 'vitest';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import {
  assertArchiveContainsRequiredTables,
  assertRestoreConfirmed,
  buildBackupFileName,
  sanitizeLocalPath,
} from './backup.rules.js';

describe('backup.rules', () => {
  it('builds timestamped backup filenames', () => {
    const d = new Date(2026, 11, 22, 9, 5, 3);
    expect(buildBackupFileName('MiniAccounting', d)).toBe(
      'MiniAccounting_20261222_090503.dump',
    );
    expect(buildBackupFileName('safety_pre_restore', d)).toBe(
      'safety_pre_restore_20261222_090503.dump',
    );
  });

  it('rejects null bytes and blank paths', () => {
    expect(() => sanitizeLocalPath('')).toThrowError(DomainError);
    expect(() => sanitizeLocalPath('C:\\backups\0bad')).toThrowError(DomainError);
  });

  it('requires explicit confirmation before restore', () => {
    expect(() => assertRestoreConfirmed(false)).toThrowError(DomainError);
    expect(() => assertRestoreConfirmed(undefined)).toThrowError(DomainError);
    try {
      assertRestoreConfirmed(false);
    } catch (err) {
      expect((err as DomainError).code).toBe(
        ErrorCode.RESTORE_CONFIRMATION_REQUIRED,
      );
    }
    expect(() => assertRestoreConfirmed(true)).not.toThrow();
  });

  it('rejects invalid backup archives missing core tables (AL-024)', () => {
    expect(() =>
      assertArchiveContainsRequiredTables('1; 1259 TABLE public random_table app'),
    ).toThrowError(DomainError);

    const validToc = [
      '1; 1259 TABLE public _prisma_migrations app',
      '2; 1259 TABLE public users app',
      '3; 1259 TABLE public store_settings app',
      '4; 1259 TABLE public products app',
      '5; 1259 TABLE public inventory_movements app',
      '6; 1259 TABLE public cashboxes app',
    ].join('\n');
    expect(assertArchiveContainsRequiredTables(validToc)).toHaveLength(6);
  });
});
