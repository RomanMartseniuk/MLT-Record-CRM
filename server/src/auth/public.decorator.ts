import { SetMetadata } from '@nestjs/common';

// The key under which @Public() leaves its mark; JwtGuard reads it.
export const IS_PUBLIC_KEY = 'isPublic';
// Opens a route (or a whole controller) to requests without a token.
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
