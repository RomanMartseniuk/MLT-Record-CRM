import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Permission } from '../contract/index.js';
import { can } from '../domain/permissions.js';
import type { AuthenticatedRequest } from './jwt.guard.js';
import { PERMISSIONS_KEY } from './require-permissions.decorator.js';

// Global guard that enforces @RequirePermissions(). It runs after JwtGuard,
// which has already put a fresh user from the database on the request.
//
// Hiding a button in the UI is only a convenience: this is the real check.
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    // Look at the method first, then at the controller class.
    const required = this.reflector.getAllAndOverride<Permission[] | undefined>(
      PERMISSIONS_KEY,
      [ctx.getHandler(), ctx.getClass()],
    );
    // No decorator: any signed-in user may use the route.
    if (!required) return true;

    // `can` answers false when there is no user, so a route marked both
    // @Public() and @RequirePermissions() by mistake stays closed.
    const user = ctx
      .switchToHttp()
      .getRequest<Partial<AuthenticatedRequest>>().user;
    if (required.every((permission) => can(user ?? null, permission))) {
      return true;
    }

    // 403, not 401: the user is known, signing in again would not help.
    throw new ForbiddenException('Недостатньо прав для цієї дії.');
  }
}
