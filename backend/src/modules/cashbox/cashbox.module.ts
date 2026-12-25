import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { CashboxCommandsService } from './application/cashbox-commands.service.js';
import { CashboxLedgerService } from './application/cashbox-ledger.service.js';
import { CashboxQueryService } from './application/cashbox-query.service.js';
import { CashboxesController } from './presentation/controllers/cashboxes.controller.js';

@Module({
  imports: [IdentityModule],
  controllers: [CashboxesController],
  providers: [CashboxLedgerService, CashboxQueryService, CashboxCommandsService],
  exports: [CashboxLedgerService, CashboxQueryService, CashboxCommandsService],
})
export class CashboxModule {}
