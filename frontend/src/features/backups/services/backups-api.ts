import { apiClient } from '../../../services/api/api-client';
import type { ApiMeta, ApiSuccess } from '../../../types/api.types';
import type {
  BackupOperation,
  RestoreExecutionResult,
  RestoreValidationResult,
} from '../types/backups.types';

export async function fetchDefaultBackupPath(): Promise<string> {
  const res = await apiClient.get<
    ApiSuccess<{ defaultDestinationPath: string }>
  >('/backups/default-path');
  return res.data.data.defaultDestinationPath;
}

export async function fetchBackupOperations(params: {
  page?: number;
  limit?: number;
}): Promise<{ data: BackupOperation[]; meta: ApiMeta }> {
  const res = await apiClient.get<ApiSuccess<BackupOperation[]>>('/backups', {
    params,
  });
  return res.data;
}

export async function createBackup(
  destinationPath?: string,
): Promise<BackupOperation> {
  const res = await apiClient.post<ApiSuccess<BackupOperation>>('/backups', {
    destinationPath: destinationPath?.trim() || undefined,
  });
  return res.data.data;
}

export async function validateRestoreBackup(payload: {
  backupId?: string;
  backupFilePath?: string;
}): Promise<RestoreValidationResult> {
  const res = await apiClient.post<ApiSuccess<RestoreValidationResult>>(
    '/backups/validate-restore',
    payload,
  );
  return res.data.data;
}

export async function executeRestoreBackup(payload: {
  backupId?: string;
  backupFilePath?: string;
  confirmation: boolean;
}): Promise<RestoreExecutionResult> {
  const res = await apiClient.post<ApiSuccess<RestoreExecutionResult>>(
    '/backups/restore',
    payload,
  );
  return res.data.data;
}

export async function downloadBackupFile(
  id: string,
  fileName: string,
): Promise<void> {
  const res = await apiClient.get<Blob>(`/backups/${id}/download`, {
    responseType: 'blob',
  });
  const url = window.URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}
