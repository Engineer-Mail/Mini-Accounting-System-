import { Module } from '@nestjs/common';
import { CashboxLedgerService } from './application/cashbox-ledger.service.js';

@Module({
  providers: [CashboxLedgerService],
  exports: [CashboxLedgerService],
})
export class CashboxModule {}
