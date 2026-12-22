import { Inject, Injectable } from '@nestjs/common';
import type {
  InvoiceNumberingSettingsView,
  StoreSettingsView,
  UpdateInvoiceNumberingInput,
  UpdateStoreSettingsInput,
} from '../../domain/entities/settings.entities.js';
import {
  SETTINGS_REPOSITORY,
  type SettingsRepository,
} from '../../domain/repositories/settings.repository.js';

@Injectable()
export class SettingsUseCases {
  constructor(
    @Inject(SETTINGS_REPOSITORY)
    private readonly repo: SettingsRepository,
  ) {}

  getStoreSettings(): Promise<StoreSettingsView> {
    return this.repo.getStoreSettings();
  }

  updateStoreSettings(
    input: UpdateStoreSettingsInput,
    actorUserId: string,
    requestId: string | null,
  ): Promise<StoreSettingsView> {
    return this.repo.updateStoreSettings(input, actorUserId, requestId);
  }

  getInvoiceNumbering(year?: number): Promise<InvoiceNumberingSettingsView> {
    return this.repo.getInvoiceNumbering(year);
  }

  updateInvoiceNumbering(
    input: UpdateInvoiceNumberingInput,
    actorUserId: string,
    requestId: string | null,
  ): Promise<InvoiceNumberingSettingsView> {
    return this.repo.updateInvoiceNumbering(input, actorUserId, requestId);
  }
}
