import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';

// Public: the hosting platform checks it without a token.
@Public()
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}
