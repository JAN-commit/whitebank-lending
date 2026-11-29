import { ApiError } from './api';
import { describeError } from './errors';

/** The part of a react-hook-form instance this helper needs; a structural type so it is testable without React. */
export interface SetsFieldErrors { setError: (name: never, error: { type: string; message: string }) => void; getValues: () => object }

/**
 * Spec staff-form-validation "Server field errors land on the same field". Puts each `VALIDATION_FAILED` field message on
 * the form field of that name (`fieldMap` renames API fields, for example `requestedAmountCentavos` to `amount`) and
 * returns what the banner shows: the rest of the field messages and any other error, in plain words, never the code.
 */
export function applyServerErrors(form: SetsFieldErrors, error: unknown, fieldMap: Record<string, string> = {}): { title: string; message: string | null; fieldErrors: string[] } | null {
  if (!error) return null;
  const known = new Set(Object.keys(form.getValues()));
  const leftover: { field: string; message: string }[] = [];
  if (error instanceof ApiError && error.code === 'VALIDATION_FAILED') {
    for (const fe of error.body.errors ?? []) {
      const name = fieldMap[fe.field] ?? fe.field;
      if (known.has(name)) form.setError(name as never, { type: 'server', message: fe.message });
      else leftover.push(fe);
    }
    if (!leftover.length) return null;
    return { ...describeError(new ApiError(error.status, error.code, error.message, { ...error.body, errors: leftover })) };
  }
  return describeError(error);
}
