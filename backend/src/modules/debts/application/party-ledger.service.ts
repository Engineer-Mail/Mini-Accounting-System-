import { Injectable } from '@nestjs/common';
import { Prisma, type PartyLedgerEntryType } from '@prisma/client';
import { Money } from '../../../shared/domain/value-objects/money.vo.js';

export interface PostPartyLedgerInput {
  partyId: string;
  entryDate: Date;
  entryType: PartyLedgerEntryType;
  receivableDelta?: string | number | Money;
  payableDelta?: string | number | Money;
  sourceType: string;
  sourceId: string;
  description: string;
  reversalOfId?: string | null;
  createdBy: string;
}

/**
 * Unified party ledger tracking receivables (customer owes store) and
 * payables (store owes supplier) separately so `BOTH` parties stay exact.
 */
@Injectable()
export class PartyLedgerService {
  async postEntry(
    tx: Prisma.TransactionClient,
    input: PostPartyLedgerInput,
  ): Promise<string> {
    const receivableDelta =
      input.receivableDelta instanceof Money
        ? input.receivableDelta
        : Money.of(input.receivableDelta ?? 0);
    const payableDelta =
      input.payableDelta instanceof Money
        ? input.payableDelta
        : Money.of(input.payableDelta ?? 0);

    const entry = await tx.partyLedgerEntry.create({
      data: {
        partyId: input.partyId,
        entryDate: input.entryDate,
        entryType: input.entryType,
        receivableDelta: receivableDelta.toString(),
        payableDelta: payableDelta.toString(),
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        description: input.description,
        reversalOfId: input.reversalOfId ?? null,
        createdBy: input.createdBy,
      },
    });
    return entry.id;
  }

  async getPartyBalance(
    tx: Prisma.TransactionClient,
    partyId: string,
  ): Promise<{ receivable: string; payable: string; net: string }> {
    const agg = await tx.partyLedgerEntry.aggregate({
      where: { partyId },
      _sum: { receivableDelta: true, payableDelta: true },
    });
    const receivable = Money.of(agg._sum.receivableDelta?.toString() ?? '0');
    const payable = Money.of(agg._sum.payableDelta?.toString() ?? '0');
    return {
      receivable: receivable.toString(),
      payable: payable.toString(),
      net: receivable.subtract(payable).toString(),
    };
  }
}
