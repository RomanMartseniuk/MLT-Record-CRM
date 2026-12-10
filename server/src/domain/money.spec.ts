import { describe, expect, test } from 'vitest';
import { roundQty } from './money.js';

describe('roundQty', () => {
  test('removes floating point noise from a sum of fractions', () => {
    expect(roundQty(0.1 + 0.2)).toBe(0.3);
  });

  test('keeps at most two decimal places', () => {
    expect(roundQty(1.23456)).toBe(1.23);
    expect(roundQty(1.236)).toBe(1.24);
  });

  test('0.2 - 0.2 gives exactly zero', () => {
    expect(roundQty(0.2 - 0.2)).toBe(0);
  });

  test('leaves whole numbers unchanged', () => {
    expect(roundQty(7)).toBe(7);
  });
});
