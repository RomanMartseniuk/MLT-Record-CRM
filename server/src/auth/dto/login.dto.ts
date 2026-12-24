import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

// The global ValidationPipe checks the body against these decorators
// and answers 400 before the controller is called.
export class LoginDto {
  @IsEmail()
  email: string;

  // No length rules here: they apply when a password is set, not when it is checked.
  @IsString()
  @IsNotEmpty()
  password: string;
}
