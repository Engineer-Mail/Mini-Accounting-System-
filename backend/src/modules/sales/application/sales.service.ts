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
} from '../domain/sales.types.js';
import type {
  CreateCustomerReceiptDto,
  CreateSalesInvoiceDto,
  ListSalesInvoicesQueryDto,
  PostSalesInvoiceDto,
  UpdateSalesInvoiceDto,
} from '../presentation/dto/sales.dto.js';

const SALES_INCLUDE = {
  customer: true,
  items: { orderBy: { id: 'asc' as const } },
  allocations: {
    include: { paymentTransaction: true },
    orderBy: { createdAt: 'asc' as const },
  },
} satisfies Prisma.SalesInvoiceInclude;

type SalesInvoiceWithRelations = Prisma.SalesInvoiceGetPayload<{
  include: typeof SALES_INCLUDE;
}>;

@Injectable()
export class SalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sequences: SequenceService,
    private readonly inventoryLedger: InventoryLedgerService,
    private readonly cashboxLedger: CashboxLedgerService,
    private readonly partyLedger: PartyLedgerService,
    @Inject(AUDIT_WRITER) private readonly auditWriter: AuditWriter,
  ) {}

  private mapInvoice(inv: SalesInvoiceWithRelations) {
    const total = Money.of(inv.totalAmount.toString());
    const paid = sumActiveAllocatedPayments(inv.allocations);
    const remaining = total.subtract(paid);
    const safeRemaining = remaining.isNegative() ? Money.zero() : remaining;
    const paymentState = derivePaymentState(total, paid);

    return {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      invoiceDate: inv.invoiceDate.toISOString(),
      customerId: inv.customerId,
      customerName: inv.customer?.name ?? 'عميل نقدي (بيع عام)',
      isWalkIn: inv.isWalkIn,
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
        unitPrice: item.unitPrice.toFixed(2),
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

  async list(query: ListSalesInvoicesQueryDto) {
    const pag = normalizePagination(query);
    const where: Prisma.SalesInvoiceWhereInput = {};

    if (
      query.status &&
      ['DRAFT', 'POSTED', 'CANCELLED'].includes(query.status.toUpperCase())
    ) {
      where.status = query.status.toUpperCase() as DocumentStatus;
    }
    if (query.customerId) where.customerId = query.customerId;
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
          customer: {
            name: { contains: pag.search, mode: 'insensitive' },
          },
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.salesInvoice.findMany({
        where,
        include: SALES_INCLUDE,
        orderBy: [{ invoiceDate: 'desc' }, { createdAt: 'desc' }],
        skip: pag.skip,
        take: pag.limit,
      }),
      this.prisma.salesInvoice.count({ where }),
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
    const inv = await this.prisma.salesInvoice.findUnique({
      where: { id },
      include: SALES_INCLUDE,
    });
    if (!inv) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على فاتورة البيع',
        404,
      );
    }
    return this.mapInvoice(inv);
  }

  private async validateAndPrepareDraft(
    tx: Prisma.TransactionClient,
    dto: CreateSalesInvoiceDto,
  ) {
    const isWalkIn = Boolean(dto.isWalkIn) || !dto.customerId;
    let customerId: string | null = null;

    if (!isWalkIn) {
      const party = await tx.party.findUnique({
        where: { id: dto.customerId! },
      });
      if (!party || !party.isActive) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'العميل غير موجود أو معطل',
          422,
        );
      }
      if (party.partyType !== 'CUSTOMER' && party.partyType !== 'BOTH') {
        throw new DomainError(
          ErrorCode.VALIDATION_ERROR,
          'الطرف المحدد ليس عميلاً',
          422,
        );
      }
      customerId = party.id;
    } else {
      const settings = await tx.storeSettings.findFirst();
      if (settings && !settings.allowWalkInSales) {
        throw new DomainError(
          ErrorCode.VALIDATION_ERROR,
          'البيع العام دون تحديد عميل غير مفعل في إعدادات المتجر',
          422,
        );
      }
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
        unitAmount: i.unitPrice,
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
        unitPrice: line.unitAmount.toString(),
        lineTotal: line.lineTotal.toString(),
      };
    });

    return { customerId, isWalkIn, calc, preparedItems };
  }

  async createDraft(
    dto: CreateSalesInvoiceDto,
    actorUserId: string,
    requestId: string | null,
  ) {
    const invoice = await this.prisma.$transaction(async (tx) => {
      const { customerId, isWalkIn, calc, preparedItems } =
        await this.validateAndPrepareDraft(tx, dto);
      const invoiceDate = dto.invoiceDate
        ? new Date(dto.invoiceDate)
        : new Date();
      const invoiceNumber = await this.sequences.nextNumber(
        tx,
        'SALES',
        invoiceDate,
      );

      const created = await tx.salesInvoice.create({
        data: {
          invoiceNumber,
          invoiceDate,
          customerId,
          isWalkIn,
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
        include: SALES_INCLUDE,
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'SALES_INVOICE_DRAFT_CREATED',
          entityType: 'SalesInvoice',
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
    dto: UpdateSalesInvoiceDto,
    actorUserId: string,
    requestId: string | null,
  ) {
    const invoice = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        SELECT "id", "status"::text FROM "sales_invoices" WHERE "id" = ${id}::uuid FOR UPDATE
      `;
      if (!rows[0]) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على فاتورة البيع',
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

      const { customerId, isWalkIn, calc, preparedItems } =
        await this.validateAndPrepareDraft(tx, dto);

      await tx.salesInvoiceItem.deleteMany({ where: { salesInvoiceId: id } });

      const updated = await tx.salesInvoice.update({
        where: { id },
        data: {
          invoiceDate: dto.invoiceDate ? new Date(dto.invoiceDate) : undefined,
          customerId,
          isWalkIn,
          subtotal: calc.subtotal.toString(),
          discountType: calc.discountType,
          discountValue: calc.discountValue.toString(),
          discountAmount: calc.discountAmount.toString(),
          totalAmount: calc.totalAmount.toString(),
          notes: dto.notes ?? null,
          updatedBy: actorUserId,
          items: { create: preparedItems },
        },
        include: SALES_INCLUDE,
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'SALES_INVOICE_DRAFT_UPDATED',
          entityType: 'SalesInvoice',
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
    dto: PostSalesInvoiceDto,
    actorUserId: string,
    requestId: string | null,
    headerIdempotencyKey?: string,
  ) {
    const idempotencyKey =
      headerIdempotencyKey?.trim() || dto.idempotencyKey?.trim() || null;

    const invoice = await this.prisma.$transaction(async (tx) => {
      // 1. Lock invoice row first (consistent lock hierarchy)
      const lockedRows = await tx.$queryRaw<
        Array<{ id: string; status: string; idempotency_key: string | null }>
      >`
        SELECT "id", "status"::text, "idempotency_key"
        FROM "sales_invoices"
        WHERE "id" = ${id}::uuid
        FOR UPDATE
      `;
      if (!lockedRows[0]) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على فاتورة البيع',
          404,
        );
      }

      if (lockedRows[0].status === 'POSTED') {
        if (
          idempotencyKey &&
          lockedRows[0].idempotency_key === idempotencyKey
        ) {
          return tx.salesInvoice.findUniqueOrThrow({
            where: { id },
            include: SALES_INCLUDE,
          });
        }
        throw new DomainError(
          ErrorCode.ALREADY_POSTED,
          'فاتورة البيع معتمدة مسبقاً',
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

      const current = await tx.salesInvoice.findUniqueOrThrow({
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

      // Recalculate totals authoritatively from stored lines
      const calc = calculateInvoiceTotals({
        lines: current.items.map((item) => ({
          quantity: item.quantity.toString(),
          unitAmount: item.unitPrice.toString(),
        })),
        discountType: current.discountType,
        discountValue: current.discountValue.toString(),
      });

      const paidAmount = Money.of(dto.paidAmount ?? '0');
      if (paidAmount.isNegative()) {
        throw new DomainError(
          ErrorCode.INVALID_AMOUNT,
          'المبلغ المقبوض لا يمكن أن يكون سالباً',
          422,
        );
      }
      if (paidAmount.gt(calc.totalAmount)) {
        throw new DomainError(
          ErrorCode.OVERPAYMENT_NOT_ALLOWED,
          'المبلغ المقبوض يتجاوز إجمالي الفاتورة',
          422,
        );
      }
      if (current.isWalkIn && !paidAmount.equals(calc.totalAmount)) {
        throw new DomainError(
          ErrorCode.WALK_IN_CREDIT_NOT_ALLOWED,
          'البيع العام (بدون عميل محدد) يجب أن يكون مدفوعاً بالكامل عند الاعتماد',
          422,
        );
      }

      const now = dto.paymentDate ? new Date(dto.paymentDate) : new Date();

      // 2. Lock product inventory rows in ascending productId order
      await this.inventoryLedger.lockBalances(
        tx,
        current.items.map((i) => i.productId),
      );

      // 3. Apply stock-out movements for each line
      for (const item of current.items) {
        await this.inventoryLedger.applyMovement(tx, {
          productId: item.productId,
          movementDate: current.invoiceDate,
          movementType: 'SALE',
          quantityOut: item.quantity.toString(),
          sourceType: 'SALES_INVOICE',
          sourceId: current.id,
          sourceItemId: item.id,
          description: `صرف مبيعات فاتورة رقم ${current.invoiceNumber}`,
          createdBy: actorUserId,
        });
      }

      // 4. Post customer receivable in unified party ledger
      if (current.customerId) {
        await this.partyLedger.postEntry(tx, {
          partyId: current.customerId,
          entryDate: current.invoiceDate,
          entryType: 'SALE',
          receivableDelta: calc.totalAmount,
          sourceType: 'SALES_INVOICE',
          sourceId: current.id,
          description: `فاتورة بيع رقم ${current.invoiceNumber}`,
          createdBy: actorUserId,
        });
      }

      // 5. Post actual cash received (if > 0)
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
            transactionType: 'RECEIPT',
            partyId: current.customerId,
            cashboxId: cashbox.id,
            transactionDate: now,
            amount: paidAmount.toString(),
            paymentMethod: 'CASH',
            description:
              dto.notes ?? `قبض نقدي لفاتورة بيع رقم ${current.invoiceNumber}`,
            status: 'POSTED',
            createdBy: actorUserId,
          },
        });

        await tx.paymentAllocation.create({
          data: {
            paymentTransactionId: paymentTx.id,
            invoiceType: 'SALES',
            salesInvoiceId: current.id,
            allocatedAmount: paidAmount.toString(),
            createdBy: actorUserId,
          },
        });

        await this.cashboxLedger.postMovement(tx, {
          cashboxId: cashbox.id,
          transactionDate: now,
          direction: 'IN',
          amount: paidAmount,
          sourceType: 'SALES_RECEIPT',
          sourceId: paymentTx.id,
          description: `قبض فاتورة بيع رقم ${current.invoiceNumber}`,
          createdBy: actorUserId,
        });

        if (current.customerId) {
          await this.partyLedger.postEntry(tx, {
            partyId: current.customerId,
            entryDate: now,
            entryType: 'CUSTOMER_RECEIPT',
            receivableDelta: Money.zero().subtract(paidAmount),
            sourceType: 'PAYMENT_TRANSACTION',
            sourceId: paymentTx.id,
            description: `سند قبض رقم ${paymentNumber} لفاتورة ${current.invoiceNumber}`,
            createdBy: actorUserId,
          });
        }
      }

      // 6. Mark invoice as POSTED
      await tx.salesInvoice.update({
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
          action: 'SALES_INVOICE_POSTED',
          entityType: 'SalesInvoice',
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

      return tx.salesInvoice.findUniqueOrThrow({
        where: { id },
        include: SALES_INCLUDE,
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
        SELECT "id", "status"::text FROM "sales_invoices" WHERE "id" = ${id}::uuid FOR UPDATE
      `;
      if (!lockedRows[0]) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على فاتورة البيع',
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

      const current = await tx.salesInvoice.findUniqueOrThrow({
        where: { id },
        include: SALES_INCLUDE,
      });

      const now = new Date();

      if (current.status === 'POSTED') {
        const activeAllocations = current.allocations.filter(
          (a) =>
            a.paymentTransaction.status === 'POSTED' &&
            !a.paymentTransaction.reversalOfId,
        );
        const totalPaid = sumActiveAllocatedPayments(current.allocations);

        // Lock products sorted ASC before inventory reversals
        await this.inventoryLedger.lockBalances(
          tx,
          current.items.map((i) => i.productId),
        );

        // Check cashbox refund balance BEFORE making changes
        if (totalPaid.isPositive()) {
          const cashbox = await this.cashboxLedger.getActiveCashbox(tx);
          const lockedCashbox = await this.cashboxLedger.lockCashbox(
            tx,
            cashbox.id,
          );
          if (lockedCashbox.currentBalance.lt(totalPaid)) {
            throw new DomainError(
              ErrorCode.REVERSAL_BLOCKED_INSUFFICIENT_CASH,
              'لا يمكن إلغاء الفاتورة لأن رصيد الصندوق غير كافٍ لاسترداد المبلغ المقبوض',
              422,
              {
                available: lockedCashbox.currentBalance.toString(),
                required: totalPaid.toString(),
              },
            );
          }
        }

        // Reverse stock movements (return quantities back into stock)
        for (const item of current.items) {
          const origMovement = await tx.inventoryMovement.findFirst({
            where: {
              sourceType: 'SALES_INVOICE',
              sourceId: current.id,
              sourceItemId: item.id,
              movementType: 'SALE',
            },
          });

          await this.inventoryLedger.applyMovement(tx, {
            productId: item.productId,
            movementDate: now,
            movementType: 'REVERSAL',
            quantityIn: item.quantity.toString(),
            unitCost: origMovement?.unitCost?.toString() ?? null,
            sourceType: 'SALES_INVOICE',
            sourceId: current.id,
            sourceItemId: item.id,
            reversalOfId: origMovement?.id ?? null,
            description: `عكس صرف فاتورة بيع ملغاة رقم ${current.invoiceNumber}: ${trimmedReason}`,
            createdBy: actorUserId,
          });
        }

        // Reverse all active cash receipts allocated to this invoice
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
              cancellationReason: `إلغاء فاتورة بيع رقم ${current.invoiceNumber}: ${trimmedReason}`,
            },
          });

          const reversalTx = await tx.paymentTransaction.create({
            data: {
              transactionNumber: reversalNum,
              transactionType: 'PAYMENT',
              partyId: origPayment.partyId,
              cashboxId: origPayment.cashboxId,
              transactionDate: now,
              amount: amount.toString(),
              paymentMethod: 'CASH',
              description: `عكس قبض رقم ${origPayment.transactionNumber} بسبب إلغاء الفاتورة ${current.invoiceNumber}`,
              status: 'POSTED',
              reversalOfId: origPayment.id,
              createdBy: actorUserId,
            },
          });

          await this.cashboxLedger.postMovement(tx, {
            cashboxId: origPayment.cashboxId,
            transactionDate: now,
            direction: 'OUT',
            amount,
            sourceType: 'REVERSAL',
            sourceId: reversalTx.id,
            reversalOfId: null,
            description: `استرداد نقدي لإلغاء فاتورة بيع رقم ${current.invoiceNumber}`,
            createdBy: actorUserId,
          });

          if (current.customerId) {
            await this.partyLedger.postEntry(tx, {
              partyId: current.customerId,
              entryDate: now,
              entryType: 'REVERSAL',
              receivableDelta: amount,
              sourceType: 'PAYMENT_TRANSACTION',
              sourceId: reversalTx.id,
              description: `عكس سند قبض رقم ${origPayment.transactionNumber}`,
              createdBy: actorUserId,
            });
          }
        }

        // Reverse original SALE party ledger entry
        if (current.customerId) {
          await this.partyLedger.postEntry(tx, {
            partyId: current.customerId,
            entryDate: now,
            entryType: 'REVERSAL',
            receivableDelta: Money.zero().subtract(
              Money.of(current.totalAmount.toString()),
            ),
            sourceType: 'SALES_INVOICE',
            sourceId: current.id,
            description: `عكس فاتورة بيع ملغاة رقم ${current.invoiceNumber}: ${trimmedReason}`,
            createdBy: actorUserId,
          });
        }
      }

      await tx.salesInvoice.update({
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
          action: 'SALES_INVOICE_CANCELLED',
          entityType: 'SalesInvoice',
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

      return tx.salesInvoice.findUniqueOrThrow({
        where: { id },
        include: SALES_INCLUDE,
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

  async createCustomerReceipt(
    dto: CreateCustomerReceiptDto,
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
        'مبلغ التحصيل يجب أن يكون أكبر من صفر',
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

      // Lock invoice
      const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        SELECT "id", "status"::text FROM "sales_invoices"
        WHERE "id" = ${dto.salesInvoiceId}::uuid FOR UPDATE
      `;
      if (!locked[0]) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على فاتورة البيع',
          404,
        );
      }
      if (locked[0].status !== 'POSTED') {
        throw new DomainError(
          ErrorCode.INVALID_INVOICE_STATUS,
          'لا يمكن التحصيل إلا لفاتورة بيع معتمدة',
          422,
        );
      }

      const invoice = await tx.salesInvoice.findUniqueOrThrow({
        where: { id: dto.salesInvoiceId },
        include: SALES_INCLUDE,
      });

      if (!invoice.customerId || invoice.customerId !== dto.customerId) {
        throw new DomainError(
          ErrorCode.VALIDATION_ERROR,
          'الفاتورة المحددة لا تنتمي لهذا العميل',
          422,
        );
      }

      const total = Money.of(invoice.totalAmount.toString());
      const paidSoFar = sumActiveAllocatedPayments(invoice.allocations);
      const remaining = total.subtract(paidSoFar);
      if (amount.gt(remaining)) {
        throw new DomainError(
          ErrorCode.OVERPAYMENT_NOT_ALLOWED,
          'مبلغ التحصيل يتجاوز الرصيد المتبقي على الفاتورة',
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
          transactionType: 'RECEIPT',
          partyId: dto.customerId,
          cashboxId: cashbox.id,
          transactionDate: txDate,
          amount: amount.toString(),
          paymentMethod: 'CASH',
          description:
            dto.description ??
            `تحصيل من عميل لفاتورة بيع رقم ${invoice.invoiceNumber}`,
          status: 'POSTED',
          idempotencyKey,
          createdBy: actorUserId,
        },
      });

      await tx.paymentAllocation.create({
        data: {
          paymentTransactionId: paymentTx.id,
          invoiceType: 'SALES',
          salesInvoiceId: invoice.id,
          allocatedAmount: amount.toString(),
          createdBy: actorUserId,
        },
      });

      await this.cashboxLedger.postMovement(tx, {
        cashboxId: cashbox.id,
        transactionDate: txDate,
        direction: 'IN',
        amount,
        sourceType: 'CUSTOMER_COLLECTION',
        sourceId: paymentTx.id,
        description: `تحصيل عميل ${txNumber} - فاتورة ${invoice.invoiceNumber}`,
        createdBy: actorUserId,
      });

      await this.partyLedger.postEntry(tx, {
        partyId: dto.customerId,
        entryDate: txDate,
        entryType: 'CUSTOMER_RECEIPT',
        receivableDelta: Money.zero().subtract(amount),
        sourceType: 'PAYMENT_TRANSACTION',
        sourceId: paymentTx.id,
        description: `سند قبض رقم ${txNumber} - فاتورة ${invoice.invoiceNumber}`,
        createdBy: actorUserId,
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'CUSTOMER_RECEIPT_CREATED',
          entityType: 'PaymentTransaction',
          entityId: paymentTx.id,
          afterData: {
            transactionNumber: txNumber,
            salesInvoiceId: invoice.id,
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
        salesInvoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        amount: amount.toString(),
        remainingAmount: newRemaining.toString(),
        paymentState: derivePaymentState(total, paidSoFar.add(amount)),
      };
    });
  }

  async cancelCustomerReceipt(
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
      const orig = await tx.paymentTransaction.findUnique({
        where: { id },
        include: { allocations: true },
      });
      if (!orig || orig.transactionType !== 'RECEIPT' || orig.reversalOfId) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على سند القبض',
          404,
        );
      }
      if (orig.status === 'CANCELLED') {
        throw new DomainError(
          ErrorCode.ALREADY_CANCELLED,
          'سند القبض ملغى مسبقاً',
          409,
        );
      }

      const amount = Money.of(orig.amount.toString());
      const now = new Date();
      const reversalNum = await this.sequences.nextNumber(tx, 'PAYMENT', now);

      // Reversal cash OUT validates cashbox sufficiency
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
          transactionType: 'PAYMENT',
          partyId: orig.partyId,
          cashboxId: orig.cashboxId,
          transactionDate: now,
          amount: amount.toString(),
          paymentMethod: 'CASH',
          description: `عكس سند قبض رقم ${orig.transactionNumber}: ${trimmedReason}`,
          status: 'POSTED',
          reversalOfId: orig.id,
          createdBy: actorUserId,
        },
      });

      await this.cashboxLedger.postMovement(tx, {
        cashboxId: orig.cashboxId,
        transactionDate: now,
        direction: 'OUT',
        amount,
        sourceType: 'REVERSAL',
        sourceId: reversalTx.id,
        description: `عكس سند قبض رقم ${orig.transactionNumber}: ${trimmedReason}`,
        createdBy: actorUserId,
      });

      if (orig.partyId) {
        await this.partyLedger.postEntry(tx, {
          partyId: orig.partyId,
          entryDate: now,
          entryType: 'REVERSAL',
          receivableDelta: amount,
          sourceType: 'PAYMENT_TRANSACTION',
          sourceId: reversalTx.id,
          description: `عكس سند قبض رقم ${orig.transactionNumber}: ${trimmedReason}`,
          createdBy: actorUserId,
        });
      }

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'CUSTOMER_RECEIPT_CANCELLED',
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
