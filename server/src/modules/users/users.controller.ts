import { Controller, Get, Patch, Post } from '@nestjs/common';
import { UsersService } from './users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('')
  getUsers() {}

  @Post('')
  createUser() {}

  @Post('/:id/reset-password')
  resetPassword() {}

  @Patch('/:id')
  updateUser() {}
}
