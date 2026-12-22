import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { DebtsQueryService } from './application/debts-query.service.js';
import { PartyLedgerService } from './application/party-ledger.service.js';
import { DebtsController } from './presentation/controllers/debts.controller.js';

@Module({
  imports: [IdentityModule],
  controllers: [DebtsController],
  providers: [PartyLedgerService, DebtsQueryService],
  exports: [PartyLedgerService, DebtsQueryService],
})
export class DebtsModule {}
