export interface StoreSettings {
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

export interface InvoiceNumberingSettings {
  year: number;
  salesLastNumber: number;
  salesNextNumber: number;
  salesNextFormatted: string;
  purchaseLastNumber: number;
  purchaseNextNumber: number;
  purchaseNextFormatted: string;
  defaultReorderLevel: string;
}

export interface UpdateStoreSettingsPayload {
  storeName: string;
  currencyCode?: string;
  currencyName?: string;
  defaultReorderLevel?: string;
  allowWalkInSales?: boolean;
  storePhone?: string | null;
  storeAddress?: string | null;
  invoiceFooterNote?: string | null;
}

export interface UpdateInvoiceNumberingPayload {
  year?: number;
  salesInvoiceStartNumber?: number;
  purchaseInvoiceStartNumber?: number;
  defaultReorderLevel?: string;
}
