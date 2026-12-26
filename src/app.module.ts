import { type DynamicModule, Module, ValidationPipe } from '@nestjs/common';
import {
  APP_FILTER,
  APP_INTERCEPTOR,
  APP_PIPE,
  HttpAdapterHost,
} from '@nestjs/core';
import { TrackingModule } from './modules/tracking/tracking.module.js';
import { WebhooksModule } from './modules/webhooks/webhooks.module.js';
import type { AppConfig } from './shared/config/app-config.types.js';
import { ConfigModule } from './shared/config/config.module.js';
import { ApiExceptionFilter } from './shared/http/api-exception.filter.js';
import { SuccessEnvelopeInterceptor } from './shared/http/success-envelope.interceptor.js';
import { RedisModule } from './shared/redis/redis.module.js';

@Module({})
export class AppModule {
  static register(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.register(config),
        RedisModule,
        TrackingModule,
        WebhooksModule,
      ],
      providers: [
        {
          provide: APP_PIPE,
          useValue: new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
          }),
        },
        { provide: APP_INTERCEPTOR, useClass: SuccessEnvelopeInterceptor },
        {
          provide: APP_FILTER,
          inject: [HttpAdapterHost],
          useFactory: (adapterHost: HttpAdapterHost) =>
            new ApiExceptionFilter(adapterHost),
        },
      ],
    };
  }
}
