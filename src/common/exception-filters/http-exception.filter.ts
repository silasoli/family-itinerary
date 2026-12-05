import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { COMMON_ERRORS } from '../constants/common.errors';
import { SERVER_ERRORS } from '../constants/server.errors';

interface HttpErrorResponse {
  id: string;
  message: string | string[];
}

function hasCatalogId(response: unknown): response is HttpErrorResponse {
  return (
    typeof response === 'object' &&
    response !== null &&
    typeof (response as { id?: unknown }).id === 'string'
  );
}

// Errors raised outside our catalog (unknown routes, body parsing, the
// throttler, crashes) carry English text and no id, so the app gets a catalog
// entry instead. The status is kept.
function fallbackFor(status: number): HttpException {
  if (status === Number(HttpStatus.TOO_MANY_REQUESTS))
    return COMMON_ERRORS.TOO_MANY_REQUESTS;
  if (status === Number(HttpStatus.NOT_FOUND))
    return COMMON_ERRORS.ROUTE_NOT_FOUND;
  if (status >= 400 && status < 500) return COMMON_ERRORS.BAD_REQUEST;
  return SERVER_ERRORS.UNEXPECTED;
}

// Express's body parser fails with http-errors objects, not Nest exceptions
// (Nest only converts malformed JSON). Their 4xx errors are marked `expose`.
function clientErrorStatus(exception: unknown): number | undefined {
  if (typeof exception !== 'object' || exception === null) return undefined;
  const { status, expose } = exception as {
    status?: unknown;
    expose?: unknown;
  };
  return expose === true &&
    typeof status === 'number' &&
    status >= 400 &&
    status < 500
    ? status
    : undefined;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : (clientErrorStatus(exception) ?? HttpStatus.INTERNAL_SERVER_ERROR);

    const original =
      exception instanceof HttpException ? exception.getResponse() : undefined;

    const catalogError = hasCatalogId(original)
      ? original
      : (fallbackFor(status).getResponse() as HttpErrorResponse);

    const error = {
      ...catalogError,
      message:
        typeof catalogError.message === 'string'
          ? [catalogError.message]
          : catalogError.message,
    };

    this.logger.error(
      `Http Status: ${status} Id: ${error.id} Original: ${
        original === undefined ? String(exception) : JSON.stringify(original)
      }`,
      exception instanceof Error ? exception.stack : undefined,
    );

    response.status(status).json({
      timestamp: new Date().toISOString(),
      path: request.url,
      error,
    });
  }
}
