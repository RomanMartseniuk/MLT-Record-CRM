import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { User } from '../contract/index.js';
import { PrismaService } from '../modules/prisma/prisma.service.js';
import { toUser } from '../modules/users/users.mapper.js';
import { IS_PUBLIC_KEY } from './public.decorator.js';

// An Express request after the guard has let it through.
export type AuthenticatedRequest = Request & { user: User };

// Global guard: every route needs a valid access token unless it is @Public().
// The user is read from the database on each request, so blocking a user or
// changing their permissions takes effect at once, not when the token expires.
@Injectable()
export class JwtGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    // Look for @Public() on the method first, then on the controller class.
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC_KEY,
      [ctx.getHandler(), ctx.getClass()],
    );
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const userId = await this.verify(req.headers.authorization);
    // A valid signature is not enough: the user may have been deleted
    // or blocked after the token was issued.
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.blocked) throw unauthorized();

    // toUser drops passwordHash, so it cannot leak through a response.
    // Controllers get this object through @CurrentUser().
    req.user = toUser(user);
    return true;
  }

  // Takes the token from "Authorization: Bearer <token>" and returns the user id.
  private async verify(header: string | undefined): Promise<string> {
    const [scheme, token] = header?.split(' ') ?? [];
    if (scheme?.toLowerCase() !== 'bearer' || !token) throw unauthorized();
    try {
      // Throws when the signature is wrong or the token has expired.
      const { sub } = await this.jwt.verifyAsync<{ sub: string }>(token);
      return sub;
    } catch {
      throw unauthorized();
    }
  }
}

// One message for every reason: the client only needs to know to sign in again.
function unauthorized() {
  return new UnauthorizedException('Потрібно увійти в систему.');
}
