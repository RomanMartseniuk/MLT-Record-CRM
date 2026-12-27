import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import type { Permission, User } from '../contract/index.js';
import { PermissionsGuard } from './permissions.guard.js';
import { RequirePermissions } from './require-permissions.decorator.js';

@RequirePermissions('users.manage')
class ClosedController {
  inherited(this: void) {}

  @RequirePermissions('reports.view', 'reports.export')
  overridden(this: void) {}
}

class OpenController {
  open(this: void) {}
}

const executor = (...extraPermissions: Permission[]): User => ({
  id: 'u1',
  firstName: 'Test',
  lastName: 'User',
  email: 'test@example.com',
  role: 'executor',
  extraPermissions,
  blocked: false,
});

function run(controller: object, handler: unknown, user?: User) {
  const ctx = {
    getClass: () => controller,
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
  return new PermissionsGuard(new Reflector()).canActivate(ctx);
}

describe('PermissionsGuard', () => {
  const closed = new ClosedController();

  it('lets anyone through when no permission is required', () => {
    expect(run(OpenController, new OpenController().open, executor())).toBe(
      true,
    );
  });

  it('applies the controller permission to its methods', () => {
    const call = (user: User) => run(ClosedController, closed.inherited, user);

    expect(() => call(executor())).toThrow(ForbiddenException);
    expect(call(executor('users.manage'))).toBe(true);
  });

  it('requires every permission listed on the method', () => {
    const call = (user: User) => run(ClosedController, closed.overridden, user);

    expect(() => call(executor('reports.view'))).toThrow(ForbiddenException);
    expect(call(executor('reports.view', 'reports.export'))).toBe(true);
  });

  it('refuses a request without a user', () => {
    expect(() => run(ClosedController, closed.inherited)).toThrow(
      ForbiddenException,
    );
  });
});
