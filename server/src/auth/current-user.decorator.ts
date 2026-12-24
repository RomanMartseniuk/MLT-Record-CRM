import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { User } from '../contract/index.js';
import type { AuthenticatedRequest } from './jwt.guard.js';

// The signed-in user, put on the request by JwtGuard. Undefined on @Public() routes.
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): User =>
    ctx.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
