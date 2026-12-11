import { randomInt } from 'node:crypto';

const CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

export function generatePassword(length = 12): string {
  if (length < 8) throw new Error('Password length must be at least 8');

  let password = '';

  for (let i = 0; i < length; i++) {
    password += CHARSET[randomInt(CHARSET.length)];
  }

  return password;
}
