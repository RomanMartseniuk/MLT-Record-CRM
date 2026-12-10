import { describe, expect, test } from 'vitest';
import type { StatusMapping } from '../contract/index.js';
import { isOrderLocked, orderStatusCode, orderStatusLabel } from './status.js';

const mappings: StatusMapping[] = [
  { raw: 'in-queue', local: 'inQueue', label: 'В черзі' },
  { raw: 'in-progress', local: 'inWork', label: 'В роботі' },
  { raw: 'ready', local: 'done', label: 'Готово' },
  { raw: 'closed', local: 'closed', label: 'Видано' },
  // Status known to us, but not mapped to a local value yet.
  { raw: 'delivery', local: null, label: 'Доставка' },
];

describe('isOrderLocked', () => {
  test('an issued order ("Видано") is locked', () => {
    expect(isOrderLocked(mappings, 'closed')).toBe(true);
  });

  test('"Готово" does not lock the order', () => {
    expect(isOrderLocked(mappings, 'ready')).toBe(false);
  });

  test('orders in the queue or in work are not locked', () => {
    expect(isOrderLocked(mappings, 'in-queue')).toBe(false);
    expect(isOrderLocked(mappings, 'in-progress')).toBe(false);
  });

  test('a status without a mapping neither locks nor throws', () => {
    expect(isOrderLocked(mappings, 'on-hold')).toBe(false);
  });

  test('a known status with local = null does not lock', () => {
    expect(isOrderLocked(mappings, 'delivery')).toBe(false);
  });
});

describe('order status lookup', () => {
  test('a mapped status resolves to its local code and label', () => {
    expect(orderStatusCode(mappings, 'ready')).toBe('done');
    expect(orderStatusLabel(mappings, 'closed')).toBe('Видано');
  });

  test('an unknown status has no code and shows as the raw string', () => {
    expect(orderStatusCode(mappings, 'on-hold')).toBeNull();
    expect(orderStatusLabel(mappings, 'on-hold')).toBe('on-hold');
  });

  test('a known status with local = null has no code but keeps its label', () => {
    expect(orderStatusCode(mappings, 'delivery')).toBeNull();
    expect(orderStatusLabel(mappings, 'delivery')).toBe('Доставка');
  });
});
