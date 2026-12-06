import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { AppConfigService } from './config/app-config.service.js';

export interface ConfigureAppOptions {
  enableSwagger?: boolean;
}

/**
 * Applies shared HTTP configuration (global prefix, ValidationPipe, Swagger)
 * across both production bootstrap and E2E integration tests.
 */
export function configureApp(
  app: INestApplication,
  config: AppConfigService,
  options: ConfigureAppOptions = {},
): void {
  app.setGlobalPrefix(config.apiPrefix);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  if (options.enableSwagger ?? !config.isProduction) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Chama Africa (Chamify Africa) API')
      .setDescription('Backend API for Chama savings, groups, and memberships')
      .setVersion('1.0.0')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup(`${config.apiPrefix}/docs`, app, document);
  }
}
