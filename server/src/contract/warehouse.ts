/** Склад: партии (FIFO). */

/**
 * Партия — одно поступление товара по конкретной цене.
 * Один и тот же товар, купленный по разным ценам, образует разные партии.
 */
export interface Batch {
  id: string;
  productId: string;
  /** Для партии-корректировки пусто (она не принадлежит закупке). */
  purchaseId?: string;
  purchaseItemId?: string;
  qtyReceived: number;
  qtyRemaining: number;
  unitPriceKop: number;
  receivedAt: string;
  /** true для партии, созданной ручной корректировкой остатка. */
  adjustment?: boolean;
}
