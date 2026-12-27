import type { INestApplication } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ROLE_PERMISSIONS } from '../src/contract/index.js';
import { PrismaService } from '../src/modules/prisma/prisma.service.js';
import { createTestApp } from './helpers/app.js';
import { resetDb } from './helpers/db.js';
import {
  API,
  DEFAULT_PASSWORD,
  bearer,
  createAdmin,
  createUser,
  login,
} from './helpers/users.js';

describe('auth (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDb(prisma);
  });

  describe('POST /auth/login', () => {
    it('logs in with a valid email and password', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });

      const res = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'ivan@example.com', password: DEFAULT_PASSWORD });

      expect(res.status).toBe(200);
      expect(typeof res.body.accessToken).toBe('string');
      expect(typeof res.body.refreshToken).toBe('string');
      expect(res.body.session.user).toMatchObject({
        email: 'ivan@example.com',
        firstName: 'Test',
        lastName: 'User',
        role: 'executor',
        extraPermissions: [],
        blocked: false,
      });
      expect(res.body.session.permissions).toEqual(
        expect.arrayContaining(ROLE_PERMISSIONS.executor),
      );
      expect(res.body.session.permissions).toHaveLength(
        ROLE_PERMISSIONS.executor.length,
      );
    });

    it('matches the email without regard to case', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });

      const res = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'IVAN@Example.COM', password: DEFAULT_PASSWORD });

      expect(res.status).toBe(200);
    });

    it('gives an admin all permissions plus extra ones for an executor', async () => {
      await createAdmin(prisma);
      await createUser(prisma, {
        email: 'mgr@example.com',
        extraPermissions: ['reports.view'],
      });

      const admin = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'admin@example.com', password: DEFAULT_PASSWORD });
      const mgr = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'mgr@example.com', password: DEFAULT_PASSWORD });

      expect(admin.body.session.permissions).toHaveLength(
        ROLE_PERMISSIONS.admin.length,
      );
      expect(mgr.body.session.permissions).toContain('reports.view');
    });

    it('rejects a wrong password with 401', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });

      const res = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'ivan@example.com', password: 'wrong-password' });

      expect(res.status).toBe(401);
    });

    it('answers an unknown email exactly like a wrong password', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });

      const wrongPassword = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'ivan@example.com', password: 'wrong-password' });
      const unknownEmail = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'nobody@example.com', password: 'wrong-password' });

      expect(unknownEmail.status).toBe(401);
      expect(unknownEmail.body).toEqual(wrongPassword.body);
    });

    it('rejects a blocked user with 401', async () => {
      await createUser(prisma, { email: 'ivan@example.com', blocked: true });

      const res = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'ivan@example.com', password: DEFAULT_PASSWORD });

      expect(res.status).toBe(401);
    });

    it('rejects a body without a password with 400', async () => {
      const res = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'ivan@example.com' });

      expect(res.status).toBe(400);
    });

    it('never returns the password hash', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });

      const res = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'ivan@example.com', password: DEFAULT_PASSWORD });

      const text = JSON.stringify(res.body);
      expect(text).not.toContain('passwordHash');
      expect(text).not.toContain(user.passwordHash);
    });

    it('stores only a hash of the refresh token', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });

      const { refreshToken } = await login(app, 'ivan@example.com');

      const rows = await prisma.refreshToken.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0].tokenHash).not.toBe(refreshToken);
      expect(rows[0].tokenHash).not.toContain(refreshToken);
      expect(rows[0].revokedAt).toBeNull();
      expect(rows[0].expiresAt.getTime()).toBeGreaterThan(Date.now());
    });
  });

  describe('access token and JwtGuard', () => {
    it('GET /auth/me returns the session for a valid token', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      const { accessToken } = await login(app, 'ivan@example.com');

      const res = await http().get(`${API}/auth/me`).set(bearer(accessToken));

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe('ivan@example.com');
      expect(res.body.permissions).toEqual(
        expect.arrayContaining(ROLE_PERMISSIONS.executor),
      );
    });

    it('GET /auth/me without a token is 401', async () => {
      const res = await http().get(`${API}/auth/me`);
      expect(res.status).toBe(401);
    });

    it('rejects garbage and wrongly signed tokens with 401', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });
      const forged = jwt.sign({ sub: user.id }, 'another-secret-of-16-chars+');

      const garbage = await http()
        .get(`${API}/auth/me`)
        .set(bearer('not-a-token'));
      const wrongSignature = await http()
        .get(`${API}/auth/me`)
        .set(bearer(forged));

      expect(garbage.status).toBe(401);
      expect(wrongSignature.status).toBe(401);
    });

    it('puts only the user id in the token, not role or permissions', async () => {
      const user = await createAdmin(prisma);
      const { accessToken } = await login(app, 'admin@example.com');

      const payload = jwt.decode(accessToken) as Record<string, unknown>;

      expect(payload.sub).toBe(user.id);
      expect(Object.keys(payload).sort()).toEqual(['exp', 'iat', 'sub']);
    });

    it('keeps GET /health public', async () => {
      const res = await http().get(`${API}/health`);
      expect(res.status).toBe(200);
    });

    // Review Focus #3 from the plan.
    it('rejects a still valid token as soon as the user is blocked', async () => {
      await createAdmin(prisma);
      const user = await createUser(prisma, { email: 'ivan@example.com' });
      const adminTokens = await login(app, 'admin@example.com');
      const userTokens = await login(app, 'ivan@example.com');

      const before = await http()
        .get(`${API}/auth/me`)
        .set(bearer(userTokens.accessToken));
      expect(before.status).toBe(200);

      await http()
        .patch(`${API}/users/${user.id}`)
        .set(bearer(adminTokens.accessToken))
        .send({ blocked: true })
        .expect(204);

      const after = await http()
        .get(`${API}/auth/me`)
        .set(bearer(userTokens.accessToken));
      expect(after.status).toBe(401);
    });

    it('rejects a token of a user that no longer exists', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });
      const { accessToken } = await login(app, 'ivan@example.com');
      await prisma.user.delete({ where: { id: user.id } });

      const res = await http().get(`${API}/auth/me`).set(bearer(accessToken));

      expect(res.status).toBe(401);
    });

    it('takes permissions from the database, not from the token', async () => {
      await createAdmin(prisma);
      const user = await createUser(prisma, { email: 'ivan@example.com' });
      const adminTokens = await login(app, 'admin@example.com');
      const userTokens = await login(app, 'ivan@example.com');

      const denied = await http()
        .get(`${API}/users`)
        .set(bearer(userTokens.accessToken));
      expect(denied.status).toBe(403);

      await http()
        .patch(`${API}/users/${user.id}`)
        .set(bearer(adminTokens.accessToken))
        .send({ extraPermissions: ['users.manage'] })
        .expect(204);

      const allowed = await http()
        .get(`${API}/users`)
        .set(bearer(userTokens.accessToken));
      expect(allowed.status).toBe(200);
    });
  });

  describe('POST /auth/refresh', () => {
    it('issues a new pair and invalidates the old refresh token', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      const first = await login(app, 'ivan@example.com');

      const res = await http()
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: first.refreshToken });

      expect(res.status).toBe(200);
      expect(typeof res.body.accessToken).toBe('string');
      expect(res.body.refreshToken).toEqual(expect.any(String));
      expect(res.body.refreshToken).not.toBe(first.refreshToken);

      const me = await http()
        .get(`${API}/auth/me`)
        .set(bearer(res.body.accessToken));
      expect(me.status).toBe(200);

      const replay = await http()
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: first.refreshToken });
      expect(replay.status).toBe(401);
    });

    it('links the rotated token to its replacement', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      const first = await login(app, 'ivan@example.com');

      await http()
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: first.refreshToken })
        .expect(200);

      const rows = await prisma.refreshToken.findMany({
        orderBy: { createdAt: 'asc' },
      });
      expect(rows).toHaveLength(2);
      expect(rows[0].revokedAt).not.toBeNull();
      expect(rows[0].replacedById).toBe(rows[1].id);
      expect(rows[1].revokedAt).toBeNull();
    });

    it('revokes the whole chain when a used token is presented again', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      const first = await login(app, 'ivan@example.com');
      const second = await http()
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: first.refreshToken })
        .expect(200);

      // An attacker (or a stale client) replays the first token.
      await http()
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: first.refreshToken })
        .expect(401);

      // The legitimate newest token is dead as well.
      await http()
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: second.body.refreshToken })
        .expect(401);

      const active = await prisma.refreshToken.count({
        where: { revokedAt: null },
      });
      expect(active).toBe(0);
    });

    it('a replay ends only that session, other devices stay signed in', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      const phone = await login(app, 'ivan@example.com');
      const laptop = await login(app, 'ivan@example.com');
      const refresh = (refreshToken: string) =>
        http().post(`${API}/auth/refresh`).send({ refreshToken });

      // The phone rotates twice, then its very first token is replayed.
      const second = await refresh(phone.refreshToken).expect(200);
      const third = await refresh(second.body.refreshToken).expect(200);
      await refresh(phone.refreshToken).expect(401);

      await refresh(third.body.refreshToken).expect(401);
      await refresh(laptop.refreshToken).expect(200);
    });

    it('lets only one of two parallel requests use the same token', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      const { refreshToken } = await login(app, 'ivan@example.com');
      const refresh = () =>
        http().post(`${API}/auth/refresh`).send({ refreshToken });

      const results = await Promise.all([refresh(), refresh()]);

      expect(results.map((r) => r.status)).toEqual(
        expect.arrayContaining([200, 401]),
      );
      // The loser counts as a replay, so the session is over.
      const active = await prisma.refreshToken.count({
        where: { revokedAt: null },
      });
      expect(active).toBe(0);
    });

    it('rejects an unknown token with 401', async () => {
      const res = await http()
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: 'unknown-token' });
      expect(res.status).toBe(401);
    });

    it('rejects an expired token with 401', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });
      const { refreshToken } = await login(app, 'ivan@example.com');
      await prisma.refreshToken.updateMany({
        where: { userId: user.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      const res = await http()
        .post(`${API}/auth/refresh`)
        .send({ refreshToken });

      expect(res.status).toBe(401);
    });

    it('rejects the token of a blocked user with 401', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });
      const { refreshToken } = await login(app, 'ivan@example.com');
      await prisma.user.update({
        where: { id: user.id },
        data: { blocked: true },
      });

      const res = await http()
        .post(`${API}/auth/refresh`)
        .send({ refreshToken });

      expect(res.status).toBe(401);
    });

    it('rejects a body without a token with 400', async () => {
      const res = await http().post(`${API}/auth/refresh`).send({});
      expect(res.status).toBe(400);
    });

    it('expires the refresh token in about 30 days', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      await login(app, 'ivan@example.com');

      const [row] = await prisma.refreshToken.findMany();
      const days = (row.expiresAt.getTime() - Date.now()) / 86_400_000;
      expect(days).toBeGreaterThan(29);
      expect(days).toBeLessThan(31);
    });
  });

  describe('POST /auth/logout', () => {
    it('revokes the refresh token', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      const { accessToken, refreshToken } = await login(
        app,
        'ivan@example.com',
      );

      await http()
        .post(`${API}/auth/logout`)
        .set(bearer(accessToken))
        .send({ refreshToken })
        .expect(204);

      const res = await http()
        .post(`${API}/auth/refresh`)
        .send({ refreshToken });
      expect(res.status).toBe(401);
    });

    it('requires authentication', async () => {
      const res = await http()
        .post(`${API}/auth/logout`)
        .send({ refreshToken: 'x' });
      expect(res.status).toBe(401);
    });

    it('ignores a token that belongs to another user', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      await createUser(prisma, { email: 'olha@example.com' });
      const ivan = await login(app, 'ivan@example.com');
      const olha = await login(app, 'olha@example.com');

      await http()
        .post(`${API}/auth/logout`)
        .set(bearer(ivan.accessToken))
        .send({ refreshToken: olha.refreshToken })
        .expect(204);

      await http()
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: olha.refreshToken })
        .expect(200);
    });
  });

  describe('POST /auth/change-password', () => {
    it('ends every session when no refresh token is sent', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      const { accessToken } = await login(app, 'ivan@example.com');
      await login(app, 'ivan@example.com');

      await http()
        .post(`${API}/auth/change-password`)
        .set(bearer(accessToken))
        .send({ oldPassword: DEFAULT_PASSWORD, newPassword: 'New-pass-123' })
        .expect(204);

      const active = await prisma.refreshToken.count({
        where: { revokedAt: null },
      });
      expect(active).toBe(0);
    });

    it('writes an audit entry without either password', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });
      const { accessToken } = await login(app, 'ivan@example.com');

      await http()
        .post(`${API}/auth/change-password`)
        .set(bearer(accessToken))
        .send({ oldPassword: DEFAULT_PASSWORD, newPassword: 'New-pass-123' })
        .expect(204);

      const rows = await prisma.auditLog.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        action: 'user.update',
        userId: user.id,
        objectId: user.id,
      });
      const text = JSON.stringify(rows[0]);
      expect(text).not.toContain(DEFAULT_PASSWORD);
      expect(text).not.toContain('New-pass-123');
    });

    it('rejects a password longer than the 72 bytes bcrypt can use', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      const { accessToken } = await login(app, 'ivan@example.com');

      // 40 characters, but 80 bytes.
      const res = await http()
        .post(`${API}/auth/change-password`)
        .set(bearer(accessToken))
        .send({ oldPassword: DEFAULT_PASSWORD, newPassword: 'ї'.repeat(40) });

      expect(res.status).toBe(400);
    });

    it('changes the password: old one stops working, new one works', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      const { accessToken } = await login(app, 'ivan@example.com');

      await http()
        .post(`${API}/auth/change-password`)
        .set(bearer(accessToken))
        .send({ oldPassword: DEFAULT_PASSWORD, newPassword: 'New-pass-123' })
        .expect(204);

      const old = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'ivan@example.com', password: DEFAULT_PASSWORD });
      const fresh = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'ivan@example.com', password: 'New-pass-123' });
      expect(old.status).toBe(401);
      expect(fresh.status).toBe(200);
    });

    it('rejects a wrong old password with 422 and keeps the old one', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      const { accessToken } = await login(app, 'ivan@example.com');

      const res = await http()
        .post(`${API}/auth/change-password`)
        .set(bearer(accessToken))
        .send({ oldPassword: 'wrong-password', newPassword: 'New-pass-123' });

      expect(res.status).toBe(422);
      expect(typeof res.body.message).toBe('string');
      await login(app, 'ivan@example.com');
    });

    it('rejects a too short new password with 400', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      const { accessToken } = await login(app, 'ivan@example.com');

      const res = await http()
        .post(`${API}/auth/change-password`)
        .set(bearer(accessToken))
        .send({ oldPassword: DEFAULT_PASSWORD, newPassword: 'short' });

      expect(res.status).toBe(400);
    });

    it('revokes the other sessions but keeps the current one', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      const current = await login(app, 'ivan@example.com');
      const other = await login(app, 'ivan@example.com');

      await http()
        .post(`${API}/auth/change-password`)
        .set(bearer(current.accessToken))
        .send({
          oldPassword: DEFAULT_PASSWORD,
          newPassword: 'New-pass-123',
          refreshToken: current.refreshToken,
        })
        .expect(204);

      const otherRes = await http()
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: other.refreshToken });
      expect(otherRes.status).toBe(401);

      const currentRes = await http()
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: current.refreshToken });
      expect(currentRes.status).toBe(200);
    });

    it('requires authentication', async () => {
      const res = await http()
        .post(`${API}/auth/change-password`)
        .send({ oldPassword: DEFAULT_PASSWORD, newPassword: 'New-pass-123' });
      expect(res.status).toBe(401);
    });
  });
});
