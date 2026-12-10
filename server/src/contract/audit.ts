/** Журнал операций (аудит). */

export type AuditAction =
  | 'purchase.create'
  | 'purchase.cancel'
  | 'allocation.create'
  | 'allocation.return'
  | 'allocation.cancel'
  | 'allocation.transfer'
  | 'inventory.adjust'
  | 'product.create'
  | 'product.update'
  | 'supplier.create'
  | 'supplier.update'
  | 'category.create'
  | 'category.update'
  | 'user.create'
  | 'user.update'
  | 'integration.sync';

export interface AuditEntry {
  id: string;
  at: string;
  userId: string;
  action: AuditAction;
  objectType: string;
  objectId: string;
  objectLabel: string;
  before?: string;
  after?: string;
  reason?: string;
}
