import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchInvoiceNumbering,
  fetchStoreSettings,
  updateInvoiceNumbering,
  updateStoreSettings,
} from '../services/settings-api';
import type {
  UpdateInvoiceNumberingPayload,
  UpdateStoreSettingsPayload,
} from '../types/settings.types';

export function useStoreSettings() {
  return useQuery({
    queryKey: ['settings', 'store'],
    queryFn: fetchStoreSettings,
  });
}

export function useInvoiceNumbering(year?: number) {
  return useQuery({
    queryKey: ['settings', 'invoice-numbering', year ?? 'current'],
    queryFn: () => fetchInvoiceNumbering(year),
  });
}

export function useSettingsMutations() {
  const qc = useQueryClient();

  const saveStore = useMutation({
    mutationFn: (payload: UpdateStoreSettingsPayload) =>
      updateStoreSettings(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['settings'] });
      void qc.invalidateQueries({ queryKey: ['reports'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const saveNumbering = useMutation({
    mutationFn: (payload: UpdateInvoiceNumberingPayload) =>
      updateInvoiceNumbering(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['settings'] });
    },
  });

  return { saveStore, saveNumbering };
}
