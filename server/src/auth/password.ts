import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';

// Work factor: each +1 doubles the hashing time. 10 takes tens of milliseconds:
// unnoticeable at login, but slow for someone guessing passwords.
const BCRYPT_COST = 10;

// No look-alike characters (0 O 1 l I): people retype these passwords by hand.
const CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

// A password for a new user or a reset. The administrator sees it only once.
export function generatePassword(length = 12): string {
  if (length < 8) throw new Error('Password length must be at least 8');

  let password = '';

  for (let i = 0; i < length; i++) {
    // randomInt is cryptographically secure, unlike Math.random.
    password += CHARSET[randomInt(CHARSET.length)];
  }

  return password;
}

// bcrypt adds a random salt and keeps it inside the hash,
// so no separate column is needed.
export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

// Compared against when the user does not exist, so that an unknown email takes
// as long to answer as a wrong password and cannot be told apart by timing.
const DUMMY_HASH = bcrypt.hashSync(generatePassword(), BCRYPT_COST);

// Pass null when the user does not exist: the answer is always false.
export async function verifyPassword(
  password: string,
  hash: string | null,
): Promise<boolean> {
  const matches = await bcrypt.compare(password, hash ?? DUMMY_HASH);
  return hash !== null && matches;
}
