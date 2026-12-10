import { Injectable } from '@nestjs/common';
import { Tx } from '../../modules/prisma/prisma.service.js';

@Injectable()
export class CounterService {
  async next(tx: Tx, key: 'purchase'): Promise<number> {
    const rows = await tx.$queryRaw<{ value: number }[]>`
         UPDATE "Counter" SET value = value + 1 WHERE key = ${key} RETURNING value`;
    if (rows.length === 0) throw new Error(`Counter "${key}" does not exist`);
    return rows[0].value;
  }
}
