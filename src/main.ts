import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { loadConfig } from './shared/config/app-config.js';

const config = loadConfig(process.env);
const app = await NestFactory.create(AppModule.register(config));
app.enableShutdownHooks();
await app.listen(config.port, config.host);

const logger = new Logger('Bootstrap');
logger.log(`Listening on http://${config.host}:${config.port}`);
if (config.host !== '127.0.0.1' && config.host !== 'localhost') {
  logger.warn('There is no authentication: do not expose this to a network');
}
