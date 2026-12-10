/**
 * Статуси заявок.
 *
 * Статус заявки приходить із RO App сирим рядком (`rawStatus`). Таблиця
 * `StatusMapping` перетворює його на локальне значення. Система статуси
 * НЕ змінює: це робить лише RO App.
 */

import type { OrderStatusCode, StatusMapping } from '../contract/index.js';

/**
 * Локальний код статусу за сирим рядком з RO App.
 * Невідоме значення не ламає систему: повертаємо `null`, а інтерфейс
 * показує рядок як є. Так само `null`, якщо маппінг ще не визначено.
 */
export function orderStatusCode(
  mappings: StatusMapping[],
  rawStatus: string,
): OrderStatusCode | null {
  const mapping = mappings.find((item) => item.raw === rawStatus);
  return mapping ? mapping.local : null;
}

/** Підпис статусу для людини; невідомий статус показується сирим рядком. */
export function orderStatusLabel(
  mappings: StatusMapping[],
  rawStatus: string,
): string {
  const mapping = mappings.find((item) => item.raw === rawStatus);
  return mapping ? mapping.label : rawStatus;
}

/**
 * Чи заблоковані вкладення заявки для звичайних правок.
 *
 * Заявка закрита ТІЛЬКИ у статусі «Видано» (локальне `closed`). Статус
 * «Готово» її не блокує: між готовністю й видачею ще можуть знайти
 * недообліковану деталь. Правити закриту заявку може лише користувач із
 * правом `allocations.edit_closed` і з обов'язковою причиною.
 * Заявка з невідомим статусом не вважається закритою.
 */
export function isOrderLocked(
  mappings: StatusMapping[],
  rawStatus: string,
): boolean {
  return orderStatusCode(mappings, rawStatus) === 'closed';
}
