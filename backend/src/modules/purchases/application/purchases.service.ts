import { Inject, Injectable } from '@nestjs/common';
import type { DocumentStatus, Prisma } from '@prisma/client';
import {
  buildPaginationMeta,
  normalizePagination,
} from '../../../shared/application/dto/pagination.dto.js';
import {
  DomainError,
  ErrorCode,
} from '../../../shared/domain/errors/domain.error.js';
import { calculateInvoiceTotals } from '../../../shared/domain/utils/invoice-calc.js';
import { Money } from '../../../shared/domain/value-objects/money.vo.js';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service.js';
import { SequenceService } from '../../../shared/infrastructure/database/sequence.service.js';
import { CashboxLedgerService } from '../../cashbox/application/cashbox-ledger.service.js';
import { PartyLedgerService } from '../../debts/application/party-ledger.service.js';
import {
  AUDIT_WRITER,
  type AuditWriter,
} from '../../identity/application/ports/audit-writer.port.js';
import { InventoryLedgerService } from '../../inventory/application/inventory-ledger.service.js';
import {
  derivePaymentState,
  sumActiveAllocatedPayments,
} from '../../sales/domain/sales.types.js';
import type {
  CreatePurchaseInvoiceDto,
  CreateSupplierPaymentDto,
  ListPurchaseInvoicesQueryDto,
  PostPurchaseInvoiceDto,
  UpdatePurchaseInvoiceDto,
} from '../presentation/dto/purchases.dto.js';

const PURCHASE_INCLUDE = {
  supplier: true,
  items: { orderBy: { id: 'asc' as const } },
  allocations: {
    include: { paymentTransaction: true },
    orderBy: { createdAt: 'asc' as const },
  },
} satisfies Prisma.PurchaseInvoiceInclude;

type PurchaseInvoiceWithRelations = Prisma.PurchaseInvoiceGetPayload<{
  include: typeof PURCHASE_INCLUDE;
}>;

