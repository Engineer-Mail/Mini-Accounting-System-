import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
import { MasterDataService } from '../../application/master-data.service.js';
import {
  CreatePartyDto,
  CreatePartyOpeningBalanceDto,
  ListPartiesQueryDto,
  SetActiveStatusDto,
  UpdatePartyDto,
} from '../dto/master-data.dto.js';

@ApiTags('Parties')
@ApiBearerAuth()
@Controller('parties')
export class PartiesController {
  constructor(private readonly service: MasterDataService) {}

  @Get()
  @RequirePermissions(PermissionCode.PARTIES_VIEW)
  @ApiOperation({ summary: 'List unified parties with balances' })
  async list(@Query() query: ListPartiesQueryDto) {
    const result = await this.service.listParties(query);
    return { data: result.items, meta: result.meta };
  }

  @Get(':id')
  @RequirePermissions(PermissionCode.PARTIES_VIEW)
  @ApiOperation({ summary: 'Get party details and balance summary' })
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getParty(id);
  }

  @Post()
  @RequirePermissions(PermissionCode.PARTIES_CREATE)
  @ApiOperation({ summary: 'Create a customer, supplier, or both' })
  create(
    @Body() dto: CreatePartyDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.service.createParty(dto, actor.sub, req.requestId ?? null);
  }

  @Put(':id')
  @RequirePermissions(PermissionCode.PARTIES_UPDATE)
  @ApiOperation({ summary: 'Update party details' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePartyDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.service.updateParty(id, dto, actor.sub, req.requestId ?? null);
  }

  @Patch(':id/status')
  @RequirePermissions(PermissionCode.PARTIES_ACTIVATE)
  @ApiOperation({ summary: 'Activate or deactivate a party' })
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetActiveStatusDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.service.setPartyStatus(
      id,
      dto.isActive,
      actor.sub,
      req.requestId ?? null,
    );
  }

  @Post(':id/opening-balance')
  @RequirePermissions(PermissionCode.PARTIES_UPDATE)
  @ApiOperation({
    summary: 'Post a documented opening balance for a party (ledger only, AL-028)',
  })
  postOpeningBalance(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreatePartyOpeningBalanceDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.service.postPartyOpeningBalance(
      id,
      dto,
      actor.sub,
      req.requestId ?? null,
    );
  }
}
