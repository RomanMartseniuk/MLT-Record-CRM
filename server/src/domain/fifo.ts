/**
 * FIFO: списання зі складу «перші прийшли — перші пішли».
 *
 * Товар поступає партіями (кожна зі своєю ціною). При вкладенні в заявку
 * спершу витрачаються найстаріші партії. Якщо кількість охоплює кілька
 * партій, виходить кілька рядків списання, і кожен тримає ціну своєї
 * партії. Ціна партії після надходження ніколи не змінюється.
 */

import type { AllocationLine } from '../contract/index.js';
import { roundQty } from './money.js';

/** Мінімум, потрібний для планування: партія з залишком і ціною. */
export interface BatchLike {
  id: string;
  qtyRemaining: number;
  unitPriceKop: number;
}

/** План списання, який ще нічого не змінює. */
export interface FifoPlan {
  lines: AllocationLine[];
  totalKop: number;
  /** Скільки кількості не вистачило на складі. 0, якщо все покрито. */
  shortfall: number;
}

/**
 * Планує списання `qty` з переданих партій. Вони вже мають бути у порядку
 * FIFO: сортування за `receivedAt, id` робить SQL (`ORDER BY`), тут його немає.
 * Нічого не змінює: лише повертає, що саме і за якою ціною буде списано.
 * Якщо партій не вистачає, покриває те, що є, а решту вказує в `shortfall`.
 */
export function planFifo(batches: BatchLike[], qty: number): FifoPlan {
  const lines: AllocationLine[] = [];
  let left = roundQty(qty);
  let totalKop = 0;

  for (const batch of batches) {
    if (left <= 0) break;
    const take = roundQty(Math.min(batch.qtyRemaining, left));
    if (take <= 0) continue;
    // Сума рядка — ціле число копійок: округляємо добуток кількості на ціну.
    const lineKop = Math.round(take * batch.unitPriceKop);
    lines.push({
      batchId: batch.id,
      qty: take,
      unitPriceKop: batch.unitPriceKop,
    });
    totalKop += lineKop;
    left = roundQty(left - take);
  }

  return { lines, totalKop, shortfall: left > 0 ? left : 0 };
}
