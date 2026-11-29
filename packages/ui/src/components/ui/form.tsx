'use client';
import * as React from 'react';
import { Controller, FormProvider, useFormContext, type ControllerProps, type FieldPath, type FieldValues } from 'react-hook-form';
import { cn } from '../../lib/utils';

/** shadcn form primitives on react-hook-form. `Form` is the provider; `FormField` wires one field. */
export const Form = FormProvider;

const FieldNameContext = React.createContext<{ name: string } | null>(null);

export function FormField<TValues extends FieldValues, TName extends FieldPath<TValues>>(props: ControllerProps<TValues, TName>) {
  return (
    <FieldNameContext.Provider value={{ name: props.name }}>
      <Controller {...props} />
    </FieldNameContext.Provider>
  );
}

/** The error message for the field around it, if any. */
export function useFieldError(): string | undefined {
  const ctx = React.useContext(FieldNameContext);
  const { getFieldState, formState } = useFormContext();
  if (!ctx) return undefined;
  return getFieldState(ctx.name, formState).error?.message;
}

export function FormMessage({ className, children }: { className?: string; children?: React.ReactNode }) {
  const error = useFieldError();
  const body = error ?? children;
  return body ? <span className={cn('text-xs font-semibold text-destructive', className)} role={error ? 'alert' : undefined}>{body}</span> : null;
}
