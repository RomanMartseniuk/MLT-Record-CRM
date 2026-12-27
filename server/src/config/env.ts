import { parseDuration } from './duration.js';

export type Env = {
  DATABASE_URL: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  JWT_REFRESH_EXPIRES_IN: string;
  PORT: number;
  CORS_ORIGIN: string;
};

// Runs once at startup. Collects every problem and reports them together,
// so a wrong .env stops the server at once instead of failing on a request.
export function validateEnv(raw: Record<string, unknown>): Env {
  const errors: string[] = [];

  // Must be present and not blank.
  const required = (name: string): string => {
    const value = raw[name];
    if (typeof value !== 'string' || value.trim() === '') {
      errors.push(`${name} is required`);
      return '';
    }
    return value;
  };

  const DATABASE_URL = required('DATABASE_URL');
  const JWT_SECRET = required('JWT_SECRET');
  if (JWT_SECRET && JWT_SECRET.length < 16) {
    errors.push('JWT_SECRET must be at least 16 characters');
  }

  // Falls back to the default when missing or blank.
  const optional = (name: string, fallback: string): string => {
    const value = raw[name];
    return typeof value === 'string' && value.trim() !== '' ? value : fallback;
  };

  // An optional value that must also be a valid duration.
  const duration = (name: string, fallback: string): string => {
    const value = optional(name, fallback);
    try {
      parseDuration(value);
    } catch {
      errors.push(`${name} must be a duration like 15m, 8h or 30d`);
    }
    return value;
  };

  const JWT_EXPIRES_IN = duration('JWT_EXPIRES_IN', '15m');
  const JWT_REFRESH_EXPIRES_IN = duration('JWT_REFRESH_EXPIRES_IN', '744h');
  const CORS_ORIGIN = optional('CORS_ORIGIN', 'http://localhost:5173');
  const PORT = Number(raw.PORT ?? 3000);
  if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    errors.push('PORT must be integer between 1 and 65535');
  }

  if (errors.length > 0) {
    throw new Error(`Invalid environment:\n- ${errors.join('\n- ')}`);
  }

  return {
    DATABASE_URL,
    JWT_SECRET,
    JWT_EXPIRES_IN,
    JWT_REFRESH_EXPIRES_IN,
    PORT,
    CORS_ORIGIN,
  };
}
