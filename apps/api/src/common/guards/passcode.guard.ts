import * as crypto from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface HttpLikeRequest {
  method?: string;
  path?: string;
  url?: string;
  headers?: Record<string, string | string[] | undefined>;
}

function sha256(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

@Injectable()
export class PasscodeGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.configService.get<string>('APP_PASSCODE')?.trim();
    if (!expected) {
      return true;
    }

    const req = context.switchToHttp().getRequest<HttpLikeRequest>();
    if (
      req?.method === 'OPTIONS' ||
      req?.path === '/health' ||
      req?.url === '/health'
    ) {
      return true;
    }

    const rawHeader = req?.headers?.['x-app-passcode'];
    const provided = (Array.isArray(rawHeader) ? rawHeader[0] : rawHeader)?.trim();
    if (!provided) {
      throw new UnauthorizedException('Passcode required');
    }

    const match = crypto.timingSafeEqual(sha256(provided), sha256(expected));
    if (!match) {
      throw new UnauthorizedException('Invalid passcode');
    }

    return true;
  }
}
