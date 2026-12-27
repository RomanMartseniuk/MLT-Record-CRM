import type { Role, User } from '../../generated/prisma/client.js';

import {
  ALL_PERMISSIONS,
  type Permission,
  type User as UserDto,
  type UserRole,
} from '../../contract/index.js';

// The database stores roles in upper case, the API contract in lower case.
const roleMap: Record<Role, UserRole> = {
  ADMIN: 'admin',
  EXECUTOR: 'executor',
};

// The opposite direction, for writing to the database.
const dbRoleMap: Record<UserRole, Role> = {
  admin: 'ADMIN',
  executor: 'EXECUTOR',
};

export const toDbRole = (role: UserRole): Role => dbRoleMap[role];

const toContractRole = (role: Role): UserRole => {
  const contractRole = roleMap[role];

  if (!contractRole) {
    throw new Error(`Unknown role: ${role}`);
  }

  return contractRole;
};

// The column is a plain string array, so it may hold a permission that has since
// been removed from the code. Such values are dropped.
const isPermission = (value: string): value is Permission =>
  ALL_PERMISSIONS.includes(value as Permission);

const filterPermissions = (permissions: string[]): Permission[] =>
  permissions.filter(isPermission);

// Database row -> API contract. Fields are listed one by one on purpose:
// passwordHash and any future private column never get out by accident.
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
