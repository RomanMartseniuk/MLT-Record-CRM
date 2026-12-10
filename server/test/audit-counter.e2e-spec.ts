import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from './helpers/app.js';
import { resetDb } from './helpers/db.js';
import { PrismaService } from '../src/modules/prisma/prisma.service.js';
import { AuditService } from '../src/common/audit/audit.service.js';
import { CounterService } from '../src/common/counter/counter.service.js';

describe('audit and counter', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let audit: AuditService;
  let counter: CounterService;

  // AuditLog.userId is a foreign key, so audit tests need a real user.
  async function createUser() {
    return prisma.user.create({
      data: {
        email: 'audit@example.com',
        firstName: 'Test',
        lastName: 'User',
        passwordHash: 'x',
      },
    });
  }

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    audit = app.get(AuditService);
    counter = app.get(CounterService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDb(prisma);
  });

  describe('AuditService.record', () => {
    it('writes an entry with all required fields', async () => {
      const user = await createUser();

      await prisma.inTx((tx) =>
        audit.record(tx, {
          userId: user.id,
          action: 'purchase.create',
          objectType: 'Purchase',
          objectId: 'p-1',
          objectLabel: 'Закупка З-00001',
        }),
      );

      const rows = await prisma.auditLog.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        userId: user.id,
        action: 'purchase.create',
        objectType: 'Purchase',
        objectId: 'p-1',
        objectLabel: 'Закупка З-00001',
      });
    });

    it('stores before, after and reason when given, and null when omitted', async () => {
      const user = await createUser();

      await prisma.inTx(async (tx) => {
        await audit.record(tx, {
          userId: user.id,
          action: 'allocation.cancel',
          objectType: 'Allocation',
          objectId: 'a-1',
          objectLabel: 'Вкладення',
          before: '3 шт',
          after: '0 шт',
          reason: 'помилка',
        });
        await audit.record(tx, {
          userId: user.id,
          action: 'product.create',
          objectType: 'Product',
          objectId: 'pr-1',
          objectLabel: 'Фільтр',
        });
      });

      const full = await prisma.auditLog.findFirstOrThrow({
        where: { objectId: 'a-1' },
      });
      expect(full).toMatchObject({
        before: '3 шт',
        after: '0 шт',
        reason: 'помилка',
      });

      const bare = await prisma.auditLog.findFirstOrThrow({
        where: { objectId: 'pr-1' },
      });
      expect(bare.before).toBeNull();
      expect(bare.after).toBeNull();
      expect(bare.reason).toBeNull();
    });

    it('uses the given time instead of now when `at` is passed', async () => {
      const user = await createUser();
      const at = new Date('2026-01-15T10:00:00.000Z');

      await prisma.inTx((tx) =>
        audit.record(
          tx,
          {
            userId: user.id,
            action: 'user.update',
            objectType: 'User',
            objectId: 'u-1',
            objectLabel: 'Користувач',
          },
          at,
        ),
      );

      const row = await prisma.auditLog.findFirstOrThrow();
      expect(row.at.toISOString()).toBe(at.toISOString());
    });

    it('leaves no entry when the surrounding transaction rolls back', async () => {
      const user = await createUser();

      await expect(
        prisma.inTx(async (tx) => {
          await audit.record(tx, {
            userId: user.id,
            action: 'purchase.create',
            objectType: 'Purchase',
            objectId: 'p-1',
            objectLabel: 'Закупка З-00001',
          });
          throw new Error('boom');
        }),
      ).rejects.toThrow('boom');

      expect(await prisma.auditLog.count()).toBe(0);
    });
  });

  describe('CounterService.next', () => {
    beforeEach(async () => {
      // resetDb truncates every table, so the counter row is created here.
      await prisma.counter.create({ data: { key: 'purchase', value: 0 } });
    });

    it('returns 1, then 2, then 3 for sequential calls', async () => {
      const first = await prisma.inTx((tx) => counter.next(tx, 'purchase'));
      const second = await prisma.inTx((tx) => counter.next(tx, 'purchase'));
      const third = await prisma.inTx((tx) => counter.next(tx, 'purchase'));

      expect([first, second, third]).toEqual([1, 2, 3]);
    });

    it('gives distinct numbers to parallel calls, with no duplicates and no gaps', async () => {
      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          prisma.inTx((tx) => counter.next(tx, 'purchase')),
        ),
      );

      expect([...results].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5]);
      const row = await prisma.counter.findUniqueOrThrow({
        where: { key: 'purchase' },
      });
      expect(row.value).toBe(5);
    });

    it('gives the number back when the transaction rolls back', async () => {
      await expect(
        prisma.inTx(async (tx) => {
          await counter.next(tx, 'purchase');
          throw new Error('boom');
        }),
      ).rejects.toThrow('boom');

      const next = await prisma.inTx((tx) => counter.next(tx, 'purchase'));
      expect(next).toBe(1);
    });

    it('fails loudly when the counter row does not exist', async () => {
      await prisma.counter.deleteMany();

      await expect(
        prisma.inTx((tx) => counter.next(tx, 'purchase')),
      ).rejects.toThrow();
    });
  });
});
