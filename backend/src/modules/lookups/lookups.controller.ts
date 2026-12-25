import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../shared/infrastructure/database/prisma.service.js';
import { PermissionCode } from '../identity/domain/enums/permission.enum.js';
import { RequirePermissions } from '../identity/presentation/decorators/require-permissions.decorator.js';

@ApiTags('Lookups')
@ApiBearerAuth()
@Controller()
export class LookupsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('cashbox/balance')
  @RequirePermissions(PermissionCode.CASHBOX_VIEW)
  @ApiOperation({ summary: 'Get active cashbox current balance' })
  async getCashboxBalance() {
    const cashbox = await this.prisma.cashbox.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
    });
    return cashbox
      ? {
          id: cashbox.id,
          name: cashbox.name,
          openingBalance: cashbox.openingBalance.toFixed(2),
          currentBalance: cashbox.currentBalance.toFixed(2),
          isActive: cashbox.isActive,
        }
      : null;
  }
}
