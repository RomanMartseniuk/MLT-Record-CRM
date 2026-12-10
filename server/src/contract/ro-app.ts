/** Данные из RO App (только чтение): статусы, типы заявок, клиенты, активы, заявки. */

export type OrderStatusCode = 'inQueue' | 'inWork' | 'done' | 'closed';

export interface StatusMapping {
  /** Строка, которую присылает RO App. */
  raw: string;
  /** Локальное значение или null, если статус нам неизвестен. */
  local: OrderStatusCode | null;
  label: string;
}

export interface OrderType {
  id: string;
  name: string;
}

export interface Client {
  id: string;
  externalId: string;
  isOrganization: boolean;
  name: string;
  phones: string[];
  email?: string;
}

export interface Asset {
  id: string;
  externalId: string;
  title: string;
  type: string;
  brand: string;
  model: string;
  modification?: string;
}

export interface Order {
  id: string;
  externalId: string;
  number: string;
  /** Статус ровно в том виде, как прислал RO App. */
  rawStatus: string;
  typeId: string;
  createdAt: string;
  dueDate: string;
  doneAt?: string;
  closedAt?: string;
  clientId: string;
  assetId: string;
  managerName?: string;
  managerRoAppId?: string;
  /** В базе называется `executorName`; маппер переводит. */
  engineerName?: string;
  executorRoAppId?: string;
  malfunction: string;
  managerNotes?: string;
  engineerNotes?: string;
  accessories?: string;
  /** Когда заявку в последний раз обновляли из RO App. */
  syncedAt: string;
}
