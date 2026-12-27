import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { InternalApiKeyGuard } from './internal-api-key.guard';

function createHttpContext(
  headers: Record<string, string | undefined>,
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ headers }),
    }),
  } as unknown as ExecutionContext;
}

describe('InternalApiKeyGuard', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('allows requests with matching x-internal-api-key', () => {
    process.env.INTERNAL_API_KEY = 'super-secret-key';
    const guard = new InternalApiKeyGuard();

    expect(
      guard.canActivate(
        createHttpContext({ 'x-internal-api-key': 'super-secret-key' }),
      ),
    ).toBe(true);
  });

  it('rejects requests with wrong or missing x-internal-api-key', () => {
    process.env.INTERNAL_API_KEY = 'super-secret-key';
    const guard = new InternalApiKeyGuard();

    expect(() => guard.canActivate(createHttpContext({}))).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      guard.canActivate(
        createHttpContext({ 'x-internal-api-key': 'wrong-key' }),
      ),
    ).toThrow(UnauthorizedException);
  });

  it('fails closed in production when INTERNAL_API_KEY is unset', () => {
    delete process.env.INTERNAL_API_KEY;
    process.env.NODE_ENV = 'production';
    const guard = new InternalApiKeyGuard();

    expect(() => guard.canActivate(createHttpContext({}))).toThrow(
      UnauthorizedException,
    );
  });
});
