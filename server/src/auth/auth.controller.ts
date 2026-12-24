import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import type { LoginResult, Session, User } from '../contract/index.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './current-user.decorator.js';
import { LoginDto } from './dto/login.dto.js';
import { Public } from './public.decorator.js';

// Sign-in, sign-out and the current session. Routes are closed by JwtGuard
// unless marked @Public(). The logic lives in AuthService.
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // The client calls this on page load to learn who is signed in
  // and which pages and buttons to show.
  @Get('me')
  getMe(@CurrentUser() user: User): Session {
    return this.authService.toSession(user);
  }

  // Public: the user has no token yet. Nest answers a POST with 201 by default;
  // a login creates nothing for the client, hence the explicit 200.
  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto): Promise<LoginResult> {
    return this.authService.login(dto.email, dto.password);
  }

  // TODO (step 6): revoke the refresh token.
  @Post('logout')
  logout() {}

  // TODO (step 6): check the old password, revoke the other sessions.
  @Post('change-password')
  changePassword() {}

  // Public: called when the access token has already expired.
  // TODO (step 5): rotate the refresh token.
  @Public()
  @Post('refresh')
  refreshToken() {}
}
