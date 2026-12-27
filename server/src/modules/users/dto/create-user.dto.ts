import { Transform } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  ALL_PERMISSIONS,
  ROLE_PERMISSIONS,
  type Permission,
  type UserRole,
} from '../../../contract/index.js';

// The roles are the keys of the role table, so there is no second list to keep
// in step with the contract.
export const ALL_ROLES = Object.keys(ROLE_PERMISSIONS) as UserRole[];

// Runs before validation, so a name of spaces only becomes '' and is rejected.
const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

// There is no password here on purpose: the server generates it.
// A body with a `password` field is rejected as having an unknown property.
export class CreateUserDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  firstName: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lastName: string;

  @Trim()
  @IsEmail()
  email: string;

  @IsIn(ALL_ROLES)
  role: UserRole;

  @IsArray()
  @ArrayUnique()
  @IsIn(ALL_PERMISSIONS, { each: true })
  extraPermissions: Permission[];
}
