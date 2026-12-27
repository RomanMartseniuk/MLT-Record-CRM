import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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

describe('users (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let adminId: string;

  const http = () => request(app.getHttpServer());

  const newUser = {
    firstName: 'Олена',
    lastName: 'Коваль',
    email: 'olena@example.com',
    role: 'executor',
    extraPermissions: [],
  };

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDb(prisma);
    adminId = (await createAdmin(prisma)).id;
    adminToken = (await login(app, 'admin@example.com')).accessToken;
  });

  describe('access control', () => {
    it('an executor gets 403 on every users endpoint', async () => {
      const target = await createUser(prisma, { email: 'ivan@example.com' });
      const { accessToken } = await login(app, 'ivan@example.com');

      const list = await http().get(`${API}/users`).set(bearer(accessToken));
      const create = await http()
        .post(`${API}/users`)
        .set(bearer(accessToken))
        .send(newUser);
      const patch = await http()
        .patch(`${API}/users/${target.id}`)
        .set(bearer(accessToken))
        .send({ blocked: true });
      const reset = await http()
        .post(`${API}/users/${target.id}/reset-password`)
        .set(bearer(accessToken));

      expect([list.status, create.status, patch.status, reset.status]).toEqual([
        403, 403, 403, 403,
      ]);
    });

    it('an unauthenticated request gets 401', async () => {
      const res = await http().get(`${API}/users`);
      expect(res.status).toBe(401);
    });

    it('an executor with the extra users.manage permission is allowed', async () => {
      await createUser(prisma, {
        email: 'lead@example.com',
        extraPermissions: ['users.manage'],
      });
      const { accessToken } = await login(app, 'lead@example.com');

      const res = await http().get(`${API}/users`).set(bearer(accessToken));

      expect(res.status).toBe(200);
    });

    it('a 403 carries a Ukrainian message', async () => {
      await createUser(prisma, { email: 'ivan@example.com' });
      const { accessToken } = await login(app, 'ivan@example.com');

      const res = await http().get(`${API}/users`).set(bearer(accessToken));

      expect(res.body.message).toMatch(/[іїєґІЇЄҐа-яА-Я]/);
    });
  });

  describe('GET /users', () => {
    it('lists users in the contract shape without secrets', async () => {
      const ivan = await createUser(prisma, { email: 'ivan@example.com' });

      const res = await http().get(`${API}/users`).set(bearer(adminToken));

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
      expect(res.body).toContainEqual({
        id: ivan.id,
        firstName: 'Test',
        lastName: 'User',
        email: 'ivan@example.com',
        role: 'executor',
        extraPermissions: [],
        blocked: false,
      });
      const text = JSON.stringify(res.body);
      expect(text).not.toContain('passwordHash');
      expect(text).not.toContain(ivan.passwordHash);
    });
  });

  describe('POST /users', () => {
    it('creates a user and returns a generated password exactly once', async () => {
      const res = await http()
        .post(`${API}/users`)
        .set(bearer(adminToken))
        .send(newUser);

      expect(res.status).toBe(201);
      expect(res.body.user).toMatchObject({
        firstName: 'Олена',
        lastName: 'Коваль',
        email: 'olena@example.com',
        role: 'executor',
        blocked: false,
      });
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.password).toMatch(/^[A-HJ-NP-Za-km-z2-9]{12}$/);

      // The generated password really works for logging in.
      const session = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'olena@example.com', password: res.body.password });
      expect(session.status).toBe(200);

      // The password is stored only as a hash and never shown again.
      const row = await prisma.user.findUniqueOrThrow({
        where: { email: 'olena@example.com' },
      });
      expect(row.passwordHash).not.toBe(res.body.password);
      const list = await http().get(`${API}/users`).set(bearer(adminToken));
      expect(JSON.stringify(list.body)).not.toContain(res.body.password);
    });

    it('ignores a password sent by the client', async () => {
      const res = await http()
        .post(`${API}/users`)
        .set(bearer(adminToken))
        .send({ ...newUser, password: 'Client-chosen-1' });

      // forbidNonWhitelisted in the global ValidationPipe rejects the field.
      expect(res.status).toBe(400);
    });

    it('stores the role and extra permissions', async () => {
      const res = await http()
        .post(`${API}/users`)
        .set(bearer(adminToken))
        .send({
          ...newUser,
          role: 'admin',
          extraPermissions: ['reports.view'],
        });

      expect(res.status).toBe(201);
      const row = await prisma.user.findUniqueOrThrow({
        where: { email: 'olena@example.com' },
      });
      expect(row.role).toBe('ADMIN');
      expect(row.extraPermissions).toEqual(['reports.view']);
    });

    it('rejects a duplicate email with 422, ignoring case', async () => {
      await http()
        .post(`${API}/users`)
        .set(bearer(adminToken))
        .send(newUser)
        .expect(201);

      const res = await http()
        .post(`${API}/users`)
        .set(bearer(adminToken))
        .send({ ...newUser, email: 'OLENA@example.com' });

      expect(res.status).toBe(422);
      expect(res.body.message).toBe('Користувач з такою поштою вже існує.');
    });

    it('rejects invalid input with 400', async () => {
      const badEmail = await http()
        .post(`${API}/users`)
        .set(bearer(adminToken))
        .send({ ...newUser, email: 'not-an-email' });
      const noName = await http()
        .post(`${API}/users`)
        .set(bearer(adminToken))
        .send({ ...newUser, firstName: '' });
      const badRole = await http()
        .post(`${API}/users`)
        .set(bearer(adminToken))
        .send({ ...newUser, role: 'manager' });
      const badPermission = await http()
        .post(`${API}/users`)
        .set(bearer(adminToken))
        .send({ ...newUser, extraPermissions: ['nope.nope'] });

      expect(
        [badEmail, noName, badRole, badPermission].map((r) => r.status),
      ).toEqual([400, 400, 400, 400]);
    });

    it('writes a user.create audit entry', async () => {
      const res = await http()
        .post(`${API}/users`)
        .set(bearer(adminToken))
        .send(newUser);

      const rows = await prisma.auditLog.findMany({
        where: { action: 'user.create' },
      });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        userId: adminId,
        objectId: res.body.user.id,
      });
      // The audit trail must not contain the generated password.
      expect(JSON.stringify(rows[0])).not.toContain(res.body.password);
    });
  });

  describe('PATCH /users/:id', () => {
    it('changes role, extra permissions and blocked flag', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });

      await http()
        .patch(`${API}/users/${user.id}`)
        .set(bearer(adminToken))
        .send({
          role: 'admin',
          extraPermissions: ['reports.export'],
          blocked: true,
        })
        .expect(204);

      const row = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      expect(row.role).toBe('ADMIN');
      expect(row.extraPermissions).toEqual(['reports.export']);
      expect(row.blocked).toBe(true);
    });

    it('a partial patch changes only the given fields', async () => {
      const user = await createUser(prisma, {
        email: 'ivan@example.com',
        extraPermissions: ['reports.view'],
      });

      await http()
        .patch(`${API}/users/${user.id}`)
        .set(bearer(adminToken))
        .send({ blocked: true })
        .expect(204);

      const row = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      expect(row.role).toBe('EXECUTOR');
      expect(row.extraPermissions).toEqual(['reports.view']);
    });

    it('writes a user.update audit entry with before and after', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });

      await http()
        .patch(`${API}/users/${user.id}`)
        .set(bearer(adminToken))
        .send({ blocked: true })
        .expect(204);

      const rows = await prisma.auditLog.findMany({
        where: { action: 'user.update' },
      });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ userId: adminId, objectId: user.id });
      expect(rows[0].before).toBeTruthy();
      expect(rows[0].after).toBeTruthy();
      expect(rows[0].after).not.toBe(rows[0].before);
    });

    it('revokes all refresh tokens of a user that gets blocked', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });
      await login(app, 'ivan@example.com');
      await login(app, 'ivan@example.com');

      await http()
        .patch(`${API}/users/${user.id}`)
        .set(bearer(adminToken))
        .send({ blocked: true })
        .expect(204);

      const active = await prisma.refreshToken.count({
        where: { userId: user.id, revokedAt: null },
      });
      expect(active).toBe(0);
    });

    it('an admin cannot block themselves', async () => {
      const res = await http()
        .patch(`${API}/users/${adminId}`)
        .set(bearer(adminToken))
        .send({ blocked: true });

      expect(res.status).toBe(422);
      const row = await prisma.user.findUniqueOrThrow({
        where: { id: adminId },
      });
      expect(row.blocked).toBe(false);
    });

    it('an admin cannot demote themselves', async () => {
      const res = await http()
        .patch(`${API}/users/${adminId}`)
        .set(bearer(adminToken))
        .send({ role: 'executor' });

      expect(res.status).toBe(422);
      const row = await prisma.user.findUniqueOrThrow({
        where: { id: adminId },
      });
      expect(row.role).toBe('ADMIN');
    });

    it('an admin may still change their own extra permissions', async () => {
      await http()
        .patch(`${API}/users/${adminId}`)
        .set(bearer(adminToken))
        .send({ extraPermissions: ['reports.view'] })
        .expect(204);
    });

    it('a non-admin with users.manage cannot promote themselves', async () => {
      const lead = await createUser(prisma, {
        email: 'lead@example.com',
        extraPermissions: ['users.manage'],
      });
      const { accessToken } = await login(app, 'lead@example.com');

      const res = await http()
        .patch(`${API}/users/${lead.id}`)
        .set(bearer(accessToken))
        .send({ role: 'admin' });

      expect(res.status).toBe(422);
    });

    it('writes no audit entry when nothing changes', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });

      await http()
        .patch(`${API}/users/${user.id}`)
        .set(bearer(adminToken))
        .send({ role: 'executor', blocked: false })
        .expect(204);

      expect(await prisma.auditLog.count()).toBe(0);
    });

    it('rejects null with 400 instead of failing in the database', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });

      const res = await http()
        .patch(`${API}/users/${user.id}`)
        .set(bearer(adminToken))
        .send({ role: null });

      expect(res.status).toBe(400);
    });

    it('answers 422 for an unknown user', async () => {
      const res = await http()
        .patch(`${API}/users/00000000-0000-4000-8000-000000000000`)
        .set(bearer(adminToken))
        .send({ blocked: true });

      expect(res.status).toBe(422);
      expect(res.body.message).toBe('Користувача не знайдено.');
    });

    it('rejects invalid input with 400', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });

      const res = await http()
        .patch(`${API}/users/${user.id}`)
        .set(bearer(adminToken))
        .send({ role: 'manager' });

      expect(res.status).toBe(400);
    });

    it('does not allow changing email or name through this endpoint', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });

      const res = await http()
        .patch(`${API}/users/${user.id}`)
        .set(bearer(adminToken))
        .send({ email: 'other@example.com' });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /users/:id/reset-password', () => {
    it('returns a new generated password and invalidates the old one', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });

      const res = await http()
        .post(`${API}/users/${user.id}/reset-password`)
        .set(bearer(adminToken));

      expect(res.status).toBe(201);
      expect(res.body.password).toMatch(/^[A-HJ-NP-Za-km-z2-9]{12}$/);

      const old = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'ivan@example.com', password: DEFAULT_PASSWORD });
      const fresh = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'ivan@example.com', password: res.body.password });
      expect(old.status).toBe(401);
      expect(fresh.status).toBe(200);
    });

    it('revokes all refresh tokens of that user', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });
      const { refreshToken } = await login(app, 'ivan@example.com');

      await http()
        .post(`${API}/users/${user.id}/reset-password`)
        .set(bearer(adminToken))
        .expect(201);

      const res = await http()
        .post(`${API}/auth/refresh`)
        .send({ refreshToken });
      expect(res.status).toBe(401);
    });

    it('writes an audit entry without the password', async () => {
      const user = await createUser(prisma, { email: 'ivan@example.com' });

      const res = await http()
        .post(`${API}/users/${user.id}/reset-password`)
        .set(bearer(adminToken))
        .expect(201);

      const rows = await prisma.auditLog.findMany({
        where: { action: 'user.update', objectId: user.id },
      });
      expect(rows).toHaveLength(1);
      expect(JSON.stringify(rows[0])).not.toContain(res.body.password);
    });

    it('answers 422 for an unknown user', async () => {
      const res = await http()
        .post(
          `${API}/users/00000000-0000-4000-8000-000000000000/reset-password`,
        )
        .set(bearer(adminToken));

      expect(res.status).toBe(422);
    });
  });

  describe('database constraints', () => {
    it('refuses two emails that differ only by case', async () => {
      await createUser(prisma, { email: 'Case@Example.com' });

      await expect(
        createUser(prisma, { email: 'case@example.com' }),
      ).rejects.toThrow();
    });
  });
});
