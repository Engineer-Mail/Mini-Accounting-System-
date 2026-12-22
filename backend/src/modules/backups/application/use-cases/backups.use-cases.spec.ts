import { describe, expect, it, vi } from 'vitest';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import type { AuditWriter } from '../../../identity/application/ports/audit-writer.port.js';
import type { BackupOperationView } from '../../domain/entities/backup.entities.js';
import type { BackupOperationRepository } from '../../domain/repositories/backup-operation.repository.js';
import type { BackupEnginePort } from '../ports/backup-engine.port.js';
import { BackupsUseCases } from './backups.use-cases.js';

function makeFixture() {
  const ops = new Map<string, BackupOperationView>();
  let seq = 0;

  const repo: BackupOperationRepository = {
    create: vi.fn(async (data) => {
      seq += 1;
      const view: BackupOperationView = {
        id: `op-${seq}`,
        operationType: data.operationType,
        status: data.status,
        fileName: data.fileName,
        filePath: data.filePath,
        fileSizeBytes: null,
        checksumSha256: null,
        appVersion: data.appVersion ?? null,
        schemaMigration: data.schemaMigration ?? null,
        safetyBackupId: data.safetyBackupId ?? null,
        startedAt: new Date().toISOString(),
        completedAt: null,
        initiatedBy: data.initiatedBy,
        initiatedByName: 'مدير النظام',
        errorCode: null,
        errorMessage: null,
      };
      ops.set(view.id, view);
      return view;
    }),
    update: vi.fn(async (id, patch) => {
      const current = ops.get(id)!;
      const updated: BackupOperationView = {
        ...current,
        status: patch.status ?? current.status,
        fileSizeBytes:
          patch.fileSizeBytes !== undefined
            ? patch.fileSizeBytes
            : current.fileSizeBytes,
        checksumSha256:
          patch.checksumSha256 !== undefined
            ? patch.checksumSha256
            : current.checksumSha256,
        completedAt: patch.completedAt
          ? patch.completedAt.toISOString()
          : current.completedAt,
        errorCode:
          patch.errorCode !== undefined ? patch.errorCode : current.errorCode,
        errorMessage:
          patch.errorMessage !== undefined
            ? patch.errorMessage
            : current.errorMessage,
      };
      ops.set(id, updated);
      return updated;
    }),
    findById: vi.fn(async (id) => ops.get(id) ?? null),
    list: vi.fn(async (page, limit) => ({
      items: [...ops.values()],
      meta: { page, limit, total: ops.size, totalPages: 1 },
    })),
    hasRunningOperation: vi.fn(async () => false),
  };

  const engine: BackupEnginePort = {
    getDefaultBackupDirectory: vi.fn(() => '/var/backups'),
    ensureWritableDirectory: vi.fn(async (dir) => dir),
    getLatestMigrationName: vi.fn(async () => '20261222_add_backups'),
    createDump: vi.fn(async (dir, fileName, appVersion, schemaMigration) => ({
      fileName,
      filePath: `${dir}/${fileName}`,
      fileSizeBytes: 2048,
      checksumSha256: 'abc123',
      manifest: {
        formatVersion: '1.0',
        appVersion,
        schemaMigration,
        createdAt: new Date().toISOString(),
        fileName,
        fileSizeBytes: 2048,
        sha256: 'abc123',
      },
    })),
    inspectDump: vi.fn(async (filePath) => ({
      fileName: 'MiniAccounting_test.dump',
      filePath,
      fileSizeBytes: 2048,
      checksumSha256: 'abc123',
      checksumVerified: true,
      manifest: null,
      tables: ['_prisma_migrations', 'users', 'store_settings', 'products', 'inventory_movements', 'cashboxes'],
    })),
    executeRestore: vi.fn(async () => undefined),
    verifyRestoredDatabase: vi.fn(async () => ({
      databaseReachable: true,
      latestMigration: '20261222_add_backups',
      usersCount: 2,
      productsCount: 10,
      cashboxesCount: 1,
      storeName: 'متجر الاختبار',
    })),
  };

  const audit: AuditWriter = {
    write: vi.fn(async () => undefined),
  };

  return {
    useCases: new BackupsUseCases(repo, engine, audit),
    repo,
    engine,
    audit,
  };
}

describe('BackupsUseCases', () => {
  it('creates backup, verifies artifact, and writes audit log', async () => {
    const { useCases, audit } = makeFixture();
    const res = await useCases.createBackup('/tmp/bk', 'admin-1', 'req-1');
    expect(res.status).toBe('SUCCEEDED');
    expect(res.fileSizeBytes).toBe(2048);
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'BACKUP_CREATED' }),
    );
  });

  it('rejects restore without explicit confirmation (FR-070)', async () => {
    const { useCases, engine } = makeFixture();
    await expect(
      useCases.executeRestore(
        { backupFilePath: '/tmp/test.dump', confirmation: false },
        'admin-1',
        'req-1',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESTORE_CONFIRMATION_REQUIRED });
    expect(engine.executeRestore).not.toHaveBeenCalled();
  });

  it('rejects invalid backup file without touching current data (AL-024)', async () => {
    const { useCases, engine } = makeFixture();
    vi.mocked(engine.inspectDump).mockRejectedValueOnce(
      new DomainError(ErrorCode.BACKUP_FILE_INVALID, 'invalid', 422),
    );
    await expect(
      useCases.executeRestore(
        { backupFilePath: '/tmp/corrupt.dump', confirmation: true },
        'admin-1',
        'req-1',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.BACKUP_FILE_INVALID });
    expect(engine.createDump).not.toHaveBeenCalled();
    expect(engine.executeRestore).not.toHaveBeenCalled();
  });

  it('creates automatic safety backup and verifies DB on valid restore (AL-025)', async () => {
    const { useCases, engine, audit } = makeFixture();
    const result = await useCases.executeRestore(
      { backupFilePath: '/tmp/valid.dump', confirmation: true },
      'admin-1',
      'req-1',
    );
    expect(engine.createDump).toHaveBeenCalledTimes(1);
    expect(engine.executeRestore).toHaveBeenCalledWith('/tmp/valid.dump');
    expect(result.operation.status).toBe('SUCCEEDED');
    expect(result.verification.databaseReachable).toBe(true);
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'BACKUP_RESTORED' }),
    );
  });

  it('rolls back to safety backup if post-restore verification fails', async () => {
    const { useCases, engine } = makeFixture();
    vi.mocked(engine.verifyRestoredDatabase).mockRejectedValueOnce(
      new DomainError(ErrorCode.RESTORE_VERIFICATION_FAILED, 'failed', 500),
    );

    await expect(
      useCases.executeRestore(
        { backupFilePath: '/tmp/bad-post.dump', confirmation: true },
        'admin-1',
        'req-1',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESTORE_VERIFICATION_FAILED });

    // Called once for target restore, once for automatic safety rollback
    expect(engine.executeRestore).toHaveBeenCalledTimes(2);
  });
});
