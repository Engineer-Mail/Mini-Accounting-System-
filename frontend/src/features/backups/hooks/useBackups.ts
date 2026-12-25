import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createBackup,
  executeRestoreBackup,
  fetchBackupOperations,
  fetchDefaultBackupPath,
  validateRestoreBackup,
} from '../services/backups-api';

export function useDefaultBackupPath(enabled = true) {
  return useQuery({
    queryKey: ['backups', 'default-path'],
    queryFn: fetchDefaultBackupPath,
    enabled,
  });
}

export function useBackupOperations(page = 1, limit = 20) {
  return useQuery({
    queryKey: ['backups', 'list', { page, limit }],
    queryFn: () => fetchBackupOperations({ page, limit }),
  });
}

export function useBackupMutations() {
  const qc = useQueryClient();

  const create = useMutation({
    mutationFn: (destinationPath?: string) => createBackup(destinationPath),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['backups'] });
    },
  });

  const validateRestore = useMutation({
    mutationFn: (payload: { backupId?: string; backupFilePath?: string }) =>
      validateRestoreBackup(payload),
  });

  const executeRestore = useMutation({
    mutationFn: (payload: {
      backupId?: string;
      backupFilePath?: string;
      confirmation: boolean;
    }) => executeRestoreBackup(payload),
    onSuccess: () => {
      void qc.invalidateQueries();
    },
  });

  return { create, validateRestore, executeRestore };
}
