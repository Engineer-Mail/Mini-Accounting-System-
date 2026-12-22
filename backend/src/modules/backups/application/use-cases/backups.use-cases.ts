import { Inject, Injectable } from '@nestjs/common';
import * as path from 'node:path';
import type { PaginatedResult } from '../../../../shared/application/dto/pagination.dto.js';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import {
  AUDIT_WRITER,
  type AuditWriter,
} from '../../../identity/application/ports/audit-writer.port.js';
import type {
  BackupOperationView,
  RestoreExecutionResult,
  RestoreValidationResult,
} from '../../domain/entities/backup.entities.js';
import {
  BACKUP_OPERATION_REPOSITORY,
  type BackupOperationRepository,
} from '../../domain/repositories/backup-operation.repository.js';
import {
  assertRestoreConfirmed,
  buildBackupFileName,
  RESTORE_REPLACEMENT_WARNING,
} from '../../domain/rules/backup.rules.js';
import {
  BACKUP_ENGINE_PORT,
  type BackupEnginePort,
} from '../ports/backup-engine.port.js';

@Injectable()
export class BackupsUseCases {
  private operationInFlight = false;

  constructor(
    @Inject(BACKUP_OPERATION_REPOSITORY)
    private readonly repo: BackupOperationRepository,
    @Inject(BACKUP_ENGINE_PORT)
    private readonly engine: BackupEnginePort,
    @Inject(AUDIT_WRITER)
    private readonly auditWriter: AuditWriter,
  ) {}

  private async acquireExclusiveLock(): Promise<void> {
    if (this.operationInFlight || (await this.repo.hasRunningOperation())) {
      throw new DomainError(
        ErrorCode.OPERATION_IN_PROGRESS,
        'توجد عملية نسخ احتياطي أو استعادة قيد التنفيذ حالياً. يرجى الانتظار حتى اكتمالها.',
        409,
      );
    }
    this.operationInFlight = true;
  }

  private releaseExclusiveLock(): void {
    this.operationInFlight = false;
  }

  getDefaultPath(): { defaultDestinationPath: string } {
    return {
      defaultDestinationPath: this.engine.getDefaultBackupDirectory(),
    };
  }

  list(
    page: number,
    limit: number,
  ): Promise<PaginatedResult<BackupOperationView>> {
    return this.repo.list(page, limit);
  }