@Injectable()
export class PurchasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sequences: SequenceService,
    private readonly inventoryLedger: InventoryLedgerService,
    private readonly cashboxLedger: CashboxLedgerService,
    private readonly partyLedger: PartyLedgerService,
    @Inject(AUDIT_WRITER) private readonly auditWriter: AuditWriter,
  ) {}

  private mapInvoice(inv: PurchaseInvoiceWithRelations) {
    const total = Money.of(inv.totalAmount.toString());
    const paid = sumActiveAllocatedPayments(inv.allocations);
    const remaining = total.subtract(paid);
    const safeRemaining = remaining.isNegative() ? Money.zero() : remaining;
    const paymentState = derivePaymentState(total, paid);

    return {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      supplierInvoiceNumber: inv.supplierInvoiceNumber,
      invoiceDate: inv.invoiceDate.toISOString(),
      supplierId: inv.supplierId,
      supplierName: inv.supplier.name,
      status: inv.status,
      paymentState,
      subtotal: inv.subtotal.toFixed(2),
      discountType: inv.discountType,
      discountValue: inv.discountValue.toFixed(2),
      discountAmount: inv.discountAmount.toFixed(2),
      totalAmount: total.toString(),
      paidAmount: paid.toString(),
      remainingAmount: safeRemaining.toString(),
      notes: inv.notes,
      createdAt: inv.createdAt.toISOString(),
      createdBy: inv.createdBy,
      postedAt: inv.postedAt ? inv.postedAt.toISOString() : null,
      postedBy: inv.postedBy,
      cancelledAt: inv.cancelledAt ? inv.cancelledAt.toISOString() : null,
      cancelledBy: inv.cancelledBy,
      cancellationReason: inv.cancellationReason,
      items: inv.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productCode: item.productCodeSnapshot,
        productName: item.productNameSnapshot,
        unitName: item.unitNameSnapshot,
        quantity: item.quantity.toFixed(3),
        unitCost: item.unitCost.toFixed(2),
        lineTotal: item.lineTotal.toFixed(2),
      })),
      payments: inv.allocations.map((alloc) => ({
        allocationId: alloc.id,
        paymentTransactionId: alloc.paymentTransaction.id,
        transactionNumber: alloc.paymentTransaction.transactionNumber,
        transactionDate: alloc.paymentTransaction.transactionDate.toISOString(),
        amount: alloc.allocatedAmount.toFixed(2),
        status: alloc.paymentTransaction.status,
        paymentMethod: alloc.paymentTransaction.paymentMethod,
        description: alloc.paymentTransaction.description,
        cancellationReason: alloc.paymentTransaction.cancellationReason,
      })),
    };
  }

  async list(query: ListPurchaseInvoicesQueryDto) {
    const pag = normalizePagination(query);
    const where: Prisma.PurchaseInvoiceWhereInput = {};

    if (
      query.status &&
      ['DRAFT', 'POSTED', 'CANCELLED'].includes(query.status.toUpperCase())
    ) {
      where.status = query.status.toUpperCase() as DocumentStatus;
    }
    if (query.supplierId) where.supplierId = query.supplierId;
    if (query.from || query.to) {
      where.invoiceDate = {};
      if (query.from) where.invoiceDate.gte = new Date(query.from);
      if (query.to) {
        const end = new Date(query.to);
        if (query.to.length === 10) end.setUTCHours(23, 59, 59, 999);
        where.invoiceDate.lte = end;
      }
    }
    if (pag.search) {
      where.OR = [
        { invoiceNumber: { contains: pag.search, mode: 'insensitive' } },
        {
          supplierInvoiceNumber: {
            contains: pag.search,
            mode: 'insensitive',
          },
        },
        {
          supplier: {
            name: { contains: pag.search, mode: 'insensitive' },
          },
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.purchaseInvoice.findMany({
        where,
        include: PURCHASE_INCLUDE,
        orderBy: [{ invoiceDate: 'desc' }, { createdAt: 'desc' }],
        skip: pag.skip,
        take: pag.limit,
      }),
      this.prisma.purchaseInvoice.count({ where }),
    ]);

    let items = rows.map((row) => this.mapInvoice(row));
    if (query.paymentState) {
      const target = query.paymentState.toUpperCase();
      items = items.filter((item) => item.paymentState === target);
    }

    return {
      items,
      meta: buildPaginationMeta(pag.page, pag.limit, total),
    };
  }

  async getById(id: string) {
    const inv = await this.prisma.purchaseInvoice.findUnique({
      where: { id },
      include: PURCHASE_INCLUDE,
    });
    if (!inv) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على فاتورة الشراء',
        404,
      );
    }
    return this.mapInvoice(inv);
  }

  private async validateAndPrepareDraft(
    tx: Prisma.TransactionClient,
    dto: CreatePurchaseInvoiceDto,
  ) {
    const party = await tx.party.findUnique({ where: { id: dto.supplierId } });
    if (!party || !party.isActive) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'المورد غير موجود أو معطل',
        422,
      );
    }
    if (party.partyType !== 'SUPPLIER' && party.partyType !== 'BOTH') {
      throw new DomainError(
        ErrorCode.VALIDATION_ERROR,
        'الطرف المحدد ليس مورداً',
        422,
      );
    }

    const productIds = [...new Set(dto.items.map((i) => i.productId))];
    const products = await tx.product.findMany({
      where: { id: { in: productIds } },
      include: { unit: true },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const item of dto.items) {
      const product = productMap.get(item.productId);
      if (!product || !product.isActive) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'أحد المنتجات المحددة غير موجود أو غير مفعل',
          422,
          { productId: item.productId },
        );
      }
    }

    const calc = calculateInvoiceTotals({
      lines: dto.items.map((i) => ({
        quantity: i.quantity,
        unitAmount: i.unitCost,
      })),
      discountType: dto.discountType ?? 'NONE',
      discountValue: dto.discountValue ?? '0',
    });

    const preparedItems = dto.items.map((input, idx) => {
      const product = productMap.get(input.productId)!;
      const line = calc.lines[idx];
      return {
        productId: product.id,
        productCodeSnapshot: product.code,
        productNameSnapshot: product.name,
        unitNameSnapshot: product.unit.name,
        quantity: line.quantity.toString(),
        unitCost: line.unitAmount.toString(),
        lineTotal: line.lineTotal.toString(),
      };
    });

    return { supplierId: party.id, calc, preparedItems };
  }

  async createDraft(
    dto: CreatePurchaseInvoiceDto,
    actorUserId: string,
    requestId: string | null,
  ) {
    const invoice = await this.prisma.$transaction(async (tx) => {
      const { supplierId, calc, preparedItems } =
        await this.validateAndPrepareDraft(tx, dto);
      const invoiceDate = dto.invoiceDate
        ? new Date(dto.invoiceDate)
        : new Date();
      const invoiceNumber = await this.sequences.nextNumber(
        tx,
        'PURCHASE',
        invoiceDate,
      );

      const created = await tx.purchaseInvoice.create({
        data: {
          invoiceNumber,
          supplierInvoiceNumber: dto.supplierInvoiceNumber?.trim() || null,
          invoiceDate,
          supplierId,
          status: 'DRAFT',
          subtotal: calc.subtotal.toString(),
          discountType: calc.discountType,
          discountValue: calc.discountValue.toString(),
          discountAmount: calc.discountAmount.toString(),
          totalAmount: calc.totalAmount.toString(),
          notes: dto.notes ?? null,
          createdBy: actorUserId,
          items: { create: preparedItems },
        },
        include: PURCHASE_INCLUDE,
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'PURCHASE_INVOICE_DRAFT_CREATED',
          entityType: 'PurchaseInvoice',
          entityId: created.id,
          afterData: {
            invoiceNumber: created.invoiceNumber,
            totalAmount: created.totalAmount.toFixed(2),
          },
          requestId,
        },
        tx,
      );

      return created;
    });

    return this.mapInvoice(invoice);
  }

  async updateDraft(
    id: string,
    dto: UpdatePurchaseInvoiceDto,
    actorUserId: string,
    requestId: string | null,
  ) {
    const invoice = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        SELECT "id", "status"::text FROM "purchase_invoices" WHERE "id" = ${id}::uuid FOR UPDATE
      `;
      if (!rows[0]) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على فاتورة الشراء',
          404,
        );
      }
      if (rows[0].status !== 'DRAFT') {
        throw new DomainError(
          ErrorCode.INVALID_INVOICE_STATUS,
          'لا يمكن تعديل فاتورة معتمدة أو ملغاة',
          409,
        );
      }

      const { supplierId, calc, preparedItems } =
        await this.validateAndPrepareDraft(tx, dto);

      await tx.purchaseInvoiceItem.deleteMany({
        where: { purchaseInvoiceId: id },
      });

      const updated = await tx.purchaseInvoice.update({
        where: { id },
        data: {
          invoiceDate: dto.invoiceDate ? new Date(dto.invoiceDate) : undefined,
          supplierId,
          supplierInvoiceNumber: dto.supplierInvoiceNumber?.trim() || null,
          subtotal: calc.subtotal.toString(),
          discountType: calc.discountType,
          discountValue: calc.discountValue.toString(),
          discountAmount: calc.discountAmount.toString(),
          totalAmount: calc.totalAmount.toString(),
          notes: dto.notes ?? null,
          updatedBy: actorUserId,
          items: { create: preparedItems },
        },
        include: PURCHASE_INCLUDE,
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'PURCHASE_INVOICE_DRAFT_UPDATED',
          entityType: 'PurchaseInvoice',
          entityId: id,
          afterData: { totalAmount: updated.totalAmount.toFixed(2) },
          requestId,
        },
        tx,
      );

      return updated;
    });

    return this.mapInvoice(invoice);
  }

  async postInvoice(
    id: string,
    dto: PostPurchaseInvoiceDto,
    actorUserId: string,
    requestId: string | null,
    headerIdempotencyKey?: string,
  ) {
    const idempotencyKey =
      headerIdempotencyKey?.trim() || dto.idempotencyKey?.trim() || null;

    const invoice = await this.prisma.$transaction(async (tx) => {
      // 1. Lock invoice row first
      const lockedRows = await tx.$queryRaw<
        Array<{ id: string; status: string; idempotency_key: string | null }>
      >`
        SELECT "id", "status"::text, "idempotency_key"
        FROM "purchase_invoices"
        WHERE "id" = ${id}::uuid
        FOR UPDATE
      `;
      if (!lockedRows[0]) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على فاتورة الشراء',
          404,
        );
      }

      if (lockedRows[0].status === 'POSTED') {
        if (
          idempotencyKey &&
          lockedRows[0].idempotency_key === idempotencyKey
        ) {
          return tx.purchaseInvoice.findUniqueOrThrow({
            where: { id },
            include: PURCHASE_INCLUDE,
          });
        }
        throw new DomainError(
          ErrorCode.ALREADY_POSTED,
          'فاتورة الشراء معتمدة مسبقاً',
          409,
        );
      }
      if (lockedRows[0].status === 'CANCELLED') {
        throw new DomainError(
          ErrorCode.ALREADY_CANCELLED,
          'لا يمكن اعتماد فاتورة ملغاة',
          409,
        );
      }

      const current = await tx.purchaseInvoice.findUniqueOrThrow({
        where: { id },
        include: { items: true },
      });

      if (current.items.length === 0) {
        throw new DomainError(
          ErrorCode.INVOICE_EMPTY,
          'لا يمكن اعتماد فاتورة لا تحتوي على بنود',
          422,
        );
      }

      const calc = calculateInvoiceTotals({
        lines: current.items.map((item) => ({
          quantity: item.quantity.toString(),
          unitAmount: item.unitCost.toString(),
        })),
        discountType: current.discountType,
        discountValue: current.discountValue.toString(),
      });

      const paidAmount = Money.of(dto.paidAmount ?? '0');
      if (paidAmount.isNegative()) {
        throw new DomainError(
          ErrorCode.INVALID_AMOUNT,
          'المبلغ المدفوع لا يمكن أن يكون سالباً',
          422,
        );
      }
      if (paidAmount.gt(calc.totalAmount)) {
        throw new DomainError(
          ErrorCode.OVERPAYMENT_NOT_ALLOWED,
          'المبلغ المدفوع يتجاوز إجمالي الفاتورة',
          422,
        );
      }

      const now = dto.paymentDate ? new Date(dto.paymentDate) : new Date();

      // 2. Lock product inventory rows sorted ASC
      await this.inventoryLedger.lockBalances(
        tx,
        current.items.map((i) => i.productId),
      );

      // 3. Apply stock-in movements & update moving weighted-average cost
      for (const item of current.items) {
        await this.inventoryLedger.applyMovement(tx, {
          productId: item.productId,
          movementDate: current.invoiceDate,
          movementType: 'PURCHASE',
          quantityIn: item.quantity.toString(),
          unitCost: item.unitCost.toString(),
          sourceType: 'PURCHASE_INVOICE',
          sourceId: current.id,
          sourceItemId: item.id,
          description: `توريد مشتريات فاتورة رقم ${current.invoiceNumber}`,
          createdBy: actorUserId,
        });
      }

      // 4. Post supplier payable in unified party ledger
      await this.partyLedger.postEntry(tx, {
        partyId: current.supplierId,
        entryDate: current.invoiceDate,
        entryType: 'PURCHASE',
        payableDelta: calc.totalAmount,
        sourceType: 'PURCHASE_INVOICE',
        sourceId: current.id,
        description: `فاتورة شراء رقم ${current.invoiceNumber}`,
        createdBy: actorUserId,
      });

      // 5. Post actual cash paid (if > 0) after verifying cashbox balance
      if (paidAmount.isPositive()) {
        const cashbox = await this.cashboxLedger.getActiveCashbox(
          tx,
          dto.cashboxId,
        );
        const paymentNumber = await this.sequences.nextNumber(
          tx,
          'PAYMENT',
          now,
        );

        const paymentTx = await tx.paymentTransaction.create({
          data: {
            transactionNumber: paymentNumber,
            transactionType: 'PAYMENT',
            partyId: current.supplierId,
            cashboxId: cashbox.id,
            transactionDate: now,
            amount: paidAmount.toString(),
            paymentMethod: 'CASH',
            description:
              dto.notes ?? `دفع نقدي لفاتورة شراء رقم ${current.invoiceNumber}`,
            status: 'POSTED',
            createdBy: actorUserId,
          },
        });

        await tx.paymentAllocation.create({
          data: {
            paymentTransactionId: paymentTx.id,
            invoiceType: 'PURCHASE',
            purchaseInvoiceId: current.id,
            allocatedAmount: paidAmount.toString(),
            createdBy: actorUserId,
          },
        });

        await this.cashboxLedger.postMovement(tx, {
          cashboxId: cashbox.id,
          transactionDate: now,
          direction: 'OUT',
          amount: paidAmount,
          sourceType: 'PURCHASE_PAYMENT',
          sourceId: paymentTx.id,
          description: `دفع فاتورة شراء رقم ${current.invoiceNumber}`,
          createdBy: actorUserId,
        });

        await this.partyLedger.postEntry(tx, {
          partyId: current.supplierId,
          entryDate: now,
          entryType: 'SUPPLIER_PAYMENT',
          payableDelta: Money.zero().subtract(paidAmount),
          sourceType: 'PAYMENT_TRANSACTION',
          sourceId: paymentTx.id,
          description: `سند صرف رقم ${paymentNumber} لفاتورة ${current.invoiceNumber}`,
          createdBy: actorUserId,
        });
      }

      // 6. Mark invoice as POSTED
      await tx.purchaseInvoice.update({
        where: { id },
        data: {
          status: 'POSTED',
          subtotal: calc.subtotal.toString(),
          discountAmount: calc.discountAmount.toString(),
          totalAmount: calc.totalAmount.toString(),
          idempotencyKey,
          postedAt: new Date(),
          postedBy: actorUserId,
          updatedBy: actorUserId,
        },
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'PURCHASE_INVOICE_POSTED',
          entityType: 'PurchaseInvoice',
          entityId: id,
          beforeData: { status: 'DRAFT' },
          afterData: {
            status: 'POSTED',
            invoiceNumber: current.invoiceNumber,
            totalAmount: calc.totalAmount.toString(),
            paidAmount: paidAmount.toString(),
          },
          requestId,
        },
        tx,
      );

      return tx.purchaseInvoice.findUniqueOrThrow({
        where: { id },
        include: PURCHASE_INCLUDE,
      });
    });

    return this.mapInvoice(invoice);
  }

  async cancelInvoice(
    id: string,
    reason: string,
    actorUserId: string,
    requestId: string | null,
  ) {
    const trimmedReason = reason?.trim();
    if (!trimmedReason) {
      throw new DomainError(
        ErrorCode.CANCELLATION_REASON_REQUIRED,
        'سبب الإلغاء إلزامي',
        422,
      );
    }

    const invoice = await this.prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<
        Array<{ id: string; status: string }>
      >`
        SELECT "id", "status"::text FROM "purchase_invoices" WHERE "id" = ${id}::uuid FOR UPDATE
      `;
      if (!lockedRows[0]) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على فاتورة الشراء',
          404,
        );
      }
      if (lockedRows[0].status === 'CANCELLED') {
        throw new DomainError(
          ErrorCode.ALREADY_CANCELLED,
          'الفاتورة ملغاة مسبقاً',
          409,
        );
      }

      const current = await tx.purchaseInvoice.findUniqueOrThrow({
        where: { id },
        include: PURCHASE_INCLUDE,
      });

      const now = new Date();

      if (current.status === 'POSTED') {
        // Lock product balances sorted ASC before verifying & reversing stock-in
        await this.inventoryLedger.lockBalances(
          tx,
          current.items.map((i) => i.productId),
        );

        for (const item of current.items) {
          const origMovement = await tx.inventoryMovement.findFirst({
            where: {
              sourceType: 'PURCHASE_INVOICE',
              sourceId: current.id,
              sourceItemId: item.id,
              movementType: 'PURCHASE',
            },
          });

          // Fails with REVERSAL_BLOCKED_INSUFFICIENT_STOCK if quantity already sold
          await this.inventoryLedger.applyMovement(tx, {
            productId: item.productId,
            movementDate: now,
            movementType: 'REVERSAL',
            quantityOut: item.quantity.toString(),
            unitCost: item.unitCost.toString(),
            sourceType: 'PURCHASE_INVOICE',
            sourceId: current.id,
            sourceItemId: item.id,
            reversalOfId: origMovement?.id ?? null,
            description: `عكس توريد فاتورة شراء ملغاة رقم ${current.invoiceNumber}: ${trimmedReason}`,
            createdBy: actorUserId,
          });
        }

        // Reverse all active supplier payments (refund cash IN to cashbox)
        const activeAllocations = current.allocations.filter(
          (a) =>
            a.paymentTransaction.status === 'POSTED' &&
            !a.paymentTransaction.reversalOfId,
        );

        for (const alloc of activeAllocations) {
          const origPayment = alloc.paymentTransaction;
          const amount = Money.of(alloc.allocatedAmount.toString());
          const reversalNum = await this.sequences.nextNumber(
            tx,
            'PAYMENT',
            now,
          );

          await tx.paymentTransaction.update({
            where: { id: origPayment.id },
            data: {
              status: 'CANCELLED',
              cancelledAt: now,
              cancelledBy: actorUserId,
              cancellationReason: `إلغاء فاتورة شراء رقم ${current.invoiceNumber}: ${trimmedReason}`,
            },
          });

          const reversalTx = await tx.paymentTransaction.create({
            data: {
              transactionNumber: reversalNum,
              transactionType: 'RECEIPT',
              partyId: origPayment.partyId,
              cashboxId: origPayment.cashboxId,
              transactionDate: now,
              amount: amount.toString(),
              paymentMethod: 'CASH',
              description: `عكس دفع رقم ${origPayment.transactionNumber} بسبب إلغاء فاتورة الشراء ${current.invoiceNumber}`,
              status: 'POSTED',
              reversalOfId: origPayment.id,
              createdBy: actorUserId,
            },
          });

          await this.cashboxLedger.postMovement(tx, {
            cashboxId: origPayment.cashboxId,
            transactionDate: now,
            direction: 'IN',
            amount,
            sourceType: 'REVERSAL',
            sourceId: reversalTx.id,
            description: `استرداد نقدي لإلغاء فاتورة شراء رقم ${current.invoiceNumber}`,
            createdBy: actorUserId,
          });

          await this.partyLedger.postEntry(tx, {
            partyId: current.supplierId,
            entryDate: now,
            entryType: 'REVERSAL',
            payableDelta: amount,
            sourceType: 'PAYMENT_TRANSACTION',
            sourceId: reversalTx.id,
            description: `عكس سند صرف رقم ${origPayment.transactionNumber}`,
            createdBy: actorUserId,
          });
        }

        // Reverse original PURCHASE party ledger entry
        await this.partyLedger.postEntry(tx, {
          partyId: current.supplierId,
          entryDate: now,
          entryType: 'REVERSAL',
          payableDelta: Money.zero().subtract(
            Money.of(current.totalAmount.toString()),
          ),
          sourceType: 'PURCHASE_INVOICE',
          sourceId: current.id,
          description: `عكس فاتورة شراء ملغاة رقم ${current.invoiceNumber}: ${trimmedReason}`,
          createdBy: actorUserId,
        });
      }

      await tx.purchaseInvoice.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          cancelledAt: now,
          cancelledBy: actorUserId,
          cancellationReason: trimmedReason,
          updatedBy: actorUserId,
        },
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'PURCHASE_INVOICE_CANCELLED',
          entityType: 'PurchaseInvoice',
          entityId: id,
          beforeData: { status: current.status },
          afterData: {
            status: 'CANCELLED',
            invoiceNumber: current.invoiceNumber,
          },
          reason: trimmedReason,
          requestId,
        },
        tx,
      );

      return tx.purchaseInvoice.findUniqueOrThrow({
        where: { id },
        include: PURCHASE_INCLUDE,
      });
    });

    return this.mapInvoice(invoice);
  }

  async getPrintData(id: string) {
    const [invoice, store] = await Promise.all([
      this.getById(id),
      this.prisma.storeSettings.findFirst(),
    ]);
    return {
      store: store
        ? {
            storeName: store.storeName,
            currencyCode: store.currencyCode,
            currencyName: store.currencyName,
            storePhone: store.storePhone,
            storeAddress: store.storeAddress,
            invoiceFooterNote: store.invoiceFooterNote,
          }
        : {
            storeName: 'متجر المحاسبة المصغر',
            currencyCode: 'YER',
            currencyName: 'ريال يمني',
            storePhone: null,
            storeAddress: null,
            invoiceFooterNote: null,
          },
      invoice,
      printedAt: new Date().toISOString(),
    };
  }

  async createSupplierPayment(
    dto: CreateSupplierPaymentDto,
    actorUserId: string,
    requestId: string | null,
    headerIdempotencyKey?: string,
  ) {
    const idempotencyKey =
      headerIdempotencyKey?.trim() || dto.idempotencyKey?.trim() || null;
    const amount = Money.of(dto.amount);
    if (!amount.isPositive()) {
      throw new DomainError(
        ErrorCode.INVALID_AMOUNT,
        'مبلغ الدفع يجب أن يكون أكبر من صفر',
        422,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existing = await tx.paymentTransaction.findUnique({
          where: { idempotencyKey },
        });
        if (existing) {
          return {
            id: existing.id,
            transactionNumber: existing.transactionNumber,
            amount: existing.amount.toFixed(2),
            status: existing.status,
          };
        }
      }

      const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        SELECT "id", "status"::text FROM "purchase_invoices"
        WHERE "id" = ${dto.purchaseInvoiceId}::uuid FOR UPDATE
      `;
      if (!locked[0]) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على فاتورة الشراء',
          404,
        );
      }
      if (locked[0].status !== 'POSTED') {
        throw new DomainError(
          ErrorCode.INVALID_INVOICE_STATUS,
          'لا يمكن الدفع إلا لفاتورة شراء معتمدة',
          422,
        );
      }

      const invoice = await tx.purchaseInvoice.findUniqueOrThrow({
        where: { id: dto.purchaseInvoiceId },
        include: PURCHASE_INCLUDE,
      });

      if (invoice.supplierId !== dto.supplierId) {
        throw new DomainError(
          ErrorCode.VALIDATION_ERROR,
          'الفاتورة المحددة لا تنتمي لهذا المورد',
          422,
        );
      }

      const total = Money.of(invoice.totalAmount.toString());
      const paidSoFar = sumActiveAllocatedPayments(invoice.allocations);
      const remaining = total.subtract(paidSoFar);
      if (amount.gt(remaining)) {
        throw new DomainError(
          ErrorCode.OVERPAYMENT_NOT_ALLOWED,
          'مبلغ الدفع يتجاوز الرصيد المتبقي على الفاتورة',
          422,
          { remaining: remaining.toString(), requested: amount.toString() },
        );
      }

      const txDate = dto.transactionDate
        ? new Date(dto.transactionDate)
        : new Date();
      const cashbox = await this.cashboxLedger.getActiveCashbox(
        tx,
        dto.cashboxId,
      );
      const txNumber = await this.sequences.nextNumber(tx, 'PAYMENT', txDate);

      const paymentTx = await tx.paymentTransaction.create({
        data: {
          transactionNumber: txNumber,
          transactionType: 'PAYMENT',
          partyId: dto.supplierId,
          cashboxId: cashbox.id,
          transactionDate: txDate,
          amount: amount.toString(),
          paymentMethod: 'CASH',
          description:
            dto.description ??
            `دفع لمورد لفاتورة شراء رقم ${invoice.invoiceNumber}`,
          status: 'POSTED',
          idempotencyKey,
          createdBy: actorUserId,
        },
      });

      await tx.paymentAllocation.create({
        data: {
          paymentTransactionId: paymentTx.id,
          invoiceType: 'PURCHASE',
          purchaseInvoiceId: invoice.id,
          allocatedAmount: amount.toString(),
          createdBy: actorUserId,
        },
      });

      await this.cashboxLedger.postMovement(tx, {
        cashboxId: cashbox.id,
        transactionDate: txDate,
        direction: 'OUT',
        amount,
        sourceType: 'SUPPLIER_PAYMENT',
        sourceId: paymentTx.id,
        description: `سداد مورد ${txNumber} - فاتورة ${invoice.invoiceNumber}`,
        createdBy: actorUserId,
      });

      await this.partyLedger.postEntry(tx, {
        partyId: dto.supplierId,
        entryDate: txDate,
        entryType: 'SUPPLIER_PAYMENT',
        payableDelta: Money.zero().subtract(amount),
        sourceType: 'PAYMENT_TRANSACTION',
        sourceId: paymentTx.id,
        description: `سند صرف رقم ${txNumber} - فاتورة ${invoice.invoiceNumber}`,
        createdBy: actorUserId,
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'SUPPLIER_PAYMENT_CREATED',
          entityType: 'PaymentTransaction',
          entityId: paymentTx.id,
          afterData: {
            transactionNumber: txNumber,
            purchaseInvoiceId: invoice.id,
            amount: amount.toString(),
          },
          requestId,
        },
        tx,
      );

      const newRemaining = remaining.subtract(amount);
      return {
        id: paymentTx.id,
        transactionNumber: txNumber,
        purchaseInvoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        amount: amount.toString(),
        remainingAmount: newRemaining.toString(),
        paymentState: derivePaymentState(total, paidSoFar.add(amount)),
      };
    });
  }

  async cancelSupplierPayment(
    id: string,
    reason: string,
    actorUserId: string,
    requestId: string | null,
  ) {
    const trimmedReason = reason?.trim();
    if (!trimmedReason) {
      throw new DomainError(
        ErrorCode.CANCELLATION_REASON_REQUIRED,
        'سبب الإلغاء إلزامي',
        422,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const orig = await tx.paymentTransaction.findUnique({ where: { id } });
      if (!orig || orig.transactionType !== 'PAYMENT' || orig.reversalOfId) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على سند الصرف',
          404,
        );
      }
      if (orig.status === 'CANCELLED') {
        throw new DomainError(
          ErrorCode.ALREADY_CANCELLED,
          'سند الصرف ملغى مسبقاً',
          409,
        );
      }

      const amount = Money.of(orig.amount.toString());
      const now = new Date();
      const reversalNum = await this.sequences.nextNumber(tx, 'PAYMENT', now);

      await tx.paymentTransaction.update({
        where: { id: orig.id },
        data: {
          status: 'CANCELLED',
          cancelledAt: now,
          cancelledBy: actorUserId,
          cancellationReason: trimmedReason,
        },
      });

      const reversalTx = await tx.paymentTransaction.create({
        data: {
          transactionNumber: reversalNum,
          transactionType: 'RECEIPT',
          partyId: orig.partyId,
          cashboxId: orig.cashboxId,
          transactionDate: now,
          amount: amount.toString(),
          paymentMethod: 'CASH',
          description: `عكس سند صرف رقم ${orig.transactionNumber}: ${trimmedReason}`,
          status: 'POSTED',
          reversalOfId: orig.id,
          createdBy: actorUserId,
        },
      });

      await this.cashboxLedger.postMovement(tx, {
        cashboxId: orig.cashboxId,
        transactionDate: now,
        direction: 'IN',
        amount,
        sourceType: 'REVERSAL',
        sourceId: reversalTx.id,
        description: `عكس سند صرف رقم ${orig.transactionNumber}: ${trimmedReason}`,
        createdBy: actorUserId,
      });

      if (orig.partyId) {
        await this.partyLedger.postEntry(tx, {
          partyId: orig.partyId,
          entryDate: now,
          entryType: 'REVERSAL',
          payableDelta: amount,
          sourceType: 'PAYMENT_TRANSACTION',
          sourceId: reversalTx.id,
          description: `عكس سند صرف رقم ${orig.transactionNumber}: ${trimmedReason}`,
          createdBy: actorUserId,
        });
      }

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'SUPPLIER_PAYMENT_CANCELLED',
          entityType: 'PaymentTransaction',
          entityId: orig.id,
          reason: trimmedReason,
          afterData: { reversalTransactionId: reversalTx.id },
          requestId,
        },
        tx,
      );

      return {
        id: orig.id,
        status: 'CANCELLED',
        reversalTransactionId: reversalTx.id,
        reversalTransactionNumber: reversalNum,
      };
    });
  }
}
