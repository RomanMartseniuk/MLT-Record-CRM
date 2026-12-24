import { createHash, randomBytes } from 'node:crypto';

// Not a JWT: just a random string that means something only as a row
// in the RefreshToken table. That is why it can be revoked at any moment.
export function generateRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

// A fast hash is enough here: the token is 256 random bits, so unlike
// a password it cannot be guessed from a leaked hash.
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
