import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WinstonModule } from 'nest-winston';
import type { Environment } from '../../config';
import { createWinstonOptions } from './logger.config';

@Module({
  imports: [
    WinstonModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>) =>
        createWinstonOptions({
          nodeEnv: config.get('NODE_ENV', { infer: true }),
          logLevel: config.get('LOG_LEVEL', { infer: true }),
        }),
    }),
  ],
  exports: [WinstonModule],
})
export class LoggerModule {}
