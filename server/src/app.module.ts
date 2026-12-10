import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './health/health.module.js';
import { validateEnv } from './config/env.js';

import { PrismaModule } from './modules/prisma/prisma.module.js';
import { AuditModule } from './common/audit/audit.module.js';
import { CounterModule } from './common/counter/counter.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    HealthModule,
    PrismaModule,
    AuditModule,
    CounterModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
