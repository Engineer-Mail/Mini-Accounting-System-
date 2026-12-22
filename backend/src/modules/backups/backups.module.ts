import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { BACKUP_ENGINE_PORT } from './application/ports/backup-engine.port.js';
import { BackupsUseCases } from './application/use-cases/backups.use-cases.js';
import { BACKUP_OPERATION_REPOSITORY } from './domain/repositories/backup-operation.repository.js';
import { PostgresBackupEngine } from './infrastructure/engine/postgres-backup.engine.js';
import { PrismaBackupOperationRepository } from './infrastructure/persistence/prisma-backup-operation.repository.js';
import { BackupsController } from './presentation/controllers/backups.controller.js';

@Module({
  imports: [IdentityModule],
  controllers: [BackupsController],
  providers: [
    BackupsUseCases,
    {
      provide: BACKUP_OPERATION_REPOSITORY,
      useClass: PrismaBackupOperationRepository,
    },
    {
      provide: BACKUP_ENGINE_PORT,
      useClass: PostgresBackupEngine,
    },
  ],
  exports: [BackupsUseCases],
})
export class BackupsModule {}
