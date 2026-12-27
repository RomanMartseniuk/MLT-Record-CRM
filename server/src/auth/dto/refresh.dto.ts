import { IsNotEmpty, IsString } from 'class-validator';

// Body of both /auth/refresh and /auth/logout.
export class RefreshDto {
  // Only the presence is checked: whether the token is real is decided
  // by looking its hash up in the database.
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}
