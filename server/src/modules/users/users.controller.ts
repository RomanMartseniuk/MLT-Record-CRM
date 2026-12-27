import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../../auth/current-user.decorator.js';
import { RequirePermissions } from '../../auth/require-permissions.decorator.js';
import type {
  CreatedUser,
  GeneratedPassword,
  User,
} from '../../contract/index.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UsersService } from './users.service.js';

// User administration. The permission is set on the class, so every route here
// needs it, including the ones added later. `actor` is whoever makes the request.
@RequirePermissions('users.manage')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('')
  getUsers(): Promise<User[]> {
    return this.usersService.list();
  }

  @Post('')
  createUser(
    @CurrentUser() actor: User,
    @Body() dto: CreateUserDto,
  ): Promise<CreatedUser> {
    return this.usersService.create(dto, actor.id);
  }

  @Post('/:id/reset-password')
  resetPassword(
    @CurrentUser() actor: User,
    @Param('id') id: string,
  ): Promise<GeneratedPassword> {
    return this.usersService.resetPassword(id, actor.id);
  }

  @Patch('/:id')
  @HttpCode(204)
  updateUser(
    @CurrentUser() actor: User,
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ): Promise<void> {
    return this.usersService.update(id, dto, actor.id);
  }
}
