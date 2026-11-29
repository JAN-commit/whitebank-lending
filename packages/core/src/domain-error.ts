import { HttpStatus } from '@nestjs/common';

/** Business-rule failure. Rendered as RFC 9457 problem details by ProblemDetailsFilter. */
export class DomainError extends Error {
  constructor(
    public readonly status: HttpStatus,
    public readonly code: string,
    message: string,
    public readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

/** "BOOKING_PENDING_CHECK" -> "booking pending check", for messages users read. */
export const humanize = (code: string) => code.toLowerCase().replace(/_/g, ' ');
const ROLE_NAME: Record<string, string> = { BRANCH_OFFICER: 'a branch officer', LOAN_OFFICER: 'a loan officer', APPROVER: 'an approver', LOAN_OPS: 'loan operations', LOAN_OPS_SUPERVISOR: 'a loan operations supervisor' };
export const roleName = (r: string) => ROLE_NAME[r] ?? humanize(r);

export const Errors = {
  notFound: (what: string) => new DomainError(HttpStatus.NOT_FOUND, 'NOT_FOUND', `${what} not found`),
  forbidden: (msg = 'Your role cannot perform this action') =>
    new DomainError(HttpStatus.FORBIDDEN, 'FORBIDDEN_ROLE', msg),
  invalidState: (current: string, action: string) =>
    new DomainError(HttpStatus.CONFLICT, 'INVALID_STATE', `You cannot ${action} while the application is ${humanize(current)}.`, {
      currentStatus: current,
    }),
  makerChecker: (msg: string) => new DomainError(HttpStatus.FORBIDDEN, 'MAKER_CHECKER', msg),
  /** PRD 4.1: only a loan operations supervisor approves a booking as checker. */
  checkerNotSupervisor: () => new DomainError(HttpStatus.FORBIDDEN, 'CHECKER_NOT_SUPERVISOR', 'Only a loan operations supervisor can confirm a booking.'),
  validation: (errors: { field: string; message: string }[]) =>
    new DomainError(HttpStatus.BAD_REQUEST, 'VALIDATION_FAILED', 'The request has invalid or missing fields', {
      errors,
    }),
};
