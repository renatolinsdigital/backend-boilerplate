import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';

// PrismaModule is global, so PrismaService is available without importing it here
@Module({ controllers: [HealthController] })
export class HealthModule {}
