import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { RequestWithId } from '../../../../shared/presentation/interceptors/request-id.interceptor.js';
import type { AccessTokenPayload } from '../../application/ports/token-service.port.js';
import { GetCurrentUserUseCase } from '../../application/use-cases/get-current-user.use-case.js';
import { LoginUseCase } from '../../application/use-cases/login.use-case.js';
import { LogoutUseCase } from '../../application/use-cases/logout.use-case.js';
import { RefreshTokenUseCase } from '../../application/use-cases/refresh-token.use-case.js';
import { CurrentUser } from '../decorators/current-user.decorator.js';
import { Public } from '../decorators/public.decorator.js';
import { LoginDto, LogoutDto, RefreshTokenDto } from '../dto/auth.dto.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly loginUseCase: LoginUseCase,
    private readonly refreshUseCase: RefreshTokenUseCase,
    private readonly logoutUseCase: LogoutUseCase,
    private readonly getCurrentUserUseCase: GetCurrentUserUseCase,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate with username and password' })
  login(@Body() dto: LoginDto, @Req() req: RequestWithId) {
    return this.loginUseCase.execute({
      username: dto.username,
      password: dto.password,
      requestId: req.requestId ?? null,
    });
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token and issue new JWT pair' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.refreshUseCase.execute(dto.refreshToken);
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke refresh token(s) and end session' })
  logout(
    @CurrentUser() user: AccessTokenPayload,
    @Body() dto: LogoutDto,
    @Req() req: RequestWithId,
  ) {
    return this.logoutUseCase.execute({
      userId: user.sub,
      refreshToken: dto.refreshToken,
      requestId: req.requestId ?? null,
    });
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Get authenticated user profile and permissions' })
  me(@CurrentUser() user: AccessTokenPayload) {
    return this.getCurrentUserUseCase.execute(user.sub);
  }
}
