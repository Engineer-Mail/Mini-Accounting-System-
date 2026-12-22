import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { SettingsUseCases } from './application/use-cases/settings.use-cases.js';
import { SETTINGS_REPOSITORY } from './domain/repositories/settings.repository.js';
import { PrismaSettingsRepository } from './infrastructure/persistence/prisma-settings.repository.js';
import { SettingsController } from './presentation/controllers/settings.controller.js';

@Module({
  imports: [IdentityModule],
  controllers: [SettingsController],
  providers: [
    SettingsUseCases,
    {
      provide: SETTINGS_REPOSITORY,
      useClass: PrismaSettingsRepository,
    },
  ],
  exports: [SettingsUseCases],
})
export class SettingsModule {}
