/** Вкладення товарів і послуг у заявки. */

export interface AllocationLine {
  batchId: string;
  qty: number;
  unitPriceKop: number;
}

export type AllocationStatus = 'active' | 'returned' | 'cancelled';

export type AllocationKind = 'product' | 'service';

export interface Allocation {
  id: string;
  orderId: string;
  kind: AllocationKind;
  /** Только для товара. */
  productId?: string;
  /** Только для товара; у услуги количества нет. */
  qty?: number;
  /** Только для услуги: название, введённое вручную. */
  serviceName?: string;
  /** Для услуги пусто (без FIFO и партий). */
  lines: AllocationLine[];
  totalKop: number;
  createdAt: string;
  createdById: string;
  status: AllocationStatus;
  /** Причина, обязательна для операций в закрытой заявке. */
  reason?: string;
  /** Заполнено, если вложение перенесли из другой заявки. */
  transferredFromOrderId?: string;
}
