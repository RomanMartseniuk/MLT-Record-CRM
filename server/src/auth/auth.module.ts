import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthService } from './auth.service.js';
import { RefreshTokenService } from './refresh-token.service.js';
import { JwtGuard } from './jwt.guard.js';
import { AuthController } from './auth.controller.js';

import { JwtModule, JwtSignOptions } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

@Module({
  imports: [
    // Async registration: the secret comes from ConfigService, which is ready
    // only after the environment has been loaded and validated.
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          // validateEnv has checked the format; the cast only satisfies the
          // narrow string type that the library expects.
          expiresIn: config.getOrThrow<string>(
            'JWT_EXPIRES_IN',
          ) as JwtSignOptions['expiresIn'],
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    RefreshTokenService,
    // APP_GUARD applies the guard to every route of the whole application,
    // not only to this module.
    { provide: APP_GUARD, useClass: JwtGuard },
  ],
  // RefreshTokenService is exported for UsersModule: blocking a user
  // or resetting a password must revoke their sessions.
  exports: [JwtModule, RefreshTokenService],
})
export class AuthModule {}
