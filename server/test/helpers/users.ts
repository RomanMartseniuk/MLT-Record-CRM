import type { INestApplication } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { PrismaService } from '../../src/modules/prisma/prisma.service.js';

export const API = '/api/v1';
export const DEFAULT_PASSWORD = 'Passw0rd-test';

type UserOverrides = {
  email?: string;
  firstName?: string;
  lastName?: string;
  password?: string;
  role?: 'ADMIN' | 'EXECUTOR';
  extraPermissions?: string[];
  blocked?: boolean;
};

// Creates a user straight in the database (cost 4: tests do not need slow hashes).
export async function createUser(
  prisma: PrismaService,
  overrides: UserOverrides = {},
) {
  return prisma.user.create({
    data: {
      email: overrides.email ?? 'user@example.com',
      firstName: overrides.firstName ?? 'Test',
      lastName: overrides.lastName ?? 'User',
      passwordHash: await bcrypt.hash(
        overrides.password ?? DEFAULT_PASSWORD,
        4,
      ),
      role: overrides.role ?? 'EXECUTOR',
      extraPermissions: (overrides.extraPermissions ?? []) as never,
      blocked: overrides.blocked ?? false,
    },
  });
}

export function createAdmin(
  prisma: PrismaService,
  overrides: UserOverrides = {},
) {
  return createUser(prisma, {
    email: 'admin@example.com',
    firstName: 'Admin',
    lastName: 'Root',
    role: 'ADMIN',
    ...overrides,
  });
}

export type Tokens = { accessToken: string; refreshToken: string };

// Logs in through the real endpoint and returns both tokens.
export async function login(
  app: INestApplication,
  email: string,
  password: string = DEFAULT_PASSWORD,
): Promise<Tokens> {
  const res = await request(app.getHttpServer())
    .post(`${API}/auth/login`)
    .send({ email, password });
  if (res.status !== 200) {
    throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  const body = res.body as Tokens;
  return { accessToken: body.accessToken, refreshToken: body.refreshToken };
}

export function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}
