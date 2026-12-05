import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PasscodeGuard } from './passcode.guard';

function mockContext(
  req: {
    method?: string;
    path?: string;
    url?: string;
    headers?: Record<string, string | string[] | undefined>;
  },
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe('PasscodeGuard', () => {
  it('allows requests when APP_PASSCODE is unset', () => {
    const guard = new PasscodeGuard(new ConfigService({}));
    expect(guard.canActivate(mockContext({ method: 'GET', path: '/tasks/board' }))).toBe(true);
  });

  it('allows GET /health even when APP_PASSCODE is configured', () => {
    const guard = new PasscodeGuard(new ConfigService({ APP_PASSCODE: 'secret-pin' }));
    expect(guard.canActivate(mockContext({ method: 'GET', path: '/health' }))).toBe(true);
  });

  it('rejects missing or invalid passcode with UnauthorizedException', () => {
    const guard = new PasscodeGuard(new ConfigService({ APP_PASSCODE: 'secret-pin' }));
    expect(() =>
      guard.canActivate(mockContext({ method: 'GET', path: '/tasks/board', headers: {} })),
    ).toThrow(UnauthorizedException);
    expect(() =>
      guard.canActivate(
        mockContext({
          method: 'GET',
          path: '/tasks/board',
          headers: { 'x-app-passcode': 'wrong-pin' },
        }),
      ),
    ).toThrow(UnauthorizedException);
  });

  it('allows requests with matching x-app-passcode header', () => {
    const guard = new PasscodeGuard(new ConfigService({ APP_PASSCODE: 'secret-pin' }));
    expect(
      guard.canActivate(
        mockContext({
          method: 'GET',
          path: '/tasks/board',
          headers: { 'x-app-passcode': 'secret-pin' },
        }),
      ),
    ).toBe(true);
  });
});
