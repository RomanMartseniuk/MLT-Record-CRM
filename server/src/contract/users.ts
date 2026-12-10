/** Пользователи, роли и права. */

export type UserRole = 'admin' | 'executor';

export type Permission =
  | 'purchases.view'
  | 'purchases.create'
  | 'allocations.create'
  | 'allocations.edit_closed'
  | 'inventory.manage'
  | 'reports.view'
  | 'reports.export'
  | 'users.manage'
  | 'settings.manage';

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  /** Индивидуальные права, которые администратор выдал сверх роли. */
  extraPermissions: Permission[];
  blocked: boolean;
  /** Связь с сотрудником RO App, если есть. */
  roAppName?: string;
  roAppId?: string;
}
