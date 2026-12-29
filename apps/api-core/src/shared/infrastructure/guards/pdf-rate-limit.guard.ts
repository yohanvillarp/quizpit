import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

@Injectable()
export class PdfRateLimitGuard implements CanActivate {
  private readonly hits: Map<string, RateLimitEntry> = new Map();
  private readonly windowMs = 10 * 60 * 1000;
  private readonly maxRequests = 5;

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      ip?: string;
      headers?: Record<string, string | string[] | undefined>;
      body?: { hostId?: string };
    }>();

    const forwardedFor = request?.headers?.['x-forwarded-for'];
    const clientIp =
      (Array.isArray(forwardedFor)
        ? forwardedFor[0]
        : forwardedFor?.split(',')[0]?.trim()) ||
      request?.ip ||
      'unknown';
    const key = request?.body?.hostId
      ? `${clientIp}:${request.body.hostId}`
      : clientIp;

    const now = Date.now();
    const entry = this.hits.get(key);

    if (!entry || now >= entry.resetAt) {
      this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
      return true;
    }

    if (entry.count >= this.maxRequests) {
      throw new HttpException(
        'Has superado el limite temporal de generacion de quizzes desde PDF. Intenta de nuevo en unos minutos.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    entry.count += 1;
    return true;
  }
}
