import type {
  InvoiceNumberingSettingsView,
  StoreSettingsView,
  UpdateInvoiceNumberingInput,
  UpdateStoreSettingsInput,
} from '../entities/settings.entities.js';

export const SETTINGS_REPOSITORY = Symbol('SETTINGS_REPOSITORY');

export interface SettingsRepository {
  getStoreSettings(): Promise<StoreSettingsView>;
  updateStoreSettings(
    input: UpdateStoreSettingsInput,
    actorUserId: string,
    requestId: string | null,
  ): Promise<StoreSettingsView>;
  getInvoiceNumbering(year?: number): Promise<InvoiceNumberingSettingsView>;
  updateInvoiceNumbering(
    input: UpdateInvoiceNumberingInput,
    actorUserId: string,
    requestId: string | null,
  ): Promise<InvoiceNumberingSettingsView>;
}
