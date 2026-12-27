import { SetMetadata } from '@nestjs/common';
import type { Permission } from '../contract/index.js';

// The key under which the required permissions are stored; PermissionsGuard reads it.
export const PERMISSIONS_KEY = 'permissions';

// Closes a route (or a whole controller) to users who lack any of the listed
// permissions. A decorator on a method replaces the one on its controller.
//
// Always name a permission, never a role: a "manager" is an executor
// with individual permissions, so a check by role would lock them out.
export const RequirePermissions = (
  ...permissions: [Permission, ...Permission[]]
) => SetMetadata(PERMISSIONS_KEY, permissions);
