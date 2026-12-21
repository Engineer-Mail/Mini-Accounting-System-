import type {
  DiscountType,
  DocumentStatus,
  InvoicePaymentDto,
  PaymentState,
} from '../../sales/types/sales.types';

export interface PurchaseInvoiceItemDto {
  id: string;
  productId: string;
  productCode: string;
  productName: string;
  unitName: string;
  quantity: string;
  unitCost: string;
  lineTotal: string;
}

export interface PurchaseInvoiceDto {
  id: string;
  invoiceNumber: string;
  supplierInvoiceNumber: string | null;
  invoiceDate: string;
  supplierId: string;
  supplierName: string;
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
  items: PurchaseInvoiceItemDto[];
  payments: InvoicePaymentDto[];
}

export interface PurchaseInvoicePayload {
  invoiceDate?: string;
  supplierId: string;
  supplierInvoiceNumber?: string;
  items: Array<{
    productId: string;
    quantity: string;
    unitCost: string;
  }>;
  discountType?: DiscountType;
  discountValue?: string;
  notes?: string;
}
