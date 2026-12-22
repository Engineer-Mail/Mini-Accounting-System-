export type BackupOperationType = 'CREATE' | 'RESTORE';
export type BackupOperationStatus = 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';

export interface BackupOperation {
  id: string;
  operationType: BackupOperationType;
  status: BackupOperationStatus;
  fileName: string;
  filePath: string;
  fileSizeBytes: number | null;
  checksumSha256: string | null;
  appVersion: string | null;
  schemaMigration: string | null;
  safetyBackupId: string | null;
  startedAt: string;
  completedAt: string | null;
  initiatedBy: string;
  initiatedByName: string | null;
  errorCode: string | null;
  errorMessage: string | null;
}

export interface BackupManifest {
  formatVersion: string;
  appVersion: string;
  schemaMigration: string | null;
  createdAt: string;
  fileName: string;
  fileSizeBytes: number;
  sha256: string;
}

export interface RestoreValidationResult {
  isValid: boolean;
  requiresConfirmation: true;
  warning: string;
  fileName: string;
  filePath: string;
  fileSizeBytes: number;
  checksumSha256: string;
  checksumVerified: boolean;
  manifest: BackupManifest | null;
  tablesDetected: number;
}

export interface PostRestoreVerification {
  databaseReachable: boolean;
  latestMigration: string | null;
  usersCount: number;
  productsCount: number;
  cashboxesCount: number;
  storeName: string | null;
}

export interface RestoreExecutionResult {
  operation: BackupOperation;
  safetyBackupId: string;
  verification: PostRestoreVerification;
  message: string;
}
