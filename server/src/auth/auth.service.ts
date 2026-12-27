import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuditService } from '../common/audit/audit.service.js';
import { fail } from '../common/errors/domain-error.js';
import type {
  AuthTokens,
  LoginResult,
  Session,
  User,
} from '../contract/index.js';
import { permissionsOf } from '../domain/permissions.js';
import { PrismaService } from '../modules/prisma/prisma.service.js';
import { toUser } from '../modules/users/users.mapper.js';
import { hashPassword, verifyPassword } from './password.js';
import { RefreshTokenService } from './refresh-token.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly audit: AuditService,
  ) {}

  // Checks the credentials and opens a new session. Each login gets its own
  // refresh token, so several devices can be signed in at the same time.
  async login(email: string, password: string): Promise<LoginResult> {
    // Emails are stored in lower case.
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    // Runs even when the user was not found: see DUMMY_HASH in password.ts.
    const passwordOk = await verifyPassword(
      password,
      user?.passwordHash ?? null,
    );
    // One message for both cases, so nobody can find out which emails exist.
    if (!user || !passwordOk) {
      throw new UnauthorizedException('Невірна пошта або пароль.');
    }
    // Told only to someone who knows the password, so it reveals nothing.
    if (user.blocked) {
      throw new UnauthorizedException(
        'Користувача заблоковано. Зверніться до адміністратора.',
      );
    }

    const refresh = await this.refreshTokens.issue(this.prisma, user.id);
    return {
      accessToken: await this.signAccessToken(user.id),
      refreshToken: refresh.token,
      session: this.toSession(toUser(user)),
    };
  }

  // Called by the client when the access token has expired. Returns a new pair;
  // the old refresh token stops working.
  async refresh(refreshToken: string): Promise<AuthTokens> {
    const rotated = await this.refreshTokens.rotate(refreshToken);
    // Unknown, expired, reused or blocked: for the client it is all the same,
    // the user has to sign in again.
    if (!rotated) {
      throw new UnauthorizedException(
        'Сесію завершено. Увійдіть у систему ще раз.',
      );
    }
    return {
      accessToken: await this.signAccessToken(rotated.userId),
      refreshToken: rotated.token,
    };
  }

  // Ends the current session. The access token itself cannot be revoked:
  // it lives until it expires, so the client must forget it.
  async logout(user: User, refreshToken: string): Promise<void> {
    await this.refreshTokens.revokeSession(user.id, refreshToken);
  }

  // The user changes their own password. The other sessions end, in case
  // the password is being changed because somebody else has learned it.
  async changePassword(
    user: User,
    oldPassword: string,
    newPassword: string,
    refreshToken?: string,
  ): Promise<void> {
    // The user from the request carries no hash, so read it here.
    const { passwordHash } = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { passwordHash: true },
    });
    // 422, not 401: the client treats 401 as "the session is over".
    if (!(await verifyPassword(oldPassword, passwordHash))) {
      fail('Невірний поточний пароль.');
    }

    // Hash before the transaction: it is slow on purpose, and a transaction
    // should hold its locks as briefly as possible.
    const newHash = await hashPassword(newPassword);
    await this.prisma.inTx(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: newHash },
      });
      await this.refreshTokens.revokeAll(tx, user.id, refreshToken);
      await this.audit.record(tx, {
        userId: user.id,
        action: 'user.update',
        objectType: 'Користувач',
        objectId: user.id,
        objectLabel: `${user.firstName} ${user.lastName}`,
        after: 'змінив свій пароль',
      });
    });
  }

  // Only the user id goes into the token: role and permissions are read from
  // the database on every request.
  private signAccessToken(userId: string): Promise<string> {
    return this.jwt.signAsync({ sub: userId });
  }

  // The user plus the effective permissions (role + individual ones).
  // The client uses the list to hide pages and buttons.
  toSession(user: User): Session {
    return { user, permissions: permissionsOf(user) };
  }
}
