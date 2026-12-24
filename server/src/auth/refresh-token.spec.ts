import { describe, expect, it } from 'vitest';
import { generateRefreshToken, hashRefreshToken } from './refresh-token.js';

describe('generateRefreshToken', () => {
  it('returns 32 random bytes as a URL-safe string', () => {
    expect(generateRefreshToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('gives a different token on every call', () => {
    const set = new Set(Array.from({ length: 200 }, generateRefreshToken));
    expect(set.size).toBe(200);
  });
});

describe('hashRefreshToken', () => {
  it('is a SHA-256 hex digest', () => {
    expect(hashRefreshToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
