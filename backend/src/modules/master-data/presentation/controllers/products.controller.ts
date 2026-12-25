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
  CreateProductDto,
  ListProductsQueryDto,
  SetActiveStatusDto,
  UpdateProductDto,
} from '../dto/master-data.dto.js';

@ApiTags('Products')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly service: MasterDataService) {}

  @Get()
  @RequirePermissions(PermissionCode.PRODUCTS_VIEW)
  @ApiOperation({ summary: 'List products with search, filters, and live stock' })
  async list(@Query() query: ListProductsQueryDto) {
    const result = await this.service.listProducts(query);
    return { data: result.items, meta: result.meta };
  }

  @Get(':id')
  @RequirePermissions(PermissionCode.PRODUCTS_VIEW)
  @ApiOperation({ summary: 'Get product details' })
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getProduct(id);
  }

  @Post()
  @RequirePermissions(PermissionCode.PRODUCTS_CREATE)
  @ApiOperation({ summary: 'Create a product with optional opening stock' })
  create(
    @Body() dto: CreateProductDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.service.createProduct(dto, actor.sub, req.requestId ?? null);
  }

  @Put(':id')
  @RequirePermissions(PermissionCode.PRODUCTS_UPDATE)
  @ApiOperation({ summary: 'Update product metadata and prices (not stock qty)' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.service.updateProduct(id, dto, actor.sub, req.requestId ?? null);
  }

  @Patch(':id/status')
  @RequirePermissions(PermissionCode.PRODUCTS_ACTIVATE)
  @ApiOperation({ summary: 'Activate or deactivate a product' })
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetActiveStatusDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.service.setProductStatus(
      id,
      dto.isActive,
      actor.sub,
      req.requestId ?? null,
    );
  }
}
