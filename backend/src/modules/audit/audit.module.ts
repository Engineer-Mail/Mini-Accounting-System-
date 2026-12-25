import { Module } from '@nestjs/common';
import { AuditController } from './presentation/audit.controller.js';

@Module({
  controllers: [AuditController],
})
export class AuditModule {}
