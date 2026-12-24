import { describe, expect, it } from 'vitest';
import { parseDuration } from './duration.js';

describe('parseDuration', () => {
  it.each([
    ['30s', 30_000],
    ['15m', 900_000],
    ['744h', 2_678_400_000],
    ['30d', 2_592_000_000],
  ])('converts %s to milliseconds', (text, ms) => {
    expect(parseDuration(text)).toBe(ms);
  });

  it.each(['', '30', 'h', '0h', '-1h', '1.5h', '8 hours', '8H'])(
    'rejects "%s"',
    (text) => {
      expect(() => parseDuration(text)).toThrow('Invalid duration');
    },
  );
});
