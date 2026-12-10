import { Injectable } from '@nestjs/common';
import { Tx } from '../../modules/prisma/prisma.service.js';
import { AuditEntry } from '../../contract/audit.js';

type AuditEntryInput = Omit<AuditEntry, 'id' | 'at'>;

@Injectable()
export class AuditService {
  async record(tx: Tx, entry: AuditEntryInput, at?: Date): Promise<void> {
    await tx.auditLog.create({
      data: {
        userId: entry.userId,
        action: entry.action,
        objectType: entry.objectType,
        objectId: entry.objectId,
        objectLabel: entry.objectLabel,
        before: entry.before,
        after: entry.after,
        reason: entry.reason,
        at,
      },
    });
  }
}
