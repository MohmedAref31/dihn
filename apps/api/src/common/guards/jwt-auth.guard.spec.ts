import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { signJwt } from '../crypto/crypto.util';
import { JwtAuthGuard } from './jwt-auth.guard';

function mockContext(
  req: {
    method?: string;
    path?: string;
    url?: string;
    headers?: Record<string, string | string[] | undefined>;
    user?: unknown;
  },
  isPublic = false,
): { context: ExecutionContext; reflector: Reflector } {
  const reflector = {
    getAllAndOverride: () => isPublic,
  } as unknown as Reflector;
  const context = {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
  return { context, reflector };
}

describe('JwtAuthGuard', () => {
  const config = new ConfigService({ JWT_SECRET: 'test-jwt-secret' });

  it('allows @Public routes and strips forged resolved headers', () => {
    const req = {
      method: 'POST',
      path: '/auth/login',
      headers: { 'x-resolved-workspace-id': 'forged' },
    };
    const { context, reflector } = mockContext(req, true);
    const guard = new JwtAuthGuard(config, reflector);
    expect(guard.canActivate(context)).toBe(true);
    expect(req.headers['x-resolved-workspace-id']).toBeUndefined();
  });

  it('allows OPTIONS preflight and /health', () => {
    const preflight = mockContext({ method: 'OPTIONS', path: '/tasks/board', headers: {} });
    expect(new JwtAuthGuard(config, preflight.reflector).canActivate(preflight.context)).toBe(true);

    const health = mockContext({ method: 'GET', path: '/health', headers: {} });
    expect(new JwtAuthGuard(config, health.reflector).canActivate(health.context)).toBe(true);
  });

  it('rejects missing or invalid Bearer tokens with 401', () => {
    const missing = mockContext({ method: 'GET', path: '/tasks/board', headers: {} });
    expect(() =>
      new JwtAuthGuard(config, missing.reflector).canActivate(missing.context),
    ).toThrow(UnauthorizedException);

    const invalid = mockContext({
      method: 'GET',
      path: '/tasks/board',
      headers: { authorization: 'Bearer invalid.token.here' },
    });
    expect(() =>
      new JwtAuthGuard(config, invalid.reflector).canActivate(invalid.context),
    ).toThrow(UnauthorizedException);
  });

  it('sets resolved workspace and user headers when JWT is valid', () => {
    const token = signJwt(
      { sub: 'user-1', email: 'a@b.com', workspaceId: 'ws-1' },
      'test-jwt-secret',
    );
    const req: {
      method: string;
      path: string;
      headers: Record<string, string | string[] | undefined>;
      user?: { userId: string; email: string; workspaceId: string };
    } = {
      method: 'GET',
      path: '/tasks/board',
      headers: {
        authorization: `Bearer ${token}`,
        'x-resolved-workspace-id': 'spoofed',
      },
    };
    const { context, reflector } = mockContext(req);
    expect(new JwtAuthGuard(config, reflector).canActivate(context)).toBe(true);
    expect(req.headers['x-resolved-workspace-id']).toBe('ws-1');
    expect(req.headers['x-resolved-user-id']).toBe('user-1');
    expect(req.user?.workspaceId).toBe('ws-1');
  });
});
