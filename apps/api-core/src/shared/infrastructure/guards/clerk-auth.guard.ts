import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  ServiceUnavailableException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { verifyToken, createClerkClient } from '@clerk/clerk-sdk-node';
import { ROLES_KEY } from '@/shared/domain/decorators/roles.decorator';

interface CachedClerkUser {
  role: unknown;
  email: string;
  firstName: string;
  lastName: string;
  expiresAt: number;
}

@Injectable()
export class ClerkAuthGuard implements CanActivate {
  private readonly logger = new Logger(ClerkAuthGuard.name);
  private readonly userCache: Map<string, CachedClerkUser> = new Map();
  private readonly cacheTtlMs = 60_000;

  constructor(private reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers?.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Token no encontrado');
    }

    const token = authHeader.split(' ')[1];
    let decodedToken: { sub: string };

    try {
      decodedToken = await verifyToken(token, {
        secretKey: process.env.CLERK_SECRET_KEY,
      });
    } catch (error) {
      this.logger.error('Error verificando firma del token de Clerk:', error);
      throw new UnauthorizedException('Token inválido o expirado');
    }

    const now = Date.now();
    let cached = this.userCache.get(decodedToken.sub);

    if (!cached || now >= cached.expiresAt) {
      try {
        const clerk = createClerkClient({
          secretKey: process.env.CLERK_SECRET_KEY,
        });
        const user = await clerk.users.getUser(decodedToken.sub);
        cached = {
          role: user.publicMetadata?.role,
          email:
            user.emailAddresses[0]?.emailAddress ||
            `user_${decodedToken.sub}@quizpit.local`,
          firstName: user.firstName || 'Usuario',
          lastName: user.lastName || '',
          expiresAt: now + this.cacheTtlMs,
        };
        this.userCache.set(decodedToken.sub, cached);
      } catch (error) {
        this.logger.error('Error consultando usuario en Clerk:', error);
        throw new ServiceUnavailableException(
          'No se pudo validar el perfil de usuario.',
        );
      }
    }

    if (requiredRoles && requiredRoles.length > 0) {
      const hasRole = requiredRoles.some((role) => cached.role === role);
      if (!hasRole) {
        throw new ForbiddenException(
          `Acceso denegado. Requiere rol(es): ${requiredRoles.join(', ')}`,
        );
      }
    }

    request.user = {
      id: decodedToken.sub,
      role: cached.role,
      email: cached.email,
      firstName: cached.firstName,
      lastName: cached.lastName,
    };
    return true;
  }
}
