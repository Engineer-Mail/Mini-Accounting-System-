import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { RequestWithId } from '../../../../shared/presentation/interceptors/request-id.interceptor.js';
import type { AccessTokenPayload } from '../../../identity/application/ports/token-service.port.js';
import { PermissionCode } from '../../../identity/domain/enums/permission.enum.js';
import { CurrentUser } from '../../../identity/presentation/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../identity/presentation/decorators/require-permissions.decorator.js';
import { OtherIncomeService } from '../../application/other-income.service.js';
import {
  CancelIncomeReasonDto,
  CreateOtherIncomeDto,
  ListOtherIncomesQueryDto,
} from '../dto/other-income.dto.js';

@ApiTags('Other Incomes')
@ApiBearerAuth()
@Controller('other-incomes')
export class OtherIncomeController {
  constructor(private readonly otherIncomeService: OtherIncomeService) {}

  @Get()
  @RequirePermissions(PermissionCode.OTHER_INCOME_VIEW)
  @ApiOperation({ summary: 'List other incomes with filters' })
  list(@Query() query: ListOtherIncomesQueryDto) {
    return this.otherIncomeService.list(query);
  }

  @Get(':id')
  @RequirePermissions(PermissionCode.OTHER_INCOME_VIEW)
  @ApiOperation({ summary: 'Get other income details' })
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.otherIncomeService.getById(id);
  }

  @Post()
  @RequirePermissions(PermissionCode.OTHER_INCOME_CREATE)
  @ApiOperation({ summary: 'Record a cash other income' })
  create(
    @Body() dto: CreateOtherIncomeDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.otherIncomeService.create(
      dto,
      actor.sub,
      req.requestId ?? null,
      idempotencyKey,
    );
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PermissionCode.OTHER_INCOME_REVERSE)
  @ApiOperation({
    summary: 'Cancel/reverse an other income with mandatory reason',
  })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelIncomeReasonDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.otherIncomeService.cancel(
      id,
      dto.reason,
      actor.sub,
      req.requestId ?? null,
    );
  }
}