  async getById(id: string): Promise<BackupOperationView> {
    const op = await this.repo.findById(id);
    if (!op) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على سجل عملية النسخ الاحتياطي',
        404,
      );
    }
    return op;
  }

  async createBackup(
    destinationPath: string | undefined,
    actorUserId: string,
    requestId: string | null,
    prefix: 'MiniAccounting' | 'safety_pre_restore' = 'MiniAccounting',
  ): Promise<BackupOperationView> {
    await this.acquireExclusiveLock();

    try {
      return await this.runBackupCore(
        destinationPath,
        actorUserId,
        requestId,
        prefix,
      );
    } finally {
      this.releaseExclusiveLock();
    }
  }

  private async runBackupCore(
    destinationPath: string | undefined,
    actorUserId: string,
    requestId: string | null,
    prefix: 'MiniAccounting' | 'safety_pre_restore',
  ): Promise<BackupOperationView> {
    const targetDir = await this.engine.ensureWritableDirectory(
      destinationPath?.trim() || this.engine.getDefaultBackupDirectory(),
    );
    const fileName = buildBackupFileName(prefix);
    const fullPath = path.join(targetDir, fileName);
    const appVersion = process.env.APP_VERSION?.trim() || '1.0.0';
    const migration = await this.engine.getLatestMigrationName();

    const op = await this.repo.create({
      operationType: 'CREATE',
      status: 'RUNNING',
      fileName,
      filePath: fullPath,
      appVersion,
      schemaMigration: migration,
      initiatedBy: actorUserId,
    });

    try {
      const artifact = await this.engine.createDump(
        targetDir,
        fileName,
        appVersion,
        migration,
      );

      const completed = await this.repo.update(op.id, {
        status: 'SUCCEEDED',
        fileSizeBytes: artifact.fileSizeBytes,
        checksumSha256: artifact.checksumSha256,
        completedAt: new Date(),
        metadata: { manifest: artifact.manifest },
      });

      await this.auditWriter.write({
        actorUserId,
        action: 'BACKUP_CREATED',
        entityType: 'BackupOperation',
        entityId: completed.id,
        afterData: {
          fileName: completed.fileName,
          fileSizeBytes: completed.fileSizeBytes,
          checksumSha256: completed.checksumSha256,
        },
        requestId,
      });

      return completed;
    } catch (err) {
      const domainErr =
        err instanceof DomainError
          ? err
          : new DomainError(
              ErrorCode.BACKUP_EXECUTION_FAILED,
              'فشل إنشاء النسخة الاحتياطية',
              500,
            );

      await this.repo.update(op.id, {
        status: 'FAILED',
        completedAt: new Date(),
        errorCode: domainErr.code,
        errorMessage: domainErr.message,
      });

      await this.auditWriter.write({
        actorUserId,
        action: 'BACKUP_FAILED',
        entityType: 'BackupOperation',
        entityId: op.id,
        afterData: {
          fileName,
          errorCode: domainErr.code,
          errorMessage: domainErr.message,
        },
        requestId,
      });

      throw domainErr;
    }
  }

  private async resolveRestoreFilePath(input: {
    backupId?: string;
    backupFilePath?: string;
  }): Promise<string> {
    if (input.backupId) {
      const op = await this.getById(input.backupId);
      if (op.operationType !== 'CREATE' || op.status !== 'SUCCEEDED') {
        throw new DomainError(
          ErrorCode.BACKUP_FILE_INVALID,
          'السجل المحدد ليس نسخة احتياطية مكتملة صالحة للاستعادة',
          422,
        );
      }
      return op.filePath;
    }
    if (input.backupFilePath?.trim()) {
      return input.backupFilePath.trim();
    }
    throw new DomainError(
      ErrorCode.BACKUP_FILE_INVALID,
      'يرجى اختيار نسخة احتياطية أو تحديد مسار الملف',
      422,
    );
  }

  async validateRestore(input: {
    backupId?: string;
    backupFilePath?: string;
  }): Promise<RestoreValidationResult> {
    const filePath = await this.resolveRestoreFilePath(input);
    const inspected = await this.engine.inspectDump(filePath);

    return {
      isValid: true,
      requiresConfirmation: true,
      warning: RESTORE_REPLACEMENT_WARNING,
      fileName: inspected.fileName,
      filePath: inspected.filePath,
      fileSizeBytes: inspected.fileSizeBytes,
      checksumSha256: inspected.checksumSha256,
      checksumVerified: inspected.checksumVerified,
      manifest: inspected.manifest,
      tablesDetected: inspected.tables.length,
    };
  }

  async executeRestore(
    input: {
      backupId?: string;
      backupFilePath?: string;
      confirmation: boolean;
    },
    actorUserId: string,
    requestId: string | null,
  ): Promise<RestoreExecutionResult> {
    assertRestoreConfirmed(input.confirmation);

    const filePath = await this.resolveRestoreFilePath(input);
    // Re-validate before taking lock or touching data (AL-024)
    const inspected = await this.engine.inspectDump(filePath);

    await this.acquireExclusiveLock();

    try {
      // 1. Automatic pre-restore safety backup (ACCOUNTING_LOGIC.md §12)
      const safetyBackup = await this.runBackupCore(
        undefined,
        actorUserId,
        requestId,
        'safety_pre_restore',
      );

      // 2. Run transactional pg_restore
      try {
        await this.engine.executeRestore(inspected.filePath);
        const verification = await this.engine.verifyRestoredDatabase();

        // Record restore operation & audit log inside the restored DB
        const op = await this.repo.create({
          operationType: 'RESTORE',
          status: 'RUNNING',
          fileName: inspected.fileName,
          filePath: inspected.filePath,
          appVersion: inspected.manifest?.appVersion ?? null,
          schemaMigration: verification.latestMigration,
          safetyBackupId: safetyBackup.id,
          initiatedBy: actorUserId,
        });

        const completed = await this.repo.update(op.id, {
          status: 'SUCCEEDED',
          fileSizeBytes: inspected.fileSizeBytes,
          checksumSha256: inspected.checksumSha256,
          completedAt: new Date(),
          metadata: {
            verification,
            safetyBackupFile: safetyBackup.fileName,
          },
        });

        await this.auditWriter.write({
          actorUserId,
          action: 'BACKUP_RESTORED',
          entityType: 'BackupOperation',
          entityId: completed.id,
          afterData: {
            restoredFile: inspected.fileName,
            safetyBackupId: safetyBackup.id,
            verification,
          },
          requestId,
        });

        return {
          operation: completed,
          safetyBackupId: safetyBackup.id,
          verification,
          message: 'تمت استعادة النسخة الاحتياطية والتحقق من سلامة البيانات بنجاح',
        };
      } catch (restoreErr) {
        // Attempt automatic rollback to safety backup if restore/verification failed
        await this.engine
          .executeRestore(safetyBackup.filePath)
          .catch(() => undefined);

        const domainErr =
          restoreErr instanceof DomainError
            ? restoreErr
            : new DomainError(
                ErrorCode.BACKUP_EXECUTION_FAILED,
                'فشلت عملية الاستعادة وتمت محاولة الرجوع إلى نسخة الأمان التلقائية',
                500,
              );

        await this.repo
          .create({
            operationType: 'RESTORE',
            status: 'FAILED',
            fileName: inspected.fileName,
            filePath: inspected.filePath,
            safetyBackupId: safetyBackup.id,
            initiatedBy: actorUserId,
          })
          .then((failedOp) =>
            this.repo.update(failedOp.id, {
              status: 'FAILED',
              completedAt: new Date(),
              errorCode: domainErr.code,
              errorMessage: domainErr.message,
            }),
          )
          .catch(() => undefined);

        throw domainErr;
      }
    } finally {
      this.releaseExclusiveLock();
    }
  }
}
