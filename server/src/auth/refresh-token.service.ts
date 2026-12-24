import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { parseDuration } from '../config/duration.js';
import type { Tx } from '../modules/prisma/prisma.service.js';
import { generateRefreshToken, hashRefreshToken } from './refresh-token.js';

// The only place that writes to the RefreshToken table.
@Injectable()
export class RefreshTokenService {
  // Token lifetime in milliseconds (30 days by default).
  private readonly ttlMs: number;

  constructor(config: ConfigService) {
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
}
