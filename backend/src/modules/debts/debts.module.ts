import { Module } from '@nestjs/common';
import { PartyLedgerService } from './application/party-ledger.service.js';

@Module({
  providers: [PartyLedgerService],
  exports: [PartyLedgerService],
})
export class DebtsModule {}
