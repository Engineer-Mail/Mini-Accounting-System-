import type { PaginatedResult } from '../../../../shared/application/dto/pagination.dto.js';
import type {
  BackupOperationStatusValue,
  BackupOperationTypeValue,
  BackupOperationView,
} from '../entities/backup.entities.js';

export const BACKUP_OPERATION_REPOSITORY = Symbol(
  'BACKUP_OPERATION_REPOSITORY',
);

export interface CreateBackupOperationRecord {
  operationType: BackupOperationTypeValue;
  status: BackupOperationStatusValue;
  fileName: string;
  filePath: string;
  appVersion?: string | null;
  schemaMigration?: string | null;
  safetyBackupId?: string | null;
  initiatedBy: string;
}

export interface UpdateBackupOperationRecord {
  status?: BackupOperationStatusValue;
  fileSizeBytes?: number | null;
  checksumSha256?: string | null;
  schemaMigration?: string | null;
  safetyBackupId?: string | null;
  completedAt?: Date | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface BackupOperationRepository {
  create(data: CreateBackupOperationRecord): Promise<BackupOperationView>;
  update(
    id: string,
    data: UpdateBackupOperationRecord,
  ): Promise<BackupOperationView>;
  findById(id: string): Promise<BackupOperationView | null>;
  list(page: number, limit: number): Promise<PaginatedResult<BackupOperationView>>;
  hasRunningOperation(): Promise<boolean>;
}
