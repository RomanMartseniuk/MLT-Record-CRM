import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { parseDuration } from '../config/duration.js';
import { PrismaService, type Tx } from '../modules/prisma/prisma.service.js';
import { generateRefreshToken, hashRefreshToken } from './refresh-token.js';

// The only place that writes to the RefreshToken table.
@Injectable()
export class RefreshTokenService {
  // Token lifetime in milliseconds (30 days by default).
  private readonly ttlMs: number;

  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.ttlMs = parseDuration(
      config.getOrThrow<string>('JWT_REFRESH_EXPIRES_IN'),
    );
  }

  // Creates a token for the user. The token itself is returned to be sent
  // to the client; only its hash is stored, so a database leak gives no sessions.
  // Takes `tx` so that the caller can make it part of a larger transaction.
  async issue(tx: Tx, userId: string): Promise<{ id: string; token: string }> {
    const token = generateRefreshToken();
    const { id } = await tx.refreshToken.create({
      data: {
        userId,
        tokenHash: hashRefreshToken(token),
        expiresAt: new Date(Date.now() + this.ttlMs),
      },
      select: { id: true },
    });
    return { id, token };
  }

  // Exchanges a token for a new one. Each token works only once: the old row is
  // revoked and points to its replacement through replacedById, so the tokens
  // of one session form a chain: first -> second -> third.
  //
  // Returns null when the token is not accepted. It must not throw instead:
  // an exception would roll the transaction back, and with it the revocation
  // of a stolen chain.
  async rotate(
    token: string,
  ): Promise<{ userId: string; token: string } | null> {
    const tokenHash = hashRefreshToken(token);

    return this.prisma.inTx(async (tx) => {
      const found = await tx.refreshToken.findUnique({
        where: { tokenHash },
        select: { userId: true },
      });
      if (!found) return null;

      // Otherwise two parallel requests could both see the token as unused.
      await this.lockUser(tx, found.userId);

      // Read the token only now: it may have changed while we waited for the lock.
      const current = await tx.refreshToken.findUnique({
        where: { tokenHash },
        include: { user: { select: { blocked: true } } },
      });
      if (!current) return null;

      // A used token came back: either it was stolen, or the thief was first
      // and this is the real user. We cannot tell, so the whole session ends.
      if (current.revokedAt) {
        await this.revokeChain(tx, current.id);
        return null;
      }
      if (current.expiresAt <= new Date() || current.user.blocked) return null;

      const next = await this.issue(tx, current.userId);
      await tx.refreshToken.update({
        where: { id: current.id },
        data: { revokedAt: new Date(), replacedById: next.id },
      });
      return { userId: current.userId, token: next.token };
    });
  }

  // Ends one session (sign-out). A token of another user, or an unknown one,
  // is silently ignored: the caller has nothing to do about it.
  async revokeSession(userId: string, token: string): Promise<void> {
    await this.prisma.inTx(async (tx) => {
      await this.lockUser(tx, userId);
      const found = await tx.refreshToken.findFirst({
        where: { userId, tokenHash: hashRefreshToken(token) },
        select: { id: true },
      });
      // The whole chain, not one row: if a refresh has just slipped in,
      // the client still holds the previous token of this session.
      if (found) await this.revokeChain(tx, found.id);
    });
  }

  // Ends all sessions of the user, except the one that holds `keepToken`.
  // Update the User row in the same transaction BEFORE calling this: that
  // locks the row, so a parallel refresh cannot slip a new token past us.
  async revokeAll(tx: Tx, userId: string, keepToken?: string): Promise<void> {
    await tx.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
        // Prisma skips a condition whose value is undefined.
        tokenHash: keepToken ? { not: hashRefreshToken(keepToken) } : undefined,
      },
      data: { revokedAt: new Date() },
    });
  }

  // Locks the user row until the end of the transaction, so that operations on
  // the sessions of one user go one by one. Prisma has no API for FOR UPDATE,
  // hence raw SQL.
  private async lockUser(tx: Tx, userId: string): Promise<void> {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
  }

  // Revokes the given token and everything issued after it in the same session.
  // Sessions on other devices are separate chains and are not affected.
  // The recursive query follows replacedById to the end in one round trip.
  private async revokeChain(tx: Tx, tokenId: string): Promise<void> {
    await tx.$executeRaw`
      WITH RECURSIVE chain AS (
        SELECT id, "replacedById" FROM "RefreshToken" WHERE id = ${tokenId}
        UNION
        SELECT t.id, t."replacedById"
        FROM "RefreshToken" t
        JOIN chain c ON t.id = c."replacedById"
      )
      UPDATE "RefreshToken" SET "revokedAt" = now()
      WHERE id IN (SELECT id FROM chain) AND "revokedAt" IS NULL`;
  }
}
