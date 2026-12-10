/** Закупки и их позиции. */

export type PurchaseDestination = 'warehouse' | 'order';

export interface PurchaseItem {
  id: string;
  productId: string;
  qty: number;
  unitPriceKop: number;
  note?: string;
}

export interface Purchase {
  id: string;
  number: string;
  date: string;
  supplierId: string;
  docNumber?: string;
  comment?: string;
  hasReceipt: boolean;
  destination: PurchaseDestination;
  /** Заполнено, если закупка идёт сразу в заявку. */
  orderId?: string;
  cancelled: boolean;
  cancelledAt?: string;
  cancelledById?: string;
  createdById: string;
  items: PurchaseItem[];
}

export type PurchaseStatus = 'new' | 'partial' | 'full' | 'cancelled';
