import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { verifyJwt } from '../crypto/crypto.util';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

interface HttpLikeRequest {
  method?: string;
  path?: string;
  url?: string;
  headers?: Record<string, string | string[] | undefined>;
  user?: {
    userId: string;
    email: string;
    workspaceId: string;
  };
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly configService: ConfigService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<HttpLikeRequest>();
    if (req?.headers) {
      delete req.headers['x-resolved-workspace-id'];
      delete req.headers['x-resolved-user-id'];
    }

    const isPublic = this.reflector?.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (
      isPublic ||
      req?.method === 'OPTIONS' ||
      req?.path === '/health' ||
      req?.url === '/health'
    ) {
      return true;
    }

    const rawAuth = req?.headers?.['authorization'];
    const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authentication required');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const secret =
      this.configService.get<string>('JWT_SECRET')?.trim() ||
      'dihn-dev-jwt-secret-change-in-prod';
    const claims = verifyJwt(token, secret);
    if (!claims) {
      throw new UnauthorizedException('Invalid or expired token');
    }

    req.user = {
      userId: claims.sub,
      email: claims.email,
      workspaceId: claims.workspaceId,
    };
    if (req.headers) {
      req.headers['x-resolved-workspace-id'] = claims.workspaceId;
      req.headers['x-resolved-user-id'] = claims.sub;
    }

    return true;
  }
}
