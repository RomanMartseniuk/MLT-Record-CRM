/**
 * Константы, общие для интерфейса и сервера.
 */

import type { Permission, UserRole } from './users.js';

/** Значение фильтра аналитики, означающее «без фильтра по этому полю». */
export const EMPTY_FILTER = 'all';

/** Все права системы. */
export const ALL_PERMISSIONS: Permission[] = [
  'purchases.view',
  'purchases.create',
  'allocations.create',
  'allocations.edit_closed',
  'inventory.manage',
  'reports.view',
  'reports.export',
  'users.manage',
  'settings.manage',
];

/**
 * Базовый набор прав каждой роли. «Менеджер» отдельной ролью не является:
 * администратор выдаёт менеджерские права каждому пользователю отдельно (`extraPermissions`).
 * Интерфейс показывает эту таблицу в диалоге прав; сервер её применяет.
 */
export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: ALL_PERMISSIONS,
  executor: ['purchases.view', 'purchases.create', 'allocations.create'],
};
