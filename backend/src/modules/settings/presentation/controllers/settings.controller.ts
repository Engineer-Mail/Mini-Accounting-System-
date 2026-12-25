import {
  Body,
  Controller,
  Get,
  Patch,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { RequestWithId } from '../../../../shared/presentation/interceptors/request-id.interceptor.js';
import type { AccessTokenPayload } from '../../../identity/application/ports/token-service.port.js';
import { PermissionCode } from '../../../identity/domain/enums/permission.enum.js';
import { CurrentUser } from '../../../identity/presentation/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../identity/presentation/decorators/require-permissions.decorator.js';
import { SettingsUseCases } from '../../application/use-cases/settings.use-cases.js';
import {
  UpdateInvoiceNumberingDto,
  UpdateStoreSettingsDto,
} from '../dto/settings.dto.js';

@ApiTags('Settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsUseCases) {}

  @Get('store')
  @RequirePermissions(PermissionCode.SETTINGS_VIEW)
  @ApiOperation({ summary: 'Get store settings and currency lock status' })
  getStoreSettings() {
    return this.settings.getStoreSettings();
  }

  @Put('store')
  @RequirePermissions(PermissionCode.SETTINGS_UPDATE)
  @ApiOperation({ summary: 'Update store settings (logged to audit trail)' })
  updateStoreSettings(
    @Body() dto: UpdateStoreSettingsDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.settings.updateStoreSettings(
      dto,
      actor.sub,
      req.requestId ?? null,
    );
  }

  @Patch('store')
  @RequirePermissions(PermissionCode.SETTINGS_UPDATE)
  @ApiOperation({ summary: 'Update store settings (PATCH alias)' })
  patchStoreSettings(
    @Body() dto: UpdateStoreSettingsDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.settings.updateStoreSettings(
      dto,
      actor.sub,
      req.requestId ?? null,
    );
  }

  @Get('invoice-numbering')
  @RequirePermissions(PermissionCode.SETTINGS_VIEW)
  @ApiOperation({
    summary: 'Get monotonic invoice numbering settings and previews',
  })
  getInvoiceNumbering(@Query('year') year?: string) {
    const parsedYear = year ? Number(year) : undefined;
    return this.settings.getInvoiceNumbering(
      parsedYear && Number.isInteger(parsedYear) ? parsedYear : undefined,
    );
  }

  @Put('invoice-numbering')
  @RequirePermissions(PermissionCode.SETTINGS_UPDATE)
  @ApiOperation({
    summary: 'Advance invoice sequence starting numbers (forward-only)',
  })
  updateInvoiceNumbering(
    @Body() dto: UpdateInvoiceNumberingDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.settings.updateInvoiceNumbering(
      dto,
      actor.sub,
      req.requestId ?? null,
    );
  }

  @Patch('invoice-numbering')
  @RequirePermissions(PermissionCode.SETTINGS_UPDATE)
  @ApiOperation({ summary: 'Advance invoice sequence starting numbers (PATCH alias)' })
  patchInvoiceNumbering(
    @Body() dto: UpdateInvoiceNumberingDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.settings.updateInvoiceNumbering(
      dto,
      actor.sub,
      req.requestId ?? null,
    );
  }
}
