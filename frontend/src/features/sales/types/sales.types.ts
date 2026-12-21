export type DocumentStatus = 'DRAFT' | 'POSTED' | 'CANCELLED';
export type PaymentState = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID';
export type DiscountType = 'NONE' | 'FIXED' | 'PERCENT';

export interface SalesInvoiceItemDto {
  id: string;
  productId: string;
  productCode: string;
  productName: string;
  unitName: string;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
}

export interface InvoicePaymentDto {
  allocationId: string;
  paymentTransactionId: string;
  transactionNumber: string;
  transactionDate: string;
  amount: string;
  status: DocumentStatus;
  paymentMethod: string;
  description: string | null;
  cancellationReason: string | null;
}

export interface SalesInvoiceDto {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerId: string | null;
  customerName: string;
  isWalkIn: boolean;
  status: DocumentStatus;
  paymentState: PaymentState;
  subtotal: string;
  discountType: DiscountType;
  discountValue: string;
  discountAmount: string;
  totalAmount: string;
  paidAmount: string;
  remainingAmount: string;
  notes: string | null;
  createdAt: string;
  postedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  items: SalesInvoiceItemDto[];
  payments: InvoicePaymentDto[];
}

export interface SalesInvoicePayload {
  invoiceDate?: string;
  customerId?: string | null;
  isWalkIn?: boolean;
  items: Array<{
    productId: string;
    quantity: string;
    unitPrice: string;
  }>;
  discountType?: DiscountType;
  discountValue?: string;
  notes?: string;
}

export interface PrintInvoicePayload<T> {
  store: {
    storeName: string;
    currencyCode: string;
    currencyName: string;
    storePhone: string | null;
    storeAddress: string | null;
    invoiceFooterNote: string | null;
  };
  invoice: T;
  printedAt: string;
}
