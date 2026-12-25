import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';
import { formatDocumentNumber } from '../../../../shared/infrastructure/database/sequence.service.js';
import {
  AUDIT_WRITER,
  type AuditWriter,
} from '../../../identity/application/ports/audit-writer.port.js';
import type {
  InvoiceNumberingSettingsView,
  StoreSettingsView,
  UpdateInvoiceNumberingInput,
  UpdateStoreSettingsInput,
} from '../../domain/entities/settings.entities.js';
import type { SettingsRepository } from '../../domain/repositories/settings.repository.js';
import {
  assertCurrencyChangeAllowed,
  validateNextSequenceNumber,
  validateReorderLevel,
  validateStoreName,
} from '../../domain/rules/settings.rules.js';

@Injectable()
export class PrismaSettingsRepository implements SettingsRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUDIT_WRITER) private readonly auditWriter: AuditWriter,
  ) {}

  private async hasPostedTransactions(
    client: Prisma.TransactionClient | PrismaService,
  ): Promise<boolean> {
    const [salesCount, purchaseCount, cashCount, invCount] = await Promise.all([
      client.salesInvoice.count({ where: { status: { not: 'DRAFT' } } }),
      client.purchaseInvoice.count({ where: { status: { not: 'DRAFT' } } }),
      client.cashboxTransaction.count(),
      client.inventoryMovement.count(),
    ]);
    return salesCount + purchaseCount + cashCount + invCount > 0;
  }

  private async ensureStoreSettingsRow(
    client: Prisma.TransactionClient | PrismaService,
    actorUserId?: string,
  ) {
    const existing = await client.storeSettings.findFirst();
    if (existing) return existing;
    return client.storeSettings.create({
      data: {
        storeName: 'متجر المحاسبة المصغر',
        currencyCode: 'YER',
        currencyName: 'ريال يمني',
        defaultReorderLevel: '5.000',
        allowWalkInSales: true,
        updatedBy: actorUserId ?? null,
      },
    });
  }

  async getStoreSettings(): Promise<StoreSettingsView> {
    const [row, locked] = await Promise.all([
      this.ensureStoreSettingsRow(this.prisma),
      this.hasPostedTransactions(this.prisma),
    ]);

    return {
      id: row.id,
      storeName: row.storeName,
      currencyCode: row.currencyCode,
      currencyName: row.currencyName,
      defaultReorderLevel: row.defaultReorderLevel.toFixed(3),
      allowWalkInSales: row.allowWalkInSales,
      storePhone: row.storePhone,
      storeAddress: row.storeAddress,
      invoiceFooterNote: row.invoiceFooterNote,
      isCurrencyLocked: locked,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async updateStoreSettings(
    input: UpdateStoreSettingsInput,
    actorUserId: string,
    requestId: string | null,
  ): Promise<StoreSettingsView> {
    const cleanName = validateStoreName(input.storeName);

    return this.prisma.$transaction(async (tx) => {
      const current = await this.ensureStoreSettingsRow(tx, actorUserId);
      const locked = await this.hasPostedTransactions(tx);

      const nextCurrencyCode = assertCurrencyChangeAllowed(
        current.currencyCode,
        input.currencyCode,
        locked,
      );
      const nextCurrencyName = locked
        ? current.currencyName
        : (input.currencyName?.trim() || current.currencyName);
      const nextReorderLevel =
        input.defaultReorderLevel !== undefined
          ? validateReorderLevel(input.defaultReorderLevel)
          : current.defaultReorderLevel.toFixed(3);

      const updated = await tx.storeSettings.update({
        where: { id: current.id },
        data: {
          storeName: cleanName,
          currencyCode: nextCurrencyCode,
          currencyName: nextCurrencyName,
          defaultReorderLevel: nextReorderLevel,
          allowWalkInSales:
            input.allowWalkInSales !== undefined
              ? input.allowWalkInSales
              : current.allowWalkInSales,
          storePhone:
            input.storePhone !== undefined
              ? input.storePhone?.trim() || null
              : current.storePhone,
          storeAddress:
            input.storeAddress !== undefined
              ? input.storeAddress?.trim() || null
              : current.storeAddress,
          invoiceFooterNote:
            input.invoiceFooterNote !== undefined
              ? input.invoiceFooterNote?.trim() || null
              : current.invoiceFooterNote,
          updatedBy: actorUserId,
        },
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'STORE_SETTINGS_UPDATED',
          entityType: 'StoreSettings',
          entityId: updated.id,
          beforeData: {
            storeName: current.storeName,
            currencyCode: current.currencyCode,
            defaultReorderLevel: current.defaultReorderLevel.toFixed(3),
            allowWalkInSales: current.allowWalkInSales,
            storePhone: current.storePhone,
            storeAddress: current.storeAddress,
            invoiceFooterNote: current.invoiceFooterNote,
          },
          afterData: {
            storeName: updated.storeName,
            currencyCode: updated.currencyCode,
            defaultReorderLevel: updated.defaultReorderLevel.toFixed(3),
            allowWalkInSales: updated.allowWalkInSales,
            storePhone: updated.storePhone,
            storeAddress: updated.storeAddress,
            invoiceFooterNote: updated.invoiceFooterNote,
          },
          requestId,
        },
        tx,
      );

      return {
        id: updated.id,
        storeName: updated.storeName,
        currencyCode: updated.currencyCode,
        currencyName: updated.currencyName,
        defaultReorderLevel: updated.defaultReorderLevel.toFixed(3),
        allowWalkInSales: updated.allowWalkInSales,
        storePhone: updated.storePhone,
        storeAddress: updated.storeAddress,
        invoiceFooterNote: updated.invoiceFooterNote,
        isCurrencyLocked: locked,
        updatedAt: updated.updatedAt.toISOString(),
      };
    });
  }

  async getInvoiceNumbering(
    year: number = new Date().getFullYear(),
  ): Promise<InvoiceNumberingSettingsView> {
    const [settings, salesSeq, purchaseSeq] = await Promise.all([
      this.ensureStoreSettingsRow(this.prisma),
      this.prisma.documentSequence.findUnique({
        where: { docType_year: { docType: 'SALES', year } },
      }),
      this.prisma.documentSequence.findUnique({
        where: { docType_year: { docType: 'PURCHASE', year } },
      }),
    ]);

    const salesLast = salesSeq?.lastNumber ?? 0;
    const purchaseLast = purchaseSeq?.lastNumber ?? 0;

    return {
      year,
      salesLastNumber: salesLast,
      salesNextNumber: salesLast + 1,
      salesNextFormatted: formatDocumentNumber('SALES', year, salesLast + 1),
      purchaseLastNumber: purchaseLast,
      purchaseNextNumber: purchaseLast + 1,
      purchaseNextFormatted: formatDocumentNumber(
        'PURCHASE',
        year,
        purchaseLast + 1,
      ),
      defaultReorderLevel: settings.defaultReorderLevel.toFixed(3),
    };
  }

  async updateInvoiceNumbering(
    input: UpdateInvoiceNumberingInput,
    actorUserId: string,
    requestId: string | null,
  ): Promise<InvoiceNumberingSettingsView> {
    const targetYear = input.year ?? new Date().getFullYear();

    return this.prisma.$transaction(async (tx) => {
      const settings = await this.ensureStoreSettingsRow(tx, actorUserId);

      // Ensure rows exist & lock them FOR UPDATE
      for (const docType of ['SALES', 'PURCHASE'] as const) {
        await tx.$executeRaw`
          INSERT INTO "document_sequences" ("doc_type", "year", "last_number")
          VALUES (${docType}::"DocumentSequenceType", ${targetYear}, 0)
          ON CONFLICT ("doc_type", "year") DO NOTHING
        `;
      }

      const lockedRows = await tx.$queryRaw<
        Array<{ doc_type: string; last_number: number }>
      >`
        SELECT "doc_type"::text, "last_number"
        FROM "document_sequences"
        WHERE "year" = ${targetYear}
          AND "doc_type" IN ('SALES'::"DocumentSequenceType", 'PURCHASE'::"DocumentSequenceType")
        ORDER BY "doc_type" ASC
        FOR UPDATE
      `;

      const currentSalesLast =
        lockedRows.find((r) => r.doc_type === 'SALES')?.last_number ?? 0;
      const currentPurchaseLast =
        lockedRows.find((r) => r.doc_type === 'PURCHASE')?.last_number ?? 0;

      let nextSalesLast = currentSalesLast;
      let nextPurchaseLast = currentPurchaseLast;

      if (input.salesInvoiceStartNumber !== undefined) {
        nextSalesLast = validateNextSequenceNumber(
          'فواتير البيع',
          currentSalesLast,
          input.salesInvoiceStartNumber,
        );
        await tx.documentSequence.update({
          where: { docType_year: { docType: 'SALES', year: targetYear } },
          data: { lastNumber: nextSalesLast },
        });
      }

      if (input.purchaseInvoiceStartNumber !== undefined) {
        nextPurchaseLast = validateNextSequenceNumber(
          'فواتير الشراء',
          currentPurchaseLast,
          input.purchaseInvoiceStartNumber,
        );
        await tx.documentSequence.update({
          where: { docType_year: { docType: 'PURCHASE', year: targetYear } },
          data: { lastNumber: nextPurchaseLast },
        });
      }

      let nextReorderLevel = settings.defaultReorderLevel.toFixed(3);
      if (input.defaultReorderLevel !== undefined) {
        nextReorderLevel = validateReorderLevel(input.defaultReorderLevel);
        await tx.storeSettings.update({
          where: { id: settings.id },
          data: {
            defaultReorderLevel: nextReorderLevel,
            updatedBy: actorUserId,
          },
        });
      }

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'INVOICE_NUMBERING_UPDATED',
          entityType: 'DocumentSequence',
          entityId: settings.id,
          beforeData: {
            year: targetYear,
            salesLastNumber: currentSalesLast,
            purchaseLastNumber: currentPurchaseLast,
            defaultReorderLevel: settings.defaultReorderLevel.toFixed(3),
          },
          afterData: {
            year: targetYear,
            salesLastNumber: nextSalesLast,
            purchaseLastNumber: nextPurchaseLast,
            defaultReorderLevel: nextReorderLevel,
          },
          requestId,
        },
        tx,
      );

      return {
        year: targetYear,
        salesLastNumber: nextSalesLast,
        salesNextNumber: nextSalesLast + 1,
        salesNextFormatted: formatDocumentNumber(
          'SALES',
          targetYear,
          nextSalesLast + 1,
        ),
        purchaseLastNumber: nextPurchaseLast,
        purchaseNextNumber: nextPurchaseLast + 1,
        purchaseNextFormatted: formatDocumentNumber(
          'PURCHASE',
          targetYear,
          nextPurchaseLast + 1,
        ),
        defaultReorderLevel: nextReorderLevel,
      };
    });
  }
}
