import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export type DocumentSequenceType =
  | 'SALES'
  | 'PURCHASE'
  | 'PAYMENT'
  | 'ADJUSTMENT'
  | 'EXPENSE'
  | 'OTHER_INCOME';

const SEQUENCE_PREFIX: Record<DocumentSequenceType, string> = {
  SALES: 'S',
  PURCHASE: 'P',
  PAYMENT: 'PAY',
  ADJUSTMENT: 'ADJ',
  EXPENSE: 'EXP',
  OTHER_INCOME: 'INC',
};

export function formatDocumentNumber(
  docType: DocumentSequenceType,
  year: number,
  sequenceValue: number,
): string {
  const prefix = SEQUENCE_PREFIX[docType];
  return `${prefix}-${year}-${String(sequenceValue).padStart(6, '0')}`;
}

/**
 * Generates monotonic, never-reused document numbers per store-local year.
 * Requires the `document_sequences` table created in Phase 2 migration.
 */
@Injectable()
export class SequenceService {
  async nextNumber(
    tx: Prisma.TransactionClient,
    docType: DocumentSequenceType,
    date: Date = new Date(),
  ): Promise<string> {
    const year = date.getFullYear();
    const rows = await tx.$queryRaw<Array<{ last_number: number }>>`
      INSERT INTO "document_sequences" ("doc_type", "year", "last_number")
      VALUES (${docType}::"DocumentSequenceType", ${year}, 1)
      ON CONFLICT ("doc_type", "year")
      DO UPDATE SET "last_number" = "document_sequences"."last_number" + 1
      RETURNING "last_number"
    `;
    const nextVal = rows[0]?.last_number ?? 1;
    return formatDocumentNumber(docType, year, nextVal);
  }
}
