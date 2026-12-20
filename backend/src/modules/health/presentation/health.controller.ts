import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../identity/presentation/decorators/public.decorator.js';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Public()
  @Get()
  @ApiOperation({ summary: 'Check API service health status' })
  check() {
    return {
      status: 'ok',
      service: 'mini-accounting-api',
      timestamp: new Date().toISOString(),
    };
  }
}
