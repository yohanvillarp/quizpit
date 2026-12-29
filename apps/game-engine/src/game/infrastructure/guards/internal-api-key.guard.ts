import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'crypto';

@Injectable()
export class InternalApiKeyGuard implements CanActivate {
  private readonly logger = new Logger(InternalApiKeyGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const expectedKey = process.env.INTERNAL_API_KEY?.trim();

    if (!expectedKey) {
      if (process.env.NODE_ENV === 'production') {
        this.logger.error(
          'INTERNAL_API_KEY is required in production for internal routes.',
        );
        throw new UnauthorizedException('Internal authentication unavailable');
      }
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      headers?: Record<string, string | string[] | undefined>;
    }>();
    const rawHeader = request?.headers?.['x-internal-api-key'];
    const providedKey = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

    if (!providedKey || typeof providedKey !== 'string') {
      throw new UnauthorizedException('Missing internal API key');
    }

    const expectedBuf = Buffer.from(expectedKey);
    const providedBuf = Buffer.from(providedKey);

    if (
      expectedBuf.length !== providedBuf.length ||
      !timingSafeEqual(expectedBuf, providedBuf)
    ) {
      throw new UnauthorizedException('Invalid internal API key');
    }

    return true;
  }
}
