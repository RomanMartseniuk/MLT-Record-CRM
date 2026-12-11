import type { Role, User } from '../../generated/prisma/client.js';

import {
  ALL_PERMISSIONS,
  type Permission,
  type User as UserDto,
  type UserRole,
} from '../../contract/index.js';

const roleMap: Record<Role, UserRole> = {
  ADMIN: 'admin',
  EXECUTOR: 'executor',
};

const toContractRole = (role: Role): UserRole => {
  const contractRole = roleMap[role];

  if (!contractRole) {
    throw new Error(`Unknown role: ${role}`);
  }

  return contractRole;
};

const isPermission = (value: string): value is Permission =>
  ALL_PERMISSIONS.includes(value as Permission);

const filterPermissions = (permissions: string[]): Permission[] =>
  permissions.filter(isPermission);

export const toUser = (user: User): UserDto => ({
  id: user.id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  role: toContractRole(user.role),
  extraPermissions: filterPermissions(user.extraPermissions),
  blocked: user.blocked,
  roAppName: user.roAppName ?? undefined,
  roAppId: user.roAppId ?? undefined,
});
