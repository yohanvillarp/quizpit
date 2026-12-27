import { HttpException, type ExecutionContext } from '@nestjs/common';
import { PdfRateLimitGuard } from './pdf-rate-limit.guard';

function createContext(ip: string, hostId?: string): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        ip,
        headers: {},
        body: hostId ? { hostId } : {},
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('PdfRateLimitGuard', () => {
  it('allows up to 5 requests per window and blocks the 6th with 429', () => {
    const guard = new PdfRateLimitGuard();
    const ctx = createContext('10.0.0.1', 'host-1');

    for (let i = 0; i < 5; i++) {
      expect(guard.canActivate(ctx)).toBe(true);
    }

    expect(() => guard.canActivate(ctx)).toThrow(HttpException);
  });
});
