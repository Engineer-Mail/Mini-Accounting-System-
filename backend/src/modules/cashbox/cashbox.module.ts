import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { CashboxLedgerService } from './application/cashbox-ledger.service.js';
import { CashboxQueryService } from './application/cashbox-query.service.js';
import { CashboxesController } from './presentation/controllers/cashboxes.controller.js';

@Module({
  imports: [IdentityModule],
  controllers: [CashboxesController],
  providers: [CashboxLedgerService, CashboxQueryService],
  exports: [CashboxLedgerService, CashboxQueryService],
})
export class CashboxModule {}
