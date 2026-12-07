import type { LoggerService } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { AppModule } from './app.module';
import {
  AllExceptionsFilter,
  APP_VERSION,
  applySecurityHeaders,
  buildCorsOptions,
  parseCorsOrigins,
} from './common';
import type { Environment } from './config';

async function bootstrap() {
  // Environment variables are loaded and validated by ConfigModule (see AppModule)
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  const config = app.get<ConfigService<Environment, true>>(ConfigService);
  const logger = app.get<LoggerService>(WINSTON_MODULE_NEST_PROVIDER);
  const nodeEnv = config.get('NODE_ENV', { infer: true });

  app.useLogger(logger);

  // Run onModuleDestroy hooks (e.g. close the database pool) on SIGTERM/SIGINT
  app.enableShutdownHooks();

  // Behind a reverse proxy the client IP (used by the rate limiter) comes from X-Forwarded-For.
  // Only trust as many hops as you actually have, otherwise clients can spoof their IP.
  const trustProxy = config.get('TRUST_PROXY', { infer: true });
  if (trustProxy > 0) {
    app.set('trust proxy', trustProxy);
  }

  applySecurityHeaders(app);
  app.enableCors(buildCorsOptions(parseCorsOrigins(config.get('CORS_ORIGINS', { infer: true }))));
  app.useGlobalFilters(new AllExceptionsFilter());

  const swaggerEnabled = config.get('SWAGGER_ENABLED', { infer: true }) ?? nodeEnv !== 'production';

  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('BackEnd Boilerplate API')
      .setDescription(
        'RESTful API for BackEnd Boilerplate. Every error is { error: { code, message, details? } }.',
      )
      .setVersion(APP_VERSION)
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          name: 'JWT',
          description: 'Enter JWT token',
          in: 'header',
        },
        'JWT-auth',
      )
      .build();

    SwaggerModule.setup('swagger', app, SwaggerModule.createDocument(app, swaggerConfig));
  }

  await app.listen(config.get('PORT', { infer: true }));

  const url = await app.getUrl();
  logger.log(`🚀 Application is running on: ${url}`, 'Bootstrap');
  if (swaggerEnabled) {
    logger.log(`📚 Swagger documentation: ${url}/swagger`, 'Bootstrap');
  }
  logger.log(`🌍 Environment: ${nodeEnv}`, 'Bootstrap');
}

bootstrap().catch((error: unknown) => {
  console.error('Failed to start the application:', error);
  process.exit(1);
});
