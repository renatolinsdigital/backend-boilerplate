import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { AppModule } from './app.module';
import { AllExceptionsFilter, APP_VERSION, buildCorsOptions, parseCorsOrigins } from './common';
import type { Environment } from './config';

async function bootstrap() {
  // Environment variables are loaded and validated by ConfigModule (see AppModule)
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  const config = app.get<ConfigService<Environment, true>>(ConfigService);
  const logger = app.get(WINSTON_MODULE_NEST_PROVIDER);

  app.useLogger(logger);

  // Run onModuleDestroy hooks (e.g. close the database pool) on SIGTERM/SIGINT
  app.enableShutdownHooks();

  app.enableCors(buildCorsOptions(parseCorsOrigins(config.get('CORS_ORIGINS', { infer: true }))));

  app.useGlobalFilters(new AllExceptionsFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('BackEnd Boilerplate API')
    .setDescription('RESTful API for BackEnd Boilerplate')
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

  await app.listen(config.get('PORT', { infer: true }));

  const url = await app.getUrl();
  logger.log(`🚀 Application is running on: ${url}`, 'Bootstrap');
  logger.log(`📚 Swagger documentation: ${url}/swagger`, 'Bootstrap');
  logger.log(`🌍 Environment: ${config.get('NODE_ENV', { infer: true })}`, 'Bootstrap');
}

bootstrap().catch((error: unknown) => {
  console.error('Failed to start the application:', error);
  process.exit(1);
});
