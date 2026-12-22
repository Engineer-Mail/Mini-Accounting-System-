export interface StoreSettingsView {
  id: string;
  storeName: string;
  currencyCode: string;
  currencyName: string;
  defaultReorderLevel: string;
  allowWalkInSales: boolean;
  storePhone: string | null;
  storeAddress: string | null;
  invoiceFooterNote: string | null;
  isCurrencyLocked: boolean;
  updatedAt: string;
}

export interface InvoiceNumberingSettingsView {
  year: number;
  salesLastNumber: number;
  salesNextNumber: number;
  salesNextFormatted: string;
  purchaseLastNumber: number;
  purchaseNextNumber: number;
  purchaseNextFormatted: string;
  defaultReorderLevel: string;
}

export interface UpdateStoreSettingsInput {
  storeName: string;
  currencyCode?: string;
  currencyName?: string;
  defaultReorderLevel?: string;
  allowWalkInSales?: boolean;
  storePhone?: string | null;
  storeAddress?: string | null;
  invoiceFooterNote?: string | null;
}

export interface UpdateInvoiceNumberingInput {
  year?: number;
  salesInvoiceStartNumber?: number;
  purchaseInvoiceStartNumber?: number;
  defaultReorderLevel?: string;
}
