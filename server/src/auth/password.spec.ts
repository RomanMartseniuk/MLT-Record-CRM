import { describe, expect, it } from 'vitest';
import { generatePassword } from './password.js';

// Alphabet without look-alike characters: 0 O 1 l I.
const ALLOWED = /^[A-HJ-NP-Za-km-z2-9]+$/;

describe('generatePassword', () => {
  it('returns 12 characters by default', () => {
    expect(generatePassword()).toHaveLength(12);
  });

  it('respects a custom length', () => {
    expect(generatePassword(20)).toHaveLength(20);
  });

  it('never uses look-alike characters (0 O 1 l I)', () => {
    for (let i = 0; i < 500; i++) {
      expect(generatePassword()).toMatch(ALLOWED);
    }
  });

  it('gives different passwords on every call', () => {
    const set = new Set(Array.from({ length: 200 }, () => generatePassword()));
    expect(set.size).toBe(200);
  });

  it('rejects a too short length', () => {
    expect(() => generatePassword(7)).toThrow();
  });
});
