import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';
import { ExternalServiceError } from '@whitebank/contracts';
import { DomainError } from './domain-error';

/**
 * What is safe to log for an unexpected error: the error class, the database error code, constraint and table, and the
 * stack frames. Never the message, the SQL query, its parameters or the failing row: a database error carries them,
 * and they can hold staff names, IDs and free-text notes (AGENTS.md: never log personal data).
 */
export function safeErrorSummary(exception: unknown): string {
  if (!(exception instanceof Error)) return `Non-error thrown (${typeof exception})`;
  const db = ((exception as { driverError?: unknown }).driverError ?? exception) as Record<string, unknown>;
  const parts = [exception.name];
  for (const key of ['code', 'constraint', 'table']) {
    const value = db[key];
    if (typeof value === 'string' && value) parts.push(`${key}=${value}`);
  }
  const frames = (exception.stack ?? '').split('\n').filter((line) => line.trimStart().startsWith('at '));
  return [parts.join(' '), ...frames].join('\n');
}

/** Renders every error as RFC 9457 problem details: { type, title, status, code, detail, ...extra }. */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly log = new Logger('Problem');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let detail = 'Unexpected error';
    let extra: Record<string, unknown> = {};

    if (exception instanceof ExternalServiceError) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      code = 'EXTERNAL_SERVICE_UNAVAILABLE';
      detail = exception.message;
      extra = { service: exception.service, kind: exception.kind, retryable: true };
    } else if (exception instanceof DomainError) {
      status = exception.status;
      code = exception.code;
      detail = exception.message;
      extra = exception.extra;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as { message?: string | string[] } | string;
      const msg = typeof body === 'string' ? body : body.message;
      if (status === HttpStatus.TOO_MANY_REQUESTS) {
        // Mapped by status, so core needs no throttler dependency (design D3). ThrottlerException carries no wait time;
        // the throttler guard has already set Retry-After on the response, so the seconds are read from there.
        const retryAfterSeconds = Math.max(1, Math.ceil(Number(res.getHeader('Retry-After')) || 1));
        code = 'RATE_LIMITED';
        detail = `Too many requests. Try again in ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'}.`;
        extra = { retryAfterSeconds };
        res.setHeader('Retry-After', String(retryAfterSeconds));
      } else if (status === HttpStatus.BAD_REQUEST && Array.isArray(msg)) {
        code = 'VALIDATION_FAILED';
        detail = 'The request has invalid or missing fields';
        extra = { errors: msg.map((m) => ({ field: m.split(' ')[0], message: m })) };
      } else {
        code = status === HttpStatus.UNAUTHORIZED ? 'UNAUTHENTICATED' : status === 403 ? 'FORBIDDEN_ROLE' : `HTTP_${status}`;
        detail = Array.isArray(msg) ? msg.join('; ') : (msg ?? exception.message);
      }
    } else {
      this.log.error(safeErrorSummary(exception));
    }

    res
      .status(status)
      .type('application/problem+json')
      .json({ type: `https://whitebank.example/problems/${code.toLowerCase()}`, title: code, status, code, detail, ...extra });
  }
}
