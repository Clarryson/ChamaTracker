import { ConsoleLogger, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { AppConfigService } from './config/app-config.service.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(AppConfigService);

  app.useLogger(
    new ConsoleLogger({
      logLevels: config.logging.nestLogLevels,
      json: config.logging.format === 'json',
      colors: config.logging.format !== 'json',
    }),
  );

  configureApp(app, config, { enableSwagger: !config.isProduction });
  app.enableShutdownHooks();

  await app.listen(config.port);

  const logger = new Logger('Bootstrap');
  logger.log(
    `Chama Tracker API (${config.nodeEnv}, log=${config.logging.level}/${config.logging.format}) listening on http://localhost:${config.port}/${config.apiPrefix}`,
  );
}

await bootstrap();
