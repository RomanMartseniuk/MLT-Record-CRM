import { Injectable } from '@nestjs/common';
import { generatePassword, hashPassword } from '../../auth/password.js';
import { RefreshTokenService } from '../../auth/refresh-token.service.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { fail } from '../../common/errors/domain-error.js';
import type {
  CreatedUser,
  GeneratedPassword,
  User,
} from '../../contract/index.js';
import { Prisma, type User as UserRow } from '../../generated/prisma/client.js';
import { PrismaService, type Tx } from '../prisma/prisma.service.js';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { UpdateUserDto } from './dto/update-user.dto.js';
import { toDbRole, toUser } from './users.mapper.js';

// Users are never deleted, only blocked: purchases, allocations and the audit
// log keep pointing at them.
@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly audit: AuditService,
  ) {}

  // Everyone, blocked users included: the administrator must be able to see
  // and unblock them. No paging, a service center has only a few employees.
  async list(): Promise<User[]> {
    const rows = await this.prisma.user.findMany({
      // Without an explicit order Postgres may return rows in any order,
      // and the list would jump after every edit.
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
    });
    // toUser also removes passwordHash.
    return rows.map(toUser);
  }

  // Creates a user with a generated password. This response is the only time
  // the password is visible: the database keeps just the hash.
  // `actorId` is the user who performs the action, for the audit log.
  async create(dto: CreateUserDto, actorId: string): Promise<CreatedUser> {
    const password = generatePassword();
    // Hashing is slow on purpose, so it is done before the transaction.
    const passwordHash = await hashPassword(password);

    try {
      return await this.prisma.inTx(async (tx) => {
        const row = await tx.user.create({
          data: {
            firstName: dto.firstName,
            lastName: dto.lastName,
            // Login looks emails up in lower case, so they are stored that way.
            email: dto.email.toLowerCase(),
            role: toDbRole(dto.role),
            extraPermissions: dto.extraPermissions,
            passwordHash,
          },
        });
        await this.recordAudit(tx, actorId, 'user.create', row, {
          after: describe(row),
        });
        return { user: toUser(row), password };
      });
    } catch (error) {
      // The unique index is what decides. Checking beforehand with a SELECT
      // would let two simultaneous requests both pass the check.
      // P2002 is Prisma's code for a unique constraint violation.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        fail('Користувач з такою поштою вже існує.');
      }
      throw error;
    }
  }

  // Changes the role, the individual permissions or the blocked flag.
  async update(id: string, dto: UpdateUserDto, actorId: string): Promise<void> {
    await this.prisma.inTx(async (tx) => {
      const before = await this.findOrFail(tx, id);
      const role = dto.role && toDbRole(dto.role);

      // Protects against locking yourself out. Changing your own role is
      // forbidden both ways: up it would be a self-promotion.
      if (id === actorId) {
        if (dto.blocked) fail('Не можна заблокувати самого себе.');
        if (role && role !== before.role) {
          fail('Не можна змінити власну роль.');
        }
      }

      const after = await tx.user.update({
        where: { id },
        // Prisma leaves a column alone when its value is undefined,
        // which is exactly what a partial change needs.
        data: {
          role,
          extraPermissions: dto.extraPermissions,
          blocked: dto.blocked,
        },
      });

      // JwtGuard already turns a blocked user away. Revoking the tokens makes
      // sure that old sessions do not come back to life after unblocking.
      if (after.blocked) await this.refreshTokens.revokeAll(tx, id);

      // Saving the dialog without changes must not litter the audit log.
      if (describe(before) !== describe(after)) {
        await this.recordAudit(tx, actorId, 'user.update', after, {
          before: describe(before),
          after: describe(after),
        });
      }
    });
  }

  // Replaces a forgotten password with a generated one and ends all sessions
  // of the user. Like on creation, the password is visible only this once.
  async resetPassword(id: string, actorId: string): Promise<GeneratedPassword> {
    const password = generatePassword();
    const passwordHash = await hashPassword(password);

    await this.prisma.inTx(async (tx) => {
      await this.findOrFail(tx, id);
      const row = await tx.user.update({
        where: { id },
        data: { passwordHash },
      });
      await this.refreshTokens.revokeAll(tx, id);
      await this.recordAudit(tx, actorId, 'user.update', row, {
        after: 'пароль скинуто',
      });
    });
    return { password };
  }

  private async findOrFail(tx: Tx, id: string): Promise<UserRow> {
    const row = await tx.user.findUnique({ where: { id } });
    return row ?? fail('Користувача не знайдено.');
  }

  // Written in the same transaction as the change itself:
  // either both are saved or neither.
  private recordAudit(
    tx: Tx,
    actorId: string,
    action: 'user.create' | 'user.update',
    target: UserRow,
    change: { before?: string; after: string },
  ): Promise<void> {
    return this.audit.record(tx, {
      userId: actorId,
      action,
      objectType: 'Користувач',
      objectId: target.id,
      objectLabel: `${target.firstName} ${target.lastName}`,
      ...change,
    });
  }
}

// One-line summary of the access rights for the audit log. Permissions are
// listed by name: a mere count would hide one being swapped for another.
function describe(row: UserRow): string {
  const role = row.role === 'ADMIN' ? 'адміністратор' : 'виконавець';
  // A copy is sorted, so a different order does not look like a change.
  const extra = [...row.extraPermissions].sort().join(', ') || 'немає';
  const state = row.blocked ? 'заблокований' : 'активний';
  return `${role}; дод. права: ${extra}; ${state}`;
}
