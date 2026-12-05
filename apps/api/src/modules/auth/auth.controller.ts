import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { WorkspaceContextService } from '../../common/context/workspace-context.service';
import { Public } from '../../common/decorators/public.decorator';
import { LoginDto, RegisterDto } from './auth.dto';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly workspaceContext: WorkspaceContextService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 25, ttl: 60_000 } })
  @Post('register')
  register(
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: RegisterDto,
  ) {
    const { timezone } = this.workspaceContext.resolveFromHeaders(headers);
    return this.authService.register(dto, timezone);
  }

  @Public()
  @Throttle({ default: { limit: 25, ttl: 60_000 } })
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('me')
  getMe(@Headers() headers: Record<string, string | string[] | undefined>) {
    const { userId } = this.workspaceContext.resolveFromHeaders(headers);
    if (!userId) {
      throw new UnauthorizedException('Authentication required');
    }
    return this.authService.getMe(userId);
  }
}
