import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionCode } from '../../../identity/domain/enums/permission.enum.js';
import { RequirePermissions } from '../../../identity/presentation/decorators/require-permissions.decorator.js';
import { GetDashboardSummaryUseCase } from '../../application/use-cases/get-dashboard-summary.use-case.js';
import { DashboardQueryDto } from '../dto/dashboard-query.dto.js';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly getSummary: GetDashboardSummaryUseCase) {}

  @Get()
  @RequirePermissions(PermissionCode.DASHBOARD_VIEW)
  @ApiOperation({ summary: 'Get reconciled dashboard KPIs and operational summary' })
  getRoot(@Query() query: DashboardQueryDto) {
    return this.getSummary.execute(query.from, query.to);
  }

  @Get('summary')
  @RequirePermissions(PermissionCode.DASHBOARD_VIEW)
  @ApiOperation({ summary: 'Get reconciled dashboard summary (alias)' })
  getSummaryAlias(@Query() query: DashboardQueryDto) {
    return this.getSummary.execute(query.from, query.to);
  }
}
