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
import { ExpensesService } from '../../application/expenses.service.js';
import {
  CancelReasonDto,
  CreateExpenseDto,
  ListExpensesQueryDto,
} from '../dto/expenses.dto.js';

@ApiTags('Expenses')
@ApiBearerAuth()
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Get()
  @RequirePermissions(PermissionCode.EXPENSES_VIEW)
  @ApiOperation({ summary: 'List expenses with filters' })
  list(@Query() query: ListExpensesQueryDto) {
    return this.expensesService.list(query);
  }

  @Get(':id')
  @RequirePermissions(PermissionCode.EXPENSES_VIEW)
  @ApiOperation({ summary: 'Get expense details' })
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.expensesService.getById(id);
  }

  @Post()
  @RequirePermissions(PermissionCode.EXPENSES_CREATE)
  @ApiOperation({ summary: 'Record a cash expense' })
  create(
    @Body() dto: CreateExpenseDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.expensesService.create(
      dto,
      actor.sub,
      req.requestId ?? null,
      idempotencyKey,
    );
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PermissionCode.EXPENSES_REVERSE)
  @ApiOperation({ summary: 'Cancel/reverse an expense with mandatory reason' })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelReasonDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.expensesService.cancel(
      id,
      dto.reason,
      actor.sub,
      req.requestId ?? null,
    );
  }
}
