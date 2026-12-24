import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { LoginResult, Session, User } from '../contract/index.js';
import { permissionsOf } from '../domain/permissions.js';
import { PrismaService } from '../modules/prisma/prisma.service.js';
import { toUser } from '../modules/users/users.mapper.js';
import { verifyPassword } from './password.js';
import { RefreshTokenService } from './refresh-token.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly refreshTokens: RefreshTokenService,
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
