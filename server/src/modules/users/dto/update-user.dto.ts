import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  ValidateIf,
} from 'class-validator';
import {
  ALL_PERMISSIONS,
  type Permission,
  type UserRole,
} from '../../../contract/index.js';
import { ALL_ROLES } from './create-user.dto.js';

// The field may be left out, but not sent as null. @IsOptional() would accept
// null as well, and the database would then fail with a 500.
const IfPresent = () => ValidateIf((_dto, value) => value !== undefined);

// A partial change: a field that is left out keeps its value. Name and email
// are not listed, so an attempt to change them is answered with 400.
export class UpdateUserDto {
  @IfPresent()
  @IsIn(ALL_ROLES)
  role?: UserRole;

  // The complete new list, not an addition to the old one.
  @IfPresent()
  @IsArray()
  @ArrayUnique()
  @IsIn(ALL_PERMISSIONS, { each: true })
  extraPermissions?: Permission[];

  @IfPresent()
  @IsBoolean()
  blocked?: boolean;
}
