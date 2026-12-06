import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import type { AppConfigService } from './config/app-config.service.js';

export interface ConfigureAppOptions {
  enableSwagger?: boolean;
}

/**
 * Applies shared HTTP configuration (CORS, cookies, global prefix, ValidationPipe, Swagger)
 * across both production bootstrap and E2E integration tests.
 */
export function configureApp(
  app: INestApplication,
  config: AppConfigService,
  options: ConfigureAppOptions = {},
): void {
  app.enableCors({
    origin: true,
    credentials: true,
  });
  app.use(cookieParser());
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
      .setTitle('Chama Tracker API')
      .setDescription(
        'REST API for Chama Tracker — Kenyan savings groups, contributions, loans, repayments, meetings, announcements, and financial reports',
      )
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup(`${config.apiPrefix}/docs`, app, document);
  }
}
