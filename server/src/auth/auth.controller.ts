import { Controller, Get, Post } from '@nestjs/common';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('me')
  getMe() {}

  @Post('login')
  login() {}

  @Post('logout')
  logout() {}

  @Post('change-password')
  changePassword() {}

  @Post('refresh')
  refreshToken() {}
}
