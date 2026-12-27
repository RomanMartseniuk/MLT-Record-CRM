import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import type {
  AuthTokens,
  LoginResult,
  Session,
  User,
} from '../contract/index.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './current-user.decorator.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshDto } from './dto/refresh.dto.js';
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

  // 204: done, and there is nothing to return.
  @Post('logout')
  @HttpCode(204)
  logout(@CurrentUser() user: User, @Body() dto: RefreshDto): Promise<void> {
    return this.authService.logout(user, dto.refreshToken);
  }

  @Post('change-password')
  @HttpCode(204)
  changePassword(
    @CurrentUser() user: User,
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    return this.authService.changePassword(
      user,
      dto.oldPassword,
      dto.newPassword,
      dto.refreshToken,
    );
  }

  // Public: called when the access token has already expired.
  @Public()
  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() dto: RefreshDto): Promise<AuthTokens> {
    return this.authService.refresh(dto.refreshToken);
  }
}
