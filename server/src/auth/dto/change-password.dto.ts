import {
  IsByteLength,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  oldPassword: string;

  // The upper limit comes from bcrypt: it silently ignores everything after
  // 72 bytes. Bytes, not characters: a Cyrillic letter takes two.
  @IsString()
  @MinLength(8)
  @IsByteLength(8, 72)
  newPassword: string;

  // The refresh token of the current session. When sent, this session stays
  // signed in; without it every session of the user ends.
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  refreshToken?: string;
}
