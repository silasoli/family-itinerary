import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

interface HttpErrorResponse {
  id?: string;
  statusCode?: number;
  message?: string | string[];
  error?: string;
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
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const rawError: HttpErrorResponse =
      exception instanceof HttpException
        ? (exception.getResponse() as HttpErrorResponse)
        : { message: 'Internal server error' };

    const error: HttpErrorResponse = {
      ...rawError,
      id: rawError.id ?? 'unknown',
      message:
        typeof rawError.message === 'string'
          ? [rawError.message]
          : (rawError.message ?? ['Internal server error']),
    };

    this.logger.error(
      `Http Status: ${status} Error: ${JSON.stringify(error)}`,
      exception instanceof Error ? exception.stack : undefined,
    );

    response.status(status).json({
      timestamp: new Date().toISOString(),
      path: request.url,
      error,
    });
  }
}
