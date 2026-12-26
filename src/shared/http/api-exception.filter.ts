import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  type HttpServer,
} from '@nestjs/common';
import { BaseExceptionFilter, type HttpAdapterHost } from '@nestjs/core';
import { DomainError } from '../domain/domain-error.js';
import type { ErrorResponse } from '../models/response/error.response.js';
import { HTTP_STATUS_BY_ERROR_CODE } from './http.constants.js';
import type { JsonResponse } from './http.types.js';

/**
 * Traduce los errores de dominio y, para el resto, deja que Nest decida estado
 * y campos. En ambos casos añade `success: false`.
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly nestFilter: BaseExceptionFilter;

  constructor({ httpAdapter }: HttpAdapterHost) {
    // El filtro de Nest solo usa estos tres métodos del adaptador HTTP.
    this.nestFilter = new BaseExceptionFilter({
      isHeadersSent: (response: unknown) => httpAdapter.isHeadersSent(response),
      end: (response: unknown) => httpAdapter.end(response),
      reply: (response: unknown, body: object, statusCode: number) =>
        httpAdapter.reply(response, { success: false, ...body }, statusCode),
    } as unknown as HttpServer);
  }

  catch(error: unknown, host: ArgumentsHost): void {
    if (!(error instanceof DomainError)) {
      this.nestFilter.catch(error, host);
      return;
    }

    const statusCode = HTTP_STATUS_BY_ERROR_CODE[error.code];
    const body: ErrorResponse = {
      success: false,
      statusCode,
      code: error.code,
      message: error.message,
    };
    const response = host.switchToHttp().getResponse<JsonResponse>();
    response.status(statusCode).json(body);
  }
}
