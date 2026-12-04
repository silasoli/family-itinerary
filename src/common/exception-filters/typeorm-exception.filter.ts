import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

// Postgres error codes we translate into a tidy HTTP response. Anything else
// falls through to a 500 so we do not leak driver internals.
const UNIQUE_VIOLATION = '23505';

export type TypeormException = {
  status: HttpStatus;
  error: string;
  messageByField: string | ((field?: string) => string);
};

// End-user-facing messages, so they stay in Brazilian Portuguese.
const DUPLICATE_KEY_MESSAGES: Record<string, string> = {
  email: 'Este e-mail já está cadastrado.',
  default: 'Registro duplicado.',
};

export const TypeormErrors: Record<string, TypeormException> = {
  [UNIQUE_VIOLATION]: {
    status: HttpStatus.CONFLICT,
    error: 'Conflict',
    messageByField: (field?: string): string =>
      (field ? DUPLICATE_KEY_MESSAGES[field] : undefined) ??
      DUPLICATE_KEY_MESSAGES.default,
  },
};

interface PostgresDriverError {
  code?: string;
  detail?: string;
}

@Catch(QueryFailedError)
export class TypeormExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(TypeormExceptionFilter.name);

  catch(exception: QueryFailedError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const driverError = exception.driverError as PostgresDriverError;
    const code = driverError?.code ?? 'unknown';

    const errorInfo: TypeormException =
      code in TypeormErrors
        ? TypeormErrors[code]
        : {
            status: HttpStatus.INTERNAL_SERVER_ERROR,
            error: 'Internal Server Error',
            messageByField: 'Erro interno no servidor.',
          };

    const field = this.extractFieldFromDetail(driverError?.detail);
    const message =
      typeof errorInfo.messageByField === 'function'
        ? errorInfo.messageByField(field)
        : errorInfo.messageByField;

    this.logger.error(`TypeORM error ${code}: ${exception.message}`);

    response.status(errorInfo.status).json({
      timestamp: new Date().toISOString(),
      path: request.url,
      error: {
        id: `DB-${code}`,
        message: [message],
        error: errorInfo.error,
        statusCode: errorInfo.status,
      },
    });
  }

  // Postgres duplicate-key detail looks like: `Key (email)=(a@b.com) already exists.`
  private extractFieldFromDetail(detail?: string): string | undefined {
    const match = detail?.match(/Key \(([^)]+)\)/);
    if (!match) return undefined;

    const field = match[1].split(',')[0].trim();
    return field || undefined;
  }
}
